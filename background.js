/**
 * MV3 service worker.
 *
 * Responsibilities: open the recorder tab, broker tab-capture stream IDs,
 * hand the popup-acquired stream ID to the recorder tab, show the recording
 * timer on the action badge, and drive chrome.downloads for local files.
 *
 * Security: messages from other extensions/origins are ignored, blob: URLs
 * are only accepted for this extension's own origin, and filenames are
 * sanitized before they reach the download system.
 *
 * The router is dependency-injected (createMessageRouter) so integration
 * tests can exercise it with a fake chrome environment; the real chrome
 * listener is only registered inside a real extension runtime.
 */
import { validateMessage, sanitizeFilename } from "./common/utils.js";

const BADGE_BACKGROUND = "#e5484d";
const BADGE_TEXT_COLOR = "#ffffff";

function safeRespond(sendResponse, payload) {
  try {
    sendResponse(payload);
  } catch {
    /* The page may have closed before the response arrived. */
  }
}

export function createMessageRouter(env) {
  const { runtime, tabs, tabCapture, downloads, storage, action } = env;
  let badgeTabId = null;

  /** Apply or clear the action badge; badge APIs are best-effort. */
  function applyBadge(text, title) {
    try {
      action?.setBadgeText?.({ text });
      if (text) {
        action?.setBadgeBackgroundColor?.({ color: BADGE_BACKGROUND });
        action?.setBadgeTextColor?.({ color: BADGE_TEXT_COLOR });
      }
      action?.setTitle?.({ title: title || "" });
    } catch {
      /* Badge updates must never break recording or messaging. */
    }
  }

  function route(message, sender, sendResponse) {
    if (sender?.id !== runtime.id) return false; // ignore foreign senders
    const valid = validateMessage(message);
    if (!valid) {
      safeRespond(sendResponse, { ok: false, error: "INVALID_MESSAGE" });
      return false;
    }

    if (valid.type === "OPEN_RECORDER") {
      const params = new URLSearchParams({
        mode: valid.mode,
        mic: String(valid.mic !== false),
        sysAudio: String(valid.sysAudio !== false),
      });
      tabs
        .create({ url: runtime.getURL(`recorder/recorder.html?${params}`) })
        .then((tab) => safeRespond(sendResponse, { ok: true, tabId: tab.id }))
        .catch((error) => safeRespond(sendResponse, { ok: false, error: error?.message || "TABS_CREATE_FAILED" }));
      return true;
    }

    if (valid.type === "GET_TAB_STREAM_ID") {
      try {
        tabCapture.getMediaStreamId({ targetTabId: valid.tabId }, (streamId) => {
          const error = env.lastError?.();
          if (error) {
            safeRespond(sendResponse, { ok: false, error: error.message || "TAB_CAPTURE_FAILED" });
          } else {
            safeRespond(sendResponse, { ok: true, streamId });
          }
        });
      } catch (error) {
        safeRespond(sendResponse, { ok: false, error: error?.message || "TAB_CAPTURE_FAILED" });
      }
      return true;
    }

    if (valid.type === "CLAIM_TAB_STREAM") {
      // Hands the popup-acquired stream ID to the recorder tab that claims it.
      const key = `tabStream:${sender?.tab?.id ?? ""}`;
      storage.session
        .get(key)
        .then((data) => {
          const entry = data?.[key];
          if (!entry) {
            safeRespond(sendResponse, { ok: false, error: "NO_TAB_STREAM" });
            return;
          }
          storage.session.remove(key).catch(() => {});
          safeRespond(sendResponse, entry);
        })
        .catch(() => safeRespond(sendResponse, { ok: false, error: "SESSION_STORAGE_FAILED" }));
      return true;
    }

    if (valid.type === "GET_SELF_TAB_ID") {
      // Lets an extension page learn its own tab id (used by tests and the
      // tab-capture handoff diagnostics). Returns only the caller's own tab.
      safeRespond(sendResponse, { ok: true, tabId: sender?.tab?.id ?? null });
      return false;
    }

    if (valid.type === "SET_BADGE") {
      badgeTabId = sender?.tab?.id ?? null;
      applyBadge(valid.text, valid.title || "");
      safeRespond(sendResponse, { ok: true });
      return false;
    }

    if (valid.type === "CLEAR_BADGE") {
      badgeTabId = null;
      applyBadge("", "");
      safeRespond(sendResponse, { ok: true });
      return false;
    }

    if (valid.type === "DOWNLOAD_URL") {
      const allowedPrefix = `blob:chrome-extension://${runtime.id}/`;
      if (!valid.url.startsWith(allowedPrefix)) {
        safeRespond(sendResponse, { ok: false, error: "URL_NOT_ALLOWED" });
        return false;
      }
      const extensionMatch = valid.filename.match(/\.[a-z0-9]{1,5}$/i);
      const filename = `${sanitizeFilename(valid.filename.replace(/\.[a-z0-9]{1,5}$/i, ""))}${extensionMatch?.[0] || ".mp4"}`;
      downloads
        .download({
          url: valid.url,
          filename,
          saveAs: valid.saveAs === true,
          conflictAction: "uniquify",
        })
        .then((downloadId) => safeRespond(sendResponse, { ok: true, downloadId }))
        .catch((error) => safeRespond(sendResponse, { ok: false, error: error?.message || "DOWNLOAD_FAILED" }));
      return true;
    }

    return false;
  }

  /** Clear the badge when the recorder tab that owns it is closed. */
  function handleTabRemoved(tabId) {
    if (badgeTabId != null && tabId === badgeTabId) {
      badgeTabId = null;
      applyBadge("", "");
    }
  }

  return { route, handleTabRemoved };
}

// Real runtime registration (skipped in Node test environment).
if (typeof chrome !== "undefined" && chrome?.runtime?.onMessage) {
  const env = {
    runtime: chrome.runtime,
    tabs: chrome.tabs,
    tabCapture: chrome.tabCapture,
    downloads: chrome.downloads,
    storage: chrome.storage,
    action: chrome.action,
    lastError: () => chrome.runtime.lastError,
  };
  const router = createMessageRouter(env);
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => router.route(message, sender, sendResponse));
  chrome.tabs.onRemoved?.addListener((tabId) => router.handleTabRemoved(tabId));
}
