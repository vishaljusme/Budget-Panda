// Networkless complement to release-linux.mjs. Exercise the real release
// utility and IndexedDB on one intercepted origin, without making HTTP claims.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtemp,readFile,writeFile,rm,cp,readlink} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {createRequire} from "node:module";
import {fileURLToPath} from "node:url";
const {chromium}=createRequire(import.meta.url)(process.env.BUDGET_PANDA_PLAYWRIGHT||"playwright");
const pkg=fileURLToPath(new URL("../",import.meta.url));
const oldDist=process.argv[2],caddy=process.env.BUDGET_PANDA_CADDY||"caddy";
if(!oldDist)throw Error("Provide the previous release dist directory.");
const dir=await mkdtemp(path.join(tmpdir(),"panda-upgrade-"));
const root=path.join(dir,"www");
const release=(...args)=>execFileSync("python3",[path.join(pkg,"deploy/linux/release.py"),"--root",root,...args],{stdio:"pipe"});
const origin="https://release.example.test";
let browser;
try{
  release("stage","previous",oldDist);release("activate","previous");
  release("stage","current-build",path.join(pkg,"dist"));release("stage","current-build",path.join(pkg,"dist"));
  const damaged=path.join(dir,"incomplete");
  await cp(path.join(pkg,"dist"),damaged,{recursive:true});
  const css=(await readFile(path.join(damaged,"index.html"),"utf8")).match(/href="\.\/(assets\/[^"]+\.css)"/)[1];
  await rm(path.join(damaged,css));
  assert.throws(()=>release("stage","incomplete",damaged),/stylesheet/);
  const asset=path.join(root,"shared",css);
  const saved=await readFile(asset);
  await rm(asset);
  assert.throws(()=>release("activate","current-build"),/Shared asset missing/);
  await writeFile(asset,"incomplete");
  assert.throws(()=>release("activate","current-build"),/Shared asset missing/);
  assert.equal(await readlink(path.join(root,"current")),"releases/previous");
  await writeFile(asset,saved);
  assert.throws(()=>release("stage","previous",path.join(pkg,"dist")));
  console.log("Linux activation refused incomplete HTML dependencies and missing or changed shared CSS. The previous release remained selected.");
  assert.throws(()=>release("activate","missing"));
  execFileSync(caddy,["validate","--config",path.join(pkg,"deploy/linux/Caddyfile"),"--adapter","caddyfile"],{
    env:{...process.env,BUDGET_PANDA_SITE:"http://127.0.0.1:18080",BUDGET_PANDA_ROOT:root,XDG_DATA_HOME:dir,XDG_CONFIG_HOME:dir},
    stdio:"pipe"
  });
  console.log("Caddy configuration validation passed. HTTP delivery is a separate check.");
  const html=()=>readFile(path.join(root,"current/index.html"),"utf8");
  const entry=body=>body.match(/src="\.\/(assets\/[^"]+\.js)"/)[1];
  const oldEntry=entry(await html());
  browser=await chromium.launch({headless:true,executablePath:process.env.BUDGET_PANDA_CHROMIUM||undefined});
  const ctx=await browser.newContext();
  const unexpected=[];
  await ctx.route("**/*",route=>{
    const u=new URL(route.request().url());
    const base=path.join(root,u.pathname.startsWith("/assets/")?"shared":"current");
    const file=path.resolve(base,"."+(u.pathname==="/"?"/index.html":u.pathname));
    if(u.origin!==origin||!file.startsWith(base+path.sep)){
      unexpected.push("unexpected request");
      return route.abort();
    }
    return route.fulfill({path:file});
  });
  const page=await ctx.newPage();
  page.setDefaultTimeout(7500);
  await page.goto(origin+"/?workspace=device");
  await page.getByRole("button",{name:"Add entry",exact:true}).click();
  const dialog=page.getByRole("dialog",{name:"Ledger entry"});
  await dialog.getByRole("button",{name:"Expense",exact:true}).click();
  await dialog.locator("input[list]").fill("Release drill groceries");
  await dialog.getByLabel(/Amount/).fill("112.50");
  await dialog.getByRole("button",{name:"Save entry"}).click();
  await dialog.waitFor({state:"hidden"});
  const checkRow=async()=>{
    await page.reload();
    const tracker=page.getByRole("button",{name:"Tracker",exact:true}).first();
    await tracker.click();
    const rows=page.getByRole("row").filter({hasText:"Release drill groceries"});
    await rows.first().waitFor();
    assert.equal(await rows.count(),1);
    assert.match(await rows.first().innerText(),/112\.5/);
  };
  await checkRow();
  release("activate","current-build");
  const nextEntry=entry(await html());
  assert.notEqual(nextEntry,oldEntry);
  for(const asset of [oldEntry,nextEntry])assert.ok((await readFile(path.join(root,"shared",asset))).length>0);
  await checkRow();
  release("activate","previous");
  assert.equal(entry(await html()),oldEntry);
  await checkRow();
  release("activate","current-build");
  assert.equal(entry(await html()),nextEntry);
  await checkRow();
  assert.deepEqual(unexpected,[]);
  console.log("Offline Linux upgrade, rollback and reactivation retained one expense and both release entry modules.");
  await ctx.close();
}finally{
  if(browser)await browser.close();
  await rm(dir,{recursive:true,force:true});
}
