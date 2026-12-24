import { test, expect, openRecorder, openPage } from "./fixtures.mjs";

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
