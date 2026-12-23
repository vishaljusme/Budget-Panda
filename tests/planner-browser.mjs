// Launch a fresh browser with intercepted network and synthetic household data.
import assert from "node:assert/strict";
import path from "node:path";
import {createRequire} from "node:module";
const {chromium}=createRequire(import.meta.url)(process.env.BUDGET_PANDA_PLAYWRIGHT||"playwright");
const root=path.resolve(process.argv[2]||"dist"),origin="https://budget.test";
const browser=await chromium.launch({executablePath:process.env.BUDGET_PANDA_CHROMIUM||undefined});
const p=await browser.newPage({viewport:{width:1420,height:950},reducedMotion:"reduce"});
const errs=[],axe=process.env.BUDGET_PANDA_AXE;
p.setDefaultTimeout(6500);
if(axe)await p.addInitScript({path:axe});
p.on("pageerror",e=>errs.push(e.message));
await p.clock.setFixedTime(new Date("2026-12-23T08:00:00Z"));
await p.route("**/*",async r=>{
  const u=new URL(r.request().url());
  const file=path.resolve(root,"."+(u.pathname==="/"?"/index.html":u.pathname));
  if(u.origin!==origin||!file.startsWith(root+path.sep)){errs.push("Unexpected destination");return r.abort()}
  return r.fulfill({path:file});
});
const button=(name,scope=p)=>scope.getByRole("button",{name,exact:true});
const number=name=>p.getByRole("spinbutton",{name,exact:true});
const view=async(width,height=890)=>{
  await p.setViewportSize({width,height});
  await p.evaluate(async()=>{await document.fonts.ready;await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))});
  const issues=await p.evaluate(()=>{
    const issues=document.documentElement.scrollWidth>innerWidth+1?["page overflow"]:[];
    for(const el of document.querySelectorAll(".mp input,.mp select,.mp button,.mp section,.mp h2,.mp strong,.mp b")){
      const r=el.getBoundingClientRect();
      if(!(r.height&&r.width))continue;
      if(r.left< -1||r.right>innerWidth+1)issues.push([el.tagName,el.className,Math.round(r.left),Math.round(r.right)]);
    }
    return issues;
  });
  if(issues.length)errs.push({width,issues});
};
const audit=async name=>{
  if(!axe)return;
  const result=await p.evaluate(async()=>{
    const a=await window.axe.run(document,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]}});
    return a.violations.map(v=>[v.id,v.nodes.length,v.nodes.map(n=>n.target),v.nodes[0].failureSummary.slice(0,225)]);
  });
  if(result.length){console.log(name,JSON.stringify(result));errs.push(name+" accessibility")}
};
const proof=async name=>{if(process.env.BP_INSPECT)await p.screenshot({path:path.join(process.env.BP_INSPECT,name+".png"),fullPage:true})};
try {
  await p.goto(origin+"/?workspace=device&view=planner");
  await button("Set up payday").waitFor();
  await view(390);await proof("empty");
  await button("Set up payday").click();
  await p.getByLabel("Next payday").fill("2027-01-05");
  await number("Available cash now (₹)").fill("32600");
  await number("Savings (₹)").fill("4000");
  await number("Debt payments (₹)").fill("2000");
  await number("Safety buffer (₹)").fill("1500");
  await audit("Set up payday");
  await button("Save payday plan").click();
  await button("Edit plan").waitFor();
  await p.evaluate(async()=>{
    const db=await new Promise(res=>{let o=indexedDB.open("budget-panda.household");o.onsuccess=()=>res(o.result)});
    const tx=db.transaction(["settings","records","documents"],"readwrite");
    const settings=tx.objectStore("settings").get("household");
    settings.onsuccess=()=>{
      const me=settings.result.ownerId,put=(id,body)=>tx.objectStore("documents").put({id,revision:1,body});
      for(const [name,date,amount] of [["Internet","2026-12-24",899],["Electricity","2026-12-26",1520],["Rent","2027-01-01",8500],["Music","2026-12-30",149]])
        put(crypto.randomUUID(),{kind:"bill",member_id:me,date,name,amount,paid:false});
      put("train-pass",{kind:"bp3",type:"Subscription",member:me,start:"2027-01",day:3,name:"Train pass",amount:95000});
      put("goal",{kind:"bp3",type:"Goal",name:"Japan trip",amount:4800000,target:12000000,monthlySaving:600000});
      put("loan",{kind:"bp3",type:"Loan",name:"Car loan",amount:15800000,payment:950000,aprBps:930});
      for(const [category,amount,kind="expense",date="2026-12-08"] of [
        ["Salary",78000,"income"],["Groceries",10500,"plan"],["Travel",6200,"plan"],["Groceries",4210],
        ["Travel",2120],["Eating out",1980],["Gym",850],["Shopping",1620],["Coffee",180],["Books",349,"expense","2027-01-02"]])
        tx.objectStore("records").put({id:crypto.randomUUID(),member_id:me,kind,date,category,amount,notes:"",type:"Personal Expense"});
    };
    await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=reject});db.close();
  });
  await p.reload();
  await button("Mark paid · Internet").waitFor();
  await p.getByText("Train pass",{exact:true}).waitFor();
  const allowance=p.locator(".mp-sum strong");
  const expected=(cash)=>"₹"+(Math.floor((cash-7500-12367)*100/13)/100).toLocaleString("en-IN")+" / day";
  assert.equal(await allowance.textContent(),expected(32600));
  await view(1420);await proof("desk");await audit("Light");
  await button("Switch to dark mode").click();
  await button("Switch to light mode").waitFor();
  await view(390);await proof("mobile");await audit("Dark");
  for(const w of [320,360,412,600,780,850,900,1080,1240,1536])await view(w);
  await button("Switch to light mode").click();
  await button("Mark paid · Internet").click();
  await p.getByText("₹31,701",{exact:true}).waitFor();
  assert.equal(await allowance.textContent(),expected(32600));
  await button("Week").click();
  assert.equal(await p.getByLabel("Explore projected cash").getAttribute("max"),"7");
  await button("To payday").click();
  await p.getByLabel("Type an expense").fill("Lunch 130");
  await button("Review").click();
  const d=p.getByRole("dialog");
  await d.waitFor();
  assert.equal(await d.locator("input[list]").inputValue(),"Lunch");
  await button("Save entry",d).click();
  await p.getByText(expected(32470),{exact:true}).waitFor();
  await button("Show Lunch entries").click();
  await d.getByRole("heading",{name:"₹130",exact:true}).waitFor();
  await button("Close dialog",d).click();
  await number("Move amount in rupees").fill("500");
  await button("Move ₹500").click();
  await p.locator(".mp-move select option").filter({hasText:"₹10,000"}).first().waitFor({state:"attached"});
  await number("Extra savings in rupees").fill("3000");
  await p.getByText(/4 fewer monthly payments/).waitFor();
  await button("Save ₹9,000 / month").click();
  await p.waitForFunction(()=>document.querySelector('.mp-goals input[type=number]').value==="9000");
  await button("Record savings").click();
  await number("Amount saved (₹)").fill("500");
  await button("Record contribution").click();
  await p.getByText(/₹48,500 of/).waitFor();
  await number("Extra payment in rupees").fill("2500");
  await p.getByText(/months sooner/).waitFor();
  await button("Save ₹12,000 / month").click();
  await p.getByText(/₹12,000 \/ month ·/).waitFor();
  await p.reload();
  await p.getByText(/₹12,000 \/ month ·/).waitFor();
  await p.getByText(/₹48,500 of/).waitFor();
  await p.locator(".mp-move select option").filter({hasText:"₹6,700"}).first().waitFor({state:"attached"});
  await p.getByText(expected(32470),{exact:true}).waitFor();
  await button("Hide financial details").click();
  await p.getByText("Financial details hidden",{exact:true}).waitFor();
  await button("Show details").click();
  if(process.env.BP_ALL_PALETTES==="1"){
    await view(1420);
    const picker=p.locator(".theme-trigger").first();
    await picker.click();
    const options=await p.locator(".theme-option").allInnerTexts();
    assert.equal(options.length,14);
    await p.keyboard.press("Escape");
    for(const name of options){
      await view(1420);
      await picker.click();
      await p.locator(".theme-popover").getByRole("button",{name,exact:true}).click();
      await view(1420);
      await audit(name);
      await view(360);
      assert.equal(await allowance.textContent(),expected(32470));
    }
    console.log("Checked 14 appearance options with planner data at 1420 and 360 px"+(axe?", with a desktop axe scan per palette.":"."));
  }
  assert.deepEqual(errs,[]);
  console.log("PASS · planner setup, January schedule, paid bill, forecast, quick expense, category drill-down, transfer, savings, debt, privacy, reload and 12 widths"+(axe?", 3 base axe scans":""));
} catch(e){console.log(errs);await proof("failed");throw e} finally{await browser.close()}
