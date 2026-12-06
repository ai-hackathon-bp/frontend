import { test, expect } from '@playwright/test';
import type { Basket, Comparison } from '../src/types';

const latitude = 47.4979, longitude = 19.0402;
const baskets: Basket[] = Array.from({ length: 24 }, (_, i) => ({
  store: { id: i + 1, name: `Shop ${i + 1}`, chain: ['ALDI', 'Lidl', 'SPAR', 'Tesco'][i % 4], address: 'Budapest',
    latitude: i === 23 ? latitude : latitude + (Math.floor(i / 6) - 1.5) * .007,
    longitude: i === 23 ? longitude : longitude + (i % 6 - 2.5) * .011,
    distanceKm: 1.2, synthetic: false },
  total: 3690 + i * 100, knownSubtotal: 3690 + i * 100, confirmedSubtotal: 3690 + i * 100, pricedItems: 4,
  itemCount: 4, estimatedPriceItems: 1, lines: [], coverage: 'ESTIMATED_COMPLETE', depositTotal: 0,
  matchedItems: 4, unmatchedItems: 0, uncertainItems: 1, preferenceMatches: 0, coveragePercent: 100,
  stockCertainty: 'Stock not guaranteed', priceFreshness: '', savings: null,
}));
const comparison: Comparison = { id: 90001, latitude, longitude, radiusKm: 3, baskets,
  shoppingList: { id: 90001, title: 'Map interaction fixture', version: 1, status: 'READY', items: [] },
  savings: null, baselineStore: null, bestTotal: 3690,
};

test('price tiers, map/list selection, radius and mobile results stay synchronized', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('https://tiles.openfreemap.org/**', route => route.abort());
  await page.route('https://tile.openstreetmap.org/**', route => route.abort());
  await page.route('**/api/v1/shopping-lists/90001/comparison', route => route.fulfill({ json: comparison }));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/shopping/90001/results');
  await expect(page.getByRole('heading', { name: 'Good deals, nearby.' })).toBeVisible();
  await expect(page.locator('.deal-marker')).toHaveCount(24);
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
      && path.isPointInFill(point(map.right - 20, map.top + 20))
      && getComputedStyle(path).pointerEvents === 'none';
  })).toBe(true);
  await expect(page.getByLabel('Shop map, 3 km search radius')).toBeVisible();
  await expect.poll(() => page.locator('.is-price').count()).toBeGreaterThan(0);
  expect(await page.locator('.is-price').count()).toBeLessThanOrEqual(4);
  const last = page.locator('.deal-marker[data-store-id="24"]');
  await expect(last).toHaveClass(/is-dot/);
  await expect(last.locator('.price-dot')).toHaveCSS('width', '18px');
  await expect(last).toHaveCSS('width', '44px');
  await last.click();
  const card = page.getByTestId('store-24');
  await expect(card).toHaveClass(/selected/);
  await expect(card.getByRole('button', { name: 'Select Shop 24' })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => card.evaluate(el => {
    const a = el.getBoundingClientRect(), b = el.closest('.store-results')!.getBoundingClientRect();
    return a.top >= b.top && a.bottom <= b.bottom;
  })).toBe(true);
  await expect(last).toHaveClass(/is-dot/);
  await expect(page.locator('.leaflet-popup')).toHaveCount(0);
  // The chosen central dot becomes a price after zooming, not just after selection.
  for (let i = 0; i < 4; i++) {
    await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
    await page.waitForTimeout(300);
  }
  await expect(last).toHaveClass(/is-price/);
  await expect(last).toContainText('~');
  await page.getByRole('button', { name: 'Show search area' }).click();
  await expect(last).toHaveClass(/is-dot/);
  await page.getByTestId('store-2').getByRole('button', { name: 'Select Shop 2' }).click();
  await expect(page.locator('.deal-marker[data-store-id="2"]')).toHaveAttribute('aria-pressed', 'true');
  await last.focus();
  await page.keyboard.press('Enter');
  await expect(card).toHaveClass(/selected/);
  await expect(page.locator('.store-results')).not.toContainText('includes estimates');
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
      return a.top >= b.top && a.bottom <= b.bottom;
    })).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 900 });
  await page.getByRole('button', { name: 'Show search area' }).click();
  await page.locator('.deal-marker[data-store-id="23"]').click();
  await expect(page.getByTestId('store-23')).toHaveClass(/selected/);
  await expect(page.locator('.leaflet-popup')).toHaveCount(0);
  await page.getByRole('button', { name: 'List', exact: true }).click();
  await expect(page.locator('.shopping-map')).not.toBeVisible();
  await expect(page.locator('.store-results')).toBeVisible();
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
  await page.locator('.deal-marker[data-store-id="24"]').click();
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
    await page.locator('.deal-marker[data-store-id="24"]').click();
    await expect(page.getByTestId('store-24')).toHaveClass(/selected/);
    await page.locator('.consumer-header .brand').click();
    await expect(page.getByRole('heading', { name: 'Upload your shopping list.' })).toBeVisible();
  }
  expect(errors).toEqual([]);
});
