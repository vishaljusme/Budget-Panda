import {checkV3} from "./v3-browser.mjs";
import {checkDesign} from "./design-browser.mjs";
// Optional browser regression. Build first and provide Playwright or playwright-core.
import {checkHousehold} from "./household-browser.mjs";
import {checkGuest} from "./guest-access-browser.mjs";
import { createRequire } from "node:module";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import path from "node:path";
import assert from "node:assert/strict";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.BUDGET_PANDA_PLAYWRIGHT || "playwright");
const root = fileURLToPath(new URL("../", import.meta.url));
const origin = "https://budget.test";
const mime = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".woff2": "font/woff2", ".webp": "image/webp", ".svg": "image/svg+xml" };
const modules = new Set(["platform.js", "payday.js", "finance-core.js", "expense-allocation.js", "browser-ledger.js", "recurrence.js", "organizer-ledger.js", "data.js", "project-auth.js", "service-message.js"]);
const launch = {executablePath:process.env.BUDGET_PANDA_CHROMIUM || undefined,headless:true};
const browser = await chromium.launch(launch);
const requests = [], errors = [];

async function profile(viewport = {width: 1320, height: 900}, storageDirectory) {
  const ctx = storageDirectory
    ? await chromium.launchPersistentContext(storageDirectory,{...launch,viewport})
    : await browser.newContext({viewport});
  await ctx.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || url.pathname.startsWith("/api/")) {
      requests.push(url.pathname);
      return route.abort();
    }
    if (url.pathname.startsWith("/fixtures/")) {
      const file = url.pathname.slice("/fixtures/".length);
      if (!modules.has(file)) return route.fulfill({status: 404, body: ""});
      const source = await readFile(path.join(root, "src", file), "utf8");
      return route.fulfill({contentType: mime[".js"], body: source.replace("import.meta.env.VITE_HEARTH_HOSTED", "undefined")});
    }
    const name = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
    try {
      const body = await readFile(path.join(root,"dist",name));
      await route.fulfill({body, contentType: mime[path.extname(name)] || "application/octet-stream"});
    } catch {
      await route.fulfill({status:404,body:""});
    }
  });
  return ctx;
}
async function tab(ctx) {
  const page = await ctx.newPage();
  page.setDefaultTimeout(6500);
  await page.clock.setFixedTime(new Date("2026-11-12T08:00:00Z"));
  page.on("pageerror", error => errors.push(error.message));
  return page;
}
const heading = (page, name) => page.getByRole("heading", {name, exact:true}).first().waitFor();
const button = (view, name) => view.getByRole("button", {name, exact: true});
async function enter(page) {
  await page.goto(origin);
  await heading(page, "Choose your workspace");
  await page.getByRole("link", {name:/Use this browser/}).click();
  await heading(page, "Financial overview");
  await button(page,"Add entry").waitFor();
}
async function add(page, kind, category, amount, options={}) {
  await button(page,"Add entry").click();
  const dialog = page.getByRole("dialog", {name:"Ledger entry"});
  await button(dialog,kind).click();
  if (options.allocation) {
    const pick = dialog.getByLabel(/^Allocated budget/);
    await pick.selectOption({index:1});
    assert.equal(await dialog.locator("input[list]").inputValue(),category);
  } else {
    await dialog.locator("input[list]").fill(category);
  }
  await dialog.getByLabel(/Amount/).fill(String(amount));
  if (options.until) {
    await button(dialog,"Repeat monthly").click();
    await dialog.getByLabel("End month (optional)").fill(options.until);
  }
  await button(dialog,"Save entry").click();
  await dialog.waitFor({state:"hidden"});
}
async function readMonth(page,month) {
  return page.evaluate(async m => {
    const {openBrowserLedger} = await import("/fixtures/browser-ledger.js");
    const ledger = await openBrowserLedger();
    try {return await ledger.request(m);} finally {ledger.close();}
  },month);
}
async function switchMonth(page,month) {
  await page.locator(".monthbox .calendar-trigger").click();
  await page.getByRole("region",{name:"Choose a budget month"}).getByRole("button",{name:month,exact:true}).click();
  await button(page,"Add entry").waitFor();
}
async function exportFile(page,name) {
  const waiting=page.waitForEvent("download");
  await button(page,name).click();
  const download=await waiting;
  return readFile(await download.path());
}

