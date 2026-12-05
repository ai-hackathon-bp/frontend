const expectedProvider=process.env.AI_PROVIDER||"ollama";
const matchPrefix=expectedProvider==="openrouter"?"CLOUD_AI":"LOCAL_AI";
// Real local inference against the complete live catalog, with isolated disposable users.
// Requires the live + AI Compose overlays. Does not fabricate products or prices.
import { request } from '@playwright/test';
import assert from 'node:assert/strict';
const baseURL=process.env.BASE_URL||'http://localhost:5173';
const contexts=[];const report=[];
async function call(c,path,method='GET',data){
  const headers={};if(method!=='GET')headers['X-CSRF-TOKEN']=(await(await c.get('/api/v1/auth/csrf')).json()).token;
  const r=await c.fetch('/api/v1'+path,{method,headers,data,timeout:200000});
  const result=r.status()===204?null:await r.json();assert.ok(r.ok(),`${path} HTTP ${r.status()}: ${JSON.stringify(result)}`);return result;
}
async function find(c,q,predicate){
  for(let page=0;;page++){const rows=await call(c,`/products/search?q=${encodeURIComponent(q)}&page=${page}`);const found=rows.find(predicate);if(found)return found;if(rows.length<50)throw Error(`No real product for ${q}`);}
}
try {
  for(const persona of ['Mizo and Pepsi Zero','Coca-Cola','No preferences']){
    const c=await request.newContext({baseURL});contexts.push(c);await call(c,'/auth/guest','POST');
    const cfg=await call(c,'/auth/config');assert.equal(cfg.aiProvider,expectedProvider);
    const preferred=[];
    if(persona==='Mizo and Pepsi Zero'){
      preferred.push(await find(c,'Mizo',p=>p.categoryId==='milk'&&Number(p.packageAmount)===1&&p.packageUnit==='L'&&!/laktoz|laktóz/i.test(p.name)));
      preferred.push(await find(c,'Pepsi',p=>p.categoryId==='cola'&&/pepsi/i.test(p.name)&&/zero/i.test(p.name)&&!p.name.toLowerCase().includes('cherry')));
      preferred.push(await find(c,'szeletelt',p=>p.categoryId==='bread'&&((Number(p.packageAmount)===.5&&p.packageUnit==='KG')||(Number(p.packageAmount)===500&&p.packageUnit==='G'))));
    }else if(persona==='Coca-Cola')preferred.push(await find(c,'Coca-Cola',p=>p.categoryId==='cola'&&/coca.cola/i.test(p.name)&&!/zero|light|vanilla|cherry/i.test(p.name)&&Number(p.packageAmount)>=1));
    for(const p of preferred)await call(c,'/digital-twin/preferences','POST',{productId:p.id,action:'PREFER'});
    const started=Date.now();const list=await call(c,'/shopping-lists','POST',{text:'tej, 2L kóla, fél kg kenyér'});
    assert.equal(list.extraction.mocked,false);assert.match(list.extraction.provider,new RegExp(expectedProvider));assert.equal(list.items.length,3);
    const cola=list.items.find(i=>i.categoryId==='cola'),bread=list.items.find(i=>i.categoryId==='bread');
    assert.equal(Number(cola?.quantity),2);assert.equal(cola?.unit,'L');assert.equal(Number(bread?.quantity),.5);assert.equal(bread?.unit,'KG');
    await call(c,`/shopping-lists/${list.id}`,'PATCH',{...list,items:list.items.map(i=>({...i,confirmed:true}))});
    const result=await call(c,`/shopping-lists/${list.id}/resolve-products`,'POST');
    assert.ok(result.items.every(i=>i.product&&!i.product.synthetic&&i.matchingProvider?.startsWith(expectedProvider)&&i.matchType.startsWith(matchPrefix)));
    const chosenCola=result.items.find(i=>i.categoryId==='cola');
    console.log(JSON.stringify({persona,selectedDefaults:preferred.map(p=>p.name),rawMatches:result.items.map(i=>({name:i.product?.name,context:i.matchingContext}))}));
    if(persona==='Mizo and Pepsi Zero'){assert.match(chosenCola.product.name,/Pepsi/i);assert.match(chosenCola.product.name,/Zero/i);assert.match(result.items.find(i=>i.categoryId==='milk').product.name,/Mizo/i);assert.match(result.items.find(i=>i.categoryId==='bread').product.name,/szeletelt/i);}
    if(persona==='Coca-Cola'){assert.match(chosenCola.product.name,/Coca.Cola/i);assert.doesNotMatch(chosenCola.product.name,/zero|light/i);}
    if(persona==='No preferences')assert.ok(result.items.every(i=>i.matchType===matchPrefix+'_GUESS'));
    const output={persona,seconds:(Date.now()-started)/1000,preferences:preferred.map(p=>p.name),matches:result.items.map(i=>({input:i.rawText,quantity:i.quantity,unit:i.unit,name:i.product.name,packageAmount:i.product.packageAmount,packageUnit:i.product.packageUnit,matchType:i.matchType,provider:i.matchingProvider}))};report.push(output);console.log(JSON.stringify(output,null,2));
  }
  console.log('PASS: real configured AI, Hungarian quantities, three isolated user contexts and honest guesses.');
} finally {for(const c of contexts){await call(c,'/users/me','DELETE').catch(e=>console.error('Test user cleanup failed:',e.message));await c.dispose();}}
