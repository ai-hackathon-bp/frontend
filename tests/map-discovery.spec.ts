import { test, expect, type Page } from '@playwright/test';
import type { Basket, Comparison } from '../src/types';

const latitude = 47.4979, longitude = 19.0402;
const baskets: Basket[] = Array.from({ length: 24 }, (_, i) => ({
  store: { id: i + 1, name: `Shop ${i + 1}`, chain: ['ALDI', 'Lidl', 'SPAR', 'Tesco'][i % 4], address: 'Budapest',
    latitude: i === 23 ? latitude : latitude + (Math.floor(i / 6) - 1.5) * .007,
    longitude: i === 23 ? longitude : longitude + (i % 6 - 2.5) * .011,
    distanceKm: 1.2, synthetic: false },
  total: 3690 + i * 100, knownSubtotal: 3690 + i * 100, confirmedSubtotal: 3690 + i * 100, pricedItems: 4,
  itemCount: 4, estimatedPriceItems: 1, lines: Array.from({ length: 4 }, (_, n) => ({
    itemId: n + 1, intent: ['milk', 'bread', 'eggs', 'cola'][n], rawText: ['milk', 'bread', 'eggs', 'cola'][n], quantity: 1, unit: 'PIECE',
    product: { id: n + 1, name: `${['Mizo milk', 'Sliced bread', 'Free range eggs', 'Pepsi cola'][n]} · Shop ${i + 1}`, brand: 'Fixture', categoryId: ['milk', 'bread', 'eggs', 'cola'][n], packageAmount: 1, packageUnit: 'L', multipack: 1, dietaryTags: '' },
    alternatives: [], packages: 1, unitPrice: 500 + i * 10, lineTotal: 500 + i * 10, deposit: 0, priceStatus: n === 0 ? 'ESTIMATED' : 'CURRENT', availability: 'UNKNOWN', explanation: '', matchConfidence: 1,
  })), coverage: 'ESTIMATED_COMPLETE', depositTotal: 0,
  matchedItems: 4, unmatchedItems: 0, uncertainItems: 1, preferenceMatches: 0, coveragePercent: 100,
  stockCertainty: 'Stock not guaranteed', priceFreshness: '', savings: null,
}));
const comparison: Comparison = { id: 90001, latitude, longitude, radiusKm: 3, baskets,
  shoppingList: { id: 90001, title: 'Map interaction fixture', version: 1, status: 'READY', items: [] },
  savings: null, baselineStore: null, bestTotal: 3690,
};

async function revealShop(page: Page, id: number) {
  const marker = page.locator(`.deal-marker[data-store-id="${id}"]`);
  for (let i = 0; i < 10; i++) {
    if (await marker.count()) return marker;
    await page.locator(`.deal-cluster[data-store-ids~="${id}"]`).click({timeout: 10000});
    await page.waitForTimeout(300);
  }
  throw new Error(`Shop ${id} did not separate from its cluster`);
}

