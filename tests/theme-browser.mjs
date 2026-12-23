// Run on the default synthetic, unconfigured build. No live endpoints are contacted.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.BUDGET_PANDA_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.BUDGET_PANDA_CHROMIUM||undefined});
const origin="https://budget.test", root=fileURLToPath(new URL('../dist/',import.meta.url));
const failures=[], axe=process.env.BUDGET_PANDA_AXE;
let tested=0,audited=0;
try {
 const p=await browser.newPage({viewport:{width:1400,height:920},reducedMotion:"reduce"});
 p.setDefaultTimeout(7000);
 if(axe)await p.addInitScript({path:axe});
 p.on("pageerror",e=>failures.push(e.name+" in app"));
 await p.route("**/*",async route=>{
  const u=new URL(route.request().url());
  const file=path.resolve(root,"."+(u.pathname==="/"?"/index.html":u.pathname));
  if(u.origin!==origin||!file.startsWith(root)){failures.push("Unexpected network destination");return route.abort()}
  try{await route.fulfill({path:file})}catch{await route.abort()}
 });
 const nav=async name=>{
  await p.locator(".sidebar .navitem").filter({hasText:name}).first().evaluate(el=>el.click());
  await p.waitForTimeout(140);
 };
 const screen=async (name,audit=true)=>{
  await p.evaluate(async()=>{await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))});
  const errors=await p.evaluate(()=>{
   const errors=[];
   if(document.documentElement.scrollWidth>innerWidth+2)errors.push("document overflow");
   for(const el of document.querySelectorAll(".bp-platform :is(button,input,select,.bp-sample,.bp-address),.setup :is(input,button),.bp-region label")){
    const b=el.getBoundingClientRect();
    if(!b.width||!b.height)continue;
    if(b.left< -1||b.right>innerWidth+1)errors.push("offscreen "+(el.className||el.tagName));
    if(el.matches("input,select")){
     const css=getComputedStyle(el);
     if(b.height<39||parseFloat(css.borderRadius)<6||css.color==="rgba(0, 0, 0, 0)")errors.push("unstyled "+el.tagName);
     if(el.closest(".bp-region")){
      const l=el.closest("label"),title=l.firstElementChild.getBoundingClientRect();
      if(b.width<l.clientWidth-2||title.bottom>b.top)errors.push("label or control overlap");
     }
    }
   }
   return [...new Set(errors)];
  });
  tested++;
  if(errors.length)failures.push([name,errors]);
  if(axe&&audit){
   const issues=await p.evaluate(async()=>{
    const r=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
    return r.violations.map(v=>[v.id,v.nodes.length,v.nodes[0].target,v.nodes[0].failureSummary.slice(0,140)]);
   });
   audited++;
   if(issues.length){failures.push([name,issues]);console.log("Review",name,JSON.stringify(issues))}
  }
 };
 const setWidth=width=>p.setViewportSize({width,height:850});
 const load=async query=>{await p.goto(origin+'/?'+query);await p.locator("h1,.access-card,.travel-shell").first().waitFor();await p.waitForTimeout(260)};
 const field=x=>p.locator(".bp-preference").getByRole(x.startsWith("INR per")?"spinbutton":"combobox",{name:x,exact:true});
 await load("workspace=device");
 await nav("Settings");
 const pref=p.locator(".bp-preference");
 await pref.waitFor();
 await field("Language").focus();
 assert(await field("Language").evaluate(s=>getComputedStyle(s).outlineStyle!=="none"));
 const themes=await p.locator(".bp-swatch").evaluateAll(list=>list.map(e=>e.title));
 assert.equal(themes.length,14);assert(themes.includes("Glacier"));
 for(const t of themes){
  await p.locator(".bp-swatch[title='"+t+"']").click();
  assert.equal(await p.locator(".bp-swatch[aria-pressed=true]").getAttribute("title"),t);
  assert((await p.locator(".theme-trigger").first().getAttribute("aria-label")).includes(t));
  if(t!=="System")assert.equal(await p.locator("html").getAttribute("data-theme"),t.toLowerCase());
  await screen(t);
 }
 await p.locator(".bp-swatch[title=Eclipse]").click();
 await p.locator(".bp-look").getByLabel("Spacing").selectOption("compact");
 for(const accent of ["blue","berry","iris","jade","auto"]){
  await p.locator(".bp-look").getByLabel("Accent").selectOption(accent);
  await screen("Accent "+accent);
 }
 await field("Reporting currency").selectOption("USD");
 await field("INR per USD").fill("85");
 await pref.locator("summary").click();
 await pref.getByRole('button',{name:"CAD",exact:true}).click();
 assert.equal(await pref.getByRole('button',{name:"CAD",exact:true}).getAttribute('aria-pressed'),"true");
 for(const w of [320,360,390,600,768,960,1024,1180,1440,1920]){
  await setWidth(w);
  for(const lang of ["ta","hi","es","fr","en"]){
   await pref.locator(".bp-region select").first().selectOption(lang);
   await screen(w+"-"+lang,w===320||w===1024&&lang==="ta");
  }
 }
 await pref.getByRole("button",{name:"Discard changes"}).click();
 assert.equal(await field("Reporting currency").inputValue(),"INR");
 await field("Region").selectOption("CA");
 await field("Date format").selectOption("iso");
 await field("Time zone").selectOption("UTC");
 await pref.getByRole("button",{name:"Save preferences"}).click();
 await pref.getByText('Preferences saved.').waitFor();
 await p.reload();await nav("Settings");assert.equal(await field("Region").inputValue(),"CA");
 await p.locator(".bp-look").getByLabel("Spacing").selectOption("roomy");
 console.log("Theme, accent, language, responsive preferences, discard and saved settings checked.");
 for(const w of [375,820,1440]){
  await setWidth(w);
  await load("workspace=device");
  for(const tab of ["Overview","Money planner","Tracker","Accounts","Budget plan","Goals","Upcoming","Subscriptions","Family","Insights","Month-end review","Reports & data","Settings","Groups"]){
   await nav(tab);
   await screen(w+" "+tab);
   if(tab==="Overview"&&w===1440){
    await p.getByRole("button",{name:"Add entry",exact:true}).first().click();
    await p.locator('dialog[open]').waitFor();
    await screen("Entry editor");await p.keyboard.press("Escape");
   }
  }
  for(const query of ["workspace=choose","workspace=online","area=guest","workspace=cloud&setup=1"]){
    await load(query);await screen(w+" "+query);
  }
  await p.getByLabel("Project URL").fill("https://project.example");
  await p.getByLabel("Publishable key").fill("sb_secret_synthetic");
  await p.getByRole('button',{name:"Verify and continue to sign in"}).click();
  await p.getByRole('alert').filter({hasText:"blocked"}).waitFor();
 }
 console.log(tested,"rendered states.",audited,"automated accessibility scans.",failures.length,"failures.");
 assert.equal(failures.length,0,JSON.stringify(failures.slice(0,10)));
}finally{await browser.close()}
