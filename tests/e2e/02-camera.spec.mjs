import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { test, expect, openRecorder, allowDownloads, latestCompletedDownload, inspectMp4 } from "./fixtures.mjs";

const readBadge = (sw) =>
  sw.evaluate(
    () =>
      new Promise((resolve) => {
        chrome.action.getBadgeText({}, (text) => {
          chrome.action.getTitle({}, (title) => resolve({ text, title }));
        });
      })
  );

test("camera recording saves, shows a badge timer, previews and downloads a real H.264 MP4", async ({ context, extId, sw }, testInfo) => {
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

  // toolbar badge shows the compact elapsed time and the tooltip the full time
  const badge = await readBadge(sw);
  expect(badge.text).toMatch(/^\d+:\d{2}$/);
  expect(badge.text).not.toBe("0:00");
  expect(badge.title).toMatch(/\d{2}:\d{2}/);

  // stop -> saving -> done
  await page.click("#stop");
  await page.waitForFunction(() => document.body.dataset.state === "done");
  const recordingId = await page.evaluate(() => window.__recorder.lastId);
  expect(recordingId).toBeTruthy();
  await expect(page.locator("#result")).toBeVisible();
  await expect(page.locator("#duration")).toContainText("Size");

  // badge is cleared once recording stops
  await expect.poll(async () => (await readBadge(sw)).text).toBe("");
  expect((await readBadge(sw)).title).toBe("");

  // tracks were released after stop
  expect(await page.evaluate(() => window.__recorder.streamTracks)).toBeNull();

  // preview opens with the saved MP4 recording and no conversion controls
  await page.click("#preview");
  await page.waitForURL(/preview\/preview\.html\?id=/);
  await expect(page.locator(".format")).toHaveCount(0);
  await expect(page.locator("#quality")).toHaveCount(0);
  await expect(page.locator("#progress-wrap")).toHaveCount(0);
  const meta = await page.evaluate(() => window.__preview.meta);
  expect(meta.durationMs).toBeGreaterThan(1000);
  expect(meta.size).toBeGreaterThan(10_000);
  expect(await page.evaluate(() => window.__preview.mime)).toContain("video/mp4");

  // direct download of the recorded MP4 (no conversion step)
  await page.click("#download");
  const file = await latestCompletedDownload(sw, "mp4");
  const info = inspectMp4(file);
  expect(info.isMp4).toBe(true);
  expect(info.hasAvc1).toBe(true); // H.264 video
  expect(info.hasMp4a).toBe(true); // AAC audio (fake mic device)
  expect(info.hasMoov).toBe(true);
  expect(info.hasMdat).toBe(true);
  expect(info.size).toBeGreaterThan(10_000);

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

test("reload during recording warns, clears the badge and does not corrupt the library", async ({ context, extId, sw }) => {
  const { page } = await openRecorder(context, extId, { mode: "camera" });
  await page.click("#record");
  await page.waitForFunction(() => document.body.dataset.state === "recording");
  await expect.poll(async () => (await readBadge(sw)).text).not.toBe("");

  // reload triggers beforeunload warning; accept to proceed
  page.once("dialog", (dialog) => dialog.accept());
  await page.reload();
  await page.waitForFunction(() => document.body.dataset.state === "idle");
  await expect.poll(async () => (await readBadge(sw)).text).toBe("");

  const library = await context.newPage();
  await library.goto(`chrome-extension://${extId}/library/library.html`);
  await library.waitForFunction(() => window.__library);
  await library.waitForTimeout(300);
  expect(await library.evaluate(() => window.__library.count)).toBe(0);
});
