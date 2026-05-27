import * as esbuild from "esbuild";
import { copyFileSync, cpSync, mkdirSync } from "node:fs";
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
      "generic-longtext": join(root, "src/content/generic-longtext.ts"),
      options: join(root, "src/options/options.ts"),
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
  copyFileSync(join(root, "src/options/options.html"), join(dist, "options.html"));
  cpSync(join(root, "icons"), join(dist, "icons"), { recursive: true });
  console.log("Built to", dist);
};

const watch = process.argv.includes("--watch");

if (watch) {
  const ctx = await esbuild.context({
    entryPoints: {
      background: join(root, "src/background.ts"),
      chatgpt: join(root, "src/content/chatgpt.ts"),
      "generic-longtext": join(root, "src/content/generic-longtext.ts"),
      options: join(root, "src/options/options.ts"),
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
  copyFileSync(join(root, "src/options/options.html"), join(dist, "options.html"));
  cpSync(join(root, "icons"), join(dist, "icons"), { recursive: true });
  console.log("Watching… output", dist);
} else {
  await build();
}
