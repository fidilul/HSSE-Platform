import { build as buildServer } from "esbuild";
import { rm } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import react from "@vitejs/plugin-react";
import { build as buildClient } from "vite";
import tailwindcss from "tailwindcss";
import autoprefixer from "autoprefixer";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.resolve(rootDir, "dist");

await rm(distDir, { recursive: true, force: true });

await buildClient({
  configFile: false,
  mode: "production",
  plugins: [react()],
  css: {
    postcss: {
      plugins: [
        tailwindcss({
          config: path.resolve(rootDir, "tailwind.config.ts"),
        }),
        autoprefixer(),
      ],
    },
  },
  root: path.resolve(rootDir, "client"),
  resolve: {
    alias: {
      "@": path.resolve(rootDir, "client", "src"),
      "@shared": path.resolve(rootDir, "shared"),
      "@assets": path.resolve(rootDir, "attached_assets"),
    },
  },
  build: {
    outDir: path.resolve(distDir, "public"),
    emptyOutDir: true,
  },
});

await buildServer({
  absWorkingDir: rootDir,
  entryPoints: ["./server/index.ts"],
  outfile: path.resolve(distDir, "index.cjs"),
  tsconfig: path.resolve(rootDir, "tsconfig.json"),
  bundle: true,
  platform: "node",
  target: "node20",
  format: "cjs",
  packages: "external",
  sourcemap: true,
  define: {
    "process.env.NODE_ENV": '"production"',
  },
});
