#!/usr/bin/env node
/**
 * Static / build checks (no browser needed).
 * Run: npm run test:static
 * Exits non-zero on the first category with failures; prints a summary.
 */
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
process.chdir(root);

const results = [];
async function check(name, fn) {
  try {
    const detail = await fn();
    results.push({ name, ok: true, detail: detail || "" });
  } catch (error) {
    results.push({ name, ok: false, detail: error.message });
  }
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));

// ---------------------------------------------------------------- manifest
await check("manifest: valid MV3 manifest", () => {
  const manifest = readJson("manifest.json");
  assert(manifest.manifest_version === 3, "manifest_version must be 3");
  assert(typeof manifest.name === "string" && manifest.name.startsWith("__MSG_"), "name must be i18n key");
  assert(typeof manifest.version === "string", "version missing");
  assert(manifest.default_locale === "en", "default_locale must be en");
  assert(Array.isArray(manifest.permissions), "permissions must be a list");
});

await check("manifest: permission allowlist (minimal)", () => {
  const manifest = readJson("manifest.json");
  const allowed = new Set(["activeTab", "tabCapture", "storage", "downloads", "unlimitedStorage"]);
  const unexpected = manifest.permissions.filter((p) => !allowed.has(p));
  assert(unexpected.length === 0, `unexpected permissions: ${unexpected.join(", ")}`);
  assert(!manifest.permissions.includes("tabs"), "tabs permission must not be requested");
  assert(!manifest.host_permissions, "host_permissions must not be requested");
  assert(!(manifest.permissions || []).includes("<all_urls>"), "<all_urls> must not be requested");
});

await check("manifest: CSP is minimal and wasm-ready", () => {
  const csp = readJson("manifest.json").content_security_policy?.extension_pages;
  assert(csp === "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'", `unexpected CSP: ${csp}`);
});

await check("manifest: referenced files exist", () => {
  const manifest = readJson("manifest.json");
  const refs = [
    manifest.background?.service_worker,
    manifest.action?.default_popup,
    manifest.options_page,
    ...Object.values(manifest.icons || {}),
    ...Object.values(manifest.action?.default_icon || {}),
  ].filter(Boolean);
  for (const ref of refs) {
    assert(existsSync(path.join(root, ref)), `missing file referenced by manifest: ${ref}`);
  }
});

await check("manifest: icons are valid PNGs with correct dimensions", () => {
  const sizes = { 16: 16, 32: 32, 48: 48, 128: 128 };
  for (const [name, expected] of Object.entries(sizes)) {
    const file = `icons/icon${name}.png`;
    const buf = readFileSync(file);
    assert(buf.length > 24 && buf.toString("ascii", 1, 4) === "PNG", `${file} is not a PNG`);
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    assert(width === expected && height === expected, `${file} is ${width}x${height}, expected ${expected}x${expected}`);
  }
});

await check("manifest: version matches package.json", () => {
  assert(readJson("manifest.json").version === readJson("package.json").version, "manifest and package versions differ");
});

// ------------------------------------------------------------------ locales
await check("_locales: valid JSON, parity and non-empty messages", () => {
  const locales = ["en", "fa", "zh"];
  const keySets = locales.map((locale) => {
    const data = readJson(path.join(root, `_locales/${locale}/messages.json`));
    for (const [key, value] of Object.entries(data)) {
      assert(typeof value?.message === "string" && value.message.trim().length > 0, `${locale}: empty message for ${key}`);
    }
    return Object.keys(data).sort();
  });
  assert(keySets[0].length > 0, "no keys in en locale");
  for (let i = 1; i < keySets.length; i++) {
    assert(JSON.stringify(keySets[0]) === JSON.stringify(keySets[i]), `key parity mismatch between en and ${locales[i]}`);
  }
});

// ------------------------------------------------------------------- i18n
await check("i18n module: fa/en/zh dictionaries have identical key sets", async () => {
  const { dictionaryKeys } = await import(pathToFileURL(path.join(root, "common/i18n.js")).href);
  const en = dictionaryKeys("en");
  assert(en.length > 80, `expected a rich dictionary, found ${en.length} keys`);
  assert(JSON.stringify(en) === JSON.stringify(dictionaryKeys("fa")), "fa dictionary keys differ from en");
  assert(JSON.stringify(en) === JSON.stringify(dictionaryKeys("zh")), "zh dictionary keys differ from en");
});

await check("i18n module: translate() interpolation and fallback", async () => {
  const { translate } = await import(pathToFileURL(path.join(root, "common/i18n.js")).href);
  assert(translate("en", "total_recordings", { count: 3 }).includes("3"), "interpolation failed");
  assert(translate("zz", "status_ready") === translate("en", "status_ready"), "fallback language failed");
  assert(translate("en", "unknown_key_xyz") === "unknown_key_xyz", "unknown key must return the key itself");
});

