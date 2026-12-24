import { test, expect, openRecorder, openPage, REPO_ROOT } from "./fixtures.mjs";
import { chromium as pwChromium } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

test("denied camera permission surfaces a localized error and stays idle", async ({ strictContext, extId }) => {
  const { page } = await openRecorder(strictContext, extId, { mode: "camera" });
  await page.click("#record");
  await page.waitForFunction(() => document.body.dataset.state === "idle", undefined, { timeout: 20000 });
  await expect(page.locator("#error")).toBeVisible();
  const text = await page.locator("#error").textContent();
  expect(text.toLowerCase()).toMatch(/permission|denied/);
  // no partial recording was stored
  const { page: library } = await openPage(strictContext, extId, "library/library.html");
  await expect(library.locator("#empty")).toBeVisible();
});

test("the ended-track handler saves the partial recording", async ({ context, extId }) => {
  // The recorder listens for the video track's "ended" event, which Chrome
  // fires when the user presses "Stop sharing" in the browser indicator.
  // Chromium does NOT fire "ended" for page-initiated track.stop(), so the
  // event is dispatched synthetically here: this exercises the recorder's
  // handler, partial save and notice. The real browser-side event itself is
  // covered by the manual checklist (see docs/TESTING.md).
  const { page } = await openRecorder(context, extId, { mode: "screen" });
  await page.click("#record");
  await page.waitForFunction(() => document.body.dataset.state === "recording");
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const videoTrack = document.querySelector("#live").srcObject.getVideoTracks()[0];
    videoTrack.dispatchEvent(new Event("ended"));
  });
  await page.waitForFunction(() => document.body.dataset.state === "done", undefined, { timeout: 20000 });
  await expect(page.locator("#notice")).toBeVisible(); // "source stopped sharing" notice
  const recordingId = await page.evaluate(() => window.__recorder.lastId);
  expect(recordingId).toBeTruthy();
});

test("missing FFmpeg engine shows an actionable error instead of crashing", async ({}, testInfo) => {
  // Dedicated context whose assets/ffmpeg/** requests are blocked -> the
  // preview page loads without FFmpegWASM, exactly like an unbuilt clone.
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), "ali-e2e-noengine-"));
  const context = await pwChromium.launchPersistentContext(profileDir, {
    headless: false,
    viewport: { width: 1280, height: 800 },
    ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
      : {}),
    ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
    args: [
      "--no-first-run",
      "--disable-gpu",
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
      "--autoplay-policy=no-user-gesture-required",
      `--disable-extensions-except=${REPO_ROOT}`,
      `--load-extension=${REPO_ROOT}`,
    ],
  });
  await context.route("**/assets/ffmpeg/**", (route) => route.abort());
  try {
    let sw = context.serviceWorkers().find((w) => w.url().includes("background.js"));
    if (!sw) sw = await context.waitForEvent("serviceworker", { timeout: 20000 });
    const extId = new URL(sw.url()).host;

    // record a quick camera clip, then try to export MP4 from the preview
    const { page, consoleErrors } = await openRecorder(context, extId, { mode: "camera" });
    await page.click("#record");
    await page.waitForFunction(() => document.body.dataset.state === "recording");
    await page.waitForTimeout(800);
    await page.click("#stop");
    await page.waitForFunction(() => document.body.dataset.state === "done");
    await page.click("#preview");
    await page.waitForURL(/preview\/preview\.html\?id=/);
    await page.click("#download");
    await expect(page.locator("#error")).toBeVisible();
    const errorText = await page.locator("#error").textContent();
    expect(errorText).toMatch(/FFmpeg|engine/i);

    // the recording itself is still intact in the library (non-destructive failure)
    const { page: library } = await openPage(context, extId, "library/library.html");
    await expect(library.locator(".item")).toHaveCount(1);
  } finally {
    await context.close();
    fs.rmSync(profileDir, { recursive: true, force: true });
  }
});
