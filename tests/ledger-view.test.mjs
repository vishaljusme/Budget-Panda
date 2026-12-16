import test from "node:test";
import assert from "node:assert/strict";
import {ledgerResults} from "../src/ledger-view.js";
import {allocationImpact, monthlyAllocations} from "../src/expense-allocation.js";
import {csvText} from "../src/reports.js";

const month = "2027-01";
const base = {kind:"expense", category:"Groceries", type:"Family Expense", date:"2027-01-02", notes:"", member_id:"me"};
const plan = {...base, id:"P", kind:"plan", member_id:null, amount:100};
const shared = {...base, id:"S", amount:30.05, is_shared:true, notes:"market lunch"};
const personal = {...base,id:"A",amount:"20.10",date:"2027-01-03"};
const other = {...shared,id:"B",member_id:"other",amount:29.90,date:"2027-01-01"};
const income = {...base,id:"I",kind:"income",amount:150,category:"Pay",type:"Salary"};
const rows = [plan,shared,personal,other,income];
const ids = result => result.entries.map(r=>r.id);

test("tracker intersects payer, sharing, type, search and inclusive paise bounds", () => {
  const match = ledgerResults(rows,{kind:"expense",who:"me",scope:"shared",minimum:"30.05",maximum:"30.05",query:"MARKET Grocer",ownerLabel:()=> "Shared"});
  assert.deepEqual(ids(match),["S"]);
  assert.deepEqual(match.totals,{expense:3005,income:0,plan:0});
  assert.deepEqual(ids(ledgerResults(rows,{who:"me",kind:"expense",scope:"personal"})),["A"]);
  assert.deepEqual(ids(ledgerResults(rows,{who:"shared",kind:"plan"})),["P"]);
});

test("tracker detects invalid ranges, distinguishes zero from no limit and does not mutate the ledger", () => {
  for (const criteria of [{minimum:"9.999"},{minimum:"-2"},{maximum:"Infinity"},{minimum:"2",maximum:"1"}]) {
    const result=ledgerResults(rows,criteria);
    assert.ok(result.error);assert.deepEqual(result.entries,[]);
  }
  assert.deepEqual(ids(ledgerResults(rows,{maximum:"0"})),[]);
  assert.deepEqual(ids(ledgerResults(rows,{sort:"highest"})),["I","P","S","B","A"]);
  assert.deepEqual(ids(ledgerResults(rows,{sort:"oldest"})),["B","P","S","I","A"]);
  assert.deepEqual(ids(ledgerResults(rows,{sort:"lowest"})),["A","B","S","P","I"]);
  assert.deepEqual(rows.map(row=>row.id),["P","S","A","B","I"]);
});

test("CSV result set includes every matching page and preserves the chosen order", () => {
  const many=Array.from({length:16},(_,i)=>({...shared,id:"entry-"+i,amount:i+1}));
  const matches=ledgerResults([...many,personal],{scope:"shared",sort:"highest"});
  const lines=csvText(matches.entries,[{id:"me",name:"Alex"}]).trim().split("\r\n");
  assert.equal(lines.length,17);assert.match(lines[1],/entry-15/);assert.match(lines.at(-1),/entry-0/);
});

test("budget preview replaces the original occurrence only within its own month and allocation", () => {
  const [budget] = monthlyAllocations(rows,month);
  assert.deepEqual(allocationImpact(budget,"40.05",null,month),{allocated:10000,spent:10000,remaining:0});
  assert.equal(allocationImpact(budget,"40.06",null,month).remaining,-1);
  assert.equal(allocationImpact(budget,"40.05",shared,month).remaining,3005);
  assert.equal(allocationImpact(budget,"40.05",personal,month).remaining,0);
  assert.equal(allocationImpact(budget,"40.05",{...shared,date:"2026-12-15"},month).remaining,0);
  assert.equal(allocationImpact(budget,"0",plan,month).allocated,0);
  for (const value of ["","-1","9.999","1000000000"]) assert.equal(allocationImpact(budget,value,null,month),null);
});
