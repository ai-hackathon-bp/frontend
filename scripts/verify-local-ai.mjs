const expectedProvider = process.env.AI_PROVIDER || "ollama";
// Requires the configured real AI Compose stack and npm ci + playwright install chromium.
// Test data is synthetic; this invokes actual inference, never the demo fixture shortcut.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const browser = await chromium.launch();
const context = await browser.newContext({
  baseURL: process.env.BASE_URL || "http://localhost:5173",
  viewport: { width: 390, height: 844 },
});
const page = await context.newPage();
const report = {};
try {
  const drawing = await context.newPage();
  async function picture(lines) {
    await drawing.setContent('<canvas width="720" height="500"></canvas>');
    await drawing.evaluate((lines) => {
      const c = document.querySelector("canvas"),
        g = c.getContext("2d");
      g.fillStyle = "white";
      g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = "black";
      g.font = "30px Arial";
      lines.forEach((line, i) => g.fillText(line, 30, 55 + i * 60));
    }, lines);
    return drawing.locator("canvas").screenshot();
  }
  const listImage = await picture([
    "Bevásárlólista",
    "2 L tej",
    "10 tojás",
    "1 kenyér",
  ]);
  const receiptImage = await picture([
    "DEMO TESZT BOLT",
    "2026-12-01",
    "TEJ 1L     2 x 399 = 798",
    "KENYER     1 x 599 = 599",
    "OSSZESEN: 1397 HUF",
  ]);
  await drawing.close();
  await page.goto("/");
  await page.locator("input[type=file]").first().waitFor({ state: "attached" });
  const config = await (
    await context.request.get("/api/v1/auth/config")
  ).json();
  assert.equal(config.aiProvider, expectedProvider);
  const started = Date.now();
  const scanned = page.waitForResponse(
    (r) =>
      r.url().endsWith("/shopping-lists/scan") &&
      r.request().method() === "POST",
    { timeout: 200000 },
  );
  await page.locator("input[type=file]").first().setInputFiles({
    name: "new-hungarian-list.png",
    mimeType: "image/png",
    buffer: listImage,
  });
  const response = await scanned;
  const list = await response.json();
  assert.equal(response.status(), 200, JSON.stringify(list));
  assert.equal(list.extraction.mocked, false);
  assert.match(list.extraction.provider, new RegExp(expectedProvider));
  assert.equal(list.items.length, 3, JSON.stringify(list.items));
  for (const [category, quantity] of [
    ["milk", 2],
    ["eggs", 10],
    ["bread", 1],
  ])
    assert.ok(
      list.items.some(
        (x) => x.categoryId === category && Number(x.quantity) === quantity,
      ),
      JSON.stringify(list.items),
    );
  assert.equal(list.items.find((x) => x.categoryId === "milk").unit, "L");
  report.list = {
    seconds: (Date.now() - started) / 1000,
    items: list.items.map((x) => ({
      text: x.rawText,
      quantity: x.quantity,
      unit: x.unit,
    })),
    provider: list.extraction.provider,
  };
  await fs.mkdir("test-results/local-ai", { recursive: true });
  await page.screenshot({
    path: "test-results/local-ai/list-review.png",
    fullPage: true,
  });
  const csrf = (await (await context.request.get("/api/v1/auth/csrf")).json())
    .token;
  async function post(url, data) {
    const r = await context.request.post("/api/v1" + url, {
      headers: { "X-CSRF-TOKEN": csrf },
      data,
      timeout: 200000,
    });
    const j = await r.json();
    assert.ok(r.ok(), JSON.stringify(j));
    return j;
  }
  const edit = await context.request.patch(
    `/api/v1/shopping-lists/${list.id}`,
    {
      headers: { "X-CSRF-TOKEN": csrf },
      data: {
        version: list.version,
        title: "AI verification",
        items: list.items.map((x) => ({
          id: x.id,
          rawText: x.rawText,
          intent: x.intent,
          quantity: x.quantity,
          unit: x.unit,
          confirmed: true,
          dietaryConstraints: x.dietaryConstraints || "",
        })),
      },
    },
  );
  assert.ok(edit.ok(), await edit.text());
  const matchStart = Date.now();
  const resolved = await post(`/shopping-lists/${list.id}/resolve-products`);
  assert.ok(resolved.items.every((x) => x.productId));
  report.matching = {
    seconds: (Date.now() - matchStart) / 1000,
    types: resolved.items.map((x) => x.matchType),
  };
  const comparison = await post(`/shopping-lists/${list.id}/compare`, {
    latitude: 47.4979,
    longitude: 19.0402,
    radius: 5,
  });
  assert.ok(comparison.baskets.length > 0);
  const receiptStart = Date.now();
  const rr = await context.request.post("/api/v1/receipts/scan", {
    headers: { "X-CSRF-TOKEN": csrf },
    multipart: {
      file: {
        name: "new-receipt.png",
        mimeType: "image/png",
        buffer: receiptImage,
      },
    },
    timeout: 200000,
  });
  const receipt = await rr.json();
  assert.ok(rr.ok(), JSON.stringify(receipt));
  assert.equal(receipt.mocked, false);
  assert.equal(Number(receipt.total), 1397);
  assert.equal(receipt.items.length, 2);
  assert.equal(
    receipt.items.reduce((s, x) => s + Number(x.lineTotal), 0),
    1397,
  );
  report.receipt = {
    seconds: (Date.now() - receiptStart) / 1000,
    total: receipt.total,
    lines: receipt.items.map((x) => ({
      text: x.rawDescription,
      quantity: x.quantity,
      total: x.lineTotal,
    })),
    provider: receipt.provider,
  };
  const duplicate = await context.request.post("/api/v1/receipts/scan", {
    headers: { "X-CSRF-TOKEN": csrf },
    multipart: {
      file: {
        name: "renamed.png",
        mimeType: "image/png",
        buffer: receiptImage,
      },
    },
    timeout: 200000,
  });
  assert.equal((await duplicate.json()).duplicate, true);
  const savedList = await (
    await context.request.get(`/api/v1/shopping-lists/${list.id}`)
  ).json();
  assert.equal(savedList.extraction.mocked, false);
  assert.match(savedList.extraction.provider, new RegExp(expectedProvider));
  const catalog = async (q) =>
    await (await context.request.get("/api/v1/products/search?q=" + q)).json();
  const milk = (await catalog("milk")).find((p) => p.categoryId === "milk");
  const bread = (await catalog("bread")).find((p) => p.categoryId === "bread");
  assert.ok(milk && bread);
  const reviewed = await context.request.patch(
    `/api/v1/receipts/${receipt.id}`,
    {
      headers: { "X-CSRF-TOKEN": csrf },
      data: {
        version: receipt.version,
        storeName: receipt.storeName,
        purchasedAt: receipt.purchasedAt,
        total: receipt.total,
        items: receipt.items.map((x) => ({
          rawDescription: x.rawDescription,
          productId: /TEJ/i.test(x.rawDescription) ? milk.id : bread.id,
          quantity: x.quantity,
          unitPrice: x.unitPrice,
          lineTotal: x.lineTotal,
          matchStatus: "UNPLANNED_PURCHASE",
        })),
      },
    },
  );
  assert.ok(reviewed.ok(), await reviewed.text());
  await post(`/receipts/${receipt.id}/confirm`, {
    confirmed: true,
    version: (await reviewed.json()).version,
  });
  const prefs = await (
    await context.request.get("/api/v1/digital-twin/preferences")
  ).json();
  assert.ok(
    prefs.some(
      (x) => x.productId === milk.id && Number(x.observationCount) > 0,
    ),
  );
  report.confirmedLearning = true;
  await page.goto(`/receipts/${receipt.id}`);
  await page
    .getByText(new RegExp("Provider: " + expectedProvider))
    .first()
    .waitFor({ state: "attached" });
  if (expectedProvider === "openrouter") {
    await page.getByText("Receipt image & privacy", { exact: true }).click();
    await page
      .getByText(/This receipt was processed by DeepSeek through OpenRouter/)
      .waitFor();
  }
  await page.screenshot({
    path: "test-results/local-ai/receipt-review.png",
    fullPage: true,
  });
  if (expectedProvider === "openrouter") {
    await page.goto("/settings");
    await page
      .getByText(
        /Images, list text and relevant preferences are processed by DeepSeek/,
      )
      .waitFor();
    await page.goto("/account");
    await page
      .getByText(
        /Images, list text and relevant preferences use DeepSeek through OpenRouter/,
      )
      .waitFor();
    report.cloudProcessingNotices = true;
  }
  await fs.writeFile(
    "test-results/local-ai/report.json",
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
} finally {
  const cleanupToken = await (
    await context.request.get("/api/v1/auth/csrf")
  ).json();
  await context.request
    .delete("/api/v1/users/me", {
      headers: { "X-CSRF-TOKEN": cleanupToken.token },
    })
    .catch(() => {});
  await browser.close();
}
