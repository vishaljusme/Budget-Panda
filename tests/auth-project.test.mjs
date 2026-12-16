import test from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import {
  finishCallback,
  projectFetch,
  publicConfig,
  resolveProject,
  sameConfig,
  takeCallback,
} from "../src/project-auth.js";

const custom = "https://finance.example.test",
  managed = "https://example.supabase.co",
  key = "sb_publishable_testfixture";
const config = (url) => ({ url, key });
const storage = {
  getItem: (k) =>
    k === "hearth.connection" ? JSON.stringify(config(custom)) : null,
};
test("deployment configuration takes precedence over device preferences, including custom origins", () => {
  assert.deepEqual(
    resolveProject(
      { VITE_SUPABASE_URL: managed, VITE_SUPABASE_PUBLISHABLE_KEY: key },
      storage,
    ),
    { pinned: true, config: config(managed) },
  );
  assert.deepEqual(resolveProject({}, storage), {
    pinned: false,
    config: config(custom),
  });
  assert.throws(
    () => resolveProject({ VITE_SUPABASE_URL: managed }, storage),
    /publishable/,
  );
  assert.throws(
    () => resolveProject({ VITE_SUPABASE_PUBLISHABLE_KEY: key }, storage),
    /HTTPS/,
  );
  assert.deepEqual(resolveProject({}, { getItem: () => "{" }), {
    pinned: false,
    config: null,
  });
});
test("only HTTPS origins and public keys can be saved or tested", () => {
  const jwt = (role) =>
    "header." +
    Buffer.from(JSON.stringify({ role })).toString("base64url") +
    ".signature";
  assert.equal(publicConfig(custom, jwt("anon")).url, custom);
  for (const secret of [
    jwt("service_role"),
    "sb_secret_testfixture",
    "",
    jwt("authenticated"),
  ])
    assert.throws(() => publicConfig(custom, secret));
  for (const addr of [
    "http://finance.example.test",
    "https://user@finance.example.test",
    "https://finance.example.test/path",
    "https://finance.example.test/?project=1",
  ])
    assert.throws(() => publicConfig(addr, key));
  assert.equal(sameConfig(config(custom), config(managed)), false);
  assert.equal(
    sameConfig(config(custom), { url: custom, key: "sb_publishable_second" }),
    false,
  );
});
test("authenticated fetch stays on the selected origin and disables redirects and ambient cookies", async () => {
  const calls = [];
  const send = projectFetch(custom, async (input, opts) => {
    calls.push(opts);
    return Response.json({});
  });
  await send(custom + "/rest/v1/records", {
    credentials: "include",
    redirect: "follow",
  });
  assert.equal(calls[0].credentials, "omit");
  assert.equal(calls[0].redirect, "error");
  assert.equal(calls[0].referrerPolicy, "no-referrer");
  assert.throws(() => send(managed + "/auth/v1/user"));
  assert.equal(calls.length, 1);
});
test("callbacks remove codes, old token fragments and provider errors from browser history", () => {
  let clean = "";
  const consume = (s) =>
    takeCallback("https://app.example.test/" + s, (v) => {
      clean = v;
    });
  assert.deepEqual(consume("?month=1&code=fixture"), { code: "fixture" });
  assert.equal(clean, "/?month=1");
  assert.ok(
    consume("?month=1#access_token=fixture&refresh_token=fixture&type=recovery")
      .error,
  );
  assert.equal(clean, "/?month=1");
  assert.ok(consume("?error=expired&error_description=details").error);
  assert.equal(clean, "/");
  assert.equal(consume("#overview"), null);
});
test("installed SDK binds recovery exchange to its stored verifier and identifies the recovery flow", async () => {
  const calls = [];
  const auth = createClient(custom, key, {
    auth: {
      storageKey: "hearth-auth-" + new URL(custom).host,
      flowType: "pkce",
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: projectFetch(custom, async (input, opts) => {
        const path = new URL(input).pathname,
          body = JSON.parse(opts.body || "{}");
        calls.push({ path, body });
        if (path.endsWith("/recover")) return Response.json({});
        assert.ok(path.endsWith("/token"));
        return Response.json({
          access_token: "fixture",
          refresh_token: "fixture-refresh",
          token_type: "bearer",
          expires_in: 3600,
          user: { id: "fixture-user" },
        });
      }),
    },
  }).auth;
  await auth.resetPasswordForEmail("member@example.test", {
    redirectTo: "https://app.example.test/",
  });
  assert.equal(calls[0].body.code_challenge_method, "s256");
  const result = await finishCallback(auth, { code: "fixture-code" });
  assert.equal(result.recovery, true);
  assert.equal(result.session.user.id, "fixture-user");
  assert.ok(calls[1].body.code_verifier);
  assert.notEqual(calls[1].body.code_verifier, calls[0].body.code_challenge);
  await assert.rejects(
    finishCallback(auth, { code: "consumed" }),
    /newest email/,
  );
  assert.equal(calls.length, 2);
});

test("callbacks scrub isolated provider credentials and refuse ambiguous codes", () => {
  for (const suffix of ["#provider_token=fixture", "?provider_refresh_token=fixture", "?token_hash=fixture",
    "?code=one&code=two", "?code=one#provider_token=fixture", "?error_description=fixture"]) {
    let cleaned;
    assert.ok(takeCallback("https://app.example/" + suffix, u => cleaned = u).error);
    assert.equal(cleaned, "/");
  }
});
