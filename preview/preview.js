import { applyI18n, loadLanguage, localeTag, setLanguage } from "../common/i18n.js";
import { deleteRecording, getRecording, updateRecording } from "../common/storage.js";
import {
  formatBytes,
  formatDuration,
  formatTimestamp,
  sanitizeFilename,
} from "../common/utils.js";

const $ = (sel) => document.querySelector(sel);

const id = new URLSearchParams(location.search).get("id");
let lang = "en";
let record = null;
let objectUrl = null;
let exporting = false;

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

function render() {
  const sourceKeys = { screen: "source_screen", tab: "source_tab", camera: "source_camera" };
  $("#name").textContent = record?.name || "-";
  $("#name").title = record?.name || "";
  $("#meta-date").textContent = record ? formatTimestamp(record.createdAt, localeTag(lang)) : "-";
  $("#meta-duration").textContent = record ? formatDuration(record.durationMs || 0) : "-";
  $("#meta-size").textContent = record ? formatBytes(record.size || 0) : "-";
  $("#meta-source").textContent = record ? t(sourceKeys[record.source] || "source_screen") : "-";
}

async function renameRecording() {
  if (!record || exporting) return;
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

async function downloadCurrent() {
  if (exporting || !record) return;
  setError(null);
  exporting = true;
  $("#download").disabled = true;
  const url = URL.createObjectURL(record.blob);
  try {
    // The recording is already a real MP4 (MediaRecorder H.264/AAC):
    // download the original blob directly, with no conversion step.
    const filename = `${sanitizeFilename(record.name)}.mp4`;
    const response = await chrome.runtime
      .sendMessage({ type: "DOWNLOAD_URL", url, filename, saveAs: false })
      .catch((error) => ({ ok: false, error: String(error?.message || error) }));
    if (!response?.ok) {
      throw Object.assign(new Error(response?.error || "DOWNLOAD_FAILED"), { code: "download" });
    }
    $("#message").textContent = t("done_note");
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (error) {
    URL.revokeObjectURL(url);
    setError("err_download", error?.message);
  } finally {
    exporting = false;
    $("#download").disabled = false;
  }
}

async function deleteCurrent() {
  if (!record) return;
  if (!confirm(t("delete_confirm"))) return;
  await deleteRecording(id);
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  location.href = "../library/library.html";
}

function wire() {
  $("#rename").addEventListener("click", renameRecording);
  $("#name-save").addEventListener("click", commitRename);
  $("#name-cancel").addEventListener("click", cancelRename);
  $("#name-input").addEventListener("keydown", (event) => {
    if (event.key === "Enter") commitRename();
    if (event.key === "Escape") cancelRename();
  });
  $("#download").addEventListener("click", downloadCurrent);
  $("#delete").addEventListener("click", deleteCurrent);
  window.addEventListener("beforeunload", () => {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  });
}

async function init() {
  lang = await loadLanguage();
  applyI18n(lang);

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
  get meta() { return record ? { name: record.name, size: record.size, durationMs: record.durationMs } : null; },
  get mime() { return record?.blob?.type || record?.mimeType || null; },
  get downloading() { return exporting; },
};

init();
