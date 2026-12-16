// Independent, disposable deployment with restricted registration and enforced MFA.
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {createClient} from '@supabase/supabase-js';
import {URI} from 'otpauth';
import {fixture,secret} from './rig.mjs';
import {migrate} from '../lib/database.mjs';
import {run} from '../gateway.mjs';
import {invite} from '../lib/invitation.mjs';
const {c,s,stop}=await fixture();
let close;
try{
 c.auth.registration='invite';c.auth.mfa='required';
 c.display.guests=false;c.display.families=false;c.storage.driver='off';
 await migrate(c,s);
 close=await run(c,s);
 const base='http://127.0.0.1:'+c.ports.gateway;
 for(let i=0;i<80;i++){if((await fetch(base+'/readyz')).ok)break;await wait(180)}
 const email='restricted@bp.example';
 const client=createClient(base,c.publicKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:secret()}});
 const uninvited=await client.auth.signUp({email,password:secret()});assert.equal(uninvited.error?.status,403);
 let otp;
 await invite(c,s,email,{sendMail:async x=>{otp=x.text.match(/code is ([0-9]+)/)?.[1]}});
 assert(otp);
 const login=await client.auth.verifyOtp({email,type:'invite',token:otp});assert(login.data?.session);
 assert.equal((await client.from('members').select('*')).status,403);
 const mfa=await client.auth.mfa.enroll({factorType:'totp',friendlyName:'Test'});
 assert(mfa.data);
 const v=await client.auth.mfa.challengeAndVerify({factorId:mfa.data.id,code:URI.parse(mfa.data.totp.uri).generate()});
 assert(!v.error);
 const created=await client.rpc('hearth_create_family',{p_name:'Test',p_display_name:'Temporary'});assert(!created.error);
 assert.equal((await client.rpc('hearth_add_member',{p_name:'Restricted',p_email:null})).status,403);
 assert.equal((await client.rpc('hearth_guest_by_code',{p_action:'guestTrip',p_code:'AAAAAAAAAAAA'})).status,403);
 assert.equal((await client.from('members').select('*')).data.length,1);
 await client.auth.signOut();
 console.log('Independent invitation-only stack passed. MFA required, public signup denied and guest and member features restricted.');
}finally{close?.();await wait(250);await stop()}