test('clusters split on zoom and only the selected shop reveals its basket items', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('https://tiles.openfreemap.org/**', route => route.abort());
  await page.route('https://tile.openstreetmap.org/**', route => route.abort());
  await page.route('**/api/v1/shopping-lists/90001/comparison', route => route.fulfill({ json: comparison }));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/shopping/90001/results');
  await expect(page.getByRole('heading', { name: 'Good deals, nearby.' })).toBeVisible();
  await expect.poll(() => page.locator('.deal-cluster').count()).toBeGreaterThan(0);
  const represented = await page.locator('.deal-marker, .deal-cluster').evaluateAll(els => els.reduce((n, el) => n + Number(el.getAttribute('data-count') || 1), 0));
  expect(represented).toBe(24);
  const initialCount = await page.locator('.deal-marker, .deal-cluster').count();
  expect(initialCount).toBeLessThan(24);
  await expect(page.locator('.search-radius')).toBeVisible();
  const mask = page.locator('.search-radius-mask');
  await expect(mask).toHaveAttribute('fill-rule', 'evenodd');
  await expect(mask).toHaveAttribute('fill-opacity', '0.24');
  await expect.poll(() => mask.evaluate(el => {
    const path = el as SVGGeometryElement;
    const center = document.querySelector('.search-center')!.getBoundingClientRect();
    const map = document.querySelector('.leaflet-container')!.getBoundingClientRect();
    const point = (x: number, y: number) => new DOMPoint(x, y).matrixTransform(path.getScreenCTM()!.inverse());
    return !path.isPointInFill(point(center.x + center.width / 2, center.y + center.height / 2))
      && path.isPointInFill(point(map.right - 20, map.top + 20)) && getComputedStyle(path).pointerEvents === 'none';
  })).toBe(true);
  await page.locator('.deal-cluster').first().focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => page.locator('.deal-marker, .deal-cluster').count()).toBeGreaterThan(initialCount);
  await page.getByRole('button', { name: 'Show search area' }).click();
  const last = await revealShop(page, 24);
  await last.click();
  const card = page.getByTestId('store-24');
  await expect(card).toHaveClass(/selected/);
  await expect(card.getByRole('button', { name: 'Select Shop 24' })).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.store-items')).toHaveCount(1);
  await expect(card.getByRole('listitem')).toHaveCount(4);
  await expect(card).toContainText('Mizo milk · Shop 24');
  await expect(card.locator('.store-item-price').first()).toHaveText(/~730/);
  await expect(page.locator('.leaflet-popup')).toHaveCount(0);
  await expect(page.locator('.store-results')).not.toContainText('includes estimates');
  await page.locator('.store-results').evaluate(el => { el.scrollTop = 0; });
  await last.click();
  await expect.poll(() => card.evaluate(el => {
    const a = el.getBoundingClientRect(), b = el.closest('.store-results')!.getBoundingClientRect();
    return a.top >= b.top && a.top < b.bottom;
  })).toBe(true);
  await page.getByTestId('store-2').getByRole('button', { name: 'Select Shop 2' }).click();
  await expect(card.locator('.store-items')).toHaveCount(0);
  await expect(page.getByTestId('store-2').getByRole('region')).toContainText('Mizo milk · Shop 2');
  await expect(page.locator('.store-items')).toHaveCount(1);
  await page.getByRole('button', { name: 'Show search area' }).click();
  const again = await revealShop(page, 24);
  await again.focus(); await page.keyboard.press('Enter');
  await expect(card.getByRole('region')).toBeVisible();
  for (const width of [360, 390, 430, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect(page.locator('.shopping-map')).toBeVisible();
    await expect(page.locator('.store-results')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByRole('button', { name: 'List', exact: true }).click();
    await expect(page.locator('.shopping-map')).not.toBeVisible();
    await page.getByRole('button', { name: 'Map', exact: true }).click();
    await expect.poll(() => card.evaluate(el => {
      const a = el.getBoundingClientRect(), b = el.closest('.store-results')!.getBoundingClientRect();
      return a.top >= b.top && a.top < b.bottom && (a.height > b.height - 8 || a.bottom <= b.bottom);
    })).toBe(true);
    await expect(page.locator('.store-items')).toHaveCount(1);
  }
  await page.setViewportSize({ width: 390, height: 900 });
  await page.getByRole('button', { name: 'Show search area' }).click();
  await (await revealShop(page, 23)).click();
  await expect(page.getByTestId('store-23').getByRole('region')).toBeVisible();
  await expect(card.locator('.store-items')).toHaveCount(0);
  await page.getByRole('button', { name: 'List', exact: true }).click();
  await page.getByTestId('store-23').getByRole('button', { name: /^View basket at / }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(errors).toEqual([]);
});

const blankTile = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64');

test('simplified vector map loads with attribution and recovers after WebGL context loss', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('https://tiles.openfreemap.org/styles/positron', route => route.fulfill({ json: {
    version: 8, sources: {}, layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#f5f7fa' } }],
  } }));
  await page.route('https://tile.openstreetmap.org/**', route => route.fulfill({ body: blankTile, contentType: 'image/png' }));
  await page.route('**/api/v1/shopping-lists/90001/comparison', route => route.fulfill({ json: comparison }));
  await page.goto('/shopping/90001/results');
  const map = page.locator('.leaflet-container');
  await expect(map).toHaveAttribute('data-basemap', 'positron', { timeout: 20000 });
  await expect(page.locator('.maplibregl-canvas')).toHaveCount(1);
  await expect(page.locator('.leaflet-control-attribution')).toContainText('OpenFreeMap');
  await expect(page.locator('.leaflet-control-attribution')).toContainText('OpenMapTiles');
  await expect(page.locator('.price-dot').first()).toHaveCSS('background-color', 'rgb(59, 130, 246)');
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.getByRole('button', { name: 'Show search area' }).click();
    await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
    await expect(map).toHaveAttribute('data-basemap', 'positron');
    await page.getByRole('button', { name: 'List', exact: true }).click();
    await page.getByRole('button', { name: 'Map', exact: true }).click();
    await expect.poll(() => page.locator('.maplibregl-canvas').evaluate(canvas => {
      const a = canvas.getBoundingClientRect(), b = document.querySelector('.leaflet-container')!.getBoundingClientRect();
      return a.width >= b.width && a.height >= b.height && Math.abs(a.x + a.width / 2 - b.x - b.width / 2) < 3 && Math.abs(a.y + a.height / 2 - b.y - b.height / 2) < 3;
    })).toBe(true);
    await expect(page.locator('.search-radius-mask')).toBeVisible();
  }
  await page.locator('.maplibregl-canvas').evaluate(canvas => canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true })));
  await expect(map).toHaveAttribute('data-basemap', 'raster');
  await expect(page.locator('.leaflet-gl-layer')).toHaveCount(0);
  await expect(page.locator('.leaflet-tile-loaded').first()).toBeVisible();
  await expect(page.locator('.leaflet-control-attribution')).not.toContainText('OpenFreeMap');
  await page.getByRole('button', { name: 'Show search area' }).click();
  await (await revealShop(page, 24)).click();
  await expect(page.getByTestId('store-24')).toHaveClass(/selected/);
  expect(errors).toEqual([]);
});

