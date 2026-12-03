import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { preview } from "vite";

const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.AION_CHROMIUM_BINARY });
  const page = await browser.newPage({ viewport: { width: 1180, height: 850 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem("aion.execution-history.v1", JSON.stringify([{
    id: "fixture-run-001", objective: "Stored history mission", language: "fa", modelId: "qwen3:0.6b",
    status: "complete", createdAt: "2026-12-03T10:00:00.000Z", updatedAt: "2026-12-03T10:01:00.000Z",
    events: [{ type: "stage", stage: "brief" }], result: "Stored execution result",
  }])));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}`);
  await page.getByRole("heading", { name: "درگاه اجرا", level: 1 }).waitFor();
  await page.getByRole("button", { name: /هماهنگ‌کننده/ }).click();
  await page.getByRole("heading", { name: "بازرس اجرا" }).waitFor();
  const historyPanel = page.locator(".history-panel");
  await historyPanel.getByText("Stored history mission").waitFor();
  await historyPanel.getByLabel("جست‌وجوی تاریخچه").fill("not-found");
  await historyPanel.getByText("هنوز سابقه‌ای ذخیره نشده است.").waitFor();
  await historyPanel.getByLabel("جست‌وجوی تاریخچه").fill("Stored history mission");
  await historyPanel.getByLabel("فیلتر وضعیت").selectOption("complete");
  const historyDownload = page.waitForEvent("download");
  await historyPanel.getByRole("button", { name: "گزارش MD" }).click();
  assert.match((await historyDownload).suggestedFilename(), /aion-run-fixture-run-001\\.md/);
  await historyPanel.getByRole("button", { name: /Stored history mission/ }).click();
  await page.getByText("Stored execution result").waitFor();
  assert.equal(await page.locator("html").getAttribute("dir"), "rtl");
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await page.getByRole("heading", { name: "Execution Gateway", level: 1 }).waitFor();
  assert.equal(await page.locator("html").getAttribute("dir"), "ltr");
  await page.getByRole("button", { name: "Toggle theme" }).click();
  assert.equal(await page.locator("html").getAttribute("data-theme"), "light");
  await page.getByRole("button", { name: "Models" }).click();
  await page.getByRole("heading", { name: "Allowed local models" }).waitFor();
  await page.getByRole("button", { name: /qwen3:4b/ }).click();
  await page.getByRole("button", { name: "Execution Gateway" }).click();
  await page.getByRole("button", { name: "Planning Workspace" }).click();
  await page.getByLabel("Mission objective").fill("Plan tests");
  await page.getByLabel("Local model").selectOption("qwen3:4b");
  assert.equal(await page.getByRole("button", { name: "Run planner" }).isDisabled(), true);
  await page.setViewportSize({ width: 560, height: 760 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  assert.deepEqual(errors, []);
  console.log("PASS Chromium: gateway graph, persisted history search/filter/reopen/export, navigation, Persian RTL, English LTR, light theme, model selection, browser-only disabled state, responsive viewport and no runtime JS errors.");
} finally {
  await browser?.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
