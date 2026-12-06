import { test, expect } from "@playwright/test";
test("Shopping Twin profile is guest-first, responsive and loads its avatar only on demand", async ({
  page,
}) => {
  const avatarRequests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("TwinAvatar-")) avatarRequests.push(r.url());
  });
  await page.goto("/");
  await expect(page.locator(".brand")).toHaveText("Shopping Twin.");
  await expect(page).toHaveTitle(/Shopping Twin/);
  expect(avatarRequests).toHaveLength(0);
  await page.getByRole("button", { name: "Open menu" }).click();
  await page
    .getByRole("link", { name: "My Shopping Twin", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "My Shopping Twin", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Preference model", exact: true })).toBeVisible();
  await expect.poll(() => avatarRequests.length).toBeGreaterThan(0);
  for (const width of [360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBe(true);
  }
  await page.screenshot({
    path: "../docs/screenshots/shopping-twin-profile-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 900 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({
    path: "../docs/screenshots/shopping-twin-profile-mobile.png",
    fullPage: true,
  });
  await expect(
    page.getByRole("link", { name: "Add a receipt", exact: true }),
  ).toBeVisible();
  const quality = await page.request.get("/api/v1/admin/data-quality");
  expect(quality.status()).toBe(403);
});
test("WebGL failure preserves profile controls and accessibility", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: Parameters<typeof original>
    ) {
      if (String(args[0]).startsWith("webgl")) return null;
      return original.apply(this, args);
    } as typeof original;
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/profile");
  await expect(page.getByText(/All profile features still work/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Save favorite", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Review or delete a receipt" }),
  ).toBeVisible();
  await expect(page.locator(".profile-page canvas")).toHaveCount(0);
});
