// Isolated test of the device budget transaction with the same ledger
// projections as the Planner UI. No backend or real user data is involved.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";
const {chromium}=createRequire(import.meta.url)(process.env.BUDGET_PANDA_PLAYWRIGHT||"playwright");
const origin="https://budget-transfer.test";
const allowed=new Set(["browser-ledger.js","data.js","project-auth.js","service-message.js","platform.js","payday.js","finance-core.js","expense-allocation.js","recurrence.js","organizer-ledger.js"]);
const browser=await chromium.launch({headless:true,executablePath:process.env.BUDGET_PANDA_CHROMIUM||undefined});
const page=await browser.newPage();
const unexpected=[];
await page.route("**/*",async route=>{
  const url=new URL(route.request().url()),file=url.pathname.slice(1);
  if(url.origin!==origin){unexpected.push(url.origin);return route.abort();}
  if(!file)return route.fulfill({contentType:"text/html",body:"<!doctype html><title>Transfer fixture</title>"});
  if(!allowed.has(file))return route.fulfill({status:404,body:""});
  const source=await readFile(new URL("../src/"+file,import.meta.url),"utf8");
  return route.fulfill({contentType:"text/javascript",body:source.replace("import.meta.env.VITE_HEARTH_HOSTED","undefined")});
});
try{
  await page.goto(origin);
  const outcomes=await page.evaluate(async()=>{
    const {openBrowserLedger}=await import("/browser-ledger.js");
    const a=await openBrowserLedger(), b=await openBrowserLedger();
    const month="2030-05", {me}=await a.request(month), owner=me.id;
    const results={};
    const row=(category,amount)=>({id:crypto.randomUUID(),date:month+"-07",category,amount,kind:"plan",type:"Family Expense",notes:"",member_id:owner});
    const add=async r=>a.request({action:"saveRecord",row:r});
    const schedule=async(category,kind,amount)=>a.request({action:"saveSeries",change:{
      id:crypto.randomUUID(),revision:0,kind,owner,events:[{from:month,scope:"future",row:{kind,category,type:"Family Expense",notes:"",member_id:owner,amount,day:7},until:month}]
    }});
    const move=async(from,to,paise)=>{
      try {await b.request({action:"moveBudget",from,to,paise});return true;}catch{return false;}
    };
    const lookup=async r=>(await a.request(month)).records.find(x=>x.id===r.id).amount;
    try{
      const target=row("Target",10);await add(target);
      const from=row("Recurring expense",100);await add(from);
      await schedule(from.category,"expense",80);
      results.recurringExpenseDenied=!(await move(from,target,3000))&&await lookup(from)===100&&await lookup(target)===10;
      const bills=row("Paid bill",100), billTarget=row("Bill target",10);await add(bills);await add(billTarget);
      await a.request({action:"organizerSave",id:"monthly-bill",revision:0,body:{kind:"bill",paid:true,date:month+"-02",name:bills.category,member_id:owner,amount:90}});
      results.paidBillDenied=!(await move(bills,billTarget,2000))&&await lookup(bills)===100&&await lookup(billTarget)===10;
      const positive=row("Recurring allocation",100);await add(positive);
      await add({...row(positive.category,80),kind:"expense"});
      await schedule(positive.category,"plan",50);
      const refreshed=(await a.request(month)).records.find(x=>x.id===target.id);
      results.recurringPlanAllowed=await move(positive,refreshed,4000);
      results.planTotalPreserved=await lookup(positive)===60&&await lookup(target)===refreshed.amount+40;
      const race=row("New expense during move",100), raceTarget=row("Race target",10);
      await add(race);await add(raceTarget);
      // Force a change while the shared projection is computing its stable IDs.
      // At this point no write transaction should have started.
      const actualDigest=crypto.subtle.digest.bind(crypto.subtle);
      let entered,release;
      const started=new Promise(resolve=>{entered=resolve;});
      const barrier=new Promise(resolve=>{release=resolve;});
      let first=true;
      crypto.subtle.digest=async(...args)=>{
        if(first){first=false;entered();await barrier;}
        return actualDigest(...args);
      };
      try{
        const pending=move(race,raceTarget,4000);
        await Promise.race([started,pending.then(()=>{throw Error("Expected the projection to run before committing.");})]);
        await add({...row(race.category,90),kind:"expense"});
        release();
        results.concurrentChangeDenied=!(await pending)&&await lookup(race)===100&&await lookup(raceTarget)===10;
      }finally{release();crypto.subtle.digest=actualDigest;}
      return results;
    }finally{a.close();b.close();}
  });
  console.log(JSON.stringify(outcomes));
  assert.deepEqual(outcomes,{recurringExpenseDenied:true,paidBillDenied:true,recurringPlanAllowed:true,planTotalPreserved:true,concurrentChangeDenied:true});
  assert.deepEqual(unexpected,[]);
  console.log("PASS: transfers enforce derived spending, admit derived allocations preserve total, and reject concurrent changes.");
}finally{await browser.close();}
