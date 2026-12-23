import test from "node:test";
import assert from "node:assert/strict";
import {execFile} from "node:child_process";
import {cp, mkdtemp, readFile, readdir, rm, writeFile} from "node:fs/promises";
import {createRequire} from "node:module";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {promisify} from "node:util";

const run = promisify(execFile);
const packageRoot = fileURLToPath(new URL("../", import.meta.url));
const vercel = JSON.parse(await readFile(path.join(packageRoot, "vercel.json"), "utf8"));

function headersFor(source) {
  const route = vercel.headers.find(rule => rule.source === source);
  assert.ok(route, `Missing header rule for ${source}`);
  return new Headers(route.headers.map(({key, value}) => [key, value]));
}

test("the public web policy restricts executable content, framing and form destinations", () => {
  const headers = headersFor("/(.*)");
  const policy = headers.get("Content-Security-Policy");
  assert.ok(policy);
  const directives = new Map(policy.split(";").map(clause => {
    const [name, ...values] = clause.trim().split(/\s+/);
    return [name, values];
  }));
  assert.deepEqual(directives.get("script-src"), ["'self'"]);
  assert.deepEqual(directives.get("frame-ancestors"), ["'none'"]);
  assert.deepEqual(directives.get("object-src"), ["'none'"]);
  assert.deepEqual(directives.get("base-uri"), ["'none'"]);
  assert.deepEqual(directives.get("form-action"), ["'self'"]);
  assert.equal(headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(headers.get("Referrer-Policy"), "no-referrer");
});

test("the HTML entry is served without storage and versioned assets can be reused", () => {
  for (const source of ["/", "/index.html"]) {
    assert.equal(headersFor(source).get("Cache-Control"), "no-store");
  }
  const assets = headersFor("/assets/(.*)").get("Cache-Control").split(/,\s*/);
  assert.ok(assets.includes("immutable"));
  assert.ok(assets.some(value => /^max-age=[1-9]\d*$/.test(value)));
});

test("a Vite build publishes only the approved project settings, including when code enumerates its environment", async t => {
  const directory = await mkdtemp(path.join(tmpdir(), "panda-build-policy-"));
  t.after(() => rm(directory, {recursive: true, force: true}));
  await cp(path.join(packageRoot, "public"),path.join(directory,"public"),{recursive:true});
  await writeFile(path.join(directory,"public","private-development.txt"),"local fixture");
  await writeFile(path.join(directory, "index.html"), '<!doctype html><script type="module" src="/settings.js"></script>');
  await writeFile(path.join(directory, "settings.js"), "document.body.textContent = JSON.stringify(import.meta.env);");
  const project = "https://fixture.supabase.co";
  const publicKey = "sb_publishable_RegressionFixture";
  const markers = {
    SUPABASE_SECRET_KEY: "operator-only-fixture",
    VITE_SUPABASE_URL_NOTE: "url-note-fixture",
    VITE_SUPABASE_PUBLISHABLE_KEY_NOTE: "key-note-fixture",
    VITE_HEARTH_HOSTED_NOTE: "host-note-fixture",
  };
  const require = createRequire(import.meta.url);
  const vite = path.join(path.dirname(require.resolve("vite/package.json")), "bin/vite.js");
  await run(process.execPath, [vite, "build", "--config", path.join(packageRoot, "vite.config.js")], {
    cwd: directory, timeout: 30000,
    env: {PATH: process.env.PATH, VITE_SUPABASE_URL: project, VITE_SUPABASE_PUBLISHABLE_KEY: publicKey, ...markers},
  });
  const output = path.join(directory, "dist");
  const files=await readdir(output);
  assert(!files.includes("setup.sql") && !files.includes("private-development.txt"));
  const html = await readFile(path.join(output, "index.html"), "utf8");
  assert.match(html,/integrity="sha384-/);
  const assets = (await readdir(path.join(output, "assets"))).filter(name => name.endsWith(".js"));
  assert.ok(assets.length);
  const scripts = await Promise.all(assets.map(name => readFile(path.join(output, "assets", name), "utf8")));
  assert.ok(html.includes(project), "the document policy should name the configured project");
  const bundle = scripts.join("\n");
  assert.ok(bundle.includes(project) && bundle.includes(publicKey), "both public control values should be present");
  for (const marker of Object.values(markers)) assert.ok(!(html + bundle).includes(marker), "an unapproved marker was included");
});
