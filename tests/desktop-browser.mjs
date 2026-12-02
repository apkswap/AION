import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { preview } from "vite";

const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.AION_CHROMIUM_BINARY });
  const page = await browser.newPage({ viewport: { width: 1100, height: 780 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}`);
  await page.getByRole("heading", { name: "فضای برنامه‌ریزی" }).waitFor();
  assert.equal(await page.locator("html").getAttribute("dir"), "rtl");
  await page.getByRole("button", { name: "English" }).click();
  await page.getByRole("heading", { name: "Planning workspace" }).waitFor();
  assert.equal(await page.locator("html").getAttribute("dir"), "ltr");
  await page.getByRole("button", { name: "Toggle theme" }).click();
  assert.equal(await page.locator("html").getAttribute("data-theme"), "light");
  await page.getByLabel("Mission objective").fill("Plan tests");
  await page.getByLabel("Local model").selectOption("qwen3:4b");
  assert.equal(await page.getByRole("button", { name: "Run planner" }).isDisabled(), true);
  await page.setViewportSize({ width: 560, height: 760 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  assert.deepEqual(errors, []);
  console.log("PASS Chromium: Persian RTL, English LTR, light theme, model and text input, browser-only disabled state, narrow viewport and no runtime JS errors.");
} finally {
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
