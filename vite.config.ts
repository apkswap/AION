import { defineConfig } from "vite";

export default defineConfig({
  root: "apps/desktop",
  build: { outDir: "../../dist", emptyOutDir: true },
});
