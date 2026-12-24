import { applyI18n, loadLanguage, saveLanguage, setLanguage } from "../common/i18n.js";
import { DEFAULT_FORMAT, FORMATS, isFormat } from "../common/utils.js";

const LANG_CYCLE = ["fa", "en", "zh"];
const LANG_BADGE = { fa: "FA", en: "EN", zh: "\u4E2D" };

const $ = (sel) => document.querySelector(sel);
let lang = "en";
let mode = "screen";

function show(errorKey, detail) {
  const el = $("#error");
  el.textContent = [setLanguage(lang).t(errorKey), detail].filter(Boolean).join(" ");
  el.classList.remove("hidden");
}

function updateFormatHint() {
  const format = $("#format").value;
  $("#format-hint").innerHTML = setLanguage(lang).t(`format_${format}`);
}

function selectMode(next) {
  mode = next;
  document.querySelectorAll(".mode").forEach((button) => {
    const selected = button.dataset.mode === mode;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-checked", String(selected));
  });
  $("#tab-note").classList.toggle("hidden", mode !== "tab");
}

async function acquireStreamId(targetTabId, consumerTabId) {
  // Primary path: call from the popup itself, which carries the user gesture.
  const direct = await new Promise((resolve) => {
    try {
      chrome.tabCapture.getMediaStreamId({ targetTabId, consumerTabId }, (streamId) => {
        const error = chrome.runtime.lastError;
        resolve(error ? { ok: false, error: error.message } : { ok: true, streamId });
      });
    } catch (error) {
      resolve({ ok: false, error: error?.message || "TAB_CAPTURE_UNAVAILABLE" });
    }
  });
  if (direct.ok) return direct;
  // Fallback: the service worker may still be allowed to mint a stream ID.
  try {
    const viaBackground = await chrome.runtime.sendMessage({ type: "GET_TAB_STREAM_ID", tabId: targetTabId });
    if (viaBackground?.ok) return viaBackground;
    return { ok: false, error: direct.error };
  } catch {
    return { ok: false, error: direct.error };
  }
}

async function startRecording() {
  const startButton = $("#start");
  startButton.disabled = true;
  $("#error").classList.add("hidden");
  try {
    // E2E hook: allow tests to pin the target tab explicitly (the popup page
    // is opened as a normal tab there, so tabs.query would return itself).
    const overrideTabId = Number(new URLSearchParams(location.search).get("targetTabId"));
    const targetTabId = Number.isInteger(overrideTabId) && overrideTabId > 0
      ? overrideTabId
      : (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.id;
    if (mode === "tab" && !targetTabId) {
      show("err_no_tab");
      return;
    }
    const opened = await chrome.runtime.sendMessage({
      type: "OPEN_RECORDER",
      mode,
      mic: $("#mic").checked,
      sysAudio: $("#sysAudio").checked,
    });
    if (!opened?.ok) {
      show("err_open_failed", opened?.error);
      return;
    }
    if (mode === "tab") {
      const stream = await acquireStreamId(targetTabId, opened.tabId);
      await chrome.storage.session.set({
        [`tabStream:${opened.tabId}`]: stream.ok
          ? { ok: true, streamId: stream.streamId }
          : { ok: false, error: stream.error || "TAB_CAPTURE_FAILED" },
      });
    }
    window.close();
  } catch (error) {
    show("err_open_failed", error?.message);
  } finally {
    startButton.disabled = false;
  }
}

async function init() {
  lang = await loadLanguage();
  applyI18n(lang);
  $("#language").textContent = LANG_BADGE[lang];
  $("#language").setAttribute("aria-label", setLanguage(lang).t("nav_settings"));

  const stored = await chrome.storage.local.get(["defaultFormat", "defaults"]);
  const format = isFormat(stored.defaultFormat) ? stored.defaultFormat : DEFAULT_FORMAT;
  $("#format").value = format;
  $("#mic").checked = stored.defaults?.mic !== false;
  $("#sysAudio").checked = stored.defaults?.sysAudio !== false;
  updateFormatHint();

  document.querySelectorAll(".mode").forEach((button) => {
    button.addEventListener("click", () => selectMode(button.dataset.mode));
  });

  $("#format").addEventListener("change", async () => {
    const value = $("#format").value;
    if (!FORMATS.includes(value)) return;
    await chrome.storage.local.set({ defaultFormat: value });
    updateFormatHint();
  });
  $("#mic").addEventListener("change", async () => {
    await chrome.storage.local.set({ defaults: { mic: $("#mic").checked, sysAudio: $("#sysAudio").checked } });
  });
  $("#sysAudio").addEventListener("change", async () => {
    await chrome.storage.local.set({ defaults: { mic: $("#mic").checked, sysAudio: $("#sysAudio").checked } });
  });

  $("#language").addEventListener("click", async () => {
    lang = LANG_CYCLE[(LANG_CYCLE.indexOf(lang) + 1) % LANG_CYCLE.length];
    await saveLanguage(lang);
    applyI18n(lang);
    $("#language").textContent = LANG_BADGE[lang];
    updateFormatHint();
  });

  $("#start").addEventListener("click", startRecording);
}

init();
