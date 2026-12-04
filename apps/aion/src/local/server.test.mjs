import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";

async function freePort() {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const port = server.address().port;
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return port;
}

test("standalone local auth, project API and SQLite persistence work end-to-end", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "aion-standalone-test-"));
  const port = await freePort();
  const origin = `http://127.0.0.1:${port}`;
  const serverBundle = join(process.cwd(), "dist-server", "aion-server.mjs");
  const webDir = join(process.cwd(), "dist");
  const child = spawn(process.execPath, [serverBundle], {
    env: { ...process.env, AION_DATA_DIR: dataDir, AION_WEB_DIR: webDir, AION_PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"],
  });

  let stderr = "";
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk) => { stderr += chunk; });

  try {
    let output = "";
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Local API startup timed out. ${stderr}`)), 15000);
      timer.unref();
      child.once("error", (error) => { clearTimeout(timer); reject(error); });
      child.once("exit", (code) => {
        clearTimeout(timer);
        reject(new Error(`Local API exited before ready (code ${code}). ${stderr}`));
      });
      child.stdout.setEncoding("utf8");
      child.stdout.on("data", (chunk) => {
        output += chunk;
        const line = output.split(/\r?\n/).find((item) => item.startsWith("AION_SERVER_READY "));
        if (line) {
          clearTimeout(timer);
          resolve(line);
        }
      });
    });

    const page = await fetch(origin);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /AION/);

    const status = await fetch(`${origin}/api/auth/status`);
    assert.equal(status.status, 200);
    assert.deepEqual(await status.json(), { setupRequired: true });

    const setup = await fetch(`${origin}/api/auth/setup`, {
      method: "POST",
      headers: { "content-type": "application/json", origin },
      body: JSON.stringify({
        name: "Local Owner",
        email: "owner@aion.local",
        password: "StrongLocalPassword-2026!",
      }),
    });
    assert.equal(setup.status, 201);
    const cookie = (setup.headers.get("set-cookie") || "").split(";")[0];
    assert.match(cookie, /^aion_session=/);
    assert.equal((await setup.json()).user.role, "CEO");

    const me = await fetch(`${origin}/api/getMe`, {
      method: "POST",
      headers: { "content-type": "application/json", origin, cookie },
      body: "{}",
    });
    assert.equal(me.status, 200);
    assert.deepEqual(await me.json(), { role: "CEO", email: "owner@aion.local" });

    const blockedOrigin = await fetch(`${origin}/api/getMe`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://example.invalid", cookie },
      body: "{}",
    });
    assert.equal(blockedOrigin.status, 403);

    const create = await fetch(`${origin}/api/createProject`, {
      method: "POST",
      headers: { "content-type": "application/json", origin, cookie },
      body: JSON.stringify({ name: "Local smoke test project" }),
    });
    assert.equal(create.status, 200);
    const created = await create.json();
    assert.ok(typeof created.id === "string" && created.id.length > 10);

    const dashboard = await fetch(`${origin}/api/getDashboard`, {
      method: "POST",
      headers: { "content-type": "application/json", origin, cookie },
      body: "{}",
    });
    assert.equal(dashboard.status, 200);
    const data = await dashboard.json();
    assert.equal(data.projects.length, 1);
    assert.equal(data.projects[0].name, "Local smoke test project");
    assert.equal(data.projects[0].id, created.id);

    const logout = await fetch(`${origin}/api/auth/logout`, {
      method: "POST",
      headers: { "content-type": "application/json", origin, cookie },
      body: "{}",
    });
    assert.equal(logout.status, 200);

    const afterLogout = await fetch(`${origin}/api/getMe`, {
      method: "POST",
      headers: { "content-type": "application/json", origin, cookie },
      body: "{}",
    });
    assert.equal(afterLogout.status, 401);
  } finally {
    child.kill();
    await new Promise((resolve) => {
      if (child.exitCode !== null) return resolve();
      child.once("exit", resolve);
      setTimeout(resolve, 3000).unref();
    });
    await rm(dataDir, { recursive: true, force: true });
  }
});
