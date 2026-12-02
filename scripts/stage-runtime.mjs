import { build } from "esbuild";
import { copyFile, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

if (process.platform !== "win32" || process.arch !== "x64") {
  throw new Error("Windows runtime staging requires a Windows x64 Node.js executable.");
}

const resource = "src-tauri/runtime";
const ecc = join(resource, "integrations", "ecc");
await mkdir(ecc, { recursive: true });
await Promise.all([
  copyFile(process.execPath, join(resource, "node.exe")),
  copyFile("node_modules/opencode-ai/bin/opencode.exe", join(resource, "opencode.exe")),
  copyFile("integrations/ecc/planner.txt", join(ecc, "planner.txt")),
  copyFile("integrations/ecc/LICENSE", join(ecc, "LICENSE")),
]);
const nodeVersion = process.version;
const response = await fetch(`https://raw.githubusercontent.com/nodejs/node/${nodeVersion}/LICENSE`, {
  signal: AbortSignal.timeout(30000),
});
if (!response.ok) throw new Error("Node license unavailable.");
await writeFile(join(resource, "Node-LICENSE.txt"), await response.text());
await copyFile("node_modules/opencode-ai/LICENSE", join(resource, "OpenCode-LICENSE.txt"));
await copyFile("THIRD-PARTY-NOTICES.md", join(resource, "THIRD-PARTY-NOTICES.md"));
await build({
  entryPoints: ["scripts/worker.mjs"],
  outfile: join(resource, "scripts", "worker.mjs"),
  bundle: true,
  platform: "node",
  target: "node24",
  format: "esm",
  banner: { js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);' },
});
