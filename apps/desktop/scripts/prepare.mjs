import { copyFile, mkdir, rm, cp, access } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const desktopDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const tauriDir = join(desktopDir, "src-tauri");
const resourcesDir = join(tauriDir, "resources");
const aionDir = resolve(desktopDir, "../aion");
const webSource = join(aionDir, "dist");
const serverSource = join(aionDir, "dist-server", "aion-server.mjs");
const nodeSource = process.env.AION_NODE_BINARY || process.execPath;

async function exists(path) {
  try { await access(path); return true; } catch { return false; }
}

if (!(await exists(join(webSource, "index.html")))) {
  throw new Error("AION web build is missing. Run the standalone app build first.");
}
if (!(await exists(serverSource))) {
  throw new Error("AION local server bundle is missing. Run the standalone app build first.");
}
if (!(await exists(nodeSource))) {
  throw new Error("The Node.js runtime binary was not found.");
}

await mkdir(resourcesDir, { recursive: true });
const webTarget = join(resourcesDir, "web");
await rm(webTarget, { recursive: true, force: true });
await cp(webSource, webTarget, { recursive: true });
await copyFile(serverSource, join(resourcesDir, "aion-server.mjs"));
const nodeName = process.platform === "win32" ? "node.exe" : "node";
await copyFile(nodeSource, join(resourcesDir, nodeName));

console.log("Prepared standalone AION resources:");
console.log("- Frontend: " + webTarget);
console.log("- Local API server: " + join(resourcesDir, "aion-server.mjs"));
console.log("- Bundled Node runtime: " + join(resourcesDir, nodeName));
