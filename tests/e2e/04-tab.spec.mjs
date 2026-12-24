import { test, expect, openPage, openRecorder } from "./fixtures.mjs";

test("tab stream handoff via storage.session works end-to-end in the real browser", async ({ context, extId, sw }) => {
  // Open the recorder page like the background worker would after a popup click.
  const { page } = await openRecorder(context, extId, { mode: "tab" });

  // Learn the recorder tab's real id through the background router.
  const self = await page.evaluate(
    () =>
      new Promise((resolve) => {
        chrome.runtime.sendMessage({ type: "GET_SELF_TAB_ID" }, (response) => {
          resolve({ tabId: response?.tabId, lastError: chrome.runtime.lastError?.message ?? null });
        });
      })
  );
  expect(self.lastError).toBeNull();
  expect(self.tabId).toBeGreaterThan(0);

  // Simulate the popup minting and storing a stream id for this recorder tab.
  await sw.evaluate(async (tabId) => {
    await chrome.storage.session.set({
      [`tabStream:${tabId}`]: { ok: true, streamId: "e2e-handoff-stream-id" },
    });
  }, self.tabId);

  // The recorder claims the handoff exactly as it does when the user presses Start.
  const claim = await page.evaluate(
    () =>
      new Promise((resolve) => {
        chrome.runtime.sendMessage({ type: "CLAIM_TAB_STREAM" }, (response) => {
          resolve({ response, lastError: chrome.runtime.lastError?.message ?? null });
        });
      })
  );
  expect(claim.lastError).toBeNull();
  expect(claim.response).toEqual({ ok: true, streamId: "e2e-handoff-stream-id" });

  // The handoff is one-time: a second claim finds nothing.
  const second = await page.evaluate(
    () =>
      new Promise((resolve) => {
        chrome.runtime.sendMessage({ type: "CLAIM_TAB_STREAM" }, (response) => resolve(response));
      })
  );
  expect(second).toEqual({ ok: false, error: "NO_TAB_STREAM" });

  // A stored failure entry passes through so the recorder can show why.
  await sw.evaluate(async (tabId) => {
    await chrome.storage.session.set({
      [`tabStream:${tabId}`]: { ok: false, error: "TAB_CAPTURE_FAILED" },
    });
  }, self.tabId);
  const failed = await page.evaluate(
    () =>
      new Promise((resolve) => {
        chrome.runtime.sendMessage({ type: "CLAIM_TAB_STREAM" }, (response) => resolve(response));
      })
  );
  expect(failed).toEqual({ ok: false, error: "TAB_CAPTURE_FAILED" });
});

test("recorder opened without a popup handoff shows a clear tab-capture error", async ({ context, extId }) => {
  // No toolbar invocation happens in automation, so minting a stream id for a
  // content tab is rejected by Chrome itself - the recorder must explain it.
  const { page } = await openRecorder(context, extId, { mode: "tab", tab: "12345" });
  await page.click("#record");
  await page.waitForFunction(() => document.body.dataset.state === "idle", undefined, { timeout: 20000 });
  await expect(page.locator("#error")).toBeVisible();
  const errorText = await page.locator("#error").textContent();
  expect(errorText.length).toBeGreaterThan(10);
});
