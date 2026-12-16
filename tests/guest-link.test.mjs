import assert from 'node:assert/strict';
import test from 'node:test';
import {guestLink,guestProject} from '../src/guest-link.js';
import {tripCategories,knownTripCategories} from '../src/trip-categories.js';

test('guest links carry only public setup and keep household project storage separate',async()=>{
  const p={url:'https://test.supabase.co',key:'sb_publishable_example'};
  const url=guestLink('https://finance.test/app?unused=1#old',p,false,true);
  const storage=new Map(),adapter={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
  let clean;
  assert.deepEqual(await guestProject({config:null},url,adapter,v=>clean=v,async origin=>origin===p.url),p);
  assert.equal(clean,'/app?area=guest&workspace=cloud');
  assert.equal(storage.has('hearth.connection'),false);
  assert.deepEqual(await guestProject({config:null},'https://finance.test/app?area=guest&workspace=cloud',adapter,()=>{}),p);
  assert.deepEqual(await guestProject({config:{pinned:true},pinned:true},url,adapter,()=>{}),{pinned:true});
  assert.throws(()=>guestLink('https://finance.test', {...p,key:'secret'},false,true));
  assert.equal(new URL(guestLink('https://finance.test',p,true,true)).hash,'');
  assert.equal(new URL(guestLink('https://finance.test',null,false,false)).search,'?area=guest');
});
test('grouped trip categories retain existing choices',()=>{
  assert.equal(knownTripCategories.size,Object.values(tripCategories).flat().length);
  for(const c of ['Travel','Accommodation','Food','Local transport','Activities','Shopping','Other','Tolls','Ferries','Visas & permits'])assert.ok(knownTripCategories.has(c));
});

test('a guest invitation cannot redirect a configured deployment to a different project',async()=>{
  const active={url:'https://household.supabase.co',key:'sb_publishable_household'};
  const other={url:'https://different.supabase.co',key:'sb_publishable_different'};
  const storage={getItem:()=>JSON.stringify(other),setItem:()=>assert.fail('unexpected project switch')};
  await assert.rejects(()=>guestProject({config:active},guestLink('https://budget.example',other,false,true),storage,()=>{}),/different Supabase project/);
  assert.deepEqual(await guestProject({config:active},'https://budget.example/?area=guest',storage,()=>{}),active);
});

test('an unfamiliar guest project requires consent before it can be saved or used', async () => {
  const old = {url:'https://old.supabase.co',key:'sb_publishable_old'};
  const next = {url:'https://new.supabase.co',key:'sb_publishable_new'};
  const url = guestLink('https://app.test',next,false,true);
  let saved = JSON.stringify(old), clean;
  const store = {getItem:()=>saved,setItem:(k,v)=>saved=v};
  assert.equal(await guestProject({},url,store,v=>clean=v,()=>false),null);
  assert.deepEqual(JSON.parse(saved),old);
  assert.equal(clean,'/?area=guest&workspace=cloud');
  assert.deepEqual(await guestProject({},url,store,()=>{},origin=>origin===next.url),next);
  assert.deepEqual(await guestProject({},url,store,()=>{},()=>assert.fail('already approved')),next);
  const changedKey=guestLink('https://app.test',{...next,key:'sb_publishable_link'},false,true);
  assert.deepEqual(await guestProject({config:next},changedKey,store,()=>{}),next);
});

test('remembered guest project key rotation is explicit and leaves the old key intact when declined', async () => {
  const before = {url:'https://guest.supabase.co',key:'sb_publishable_original'};
  const after = {...before,key:'sb_publishable_rotated'};
  const invitation = guestLink('https://app.test',after,false,true);
  let value = JSON.stringify(before);
  const store = {getItem:()=>value,setItem:(_,v)=>{value=v}};
  let requested;
  const deny = (origin, replacingKey) => {requested=[origin,replacingKey];return false};
  assert.equal(await guestProject({},invitation,store,()=>{},deny),null);
  assert.deepEqual(requested,[before.url,true]);
  assert.deepEqual(JSON.parse(value),before);
  assert.deepEqual(await guestProject({},'https://app.test/?area=guest',store,()=>{}),before);
  assert.deepEqual(await guestProject({},invitation,store,()=>{},()=>true),after);
  assert.deepEqual(await guestProject({},invitation,store,()=>{},()=>assert.fail('unchanged pair')),after);
  assert.deepEqual(JSON.parse(value),after);
  assert.deepEqual(await guestProject({pinned:true,config:before},invitation,store,()=>{}),before);
});
