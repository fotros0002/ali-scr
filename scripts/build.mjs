#!/usr/bin/env node
/**
 * Build the installable extension package.
 *
 * 1. Verifies the vendored FFmpeg runtime is present (vendor:ffmpeg runs first).
 * 2. Collects exactly the runtime allowlist (no tests, docs, node_modules).
 * 3. Packs dist/ali-screen-recorder-v<version>.zip (store-ready).
 * 4. Verifies the archive with Python's zipfile (testzip + entry count).
 */
import { readFile, stat, mkdir } from "node:fs/promises";
import { existsSync, createWriteStream } from "node:fs";
import { spawnSync } from "node:child_process";
import { findPython } from "./python.mjs";
import path from "node:path";
import archiver from "archiver";

const root = process.cwd();
const pkg = JSON.parse(await readFile("package.json", "utf8"));
const outDir = path.join(root, "dist");
const zipPath = path.join(outDir, `ali-screen-recorder-v${pkg.version}.zip`);

const RUNTIME_FILES = [
  "manifest.json",
  "background.js",
  "common/utils.js",
  "common/i18n.js",
  "common/storage.js",
  "assets/convert/convert.js",
  "assets/ffmpeg/ffmpeg.js",
  "assets/ffmpeg/814.ffmpeg.js",
  "assets/ffmpeg/ffmpeg-core.js",
  "assets/ffmpeg/ffmpeg-core.wasm",
  "assets/ffmpeg/manifest.json",
  "popup/popup.html",
  "popup/popup.css",
  "popup/popup.js",
  "recorder/recorder.html",
  "recorder/recorder.css",
  "recorder/recorder.js",
  "preview/preview.html",
  "preview/preview.css",
  "preview/preview.js",
  "library/library.html",
  "library/library.css",
  "library/library.js",
  "options/options.html",
  "options/options.css",
  "options/options.js",
  "_locales/en/messages.json",
  "_locales/fa/messages.json",
  "_locales/zh/messages.json",
  "icons/icon16.png",
  "icons/icon32.png",
  "icons/icon48.png",
  "icons/icon128.png",
  "fonts/Vazirmatn-Regular.woff2",
  "fonts/Vazirmatn-Medium.woff2",
  "fonts/Vazirmatn-Bold.woff2",
  "fonts/OFL.txt",
];

for (const file of RUNTIME_FILES) {
  if (!existsSync(path.join(root, file))) {
    console.error(`[build] missing runtime file: ${file}`);
    console.error("[build] did you run `npm run vendor:ffmpeg`?");
    process.exit(1);
  }
}

await mkdir(outDir, { recursive: true });
await new Promise((resolve, reject) => {
  const output = createWriteStream(zipPath);
  const archive = archiver("zip", { zlib: { level: 9 } });
  output.on("close", resolve);
  archive.on("warning", (err) => {
    if (err.code !== "ENOENT") reject(err);
  });
  archive.on("error", reject);
  archive.pipe(output);
  for (const file of RUNTIME_FILES) {
    archive.file(path.join(root, file), { name: file });
  }
  archive.finalize();
});

const zipStat = await stat(zipPath);

// Independent verification of archive integrity. Python may be exposed as
// `python3`, `python` or the Windows `py -3` launcher depending on the OS,
// so resolve a working interpreter first (see scripts/python.mjs).
const python = findPython();
if (!python) {
  console.error("[build] zip verification failed: no working Python interpreter found (tried python3, python, py -3)");
  process.exit(1);
}
const verify = spawnSync(python.cmd, [...python.prefix, "-c", `
import sys, zipfile
z = zipfile.ZipFile(sys.argv[1])
bad = z.testzip()
if bad:
    print("corrupt entry:", bad); sys.exit(1)
names = z.namelist()
print("entries:", len(names))
sys.exit(0)
`, zipPath], { encoding: "utf8" });
if (verify.status !== 0) {
  console.error("[build] zip verification failed:", verify.stderr || verify.stdout);
  process.exit(1);
}

console.log(`[build] packed ${zipPath}`);
console.log(`[build] ${(zipStat.size / 1048576).toFixed(2)} MB, ${verify.stdout.trim().replace("entries:", "")} entries verified OK`);
