import { test, expect } from '@playwright/test';
import type { Product, ShoppingList } from '../src/types';

const product: Product = { id: 7, name: 'Mizo milk', brand: 'Mizo', categoryId: 'milk', packageAmount: 1, packageUnit: 'L', multipack: 1, dietaryTags: '', currentOffer: { amount: 875, currency: 'HUF', deposit: 0, retailer: 'GRoby', priceScope: 'ONLINE_STORE', sourceId: 'groby', sourceUrl: 'https://www.groby.hu/', observedAt: '2026-12-06T09:00:00Z', validUntil: '2026-12-07T09:00:00Z', synthetic: false, comparisonEligible: false } };
const alternative = { ...product, id: 8, name: 'Alternative milk' };

test('icon controls keep alternatives, price evidence and matching preferences usable', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  let list: ShoppingList = { id: 90001, title: 'Milk', status: 'READY', version: 1, items: [{ id: 10, rawText: 'tej', intent: 'tej', categoryId: 'milk', quantity: 1, unit: 'L', brandHint: null, dietaryConstraints: '', confirmed: true, productId: 7, product, alternatives: [product, alternative], substitutionAllowed: true, matchType: 'CATALOG' }] };
  let policyWrites = 0, choiceWrites = 0;
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname.replace('/api/v1', '');
    const method = route.request().method();
    if (path === '/auth/me') return route.fulfill({ json: { id: 90001, displayName: 'Preview', email: '', role: 'USER', demo: false } });
    if (path === '/auth/config') return route.fulfill({ json: { aiProvider: 'openrouter', catalogMode: 'live', devTools: false, demoEnabled: false } });
    if (path === '/auth/csrf') return route.fulfill({ json: { token: 'test-csrf' } });
    if (path.endsWith('/substitution')) {
      expect(method).toBe('PUT');
      list = { ...list, version: list.version + 1, items: [{ ...list.items[0], substitutionAllowed: route.request().postDataJSON().allowed }] };
      policyWrites++;
    } else if (method === 'PATCH') {
      expect(route.request().postDataJSON().items[0].productId).toBe(8);
      list = { ...list, version: list.version + 1, items: [{ ...list.items[0], productId: 8, product: alternative }] };
      choiceWrites++;
    }
    if (path.startsWith('/shopping-lists/90001')) return route.fulfill({ json: list });
    throw new Error(`Unexpected API request: ${method} ${path}`);
  });
  await page.goto('/shopping/90001/products');
  const more = page.getByRole('button', { name: 'More options for tej' });
  const edit = page.getByRole('button', { name: 'Edit product for tej' });
  await expect(page.getByRole('heading', { name: 'Mizo milk' })).toBeVisible();
  await expect(page.getByText('Price details', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Matching preferences', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Choose another product')).toHaveCount(0);
  await expect(page.getByText('Suggested for this item. You can change it below.')).toHaveCount(0);

  await more.focus(); await page.keyboard.press('Enter');
  await expect(more).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Price details', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  const price = page.getByRole('dialog', { name: 'Price details', exact: true });
  await expect(price).toContainText('Delivery and deposits may be extra.');
  await expect(price.getByRole('link', { name: 'groby source' })).toHaveAttribute('href', 'https://www.groby.hu/');
  await page.keyboard.press('Escape');
  await expect(more).toBeFocused();

  await more.click();
  await page.getByRole('button', { name: 'Matching preferences', exact: true }).click();
  const preferences = page.getByRole('dialog', { name: 'Matching preferences', exact: true });
  await preferences.getByRole('checkbox', { name: 'Allow similar products at each store' }).click();
  await expect.poll(() => policyWrites).toBe(1);
  await expect(preferences.getByRole('checkbox')).not.toBeChecked();
  await page.keyboard.press('Escape');
  await more.click(); await page.keyboard.press('Escape');
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  await more.click(); await page.getByRole('heading', { name: 'Suggested for your list' }).click();
  await expect(more).toHaveAttribute('aria-expanded', 'false');

  for (const width of [360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(edit).toBeInViewport();
    await expect(more).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await more.click();
    await expect(page.getByRole('group', { name: 'Product options' })).toBeInViewport();
    await page.keyboard.press('Escape');
    await edit.click();
    const dialog = page.getByRole('dialog', { name: 'Choose a product' });
    await expect(dialog.getByText('Alternative milk', { exact: true })).toBeVisible();
    await expect(dialog).toBeInViewport();
    await page.keyboard.press('Escape');
    await expect(edit).toBeFocused();
    if (width === 390 || width === 1440) await page.screenshot({path: `test-results/product-actions-${width}.png`, fullPage: true});
  }
  await edit.click();
  await page.getByRole('button', { name: 'Choose this product' }).click();
  await expect.poll(() => choiceWrites).toBe(1);
  await expect(page.getByRole('heading', { name: 'Alternative milk' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('items without alternatives still offer editing instead of a dead icon', async ({ page }) => {
  await page.route('**/api/v1/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/auth/me')) return route.fulfill({ json: { id: 90001, displayName: 'Preview', email: '', role: 'USER', demo: false } });
    if (path.endsWith('/auth/config')) return route.fulfill({ json: { aiProvider: 'openrouter', catalogMode: 'live', devTools: false, demoEnabled: false } });
    return route.fulfill({ json: { id: 90001, title: 'Milk', status: 'READY', version: 1, items: [{ id: 10, rawText: 'tej', quantity: 1, unit: 'L', productId: null, alternatives: [] }] } });
  });
  await page.goto('/shopping/90001/products');
  await page.getByRole('button', { name: 'Edit product for tej' }).click();
  const dialog = page.getByRole('dialog', { name: 'Choose a product' });
  await expect(dialog).toContainText('No alternatives for this item yet.');
  await expect(dialog.getByRole('link', { name: 'Edit item', exact: true })).toHaveAttribute('href', '/shopping/90001/review');
});
