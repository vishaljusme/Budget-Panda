// Synthetic PostgreSQL planner sample. The query matches the monthly family ledger.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {PGlite} from "@electric-sql/pglite";
const db=new PGlite();
try {
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key,email text unique,email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;`);
  await db.exec(await readFile(new URL("../public/setup.sql",import.meta.url),"utf8"));
  await db.exec(`insert into auth.users select gen_random_uuid(), 'family'||n||'@example.test',now() from generate_series(1,32) n;
    insert into public.families(name,master_id) select email,id from auth.users;
    insert into public.members(family_id,user_id,name,role) select id,master_id,'Owner','master' from public.families;
    insert into public.records(family_id,member_id,date,kind,category,type,amount)
      select m.family_id,m.id,date '2026-01-01'+n,'expense','Travel','Transport',10
      from public.members m cross join generate_series(0,364) n;
    analyze public.records; analyze public.members; analyze public.families;`);
  const {id,master_id}= (await db.query("select id,master_id from public.families limit 1")).rows[0];
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[master_id]);
  await db.exec("set role authenticated");
  const filters="from public.records where family_id=$1 and date >= date '2026-11-01' and date < date '2026-12-01'";
  const {rows}=await db.query("explain (format json) select * "+filters+" order by date,id",[id]);
  const plan=JSON.stringify(rows);
  assert.ok(plan.includes("hearth_month_records"),"Planner selected the family and date index");
  assert.equal((await db.query("select count(*)::integer as count "+filters,[id])).rows[0].count,30);
  console.log("Monthly ledger: authenticated PostgreSQL planner used hearth_month_records on 11,680 synthetic entries across 32 households; 30 rows matched.");
} finally {await db.close();}
