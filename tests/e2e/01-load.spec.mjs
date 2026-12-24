import { test, expect, openPage } from "./fixtures.mjs";

test("extension loads and every page opens without console errors", async ({ context, extId, sw }) => {
  // MV3 extension id: 32 lowercase letters a-p.
  expect(extId).toMatch(/^[a-p]{32}$/);
  expect(sw.url()).toContain("background.js");

  // Popup
  const { page, consoleErrors } = await openPage(context, extId, "popup/popup.html");
  await expect(page.locator(".mode")).toHaveCount(3);
  await expect(page.locator("#format")).toHaveValue("mp4");
  await expect(page.locator("#start")).toBeEnabled();
  await expect(page.locator("#mic")).toBeChecked();
  await expect(page.locator("footer a")).toHaveCount(2);
  expect(consoleErrors).toEqual([]);

  // Library (empty state)
  const library = await openPage(context, extId, "library/library.html");
  await expect(library.page.locator("#empty")).toBeVisible();
  await expect(library.page.locator("#empty-cta")).toBeEnabled();
  expect(library.consoleErrors).toEqual([]);

  // Options
  const options = await openPage(context, extId, "options/options.html");
  await expect(options.page.locator("#format")).toHaveValue("mp4");
  await expect(options.page.locator("#quality")).toHaveValue("balanced");
  expect(options.consoleErrors).toEqual([]);

  // Preview with an unknown id shows a handled error instead of crashing
  const preview = await openPage(context, extId, "preview/preview.html", { id: "does-not-exist" });
  await expect(preview.page.locator("#error")).toBeVisible();
  expect(preview.consoleErrors).toEqual([]);
});

test("manifest exposes exactly the minimal permission set", async ({ sw }) => {
  const manifest = await sw.evaluate(async () => {
    const response = await fetch(chrome.runtime.getURL("manifest.json"));
    return response.json();
  });
  expect([...manifest.permissions].sort()).toEqual(["activeTab", "downloads", "storage", "tabCapture", "unlimitedStorage"]);
  expect(manifest.host_permissions).toBeUndefined();
  expect(manifest.manifest_version).toBe(3);
  expect(manifest.content_security_policy.extension_pages).toBe("script-src 'self' 'wasm-unsafe-eval'; object-src 'self'");
});
