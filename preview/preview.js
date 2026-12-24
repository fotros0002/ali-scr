import { convertRecording, terminateConversion } from "../assets/convert/convert.js";
import { applyI18n, loadLanguage, localeTag, setLanguage } from "../common/i18n.js";
import { deleteRecording, getRecording, updateRecording } from "../common/storage.js";
import {
  DEFAULT_FORMAT,
  DEFAULT_MP4_QUALITY,
  FORMATS,
  MP4_QUALITY,
  formatBytes,
  formatDuration,
  formatTimestamp,
  isFormat,
  sanitizeFilename,
} from "../common/utils.js";

const $ = (sel) => document.querySelector(sel);

const id = new URLSearchParams(location.search).get("id");
let lang = "en";
let record = null;
let objectUrl = null;
let format = DEFAULT_FORMAT;
let converting = false;
let abortController = null;

function t(key, params) {
  return setLanguage(lang).t(key, params);
}

function setError(key, detail) {
  const el = $("#error");
  if (!key) {
    el.classList.add("hidden");
    el.textContent = "";
    return;
  }
  el.textContent = [t(key), detail].filter(Boolean).join(" ");
  el.classList.remove("hidden");
}

function renderProgress(ratio) {
  const percent = Math.round((ratio ?? 0) * 100);
  $("#progress-wrap").classList.remove("hidden");
  $("#progress-fill").style.width = `${Math.min(100, percent)}%`;
  $("#progress-text").textContent = t("converting", { percent });
}

function render() {
  const sourceKeys = { screen: "source_screen", tab: "source_tab", camera: "source_camera" };
  $("#name").textContent = record?.name || "-";
  $("#name").title = record?.name || "";
  $("#meta-date").textContent = record ? formatTimestamp(record.createdAt, localeTag(lang)) : "-";
  $("#meta-duration").textContent = record ? formatDuration(record.durationMs || 0) : "-";
  $("#meta-size").textContent = record ? formatBytes(record.size || 0) : "-";
  $("#meta-source").textContent = record ? t(sourceKeys[record.source] || "source_screen") : "-";

  document.querySelectorAll(".format").forEach((button) => {
    const active = button.dataset.format === format;
    button.classList.toggle("active", active);
    button.setAttribute("aria-checked", String(active));
  });
  $("#quality-row").style.display = format === "mp4" ? "flex" : "none";
  $("#download").textContent = t("download_as", { format: format.toUpperCase() });
  $("#message").textContent = t(`msg_${format}`);
  if (!converting) $("#progress-wrap").classList.add("hidden");
}

async function renameRecording() {
  if (!record || converting) return;
  $("#name-edit").classList.remove("hidden");
  $("#rename").classList.add("hidden");
  const input = $("#name-input");
  input.value = record.name;
  input.focus();
  input.select();
}

async function commitRename() {
  const input = $("#name-input");
  const next = sanitizeFilename(input.value);
  if (next && next !== record.name) {
    await updateRecording(id, { name: next });
    record.name = next;
  }
  $("#name-edit").classList.add("hidden");
  $("#rename").classList.remove("hidden");
  render();
}

function cancelRename() {
  $("#name-edit").classList.add("hidden");
  $("#rename").classList.remove("hidden");
}

async function exportAndDownload() {
  if (converting || !record) return;
  setError(null);
  if (format === "gif" && (record.durationMs || 0) > 120000 && !confirm(t("gif_long_warning"))) {
    return;
  }
  converting = true;
  abortController = new AbortController();
  $("#download").disabled = true;
  $("#cancel-convert").classList.toggle("hidden", format === "webm");
  renderProgress(format === "webm" ? 1 : 0);
  try {
    const outBlob = await convertRecording(record.blob, format, {
      crf: MP4_QUALITY[$("#quality").value],
      onProgress: renderProgress,
      signal: abortController.signal,
    });
    const filename = `${sanitizeFilename(record.name)}.${format}`;
    const url = URL.createObjectURL(outBlob);
    const response = await chrome.runtime
      .sendMessage({ type: "DOWNLOAD_URL", url, filename, saveAs: false })
      .catch((error) => ({ ok: false, error: String(error?.message || error) }));
    if (!response?.ok) {
      throw Object.assign(new Error(response?.error || "DOWNLOAD_FAILED"), { code: "download" });
    }
    $("#message").textContent = t("done_note");
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (error) {
    if (error?.code === "cancelled") setError("err_convert_cancelled");
    else if (error?.code === "engine_missing") setError("err_engine_missing");
    else if (error?.code === "download") setError("err_download", error?.message);
    else setError("err_convert_failed", error?.message);
  } finally {
    converting = false;
    abortController = null;
    $("#download").disabled = false;
    $("#progress-wrap").classList.add("hidden");
    render();
  }
}

function cancelConversion() {
  abortController?.abort();
  terminateConversion();
}

async function deleteCurrent() {
  if (!record) return;
  if (!confirm(t("delete_confirm"))) return;
  await deleteRecording(id);
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  location.href = "../library/library.html";
}

function wire() {
  document.querySelectorAll(".format").forEach((button) => {
    button.addEventListener("click", () => {
      if (converting) return;
      if (!FORMATS.includes(button.dataset.format)) return;
      format = button.dataset.format;
      chrome.storage.local.set({ defaultFormat: format }).catch(() => {});
      setError(null);
      render();
    });
  });
  $("#rename").addEventListener("click", renameRecording);
  $("#name-save").addEventListener("click", commitRename);
  $("#name-cancel").addEventListener("click", cancelRename);
  $("#name-input").addEventListener("keydown", (event) => {
    if (event.key === "Enter") commitRename();
    if (event.key === "Escape") cancelRename();
  });
  $("#download").addEventListener("click", exportAndDownload);
  $("#cancel-convert").addEventListener("click", cancelConversion);
  $("#delete").addEventListener("click", deleteCurrent);
  $("#quality").addEventListener("change", () => {
    chrome.storage.local.set({ defaultQuality: $("#quality").value }).catch(() => {});
  });
  window.addEventListener("beforeunload", () => {
    if (converting) terminateConversion();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  });
}

async function init() {
  lang = await loadLanguage();
  applyI18n(lang);
  const stored = await chrome.storage.local.get(["defaultFormat", "defaultQuality"]).catch(() => ({}));
  format = isFormat(stored.defaultFormat) ? stored.defaultFormat : DEFAULT_FORMAT;
  if (!(stored.defaultQuality in MP4_QUALITY)) $("#quality").value = DEFAULT_MP4_QUALITY;
  else $("#quality").value = stored.defaultQuality;

  if (!id) {
    setError("err_generic", "missing recording id");
    render();
    return;
  }
  try {
    record = await getRecording(id);
  } catch (error) {
    record = null;
    setError("err_load", error?.message);
    render();
    return;
  }
  if (!record) {
    setError("err_generic", "recording not found");
    render();
    return;
  }
  objectUrl = URL.createObjectURL(record.blob);
  $("#video").src = objectUrl;
  wire();
  render();
}

// E2E hooks (read-only).
window.__preview = {
  get format() { return format; },
  get converting() { return converting; },
  get meta() { return record ? { name: record.name, size: record.size, durationMs: record.durationMs } : null; },
};

init();
