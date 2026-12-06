import {test, expect} from '@playwright/test';
import {readFileSync} from 'node:fs';

test('pasting receipts saves automatically, including batch upload and duplicate protection', async ({page}) => {
  await page.goto('/receipts/new');
  await expect(page.getByRole('heading', {name:'Add your receipt.'})).toBeVisible();
  const encoded = readFileSync('public/fixtures/pepsi-1.png').toString('base64');
  await page.evaluate(base64 => {
    const bytes=Uint8Array.from(atob(base64), c=>c.charCodeAt(0));
    const data=new DataTransfer();data.items.add(new File([bytes],'pasted.png',{type:'image/png'}));
    window.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true}));
  },encoded);
  await expect(page.getByRole('heading',{name:'Receipt saved.'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Confirm receipt',exact:true})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Correct this receipt',exact:true})).toHaveCount(0);
  const firstUrl=page.url();
  await page.goto('/receipts/new');
  await page.getByLabel('Upload receipt images').setInputFiles(['public/fixtures/pepsi-1.png','public/fixtures/pepsi-2.png']);
  await expect(page.getByRole('heading',{name:'Receipt saved.'})).toBeVisible();
  await expect(page.getByText(/This receipt is already saved/)).toBeVisible();
  await expect(page.getByText(/1 more receipt saved/)).toBeVisible();
  expect(page.url()).toBe(firstUrl);
  const receipts=await (await page.request.get('/api/v1/receipts')).json();
  expect(receipts).toHaveLength(2);
  expect(receipts.every((r:{status:string;confirmationMode:string})=>r.status==='CONFIRMED'&&r.confirmationMode==='AUTOMATIC')).toBe(true);
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:'../docs/screenshots/automatic-receipt-mobile.png',fullPage:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1)).toBe(true);
});

test('unreadable image reports retry without creating a review receipt',async({page})=>{
  await page.goto('/receipts/new');
  await expect(page.getByRole('heading',{name:'Add your receipt.'})).toBeVisible();
  await page.getByLabel('Upload receipt images').setInputFiles({name:'blank.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64')});
  await expect(page.getByRole('alert')).toContainText('No receipt items could be read');
  await expect(page.getByRole('button',{name:'Try again'})).toBeVisible();
  const receipts=await (await page.request.get('/api/v1/receipts')).json();
  expect(receipts).toEqual([]);
});
