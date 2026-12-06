import { test, expect } from "@playwright/test";
import path from "node:path";
const fixture = (name: string) =>
  path.resolve("public/fixtures/" + name + ".png");
test("shopping, reconciliation and three receipts change the next recommendation", async ({
  page,
}) => {
  // Do not fetch community tiles during automated tests; verify the offline list fallback.
  await page.route("https://tiles.openfreemap.org/**", route => route.abort());
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.abort(),
  );
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Upload your shopping list." }),
  ).toBeVisible();
  await page.screenshot({
    path: "../docs/screenshots/home-desktop.png",
    fullPage: true,
  });

  await page
    .getByLabel("Upload shopping list", { exact: true })
    .setInputFiles(fixture("shopping-list"));

  await expect(page.getByLabel("Item 1", { exact: true })).toHaveValue(
    "2 bottles of cola",
  );
  await expect(page.getByLabel("Quantity 1", { exact: true })).toHaveValue("2");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("link", { name: "Find nearby prices" }).click();
  await expect(
    page.getByRole("heading", { name: "Where would you like to shop?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Find the best prices" }).click();

  const best = page.getByTestId("store-2");
  await expect(best).toContainText(/3\s?690/);
  await expect(page.getByTestId("store-4")).toContainText("Known subtotal");
  await expect(page.getByTestId("store-4")).toContainText(/1\s?990/);
  await expect(page.getByText(/1\s?800.*saved/)).toBeVisible();
  await page.getByTestId("store-1").getByRole("button", { name: /^Select / }).click();
  await expect(page.getByTestId("store-1")).toHaveClass(/selected/);
  await expect(page.locator('.deal-marker.is-selected[data-store-id="1"], .deal-cluster.is-selected[data-store-ids~="1"]')).toHaveCount(1);
  await expect(page.getByTestId('store-1').getByRole('region')).toBeVisible();
  await expect(page.locator(".leaflet-popup")).toHaveCount(0);
  await page.screenshot({
    path: "../docs/screenshots/comparison-desktop.png",
    fullPage: true,
  });
  await best.getByRole("button", { name: /^View basket at / }).click();
  await page.getByRole("button", { name: "Shop at this store" }).click();
  await page
    .getByRole("button", { name: "Finish shopping", exact: true })
    .click();
  for (let n = 1; n <= 3; n++) {
    await page
      .getByLabel("Upload receipt images")
      .setInputFiles(fixture("pepsi-" + n));
    await page
      .getByRole("button", { name: "Review uploaded receipts" })
      .click();
    await expect(
      page.getByRole("heading", { name: "What did you actually buy?" }),
    ).toBeVisible();
    if (n === 1)
      await expect(
        page.getByLabel("Match status 1", { exact: true }),
      ).toHaveValue("SUBSTITUTION");
    await page
      .getByLabel("I reviewed these purchases and reconciliation matches.")
      .check();
    await page
      .getByRole("button", { name: "Confirm receipt", exact: true })
      .click();
    await expect(
      page.getByRole("heading", {
        name: "Your shopping preferences have been updated.",
      }),
    ).toBeVisible();
    if (n < 3)
      await page
        .getByRole("link", { name: "Add another receipt", exact: true })
        .click();
  }
  await page.getByRole("link", { name: "My shopping preferences" }).click();
  await expect(
    page.getByRole("heading", { name: "Pepsi Max 1.5 L", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("2 confirmed receipts · observed preference"),
  ).toBeVisible();
  await page.screenshot({
    path: "../docs/screenshots/twin-desktop.png",
    fullPage: true,
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Try an example" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("link", { name: "Find nearby prices" }).click();
  await expect(
    page.getByRole("heading", { name: "Where would you like to shop?" }),
  ).toBeVisible();
  const listId = page.url().match(/shopping\/(\d+)/)![1];
  const list = await page.request.get("/api/v1/shopping-lists/" + listId);
  expect((await list.json()).items[0].product.name).toBe("Pepsi Max 1.5 L");
  await page.reload();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Upload your shopping list." }),
  ).toBeVisible();
  await page.screenshot({
    path: "../docs/screenshots/home-mobile.png",
    fullPage: true,
  });
  const horizontal = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(horizontal).toBe(false);
});
test("arbitrary images require manual entry and duplicate fixtures do not learn twice", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Upload your shopping list." }),
  ).toBeVisible();
  // A valid but unrecognized image is never presented as OCR output.
  await page
    .getByLabel("Upload shopping list", { exact: true })
    .setInputFiles({
      name: "arbitrary.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
        "base64",
      ),
    });
  await expect(page.getByText(/This image was not interpreted/)).toBeVisible();
  await expect(page.getByLabel("Item 1", { exact: true })).toHaveCount(0);
  await page.goto("/receipts/new");
  await page
    .getByRole("button", { name: "Demo Pepsi receipt 1", exact: true })
    .click();
  await page
    .getByLabel("I reviewed these purchases and reconciliation matches.")
    .check();
  await page
    .getByRole("button", { name: "Confirm receipt", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Your shopping preferences have been updated.",
    }),
  ).toBeVisible();
  await page.goto("/receipts/new");
  await page
    .getByRole("button", { name: "Demo Pepsi receipt 1", exact: true })
    .click();
  await expect(page.getByText(/This receipt is already saved/)).toBeVisible();
  await page.goto("/twin");
  await expect(
    page.getByRole("heading", { name: "Pepsi Max 1.5 L", exact: true }),
  ).toBeVisible();
});
