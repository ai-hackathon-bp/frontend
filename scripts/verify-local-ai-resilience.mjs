// Explicit local-only operational test: briefly stops ONLY the BasketTwin Ollama
// container, restarts ONLY its backend, and verifies recovery without deleting data.
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const browser = await chromium.launch();
const context = await browser.newContext({ baseURL: "http://localhost:5173" });
const page = await context.newPage();
let stopped = false;
try {
  await page.goto("/");
  await page.locator("input[type=file]").first().waitFor({ state: "attached" });
  const csrf = (await (await context.request.get("/api/v1/auth/csrf")).json())
    .token;
  const headers = { "X-CSRF-TOKEN": csrf };
  const user = await (await context.request.get("/api/v1/auth/me")).json();
  const draft = await (
    await context.request.post("/api/v1/shopping-lists", {
      headers,
      data: { text: "2 L milk" },
    })
  ).json();
  assert.ok(draft.id);
  execFileSync("docker", ["stop", "baskettwin-ollama-1"], { stdio: "pipe" });
  stopped = true;
  const bytes = await fs.readFile(
    "../database/docs/fixtures/shopping-list.png",
  );
  const failed = await context.request.post("/api/v1/shopping-lists/scan", {
    headers,
    multipart: {
      file: { name: "image.png", mimeType: "image/png", buffer: bytes },
    },
    timeout: 15000,
  });
  assert.equal(failed.status(), 503);
  const manual = await context.request.post("/api/v1/shopping-lists", {
    headers,
    data: { text: "bread" },
  });
  assert.equal(manual.status(), 201);
  assert.equal((await manual.json()).extraction.mocked, false);
  const example = await context.request.post("/api/v1/shopping-lists", {
    headers,
    data: { fixture: "shopping-list" },
  });
  assert.equal((await example.json()).extraction.mocked, true);
  execFileSync("docker", ["start", "baskettwin-ollama-1"], { stdio: "pipe" });
  stopped = false;
  execFileSync("docker", ["restart", "baskettwin-backend-1"], {
    stdio: "pipe",
  });
  let ready = false;
  for (let i = 0; i < 60; i++) {
    const r = await fetch("http://localhost:8081/actuator/health").catch(
      () => null,
    );
    if (r?.ok) {
      ready = true;
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  assert.ok(ready);
  await page.reload();
  await page.locator("input[type=file]").first().waitFor({ state: "attached" });
  const restored = await (await context.request.get("/api/v1/auth/me")).json();
  assert.equal(restored.id, user.id);
  const persisted = await context.request.get(
    `/api/v1/shopping-lists/${draft.id}`,
  );
  assert.equal(persisted.status(), 200);
  const other = await browser.newContext({ baseURL: "http://localhost:5173" });
  const otherPage = await other.newPage();
  await otherPage.goto("/");
  await otherPage
    .locator("input[type=file]")
    .first()
    .waitFor({ state: "attached" });
  const forbidden = await other.request.get(
    `/api/v1/shopping-lists/${draft.id}`,
  );
  assert.ok([403, 404].includes(forbidden.status()));
  await other.close();
  console.log(
    "PASS: model outage is 503, manual/example modes remain explicit, guest/list survive backend restart, another user is denied.",
  );
} finally {
  if (stopped)
    execFileSync("docker", ["start", "baskettwin-ollama-1"], { stdio: "pipe" });
  await browser.close();
}
