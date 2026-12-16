import assert from "node:assert/strict";
const button=(page,name)=>page.getByRole("button",{name,exact:true});
export async function checkDesign({profile,tab,origin,readMonth,add}) {
  const ctx=await profile({width:1440,height:980});
  try {
    const page=await tab(ctx);
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.goto(origin);
    const home=page.locator(".bp-welcome");
    await home.waitFor();
    await page.evaluate(()=>document.fonts.ready);
    for(const width of [320,360,390,412,540,600,710,768,850,851,980,1140,1280,1440]){
      await page.setViewportSize({width,height:900});
      // overflow:clip on decorative elements must not hide text or controls.
      const issues=await home.evaluate(root=>{
        const failures=[];
        for(const el of root.querySelectorAll("h1,h2,button,a,summary,.bp-ring b,.bp-smetrics b,.bp-side>span,.bp-sbar strong")){
          const box=el.getBoundingClientRect();
          if(!box.width||!box.height)continue;
          if(box.left<-.5||box.right>innerWidth+.5||el.scrollWidth>el.clientWidth+2)failures.push(el.textContent);
        }
        const logo=root.querySelector(".bp-header .bp-wordmark").getBoundingClientRect();
        const next=[...root.querySelectorAll('.bp-header nav, .bp-topactions')].map(el=>el.getBoundingClientRect()).filter(box=>box.width);
        if(next[0].left<=logo.right)failures.push("overlapping brand");
        return failures;
      });
      assert.deepEqual(issues,[],"Layout at "+width+"px "+JSON.stringify(issues));
    }
    await button(home,"Earlier sample month").click();
    assert.equal(await home.locator(".bp-sbalance b").textContent(),"₹43,400");
    await button(home,"Later sample month").click();
    await home.locator(".bp-skeys button").first().click();
    assert.equal(await home.locator(".bp-ring b").textContent(),"₹19,200");
    await home.locator(".bp-ring svg").evaluate(svg=>svg.scrollIntoView({block:"center",behavior:"instant"}));
    const edge=await home.locator(".bp-ring svg").evaluate(svg=>{
      const p=new DOMPoint(50,93).matrixTransform(svg.getScreenCTM());
      return {x:p.x,y:p.y};
    });
    await page.mouse.click(edge.x,edge.y);
    assert.equal(await home.locator(".bp-ring b").textContent(),"₹10,800");
    await home.locator(".bp-plot button").first().click();
    assert.match(await home.locator(".bp-scash").innerText(),/32,000/);
    for(const t of ["Tracker","Budget plan","Groups","Overview"]){
      await button(home,t).click();
      assert.equal(await button(home,t).getAttribute("aria-pressed"),"true");
    }
    assert.equal(await page.evaluate(()=>localStorage.getItem("budget-panda.preferred-workspace")),null);
    assert.deepEqual(await page.evaluate(async()=>await indexedDB.databases()),[]);
    await page.setViewportSize({width:390,height:844});
    await button(home,"Page menu").click();
    await page.keyboard.press("Escape");
    assert.equal(await button(home,"Page menu").getAttribute("aria-expanded"),"false");
    await page.getByRole("link",{name:"Start budgeting"}).click();
    await button(page,"Set a budget").waitFor();
    assert.equal((await readMonth(page,"2026-11")).records.length,0);
    await button(page,"Set a budget").click();
    await page.getByRole("dialog").waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({state:"hidden"});
    await button(page,"Import from CSV").click();
    await page.getByRole("heading",{name:"Reports & data",exact:true}).first().waitFor();
    await button(page,"Go to tracker").click();
    await page.getByRole("heading",{name:"Spending tracker",exact:true}).waitFor();
    await button(page,"Go to budget plan").click();
    await button(page,"Create entry").click();
    await page.getByRole("dialog").waitFor();
    await page.keyboard.press("Escape");
    await button(page,"Go to groups").click();
    await button(page,"Family dashboard").click();
    await button(page,"Appearance, Eclipse theme").click();
    await button(page,"Forest").click();
    await page.reload();
    await button(page,"Appearance, Forest theme").waitFor();
    await button(page,"Appearance, Forest theme").click();
    await button(page,"Eclipse").click();
    await page.setViewportSize({width:1250,height:890});
    await add(page,"Income","Sample job",24500);
    await add(page,"Expense","Train fare",430);
    await page.locator(".flow-curve").waitFor();
    await page.locator(".flow-week").nth(1).click();
    assert.match(await page.locator(".flow-detail").innerText(),/24,500/);
    await button(page,"Show bar chart").click();
    assert.equal(await page.locator(".flow-pair").count(),5);
    await button(page,"Show cash flow table").click();
    await page.getByRole("table",{name:"Weekly income and spending"}).waitFor();
    await button(page,"Show cash flow chart").click();
    await button(page,"Show line chart").click();
    await page.getByRole("link",{name:"All workspaces"}).click();
    await home.waitFor();
    await page.goto(origin);
    await page.locator(".balance-number").waitFor();
    assert.match(await page.locator(".balance-number").innerText(),/24,070/);
    console.log("New design passed 14 widths, preview isolation, chart details, setup shortcuts, phone navigation, saved theme and returning workspace.");
  }finally{await ctx.close()}
}
