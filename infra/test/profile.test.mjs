import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {parseConfig,projectConfig} from '../lib/config.mjs';
import {copyFiles} from '../lib/portability.mjs';
import {seal,unseal,bucket} from '../lib/services.mjs';
import {convertReport,translate,preferences} from '../../src/platform.js';
const sample=JSON.parse(await readFile(new URL('../config.example.json',import.meta.url)));
const managed=JSON.parse(await readFile(new URL('../managed.example.json',import.meta.url)));
const values=()=>structuredClone(sample);
for(const [key,patch] of Object.entries({
 'cloud secret':c=>c.publicKey='sb_secret_test',
 'unexpected client option':c=>c.display.database='bad',
 'unencrypted remote host':c=>c.database.host='example.org',
 'short session password':c=>c.auth.minPassword=7,
 'transport collision':c=>c.ports.gateway=c.ports.auth,
 'wrong identity':c=>c.auth.provider='supabase',
 'bad storage':c=>c.storage.driver='supabase',
 'anonymous root':c=>c.storage.root='/',
 'insecure endpoint':c=>c.site='http://server.test',
 'remote object origin':c=>c.storage.endpoint='http://r2.example',
 'disabled currency':c=>c.display.currency='BRL',
 'unknown zone':c=>c.display.timezone='unknown',
 'unsupported language':c=>c.display.language='xyz'
})){
 test('refuse '+key,()=>{const c=values();patch(c);assert.throws(()=>parseConfig(c))})
}
for(const m of ['managed','self-hosted','browser','postgres']){
 test(m+' configuration projection',()=>{
 const c=parseConfig(m==='browser'?{site:sample.site,mode:m,auth:{provider:'local'}}:m==='postgres'?sample:{...managed,mode:m});
 const pub=projectConfig(c);
 for(const key of ['database','ports','bucketRoot','secrets','backup','bind','serviceRole'])assert(!Object.hasOwn(pub,key));
 assert.equal(pub.mode,m)
 })
}
test('storage key binding and migration verification',async()=>{
 const d=await mkdtemp(join(tmpdir(),'bp-move-'));
 try{
 const local=root=>({storage:{driver:'local',root:join(d,root)}});
 const one=local('a'),two=local('b'),s={FILE_KEY:randomBytes(32).toString('base64')},t={FILE_KEY:randomBytes(32).toString('base64')},k='records/'+crypto.randomUUID(),v=Buffer.from('sample');
 const a=await bucket(one.storage,s),b=await bucket(two.storage,t);
 const encrypted=seal(v,s.FILE_KEY,k);
 await a.put(k,encrypted);
 assert.throws(()=>unseal(encrypted,s.FILE_KEY,'records/'+crypto.randomUUID()));
 encrypted[29]^=1;assert.throws(()=>unseal(encrypted,s.FILE_KEY,k));
 assert.deepEqual(await copyFiles(one,s,two,t),{files:1,copied:0});
 assert.deepEqual(await copyFiles(one,s,two,t,true),{files:1,copied:1});
 assert.deepEqual(unseal(await b.get(k),t.FILE_KEY,k),v);
 assert.deepEqual(await copyFiles(one,s,two,t,true),{files:1,copied:0});
 }finally{await rm(d,{recursive:true,force:true})}
});
test('localization fallback, currency conversion and no missing-rate relabel',()=>{
 const p={...preferences('fixture'),unit:'USD',rate:'84',numbers:'en-US'};
 assert.equal(convertReport(168,p),'$2.00');assert.equal(convertReport(168,{...p,rate:''}),null);
 for(const lang of ['ta','hi','es','fr'])assert.notEqual(translate("Settings",lang),"Settings");
});
