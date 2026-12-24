import { test as base, chromium, expect } from "@playwright/test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const TAB_FIXTURE_URL = "http://127.0.0.1:8734/tabpage.html";

const BASE_ARGS = [
  "--no-first-run",
  "--disable-gpu",
  "--window-size=1280,800",
  "--autoplay-policy=no-user-gesture-required",
];

/** Fresh browser with the unpacked extension and permissive fake media UI. */
export const test = base.test.extend({
  context: async ({}, use) => {
    const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), "ali-e2e-profile-"));
    const launchOptions = {
      headless: false,
      viewport: { width: 1280, height: 800 },
      ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
        ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
        : {}),
      ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
      args: [
        ...BASE_ARGS,
        `--disable-extensions-except=${REPO_ROOT}`,
        `--load-extension=${REPO_ROOT}`,
        "--use-fake-ui-for-media-stream",
        "--use-fake-device-for-media-stream",
      ],
    };
    const context = await chromium.launchPersistentContext(profileDir, launchOptions);
    await use(context);
    await context.close();
    fs.rmSync(profileDir, { recursive: true, force: true });
  },

  /** Same as `context` but permission prompts are auto-DENIED (no fake UI);
   *  fake devices still exist so we exercise real permission denials. */
  strictContext: async ({}, use) => {
    const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), "ali-e2e-strict-"));
    const strictLaunchOptions = {
      headless: false,
      viewport: { width: 1280, height: 800 },
      ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
        ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
        : {}),
      ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
      args: [
        ...BASE_ARGS,
        `--disable-extensions-except=${REPO_ROOT}`,
        `--load-extension=${REPO_ROOT}`,
        "--use-fake-device-for-media-stream",
        "--deny-permission-prompts",
      ],
    };
    const context = await chromium.launchPersistentContext(profileDir, strictLaunchOptions);
    await use(context);
    await context.close();
    fs.rmSync(profileDir, { recursive: true, force: true });
  },

  sw: async ({ context }, use) => {
    await use(await serviceWorker(context));
  },

  extId: async ({ sw }, use) => {
    await use(new URL(sw.url()).host);
  },
});

async function serviceWorker(context) {
  let sw = context.serviceWorkers().find((w) => w.url().includes("background.js"));
  if (!sw) sw = await context.waitForEvent("serviceworker", { timeout: 20000 });
  return sw;
}

/** Open an extension page and collect console/page errors. */
export async function openPage(context, extId, pagePath, params = {}) {
  const page = await context.newPage();
  const consoleErrors = [];
  page.on("console", (m) => {
    if (m.type() === "error") consoleErrors.push(m.text());
  });
  page.on("pageerror", (e) => consoleErrors.push(`pageerror: ${e.message}`));
  const query = new URLSearchParams(params).toString();
  await page.goto(`chrome-extension://${extId}/${pagePath}${query ? `?${query}` : ""}`);
  return { page, consoleErrors };
}

export async function openRecorder(context, extId, params) {
  const { page, consoleErrors } = await openPage(context, extId, "recorder/recorder.html", params);
  await page.waitForFunction(() => document.body.dataset.state === "idle");
  return { page, consoleErrors };
}

/** Track a download produced through chrome.downloads and return its file path. */
export async function allowDownloads(context, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const browser = context.browser();
  const session = await browser.newBrowserCDPSession();
  await session.send("Browser.setDownloadBehavior", {
    behavior: "allow",
    downloadPath: dir,
    eventsEnabled: true,
  });
  return session;
}

export async function latestCompletedDownload(sw, ext, timeout = 60_000) {
  const read = () =>
    sw.evaluate(
      () =>
        new Promise((resolve) => {
          chrome.downloads.search({ orderBy: ["-startTime"], limit: 10 }, resolve);
        })
    );
  let found = null;
  await expect
    .poll(async () => {
      const items = await read();
      found = items.find((i) => i.filename?.toLowerCase().endsWith(`.${ext}`) && i.state === "complete");
      return found?.filename ?? null;
    }, { timeout })
    .toBeTruthy();
  return found.filename;
}

/**
 * Lightweight MP4 inspector (no external tools). Reads the file bytes and
 * checks the container signature plus H.264/AAC sample-entry fourccs, so the
 * E2E suite works on machines without ffprobe installed.
 */
export function inspectMp4(file) {
  const buf = fs.readFileSync(file);
  const ftyp = buf.length > 12 && buf.toString("latin1", 4, 8) === "ftyp";
  const brand = ftyp ? buf.toString("latin1", 8, 12) : "";
  const text = buf.toString("latin1");
  return {
    size: buf.length,
    ftyp,
    brand,
    isMp4: ftyp && /mp4|isom|iso\d|avc1|M4V|dash/.test(brand),
    hasAvc1: text.includes("avc1"),
    hasMp4a: text.includes("mp4a"),
    hasMoov: text.includes("moov"),
    hasMdat: text.includes("mdat"),
  };
}

/** Run a full camera recording session and open its preview page. */
export async function recordCameraAndOpenPreview(context, extId, { seconds = 1.6 } = {}) {
  const { page, consoleErrors } = await openRecorder(context, extId, { mode: "camera", mic: "true" });
  await page.click("#record");
  await page.waitForFunction(() => document.body.dataset.state === "recording");
  await page.waitForTimeout(seconds * 1000);
  const timer = await page.locator("#timer").textContent();
  await page.click("#stop");
  await page.waitForFunction(() => document.body.dataset.state === "done");
  const recordingId = await page.evaluate(() => window.__recorder.lastId);
  await page.click("#preview");
  await page.waitForURL(/preview\/preview\.html\?id=/);
  return { page, consoleErrors, timer, recordingId };
}

export { expect };
