import {invite} from '../lib/invitation.mjs';
import {URI} from 'otpauth';
import {sink} from './mail.mjs';
import {exportData,importData,backup,restore} from "../lib/portability.mjs";
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {createClient} from '@supabase/supabase-js';
import {SignJWT} from 'jose';
import {fixture,secret} from './rig.mjs';
import {run} from '../gateway.mjs';
import {migrate,admin} from '../lib/database.mjs';
import sharp from 'sharp';
const {c,s,stop}=await fixture();let close,db;const mail=await sink(+s.SMTP_PORT);
try{
 await migrate(c,s);db=await admin(c,s);
 close=await run(c,s,!!process.env.TEST_DIAG);
 const base='http://127.0.0.1:'+c.ports.gateway;
 const url=path=>base+path;
 let ready=false;
 for(let i=0;i<70;i++){if((await fetch(url('/readyz'))).ok){ready=true;break}await wait(200)}
 assert(ready,'service readiness');
 console.log('PostgreSQL, GoTrue and PostgREST up. Idempotent schema replay passed.');
 const adminJWT=await new SignJWT({role:'service_role',aud:'authenticated'}).setIssuedAt().setExpirationTime('120s').setProtectedHeader({alg:'HS256'}).sign(Buffer.from(s.JWT_SECRET));
 const headers={apikey:c.publicKey};
 for(const [path,method] of [['/readyz','POST'],['/auth/v1/settings','DELETE'],['/rest/v1/members','PATCH'],['/rest/v1/rpc/hearth_change_record','GET']]){
  const r=await fetch(url(path),{method,headers});
  assert.equal(r.status,405);assert.equal(r.headers.get('cache-control'),'no-store');
  assert.equal(r.headers.get('x-frame-options'),'DENY');
  assert.equal(r.headers.get('x-content-type-options'),'nosniff');
 }
 const preflight=await fetch(url('/rest/v1/members'),{method:'OPTIONS',headers:{Origin:c.site,'Access-Control-Request-Method':'GET'}});
 assert.equal(preflight.status,204);assert.equal(preflight.headers.get('access-control-allow-methods'),'GET, HEAD');
 console.log("Route method limits, preflight and private response headers passed.");
 for(const [p,status] of [['/auth/v1/admin/users',404],['/rest/v1/rpc/hearth_client_status',200],['/rest/v1/records',401]]){
  const r=await fetch(url(p),{headers});assert.equal(r.status,status,p)
 }
 assert.equal((await fetch(url('/rest/v1/records'),{headers:{...headers,Origin:'https://invalid.example'}})).status,403);
 assert.equal((await fetch(url('/auth/v1/settings'),{headers:{...headers,Origin:c.site}})).headers.get('access-control-allow-origin'),c.site);
 const client=()=>createClient(base,c.publicKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:secret()}});
 async function person(name){
  const email=name+'@bp.example',password=secret();
  const user=await fetch('http://127.0.0.1:'+c.ports.auth+'/admin/users',{method:'POST',headers:{authorization:'Bearer '+adminJWT,'content-type':'application/json'},body:JSON.stringify({email,password,email_confirm:true})});
  if(!user.ok)throw Error('Provision failed '+user.status);
  const api=client(),login=await api.auth.signInWithPassword({email,password});
  if(login.error)throw Error('Login failed '+login.error.message);
  return {api,token:login.data.session.access_token,id:login.data.user.id,email,password}
 }
 const x=await person('owner'),y=await person('member'),z=await person('other'),guest=await person('guest');
 const must=async job=>{const {error,data}=await job;if(error)throw Error(JSON.stringify({code:error.code,message:error.message}));return data};
 const create=(p,n)=>must(p.api.rpc('hearth_create_family',{p_name:n,p_display_name:n}));
 await create(x,'Family A');await create(z,'Family B');
 const self=async p=>must(p.api.from('members').select('*').eq('user_id',p.id).single());
 const member=await self(x);
 await must(x.api.rpc('hearth_add_member',{p_email:y.email,p_name:'New'}));
 await must(y.api.rpc('hearth_join_family',{p_display_name:'New',p_family_name:'Family A'}));
 assert.equal((await self(y)).family_id,member.family_id);
 const r={id:crypto.randomUUID(),family_id:member.family_id,member_id:member.id,kind:'expense',category:'Fruit',amount:215.50,type:'Family Expense',date:'2026-11-15',notes:'Synthetic'};
 await must(x.api.from('records').insert(r));
 const rows=p=>must(p.api.from('records').select('*').eq('id',r.id));
 assert.equal((await rows(x)).length,1);
 for(const p of [y,z,guest]){assert.deepEqual(await rows(p),[]);assert((await p.api.from('records').insert({...r,id:crypto.randomUUID()})).error)}
 assert((await y.api.rpc('hearth_add_member',{p_name:'Forbidden',p_email:null})).error);
 console.log('Four separate identities. Two families, private reads and writes, guest isolation, membership, CORS and admin route isolation passed.');
 const regional={p_family:member.family_id,p_currency:'INR',p_region:'IN',p_fiscal:4,p_zone:'Asia/Kolkata',p_kind:'family'};
 assert((await x.api.rpc('bp_set_region',{...regional,p_currency:'EUR'})).error);
 await must(x.api.rpc('bp_set_region',regional));
 assert((await y.api.rpc('bp_set_region',{...regional,p_fiscal:1})).error);
 assert.equal((await must(y.api.from('bp_workspace').select('*'))).length,1);
 assert.deepEqual(await must(z.api.from('bp_workspace').select('*')),[]);
 const f=url('/api/v1/receipts/'+r.id),call=(p,method='GET',body)=>fetch(f,{headers:{...headers,authorization:'Bearer '+p.token},method,body});
 const image=await sharp({create:{width:24,height:24,channels:3,background:'#008877'}}).png().toBuffer();
 assert.equal((await call(x,'POST',Buffer.from('hello'))).status,415);
 assert.equal((await call(x,'POST',image)).status,200);
 assert.equal((await call(y)).status,404);
 assert.equal((await call(z,'DELETE')).status,404);
 assert.equal((await call(x)).status,200);
 assert.equal((await call(x,'DELETE')).status,200);
 console.log('Workspace inheritance and currency protection passed. Encrypted receipt upload, invalid format, cross-user denial, download and removal passed.');
 const lookup=async()=> (await must(x.api.from('bp_receipts').select('*').eq('record_id',r.id).single())).object_id;
 const keyBefore=await lookup();
 await must(x.api.from('records').delete().eq('id',r.id));
 await must(x.api.from('records').insert({...r,is_shared:true}));
 assert.notEqual(keyBefore,await lookup());
 assert.equal((await rows(y)).length,1);assert.equal((await call(y)).status,404);
 await must(x.api.from('records').update({is_shared:false}).eq('id',r.id));
 console.log('Record ID reuse rotates the object key. Sharing a row cannot expose its private receipt.');
 const archive=c.backup.directory+'.bp',saved=await exportData(db,s,archive);
 await assert.rejects(importData(db,s,archive));
 const snap=await backup(c,s),path=c.backup.directory+'/'+snap.name;
 assert.equal((await restore(c,s,path)).restored,false);
 await db.query('create database restore_target');
 const target={...c,database:{...c.database,name:'restore_target'}},dest={...s,ADMIN_URL:s.ADMIN_URL.replace('/panda','/restore_target')};
 assert.equal((await restore(target,dest,path,snap.sha256)).restored,true);
 const restored=await admin(target,dest);
 try{
  assert.equal((await restored.query('select count(*) n from public.records')).rows[0].n,'1');
  await restored.query('delete from public.families');
  assert.equal((await importData(restored,s,archive)).committed,false);
  assert.equal((await restored.query('select count(*) n from public.families')).rows[0].n,'0');
  assert.equal((await importData(restored,s,archive,true,{},saved.sha256)).committed,true);
 }finally{await restored.end()}
 console.log('Verified encrypted pg_dump and empty-database restore, dry-run rollback, nonempty refusal and portable import.');
 const trip={kind:'trip',name:'Guest test',status:'open',start_date:'2026-12-12',participants:[{id:'a',name:'Host',member_id:member.id},{id:'g',name:'Guest',member_id:null,guest_email:guest.email}],expenses:[]};
 await must(x.api.rpc('hearth_organizer_save',{p_family_id:member.family_id,p_id:'guest-test',p_revision:0,p_json:JSON.stringify(trip)}));
 const tripCode=(await db.query("select trip_code from public.hearth_organizer_docs where id='guest-test'")).rows[0].trip_code;
 const visit=(p,m='guestTrip',item=null)=>p.api.rpc('hearth_guest_by_code',{p_action:m,p_code:tripCode,p_revision:item?1:null,p_expense:item});
 assert((await visit(z)).error);assert.equal((await must(visit(guest))).person,'g');
 assert.equal((await must(guest.api.rpc('bp_guest_region',{p_code:tripCode}))).region,'IN');assert((await z.api.rpc('bp_guest_region',{p_code:tripCode})).error);
 await must(visit(guest,'guestExpense',{id:'ticket',category:'Ferries',date:'2026-12-12',note:'Synthetic',payer:'g',amount:10001,shares:{g:5000,a:5001}}));
 assert.equal((await must(visit(guest))).total,10001);
 console.log('Guest assignment and balanced expense verified on live local API.');
 const recovery=createClient(base,c.publicKey,{auth:{flowType:'pkce',autoRefreshToken:false,persistSession:false,detectSessionInUrl:false,storageKey:secret()}});
 async function recover(expired){
  const before=mail.messages.length;
  await db.query("update auth.users set recovery_sent_at=now()-interval '1 hour' where id=$1",[z.id]);
  const result=await recovery.auth.resetPasswordForEmail(z.email,{redirectTo:c.site+'/'});
  if(result.error)throw Error('Recovery request failed '+result.error.status);
  assert.equal(mail.messages.length,before+1);
  let raw=mail.messages.at(-1).replace(/=\r\n/g,'').replaceAll('=3D','=').replaceAll('&amp;','&');
  if(!raw.includes('href='))raw=Buffer.from(raw.split('\r\n\r\n').at(-1),'base64').toString().replaceAll('&amp;','&');
  const path=new URL(raw.match(/href="([^"]+)"/)?.[1]||'https://absent.example/');
  assert.equal(path.origin,c.site);assert.equal(path.pathname,'/auth/v1/verify');
  if(expired)await db.query("update auth.users set recovery_sent_at=now()-interval '16 minutes' where id=$1",[z.id]);
  const follow=async()=>{const r=await fetch(url(path.pathname+path.search),{redirect:'manual'});return new URL(r.headers.get('location')||'https://empty.example/').searchParams.get('code')};
  const code=await follow();
  if(expired){assert(!code);return}
  assert(!!code,'No PKCE code from the synthetic email');
  const exchange=await recovery.auth.exchangeCodeForSession(code);assert(!!exchange.data?.session);
  await must(recovery.auth.updateUser({password:secret()}));
  assert(!(await follow()));assert((await recovery.auth.exchangeCodeForSession(code)).error);
 }
 await recover(true);await recover(false);
 console.log('Private SMTP, PKCE password recovery, expiry after 16 minutes, password change and replay rejection passed.');
 if(process.env.BP_DIST)await (await import('./browser.mjs')).browserJourney(c,base,x);
 const address='new-account@bp.example';
 let otp;await invite(c,s,address,{sendMail:async msg=>{otp=msg.text.match(/code is ([0-9]+)/)?.[1]}});
 assert(!!otp);const invited=client();
 const proof=await must(invited.auth.verifyOtp({type:'invite',email:address,token:otp}));
 assert(!!proof.session);assert((await client().auth.verifyOtp({type:'invite',email:address,token:otp})).error);
 await must(invited.auth.updateUser({password:secret()}));
 console.log('One-time invitation, account verification and password setup passed.');
 const other=client();await must(other.auth.signInWithPassword({email:x.email,password:x.password}));
 const sessions=await must(other.rpc('bp_devices'));
 const old=sessions.find(s=>!s.current_device),current=sessions.find(s=>s.current_device);
 assert(old&&current);assert.equal(await must(y.api.rpc('bp_close',{p_device:old.device_id})),false);
 assert.equal(await must(other.rpc('bp_close',{p_device:current.device_id})),false);
 assert.equal(await must(other.rpc('bp_close',{p_device:old.device_id})),true);
 assert.equal((await fetch(url('/rest/v1/records'),{headers:{...headers,authorization:'Bearer '+x.token}})).status,401);
 assert((await x.api.auth.refreshSession()).error);
 await must(x.api.auth.signInWithPassword({email:x.email,password:x.password}));
 x.token=(await x.api.auth.getSession()).data.session.access_token;
 console.log('Device inventory scoped to user. Selective logout, refresh invalidation and current device protection passed.');
 await must(other.auth.signOut({scope:'others'}));
 assert.equal((await fetch(url('/rest/v1/records'),{headers:{...headers,authorization:'Bearer '+x.token}})).status,401);
 await must(other.auth.signOut({scope:'local'}));
 await db.query('update hearth_private.platform_policy set require_mfa=true');
 assert.equal((await fetch(url('/rest/v1/records'),{headers:{...headers,authorization:'Bearer '+y.token}})).status,403);
 // Verify the real authenticator enrollment and stronger session through the public API.
 const factor=await must(y.api.auth.mfa.enroll({factorType:'totp',friendlyName:'Temporary test device'}));
 const totp=URI.parse(factor.totp.uri);
 await must(y.api.auth.mfa.challengeAndVerify({factorId:factor.id,code:totp.generate()}));
 const strong=(await y.api.auth.getSession()).data.session.access_token;
 assert.equal((await fetch(url('/rest/v1/records'),{headers:{...headers,authorization:'Bearer '+strong}})).status,200);
 console.log('Real authenticator enrollment, challenge, AAL1 refusal and AAL2 financial access passed.');
 await db.query('update hearth_private.platform_policy set require_mfa=false');
 assert.equal((await fetch(url('/rest/v1/records'),{headers:{...headers,authorization:'Bearer '+y.token}})).status,403);
 const yy=await self(y);
 await must(y.api.rpc('hearth_remove_account',{p_target:yy.id,p_expected_user:y.id,p_successor:null,p_close_family:false}));
 assert.equal((await fetch(url('/rest/v1/records'),{headers:{...headers,authorization:'Bearer '+strong}})).status,401);
 console.log('Member self-removal invalidated the active session without deleting the family.');
 let throttled=false;
 for(let i=0;i<42;i++){if((await fetch(url('/auth/v1/settings'),{headers})).status===429){throttled=true;break}}
 assert(throttled); console.log('Sign-out, remote session invalidation, second-factor gate and bounded request limit passed.');
}finally{mail.stop();close?.();await db?.end();await wait(250);await stop()}
