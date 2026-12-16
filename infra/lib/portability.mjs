// Offline administrative operations. Never imported by a web route.
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir,readdir,stat,unlink} from 'node:fs/promises';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import pg from 'pg';
import {bucket,seal,unseal,uuid,notify} from './services.mjs';
import {admin} from './database.mjs';

const tables=['families','members','records','hearth_series','hearth_organizer_docs','bp_workspace','bp_receipts'];
const digest=b=>createHash('sha256').update(b).digest('hex');
const fail=msg=>{throw Error(msg)};
const key=s=>{
 if(Buffer.from(s.BACKUP_KEY||'','base64').length!==32||s.BACKUP_KEY===s.FILE_KEY)fail('Use a dedicated 32-byte base64 backup key');
 return s.BACKUP_KEY
};
export async function transferDB(c,s){
 if(!process.env.BP_TRANSFER_URL)return admin(c,s);
 const u=new URL(process.env.BP_TRANSFER_URL);
 if(!['postgres:','postgresql:'].includes(u.protocol)||u.search||u.hash||!u.username||!u.pathname.slice(1))fail('Use a direct PostgreSQL migration URI without options');
 const db=new pg.Client({host:u.hostname,port:Number(u.port||5432),database:u.pathname.slice(1),user:decodeURIComponent(u.username),password:decodeURIComponent(u.password),connectionTimeoutMillis:10000,ssl:{rejectUnauthorized:true,...(process.env.BP_TRANSFER_CA?{ca:await readFile(process.env.BP_TRANSFER_CA)}:{})}});
 await db.connect();return db
}
async function readTables(db){
 const data={};
 for(const t of tables){
  const present=(await db.query('select to_regclass($1) as t',['public.'+t])).rows[0].t;
  if(!present&&t.startsWith('bp_'))continue;
  if(!present)fail("Missing financial table");
  // Preserve numeric precision and nested JSON from PostgreSQL without a JS number round trip.
  data[t]=(await db.query('select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text collate "C"),\'[]\')::text as v from public.'+t+' r')).rows[0].v
 }
 return data
}
async function canonical(db){
 await db.query("set local timezone='UTC';set local row_security=off;set local statement_timeout='90s';set local search_path=pg_catalog")
}
function counts(data){return Object.fromEntries(Object.entries(data).map(([t,v])=>[t,JSON.parse(v).length]))}
export async function exportData(db,s,path){
 await db.query('begin isolation level repeatable read read only');
 try{
  await canonical(db);
  const data=await readTables(db);
  const ids=(await db.query('select id,lower(email) as email,email_confirmed_at is not null as verified from auth.users where id in(select user_id from public.members union select master_id from public.families)')).rows;
  if(ids.some(a=>!a.email||!a.verified))fail("Resolve unverified members before transfer");
  const bytes=seal(Buffer.from(JSON.stringify({format:1,data,ids})),key(s),'finance-v1');
  await writeFile(path,bytes,{flag:'wx',mode:0o600});
  return {sha256:digest(bytes),records:counts(data),accounts:ids.length}
 }finally{await db.query('rollback')}
}
export async function importData(db,s,path,apply=false,map={},approvedHash=''){
 const bytes=await readFile(path);
 if(apply&&digest(bytes)!==approvedHash)fail("Review and supply the dry-run SHA-256 to commit");
 const {format,data,ids}=JSON.parse(unseal(bytes,key(s),'finance-v1'));
 if(format!==1||tables.slice(0,5).some(t=>!Object.hasOwn(data,t))||Object.keys(data).some(k=>!tables.includes(k)))fail("Unknown export format");
 await db.query('begin isolation level serializable');
 try{
  await canonical(db);
  await db.query('lock table public.families,public.members,public.records in access exclusive mode');
  const existing=await readTables(db);
  if(Object.values(existing).some(v=>v!=='[]'))fail('Restore only to an empty financial workspace');
  if(Object.keys(data).some(k=>!existing[k]))fail("Apply optional destination extensions first");
  const mapping=new Set();
  for(const i of ids){
   const target=map[i.id]||i.id;
   if(!uuid(target)||mapping.has(target))fail("Identity map must be one to one");
   const check=await db.query("select id from auth.users where id=$1 and lower(email)=$2 and email_confirmed_at is not null for share",[target,i.email]);
   if(check.rowCount!==1)fail('Provision verified destination accounts and review the explicit UUID map');
   mapping.add(target)
  }
  for(const t of ['families','members']){
   const col=t==='families'?'master_id':'user_id';
   data[t]=JSON.stringify(JSON.parse(data[t]).map(row=>{
    if(row[col]){if(!ids.some(i=>i.id===row[col]))fail("No owner found");row[col]=map[row[col]]||row[col]}
    return row
   }))
  }
  for(const t of tables){
   if(!data[t])continue;
   if(t==='bp_receipts')await db.query('delete from public.bp_receipts'); // only fresh trigger rows within this transaction
   await db.query('insert into public.'+t+' select * from jsonb_populate_recordset(null::public.'+t+',$1::jsonb)',[data[t]]);
   const v=(await db.query('select coalesce(jsonb_agg(r order by r::text collate "C"),\'[]\')::text as v from jsonb_array_elements($1::jsonb) r',[data[t]])).rows[0].v;
   data[t]=v;
  }
  const check=await readTables(db);
  for(const t of Object.keys(data))if(check[t]!==data[t])fail("Destination comparison failed for "+t);
  await db.query(apply?'commit':'rollback');return {committed:apply,sha256:digest(bytes),verified:counts(data)}
 }catch(e){await db.query('rollback');throw e}
}
// A full snapshot is for a compatible, isolated cluster with the same roles and versions.
function pgTool(c,s,cmd,args,input){
 const u=new URL(s.ADMIN_URL),d=c.database;
 const env={PATH:process.env.PATH,PGHOST:d.host,PGPORT:String(d.port),PGDATABASE:d.name,PGUSER:decodeURIComponent(u.username),PGPASSWORD:decodeURIComponent(u.password),PGCONNECT_TIMEOUT:'10',PGSSLMODE:d.network==='tls'?'verify-full':'disable',...(d.ca?{PGSSLROOTCERT:d.ca}:{})};
 const p=spawnSync(cmd,args,{env,input,maxBuffer:256*1024*1024,timeout:300000});
 if(p.status!==0)fail(cmd+' failed. Check client version, permissions, role inventory, storage and size.');
 return p.stdout
}
export async function backup(c,s){
 const db=await admin(c,s);await db.end();
 const k=key(s),where=c.backup;
 await mkdir(where.directory,{mode:0o700,recursive:true});
 const body=pgTool(c,s,'pg_dump',['--format=custom','--no-password']);
 pgTool(c,s,'pg_restore',['--list'],body);
 const bytes=seal(body,k,'postgres-v1'),name=new Date().toISOString().replace(/[.:]/g,'-')+'.bp';
 const path=join(where.directory,name);
 await writeFile(path,bytes,{flag:'wx',mode:0o600});
 if(digest(await readFile(path))!==digest(bytes))fail("Snapshot verification failed");
 if(where.bucket){
  const target=await bucket({driver:'s3',bucket:where.bucket},s);
  await target.put('backups/'+name,bytes);
  if(digest(await target.get('backups/'+name))!==digest(bytes))fail('Remote verification failed')
 }
 await notify(c,s,'backup').catch(()=>console.warn('Notification failed'));
 return {name,sha256:digest(bytes)}
}
export async function prune(c){
 const list=(await readdir(c.backup.directory)).filter(x=>/^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-\d{3}Z\.bp$/.test(x)).sort();
 for(const n of list.slice(0,-2)){
  const p=join(c.backup.directory,n),f=await stat(p);
  if(f.isFile()&&f.mtimeMs<Date.now()-c.backup.days*86400000)await unlink(p)
 }
}
export async function restore(c,s,path,approvedHash){
 const db=await admin(c,s);
 try{
  const bytes=await readFile(path),body=unseal(bytes,key(s),'postgres-v1');
  pgTool(c,s,'pg_restore',['--list'],body);
  if(approvedHash){
   if(digest(bytes)!==approvedHash)fail("Invalid file digest");
   if((await db.query("select 1 from pg_namespace where nspname in ('auth','hearth_private') union select 1 from pg_class where relnamespace='public'::regnamespace")).rowCount)fail('Use a new, empty database');
   pgTool(c,s,'pg_restore',['--no-password','--single-transaction','--exit-on-error','--dbname',c.database.name],body);
   if((await db.query('select public.hearth_client_status() as v')).rows[0].v<7)fail('Verify the restored version before switching traffic');
  }
  return {sha256:digest(bytes),restored:!!approvedHash}
 }finally{await db.end()}
}
export async function copyFiles(c,s,next,t,apply=false){
 const from=await bucket(c.storage,s),to=await bucket(next.storage,t);let files=0,copied=0;
 for await(const k of from.list()){
  const original=unseal(await from.get(k),s.FILE_KEY,k);files++;
  if(!apply)continue;
  try{await to.put(k,seal(original,t.FILE_KEY,k));copied++}catch(e){if(!['EEXIST','PreconditionFailed'].includes(e.code||e.name))throw e}
  if(!unseal(await to.get(k),t.FILE_KEY,k).equals(original))fail('Content mismatch. Destination left untouched.')
 }
 return {files,copied}
}
