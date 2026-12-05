// Run against the live-data stack after at least one successful GVH refresh.
// This checks real price provenance and clipboard transport, not model accuracy.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const envFile=process.env.BASKETTWIN_ENV_FILE||'../database/.env';
const values=Object.fromEntries((await fs.readFile(envFile,'utf8')).split(/\r?\n/).filter(l=>l.includes('=')&&!l.trim().startsWith('#')).map(l=>{const i=l.indexOf('=');return[l.slice(0,i).trim(),l.slice(i+1).trim()];}));
for (const [key,value] of Object.entries(values)) { if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) values[key]=value.slice(1,-1); }
const baseURL=process.env.BASE_URL||'http://localhost:5173';
const browser=await chromium.launch();
const admin=await browser.newContext({baseURL,viewport:{width:1440,height:1000}});
const guest=await browser.newContext({baseURL,viewport:{width:390,height:844}});
async function call(context,path,method='GET',data){
  const headers={};
  if(method!=='GET')headers['X-CSRF-TOKEN']=(await(await context.request.get('/api/v1/auth/csrf')).json()).token;
  const response=await context.request.fetch('/api/v1'+path,{method,headers,data,timeout:200000});
  const result=await response.json();assert.ok(response.ok(),`${path}: ${JSON.stringify(result)}`);return result;
}
let guestCreated=false;
try {
  await call(admin,'/auth/login','POST',{email:process.env.ADMIN_EMAIL||values.ADMIN_EMAIL,password:process.env.ADMIN_PASSWORD||values.ADMIN_PASSWORD});
  const state=await call(admin,'/admin/dev/state');assert.equal(state.catalogMode,'live');assert.ok(state.counts.currentOffers>0);
  const samples=await call(admin,'/admin/dev/samples?source=gvh');assert.ok(samples.length>0);assert.ok(samples.every(x=>x.sourceUrl.startsWith('https://arfigyelo.gvh.hu/')));
  const page=await admin.newPage();await page.goto('/dev');await page.getByRole('heading',{name:'Live data workbench'}).waitFor();await page.getByRole('heading',{name:'Source evidence'}).waitFor();await page.getByRole('heading',{name:'Catalog coverage'}).waitFor();assert.ok(state.catalogCrawls.some(c=>c.completedPages>12&&c.cataloguedProducts>400));
  if (!state.busy && state.sources.some(source=>source.id==='spar' && source.enabled)) {
    await page.getByLabel('Source to test').selectOption('spar');
    const request=page.waitForResponse(response=>response.url().includes('/admin/dev/refresh?source=spar&sample=true'));
    await page.getByRole('button',{name:'Test source',exact:true}).click();
    const response=await request;assert.equal(response.status(),202);const started=await response.json();
    let completed;
    for (let attempt=0;attempt<30;attempt++) {
      const current=await call(admin,'/admin/dev/state');completed=current.jobs.find(job=>job.id===started.id);
      if(completed && !['QUEUED','RUNNING'].includes(completed.status))break;
      await new Promise(resolve=>setTimeout(resolve,1000));
    }
    assert.equal(completed?.status,'SUCCESS','Workbench source test must complete');
    const leaflets=await call(admin,'/admin/dev/documents');assert.ok(leaflets.some(doc=>doc.sourceId==='spar'));
    assert.ok(leaflets.filter(doc=>doc.sourceId==='spar').every(doc=>new URL(doc.url).pathname.startsWith('/ajanlatok/')));
    await page.getByRole('button',{name:'Reload leaflets'}).click();
    await page.getByLabel('Source to test').selectOption('gvh');
    await page.getByRole('cell',{name:/PHYSICAL_STORE/}).first().waitFor();
  }
  await fs.mkdir('test-results/live-data',{recursive:true});await page.screenshot({path:'test-results/live-data/developer-desktop.png',fullPage:true});
  await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth),false);await page.screenshot({path:'test-results/live-data/developer-mobile.png',fullPage:true});
  const shopper=await guest.newPage();await shopper.route('https://tile.openstreetmap.org/**',r=>r.abort());await shopper.goto('/');await shopper.getByRole('button',{name:'Paste an image'}).waitFor();guestCreated=true;
  assert.equal((await guest.request.get('/api/v1/admin/dev/state')).status(),403);
  async function paste(file){const bytes=Array.from(await fs.readFile(file));await shopper.evaluate(bytes=>{const transfer=new DataTransfer();transfer.items.add(new File([new Uint8Array(bytes)],'clipboard.png',{type:'image/png'}));window.dispatchEvent(new ClipboardEvent('paste',{clipboardData:transfer,bubbles:true,cancelable:true}));},bytes);}
  await paste('public/fixtures/shopping-list.png');await shopper.waitForURL(/\/shopping\/\d+\/review/,{timeout:200000});
  await shopper.goto('/receipts/new');await shopper.getByRole('button',{name:'Paste an image'}).waitFor();await paste('public/fixtures/pepsi-1.png');await shopper.getByRole('heading',{name:'1 receipt image ready'}).waitFor();
  await shopper.getByRole('button',{name:'Review uploaded receipts'}).click();await shopper.waitForURL(/\/receipts\/\d+$/,{timeout:200000});
  const products=await call(guest,'/products/search?q=tej');assert.ok(products.length>0);assert.ok(products.every(x=>!x.synthetic));
  const listing=await call(guest,'/shopping-lists','POST',{text:'1 L milk'});
  const product=products.find(x=>x.categoryId==='milk'&&x.packageUnit==='L'&&Number(x.packageAmount)===1);assert.ok(product);
  await call(guest,`/shopping-lists/${listing.id}`,'PATCH',{...listing,items:listing.items.map(item=>({...item,productId:product.id,explicitChoice:true,confirmed:true,quantity:1,unit:'L',brandHint:null,dietaryConstraints:''}))});
  await call(guest,`/shopping-lists/${listing.id}/resolve-products`,'POST');
  const comparison=await call(guest,`/shopping-lists/${listing.id}/compare`,'POST',{latitude:state.bounds.latitude,longitude:state.bounds.longitude,radius:state.bounds.radiusKm});
  assert.ok(comparison.baskets.length>0);assert.ok(comparison.baskets.every(b=>!b.store.synthetic));
  const complete=comparison.baskets.filter(b=>b.coverage==='FULL_MATCH');assert.ok(complete.length>0,'Expected at least one real complete one-item basket');
  assert.ok(complete.every(b=>b.lines.every(l=>l.source==='gvh'&&!l.synthetic&&l.sourceUrl.startsWith('https://arfigyelo.gvh.hu/'))));
  await shopper.goto(`/comparisons/${comparison.id}`);await shopper.getByRole("heading",{name:"Your basket. Better nearby."}).waitFor();await shopper.screenshot({path:'test-results/live-data/real-comparison.png',fullPage:true});
  console.log(JSON.stringify({clipboardShoppingList:'passed',clipboardReceipt:'passed',adminIsolation:'passed',realProduct:product.name,completeRealStores:complete.length,lowestObservedTotal:complete[0].total,counts:state.counts},null,2));
} finally {
  if(guestCreated)await call(guest,'/users/me','DELETE').catch(()=>{});
  await browser.close();
}
