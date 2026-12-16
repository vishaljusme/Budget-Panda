import assert from "node:assert/strict";
export async function checkV3({profile,tab,origin,readMonth,add}){
 const ctx=await profile({width:1360,height:900}),p=await tab(ctx);
 const b=(name,root=p)=>root.getByRole("button",{name,exact:true});
 const data=()=>readMonth(p,"2026-11");
 try {
  await p.goto(origin+"/?workspace=device");
  await b("Add entry").click();
  const dialog=p.getByRole("dialog",{name:"Ledger entry"});
  await b("Expense",dialog).click();
  await b("Use category Groceries",dialog).click();
  await dialog.getByLabel("Payment method").selectOption("UPI");
  await p.setViewportSize({width:360,height:780});
  assert(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
  await dialog.getByLabel("Add tags",{exact:false}).fill("travel, food");
  await b("Receipt",dialog).click();
  const png=await p.evaluate(()=>{const a=document.createElement("canvas");a.width=800;a.height=230;const x=a.getContext("2d");x.fillStyle="white";x.fillRect(0,0,800,230);x.font="bold 56px sans-serif";x.fillStyle="black";x.fillText("TOTAL 1250.00",60,135);return a.toDataURL().split(",")[1]});
  await dialog.locator('input[type=file]').setInputFiles({name:'sample.png',mimeType:'image/png',buffer:Buffer.from(png,"base64")});
  await b("Attach image",dialog).click();
  await dialog.getByRole("button",{name:/Use ₹1,250/}).click({timeout:16000});
  await b("Save entry",dialog).click();
  await dialog.waitFor({state:"hidden"});
  const [record]=(await data()).records;
  assert.equal(record.amount,1250);assert.match(record.notes,/UPI/);assert.match(record.receipt,/^data:image\/jpeg/);
  console.log("Receipt OCR, attachment, amount confirmation, payment method and phone layout passed.");
  await p.setViewportSize({width:1360,height:900});
  for(const [view,action,label,name,fields] of [
    ["Accounts","account","Account nickname","Day bank",[[/Current balance/,"7500"]]],
    ["Goals","goal","Goal name","Books",[[/Already saved/,"700"],[/Target amount/,"1600"]]],
    ["Subscriptions","schedule","Payment name","Music",[[/Monthly amount/,"55"]]]
  ]){
   await b(view).click();await b("Add "+action).click();
   await p.getByLabel(label).fill(name);
   for(const [l,v] of fields)await p.getByLabel(l).fill(v);
   await b("Save "+action).click();await b("Edit "+name).waitFor();
  }
  await b("View bills").click();await b("Mark paid").click();
  await b("Paid (1)").waitFor();
  await p.reload();await b("Add entry").waitFor();
  const docs=(await data()).docs;
  assert.equal(docs.filter(d=>d.body.kind==="bp3").length,3);
  assert.equal(docs.filter(d=>d.body.kind==="bill"&&d.body.paid).length,1);
  console.log("Account, goal, subscription and marking an installment paid survived reload.");
  await b("Overview").click();await b("Hide financial details").click();await b("Show details").click();
  await b("Customize").click();await b("Move Spending calendar up").click();await b("Resize Spending calendar").click();await b("Save layout").click();
  await p.reload();await b("Customize").click();
  assert.equal(await b("Resize Spending calendar").innerText(),"Full");
  await b("Reset layout").click();await b("Save layout").click();
  await p.keyboard.press("Control+k");
  await p.getByLabel("Search entries and pages").fill("#travel");
  await p.locator(".v-search .v-list-row").filter({hasText:"Groceries"}).click();
  await b("Delete",dialog).click();await b("Delete entry",dialog).click();await b("Undo").click();
  await p.getByText("Entry restored").first().waitFor();
  assert.match((await data()).records[0].receipt,/^data:image/);
  await p.setViewportSize({width:360,height:780});
  const row=p.locator(".ledger-scroll tbody tr").filter({hasText:"Groceries"}).first();
  await row.waitFor();
  async function gesture(dx){
    await row.dispatchEvent("touchstart",{touches:[{identifier:1,clientX:150,clientY:220}]});
    if(!dx)await p.waitForTimeout(660);
    await row.dispatchEvent("touchend",{changedTouches:[{identifier:1,clientX:150+dx,clientY:218}]});
  }
  await gesture(-98);await b("Delete entry",dialog).waitFor();await b("Cancel",dialog).click();
  await gesture(90);await b("Delete",dialog).waitFor();await b("Cancel",dialog).click();
  await gesture(0);await b("Save entry",dialog).waitFor();assert.equal(await b("Delete",dialog).count(),0);
  assert.equal(await dialog.locator("input[list]").inputValue(),"Groceries");await b("Cancel",dialog).click();
  assert.equal((await data()).records.length,1);
  await p.locator(".v-days button").nth(11).click();await p.locator(".v-day-info .v-list-row").filter({hasText:"Groceries"}).click();
  await b("Cancel",dialog).click();
  console.log("Phone viewport simulated swipe, long press and calendar detail opened the right forms. Cancelling left the entry intact.");
  console.log("Privacy cover, saved layout, search by tag, delete and undo with receipt passed.");
 }
 finally{await ctx.close()}
}
