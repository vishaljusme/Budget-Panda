import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { parseImport, csvText, buildPDF, reportGroups } from "../src/reports.js";

const family = "48592e9d-82e0-4893-a9f1-6e43e9723807";
const master = {
  id: "b53ad3f0-a107-4266-a68b-9fed02eec712",
  name: "Morgan",
  family_id: family,
};
const member = {
  id: "c91a9d98-d468-4427-a2e6-d42f3695d3df",
  name: "Taylor",
  family_id: family,
};
const members = [master, member];
const header = "date,kind,category,type,member,amount,notes\n";
const makeRecord = (overrides = {}) => ({
  id: "81eebe8f-a1ce-4e5c-9e30-17346e244ea1",
  date: "2026-11-01",
  kind: "expense",
  category: "Grocery",
  type: "Family Expense",
  member_id: master.id,
  amount: 1250.45,
  notes: "",
  ...overrides,
});

test("CSV outputs preserve exact data, rupees, formula protection, quoted delimiters and notes", async () => {
  const data = [
    makeRecord({ category: "=A1+2", notes: ' @do()\n"quoted", row' }),
    makeRecord({
      id: "162553e8-7ffa-4b41-83f5-92f8720196da",
      notes: "'=preserve",
      kind: "plan",
      member_id: null,
    }),
  ];
  const text = csvText(data, members);
  assert.match(text, /"'=A1\+2"/);
  assert.match(text, /"' @do/);
  assert.match(text, /"''=preserve"/);
  assert.deepEqual(await parseImport(text, members), data);
});
test("sample works in any family and missing identifiers are stable, distinct and family scoped", async () => {
  const sample = await readFile(
    new URL("../public/sample.csv", import.meta.url),
    "utf8",
  );
  const a = await parseImport(sample, members),
    b = await parseImport(sample, members);
  assert.deepEqual(a, b);
  assert.equal(a.length, 2);
  assert.equal(a[0].member_id, null);
  const d = await parseImport(sample, [{ ...master, family_id: "other" }]);
  assert.notEqual(d[0].id, a[0].id);
  const repeated = await parseImport(
    header + "2026-11-01,expense,X,A,Taylor,1,\n".repeat(2),
    members,
  );
  assert.notEqual(repeated[0].id, repeated[1].id);
});
test("legacy budget CSV requires selected month, matches member by name and handles groups of rupees", async () => {
  const old =
    'Category,Type,Assigned to,Monthly amount (INR),Remarks\r\nSIP,Investment,taylor,"₹1,02,000",Monthly\r\nCredit Card,Debt,Shared,0,Shared card';
  await assert.rejects(parseImport(old, members), /Choose a budget month/);
  const rows = await parseImport(old, members, "2026-11");
  assert.equal(rows[0].date, "2026-11-01");
  assert.equal(rows[0].kind, "plan");
  assert.equal(rows[0].amount, 102000);
  assert.equal(rows[0].member_id, member.id);
  assert.equal(rows[1].member_id, null);
});
test("invalid rows reject the entire import with physical line numbers", async () => {
  const text =
    header +
    '2026-11-01,expense,X,A,Morgan,2,"note\nline"\n2026-11-31,plan,X,A,Shared,0,\n2026-11-22,expense,X,A,Jones,1,';
  await assert.rejects(
    parseImport(text, members),
    (e) => e.message.includes("Line 4:") && e.message.includes("Line 5:"),
  );
  for (const line of [
    "2026-11-01,expense,X,A,Shared,1,",
    "2026-11-01,plan,X,A,Shared,-1,",
    "2026-11-01,plan,X,A,Shared,1.001,",
    '2026-11-01,plan,X,A,Shared,1,"unclosed',
    "2026-11-01,plan,X,A,Shared,1,x,y",
  ]) {
    await assert.rejects(parseImport(header + line, members), /Line 2/);
  }
  await assert.rejects(
    parseImport(csvText([makeRecord(), makeRecord()], members), members),
    /also appears earlier/,
  );
});
test("ambiguous member names require IDs and exported IDs disambiguate safely", async () => {
  const dup = [master, { ...member, name: master.name }];
  await assert.rejects(
    parseImport(header + "2026-11-01,expense,X,A,Morgan,1,", dup),
    /More than one/,
  );
  const data = makeRecord({ member_id: member.id });
  assert.deepEqual(await parseImport(csvText([data], dup), dup), [data]);
  await assert.rejects(
    parseImport(csvText([data], dup), [master]),
    /outside this workspace/,
  );
});
test("PDF handles page transitions, long notes and empty months", async () => {
  const data = Array.from({ length: 100 }, (_, i) =>
    makeRecord({
      id: String(i),
      notes: "Groceries and monthly utilities. ".repeat(i === 0 ? 60 : 3),
    }),
  );
  const pdf = await buildPDF({
    family: { name: "Household" },
    month: "2026-11",
    rows: data,
    members,
  });
  assert.ok(pdf.getNumberOfPages() > 2);
  assert.equal(pdf.output().slice(0, 5), "%PDF-");
  const empty = await buildPDF({
    family: "Household",
    month: "2026-12",
    rows: data,
    members,
  });
  assert.equal(empty.getNumberOfPages(), 1);
});

test("recurring CSV exports contain only the resolved dated occurrence", async () => {
  const record = makeRecord({ kind: "plan", date: "2028-02-29", amount: 2000 });
  const csv = csvText(
    [
      {
        ...record,
        _series: {
          id: "private-series",
          events: [{ month: "2028-03", amount: 7500 }],
        },
      },
    ],
    members,
  );
  assert.doesNotMatch(csv, /private-series|7500|_series|2028-03/);
  assert.deepEqual(await parseImport(csv, members), [record]);
});

test("CSV import rejects oversized and abnormally wide inputs before preview", async () => {
  await assert.rejects(
    parseImport(header + "x".repeat(5 * 1024 * 1024), members),
    /5 MiB/,
  );
  await assert.rejects(
    parseImport(",".repeat(64) + "\nX", members),
    /64 columns/,
  );
  await assert.rejects(
    parseImport(
      header + "2027-01-01,expense,X,A,Taylor,1,\n".repeat(2001),
      members,
    ),
    /2,000 records/,
  );
});

test("CSV protects full-width formula prefixes and preserves them on re-import", async () => {
  const row = makeRecord({ category: "＝1+2", notes: "  ＠member" });
  const csv = csvText([row], members);
  assert.match(csv, /"'＝1\+2"/);
  assert.match(csv, /"'  ＠member"/);
  assert.deepEqual(await parseImport(csv, members), [row]);
});

test("Former members remain in report totals and CSV permits only matching visible history", async () => {
  const old = makeRecord({member_id:member.id, amount:20});
  const current = makeRecord({id:"21e98504-5b98-48f4-9cc4-20cad1b98109", amount:80});
  const csv = csvText([old], [master]);
  assert.equal(csv.includes(member.name), false);
  assert.deepEqual(await parseImport(csv, [master], "2026-11", [old]), [old]);
  await assert.rejects(parseImport(csv.replace("20.00","25.00"), [master], "2026-11", [old]), /historical entry/);
  await assert.rejects(parseImport(csv.replace(old.id, current.id), [master], "2026-11", [old]));
  const groups = reportGroups([current,old], [master]);
  assert.deepEqual(groups.map(g => g.name), [master.name,"Former members"]);
  assert.equal(groups.flatMap(g => g.rows).reduce((sum,r) => sum+r.amount, 0), 100);
});
