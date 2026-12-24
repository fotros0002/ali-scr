import { applyI18n, loadLanguage, saveLanguage, setLanguage } from "../common/i18n.js";
import { clearAllRecordings, estimateUsage } from "../common/storage.js";
import { formatBytes } from "../common/utils.js";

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

function readDefaults() {
  return { mic: $("#mic").checked, sysAudio: $("#sysAudio").checked };
}

async function refreshUsage() {
  const { usage } = await estimateUsage();
  $("#usage").textContent = formatBytes(usage);
}

async function init() {
  lang = await loadLanguage();
  applyI18n(lang);
  $("#lang").value = lang;

  const stored = await chrome.storage.local.get(["defaults", "keepAudioAudible"]);
  $("#mic").checked = stored.defaults?.mic !== false;
  $("#sysAudio").checked = stored.defaults?.sysAudio !== false;
  $("#keepAudible").checked = stored.keepAudioAudible !== false;

  $("#lang").addEventListener("change", async () => {
    lang = $("#lang").value;
    await saveLanguage(lang);
    applyI18n(lang);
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
}

init();
