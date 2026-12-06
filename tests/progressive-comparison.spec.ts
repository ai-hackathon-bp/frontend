import { test, expect } from '@playwright/test';
const base = {id: 91001, latitude:47.49999785810986, longitude:19.058308471078377, radiusKm:1, shoppingList:{id:91001,title:'Test',version:1,status:'RESOLVED',items:[]},bestTotal:null,savings:null,baselineStore:null};
const shop = (id:number,total:number) => ({store:{id,name:`Shop ${id}`,chain:'ALDI',address:'Budapest',latitude:base.latitude+id*.001,longitude:base.longitude,distanceKm:.2,synthetic:false},total,knownSubtotal:total,confirmedSubtotal:total,pricedItems:1,itemCount:1,estimatedPriceItems:0,lines:[],coverage:'FULL_MATCH',depositTotal:0,matchedItems:1,unmatchedItems:0,uncertainItems:0,preferenceMatches:0,coveragePercent:100,stockCertainty:'',priceFreshness:'',savings:null});
for (const failed of [false,true]) test(`immediate map, progressive sorted shops and ${failed?'failure recovery':'completion'}`, async ({page}) => {
  let phase=0, saved=false, starts=0;
  const errors:string[]=[]; page.on('pageerror', e=>errors.push(e.message));
  await page.route('https://tiles.openfreemap.org/**',r=>r.abort());
  await page.route('**/api/v1/**',async r=>{
    const path=new URL(r.request().url()).pathname;
    if(path.endsWith('/auth/me')) return r.fulfill({json:{id:1,displayName:'Test',role:'USER',demo:false}});
    if(path.endsWith('/auth/config')) return r.fulfill({json:{aiProvider:'mock',catalogMode:'demo'}});
    if(path.endsWith('/auth/csrf')) return r.fulfill({json:{token:'test'}});
    if(path.endsWith('/preferences')) {if(r.request().method()==='PUT'){while(!saved) await new Promise(resolve=>setTimeout(resolve,25));}return r.fulfill({json:{}});}
    if(path.endsWith('/stores/nearby')) return r.fulfill({json:[]});
    if(path.endsWith('/comparison-jobs')) {starts++;return r.fulfill({json:{id:'job',status:'RUNNING',result:null}});}
    if(path.endsWith('/comparison-jobs/job')) return r.fulfill({json:{id:'job',status:phase===3?(failed?'FAILED':'COMPLETE'):'RUNNING',error:failed&&phase===3?'Search interrupted':null,result:{...base,baskets:phase>=2?[shop(2,500),shop(1,1000)]:phase>=1?[shop(1,1000)]:[]}}});
    if(path.endsWith('/comparison')) return r.fulfill({json:{...base,baskets:[shop(2,500),shop(1,1000)]}});
    return r.fulfill({json:[]});
  });
  await page.goto('/shopping/91001/preferences');
  await page.getByRole('button',{name:'Find the best prices'}).click();
  await expect(page).toHaveURL(/\/results$/);
  await expect(page.locator('.leaflet-container')).toBeVisible();
  await expect(page.getByRole('status')).toContainText('Comparing');
  expect(starts).toBe(0); saved=true; phase=1;
  await expect(page.getByTestId('store-1')).toBeVisible();
  phase=2;
  await expect(page.locator('.store-card').first()).toHaveAttribute('data-testid','store-2');
  await expect(page.getByTestId('store-1')).toHaveClass(/selected/);
  phase=3;
  if(failed){await expect(page.getByText('Search interrupted',{exact:true}).first()).toBeVisible();await expect(page.getByRole('button',{name:/try again|retry/i})).toBeVisible();}
  else await expect(page.locator('.skeleton-store-list')).toHaveCount(0);
  expect(starts).toBe(1);expect(errors).toEqual([]);
});
