import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {Readable} from "node:stream";
import {mkdtempSync,readFileSync,writeFileSync,symlinkSync,rmSync,mkdirSync,cpSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {inspectReleaseExposure} from "../infra/ops/bla-exposure.mjs";
import {verifyWebRelease,emptyMap,mapRoutes,releaseGuard} from "../infra/ops/web-release.mjs";
import {countMapRequests} from "../infra/ops/map-requests.mjs";

const entry="assets/bp-123456789ABC_def.js";
const profile={format:"budget-panda/mobile/1",mode:"browser",apiVersion:1,minClient:1,capabilities:["web"]};
function fixture(t){
  const dest=mkdtempSync(join(tmpdir(),"bp-release-"));
  t.after(()=>rmSync(dest,{recursive:true,force:true}));
  cpSync(new URL("../public/",import.meta.url),dest,{recursive:true});
  mkdirSync(join(dest,"assets"));
  const put=(file,data)=>writeFileSync(join(dest,file),data);
  const js="export default 1;";
  const digest=createHash("sha384").update(js).digest("base64");
  put(entry,js);
  put("index.html",'<script type="module" src="./'+entry+'" integrity="sha384-'+digest+'"></script>');
  put("budget-panda.json",JSON.stringify(profile));
  put("source-index.json",emptyMap);
  put("_redirects",mapRoutes(entry));
  return {dest,put,check:()=>verifyWebRelease(dest,{})};
}

test("BLA release scanner is pinned byte-for-byte to the audited npm file",()=>{
  const file=readFileSync(new URL("../infra/ops/bla-exposure.mjs",import.meta.url));
  assert.equal(createHash("sha256").update(file).digest("hex"),"bb5b7fe9c6f94e55442977fc6dc3da73009722190986615e4e3c77a205236c00");
});

test("clean dist is read-only, offline, complete and includes setup in browser mode",t=>{
  const {check}=fixture(t);
  const {report,integrityTags}=check();
  assert.deepEqual([report.status,report.targetModified,report.networkAccessed,report.filesInspected,integrityTags],["complete",false,false,1,1]);
});

test("build refuses hidden, inline and separate maps or disabled production minification",()=>{
  const build={sourcemap:false,minify:"esbuild",copyPublicDir:false};
  for(const bad of [{sourcemap:true},{sourcemap:"hidden"},{sourcemap:"inline"},{minify:false},{copyPublicDir:true}]){
    assert.throws(()=>releaseGuard(profile).configResolved({build:{...build,...bad}}),/minification/);
  }
});

test("BLA rejects embedded source, external maps, malformed maps and incomplete scans",t=>{
  const {put,check,dest}=fixture(t);
  const map=JSON.stringify({version:3,sources:["a.js"],sourcesContent:["original example"]});
  put(entry,"//# sourceMappingURL=data:application/json;base64,"+Buffer.from(map).toString("base64"));
  assert.equal(inspectReleaseExposure(dest).findings[0].kind,"embedded-source-text");
  assert.throws(check,/BLA found/);
  put(entry,"//# sourceMappingURL=https://example.invalid/a.map");
  assert.throws(check,/BLA found/);
  put(entry,"//# sourceMappingURL=data:application/json;base64,not_base64");
  assert.throws(check,/could not inspect/);
  put(entry,Buffer.alloc(2*1024*1024+1));
  assert.throws(check,/could not inspect/);
});

test("map files, source headers, linked and unlisted files cannot ship",t=>{
  for(const [name,s] of [["private.ts","fixture"],[entry+".map",emptyMap],[".env.local","fake"],["_headers","/*\n  SourceMap: /map"],["sample.csv","//# sourceURL=fixture"]]){
    const x=fixture(t);x.put(name,s);assert.throws(x.check,/Release rejected/);
  }
  const x=fixture(t);
  symlinkSync(join(x.dest,entry),join(x.dest,"linked.js"));
  assert.throws(x.check,/could not inspect/);
});

test("managed releases with SQL or credential material are rejected without printing the bytes",t=>{
  const x=fixture(t);
  const d={...profile,mode:"managed",project:{url:"https://example.invalid",key:"sb_publishable_fixture"},capabilities:["web","auth","rest","pkce"]};
  x.put("budget-panda.json",JSON.stringify(d));
  assert.throws(x.check,/Setup SQL/);
  rmSync(join(x.dest,"setup.sql"));
  assert.equal(x.check().mode,"managed");
  for(const marker of ["sb_secret_"+"testonly".repeat(4),"eyJhbGciOiJIUzI1NiJ9."+Buffer.from(JSON.stringify({role:"service_role"})).toString("base64url")+".fixture"]){
    x.put("sample.csv",marker);
    assert.throws(x.check,e=>/credential|token/.test(e.message)&&!e.message.includes(marker));
  }
});

test("tampered startup file, modified empty marker and external routing fail the gate",t=>{
  for(const [name,s] of [[entry,"export default 2;"],["source-index.json",'{"sources":["private"]}'],["_redirects","/a https://example.invalid 302"]]){
    const x=fixture(t);x.put(name,s);assert.throws(x.check,/integrity|marker/);
  }
});

test("source-map markers are inert and counts exclude all input fields",async()=>{
  assert.deepEqual(JSON.parse(emptyMap),{version:3,sources:[],names:[],mappings:""});
  const data=Readable.from(["/assets/index.js.map?code=example\n/"+entry+".map\n/other.map\n/?q=file.map\n"]);
  assert.deepEqual(await countMapRequests(data),{indexMap:1,bundleMap:1,otherMap:1,ignored:1});
});
