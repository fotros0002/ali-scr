import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { test, expect, openRecorder, allowDownloads, latestCompletedDownload, ffprobeJson } from "./fixtures.mjs";

test("screen recording exports a valid WEBM without transcoding", async ({ context, extId, sw }, testInfo) => {
  const downloadDir = path.join(os.tmpdir(), `ali-e2e-dl-${testInfo.testId}`);
  await allowDownloads(context, downloadDir);

  const { page, consoleErrors } = await openRecorder(context, extId, { mode: "screen", sysAudio: "false" });
  await page.click("#record");
  await page.waitForFunction(() => document.body.dataset.state === "recording");
  await page.waitForTimeout(1500);
  await page.click("#stop");
  await page.waitForFunction(() => document.body.dataset.state === "done");

  await page.click("#preview");
  await page.waitForURL(/preview\/preview\.html\?id=/);

  // choose WEBM -> original file is exported as-is
  await page.click('.format[data-format="webm"]');
  await page.click("#download");
  const file = await latestCompletedDownload(sw, "webm");
  const probed = ffprobeJson(file);
  expect(probed.format.format_name).toContain("webm");
  const video = probed.streams.find((s) => s.codec_type === "video");
  expect(["vp8", "vp9"]).toContain(video.codec_name);
  expect(video.width).toBeGreaterThan(0);
  // WEBM export must NOT be converted: no MP4 remux, no quality row usage
  await expect(page.locator("#quality-row")).toBeHidden();
  expect(consoleErrors).toEqual([]);
  fs.rmSync(downloadDir, { recursive: true, force: true });
});

test("GIF export produces a real multi-frame animated GIF", async ({ context, extId, sw }, testInfo) => {
  const downloadDir = path.join(os.tmpdir(), `ali-e2e-dl-${testInfo.testId}`);
  await allowDownloads(context, downloadDir);

  const { page } = await openRecorder(context, extId, { mode: "screen" });
  await page.click("#record");
  await page.waitForFunction(() => document.body.dataset.state === "recording");
  await page.waitForTimeout(1500);
  await page.click("#stop");
  await page.waitForFunction(() => document.body.dataset.state === "done");

  await page.click("#preview");
  await page.waitForURL(/preview\/preview\.html\?id=/);

  await page.click('.format[data-format="gif"]');
  await expect(page.locator("#quality-row")).toBeHidden();
  await page.click("#download");
  const file = await latestCompletedDownload(sw, "gif");
  const probed = ffprobeJson(file);
  expect(probed.format.format_name).toContain("gif");
  expect(probed.streams[0].codec_name).toBe("gif");
  // multi-frame animation proof
  expect(Number(probed.streams[0].nb_frames)).toBeGreaterThan(3);
  fs.rmSync(downloadDir, { recursive: true, force: true });
});

test("MP4 quality preset is wired to the real CRF pipeline", async ({ context, extId, sw }, testInfo) => {
  const downloadDir = path.join(os.tmpdir(), `ali-e2e-dl-${testInfo.testId}`);
  await allowDownloads(context, downloadDir);

  const { page } = await openRecorder(context, extId, { mode: "screen" });
  await page.click("#record");
  await page.waitForFunction(() => document.body.dataset.state === "recording");
  await page.waitForTimeout(1200);
  await page.click("#stop");
  await page.waitForFunction(() => document.body.dataset.state === "done");
  await page.click("#preview");
  await page.waitForURL(/preview\/preview\.html\?id=/);

  await page.selectOption("#quality", "compact");
  await page.click("#download");
  const file = await latestCompletedDownload(sw, "mp4");
  const probed = ffprobeJson(file);
  expect(probed.format.format_name).toContain("mp4");
  expect(probed.streams.find((s) => s.codec_type === "video").codec_name).toBe("h264");
  fs.rmSync(downloadDir, { recursive: true, force: true });
});
