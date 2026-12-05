// Actual configured AI + actual catalog prices. Only the receipt images are synthetic,
// clearly marked demo evidence. Uses disposable owners and deletes them on exit.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
const baseURL = process.env.BASE_URL || "http://localhost:5173";
const provider = process.env.AI_PROVIDER || "openrouter";
const browser = await chromium.launch();
const contexts = [],
  report = { provider, syntheticReceipts: true, personas: [] };
const output = new URL("../../database/.tools/", import.meta.url);
await mkdir(output, { recursive: true });
async function call(c, path, method = "GET", data, multipart) {
  const headers = {};
  if (method !== "GET")
    headers["X-CSRF-TOKEN"] = (
      await (await c.request.get("/api/v1/auth/csrf")).json()
    ).token;
  const response = await c.request.fetch("/api/v1" + path, {
    method,
    headers,
    data,
    multipart,
    timeout: 200000,
  });
  const result = response.status() === 204 ? null : await response.json();
  assert.ok(
    response.ok(),
    `${path}: HTTP ${response.status()} ${JSON.stringify(result)}`,
  );
  return result;
}
const normalizedName = p => p.name.normalize("NFD").replace(/\p{M}/gu, "");
async function find(c, query, predicate) {
  for (let page = 0; page < 100; page++) {
    const rows = await call(
      c,
      `/products/search?q=${encodeURIComponent(query)}&page=${page}`,
    );
    const product = rows.find(
      (p) => !p.synthetic && p.currentOffer && predicate(p),
    );
    if (product) return product;
    if (rows.length < 50) break;
  }
  throw Error(`No current real priced product for ${query}`);
}
async function match(c, text) {
  const list = await call(c, "/shopping-lists", "POST", { text });
  assert.equal(list.extraction.mocked, false);
  assert.match(list.extraction.provider, new RegExp(provider));
  await call(c, `/shopping-lists/${list.id}`, "PATCH", {
    ...list,
    items: list.items.map((i) => ({ ...i, confirmed: true })),
  });
  const result = await call(
    c,
    `/shopping-lists/${list.id}/resolve-products`,
    "POST",
  );
  for (const item of result.items) {
    assert.ok(item.product, `Unresolved ${item.rawText}`);
    assert.ok(Number(item.product.currentOffer?.amount) > 0);
    assert.equal(item.product.currentOffer.currency, "HUF");
    assert.equal(item.product.synthetic, false);
    assert.match(item.matchingProvider, new RegExp(provider));
    for (const alternative of item.alternatives || [])
      assert.ok(Number(alternative.currentOffer?.amount) > 0);
  }
  return result;
}
async function waitLearning(c) {
  const deadline = Date.now() + 240000;
  let profile;
  while (Date.now() < deadline) {
    profile = await call(c, "/profile");
    if (profile.learning.status === "COMPLETE" && profile.semantic)
      return profile;
    assert.notEqual(
      profile.learning.status,
      "FAILED",
      "Real semantic worker exhausted retries",
    );
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
  throw Error(`Semantic worker timed out: ${profile?.learning.status}`);
}
try {
  for (const name of ["Coca-Cola Original", "Pepsi Zero"]) {
    const c = await browser.newContext({
      baseURL,
      viewport: { width: 1440, height: 1000 },
    });
    contexts.push(c);
    const identity = await call(c, "/auth/guest", "POST");
    assert.equal((await call(c, "/auth/config")).aiProvider, provider);
    const product = name.startsWith("Pepsi")
      ? await find(
          c,
          "Pepsi",
          (p) =>
            p.categoryId === "cola" &&
            /pepsi/i.test(p.name) &&
            ["L", "ML"].includes(p.packageUnit) &&
            /zero|max/i.test(normalizedName(p)) &&
            !/cherry|lime/i.test(p.name),
        )
      : await find(
          c,
          "Coca-Cola",
          (p) =>
            p.categoryId === "cola" &&
            /coca.cola/i.test(p.name) &&
            ["L", "ML"].includes(p.packageUnit) &&
            !/zero|light|vanilla|cherry/i.test(normalizedName(p)),
        );
    const receipts = [];
    const page = await c.newPage();
    const amount = Number(product.currentOffer.amount);
    for (let n = 0; n < 3; n++) {
      const purchasedAt = new Date(
        Date.now() - (n + 1) * 86400000,
      ).toISOString();
      await page.setContent(
        '<main style="padding:40px;width:650px;font:24px monospace;background:white;color:black"><h2>SYNTHETIC DEMO RECEIPT</h2><p id="date"></p><hr><p id="product"></p><p id="price"></p><hr><p id="total"></p><small>Test receipt, not a real purchase.</small></main>',
      );
      await page.evaluate(
        ({ productName, amount, purchasedAt, n }) => {
          document.querySelector("#date").textContent =
            `DEMO STORE / ${purchasedAt.slice(0, 10)} / ${n}`;
          document.querySelector("#product").textContent = productName;
          document.querySelector("#price").textContent = `1 x ${amount} HUF`;
          document.querySelector("#total").textContent = `TOTAL: ${amount} HUF`;
        },
        { productName: product.name, amount, purchasedAt, n },
      );
      const buffer = await page.locator("main").screenshot();
      const multipart = {
        file: {
          name: `synthetic-demo-${n}.png`,
          mimeType: "image/png",
          buffer,
        },
      };
      const receipt = await call(
        c,
        "/receipts/scan",
        "POST",
        undefined,
        multipart,
      );
      assert.equal(receipt.mocked, false);
      assert.match(receipt.provider, new RegExp(provider));
      assert.ok(receipt.items.length > 0, "Actual image OCR returned no lines");
      const reviewed = await call(c, `/receipts/${receipt.id}`, "PATCH", {
        version: receipt.version,
        storeName: "SYNTHETIC DEMO STORE",
        storeId: null,
        purchasedAt,
        total: amount,
        items: [
          {
            rawDescription: product.name,
            productId: product.id,
            quantity: 1,
            unitPrice: amount,
            lineTotal: amount,
            barcode: null,
            sessionItemId: null,
            matchStatus: "UNPLANNED_PURCHASE",
          },
        ],
      });
      await call(c, `/receipts/${receipt.id}/confirm`, "POST", {
        confirmed: true,
        version: reviewed.version,
      });
      receipts.push(receipt.id);
      if (n === 2) {
        const before = await call(c, "/profile");
        const duplicate = await call(
          c,
          "/receipts/scan",
          "POST",
          undefined,
          multipart,
        );
        assert.equal(duplicate.id, receipt.id);
        assert.equal(duplicate.duplicate, true);
        await call(c, `/receipts/${receipt.id}/confirm`, "POST", {
          confirmed: true,
          version: reviewed.version,
        });
        const after = await call(c, "/profile");
        assert.equal(after.twin.version, before.twin.version);
      }
      console.log(
        JSON.stringify({
          step: "receipt-confirmed",
          persona: name,
          receipt: n + 1,
          provider: receipt.provider,
        }),
      );
    }
    const profile = await waitLearning(c);
    assert.match(profile.semantic.provider, new RegExp(provider));
    const patterns =
      typeof profile.semantic.patterns === "string"
        ? JSON.parse(profile.semantic.patterns)
        : profile.semantic.patterns;
    assert.ok(
      patterns.some(
        (p) =>
          Number(p.productId) === Number(product.id) &&
          p.observationCount === 3,
      ),
    );
    for (const p of patterns)
      assert.ok(p.receiptIds.every((id) => receipts.includes(Number(id))));
    const chosen = await match(c, "cola");
    assert.equal(chosen.items.length, 1);
    assert.equal(Number(chosen.items[0].product.id), Number(product.id));
    assert.match(chosen.items[0].matchType, /PERSONALIZED/);
    const entry = {
      persona: name,
      userId: identity.id,
      productId: product.id,
      product: product.name,
      receipts,
      version: profile.twin.version,
      learningProvider: profile.semantic.provider,
      patternCount: patterns.length,
      matchType: chosen.items[0].matchType,
      price: product.currentOffer.amount,
      scope: product.currentOffer.priceScope,
    };
    report.personas.push(entry);
    console.log(JSON.stringify({ step: "learned-and-matched", ...entry }));
    if (contexts.length === 1) {
      const explicit = await match(c, "Coca-Cola Zero");
      assert.match(normalizedName(explicit.items[0].product), /zero/i);
      report.explicitZeroOverridesHistory = true;
      const comparison = await call(
        c,
        `/shopping-lists/${chosen.id}/compare`,
        "POST",
        { latitude: 47.4979, longitude: 19.0402, radius: 5 },
      );
      for (const basket of comparison.baskets)
        if (!["FULL_MATCH", "ESTIMATED_COMPLETE"].includes(basket.coverage)) assert.equal(basket.total, null);
      report.comparison = {
        stores: comparison.baskets.length,
        verifiedComplete: comparison.baskets.filter((b) => b.coverage === "FULL_MATCH").length,
        estimatedComplete: comparison.baskets.filter((b) => b.coverage === "ESTIMATED_COMPLETE").length,
        incompleteTotalsRemainUnknown: true,
      };
      await page.goto("/profile");
      await page
        .getByRole("heading", { name: "My Shopping Twin", exact: true })
        .waitFor();
      await page.locator(".avatar-stage canvas").waitFor();
      await page.waitForTimeout(1500);
      await page.screenshot({
        path: "../docs/screenshots/shopping-twin-learned-desktop.png",
        fullPage: true,
      });
      await page.setViewportSize({ width: 390, height: 900 });
      await page.waitForFunction(
        () => document.documentElement.scrollWidth <= innerWidth,
        undefined,
        { timeout: 5000 },
      );
      await page.screenshot({
        path: "../docs/screenshots/shopping-twin-learned-mobile.png",
        fullPage: true,
      });
    }
  }
  assert.notEqual(report.personas[0].productId, report.personas[1].productId);
  const forbidden = await contexts[1].request.get(
    `/api/v1/receipts/${report.personas[0].receipts[0]}`,
  );
  assert.equal(forbidden.status(), 404);
  report.ownerIsolation = true;
  if (process.env.RESTART_BACKEND === "1") {
    execFileSync("docker", ["restart", process.env.BACKEND_CONTAINER || "baskettwin-backend-1"], {
      stdio: "ignore",
    });
    const deadline = Date.now() + 120000;
    while (Date.now() < deadline) {
      const response = await fetch(
        process.env.BACKEND_HEALTH_URL || "http://localhost:8081/actuator/health",
      ).catch(() => null);
      if (response?.ok) break;
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
    for (let i = 0; i < contexts.length; i++) {
      const restored = await call(contexts[i], "/auth/guest", "POST");
      assert.equal(restored.id, report.personas[i].userId);
      const profile = await call(contexts[i], "/profile");
      assert.equal(profile.twin.version, report.personas[i].version);
      assert.ok(profile.semantic);
      assert.equal(
        Number((await match(contexts[i], "cola")).items[0].product.id),
        Number(report.personas[i].productId),
      );
    }
    report.restartPersistence = true;
  }
  const correctionId = report.personas[0].receipts[2];
  const oldReceipt = await call(contexts[0], `/receipts/${correctionId}`);
  const correctionPage = await contexts[0].newPage();
  await correctionPage.goto(`/receipts/${correctionId}`);
  await correctionPage
    .getByRole("button", { name: "Correct this receipt", exact: true })
    .click();
  await correctionPage
    .getByRole("heading", { name: "What did you actually buy?" })
    .waitFor();
  const stale = await contexts[0].request.post(
    `/api/v1/receipts/${correctionId}/confirm`,
    {
      headers: {
        "X-CSRF-TOKEN": (
          await (await contexts[0].request.get("/api/v1/auth/csrf")).json()
        ).token,
      },
      data: { confirmed: true, version: oldReceipt.version - 1 },
    },
  );
  assert.equal(stale.status(), 409);
  assert.equal(
    (await call(contexts[0], `/receipts/${correctionId}`)).status,
    "REVIEW",
  );
  await correctionPage
    .getByLabel("I reviewed these purchases and reconciliation matches.")
    .check();
  await correctionPage
    .getByRole("button", { name: "Confirm receipt", exact: true })
    .click();
  await correctionPage
    .getByRole("heading", {
      name: "Your shopping preferences have been updated.",
    })
    .waitFor();
  await waitLearning(contexts[0]);
  report.receiptCorrectionAndStaleConfirmation = true;
  await call(
    contexts[0],
    `/receipts/${report.personas[0].receipts[0]}`,
    "DELETE",
  );
  const rebuilt = await waitLearning(contexts[0]);
  assert.equal(
    rebuilt.favoriteProducts.find((p) => p.id === report.personas[0].productId)
      .purchaseCount,
    2,
  );
  report.receiptDeletionRebuild = true;
  await writeFile(
    new URL("shopping-twin-live-evidence.json", output),
    JSON.stringify(report, null, 2),
  );
  console.log(
    "PASS: actual receipt OCR, semantic learning, two owners, prices, explicit Zero, idempotency, privacy, deletion and optional restart.",
  );
} finally {
  for (const c of contexts) {
    await call(c, "/users/me", "DELETE").catch((e) =>
      console.error("Test owner cleanup:", e.message),
    );
    await c.close();
  }
  await browser.close();
}
