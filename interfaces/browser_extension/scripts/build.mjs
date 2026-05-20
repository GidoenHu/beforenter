import * as esbuild from "esbuild";
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");

const build = async () => {
  mkdirSync(dist, { recursive: true });
  await esbuild.build({
    entryPoints: {
      background: join(root, "src/background.ts"),
      chatgpt: join(root, "src/content/chatgpt.ts"),
    },
    bundle: true,
    outdir: dist,
    format: "iife",
    platform: "browser",
    target: "chrome114",
    minify: false,
    sourcemap: false,
  });
  copyFileSync(join(root, "src/manifest.json"), join(dist, "manifest.json"));
  console.log("Built to", dist);
};

const watch = process.argv.includes("--watch");

if (watch) {
  const ctx = await esbuild.context({
    entryPoints: {
      background: join(root, "src/background.ts"),
      chatgpt: join(root, "src/content/chatgpt.ts"),
    },
    bundle: true,
    outdir: dist,
    format: "iife",
    platform: "browser",
    target: "chrome114",
    minify: false,
  });
  await ctx.watch();
  copyFileSync(join(root, "src/manifest.json"), join(dist, "manifest.json"));
  console.log("Watching… output", dist);
} else {
  await build();
}
