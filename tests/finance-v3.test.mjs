import test from 'node:test';
import assert from 'node:assert/strict';
import {months,validItem,portfolio,projectBills,monthFigures,moneyPattern,foreignValue,annotate,paymentInfo} from '../src/finance-core.js';
import {suggestedPayments} from '../src/trip-model.js';
const doc=(type,amount,fields={})=>({id:"slot-1",body:{kind:"bp3",name:"Monthly fee",type,amount,...fields}});
const plan=doc("EMI",8300,{start:"2026-11",end:"2027-02",day:31,member:"test"});
const m=[{id:"test"}];
test("Month format and inclusive recurrence range are enforced",()=>{
 assert(months.test("2026-12"));assert(!months.test("202-12"));assert(!months.test("2025-13"));
 assert(validItem(plan.body));assert(!validItem({...plan.body,end:"2026-10"}));
 assert.equal(projectBills([plan],"2026-10",m).length,1);
 assert.equal(projectBills([plan],"2026-11",m)[1].body.date,"2026-11-30");
 assert.equal(projectBills([plan],"2027-02",m)[1].body.date,"2027-02-28");
 assert.equal(projectBills([plan],"2027-03",m).length,1);
});
test("Saved installments remain unique, including edited and paid bills",()=>{
 const docs=projectBills([plan],"2026-12",m);docs[1].body.paid=true;
 assert.deepEqual(projectBills(docs,"2026-12",m),docs);
 assert.equal(projectBills(docs,"2027-01",m)[2].body.paid,false);
 assert.equal(projectBills([plan],"2026-12",[]).length,1);
 assert.equal(projectBills([{...plan,body:{...plan.body,archived:true}}],"2026-12",m).length,1);
});
test("Balances are manual snapshots. Ignore archives, goals and malformed values",()=>{
 const docs=[doc("Bank",100000),doc("Wallet",999),doc("Loan",12000),doc("Goal",2200,{target:4500}),doc("Credit card",7000),doc("Wallet",4000,{archived:true}),doc("Loan",2.2)];
 assert.equal(portfolio(docs).net,81999);
 assert(!validItem(doc("Goal",100,{target:0}).body));
 assert(!validItem(doc("Credit card",-5).body));
});
test("Budget commitments reserve only the uncovered part of each matching plan",()=>{
 const rows=[{kind:"income",amount:1000},{kind:"expense",category:"monthly fee",amount:10},{kind:"plan",category:"Monthly fee",amount:100}];
 const docs=projectBills([plan],"2026-12",m);
 const summary=monthFigures(rows,docs,"2026-12");
 assert.equal(summary.free,90000);assert.equal(summary.remaining,700);assert.equal(summary.due,8300);
 docs[1].body.paid=true;
 assert.equal(monthFigures([...rows,{kind:"expense",amount:83,category:"Monthly fee"}],docs,"2026-12").free,90000);
 assert.equal(monthFigures([...rows,{kind:"expense",amount:999,category:"Misc"}],docs,"2026-12").free,-9900);
});
test("Currency uses decimal inputs and rounds once to paise",()=>{
 assert.equal(foreignValue("10.01","80.5"),805.81);assert.equal(foreignValue("0.01","0.5"),0.01);
 for(const s of ["0","-1","1e5","4.111","garbage"])assert.equal(foreignValue(s,"83"),null);
 assert.equal(foreignValue("1000000","1000000"),null);
});
test("Receipt estimates prioritize totals over subtotals and change",()=>{
 assert.equal(moneyPattern("Subtotal 1,500\nTotal 950.55\nChange 49.45"),950.55);
 assert.equal(moneyPattern("Total 840\nGrand Total 700"),700);
 assert.equal(moneyPattern("n/a"),null);
});
test("Notes, tags and payment method survive edits without growing",()=>{
 const text="Fuel #weekend\nTrip";
 const v=annotate(text,"UPI");const a=paymentInfo(v);
 assert.deepEqual(a,{method:"UPI",text});assert.equal(annotate(a.text,a.method),v);
 assert.throws(()=>annotate("x".repeat(1999),"Cash"));
});
test("Direct matches reduce transfers where possible and conserve all shares",()=>{
 for(const amounts of [[-600,-500,-400,900,600],[-9,5,4],[-1,-1,-1,1,1,1],[-2,-1,3]]){
 const ledger=amounts.map((amount,i)=>({id:String(i),amount}));
 const tx=suggestedPayments(ledger),rest=[...amounts];
 for(const {from,to,amount} of tx){assert(amount>0);rest[from]+=amount;rest[to]-=amount}
 assert(rest.every(v=>v===0));if(amounts.length===5)assert.equal(tx.length,3)
 }
});
