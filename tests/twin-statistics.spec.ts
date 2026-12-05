import { test, expect } from '@playwright/test';
test('Twin analytics keep real metrics separate from examples and work at every screen size', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/profile');
  const stats = page.getByRole('region', { name: 'Digital Twin statistics' });
  await expect(stats).toBeVisible();
  await expect(stats.getByText('Illustrative charts · account metrics above are real.')).toBeVisible();
  const metrics = stats.getByLabel('Actual profile statistics');
  const before = await metrics.textContent() || '';
  await stats.getByRole('button', { name: 'Bakery', exact: true }).click();
  await expect(stats.getByText('10 purchase signals · sample data')).toBeVisible();
  await stats.getByRole('button', { name: 'Recorded spend' }).click();
  await expect(stats.getByRole('img', { name: /Example category spending/ })).toBeVisible();
  await expect(metrics).toHaveText(before);
  for (const width of [360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await stats.screenshot({ path: '../docs/screenshots/twin-analytics-desktop.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await stats.screenshot({ path: '../docs/screenshots/twin-analytics-mobile.png' });
  await stats.getByRole('button', { name: 'Account data' }).click();
  await expect(stats.getByText('Awaiting first signal')).toBeVisible();
  await expect(metrics).toHaveText(before);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await stats.locator('.ta-orbit-dot').evaluate(el => getComputedStyle(el).animationName)).toBe('none');
  await page.goto('/twin');
  await expect(page.getByRole('region', { name: 'Digital Twin statistics' })).toBeVisible();
  expect(errors).toEqual([]);
});
