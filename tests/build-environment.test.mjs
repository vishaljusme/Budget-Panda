import test from "node:test";
import assert from "node:assert/strict";
import config from "../vite.config.js";

test("only the typed public profile and three explicitly public values are defined for the client",()=>{
  const options=config({mode:"test"});
  assert.equal(options.define["import.meta.env.VITE_BP_PUBLIC"],"{}");
  assert.deepEqual(options.envPrefix,[]);
  assert.deepEqual(Object.keys(options.define).sort(),[
    "import.meta.env.VITE_BP_PUBLIC","import.meta.env.VITE_HEARTH_HOSTED","import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY","import.meta.env.VITE_SUPABASE_URL"
  ]);
});

test("the standalone site build strips private configuration and environment values",()=>{
 const old=process.env.BP_CONFIG;process.env.BP_CONFIG="infra/config.example.json";
 try{
  const opts=config({mode:"test"});
  const profile=JSON.parse(opts.define["import.meta.env.VITE_BP_PUBLIC"]);
  assert.equal(profile.mode,"postgres");
  assert.equal(profile.storage.driver,"local");
  assert.equal(profile.display.regions,true);
  assert.deepEqual(Object.keys(profile).sort(),["auth","display","mode","rates","site","storage","version"]);
  for(const name of ["database","backup","JWT_SECRET","/var/lib","127.0.0.1","SMTP","BP_DB_API_PASSWORD"])assert(!JSON.stringify(opts.define).includes(name))
 }finally{if(old===undefined)delete process.env.BP_CONFIG;else process.env.BP_CONFIG=old}
});

test('managed promotion refuses the wrong backend and missing or placeholder public settings',()=>{
 const vars=['BP_EXPECT_MODE','BP_EXPECT_PROJECT','VITE_SUPABASE_URL','VITE_SUPABASE_PUBLISHABLE_KEY'];
 const saved=Object.fromEntries(vars.map(k=>[k,process.env[k]]));
 const build=()=>config({mode:'test'});
 try{
   process.env.BP_EXPECT_MODE='managed';
   assert.throws(build,/Wrong deployment mode/);
   process.env.VITE_SUPABASE_URL='https://one.supabase.co';
   process.env.VITE_SUPABASE_PUBLISHABLE_KEY='sb_publishable_replace_me_at_installation';
   assert.throws(build,/example public key/);
   process.env.VITE_SUPABASE_PUBLISHABLE_KEY='sb_publishable_onlySyntheticForTargetTest';
   process.env.BP_EXPECT_PROJECT='https://two.supabase.co';
   assert.throws(build,/does not match/);
   process.env.BP_EXPECT_PROJECT='https://one.supabase.co/';
   const result=build();
   assert(!JSON.stringify(result.define).includes('BP_EXPECT'));
 }finally{
   for(const key of vars){if(saved[key]===undefined)delete process.env[key];else process.env[key]=saved[key]}
 }
});
