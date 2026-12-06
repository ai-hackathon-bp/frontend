import { test, expect } from "@playwright/test";

test("guest survives a lost server session and upgrades without losing lists", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try an example" }).click();
  await expect(
    page.getByRole("heading", { name: "Your shopping basket" }),
  ).toBeVisible();
  const listUrl = page.url();
  const original = await (await page.request.get("/api/v1/auth/me")).json();
  const cookies = (await page.context().cookies()).filter(
    (c) => c.name === "BT_GUEST",
  );
  expect(cookies).toHaveLength(1);
  expect(cookies[0].httpOnly).toBe(true);
  expect(cookies[0].expires).toBeGreaterThan(Date.now() / 1000);
  const resumed = await browser.newContext();
  await resumed.addCookies(cookies);
  const p = await resumed.newPage();
  await p.goto(listUrl);
  await expect(p.getByLabel("Item 1", { exact: true })).toHaveValue(
    "2 bottles of cola",
  );
  const restored = await (await p.request.get("/api/v1/auth/me")).json();
  expect(restored.id).toBe(original.id);
  const csrf = await (await p.request.get("/api/v1/auth/csrf")).json();
  const register = await p.request.post("/api/v1/auth/register", {
    headers: { "X-CSRF-TOKEN": csrf.token },
    data: {
      email: `mobile-${Date.now()}@example.invalid`,
      password: "Testing-only-pass-145",
      displayName: "Test shopper",
    },
  });
  expect(register.ok()).toBe(true);
  expect((await register.json()).id).toBe(original.id);
  expect(
    (
      await p.request.get(
        "/api/v1/shopping-lists/" + listUrl.match(/shopping\/(\d+)/)![1],
      )
    ).ok(),
  ).toBe(true);
  const isolated = await browser.newContext();
  const other = await isolated.newPage();
  await other.goto(listUrl);
  await expect(other.getByRole("alert")).toBeVisible();
  await isolated.close();
  await resumed.close();
});

test("mobile widths, editing, explicit location, chain filters, sorting and accessible drawer", async ({
  page,
}) => {
  await page.route("https://tiles.openfreemap.org/**", route => route.abort());
  await page.route("https://tile.openstreetmap.org/**", (r) => r.abort());
  await page.context().grantPermissions(["geolocation"]);
  await page
    .context()
    .setGeolocation({ latitude: 47.4979, longitude: 19.0402 });
  const widths = [360, 390, 430, 768, 1280, 1440];
  async function inspect(name: string) {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await expect
        .poll(() =>
          page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
        )
        .toBe(true);
      if (width === 390 || width === 1440)
        await page.screenshot({
          path: `../docs/screenshots/mobile-journey-${name}-${width}.png`,
          fullPage: true,
        });
    }
  }
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Upload your shopping list." }),
  ).toBeVisible();
  await inspect("upload");
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(page.getByRole("button", { name: "Open menu" })).toBeFocused();
  await page.getByRole("button", { name: "Try an example" }).click();
  await expect(page.getByLabel("Item 1", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Increase quantity 1" }).click();
  await expect(page.getByLabel("Quantity 1", { exact: true })).toHaveValue("3");
  await page.getByRole("button", { name: "Decrease quantity 1" }).click();
  await page.getByRole("button", { name: "Add item", exact: true }).click();
  await page.getByLabel("Item 5", { exact: true }).fill("Tomatoes");
  await page.getByRole("button", { name: "Remove Tomatoes" }).click();
  await inspect("review");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("link", { name: "Find nearby prices" }).click();
  await page.getByRole("button", { name: "Use my location" }).click();
  await expect(page.getByText("Your current location")).toBeVisible();
  await page.getByLabel("Search radius").fill("4");
  await expect(page.getByText("5 km", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Enter an address" }).click();
  await page
    .getByPlaceholder("Search: Parliament, Keleti, city centre")
    .fill("Parliament");
  await page
    .getByRole("button", { name: "Budapest Parliament", exact: true })
    .click();
  await page.getByRole("button", { name: "Closest", exact: true }).click();
  await inspect("preferences");
  await page.getByRole("button", { name: "Find the best prices" }).click();
  await expect(
    page.getByRole("heading", { name: "Good deals, nearby." }),
  ).toBeVisible();
  await inspect("results");
  await page.setViewportSize({ width: 390, height: 900 });
  await page.getByRole("button", { name: "List", exact: true }).click();
  await expect(page.locator(".store-card").first()).toBeVisible();
  await page
    .locator(".store-card")
    .first()
    .getByRole("button", { name: /^View basket at / })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await inspect("details");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("link", { name: "Adjust filters" }).click();
  await expect(
    page.getByText("Budapest Parliament · demo location"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Closest", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("button", { name: "ALDI", exact: true }),
  ).toBeVisible();
  const chips = page
    .locator(".filter-chip")
    .filter({ hasNotText: "All stores" });
  for (let i = 0; i < (await chips.count()); i++) {
    if ((await chips.nth(i).innerText()) !== "ALDI") await chips.nth(i).click();
  }
  await page.getByRole("button", { name: "Find the best prices" }).click();
  await expect(page.locator(".store-card")).toHaveCount(1);
  await expect(page.locator(".store-card")).toContainText("ALDI");
});
