import test from "node:test";
import assert from "node:assert/strict";
import {balances, snapshot, splitExpense} from "../src/trip-model.js";
import {organizerRows, organizerImportIndex, mergeOrganizerRows} from "../src/organizer-ledger.js";

test("household spending includes each linked share and paid bill once; guest shares, settlements and unpaid bills stay out",async()=>{
  const trip={kind:"trip",name:"Coorg",participants:[{id:"a",member_id:"Taylor"},{id:"b",member_id:"Morgan"},{id:"c",member_id:null}],expenses:[{id:"hotel",category:"Hotel",date:"2027-01-02",payer:"a",amount:30000,shares:{a:10000,b:10000,c:10000}}],settlements:[{from:"b",to:"a",amount:10000}]};
  const bill={kind:"bill",name:"Internet",member_id:"Taylor",date:"2027-01-10",amount:499};
  const docs=[{id:"trip1",body:trip},{id:"w",body:{...bill,paid:true}},{id:"u",body:{...bill,paid:false}}];
  const get=month=>organizerRows(docs,month,"family",async x=>x);
  const rows=await get("2027-01");
  assert.deepEqual(rows.map(r=>r.amount),[100,100,499]);
  assert.equal(new Set(rows.map(r=>r.id)).size,3);
  assert.deepEqual(await get("2027-02"),[]);
  assert.deepEqual(rows,await get("2027-01"));
});


test("correcting a trip date and amount moves the linked shares once and preserves repayments", async () => {
  const participants = [
    {id:"host", name:"Host", member_id:"member-1"},
    {id:"member", name:"Member", member_id:"member-2"},
    {id:"guest", name:"Guest", member_id:null},
  ];
  const ids = participants.map(p => p.id);
  const fares = (id, date, amount, payer) => ({
    id, date, amount, payer, category:"Rail", shares:splitExpense(amount, ids, "equal"),
  });
  const original = fares("outward", "2026-11-30", 10001, "host");
  const home = fares("return", "2026-12-03", 3000, "guest");
  const trip = {
    kind:"trip", name:"Weekend rail trip", participants, expenses:[original, home],
    settlements:[{id:"part-payment", date:"2026-12-04", from:"member", to:"host", amount:1200}],
  };
  const rows = (body, month) => organizerRows([{id:"rail", body}], month, "household-1", async key => key);
  const oldShares = await rows(trip, "2026-11");
  assert.deepEqual(oldShares.map(row => row.amount), [33.34, 33.34]);
  const corrected = {...trip, expenses:[fares("outward", "2026-12-01", 10004, "host"), home]};
  assert.deepEqual(await rows(corrected, "2026-11"), []);
  const december = await rows(corrected, "2026-12");
  const moved = december.filter(row => row.date === "2026-12-01");
  const formerIds = new Map(oldShares.map(row => [row.member_id, row.id]));
  for (const row of moved) assert.equal(row.id, formerIds.get(row.member_id));
  assert.deepEqual(moved.map(row => row.amount), [33.35, 33.35]);
  assert.equal(new Set(december.map(row => row.id)).size, 4);
  assert.equal(december.reduce((total, row) => total + Math.round(row.amount * 100), 0), 8670);
  const withoutRepayment = {...corrected, settlements:[]};
  assert.deepEqual(december, await rows(withoutRepayment, "2026-12"));
  assert.equal(snapshot(corrected).spent, 13004);
  const before = new Map(balances(withoutRepayment).map(p => [p.id, p.amount]));
  const after = balances(corrected);
  const changes = Object.fromEntries(after.map(p => [p.id, p.amount - before.get(p.id)]));
  assert.deepEqual(changes, {host:-1200, member:1200, guest:0});
  assert.equal(after.reduce((total, person) => total + person.amount, 0), 0);
});

test("an import sees the corrected date across months and merges a linked expense once", async () => {
  const doc = {id:"rail", body:{kind:"trip",name:"Weekend",participants:[{id:"a",member_id:"owner"}],
    expenses:[{id:"train",date:"2026-11-30",category:"Rail",shares:{a:1099}}]}};
  const identity = async key => key;
  const [old] = await organizerRows([doc],"2026-11","house",identity);
  doc.body.expenses[0].date = "2026-12-02";
  const index = await organizerImportIndex([doc],"house",identity);
  const corrected = index.get(old.id);
  assert.equal(corrected.date,"2026-12-02");
  assert.deepEqual(await organizerRows([doc],"2026-11","house",identity),[]);
  assert.deepEqual(mergeOrganizerRows([old],[corrected]),[corrected]);
});
