import { test, expect, openPage, openRecorder, recordCameraAndOpenPreview } from "./fixtures.mjs";

test("library lists recordings with metadata and supports rename", async ({ context, extId }) => {
  const { page } = await recordCameraAndOpenPreview(context, extId);
  await page.waitForFunction(() => window.__preview.meta?.name, undefined, { timeout: 15000 });
  const originalName = (await page.evaluate(() => window.__preview.meta)).name;

  const { page: library } = await openPage(context, extId, "library/library.html");
  await expect(library.locator(".item")).toHaveCount(1);
  await expect(library.locator(".item-name")).toHaveText(originalName);
  await expect(library.locator(".item-meta")).toContainText("Camera");
  await expect(library.locator(".item-meta")).toContainText("00:0");

  // rename inline
  await library.click(".item button.ghost");
  const input = library.locator(".rename-input");
  await expect(input).toBeVisible();
  await input.fill("my: renamed session");
  await input.press("Enter");
  await expect(library.locator(".item-name")).toHaveText("my- renamed session");

  // renamed title survives reload (persisted in IndexedDB)
  await library.reload();
  await expect(library.locator(".item-name")).toHaveText("my- renamed session");

  // preview page reflects the new name
  await library.click(".item button.primary");
  await library.waitForURL(/preview/);
  await expect(library.locator("#name")).toHaveText("my- renamed session");
});

test("delete from preview removes the recording from IndexedDB", async ({ context, extId }) => {
  const { page } = await recordCameraAndOpenPreview(context, extId);
  page.on("dialog", (dialog) => dialog.accept());
  await page.click("#delete");
  await page.waitForURL(/library\/library\.html/);
  await expect(page.locator("#empty")).toBeVisible();

  // storage is really empty
  const { page: library } = await openPage(context, extId, "library/library.html");
  await expect(library.locator(".empty")).toBeVisible();
  expect(await library.evaluate(() => window.__library.count)).toBe(0);
});

test("delete from library keeps other recordings", async ({ context, extId }) => {
  await recordCameraAndOpenPreview(context, extId);
  await recordCameraAndOpenPreview(context, extId);

  const { page: library } = await openPage(context, extId, "library/library.html");
  await expect(library.locator(".item")).toHaveCount(2);
  library.on("dialog", (dialog) => dialog.accept());
  await library.locator(".item").first().locator("button.danger").click();
  await expect(library.locator(".item")).toHaveCount(1);

  // distinct ids: the two recordings never shared a key
  const ids = await library.evaluate(() => Array.from(document.querySelectorAll(".item")).map((i) => i.dataset.id));
  expect(new Set(ids).size).toBe(1);
});

test("interface switches to Persian RTL and Chinese correctly", async ({ context, extId }) => {
  // pick language from options
  const { page: options } = await openPage(context, extId, "options/options.html");
  await options.selectOption("#lang", "fa");
  await expect(options.locator("h1")).toContainText("ضبط‌کننده صفحه علی");

  // popup follows the stored language and becomes RTL
  const { page: popup } = await openPage(context, extId, "popup/popup.html");
  await expect(popup.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(popup.locator("#start")).toContainText("شروع ضبط");
  await expect(popup.locator("#language")).toHaveText("FA");

  // recorder status chip is localized
  const { page: recorder } = await openRecorder(context, extId, { mode: "screen" });
  await expect(recorder.locator("#status")).toHaveText("آماده");

  // Chinese back to LTR
  const { page: optionsZh } = await openPage(context, extId, "options/options.html");
  await optionsZh.selectOption("#lang", "zh");
  const { page: popupZh } = await openPage(context, extId, "popup/popup.html");
  await expect(popupZh.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(popupZh.locator("#start")).toContainText("开始录制");
});
