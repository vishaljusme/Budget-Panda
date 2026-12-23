import test from 'node:test';
import assert from 'node:assert/strict';
import {source,methods,incident,readiness} from '../lib/edge-policy.mjs';
test('gateway capabilities are explicit and financial writes use the intended methods',()=>{
 assert.deepEqual(methods('/rest/v1/members'),['GET','HEAD']);
 assert.deepEqual(methods('/rest/v1/records'),['GET','HEAD','POST','PATCH','DELETE']);
 assert.deepEqual(methods('/rest/v1/rpc/hearth_change_record'),['POST']);
 assert.deepEqual(methods('/rest/v1/rpc/bp_move_budget'),['POST']);
 assert.deepEqual(methods('/auth/v1/factors/'+crypto.randomUUID()+'/verify'),['POST']);
 assert.equal(methods('/rest/v1/rpc/hearth_unpublished'),null);
 assert.equal(methods('/auth/v1/admin'),null);
});
test('source identity ignores proxy data without explicit trust and falls back on invalid input',()=>{
 const req={socket:{remoteAddress:'127.0.0.1'},headers:{'x-real-ip':'invalid','x-forwarded-for':'192.0.2.2, 192.0.2.1'}};
 assert.equal(source(req,{}),'127.0.0.1');
 assert.equal(source(req,{BP_TRUST_FRONT:'1'}),'127.0.0.1');
 assert.equal(source(req,{BP_TRUST_ALB:'1'}),'192.0.2.1');
});
test('readiness shares in-flight probes and rechecks after the short cache expires',async()=>{
 let calls=0,now=5;
 const check=readiness(async()=>++calls>1,()=>now);
 assert.deepEqual(await Promise.all([check(),check(),check()]),[false,false,false]);assert.equal(calls,1);
 now+=251;assert(await check());assert.equal(calls,2);
});
test('critical failure alert is bounded and contains no request data',async()=>{
 let sends=0,now=5;
 const fire=incident(async (...args)=>{assert.equal(args.length,0);if(++sends>1)throw Error('offline');return true},()=>now);
 for(const code of [400,403,503,503])assert.equal(await fire(code),undefined);
 assert.equal(await fire(503),'sent');
 for(let i=0;i<10;i++)await fire(500);assert.equal(sends,1);
 now+=300001;await fire(502);await fire(502);assert.equal(await fire(502),'failed');
});
import {guardAction} from '../lib/edge-policy.mjs';
test('synthetic login, recovery and OTP counters are bounded and never expose addresses',async()=>{
 const keys=new Map(),fake={hit:async k=>{keys.set(k,(keys.get(k)||0)+1);return keys.get(k)}};
 const limit=(path,grant)=>guardAction(fake,'192.0.2.2',path,grant,Buffer.from('{"email":"test@example.org"}'),'unit-scope');
 for(let i=0;i<8;i++)await limit('/token','password');
 await assert.rejects(limit('/token','password'),{status:429});
 await limit('/token','refresh_token');
 for(const method of ['/otp','/resend','/recover'])await limit(method);
 await assert.rejects(limit('/recover'),{status:429});
 assert([...keys.keys()].every(k=>!k.includes('@')));
});
