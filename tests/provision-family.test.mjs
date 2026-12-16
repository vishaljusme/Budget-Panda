import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
test("provisioning is restricted, idempotent and atomic and members join using verified email", async () => {
  const db = new PGlite();
  const master = randomUUID(),
    member = randomUUID();
  const emails = ["master@example.test", "a@example.test", "b@example.test"];
  const rpc = (p) =>
    db.query("select public.hearth_provision_profiles($1,$2,$3,$4,$5,$6) as value", [...p,"Test household","Taylor","Morgan"]);
  try {
    await db.exec(`create role anon;create role authenticated;create role service_role;
      create schema auth;create table auth.users(id uuid primary key,email text unique,email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`);
    await db.exec(
      await readFile(new URL("../public/setup.sql", import.meta.url), "utf8"),
    );
    await db.exec(
      await readFile(
        new URL("../provision/verified-family.sql", import.meta.url),
        "utf8",
      ),
    );
    for (const role of ["anon", "authenticated"]) {
      await db.exec("set role " + role);
      await assert.rejects(rpc(emails), /permission denied/);
      await db.exec("reset role");
    }
    await db.query("insert into auth.users values ($1,$2,null),($3,$4,null)", [
      master,
      emails[0],
      member,
      emails[1],
    ]);
    await db.exec("set role service_role");
    await assert.rejects(rpc(emails), /confirm/);
    await db.exec("reset role");
    await db.query(
      "update auth.users set email_confirmed_at=now() where id=$1",
      [master],
    );
    await db.exec("set role service_role");
    const first = (await rpc(emails)).rows[0].value;
    assert.equal(first.profiles, 3);
    assert.deepEqual((await rpc(emails)).rows[0].value, first);
    await assert.rejects(
      rpc([emails[0], "other@example.test", emails[2]]),
      /details differ/,
    );
    await db.exec("reset role");
    assert.equal(
      (await db.query("select count(id)::int as total from public.members"))
        .rows[0].total,
      3,
    );
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      member,
    ]);
    await db.exec("set role authenticated");
    await assert.rejects(
      db.query("select public.hearth_join_family('Taylor','Test household')"),
      /erify/,
    );
    await db.exec("reset role");
    await db.query(
      "update auth.users set email_confirmed_at=now() where id=$1",
      [member],
    );
    await db.exec("set role authenticated");
    assert.equal(
      (
        await db.query(
          "select public.hearth_join_family('Taylor','Test household') as id",
        )
      ).rows[0].id,
      first.family_id,
    );
    assert.equal(
      (await db.query("select count(*)::int as total from public.members"))
        .rows[0].total,
      1,
    );
  } finally {
    await db.close();
  }
});

import {provisionFamily} from "../provision/family.mjs";
const fixture = {SUPABASE_URL:"https://fixture.supabase.co",SUPABASE_SECRET_KEY:"sb_secret_fixture",
  HEARTH_MASTER_EMAIL:"main@example.test", HEARTH_MEMBER_ONE_EMAIL:"one@example.test", HEARTH_MEMBER_TWO_EMAIL:"two@example.test",
  HEARTH_FAMILY_NAME:"Garden", HEARTH_MEMBER_ONE_NAME:"First", HEARTH_MEMBER_TWO_NAME:"Second"};
test("provisioning exposes only the supported operator instructions",async()=>{
  for(const [status,reply,expected] of [
    [500,{message:"synthetic provider diagnostic"},"Provisioning failed. Review the Supabase project logs."],
    [403,{message:"synthetic provider diagnostic"},"Check the server-side provisioning credentials."],
    [429,{},"Too many provisioning requests. Try again later."],
    [404,{code:"PGRST202"},"Install provision/verified-family.sql in your Supabase SQL Editor first."],
    [400,{message:"The master must sign up and confirm this email first."},"The master must sign up and confirm this email first."],
  ])await assert.rejects(provisionFamily(fixture,async()=>Response.json(reply,{status})),{message:expected});
  await assert.rejects(provisionFamily(fixture,async()=>{throw Error("synthetic network diagnostic")}),{message:"Could not reach the provisioning service. Check the project URL and connectivity."});
});

test("the provisioning client sends only the six documented fields to the chosen HTTPS RPC", async () => {
  // Capture a normal provisioning request with synthetic inputs. No provider is contacted.
  const calls = [];
  const result = await provisionFamily({...fixture, OPERATOR_NOTE: "local fixture note"}, async (url, request) => {
    calls.push({url, request});
    return Response.json({family_id:"fixture-family", profiles:3});
  });
  assert.equal(calls.length, 1);
  const [{url, request}] = calls;
  assert.equal(result.profiles, 3);
  assert.equal(url, fixture.SUPABASE_URL + "/rest/v1/rpc/hearth_provision_profiles");
  assert.equal(request.method, "POST");
  assert.equal(request.redirect, "error");
  assert.equal(request.credentials, "omit");
  assert.equal(request.headers.apikey, fixture.SUPABASE_SECRET_KEY);
  assert.equal(new Headers(request.headers).has("Authorization"), false);
  assert.deepEqual(JSON.parse(request.body), {
    p_family_name:"Garden", p_first_name:"First", p_second_name:"Second",
    p_master_email:"main@example.test", p_first_email:"one@example.test", p_second_email:"two@example.test",
  });
});
