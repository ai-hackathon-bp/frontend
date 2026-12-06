import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

// Real catalog/cloud smoke. Only a disposable guest is created; no fixture prices are imported.
const output = 'test-results/recommendations';
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({ baseURL: process.env.BASE_URL || 'http://localhost:5173', viewport: { width: 1440, height: 1000 } });
async function call(path, method = 'GET', data) {
  const headers = {};
  if (method !== 'GET') headers['X-CSRF-TOKEN'] = (await (await context.request.get('/api/v1/auth/csrf')).json()).token;
  const response = await context.request.fetch('/api/v1' + path, { method, headers, data, timeout: 200000 });
  assert.ok(response.ok(), `${method} ${path}: HTTP ${response.status()}`);
  return response.status() === 204 ? undefined : response.json();
}
const normalize = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
function relevant(item, product) {
  assert.ok(product?.id, `No suggestion for ${item.rawText}`);
  const q = normalize(item.rawText), name = normalize(product.name);
  if (/kemeny\s?sajt/.test(q)) {
    assert.ok(/kemeny|parmezan|parmigiano|pecorino|grana padano/.test(name), name);
    assert.ok(!/felkemeny|fel-kemeny|semi.hard/.test(name), name);
  }
  if (/szaloncukor/.test(q)) {
    assert.match(name, /szaloncukor/);
    assert.ok(!/akaszto|csomagolo|disz|hook|hanger/.test(name), name);
  }
  if (/felvagott/.test(q)) {
    assert.match(name, /sonka|parizsi|mortadella|szalami|salami|felvagott/);
    assert.ok(!/pizza|szendvics|salata|croissant/.test(name), name);
  }
}
let created = false;
try {
  await call('/auth/guest', 'POST'); created = true;
  const text = 'tej, virsli, keménysajt, szaloncukor, tejföl, felvágott';
  const list = await call('/shopping-lists', 'POST', { text });
  assert.equal(list.items.length, 6);
  await call(`/shopping-lists/${list.id}`, 'PATCH', { ...list, items: list.items.map(i => ({ ...i, confirmed: true })) });
  const resolved = await call(`/shopping-lists/${list.id}/resolve-products`, 'POST');
  for (const item of resolved.items) {
    relevant(item, item.product);
    for (const product of item.alternatives) relevant(item, product);
  }
  console.log('Suggestions:', JSON.stringify(resolved.items.map(i => ({ item: i.rawText, product: i.product.name, provider: i.matchingProvider, type: i.matchType }))));
  await call(`/shopping-lists/${list.id}/preferences`, 'PUT', { latitude: 47.4979, longitude: 19.0402, radius: 5, locationLabel: 'Budapest city centre', chains: [], ranking: 'balance' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('https://tiles.openfreemap.org/**', route => route.abort());
  await page.route('https://tile.openstreetmap.org/**', route => route.abort());
  await page.goto(`/shopping/${list.id}/products`);
  await page.getByRole('heading', { name: 'Suggested for your list' }).waitFor();
  assert.equal(await page.locator('.matched-product').count(), 6);
  assert.equal(await page.locator('details[open]').count(), 0, 'Alternatives/preferences should be optional');
  await page.screenshot({ path: `${output}/suggestions-desktop.png`, fullPage: true });
  await page.getByRole('link', { name: 'Find nearby prices' }).click();
  await page.getByRole('button', { name: 'Find the best prices' }).click();
  await page.getByRole('heading', { name: 'Good deals, nearby.' }).waitFor({ timeout: 200000 });
  const comparison = await call(`/shopping-lists/${list.id}/comparison`);
  assert.ok(comparison.baskets.length > 0);
  const complete = comparison.baskets.filter(b => b.total != null);
  assert.ok(complete.length > 0, 'Original list should now have complete planning baskets');
  assert.ok(complete.every(b => b.pricedItems === 6 && b.total > 0));
  let planning = 0, current = 0;
  for (const basket of comparison.baskets) for (const line of basket.lines) {
    if (line.product) relevant({ rawText: line.rawText }, line.product);
    if (line.priceStatus === 'CURRENT') current++;
    if (!line.planningEstimate) continue;
    planning++;
    assert.equal(line.priceStatus, 'ESTIMATED');
    assert.equal(line.estimateMethod, 'PLANNING_MARKET_MEDIAN');
    assert.deepEqual(line.evidenceIds, []);
    assert.ok(line.referenceOfferKeys.length > 0);
    if (line.assortmentUnconfirmed) assert.equal(line.listingEvidenceId, null);
    assert.ok(line.lineTotal > 0 && line.priceLow <= line.lineTotal && line.priceHigh >= line.lineTotal);
  }
  assert.ok(planning > 0, 'Planning fallback should fill missing physical prices');
  const labels = await page.locator('.price-marker, .cluster-price').allTextContents();
  const clustered = await page.locator('.deal-cluster').evaluateAll(elements => elements.reduce((sum, el) => sum + Number(el.getAttribute('data-count')), 0));
  assert.equal(await page.locator('.deal-marker').count() + clustered, comparison.baskets.length);
  assert.ok(labels.length > 0 && labels.length < comparison.baskets.length, 'Overview shows the best prices and dots');
  assert.equal(await page.locator('.leaflet-popup').count(), 0);
  assert.ok(labels.some(label => label.includes('~')));
  assert.ok(labels.every(label => !/^((Partial · )?~?0\s*Ft)$/.test(label)));
  await page.screenshot({ path: `${output}/map-desktop.png`, fullPage: true });
  await page.getByTestId(`store-${complete[0].store.id}`).getByRole('button', { name: /^View basket at / }).click();
  await page.getByText('Estimated basket total', { exact: true }).last().waitFor();
  assert.ok(await page.getByText('Suggested for your list · availability at this shop is unconfirmed.', { exact: true }).count() > 0);
  await page.screenshot({ path: `${output}/basket-desktop.png`, fullPage: true });
  await page.setViewportSize({ width: 390, height: 900 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({ path: `${output}/basket-mobile.png`, fullPage: true });
  await page.goto(`/shopping/${list.id}/results`);
  await page.getByRole('heading', { name: 'Good deals, nearby.' }).waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({ path: `${output}/map-mobile.png`, fullPage: true });
  assert.deepEqual(errors, []);
  const report = {
    text, stores: comparison.baskets.length, complete: complete.length, currentLines: current, planningLines: planning,
    suggestions: resolved.items.map(i => ({ item: i.rawText, product: i.product.name, provider: i.matchingProvider, type: i.matchType })),
    baskets: complete.slice(0, 5).map(b => ({ store: b.store.name, total: b.total, coverage: b.coverage, verified: b.verifiedPriceItems, planning: b.planningEstimateItems, availabilityUnconfirmed: b.assortmentUnconfirmedItems, depositUnconfirmed: b.depositUnconfirmed })),
    itemCoverage: resolved.items.map(i => ({ item: i.rawText, pricedStores: comparison.baskets.filter(b => b.lines.some(l => l.itemId === i.id && l.lineTotal != null)).length })),
    warnings: comparison.quoteWarnings, mobileOverflow: false, browserErrors: errors,
  };
  await fs.writeFile(`${output}/report.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  try { if (created) { await call('/users/me', 'DELETE'); console.log('Disposable guest deleted.'); } }
  finally { await browser.close(); }
}
