import { test, expect } from '@playwright/test';

test('receipt totals are reviewable and server confirmation errors survive a saved revision', async ({ page }) => {
  await page.goto('/receipts/new');
  await expect(page.getByRole('heading', {name:'Add your receipt.'})).toBeVisible();
  // Legacy/manual API remains editable; uploads now bypass review entirely.
  const token = await (await page.request.get('/api/v1/auth/csrf')).json();
  const draftResponse = await page.request.post('/api/v1/receipts/scan', {headers:{'X-CSRF-TOKEN':token.token}, multipart:{fixture:'pepsi-1'}});
  expect(draftResponse.ok()).toBe(true);
  const draft = await draftResponse.json();
  await page.goto(`/receipts/${draft.id}`);
  const total = page.getByLabel('Receipt total (HUF)');
  await expect(total).toBeVisible();
  const originalTotal = Number(await total.inputValue());
  await total.fill((originalTotal + 10.01).toFixed(2));
  await page.getByRole('checkbox', { name: /I reviewed/ }).check();
  await expect(page.getByRole('alert')).toContainText('Difference: 10,01');
  await expect(page.getByRole('button', { name: 'Confirm receipt', exact: true })).toBeDisabled();
  await page.locator('.confirm-box').screenshot({ path: '../docs/screenshots/receipt-totals-desktop.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.confirm-box').screenshot({ path: '../docs/screenshots/receipt-totals-mobile.png' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  const savedResponse = page.waitForResponse(r => r.request().method() === 'PATCH' && /\/receipts\/\d+$/.test(r.url()));
  await page.getByRole('button', { name: 'Save review' }).click();
  const saved = await (await savedResponse).json();
  expect(saved.status).toBe('REVIEW');
  expect(saved.total).toBe(originalTotal + 10.01);
  // The backend still rejects mismatched totals even when bypassing the client-side check.
  const csrf = await (await page.request.get('/api/v1/auth/csrf')).json();
  const rejected = await page.request.post(`/api/v1/receipts/${saved.id}/confirm`, {
    headers: { 'X-CSRF-TOKEN': csrf.token }, data: { confirmed: true, version: saved.version },
  });
  expect(rejected.status()).toBe(400);
  expect((await rejected.json()).message).toContain('Receipt total must equal reviewed line totals');
  await expect(page.getByRole('button', { name: 'Save review' })).toBeEnabled();
  await total.fill(String(originalTotal));
  await page.getByLabel('Purchased product 1', { exact: true }).selectOption('');
  await page.getByLabel('Match status 1', { exact: true }).selectOption('UNPLANNED_PURCHASE');
  await page.getByRole('checkbox', { name: /I reviewed/ }).check();
  await page.getByRole('button', { name: 'Confirm receipt', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Select a product for every confirmed purchase, or mark Unknown');
  await page.getByLabel('Match status 1', { exact: true }).selectOption('UNKNOWN');
  await page.getByRole('checkbox', { name: /I reviewed/ }).check();
  await page.getByRole('button', { name: 'Confirm receipt', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your shopping preferences have been updated.' })).toBeVisible();
});
