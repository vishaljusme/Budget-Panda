// Exercise the actual compiled client with an intercepted local origin and no live API access.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import path from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.BUDGET_PANDA_PLAYWRIGHT||"playwright");
const root=path.resolve(process.argv[2]||'dist'),origin="https://budget.test";
const browser=await chromium.launch({executablePath:process.env.BUDGET_PANDA_CHROMIUM||undefined});
const errors=[];
const page=await browser.newPage({viewport:{width:1366,height:900},colorScheme:"light"});
page.setDefaultTimeout(6500);
page.on("pageerror",err=>errors.push(err.name));
await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  const file=path.resolve(root,"."+(url.pathname==='/'?'/index.html':url.pathname));
  if(url.origin!==origin||!file.startsWith(root+path.sep)){
    errors.push("External request");return route.abort();
  }
  return route.fulfill({path:file});
});
const byName=name=>page.getByRole('button',{name,exact:true});
const rail=selector=>page.locator(selector);
const settle=()=>page.evaluate(async()=>{
  await document.fonts.ready;
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
});
const open=async area=>{
  await page.goto(origin+"/?workspace="+area);
  await page.locator(area==='device'?'.summary-grid':'.bp-stabs').waitFor();
  await settle();
};
async function check(railSelector,theme,move=true) {
  const facts=await rail(railSelector).evaluate(async parent=>{
    const marker=parent.querySelector(".bp-glide");
    const selected=parent.querySelector('[aria-current=page],[aria-pressed=true]');
    const motion=marker.getAnimations().find(a=>a.effect.target===marker && !a.effect.pseudoElement);
    const icon=getComputedStyle(selected.querySelector("svg"));
    const lift=icon.animationName;
    if(motion)await motion.finished;
    const actual=marker.getBoundingClientRect(),target=selected.getBoundingClientRect();
    const button=getComputedStyle(selected),paint=getComputedStyle(marker);
    const test=document.createElement("span");
    test.style.color="var(--on-primary)";parent.append(test);
    const expected=getComputedStyle(test).color;
    test.remove();
    return {
      visible:actual.width>0&&actual.height>0,overlay:paint.pointerEvents,
      aligned:["left","top","width","height"].every(k=>Math.abs(actual[k]-target[k])<1.6),
      text:button.color,expected,transparent:button.backgroundImage==="none"&&button.backgroundColor==="rgba(0, 0, 0, 0)",
      duration:motion?.effect.getTiming().duration||0,lift,overflow:document.documentElement.scrollWidth>innerWidth+1
    };
  });
  const label=theme+" "+railSelector+" "+JSON.stringify(facts);
  assert(facts.visible&&facts.aligned&&facts.transparent&&!facts.overflow,label);
  assert.equal(facts.overlay,"none",label);assert.equal(facts.text,facts.expected,label);
  assert.equal(facts.duration,move?370:0,label);assert.equal(facts.lift,move?"bp-lift":"none",label);
}
try{
  await open("device");
  await page.locator(".theme-trigger").first().click();
  const options=await page.locator('.theme-option').allInnerTexts();
  assert.equal(options.length,14);
  await page.keyboard.press('Escape');
  const viewport=width=>page.setViewportSize({width,height:900});
  for (const name of options) {
    await viewport(1366);
    await page.locator(".theme-trigger").first().click();
    await page.locator(".theme-popover").getByRole("button",{name,exact:true}).click();
    await settle();
    assert.equal(await page.locator("html").getAttribute("data-theme"),name==="System"?"pearl":name.toLowerCase());
    assert.equal(await page.evaluate(()=>localStorage.getItem("hearth.appearance")),name.toLowerCase());
    await page.waitForFunction(()=>!document.documentElement.hasAttribute("data-palette-change"));
    const card=page.locator(".summary-grid section").first();
    await card.hover();
    const raised=await card.evaluate(async el=>{
      const lift=el.getAnimations().find(a=>a.transitionProperty==="translate");
      if (lift) await lift.finished;
      return getComputedStyle(el).translate;
    });
    assert.equal(raised,"0px -3px",name+' hover');
    await page.locator('.navgroups').getByRole('button',{name:'Tracker',exact:true}).click();
    await check('.navgroups',name);
    assert.equal(await rail('.navgroups .bp-glide').evaluate(m=>getComputedStyle(m,'::after').animationName),'bp-sheen');
    await viewport(390);await settle();
    await byName("Go to budget plan").click();
    await check('.bp-dock',name);
    await page.emulateMedia({reducedMotion:"reduce"});
    await byName("Go to overview").click();await settle();
    await check('.bp-dock',name,false);
    await page.emulateMedia({reducedMotion:"no-preference"});
    await open("choose");
    await page.locator(".bp-stabs").getByRole('button',{name:'Tracker'}).click();
    await check('.bp-stabs',name);
    await viewport(1366);await open('device');
    console.log(name+" passed");
  }
  await page.locator(".navgroups").getByRole("button",{name:"Settings"}).click();
  await page.locator(".bp-swatch[title=System]").click();
  await page.emulateMedia({colorScheme:"dark"});
  await page.waitForFunction(()=>document.documentElement.dataset.theme==="obsidian");
  await page.locator(".bp-look").getByLabel("Accent").selectOption("jade");
  await page.locator(".bp-look").getByLabel("Spacing").selectOption("compact");
  const nav=name=>page.locator(".navgroups").getByRole("button",{name,exact:true});
  await nav("Overview").click();
  await nav("Budget plan").click();
  await nav("Tracker").click();
  await check('.navgroups','rapid change, custom accent, compact, system dark');
  await viewport(320);await byName('Go to overview').click();
  await page.emulateMedia({reducedMotion:"reduce"});await settle();
  await check('.bp-dock','interrupt',false);
  await page.emulateMedia({forcedColors:"active"});
  assert.equal(await rail(".bp-dock [aria-current]").evaluate(b=>getComputedStyle(b).outlineStyle),'solid');
  assert.deepEqual(errors,[]);
  console.log("All themes, OS change, accent, compact mode, interruption and forced colors passed.");
} finally { await browser.close(); }
