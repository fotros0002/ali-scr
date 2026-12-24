import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { test, expect, openRecorder, allowDownloads, latestCompletedDownload, inspectMp4 } from "./fixtures.mjs";

test("screen recording records and downloads a direct MP4 (H.264) without conversion", async ({ context, extId, sw }, testInfo) => {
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

  // preview has no format/quality/conversion UI
  await expect(page.locator(".format")).toHaveCount(0);
  await expect(page.locator("#quality")).toHaveCount(0);
  await expect(page.locator("#progress-wrap")).toHaveCount(0);
  await expect(page.locator("#download")).toContainText("MP4");
  const meta = await page.evaluate(() => window.__preview.meta);
  expect(meta.durationMs).toBeGreaterThan(1000);

  await page.click("#download");
  const file = await latestCompletedDownload(sw, "mp4");
  const info = inspectMp4(file);
  expect(info.isMp4).toBe(true);
  expect(info.hasAvc1).toBe(true); // H.264 video
  expect(info.hasMoov).toBe(true);
  expect(info.hasMdat).toBe(true);
  expect(info.size).toBeGreaterThan(1000);
  expect(consoleErrors).toEqual([]);
  fs.rmSync(downloadDir, { recursive: true, force: true });
});

test("preview downloads the stored MP4 bytes unchanged (no conversion step)", async ({ context, extId, sw }, testInfo) => {
  const downloadDir = path.join(os.tmpdir(), `ali-e2e-dl-${testInfo.testId}`);
  await allowDownloads(context, downloadDir);

  const { page, consoleErrors } = await openRecorder(context, extId, { mode: "screen", sysAudio: "false" });
  await page.click("#record");
  await page.waitForFunction(() => document.body.dataset.state === "recording");
  await page.waitForTimeout(1200);
  await page.click("#stop");
  await page.waitForFunction(() => document.body.dataset.state === "done");
  await page.click("#preview");
  await page.waitForURL(/preview\/preview\.html\?id=/);
  await page.waitForFunction(() => window.__preview?.meta);

  const meta = await page.evaluate(() => window.__preview.meta);
  await page.click("#download");
  const file = await latestCompletedDownload(sw, "mp4");

  // Same byte size as the stored blob proves that no conversion/remux happened.
  // (Playwright's CDP download handler saves files under a GUID name, so the
  // file name itself is covered by the integration tests instead.)
  expect(fs.statSync(file).size).toBe(meta.size);
  expect(path.basename(file).endsWith(".mp4")).toBe(true);
  expect(inspectMp4(file).hasAvc1).toBe(true);
  expect(consoleErrors).toEqual([]);
  fs.rmSync(downloadDir, { recursive: true, force: true });
});
