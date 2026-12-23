// A synthetic origin only. Never modify the on-disk build or contact a provider.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";
import {resolve,sep} from "node:path";
const {chromium}=createRequire(import.meta.url)(process.env.BUDGET_PANDA_PLAYWRIGHT||"playwright");
const root=resolve(process.argv[2]||"dist");
const base="https://integrity.example.test";
const pageInfo=await readFile(resolve(root,"index.html"),"utf8");
const entry="/"+pageInfo.match(/src="\.\/(assets\/bp-[\w-]+\.js)"/)[1];
const browser=await chromium.launch({executablePath:process.env.BUDGET_PANDA_CHROMIUM||undefined});
try{
  for(const altered of [false,true]){
    const page=await browser.newPage();
    let violations=0,unintended=0,requested=0;
    page.on("console",message=>{
      if(message.type()==="error" && /integrity/i.test(message.text()) && /digest/i.test(message.text()))violations++;
    });
    await page.route("**/*",async route=>{
      const u=new URL(route.request().url());
      const file=resolve(root,"."+(u.pathname==="/" ? "/index.html" : u.pathname));
      if(u.origin!==base||!file.startsWith(root+sep)||u.pathname.endsWith(".map")||u.pathname==="/source-index.json"){
        unintended++;
        return route.abort();
      }
      if(u.pathname===entry){
        requested++;
        if(altered)return route.fulfill({contentType:"text/javascript",body:(await readFile(file,"utf8"))+"\n/* changed bytes */"});
      }
      return route.fulfill({path:file});
    });
    await page.goto(base+"/?workspace=choose");
    if(!altered)await page.getByRole("group",{name:"Preview section"}).waitFor({timeout:8000});
    assert.equal(requested,1);
    assert.equal(violations,altered?1:0);
    assert.equal(await page.locator("#root > *").count()===0,altered);
    assert.equal(unintended,0);
    await page.close();
  }
  console.log("Chromium loaded the original and blocked a changed startup module. Zero external or source-map requests.");
}finally{await browser.close();}
