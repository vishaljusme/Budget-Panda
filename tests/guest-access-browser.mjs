// The fixture replaces the provider only. The guest page uses the production bundle.
import assert from "node:assert/strict";
export async function checkGuest(browser, origin, createContext = () => browser.newContext()) {
  const ctx = await createContext();
  try {
    const host = "fixture.supabase.co";
    const id = "27000000-0000-4000-9000-000000000002";
    const email = "traveler@example.test";
    const user = {id,email,aud:"authenticated",role:"authenticated",user_metadata:{},app_metadata:{}};
    const exp = Math.floor(Date.now()/1000)+3600;
    const enc = obj => Buffer.from(JSON.stringify(obj)).toString("base64url");
    const session = {access_token:[enc({alg:"HS256",typ:"JWT"}),enc({sub:id,exp,role:"authenticated",aud:"authenticated"}),"fixture"].join("."),refresh_token:"fixture",token_type:"bearer",expires_at:exp,expires_in:3600,user};
    await ctx.addInitScript(({host,session})=>{
      localStorage.setItem("hearth.connection",JSON.stringify({url:"https://"+host,key:"sb_publishable_LocalFixture"}));
      localStorage.setItem("budget-panda-trip-guest-"+host,JSON.stringify(session));
    },{host,session});
    const trip={name:"Fixture walking weekend",trip_code:"ABCDEF123456",status:"open",guest_name:"Traveler",person:id,participants:[{id,name:"Traveler"}],
      revision:1,expenses:[],settlements:[],start_date:"2026-11-01",end_date:null,total:12000,share:12000,balance:0};
    const rpc="**/rest/v1/rpc/hearth_guest_by_code";
    let status=200;
    let currentTrip=trip;
    const calls=[];
    await ctx.route("https://"+host+"/**",route=>{
      const path=new URL(route.request().url()).pathname;
      if(path==="/auth/v1/user") return route.fulfill({json:user});
      if(path!=="/rest/v1/rpc/hearth_guest_by_code")return route.abort();
      const req=route.request();
      const input=req.postDataJSON();
      calls.push({method:req.method(), input, authenticated:req.headers().authorization==="Bearer "+session.access_token});
      if(status===200 && input.p_action==="guestExpense"){
        const expense=input.p_expense;
        currentTrip={...trip,revision:trip.revision+1,total:trip.total+expense.amount,
          share:trip.share+expense.shares[id],expenses:[expense]};
      }
      const json=status===200?currentTrip:status===403?{code:"42501",message:"This trip is unavailable to this account."}:{code:"fixture",message:"Temporary service failure"};
      return route.fulfill({status,json});
    });
    const page=await ctx.newPage();
    page.setDefaultTimeout(7500);
    const pageErrors=[];
    page.on("pageerror",error=>pageErrors.push(error.message));
    await page.goto(origin+"/?area=guest&workspace=cloud&trip=BP-ABCD-EF12-3456");
    const title=page.getByRole("heading",{name:trip.name});
    await title.waitFor();
    await page.getByRole("button",{name:"Add expense"}).click();
    const editor=page.getByRole("dialog");
    await editor.waitFor();
    await editor.getByLabel("Amount (₹)",{exact:true}).fill("12.34");
    await editor.getByLabel("Description (optional)").fill("Station entry");
    await editor.getByRole("button",{name:"Save expense",exact:true}).click();
    await editor.waitFor({state:"detached"});
    await page.getByText("Expense saved.",{exact:true}).waitFor();
    const writes=calls.filter(call=>call.input.p_action==="guestExpense");
    assert.equal(writes.length,1);
    const write=writes[0].input;
    assert.equal(write.p_revision,trip.revision);
    assert.equal(write.p_expense.payer,id);
    assert.equal(write.p_expense.amount,1234);
    assert.deepEqual(write.p_expense.shares,{[id]:1234});
    await page.getByRole("button",{name:"Add expense",exact:true}).click();
    await editor.waitFor();
    const check=async(next)=>{
      status=next;
      const reply=page.waitForResponse(rpc);
      await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
      await reply;
    };
    await check(503);
    assert.equal(await editor.isVisible(),true);
    assert.equal(await title.isVisible(),true);
    await check(403);
    await editor.waitFor({state:"detached"});
    await title.waitFor({state:"detached"});
    await page.getByRole("heading",{name:"Group guest sign-in"}).waitFor();
    assert.equal(await page.getByLabel("Group ID").inputValue(),"");
    assert.equal(new URL(page.url()).searchParams.has("trip"),false);
    for(const {method,input,authenticated} of calls){
      assert.equal(method,"POST");
      assert.ok(authenticated,"expected the synthetic guest session");
      assert.deepEqual(Object.keys(input).sort(),["p_action","p_code","p_expense","p_revision"]);
      assert.equal(input.p_code,trip.trip_code);
      if(input.p_action==="guestTrip"){
        assert.equal(input.p_expense,null);
        assert.equal(input.p_revision,null);
      }else assert.equal(input.p_action,"guestExpense");
    }
    assert.deepEqual(pageErrors,[]);
    console.log("Guest browser: one approved expense used the authenticated POST envelope and expected revision.");
    console.log("Guest browser: a temporary provider outage preserved the draft. A withdrawn assignment closed the draft, cleared the trip and removed its address parameter.");
  } finally { await ctx.close(); }
}