// ------------------------------------------------------------ html/css refs
await check("HTML: every referenced local asset exists", () => {
  const pages = ["popup/popup.html", "recorder/recorder.html", "preview/preview.html", "library/library.html", "options/options.html"];
  for (const page of pages) {
    const html = readFileSync(page, "utf8");
    const refs = [...html.matchAll(/(?:src|href)="([^"#]+)"/g)].map((m) => m[1]);
    for (const ref of refs) {
      if (/^(https?:|data:|mailto:|blob:)/.test(ref)) continue;
      const target = path.resolve(path.dirname(path.join(root, page)), ref.split("?")[0]);
      assert(existsSync(target), `${page}: missing ${ref}`);
    }
  }
});

await check("CSS: every url() reference exists and is local", () => {
  const cssFiles = ["popup/popup.css", "recorder/recorder.css", "preview/preview.css", "library/library.css", "options/options.css"];
  for (const css of cssFiles) {
    const text = readFileSync(css, "utf8");
    for (const match of text.matchAll(/url\(['"]?([^'")]+)['"]?\)/g)) {
      const ref = match[1];
      if (/^(https?:|data:)/.test(ref)) throw new Error(`${css}: remote url() reference ${ref} (must be local, no CDN)`);
      const target = path.resolve(path.dirname(path.join(root, css)), ref);
      assert(existsSync(target), `${css}: missing ${ref}`);
    }
  }
});

// ------------------------------------------------------------------ syntax
await check("syntax: node --check passes for every JS file", () => {
  const jsFiles = ["background.js", ...walk("common"), ...walk("popup"), ...walk("recorder"), ...walk("preview"), ...walk("library"), ...walk("options"), ...walk("assets/convert")];
  assert(jsFiles.length >= 10, `suspiciously few JS files: ${jsFiles.length}`);
  for (const file of jsFiles) {
    const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
    assert(result.status === 0, `${file}: ${result.stderr}`);
  }
});

function walk(dir) {
  return readdirSync(path.join(root, dir), { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith(".js"))
    .map((e) => `${dir}/${e.name}`);
}

// ------------------------------------------------------------------ secrets
await check("security: no secrets committed", () => {
  const patterns = [/github_pat_[A-Za-z0-9_]{20,}/, /ghp_[A-Za-z0-9]{20,}/, /AKIA[0-9A-Z]{16}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /sk-[A-Za-z0-9]{20,}/, /api[_-]?key\s*[:=]\s*['"][A-Za-z0-9]{16,}/i];
  const files = ["manifest.json", "background.js", ...walk("common"), ...walk("popup"), ...walk("recorder"), ...walk("preview"), ...walk("library"), ...walk("options"), ...walk("scripts"), "package.json", "README.md"];
  for (const file of files) {
    if (!existsSync(path.join(root, file))) continue;
    const text = readFileSync(file, "utf8");
    for (const pattern of patterns) {
      assert(!pattern.test(text), `${file}: potential secret matched ${pattern}`);
    }
  }
});

await check("security: no remote script/style origins in extension pages", () => {
  const pages = ["popup/popup.html", "recorder/recorder.html", "preview/preview.html", "library/library.html", "options/options.html"];
  for (const page of pages) {
    const html = readFileSync(page, "utf8");
    assert(!/src="https?:\/\//.test(html), `${page}: remote script tag found`);
    assert(!/href="https?:\/\/[^"]*\.(css|woff2?|js)/.test(html), `${page}: remote asset link found`);
  }
});

// ------------------------------------------------------- vendored ffmpeg
await check("build: vendored ffmpeg assets complete and consistent", () => {
  const manifestPath = "assets/ffmpeg/manifest.json";
  if (!existsSync(manifestPath)) throw new Error("assets/ffmpeg/manifest.json missing - run npm run vendor:ffmpeg");
  const manifest = readJson(manifestPath);
  assert(manifest.core?.threading === "single-threaded", "expected the pinned single-threaded core");
  for (const entry of manifest.files) {
    const target = path.join(root, entry.file);
    assert(existsSync(target), `vendored file missing: ${entry.file}`);
    assert(statSync(target).size === entry.size, `${entry.file} size drift (rebuild required)`);
  }
  const ffmpegEntry = readFileSync("assets/ffmpeg/ffmpeg.js", "utf8");
  assert(ffmpegEntry.includes("FFmpegWASM"), "ffmpeg.js is not the UMD build (FFmpegWASM global missing)");
});

// ------------------------------------------------------------------ summary
const failed = results.filter((r) => !r.ok);
for (const result of results) {
  console.log(`${result.ok ? "PASS" : "FAIL"}  ${result.name}${result.ok ? "" : `  -> ${result.detail}`}`);
}
console.log(`\nStatic checks: ${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
