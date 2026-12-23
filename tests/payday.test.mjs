import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {validPlan,planMonths,amountOf,plusDays,monthly,bookedBalance,forecast,goalProjection,payoff,parseExpense,transferLimit} from "../src/payday.js";
import {budgetBreakdown} from "../src/budget-breakdown.js";

const start="2026-12-23",until="2027-01-05";
const plan={kind:"payday-v1",start,until,booked:0,balance:100000,savings:10000,debt:5000,buffer:2000};
const people=[{id:"owner"}];
const due=(id,date,amount,paid=false)=>({id,revision:1,body:{kind:"bill",member_id:"owner",name:id,date,amount,paid}});
const entry=(amount,date=start,kind="expense")=>({amount,date,kind,member_id:"owner",category:"Food"});
test("Planner dates exclude payday, span years and handle leap/short months without rollover",()=>{
  assert.deepEqual(planMonths({...plan,start:"9999-12-01",until:"9999-12-29"}),["9999-12"]);
  assert.deepEqual(planMonths(plan),["2026-12","2027-01"]);
  assert.deepEqual(planMonths({...plan,until:"2027-01-01"}),["2026-12"]);
  assert.equal(plusDays("2028-02-28",1),"2028-02-29");
  assert.equal(monthly("2028-01-31",1),"2028-02-29");
  assert.equal(monthly("2028-01-31",2),"2028-03-31");
  for(const patch of [{start:until},{until:"2027-02-30"},{until:"2027-04-01"},{booked:NaN},{debt:-2},{balance:"20"},{savings:2.34}]){
    assert.equal(validPlan({...plan,...patch}),false);
  }
  assert.equal(forecast(plan,[],[],people,until),null);
  assert.equal(forecast(plan,[],[],people,"2026-12-22"),null);
});
test("Household cash uses the confirmed baseline and rounds down after every reserve",()=>{
  const rows=[entry(120),entry(1250,start,"income"),entry(9090,"2026-12-25","income"),entry(91,until),entry(30,"2027-01-02"),entry(500,start,"plan")];
  const docs=[due("old","2026-10-01",27),due("end",until,70),due("before","2026-12-23",9,true)];
  const saved={...plan,booked:bookedBalance(rows,docs,start,start)};
  const now=forecast(saved,rows,docs,people,start);
  assert.equal(now.balance,100000);
  assert.equal(now.bills,2700);
  assert.equal(now.scheduled,3000);
  assert.equal(now.free,77300);
  assert.equal(now.days,13);
  assert.equal(now.perDay,5946);
  assert.equal(now.path.at(-1).balance,94300);
  const revised=forecast(saved,[...rows,entry(6.49)],docs,people,start);
  assert.equal(revised.balance,99351);
  assert.equal(forecast(saved,rows,docs,people,"2027-01-04").free,986300);
});
test("Paying an overdue, current or future bill leaves discretionary cash unchanged",()=>{
  for(const date of ["2026-10-05",start,"2026-12-30","2027-01-01"]){
    const before=forecast(plan,[],[due("a",date,120)],people,start);
    const after=forecast(plan,[{...entry(120,date),_organizer:"Upcoming"}],[due("a",date,120,true)],people,start);
    assert.equal(before.free,after.free);
    assert.equal(after.balance,88000);
    assert.equal(after.upcoming.length,0);
  }
});
test("Monthly schedules cross years, respect a paid override, and never double-count a bill",()=>{
  const schedule={id:"emi",body:{kind:"bp3",type:"EMI",member:"owner",name:"Loan",amount:12000,start:"2026-12",day:2}};
  const now=forecast(plan,[],[schedule],people,start);
  assert.equal(now.bills,24000);
  const override=due("bp3bill-emi-2027-01","2027-01-02",120,true);
  const paid=forecast(plan,[],[schedule,override],people,start);
  assert.equal(paid.bills,12000);
  assert.equal(paid.free,now.free);
});
test("A shortfall never yields negative spending or missing data as available cash",()=>{
  const n=forecast(plan,[entry(900)],[],people,start);
  assert.equal(n.perDay,0);assert.equal(n.free,-7000);
  assert.throws(()=>forecast(plan,[],[due("bad",start,-100)],people,start));
  assert.throws(()=>forecast(plan,[],[due("bad","not-a-date",100)],people,start));
});
test("Quick drafts accept Indian grouping, Tamil and either order, rejecting ambiguous amounts",()=>{
  for(const [input,category,amount] of [["Lunch 120.30","Lunch",120.3],["₹1,20,009.71 Books","Books",120009.71],["தேநீர் ₹ 15","தேநீர்",15],["Rs. 12 Bus","Bus",12],["metro fare INR 2,000","metro fare",2000]]){
    assert.deepEqual(parseExpense(input),{category,amount});
  }
  for(const input of ["coffee -12","coffee 22 19","$12 coffee","coffee 1.002","12,34 food","15","rent 1e4","food 0","rent 25 USD","USD 2 coffee","x\n10","₹5 ₹9 food","coffee - 10"]){
    assert.equal(parseExpense(input),null,input);
  }
  assert.equal(amountOf("0.29"),29);assert.equal(amountOf("999999999.99"),99999999999);
  for(const n of ["0.0001","1e2","-1","1,1"," ","1000000000"])assert.equal(amountOf(n),null);
});
test("Savings count the first contribution on payday, including final partial payments",()=>{
  const b={target:120000,amount:10000};
  assert.deepEqual(goalProjection(b,50000,until),{months:3,date:"2027-03-05"});
  assert.deepEqual(goalProjection(b,110000,until),{months:1,date:until});
  assert.equal(goalProjection(b,0,until),null);
  assert.equal(goalProjection({...b,amount:b.target},1,until).months,0);
});
test("Payoff rounds interest to paise and applies an extra only to its selected debt",()=>{
  const a={id:"a",body:{amount:100000,payment:51000,aprBps:1200}};
  const b={id:"b",body:{amount:10000,payment:10000,aprBps:0}};
  const result=payoff([a,b],until);
  assert.deepEqual(result,{months:2,date:"2027-02-05",path:[110000,50000,0],interest:1500});
  assert.equal(payoff([a,b],until,50000,"b").months,2);
  assert.equal(payoff([a,b],until,50000,"a").months,1);
  assert.equal(payoff([{body:{amount:50,payment:51,aprBps:1200}}],until).interest,1);
});
test("Incomplete terms, insufficient payments and distant payoffs yield no invented date",()=>{
  const f=body=>payoff([{body}],until);
  assert.equal(f({amount:100}).issue,"terms");
  assert.equal(f({amount:10000,payment:100,aprBps:1200}).issue,"payment");
  assert.equal(f({amount:601,payment:1,aprBps:0}).issue,"horizon");
  assert.equal(f({amount:600,payment:1,aprBps:0}).months,600);
});
test("Transfer protects ownership, selected month, series and category spending",()=>{
  const a={...entry(500,start,"plan"),id:"a"},b={...a,category:"Travel",id:"b"};
  const all=[a,b,entry(201),{...entry(90),is_shared:true}];
  assert.equal(transferLimit(a,b,all),29900);
  for(const patch of [{category:" food "},{date:until},{member_id:null},{member_id:"other"},{kind:"expense"},{_series:{}},{_organizer:true},{amount:999999999.99}]){
    assert.equal(transferLimit(a,{...b,...patch},all),0);
  }
  assert.equal(transferLimit(a,a,all),0);
});
test("Category breakdown preserves original rows, type and cents",()=>{
  const r={...entry(123.45),type:"Personal Expense"};
  const v=budgetBreakdown([r],"2026-12","expense",row=>row.category);
  assert.equal(v.total,12345);
  assert.equal(v.slices[0].type,"Food");assert.equal(v.slices[0].rows[0],r);
  assert.equal(r.type,"Personal Expense");
});
test("The incremental database update and clean installer use the same planner definition",async()=>{
  const read=path=>readFile(new URL(path,import.meta.url),"utf8");
  const extract=s=>s.split("-- PLANNER BEGIN")[1].split("-- PLANNER END")[0];
  assert.equal(extract(await read("../public/setup.sql")),extract(await read("../infra/sql/009-planner.sql")));
});
