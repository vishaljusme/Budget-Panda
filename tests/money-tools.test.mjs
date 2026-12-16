import test from "node:test";
import assert from "node:assert/strict";
import {budgetStatus, budgetWatch, budgetReview, categorySuggestions, monthDate, outstandingBy, positiveRupees} from "../src/money-tools-core.js";

test("quick entry validates positive rupees and initial dates", () => {
  assert.equal(positiveRupees("45.01"),45.01);
  for(const value of ["0","-1",".001","3.144","NaN","1e3","1000000000"]) assert.throws(()=>positiveRupees(value));
  assert.equal(monthDate("2026-12","2026-12-13"),"2026-12-13");
  assert.equal(monthDate("2026-10","2026-12-13"),"2026-10-01");
});
test("review aggregates paise, categories, and prior-only spending", () => {
  const month=[{kind:"income",category:"Salary",amount:100},{kind:"plan",category:"Meals",amount:30.01},{kind:"expense",category:"meals",amount:30.02}];
  const former=[{kind:"expense",category:"Cafe",amount:0.1},{kind:"expense",category:"Cafe",amount:0.2}];
  const reviewed=budgetReview(month,former);
  assert.equal(reviewed.income,10000);assert.equal(reviewed.plan,3001);assert.equal(reviewed.expense,3002);assert.equal(reviewed.previousSpent,30);
  assert.deepEqual(reviewed.categories.map(c=>[c.name,c.previous]),[["Meals",0],["Cafe",30]]);
  assert.equal(budgetReview(month,null).previousSpent,null);
  assert.equal(budgetReview(month,[]).previousSpent,0);
});
test("bills and unsettled trips use the cutoff and net settlements",()=>{
  const docs=[
    {id:"b1",body:{kind:"bill",name:"Water",amount:400,paid:false,date:"2026-11-10"}},
    {id:"b2",body:{kind:"bill",name:"LPG",amount:700,paid:true,date:"2026-12-10"}},
    {id:"b3",body:{kind:"bill",name:"Fees",amount:1000,paid:false,date:"2027-01-10"}},
    {id:"t",body:{kind:"trip",name:"Pondicherry",start_date:"2026-11-20",expenses:[{date:"2026-11-21",payer:"a",amount:10001,shares:{a:5000,b:5001}}],settlements:[{date:"2026-12-01",from:"b",to:"a",amount:1001},{date:"2027-01-02",from:"b",to:"a",amount:4000}]}},
  ];
  const dec=outstandingBy(docs,"2026-12-31");
  assert.deepEqual(dec.bills.map(b=>[b.id,b.paise]),[["b1",40000]]);
  assert.equal(dec.trips[0].paise,4000);
  assert.equal(outstandingBy(docs,"2026-11-30").trips[0].paise,5001);
  assert.equal(outstandingBy(docs,"2027-01-31").trips.length,0);
  assert.equal(outstandingBy(docs,"2026-10-31").trips.length,0);
});
test("quick entry favors the member's most recent expense type",()=>{
  const rows=[
    {kind:"plan",member_id:"m1",category:"Fuel",type:"Other",date:"2026-12-20"},
    {kind:"expense",member_id:"m1",category:"fuel",type:"Transport Expense",date:"2026-12-05"},
    {kind:"expense",member_id:"m2",category:"Fuel",type:"Personal Expense",date:"2026-12-19"},
  ];
  assert.equal(categorySuggestions(rows,"m1")[0].type,"Transport Expense");
  assert.equal(categorySuggestions(rows,"m2")[0].type,"Personal Expense");
  assert.equal(categorySuggestions(rows,"m1").length,1);
});

test("budget watch uses precise paise boundaries and handles plans of zero", () => {
  for (const [plan, spent, expected] of [
    [0, 0, "within"], [0, 1, "unplanned"], [101, 90, "within"],
    [101, 91, "near"], [101, 101, "full"], [101, 102, "over"],
  ]) assert.equal(budgetStatus({plan, spent}), expected);
});

test("budget watch preserves member scope, reconciles category variants and ranks attention first", () => {
  const make = (kind, category, amount, member_id) => ({kind, category, amount, member_id});
  const rows = [
    make("plan","Food",100,"a"), make("expense"," food ",90,"a"), make("expense","food",10.02,"b"),
    make("plan","Transit",15,null), make("expense","Taxi",2,"b"), make("income","Salary",300,"a"),
  ];
  const all = budgetWatch(rows);
  assert.deepEqual(all.map(g => [g.name, g.status]), [["Taxi","unplanned"],["Food","over"],["Transit","within"]]);
  assert.deepEqual(budgetWatch(rows,"a"," FO ").map(g => [g.name,g.status,g.spent]), [["Food","near",9000]]);
  assert.deepEqual(budgetWatch(rows,"shared").map(g => g.name), ["Transit"]);
  assert.deepEqual(budgetWatch([], "all"), []);
});
