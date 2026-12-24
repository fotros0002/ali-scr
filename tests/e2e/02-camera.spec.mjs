import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { test, expect, openRecorder, allowDownloads, latestCompletedDownload, ffprobeJson } from "./fixtures.mjs";

test("camera recording saves, previews and exports a real H.264 MP4", async ({ context, extId, sw }, testInfo) => {
  const downloadDir = path.join(os.tmpdir(), `ali-e2e-dl-${testInfo.testId}`);
  await allowDownloads(context, downloadDir);

  const { page, consoleErrors } = await openRecorder(context, extId, { mode: "camera", mic: "true" });
  await page.click("#record");
  await page.waitForFunction(() => document.body.dataset.state === "recording");

  // live preview is attached and the timer ticks
  const tracks = await page.evaluate(() => window.__recorder.streamTracks);
  expect(tracks.video).toBeGreaterThan(0);
  await page.waitForTimeout(1600);
  const timer = await page.locator("#timer").textContent();
  expect(timer).not.toBe("00:00");

  // stop -> saving -> done
  await page.click("#stop");
  await page.waitForFunction(() => document.body.dataset.state === "done");
  const recordingId = await page.evaluate(() => window.__recorder.lastId);
  expect(recordingId).toBeTruthy();
  await expect(page.locator("#result")).toBeVisible();
  await expect(page.locator("#duration")).toContainText("Size");

  // tracks were released after stop
  expect(await page.evaluate(() => window.__recorder.streamTracks)).toBeNull();

  // preview opens with the saved recording; MP4 is the default format
  await page.click("#preview");
  await page.waitForURL(/preview\/preview\.html\?id=/);
  await expect(page.locator(".format.active")).toHaveAttribute("data-format", "mp4");
  const meta = await page.evaluate(() => window.__preview.meta);
  expect(meta.durationMs).toBeGreaterThan(1000);
  expect(meta.size).toBeGreaterThan(10_000);

  // export MP4 with real conversion and download it
  await page.click("#download");
  await expect(page.locator("#progress-wrap")).toBeVisible();
  const file = await latestCompletedDownload(sw, "mp4");
  const probed = ffprobeJson(file);
  const mp4Streams = probed.streams.filter((s) => s.codec_type === "video");
  expect(probed.format.format_name).toContain("mp4");
  expect(mp4Streams[0].codec_name).toBe("h264");
  const audio = probed.streams.find((s) => s.codec_type === "audio");
  expect(audio?.codec_name).toBe("aac");
  expect(Number(probed.format.duration)).toBeGreaterThan(1);

  // download filename derives from the recording name
  const items = await sw.evaluate(
    () =>
      new Promise((resolve) => {
        chrome.downloads.search({ orderBy: ["-startTime"], limit: 1 }, resolve);
      })
  );
  expect(items[0].filename.endsWith(".mp4")).toBe(true);

  expect(consoleErrors).toEqual([]);
  fs.rmSync(downloadDir, { recursive: true, force: true });
});

test("double click on start does not create concurrent recordings", async ({ context, extId }) => {
  const { page } = await openRecorder(context, extId, { mode: "camera" });
  await page.click("#record");
  await page.click("#record", { force: true }); // must be ignored by the state machine
  await page.waitForFunction(() => document.body.dataset.state === "recording");
  await page.waitForTimeout(600);
  await page.click("#stop");
  await page.waitForFunction(() => document.body.dataset.state === "done");
  // exactly one recording saved in the library
  const library = await context.newPage();
  await library.goto(`chrome-extension://${extId}/library/library.html`);
  await library.waitForFunction(() => window.__library);
  await library.waitForTimeout(300);
  expect(await library.evaluate(() => window.__library.count)).toBe(1);
});

test("reload during recording warns and does not corrupt the library", async ({ context, extId }) => {
  const { page } = await openRecorder(context, extId, { mode: "camera" });
  await page.click("#record");
  await page.waitForFunction(() => document.body.dataset.state === "recording");

  // reload triggers beforeunload warning; accept to proceed
  page.once("dialog", (dialog) => dialog.accept());
  await page.reload();
  await page.waitForFunction(() => document.body.dataset.state === "idle");

  const library = await context.newPage();
  await library.goto(`chrome-extension://${extId}/library/library.html`);
  await library.waitForFunction(() => window.__library);
  await library.waitForTimeout(300);
  expect(await library.evaluate(() => window.__library.count)).toBe(0);
});
