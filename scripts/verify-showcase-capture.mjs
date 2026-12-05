// Synthetic image, actual clipboard upload path, actual configured vision/matching provider.
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch();
const context = await browser.newContext({baseURL: process.env.BASE_URL || "http://localhost:5173"});
async function call(path, method = "GET") {
  const headers = method === "GET" ? {} : {"X-CSRF-TOKEN": (await (await context.request.get("/api/v1/auth/csrf")).json()).token};
  const r = await context.request.fetch("/api/v1" + path, {method, headers});
  assert.ok(r.ok(), `${path}: ${r.status()}`);
  return r.status() === 204 ? undefined : r.json();
}
let created = false;
try {
  await call("/auth/guest", "POST"); created = true;
  const page = await context.newPage();
  await page.setContent('<main style="padding:40px;width:550px;background:white;color:black;font:32px sans-serif"><small>Synthetic demo shopping list</small><p>tej</p><p>2L kóla</p><p>fél kg kenyér</p></main>');
  const image = (await page.locator("main").screenshot()).toString("base64");
  await page.goto("/");
  await expect(page.getByRole("button", {name: "Paste an image"})).toBeEnabled();
  const scanned = page.waitForResponse(r => r.url().endsWith("/shopping-lists/scan") && r.request().method() === "POST", {timeout: 200000});
  await page.evaluate(base64 => {
    const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
    const transfer = new DataTransfer();
    transfer.items.add(new File([bytes], "synthetic-shopping-list.png", {type: "image/png"}));
    window.dispatchEvent(new ClipboardEvent("paste", {clipboardData: transfer, bubbles: true, cancelable: true}));
  }, image);
  const response = await scanned;
  assert.ok(response.ok(), `Vision upload: ${response.status()}`);
  const list = await response.json();
  assert.equal(list.items.length, 3);
  assert.equal(list.extraction.mocked, false);
  assert.match(list.extraction.provider, /openrouter/);
  await page.getByRole("button", {name: "Continue", exact: true}).click();
  await expect(page.getByRole("heading", {name: "Suggested for your list"})).toBeVisible({timeout: 200000});
  const resolved = await call(`/shopping-lists/${list.id}`);
  assert.ok(resolved.items.every(i => i.product && !i.product.synthetic && i.product.currentOffer?.amount > 0));
  const cola = resolved.items.find(i => i.categoryId === "cola");
  const bread = resolved.items.find(i => i.categoryId === "bread");
  assert.ok(cola && ((cola.unit === "L" && cola.quantity === 2) || (cola.unit === "ML" && cola.quantity === 2000)), "Keep 2L cola quantity");
  assert.ok(bread && ((bread.unit === "KG" && bread.quantity === .5) || (bread.unit === "G" && bread.quantity === 500)), "Keep half-kilo bread quantity");
  console.log(JSON.stringify({provider: list.extraction.provider, items: resolved.items.map(i => ({input: i.rawText, quantity: i.quantity, unit: i.unit, product: i.product.name}))}));
  console.log("PASS: pasted image, real vision, quantity review and priced product matching.");
} finally {
  try { if (created) await call("/users/me", "DELETE"); }
  finally { await context.close(); await browser.close(); }
}
