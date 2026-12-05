import path from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const root = fileURLToPath(new URL(".", import.meta.url));
const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));
const dependencies = Object.keys(pkg.dependencies).filter((dep) => dep !== "@tiptap/pm");

export default defineConfig({
  plugins: [react()],
  build: { target: "esnext", sourcemap: false, reportCompressedSize: false },
  server: {
    host: "127.0.0.1",
    port: 8080,
    strictPort: true,
    cors: false,
  },
  optimizeDeps: {
    include: ["react", "react/jsx-runtime", "react/jsx-dev-runtime", "react-dom", "react-dom/client", ...dependencies],
    exclude: ["@tiptap/pm"],
    entries: ["index.html", "src/**/*.{ts,tsx,js,jsx}"],
  },
  resolve: {
    dedupe: ["react", "react-dom"],
    alias: {
      "@": path.resolve(root, "./src"),
      "@project/components": path.resolve(root, "../../packages/components"),
    },
  },
});