try {
  await checkV3({profile,tab,origin,readMonth,add});
  await checkDesign({profile,tab,origin,readMonth,add});
  const ctx = await profile(), page=await tab(ctx);
  await enter(page);
  assert.equal((await readMonth(page,"2026-11")).records.length,0);
  await add(page,"Income","Monthly salary",46000);
  await add(page,"Budget","Groceries",6000);
  await add(page,"Expense","Groceries",850,{allocation:true});
  await add(page,"Budget","Monthly pass",350,{until:"2026-12"});
  let data=await readMonth(page,"2026-11");
  assert.deepEqual(data.records.map(row=>row.amount).sort((a,b)=>a-b),[850,6000,46000]);
  assert.equal(data.series.length,1);
  assert.equal(data.series[0].events[0].until,"2026-12");
  console.log("Browser household created and all three entry types saved.");
  await page.reload();
  await heading(page,"Financial overview");
  const slice = page.locator(".breakdown svg path[role=button]").first();
  await slice.waitFor();
  // Click a point on the arc, not the empty center of an annular slice.
  const point = await slice.evaluate(path => {
    const p = path.getPointAtLength(path.getTotalLength() * 0.15);
    const q = new DOMPoint(100 + (p.x-100)*0.93,100 + (p.y-100)*0.93).matrixTransform(path.getScreenCTM());
    return {x:q.x, y:q.y};
  });
  await page.mouse.click(point.x,point.y);
  await page.getByRole("dialog").getByText("Groceries", {exact:true}).waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({state:"hidden"});
  await page.setViewportSize({width:820,height:1180});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.setViewportSize({width:1320,height:900});
  console.log("Budget arc opened category entries. Tablet dashboard fit the viewport.");
  await button(page,"Tracker").click();
  await heading(page,"Spending tracker");
  const expense=page.getByRole("row").filter({hasText:"Groceries"}).filter({hasText:"Expense"}).first();
  await expense.getByRole("button",{name:"Edit Groceries"}).click();
  const dialog=page.getByRole("dialog",{name:"Ledger entry"});
  await dialog.getByLabel(/Amount/).fill("905.50");
  await dialog.getByLabel(/^Expense for/).selectOption("shared");
  await button(dialog,"Save entry").click();
  await dialog.waitFor({state:"hidden"});
  data=await readMonth(page,"2026-11");
  assert.equal(data.records.find(row=>row.kind==="expense").is_shared,true);
  assert.equal(data.records.find(row=>row.kind==="expense").amount,905.5);
  await switchMonth(page,"December 2026");
  await button(page,"Edit Monthly pass").waitFor();
  assert.equal(await button(page,"Edit Groceries").count(),0);
  assert.equal(await button(page,"Edit Monthly salary").count(),0);
  await button(page,"Edit Monthly pass").click();
  await dialog.getByLabel(/Amount/).fill("375");
  await dialog.getByLabel("Apply changes to").selectOption("once");
  await button(dialog,"Save entry").click();
  await dialog.waitFor({state:"hidden"});
  await page.locator(".monthbox .calendar-trigger").click();
  await button(page,"Next year").click();
  await button(page,"January 2027").click();
  await button(page,"Add entry").waitFor();
  await button(page,"Edit Monthly pass").waitFor({state:"detached"});
  await page.locator(".monthbox .calendar-trigger").click();
  await button(page,"Previous year").click();
  await button(page,"November 2026").click();
  await button(page,"Edit Monthly pass").waitFor();
  assert.match(await page.getByRole("row").filter({hasText:"Monthly pass"}).first().innerText(),/350/);
  console.log("Refresh, shared expenses, month isolation, one-month overrides and the recurrence end date passed.");

  await button(page,"Family").click();
  await button(page,"Add member").click();
  await page.getByLabel("Display name").fill("Travel companion");
  await button(page,"Save member").click();
  await heading(page,"Travel companion");
  assert.equal(await page.getByRole("button",{name:/invite travel companion/i}).count(),0);
  await button(page,"Settings").click();
  await page.getByLabel("Household name").fill("Travel household");
  await button(page,"Save household name").click();
  await page.getByText("Household name saved", {exact:true}).waitFor();
  await button(page,"Reports & data").click();
  const csv=await exportFile(page,"Export CSV");
  assert.match(csv.toString("utf8"),/Monthly salary/);
  assert.equal((await exportFile(page,"Download PDF")).subarray(0,5).toString(),"%PDF-");
  await page.locator('input[type="file"]').setInputFiles({name:"november.csv",mimeType:"text/csv",buffer:csv});
  await button(page,"Confirm import").click();
  await page.getByText(/0 imported · 4 already present/).waitFor();
  const category="Stationery <b>refill</b>";
  const additional=Buffer.from(`date,kind,category,type,member,amount,notes\n2026-11-04,expense,${category},Personal Expense,Me,40,Pens\n`);
  const fileInput=page.locator('input[type="file"]');
  const selectValid=()=>fileInput.setInputFiles({name:"additional.csv",mimeType:"text/csv",buffer:additional});
  const importedRows=async()=>(await readMonth(page,"2026-11")).records.filter(row=>row.category===category);
  const confirm=button(page,"Confirm import");
  const cell=page.getByRole("cell",{name:category,exact:true});

  await selectValid();
  await cell.waitFor();
  assert.equal(await cell.locator("b").count(),0);
  assert.equal((await importedRows()).length,0);
  await button(page,"Cancel").click();
  await confirm.waitFor({state:"detached"});
  assert.equal((await importedRows()).length,0);

  await selectValid();
  await cell.waitFor();
  await fileInput.setInputFiles({name:"incomplete.csv",mimeType:"text/csv",buffer:Buffer.from("date,kind\n2026-11-04,expense\n")});
  await page.getByRole("alert").waitFor();
  await confirm.waitFor({state:"detached"});
  assert.equal((await importedRows()).length,0);

  for (const message of ["1 imported · 0 already present","0 imported · 1 already present"]) {
    await selectValid();
    await confirm.click();
    await page.getByText(message,{exact:true}).waitFor();
  }
  assert.equal((await importedRows()).length,1);
  console.log("CSV preview rendered a literal label. Cancel and invalid replacement wrote zero rows. Confirmation and replay produced one entry.");
  console.log("Local profiles, household name, CSV export, new import, replay and a PDF download passed.");

  await button(page,"Upcoming").click();
  await button(page,"Add bill").click();
  const bill=page.getByRole("form",{name:"New bill"});
  await bill.getByLabel("Bill name").fill("Electricity");
  await bill.getByLabel(/Amount/).fill("200");
  await bill.getByLabel("Due date").fill("2026-11-15");
  await button(bill,"Save bill").click();
  await heading(page,"Electricity");
  await button(page,"Mark paid").click();
  await page.getByRole("button",{name:"Paid (1)",exact:true}).waitFor();
  await button(page,"Groups").click();
  await page.getByRole("button",{name:/create group/i}).first().click();
  const groupDialog=page.getByRole("dialog",{name:"Create group"});
  await groupDialog.getByLabel("Group name").fill("Weekend trip");
  await button(groupDialog,"Create group").click();
  await groupDialog.waitFor({state:"hidden"});
  await button(page,"Add expense").click();
  const split=page.getByRole("dialog",{name:"Shared expense"});
  await split.getByLabel(/Amount/).fill("100");
  await button(split,"Save expense").click();
  await split.waitFor({state:"hidden"});
  assert.equal(await button(page,"Guest sign-in link").count(),0);
  const docs=(await readMonth(page,"2026-11")).docs;
  await page.locator(".bp-story .bp-bar").first().click();
  await page.locator(".bp-story time").waitFor();
  await button(page,"By person").click();
  assert.equal(await page.locator(".bp-story .bp-bar").count(),2);
  await button(page,"Timeline").click();
  assert.match(await page.locator(".bp-story li").innerText(),/100/);
  console.log("Group category detail, payer breakdown and spending timeline passed.");
  const trip=docs.find(doc=>doc.body.kind==="trip").body;
  assert.deepEqual(Object.values(trip.expenses[0].shares),[5000,5000]);
  assert.equal(docs.find(doc=>doc.body.kind==="bill").body.paid,true);
  await button(page,"Family dashboard").click();
  await heading(page,"Financial overview");
  console.log("A local bill was marked paid and a group expense split equally across two people.");

  await button(page,"Reports & data").click();
  const oldExport = await exportFile(page,"Export CSV");
  assert.match(oldExport.toString("utf8"),/Weekend trip/);
  const countBefore = (await readMonth(page,"2026-11")).records.length;
  await page.evaluate(async () => {
    const {openBrowserLedger} = await import("/fixtures/browser-ledger.js");
    const handle=await openBrowserLedger();
    try {
      const doc=(await handle.request("2026-11")).docs.find(d=>d.body.kind==="trip");
      doc.body.expenses[0].date="2026-12-02";
      await handle.request({action:"organizerSave",...doc});
    } finally {handle.close();}
  });
  await page.reload();
  await heading(page,"Financial overview");
  await button(page,"Reports & data").click();
  await fileInput.setInputFiles({name:"old.csv",mimeType:"text/csv",buffer:oldExport});
  await confirm.click();
  await page.getByText(/differs from an existing schedule/).first().waitFor();
  assert.equal((await readMonth(page,"2026-11")).records.length,countBefore);
  console.log("Replaying an export after a group share moved to another month wrote zero records.");

  const second=await tab(ctx);
  await second.goto(origin);
  await heading(second,"Financial overview");
  assert.equal((await readMonth(second,"2026-11")).family.name,"Travel household");
  await second.goto(origin+"/?workspace=cloud");
  await heading(second,"Family sign-in");
  await second.goto(origin+"/?area=guest");
  await heading(second,"Group guest sign-in");
  await second.goto(origin+"/?workspace=device");
  await heading(second,"Financial overview");
  const other=await profile({width:390,height:844}), mobile=await tab(other);
  await enter(mobile);
  assert.equal((await readMonth(mobile,"2026-11")).records.length,0);
  assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await other.close();

  const checks = await second.evaluate(async () => {
    const {openBrowserLedger} = await import("/fixtures/browser-ledger.js");
    const a=await openBrowserLedger(), b=await openBrowserLedger();
    const before=await a.request("2030-05");
    const row={id:crypto.randomUUID(),date:"2030-05-07",kind:"expense",type:"Personal Expense",category:"Fixture",amount:3,notes:"",member_id:before.me.id};
    try {
      await a.request({action:"saveRecord",row});
      const outcomes=await Promise.allSettled([a,b].map((handle,i) => handle.request({action:"saveRecord",old:row,row:{...row,amount:4+i}})));
      const current=(await a.request("2030-05")).records[0];
      const fresh={...row,id:crypto.randomUUID()};
      let rolledBack=false;
      try {await a.request({action:"import",records:[fresh,{...current,amount:99}]});}
      catch {rolledBack=(await b.request("2030-05")).records.length===1;}
      await b.request({action:"deleteRecord",row:current,old:current});
      const empty=(await a.request("2030-05")).records.length===0;
      const from={...row,kind:"plan",category:"Transfer A",id:crypto.randomUUID(),amount:25};
      const to={...from,id:crypto.randomUUID(),category:"Transfer B",amount:10};
      for(const item of [from,to]) await a.request({action:"saveRecord",row:item});
      const moves=await Promise.allSettled([a,b].map(ledger=>ledger.request({action:"moveBudget",from,to,paise:525})));
      const after=(await a.request("2030-05")).records;
      if(moves.filter(r=>r.status==="fulfilled").length!==1||after.length!==2||
         after.find(r=>r.id===from.id)?.amount!==19.75||after.find(r=>r.id===to.id)?.amount!==15.25)
        throw Error("Parallel budget moves did not preserve the total.");
      for(const item of after) await a.request({action:"deleteRecord",row:item,old:item});
      const id="bill:"+crypto.randomUUID();
      await a.request({action:"organizerSave",id,revision:0,body:{kind:"fixture"}});
      let staleDoc=false;
      try {await b.request({action:"organizerSave",id,revision:0,body:{}});} catch {staleDoc=true;}
      return {writes:outcomes.filter(r=>r.status==="fulfilled").length,rolledBack,empty,staleDoc};
    } finally {a.close();b.close();}
  });
  assert.deepEqual(checks,{writes:1,rolledBack:true,empty:true,staleDoc:true});
  console.log("Profile isolation, workspace switching, mobile layout, concurrent writes, paired budget transfers and import rollback passed.");

  const former = await second.evaluate(async () => {
    const {openBrowserLedger} = await import("/fixtures/browser-ledger.js");
    const ledger = await openBrowserLedger();
    try {
      const snapshot = await ledger.request("2026-11");
      const member = snapshot.members.find(m=>m.name==="Travel companion");
      await ledger.request({action:"removeProfile",id:member.id,previous:member.name});
      const after = await ledger.request("2026-11");
      const trip = after.docs.find(doc=>doc.body.kind==="trip").body;
      const past = trip.participants.find(p=>p.member_id===member.id);
      return [past.name,past.inactive,trip.expenses[0].shares[past.id],after.members.length];
    } finally { ledger.close(); }
  });
  assert.deepEqual(former,["Removed member",true,5000,1]);
  console.log("Removing a browser profile retained its old share under a generic participant label.");
  await button(second,"Settings").click();
  await button(second,"Clear browser budget").click();
  assert.equal(await button(second,"Erase browser budget").isDisabled(),true);
  await second.getByLabel("Type CLEAR to confirm").fill("CLEAR");
  await button(second,"Erase browser budget").click();
  await heading(second,"Choose your workspace");
  await second.getByRole("link",{name:/Use this browser/}).click();
  await heading(second,"Financial overview");
  const clean=await readMonth(second,"2026-11");
  assert.notEqual(clean.family.id,data.family.id);
  assert.deepEqual([clean.records.length,clean.series.length,clean.docs.length,clean.members.length],[0,0,0,1]);
  const denied=await profile();
  await denied.addInitScript(() => Object.defineProperty(window,"indexedDB",{get:()=>{throw new DOMException("Unavailable","SecurityError");}}));
  const deniedPage=await tab(denied);
  await deniedPage.goto(origin+"/?workspace=device");
  await heading(deniedPage,"Browser storage unavailable");
  await deniedPage.getByRole("button",{name:"Retry browser storage"}).waitFor();
  await denied.close();

  const directory=await mkdtemp(path.join(tmpdir(),"budget-panda-browser-"));
  let disk;
  try {
    disk=await profile(undefined,directory);
    const first=await tab(disk);
    await enter(first);
    await add(first,"Expense","Train ticket",75);
    await disk.close();
    disk=await profile(undefined,directory);
    const returned=await tab(disk);
    await returned.goto(origin);
    await heading(returned,"Financial overview");
    const recovered=await readMonth(returned,"2026-11");
    assert.equal(recovered.records[0].category,"Train ticket");
    assert.equal(recovered.records[0].amount,75);
  } finally {
    await disk?.close();
    await rm(directory,{recursive:true,force:true});
  }
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  console.log("Confirmed erasure, storage-denied handling, persistence across a browser restart, zero backend requests and zero uncaught page errors.");
  await ctx.close();
  await checkGuest(browser,origin,profile);
  await checkHousehold(origin,profile);
} finally {await browser.close();}
