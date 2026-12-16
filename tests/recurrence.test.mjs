import test from "node:test";
import assert from "node:assert/strict";
import { scheduleChange, monthLedger, scheduleEnd } from "../src/recurrence.js";
test("opt-in monthly entries support exceptions, effective changes, and stops without rewriting history", async () => {
  const first = {
    id: "entry",
    kind: "plan",
    member_id: "member",
    category: "Groceries",
    type: "Family Expense",
    amount: 1000,
    notes: "",
    date: "2026-11-30",
  };
  const series = {
    id: "series",
    events: scheduleChange(null, "2026-11", "future", first),
  };
  const get = async (m) =>
    (await monthLedger([], [series], m, async (s) => s))[0];
  assert.equal(
    (await monthLedger([first], [], "2026-12", async (s) => s)).length,
    0,
  );
  assert.equal(await get("2026-10"), undefined);
  let dec = await get("2026-12");
  series.events = scheduleChange(
    series,
    "2026-12",
    "once",
    { ...dec, amount: 1500 },
    dec,
  );
  assert.equal((await get("2026-12")).amount, 1500);
  assert.equal((await get("2027-01")).amount, 1000);
  dec = await get("2026-12");
  series.events = scheduleChange(
    series,
    "2026-12",
    "future",
    { ...dec, amount: 800 },
    dec,
  );
  assert.equal((await get("2026-11")).amount, 1000);
  assert.equal((await get("2027-01")).amount, 800);
  const feb = await get("2027-02");
  assert.equal(feb.date, "2027-02-28");
  series.events = scheduleChange(
    series,
    "2027-02",
    "future",
    { ...feb, amount: 600 },
    feb,
  );
  assert.equal((await get("2027-03")).date, "2027-03-30");
  series.events = scheduleChange(series, "2027-04", "once", null);
  assert.equal(await get("2027-04"), undefined);
  assert.equal((await get("2027-05")).amount, 600);
  series.events = scheduleChange(series, "2027-05", "future", null);
  assert.equal(await get("2028-01"), undefined);
});

test("recurring expenses include their end month and preserve the end on amount changes", async () => {
  const first = { kind:"expense",category:"EMI",type:"Transport",member_id:"m",amount:300,notes:"",date:"2027-01-31" };
  const series = { id:"s",family_id:"f",events:scheduleChange(null,"2027-01","future",first,undefined,"2027-03") };
  const get = async (month) => (await monthLedger([], [series], month, async key=>key))[0];
  assert.equal(scheduleEnd(series,"2027-02"),"2027-03");
  assert.equal((await get("2027-02")).date,"2027-02-28");
  assert.equal((await get("2027-03")).date,"2027-03-31");
  assert.equal(await get("2027-04"),undefined);
  const feb=await get("2027-02");
  series.events=scheduleChange(series,"2027-02","future",{...feb,amount:450},feb);
  assert.equal((await get("2027-03")).amount,450);
  assert.equal((await get("2027-03")).date,"2027-03-31");
  assert.equal(await get("2027-04"),undefined);
  const mar=await get("2027-03");
  series.events=scheduleChange(series,"2027-03","once",{...mar,amount:600},mar);
  assert.equal((await get("2027-03")).amount,600);
  assert.equal(await get("2027-04"),undefined);
  series.events=scheduleChange(series,"2027-03","future",mar,mar,"2027-05");
  assert.equal((await get("2027-05")).amount,450);
  assert.equal(await get("2027-06"),undefined);
  series.events=scheduleChange(series,"2027-03","future",mar,mar,null);
  assert.equal((await get("2027-12")).amount,450);
  assert.equal((await get("2027-01")).amount,300);
});

test("the first month can also be the last, and existing stop events preserve their endpoint", async () => {
  const row={date:"2027-12-01",kind:"income",category:"Salary",type:"Income",member_id:"m",amount:100,notes:""};
  const series={id:"s",family_id:"f",events:scheduleChange(null,"2027-12","future",row,undefined,"2027-12")};
  assert.equal((await monthLedger([], [series], "2027-12", async key=>key)).length,1);
  assert.equal((await monthLedger([], [series], "2028-01", async key=>key)).length,0);
  assert.throws(()=>scheduleChange(null,"2027-12","future",row,undefined,"2027-11"),/end month/);
  assert.throws(()=>scheduleChange(null,"2027-12","future",row,undefined,"2027-13"),/end month/);
  series.events=scheduleChange(null,"2027-12","future",row);
  series.events=scheduleChange(series,"2028-01","future",null);
  assert.equal(scheduleEnd(series,"2027-12"),"2027-12");
  series.events=scheduleChange(series,"2027-12","future",{...row,amount:500},row);
  assert.equal((await monthLedger([], [series], "2028-01", async key=>key)).length,0);
});
