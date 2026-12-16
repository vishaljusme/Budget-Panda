import test from "node:test";
import assert from "node:assert/strict";
import {splitExpense,balances,validateSettlement,snapshot,snapshotLink,tripCSV} from "../src/trip-model.js";
const ids=["a","b","g"];
test("equal, weighted, percentage and exact splits conserve each paise",()=>{
  assert.deepEqual(splitExpense(100,ids,"equal"),{a:34,b:33,g:33});
  assert.deepEqual(splitExpense(301,ids,"shares",{a:"2",b:"1",g:"0"}),{a:201,b:100,g:0});
  assert.deepEqual(splitExpense(10100,ids,"percent",{a:"50",b:"30",g:"20"}),{a:5050,b:3030,g:2020});
  assert.deepEqual(splitExpense(100,ids,"exact",{a:"0.00",b:"0.75",g:"0.25"}),{a:0,b:75,g:25});
  assert.throws(()=>splitExpense(101,ids,"exact",{a:"1",b:"0",g:"0"}));
});
test("partial repayment reduces outstanding balances, preserving trip spend and snapshot privacy",()=>{
  const t={kind:"trip",name:"Example",participants:ids.map((id,i)=>({id,name:["Mira","Dev","Guest"][i],member_id:i===2?null:"private-"+id})),expenses:[{id:"rail",category:"Train",date:"2026-12-01",amount:90000,payer:"a",shares:splitExpense(90000,ids,"equal"),note:"private note"}],settlements:[]};
  const payment={id:"pay",date:"2026-12-02",from:"b",to:"a",amount:10000};
  validateSettlement(t,payment);t.settlements.push(payment);
  assert.deepEqual(balances(t).map(x=>x.amount),[50000,-20000,-30000]);
  assert.throws(()=>validateSettlement(t,{...payment,id:"new",amount:20001}));
  assert.equal(snapshot(t).spent,90000);
  assert.ok(!JSON.stringify(snapshot(t)).includes("private"));
  assert.ok(snapshotLink(t,new URL("https://example.test/")).includes("#trip-summary="));
  assert.ok(tripCSV(t).includes("Settlement date"));
});

test("Group import preserves shares and removes sign-in details and previous family links", async () => {
  const {importGroupCopy} = await import("../src/group-copy.js");
  const source = {name:"Day trip",trip_code:"old",history:[{}],participants:[
    {id:"a",name:"Owner",member_id:"old",trip_login_email:"owner@example.test"},
    {id:"b",name:"Guest",guest_email:"guest@example.test"}],
    expenses:[{id:"fare",amount:100,shares:{a:40,b:60},guest_author:"old"}]};
  const copy = importGroupCopy(source,{a:"new"});
  assert.deepEqual(copy,{name:"Day trip",participants:[
    {id:"a",name:"Owner",member_id:"new"},{id:"b",name:"Guest",member_id:null}],
    expenses:[{id:"fare",amount:100,shares:{a:40,b:60}}]});
  assert.equal(source.participants[0].member_id,"old");
});
