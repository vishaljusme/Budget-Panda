// Run with an isolated, managed build directory. Every HTTP request is intercepted.
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.BUDGET_PANDA_PLAYWRIGHT||'playwright');
const root=path.resolve(process.argv[2]||'dist'),site='https://budget.test';
const profile=JSON.parse(fs.readFileSync(path.join(root,"budget-panda.json")));
assert.equal(profile.mode,'managed');
const browser=await chromium.launch({executablePath:process.env.BUDGET_PANDA_CHROMIUM||undefined});
const ctx=await browser.newContext({viewport:{width:390,height:850}});
const errors=[],unknown=[];
let verified=0;
await ctx.route('**/*',async r=>{
 const u=new URL(r.request().url());
 if (u.origin===site){
   const file=path.resolve(root,"."+(u.pathname==='/'?'/index.html':u.pathname));
   if(file.startsWith(root+path.sep)&&fs.existsSync(file)){
     const headers=u.pathname.startsWith('/assets/bp-scan-')?{"Content-Security-Policy":"default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'none'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'"}:{};
     return r.fulfill({path:file,headers})
   }
 }
 if(u.origin===profile.project.url&&u.pathname==='/auth/v1/otp')return r.fulfill({json:{}});
 if(u.origin===profile.project.url&&u.pathname==='/auth/v1/verify'){
  verified++;await new Promise(ok=>setTimeout(ok,280));
  return r.fulfill({status:403,json:{error_code:'otp_expired',msg:'Invalid or expired code'}});
 }
 unknown.push(u.pathname);return r.abort();
});
const p=await ctx.newPage();
p.on('pageerror',e=>errors.push(e.name));p.setDefaultTimeout(6500);
const b=(name,root=p)=>root.getByRole("button",{name,exact:true});
async function within(){assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))}
try{
 for(const w of [320,390,768,1366]){
  await p.setViewportSize({width:w,height:850});
  for(const q of ['workspace=online','workspace=cloud&setup=1']){
   await p.goto(site+'/?'+q);await p.getByRole("heading",{name:"Welcome back"}).waitFor();
   assert(await p.getByLabel("Password",{exact:true}).isVisible());
   assert.equal(await p.getByLabel("Publishable key").count(),0);
   assert.equal(await p.locator('.sidebar:visible').count(),0);await within();
  }
  await p.goto(site+'/?area=guest');await p.getByLabel("Group ID",{exact:true}).waitFor();await within();
 }
 await p.goto(site+'/?workspace=online');await p.getByLabel("Email address").fill('unit@example.test');
 await p.getByText('Other sign-in options').click();await b("Send a code or link to the email above").click();
 const pin=p.getByLabel('One-time code',{exact:true});
 await pin.fill('123-456');assert.equal(await pin.inputValue(),"123456");
 await b('Verify code').click();await p.locator('[data-phase=checking]').waitFor();await p.locator('[data-phase=error]').waitFor();
 assert.equal(await pin.inputValue(),"123456");assert.equal(await p.locator('.bp-verified').count(),0);
 for(const w of [320,375,960]){await p.setViewportSize({width:w,height:820});await pin.fill('12345678');await within();assert.equal(await p.locator('.bp-half>span').count(),8)}
 assert.equal(verified,1);await b("Cancel code").click();
 await p.setViewportSize({width:390,height:850});
 await p.goto(site+'/?workspace=device');await b('Go to tracker').click();await p.waitForTimeout(460);
 const align=async()=>assert(await p.locator('.bp-dock').evaluate(n=>{
  const a=n.querySelector('.bp-glide').getBoundingClientRect(),c=n.querySelector('[aria-current]').getBoundingClientRect();
  return Math.abs(a.left-c.left)<2&&Math.abs(a.width-c.width)<2&&Math.abs(a.top-c.top)<2
 }));
 await align();await within();await p.emulateMedia({reducedMotion:'reduce'});
 await b('Go to overview').click();await align();
 assert.equal(await p.locator('.bp-dock .bp-glide').evaluate(e=>e.getAnimations().length),0);
 await b('Customize').click();const control=b('Show Cash flow');
 await control.click();assert.equal(await control.getAttribute('aria-pressed'),'false');await control.click();
 const items=p.locator('.v-order .bp-grip'),was=await items.first().textContent();
 const from=await items.first().boundingBox(),to=await items.nth(1).boundingBox();
 await p.mouse.move(from.x+5,from.y+5);await p.mouse.down();await p.mouse.move(to.x+5,to.y+5,{steps:8});await p.mouse.up();
 assert.equal(await items.nth(1).textContent(),was);await p.keyboard.press('Escape');
 await p.setViewportSize({width:1280,height:900});
 const nav=name=>p.locator('.sidebar .navitem').filter({hasText:name}).first().click();
 await nav('Settings');await b('Hold to confirm entry deletion').click();await nav('Overview');
 await b('Add entry').click();const dlg=p.getByRole('dialog');
 await b('Expense',dlg).click();await dlg.locator('input[list]').fill('Smoke item');await dlg.getByLabel(/Amount/).fill('500');await b('Save entry',dlg).click();await dlg.waitFor({state:'hidden'});
 await b("Edit Smoke item").click();await b('Delete',dlg).click();const hold=dlg.locator('.bp-hold');
 await hold.click({delay:100});assert(await dlg.isVisible());await hold.click({delay:880});
 await dlg.waitFor({state:'hidden'});await b('Undo').click();await b("Edit Smoke item").waitFor();
 assert.deepEqual(errors,[]);assert.deepEqual(unknown,[]);
 console.log('Managed routes at four widths, OTP formatting, invalid code, selection rail, reduced motion, reorder, toggle, release-to-cancel, hold and undo passed with intercepted requests.');
}finally{await browser.close()}
