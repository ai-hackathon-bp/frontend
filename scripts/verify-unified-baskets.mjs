// Real cloud inference and retailer evidence, using a disposable owner. No seeded prices.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const baseURL = process.env.BASE_URL || 'http://localhost:5173';
const output = new URL('../../database/.tools/unified-baskets/', import.meta.url);
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({ baseURL, viewport: { width: 1440, height: 1000 } });
let guest = false;
async function call(path, method = 'GET', data) {
  const headers = {};
  if (method !== 'GET') headers['X-CSRF-TOKEN'] = (await (await context.request.get('/api/v1/auth/csrf')).json()).token;
  const response = await context.request.fetch('/api/v1' + path, { method, headers, data, timeout: 240000 });
  const result = response.status() === 204 ? null : await response.json();
  assert.ok(response.ok(), `${path}: HTTP ${response.status()} ${JSON.stringify(result)}`);
  return result;
}
try {
  await call('/auth/guest', 'POST'); guest = true;
  assert.equal((await call('/auth/config')).aiProvider, 'openrouter');
  const products = await call('/products/search?q=Mizo');
  const usual = products.find(p => p.categoryId === 'milk' && p.currentOffer && /2[.,]8/.test(p.name) && !/laktoz|laktóz|kakao|kakaó/i.test(p.name));
  assert.ok(usual, 'A real priced Mizo milk is required');
  await call('/digital-twin/preferences', 'POST', { productId: usual.id, action: 'PREFER' });
  const frankfurters = await call('/products/search?q=F%C3%BCstli');
  const usualFrankfurter = frankfurters.find(p => p.categoryId === 'frankfurter' && p.currentOffer && /gluten-free|lactose-free/.test(p.dietaryTags));
  assert.ok(usualFrankfurter, 'A real frankfurter reference with dietary labels is required');
  await call('/digital-twin/preferences', 'POST', { productId: usualFrankfurter.id, action: 'PREFER' });
  const start = Date.now();
  const list = await call('/shopping-lists', 'POST', { text: 'tej\nvirsli' });
  assert.equal(list.extraction.mocked, false);
  await call(`/shopping-lists/${list.id}`, 'PATCH', { ...list, items: list.items.map(i => ({ ...i, confirmed: true })) });
  const resolved = await call(`/shopping-lists/${list.id}/resolve-products`, 'POST');
  for (const item of resolved.items) {
    assert.ok(item.product && !item.product.synthetic, `Unresolved real item: ${item.rawText}`);
    assert.match(item.matchingProvider, /openrouter/);
    await call(`/shopping-lists/${list.id}/items/${item.id}/substitution`, 'PUT', { allowed: true });
  }
  assert.equal(resolved.items.find(i => i.categoryId === 'milk')?.productId, usual.id);
  assert.equal(resolved.items.find(i => i.categoryId === 'frankfurter')?.productId, usualFrankfurter.id);
  // No list change: repeat resolution is idempotent and preserves global preferred products.
  const repeated = await call(`/shopping-lists/${list.id}/resolve-products`, 'POST');
  assert.deepEqual(repeated.items.map(i => i.productId), resolved.items.map(i => i.productId));
  await call(`/shopping-lists/${list.id}/preferences`, 'PUT', { latitude: 47.4979, longitude: 19.0402, radius: 5, locationLabel: 'Budapest test', chains: [], ranking: 'balance' });
  const comparison = await call(`/shopping-lists/${list.id}/compare`, 'POST', { latitude: 47.4979, longitude: 19.0402, radius: 5 });
  await writeFile(new URL('last-comparison.json', output), JSON.stringify(comparison));
  assert.ok(comparison.baskets.length > 1, 'Expected multiple real nearby stores');
  assert.ok(comparison.baskets.some(b => b.verifiedPriceItems > 0), 'Expected physical-shop verified price evidence');
  assert.ok(comparison.baskets.some(b => b.coverage === 'FULL_MATCH'), 'No complete real basket; inspect source coverage and quote warnings');
  assert.ok(comparison.baskets.some(b => b.substituteMatches > 0), 'Expected at least one real store-specific substitute');
  for (const basket of comparison.baskets) {
    if (basket.missingItems > 0) assert.equal(basket.total, null);
    for (const line of basket.lines) {
      if (!line.productId) continue;
      assert.equal(line.product.synthetic, false);
      assert.ok(Number(line.unitPrice) > 0);
      if (line.priceStatus === 'ESTIMATED') {
        assert.ok(line.listingEvidenceId && line.evidenceIds.length > 0);
        assert.ok(Number(line.priceLow) <= Number(line.lineTotal) && Number(line.priceHigh) >= Number(line.lineTotal));
      }
    }
  }
  const cached = await call(`/comparisons/${comparison.id}`);
  assert.deepEqual(cached.shoppingList.items.map(i => i.productId), resolved.items.map(i => i.productId));
  const selected = cached.baskets.find(b => b.lines.some(l => l.productId));
  const session = await call('/shopping-sessions', 'POST', { listId: list.id, storeId: selected.store.id });
  for (const item of session.items) {
    const line = selected.lines.find(l => l.itemId === item.listItemId);
    assert.equal(item.productId, line.productId ?? null);
    assert.equal(item.preferredProductId, line.preferredProduct?.id ?? null);
  }
  const page = await context.newPage();
  await page.route('https://tiles.openfreemap.org/**', route => route.abort());
  await page.route('https://tile.openstreetmap.org/**', route => route.abort());
  await page.goto(`/comparisons/${comparison.id}`);
  await page.getByTestId(`store-${comparison.baskets[0].store.id}`).waitFor();
  await page.screenshot({ path: new URL('comparison-desktop.png', output).pathname, fullPage: false });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: new URL('comparison-mobile.png', output).pathname, fullPage: false });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Mobile overflow');
  const report = {
    at: new Date().toISOString(), seconds: (Date.now() - start) / 1000,
    preferred: resolved.items.map(i => ({ input: i.rawText, productId: i.productId, name: i.product.name, provider: i.matchingProvider })),
    storeCount: comparison.baskets.length,
    completeVerified: comparison.baskets.filter(b => b.coverage === 'FULL_MATCH').length,
    completeEstimated: comparison.baskets.filter(b => b.coverage === 'ESTIMATED_COMPLETE').length,
    storesWithSubstitutes: comparison.baskets.filter(b => b.substituteMatches > 0).length,
    selectedProducts: [...new Set(comparison.baskets.flatMap(b => b.lines.map(l => l.productId).filter(Boolean)))].length,
    examples: comparison.baskets.slice(0, 5).map(b => ({ store: b.store.name, total: b.total, subtotal: b.subtotal, coverage: b.coverage, exact: b.exactMatches, substitutes: b.substituteMatches, estimated: b.estimatedPriceItems })),
    warnings: comparison.quoteWarnings,
    sessionPreferredAndSelectedPreserved: true, mobileOverflow: false,
  };
  await writeFile(new URL('report.json', output), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  if (guest) await call('/users/me', 'DELETE').catch(e => console.error('Disposable user cleanup failed:', e.message));
  await context.close(); await browser.close();
}
