// Self-contained, synthetic origin. No accounts, credentials or provider traffic.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {resolve,sep} from "node:path";
const {chromium}=createRequire(import.meta.url)(process.env.BUDGET_PANDA_PLAYWRIGHT||"playwright");
const root=resolve(process.argv[2]||"dist");
const origin="https://privacy.example.test";
const browser=await chromium.launch({executablePath:process.env.BUDGET_PANDA_CHROMIUM||undefined});
try {
 const p=await browser.newPage();
 const failures=[];
 p.setDefaultTimeout(9000);
 p.on("pageerror",()=>failures.push("page error"));
 await p.route("**/*",route=>{
   const u=new URL(route.request().url());
   const file=resolve(root,"."+(u.pathname==="/" ? "/index.html" : u.pathname));
   if(u.origin!==origin||!file.startsWith(root+sep)){
     failures.push("unexpected request");return route.abort();
   }
   return route.fulfill({path:file});
 });
 await p.goto(origin+"/?workspace=device");
 const button=name=>p.getByRole("button",{name,exact:true});
 await button("Hide financial details").click();
 await button("Show details").waitFor();
 const printContent=async()=>{
   await p.emulateMedia({media:"print"});
   const visible=await p.locator("#root").isVisible();
   await p.emulateMedia({media:"screen"});
   return visible;
 };
 assert.equal(await printContent(),false,"privacy screen must suppress the workspace in print layout");
 await button("Show details").click();
 assert.equal(await printContent(),true,"print layout must return after showing details");
 await button("Hide financial details").click();
 await button("Show details").waitFor();
 assert.equal(await printContent(),false);
 await p.keyboard.press("Escape");
 await button("Hide financial details").waitFor();
 assert.equal(await printContent(),true);
 assert.deepEqual(failures,[]);
 console.log("Privacy screen suppressed the printable workspace twice. Show details and Escape restored printing.");
} finally {await browser.close()}
