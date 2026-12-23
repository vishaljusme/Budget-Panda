import assert from "node:assert/strict";
import test from "node:test";
import {finishCallback, projectFetch, takeCallback} from "../src/project-auth.js";
import {watchGuestSession} from "../src/guest-session.js";
import {hostedSessionRequest, withTabSession} from "../src/family-auth.js";
import {familyRequest} from "../src/family-request.js";

const origin = "https://workspace.example.test";
const sample = "private-provider-diagnostic";
const account = {id:"profile",family_id:"home",name:"Fixture",role:"master",mustChange:false};
const signedIn = token => Response.json({account,tabSession:token});
const expired = () => new Response(null,{status:401});
const noDetails = e => typeof e.message === "string" && e.message.length>5 && !e.message.includes(sample);

test("project requests enforce no-store with redirects, ambient credentials and referrers off",async()=>{
  const opts=[];
  const send=projectFetch(origin,async(_,init)=>{opts.push(init);return Response.json({})});
  for(const path of ["/auth/v1/settings","/rest/v1/members","/storage/v1/object/private"]){
    await send(origin+path,{cache:"default"});
  }
  for(const init of opts){
    assert.equal(init.cache,"no-store");
    assert.equal(init.redirect,"error");
    assert.equal(init.credentials,"omit");
    assert.equal(init.referrerPolicy,"no-referrer");
  }
});
test("one authorization code survives processing, temporary metadata leaves history",()=>{
  let cleaned;
  const cb=takeCallback(origin+"/?workspace=cloud&area=guest&code=sample&state=temp&session_state=transient#overview",u=>cleaned=u);
  assert.deepEqual(cb,{code:"sample"});
  assert.equal(cleaned,"/?workspace=cloud&area=guest#overview");
});
test("unsupported sign-in formats are cleared, including ID tokens and error links",()=>{
  for(const suffix of ["#id_token=fixture","?token=fixture","?error_uri=fixture","?code_verifier=fixture","?code=sample#id_token=fixture"]){
    let cleaned;
    const result=takeCallback(origin+"/app/"+suffix,u=>cleaned=u);
    assert.equal(cleaned,"/app/");
    assert.ok(result?.error && !result.code);
  }
});
test("family recovery converts rejected promises to safe guidance",async()=>{
  await assert.rejects(finishCallback({exchangeCodeForSession:async()=>{throw Error(sample)}},{code:"fixture"}),noDetails);
});
test("guest callback failure emits no unreviewed provider diagnostic",async()=>{
  let notice;
  const auth={onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),exchangeCodeForSession:async()=>{throw Error(sample)}};
  const stop=watchGuestSession(auth,{code:"fixture"},assert.fail,text=>notice=text);
  await new Promise(r=>setImmediate(r));stop();
  assert.ok(noDetails(Error(notice)));
});
test("a hosted session read drops the expired tab token",async()=>{
  await hostedSessionRequest({action:"login"},undefined,async()=>signedIn("expired-tab"));
  assert.equal(withTabSession({}).tabSession,"expired-tab");
  assert.equal((await hostedSessionRequest(null,undefined,expired)).status,"signedOut");
  assert.equal(withTabSession({}).tabSession,undefined);
});
test("a tab credential is committed only with a validated account",async()=>{
  await hostedSessionRequest({action:"logout"},undefined,async()=>Response.json({account:null}));
  await assert.rejects(hostedSessionRequest({action:"login"},undefined,async()=>Response.json({account:{},tabSession:"not-confirmed"})));
  assert.equal(withTabSession({}).tabSession,undefined);
});
test("late hosted session reads cannot restore a tab credential after logout",async()=>{
  await hostedSessionRequest({action:"login"},undefined,async()=>signedIn("old-tab"));
  let release;
  const old=hostedSessionRequest(null,undefined,()=>new Promise(done=>release=done));
  await hostedSessionRequest({action:"logout"},undefined,async()=>Response.json({account:null}));
  release(signedIn("old-tab"));
  await old;
  assert.equal(withTabSession({}).tabSession,undefined);
});
test("hosted sign-in never copies an unreviewed service diagnostic",async()=>{
  await assert.rejects(hostedSessionRequest({action:"login"},undefined,async()=>Response.json({error:sample},{status:503})),noDetails);
});
test("hosted ledger never copies an unreviewed service diagnostic",async t=>{
  t.mock.method(globalThis,"fetch",async()=>Response.json({error:sample},{status:503}));
  await assert.rejects(familyRequest("2026-11","profile"),noDetails);
});
test("stale callback results and late notifications do not reopen a closed guest desk",async()=>{
  let notify,complete;
  const changes=[];
  const auth={onAuthStateChange(fn){notify=fn;return {data:{subscription:{unsubscribe(){}}}}},exchangeCodeForSession:()=>new Promise(done=>complete=done)};
  const stop=watchGuestSession(auth,{code:"fixture"},id=>changes.push(id),assert.fail);
  notify("SIGNED_OUT",null);stop();
  complete({data:{session:{user:{id:"old"}}}});
  await new Promise(r=>setImmediate(r));
  assert.deepEqual(changes,[null]);
});

test("an ended session and authentication errors retain useful, approved instructions",async()=>{
  await assert.rejects(hostedSessionRequest({action:"login"},undefined,expired), /family name/);
  await assert.rejects(hostedSessionRequest({action:"login"},undefined,async()=>Response.json({error:sample},{status:429})), /Too many requests/);
  await assert.rejects(hostedSessionRequest({action:"login"},undefined,async()=>{throw Error(sample)}), noDetails);
});

test("expired ledger sessions clear the correct tab, while old denials do not sign out a new login",async t=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,"window");
  const events=[];
  Object.defineProperty(globalThis,"window",{configurable:true,value:{dispatchEvent:e=>events.push(e.type)}});
  t.after(()=>{if(original)Object.defineProperty(globalThis,"window",original);else delete globalThis.window});
  let resolve;
  t.mock.method(globalThis,"fetch",async(url,options)=>{
    assert.equal(url,"/api/family");
    assert.equal(options.method,"POST");
    assert.equal(options.cache,"no-store");
    assert.equal(options.referrerPolicy,"no-referrer");
    return new Promise(done=>resolve=done);
  });
  const login=token=>hostedSessionRequest({action:"login"},undefined,async()=>signedIn(token));
  await login("earlier");
  const earlier=familyRequest("2026-11","profile");
  await login("current");
  resolve(expired());await assert.rejects(earlier,/Sign in again/);
  assert.equal(withTabSession({}).tabSession,"current");
  assert.deepEqual(events,[]);
  const current=familyRequest("2026-11","profile");
  resolve(expired());await assert.rejects(current,/Sign in again/);
  assert.equal(withTabSession({}).tabSession,undefined);
  assert.deepEqual(events,["hearth-family-expired"]);
});

test("ordinary page anchors and approved invitation details survive callback housekeeping",()=>{
  let clean;
  const take=s=>takeCallback(origin+s,v=>clean=v);
  assert.equal(take("/?workspace=device#overview"),null);
  assert.equal(clean,undefined);
  assert.equal(take("/?area=guest&state=transient#project=fixture&key=sample"),null);
  assert.equal(clean,"/?area=guest#project=fixture&key=sample");
  assert.ok(take("/?workspace=cloud&code=%20").error);
  assert.equal(clean,"/?workspace=cloud");
});
