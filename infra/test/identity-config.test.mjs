import assert from "node:assert/strict";
import test from "node:test";
import {readFile} from "node:fs/promises";
import {parseConfig} from "../lib/config.mjs";
import {env,dburl} from "../lib/database.mjs";

test("standalone login configuration requests short email lifetimes, verification and refresh rotation", async()=>{
  const config=parseConfig(JSON.parse(await readFile(new URL("../config.example.json",import.meta.url))));
  const settings=env(config,{DB_AUTH_PASSWORD:"fixture"},"auth");
  assert.equal(settings.GOTRUE_MAILER_OTP_EXP,"900");
  assert.equal(settings.GOTRUE_MAILER_AUTOCONFIRM,"false");
  assert.equal(settings.GOTRUE_SECURITY_REFRESH_TOKEN_ROTATION_ENABLED,"true");
  assert.equal(settings.GOTRUE_EXTERNAL_ANONYMOUS_USERS_ENABLED,"false");
  assert.equal(settings.GOTRUE_SITE_URL,config.site);
  for (const accepted of settings.GOTRUE_URI_ALLOW_LIST.split(",")){
    assert.equal(new URL(accepted).origin,new URL(config.site).origin);
    assert.ok(!accepted.includes("*"));
  }
});

test("remote PostgreSQL application connections require certificate and hostname verification",()=>{
  const url=new URL(dburl({database:{name:"panda",host:"db.example.test",port:5432,network:"tls",ca:"/private/ca.pem"}},"bp_auth","fixture"));
  assert.equal(url.searchParams.get("sslmode"),"verify-full");
  assert.equal(url.searchParams.get("sslrootcert"),"/private/ca.pem");
});
