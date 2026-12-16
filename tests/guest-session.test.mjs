import test from "node:test";
import assert from "node:assert/strict";
import {watchGuestSession} from "../src/guest-session.js";

test("guest desk follows sign-out and account changes and ignores late events after cleanup",()=>{
  let notify,unsubscribed=false;
  const auth={onAuthStateChange(fn){notify=fn;return {data:{subscription:{unsubscribe(){unsubscribed=true}}}}}};
  const ids=[];
  const stop=watchGuestSession(auth,null,id=>ids.push(id),assert.fail);
  notify("INITIAL_SESSION",{user:{id:"first"}});
  notify("SIGNED_OUT",null);
  notify("SIGNED_IN",{user:{id:"second"}});
  stop();notify("TOKEN_REFRESHED",{user:{id:"second"}});
  assert.deepEqual(ids,["first",null,"second"]);
  assert.ok(unsubscribed);
});

import {lostGuestAccess} from "../src/guest-session.js";

test("an expired identity or a withdrawn trip assignment closes the guest desk",()=>{
  for(const action of ["guestTrip","guestExpense","guestStatus"]){
    assert.equal(lostGuestAccess(action,401,{}),true);
    assert.equal(lostGuestAccess(action,403,{message:"This trip is unavailable to this account."}),true);
  }
  assert.equal(lostGuestAccess("guestTrip",403,{}),true);
  assert.equal(lostGuestAccess("guestTrip",400,{code:"42501"}),true);
});

test("a closed trip, a revision conflict and a temporary outage preserve readable state",()=>{
  assert.equal(lostGuestAccess("guestExpense",403,{code:"42501",message:"This trip is closed for entries."}),false);
  assert.equal(lostGuestAccess("guestExpense",409,{code:"40001"}),false);
  assert.equal(lostGuestAccess("guestTrip",503,{}),false);
});
