import test from "node:test";
import assert from "node:assert/strict";
import {monthlyAllocations,budgetOwner} from "../src/expense-allocation.js";
import {budgetWatch} from "../src/money-tools-core.js";
import {csvText,parseImport} from "../src/reports.js";
import {scheduleChange,monthLedger} from "../src/recurrence.js";

const base={id:"1823856c-3905-4111-aac8-c567bc1d18ac",date:"2027-01-04",category:"Groceries",type:"Family Expense",notes:"Vegetables",kind:"expense",member_id:"fbdcc832-1b19-4354-8018-71e23e18113b",amount:208.55};
const shared={...base,is_shared:true};
test("monthly allocations reconcile by owner, type and month, preserving paise",()=>{
  const rows=[{...base,kind:"plan",amount:300},{...base,kind:"plan",member_id:null,amount:400},
    {...base,kind:"plan",member_id:null,amount:100.5,category:" GROCERIES "},shared,base,
    {...shared,date:"2027-02-01"},{...base,kind:"income",amount:200}];
  const budgets=monthlyAllocations(rows,"2027-01");
  assert.equal(budgets.length,2);
  assert.equal(budgets.find(b=>b.owner==="shared").allocated,50050);
  assert.equal(budgets.find(b=>b.owner==="shared").spent,20855);
  assert.equal(budgets.find(b=>b.owner===base.member_id).spent,20855);
  assert.equal(budgetWatch(rows.slice(0,5),"shared")[0].spent,20855);
  assert.equal(budgetOwner(base),base.member_id);
  assert.deepEqual(monthlyAllocations([], "2027-01"),[]);
});
test("shared expenses keep payer and sharing on CSV export/import and monthly recurrence",async()=>{
  const members=[{id:base.member_id,name:"Test payer"}];
  const result=await parseImport(csvText([shared],members),members,"2027-01");
  assert.equal(result[0].member_id,base.member_id);assert.equal(result[0].is_shared,true);
  const events=scheduleChange(null,"2027-01","future",shared,null,"2027-02");
  const rows=await monthLedger([],[{id:"s",events}],"2027-02",async key=>key);
  assert.equal(rows[0].is_shared,true);assert.equal(rows[0].member_id,base.member_id);
  assert.equal((await monthLedger([],[{id:"s",events}],"2027-03",async key=>key)).length,0);
});
