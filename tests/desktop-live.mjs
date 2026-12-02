import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { preview } from "vite";

const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.AION_CHROMIUM_BINARY });
  const page = await browser.newPage();
  const script = fileURLToPath(new URL("../scripts/worker.mjs", import.meta.url));
  const binary = fileURLToPath(new URL("../node_modules/opencode-ai/bin/opencode.exe", import.meta.url));

  await page.exposeFunction("runAionTestWorker", async ({ objective, language, modelId, channelId }) => {
    const child = spawn(process.execPath, [script, binary], { stdio: ["pipe", "pipe", "inherit"] });
    const closed = once(child, "close");
    child.stdin.end(JSON.stringify({ objective, language, modelID: modelId }) + "\n");
    let index = 0;
    for await (const line of createInterface({ input: child.stdout })) {
      await page.evaluate(({ channelId, index, message }) => {
        window.deliverAionTestEvent(channelId, { index, message });
      }, { channelId, index: index++, message: JSON.parse(line) });
    }
    const [exitCode] = await closed;
    if (exitCode !== 0) throw new Error("The live planning worker failed.");
  });

  await page.addInitScript(() => {
    const callbacks = new Map();
    window.isTauri = true;
    window.deliverAionTestEvent = (id, message) => callbacks.get(id)?.(message);
    window.__TAURI_INTERNALS__ = {
      transformCallback(callback) {
        const id = callbacks.size + 1;
        callbacks.set(id, callback);
        return id;
      },
      unregisterCallback(id) {
        callbacks.delete(id);
      },
      async invoke(command, args) {
        if (command !== "plan_mission") throw new Error("Unexpected desktop command.");
        await window.runAionTestWorker({ ...args, onEvent: undefined, channelId: args.onEvent.id });
      },
    };
  });

  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}`);
  await page.getByLabel("هدف مأموریت").fill("برای یک پروژه کوچک pytest برنامه بده. سه مرحله و یک معیار پذیرش بنویس.");
  await page.getByRole("button", { name: "اجرای برنامه‌ریز" }).click();
  await page.getByText("read", { exact: true }).waitFor({ timeout: 195000 });
  await page.locator("pre").waitFor({ timeout: 195000 });
  const text = await page.locator("pre").innerText();
  assert.match(text, /[\u0600-\u06FF]{3}/);
  assert.match(text, /pytest/i);
  console.log("PASS Chromium rendered the live Ollama and OpenCode result through an IPC test shim.");
} finally {
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
