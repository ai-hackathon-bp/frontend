// Read-only live-catalog preview smoke. Does not apply merges or refresh sources.
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const baseURL = process.env.BASE_URL || "http://localhost:5173";
const env = Object.fromEntries((await readFile(process.env.BASKETTWIN_ENV_FILE || "../database/.env", "utf8"))
  .split(/\r?\n/).filter(l => l.includes("=") && !l.trim().startsWith("#"))
  .map(l => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^['"]|['"]$/g, "")]; }));
const browser = await chromium.launch();
const context = await browser.newContext({baseURL});
try {
  const csrf = (await (await context.request.get("/api/v1/auth/csrf")).json()).token;
  const login = await context.request.post("/api/v1/auth/login", {
    headers: {"X-CSRF-TOKEN": csrf},
    data: {email: process.env.ADMIN_EMAIL || env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD || env.ADMIN_PASSWORD},
  });
  assert.ok(login.ok(), `Admin login: HTTP ${login.status()}`);
  const page = await context.newPage();
  await page.goto("/dev");
  const button = page.getByRole("button", {name: "Preview duplicate merges"});
  await expect(button).toBeEnabled({timeout: 30000});
  const start = Date.now();
  const accepted = page.waitForResponse(r => r.url().includes("/canonicalize/jobs?") && r.request().method() === "POST");
  await button.click();
  const response = await accepted;
  assert.equal(response.status(), 202);
  const acceptedMs = Date.now() - start;
  assert.ok(acceptedMs < 10000, "Job submission must not wait for the full catalog scan");
  const job = await response.json();
  await page.reload();
  await expect(page.getByRole("heading", {name: "Canonical catalog"})).toBeVisible();
  let latest;
  await expect.poll(async () => {
    latest = await (await context.request.get("/api/v1/admin/catalog/canonicalize/jobs/latest")).json();
    assert.equal(latest.id, job.id, "Reload must recover the same job");
    assert.notEqual(latest.status, "FAILED", latest.error || "Preview failed");
    return latest.status;
  }, {timeout: 600000, intervals: [1000, 2000]}).toBe("COMPLETE");
  await expect(page.getByText(/^Preview: \d+ groups/)).toBeVisible({timeout: 10000});
  assert.equal(latest.result.dryRun, true);
  assert.equal(latest.result.mergedThisRun, 0);
  console.log(JSON.stringify({acceptedMs, completedMs: Date.now() - start, recoveredAfterReload: true,
    candidateGroups: latest.result.candidateGroups, metrics: latest.result.metrics}));
  console.log("PASS: asynchronous read-only duplicate preview and reload recovery.");
} finally {
  await context.close();
  await browser.close();
}
