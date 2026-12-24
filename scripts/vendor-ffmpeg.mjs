#!/usr/bin/env node
/**
 * Vendor the pinned FFmpeg WASM runtime into assets/ffmpeg/.
 *
 * Root causes this script fixes (see docs/QA-REPORT.md):
 *  1. `require.resolve("@ffmpeg/ffmpeg")` resolves the "node" export condition
 *     (dist/esm/empty.mjs, an EMPTY file), so copying that entry produced an
 *     empty assets/ffmpeg/ffmpeg.js and `globalThis.FFmpegWASM` never existed.
 *     The browser must load the UMD build (dist/umd/ffmpeg.js).
 *  2. The UMD build spawns its worker from a sibling chunk named
 *     "814.ffmpeg.js" relative to the script URL. That chunk must be copied
 *     next to ffmpeg.js or worker creation 404s inside the extension.
 *  3. @ffmpeg/core 0.12.10 is a single-threaded build: it ships NO
 *     ffmpeg-core.worker.js (no pthreads / no SharedArrayBuffer requirement).
 *     The previous script crashed on that missing file. We detect the core
 *     flavor and only require the pthread worker when it actually exists.
 *
 * Everything is pinned via package-lock.json, so the output is reproducible.
 */
import { mkdir, copyFile, readFile, writeFile, readdir, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { createHash } from "node:crypto";

const require = createRequire(import.meta.url);
const root = process.cwd();
const out = join(root, "assets/ffmpeg");

/** Locate a package root by walking up from whatever require.resolve returns. */
function pkgRoot(name) {
  const entry = require.resolve(name);
  let dir = dirname(entry);
  for (;;) {
    const pj = join(dir, "package.json");
    if (existsSync(pj)) {
      try {
        const manifest = JSON.parse(readFileSync(pj, "utf8"));
        if (manifest.name === name) return dir;
      } catch { /* keep walking */ }
    }
    const parent = dirname(dir);
    if (parent === dir) throw new Error(`Cannot locate package root for ${name}`);
    dir = parent;
  }
}

async function sha256(file) {
  return createHash("sha256").update(await readFile(file)).digest("hex").slice(0, 16);
}

async function copyIfExists(src, dest, required) {
  if (!existsSync(src)) {
    if (required) throw new Error(`Missing required asset: ${src}`);
    return null;
  }
  await copyFile(src, dest);
  const size = (await stat(dest)).size;
  return { file: relative(root, dest).split("\\").join("/"), size, sha256: await sha256(dest) };
}

const ffmpegPkg = pkgRoot("@ffmpeg/ffmpeg");
const corePkg = pkgRoot("@ffmpeg/core");
const ffmpegVersion = JSON.parse(await readFile(join(ffmpegPkg, "package.json"), "utf8")).version;
const coreVersion = JSON.parse(await readFile(join(corePkg, "package.json"), "utf8")).version;

await mkdir(out, { recursive: true });

// 1) UMD entry (defines window.FFmpegWASM) - NOT the empty ESM "node" export.
const entry = await copyIfExists(join(ffmpegPkg, "dist/umd/ffmpeg.js"), join(out, "ffmpeg.js"), true);
if (!entry || entry.size < 1024 || !(await readFile(join(out, "ffmpeg.js"), "utf8")).includes("FFmpegWASM")) {
  throw new Error("Vendored ffmpeg.js does not look like the UMD build defining FFmpegWASM");
}

// 2) Every webpack worker chunk the UMD entry can spawn (e.g. 814.ffmpeg.js).
const chunks = (await readdir(join(ffmpegPkg, "dist/umd"))).filter((f) => /\.ffmpeg\.js$/.test(f) && f !== "ffmpeg.js");
if (!chunks.length) throw new Error("UMD build has no worker chunk (*.ffmpeg.js); worker creation would 404");
const chunkFiles = [];
for (const chunk of chunks) {
  chunkFiles.push(await copyIfExists(join(ffmpegPkg, "dist/umd", chunk), join(out, chunk), true));
}

// 3) Core files. worker.js is optional: single-threaded cores (0.12.10) do not
//    ship it and must NOT be requested at load time.
const coreJs = await copyIfExists(join(corePkg, "dist/umd/ffmpeg-core.js"), join(out, "ffmpeg-core.js"), true);
const coreWasm = await copyIfExists(join(corePkg, "dist/umd/ffmpeg-core.wasm"), join(out, "ffmpeg-core.wasm"), true);
const coreWorker = await copyIfExists(join(corePkg, "dist/umd/ffmpeg-core.worker.js"), join(out, "ffmpeg-core.worker.js"), false);
if (!coreWasm || coreWasm.size < 10 * 1024 * 1024) throw new Error("ffmpeg-core.wasm missing or suspiciously small");

const threading = coreWorker ? "multi-threaded (pthreads)" : "single-threaded";
await writeFile(
  join(out, "manifest.json"),
  JSON.stringify({
    generator: "scripts/vendor-ffmpeg.mjs",
    ffmpeg: { package: "@ffmpeg/ffmpeg", version: ffmpegVersion, entry: "dist/umd/ffmpeg.js" },
    core: { package: "@ffmpeg/core", version: coreVersion, threading, pthreadWorker: Boolean(coreWorker) },
    files: [entry, ...chunkFiles.filter(Boolean), coreJs, coreWasm, coreWorker].filter(Boolean),
    generatedAt: new Date().toISOString(),
  }, null, 2) + "\n"
);

console.log(`Vendored @ffmpeg/ffmpeg ${ffmpegVersion} + @ffmpeg/core ${coreVersion} (${threading})`);
for (const f of [entry, ...chunkFiles.filter(Boolean), coreJs, coreWasm, coreWorker].filter(Boolean)) {
  console.log(`  ${f.file}  ${(f.size / 1048576).toFixed(2)} MB  sha256:${f.sha256}`);
}
console.log("FFmpeg WebAssembly assets are ready.");
