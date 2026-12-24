import { applyI18n, loadLanguage, saveLanguage, setLanguage } from "../common/i18n.js";
import { clearAllRecordings, estimateUsage } from "../common/storage.js";
import { DEFAULT_FORMAT, DEFAULT_MP4_QUALITY, FORMATS, MP4_QUALITY, formatBytes, isFormat } from "../common/utils.js";
import { isEngineInstalled } from "../assets/convert/convert.js";

const $ = (sel) => document.querySelector(sel);

let lang = "en";
let savedTimer = null;

function t(key, params) {
  return setLanguage(lang).t(key, params);
}

function flashSaved() {
  $("#saved").classList.remove("hidden");
  clearTimeout(savedTimer);
  savedTimer = setTimeout(() => $("#saved").classList.add("hidden"), 1800);
}

function persist(patch) {
  chrome.storage.local.set(patch).catch(() => {});
  flashSaved();
}

async function init() {
  lang = await loadLanguage();
  applyI18n(lang);
  $("#lang").value = lang;

  const stored = await chrome.storage.local.get(["defaultFormat", "defaultQuality", "defaults", "keepAudioAudible"]);
  $("#format").value = isFormat(stored.defaultFormat) ? stored.defaultFormat : DEFAULT_FORMAT;
  $("#quality").value = stored.defaultQuality in MP4_QUALITY ? stored.defaultQuality : DEFAULT_MP4_QUALITY;
  $("#mic").checked = stored.defaults?.mic !== false;
  $("#sysAudio").checked = stored.defaults?.sysAudio !== false;
  $("#keepAudible").checked = stored.keepAudioAudible !== false;

  $("#lang").addEventListener("change", async () => {
    lang = $("#lang").value;
    await saveLanguage(lang);
    applyI18n(lang);
  });
  $("#format").addEventListener("change", () => {
    if (FORMATS.includes($("#format").value)) persist({ defaultFormat: $("#format").value });
  });
  $("#quality").addEventListener("change", () => {
    if ($("#quality").value in MP4_QUALITY) persist({ defaultQuality: $("#quality").value });
  });
  $("#mic").addEventListener("change", () => persist({ defaults: readDefaults() }));
  $("#sysAudio").addEventListener("change", () => persist({ defaults: readDefaults() }));
  $("#keepAudible").addEventListener("change", () => persist({ keepAudioAudible: $("#keepAudible").checked }));

  $("#clear-all").addEventListener("click", async () => {
    if (!confirm(t("clear_all_confirm"))) return;
    await clearAllRecordings();
    await refreshUsage();
    flashSaved();
  });

  await refreshUsage();

  // Engine status: probe the vendored manifest bundled with this build.
  const installed = await isEngineInstalled();
  $("#engine-status").textContent = installed ? t("engine_ok") : t("engine_missing");
}

function readDefaults() {
  return { mic: $("#mic").checked, sysAudio: $("#sysAudio").checked };
}

async function refreshUsage() {
  const { usage } = await estimateUsage();
  $("#usage").textContent = formatBytes(usage);
}

init();