test('browsers without WebGL keep the interactive raster map and clean up on navigation', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
      if (type.includes('webgl')) return null;
      return original.apply(this, [type, ...args] as Parameters<typeof original>);
    } as typeof original;
  });
  await page.route('https://tile.openstreetmap.org/**', route => route.fulfill({ body: blankTile, contentType: 'image/png' }));
  await page.route('https://tiles.openfreemap.org/**', route => route.abort());
  await page.route('**/api/v1/shopping-lists/90001/comparison', route => route.fulfill({ json: comparison }));
  for (let i = 0; i < 2; i++) {
    await page.goto('/shopping/90001/results');
    await expect(page.locator('.leaflet-container')).toHaveAttribute('data-basemap', 'raster');
    await expect(page.locator('.leaflet-gl-layer')).toHaveCount(0);
    await (await revealShop(page, 24)).click();
    await expect(page.getByTestId('store-24')).toHaveClass(/selected/);
    await page.locator('.consumer-header .brand').click();
    await expect(page.getByRole('heading', { name: 'Upload your shopping list.' })).toBeVisible();
  }
  expect(errors).toEqual([]);
});


test('co-located shops separate at maximum zoom and remain individually selectable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const overlapping = { ...comparison, baskets: baskets.slice(0, 12).map(b => ({ ...b, store: { ...b.store, latitude, longitude } })) };
  await page.route('https://tiles.openfreemap.org/**', r => r.abort());
  await page.route('https://tile.openstreetmap.org/**', r => r.fulfill({ body: blankTile, contentType: 'image/png' }));
  await page.route('**/api/v1/shopping-lists/90001/comparison', r => r.fulfill({ json: overlapping }));
  await page.goto('/shopping/90001/results');
  await expect(page.locator('.deal-cluster')).toHaveCount(1);
  await expect(page.locator('.deal-cluster')).toHaveAttribute('data-count', '12');
  await (await revealShop(page, 2)).click();
  await expect(page.locator('.deal-marker')).toHaveCount(12);
  const positions = await page.locator('.deal-marker').evaluateAll(els => els.map(el => { const r = el.getBoundingClientRect(); return `${Math.round(r.x)},${Math.round(r.y)}`; }));
  expect(new Set(positions).size).toBe(12);
  for (const id of [1, 4, 8, 12]) {
    await page.locator(`.deal-marker[data-store-id="${id}"]`).click();
    await expect(page.getByTestId(`store-${id}`).getByRole("region")).toBeVisible();
  }
  await page.locator('.deal-marker[data-store-id="2"]').click();
  await expect(page.getByTestId('store-2').getByRole('region')).toContainText('Mizo milk · Shop 2');
  await page.locator('.deal-marker[data-store-id="3"]').focus();
  await page.keyboard.press('Space');
  await expect(page.getByTestId('store-3').getByRole('region')).toBeVisible();
  await expect(page.locator('.store-items')).toHaveCount(1);
  await expect(page.locator('.leaflet-popup')).toHaveCount(0);
  await page.getByRole('button', { name: 'Show search area' }).click();
  await expect(page.locator('.deal-cluster')).toHaveCount(1);
});
