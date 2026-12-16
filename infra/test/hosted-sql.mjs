// Minimal storage-policy model. This cannot validate the hosted object or auth service.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
const db=new PGlite();
const value=async(s,a)=>Object.values((await db.query(s,a)).rows[0])[0];
const sql=file=>readFile(new URL(file,import.meta.url),'utf8');
const owner=crypto.randomUUID(),other=crypto.randomUUID(),expense=crypto.randomUUID();
async function role(id){
 await db.exec("reset role");
 await value("select set_config('request.jwt.claim.sub',$1,false)",[id||'']);
 await db.exec(id?'set role authenticated':'set role anon')
}
try{
 await db.exec(`
 create role anon;create role authenticated;create schema auth;
 create table auth.users(id uuid primary key, email text unique,email_confirmed_at timestamptz);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create schema storage;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(bucket_id text,name text,primary key(bucket_id,name));
 grant usage on schema storage to anon,authenticated;
 grant select,insert,delete,update on storage.objects to anon,authenticated;
 alter table storage.objects enable row level security;
 create policy sample_existing_read on storage.objects for select using (true);
 create policy sample_existing_update on storage.objects for update using (true) with check(true);
 insert into storage.objects values ('unrelated','icon.png');
 `);
 await db.query("insert into auth.users values ($1,'owner@bp.test',now()),($2,'other@bp.test',now())",[owner,other]);
 await db.exec(await sql('../../public/setup.sql'));
 for(let round=0;round<2;round++)for(const file of ['004-regions','005-receipts','006-supabase-storage','008-guest-preferences'])await db.exec(await sql('../sql/'+file+'.sql'));
 await role(owner);
 const family=await value("select public.hearth_create_family('First','Owner')");
 const member=await value('select id from public.members');
 await db.query("select public.bp_set_region($1,'INR','IN',4,'Asia/Kolkata','personal')",[family]);
 await db.query("insert into public.records(id,family_id,member_id,date,kind,category,type,amount) values($1,$2,$3,current_date,'expense','Test','Other',42)",[expense,family,member]);
 const name=await value("select object_id::text||'.jpg' from public.bp_receipts");
 await db.query("insert into storage.objects values('bp-receipts',$1)",[name]);
 assert.equal((await db.query("update storage.objects set name='changed' where bucket_id='bp-receipts'")).affectedRows,0);
 assert.equal(Number(await value('select count(*) from storage.objects')),2);
 for(const id of [other,null]){
  await role(id);
  assert.equal(Number(await value('select count(*) from storage.objects')),1);
  assert.equal(await value('select name from storage.objects'),'icon.png');
  assert.equal((await db.query("delete from storage.objects where name=$1",[name])).affectedRows,0);
  await assert.rejects(db.query("insert into storage.objects values('bp-receipts','bad.jpg')"));
 }
 await role(owner);
 assert.equal((await db.query("delete from storage.objects where name=$1",[name])).affectedRows,1);
 console.log('Optional Supabase SQL replay, regional settings, private object insert/read/delete, immutable receipt and unrelated public bucket preserved.');
}finally{await db.close()}
