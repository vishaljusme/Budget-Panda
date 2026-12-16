import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
export async function browserJourney(c,base,owner){
 const {chromium}=createRequire(import.meta.url)(process.env.BUDGET_PANDA_PLAYWRIGHT||'playwright');
 const browser=await chromium.launch({headless:true,executablePath:process.env.BUDGET_PANDA_CHROMIUM||undefined});
 const page=await browser.newPage({viewport:{width:1300,height:880}});
 try{
  page.setDefaultTimeout(10000);
  const errors=[],untrusted=[];
  page.on('pageerror',()=>errors.push('uncaught'));
  await page.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.origin!==c.site){untrusted.push(u.origin);return route.abort()}
   const response=await route.fetch({url:base+u.pathname+u.search,maxRedirects:0});
   await route.fulfill({response})
  });
  const button=name=>page.getByRole('button',{name,exact:true}).first();
  await page.goto(c.site+'/?workspace=cloud');
  await page.getByLabel('Email address',{exact:true}).fill(owner.email);
  const password=page.getByLabel('Password',{exact:true});
  await password.fill(owner.password);
  await button('Show password').click();
  assert.equal(await password.getAttribute('type'),'text');
  await button('Hide password').click();
  assert.equal(await password.getAttribute('type'),'password');
  await button('Sign in').click();
  await page.getByRole('heading',{name:'Financial overview',exact:true}).waitFor();
  await button('Settings').click();
  const section=page.locator('.bp-platform');
  await section.getByText('Your preferences',{exact:true}).waitFor();
  await page.getByRole('heading',{name:'Workspace connection'}).waitFor();
  assert.equal(await page.getByLabel('Publishable key').count(),0);
  await button('Test connection').click();
  await page.getByText('Auth and database schema verified.').waitFor();
  await button('Manage devices').click();
  await section.getByText('This device').first().waitFor();
  await button('Sign out other devices').click();
  await section.locator('.bp-confirm').getByText('Cancel').click();
  assert.equal(await section.locator('.bp-confirm').count(),0);
  console.log('Password visibility, administrator-pinned connection, active device list and safe cancellation passed.');
  await section.getByLabel('Reporting currency').selectOption('USD');
  await section.getByLabel('INR per USD').fill('84');
  await section.getByLabel('Language').selectOption('ta');
  await button('விருப்பங்களைச் சேமி').click();
  await page.getByText("Preferences saved.").waitFor();
  await page.reload();await page.locator('.bp-report').waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'),'ta');
  for(const width of [1320,820,375]){
   await page.setViewportSize({width,height:844});
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2))
  }
  await page.setViewportSize({width:1320,height:900});
  await button('Sign out').click();
  await page.getByRole('heading',{name:'Welcome back'}).waitFor();
  assert.equal(errors.length+untrusted.length,0);
  console.log('Chromium full stack sign-in, region save, Tamil navigation, USD report, reload, three widths and logout passed.');
 }catch(e){console.error('Browser failure at',e.stack?.split('\n').find(x=>x.includes('browser.mjs:'))?.slice(-115),'View:',(await page.locator('h1').allTextContents()).join(',').slice(0,85));throw Error('Browser journey failed')}
 finally{await browser.close()}
}
