import { applyI18n, loadLanguage, localeTag, setLanguage } from "../common/i18n.js";
import { deleteRecording, estimateUsage, listRecordings, updateRecording } from "../common/storage.js";
import { formatBytes, formatDuration, formatTimestamp, sanitizeFilename } from "../common/utils.js";

const $ = (sel) => document.querySelector(sel);

let lang = "en";
let recordings = [];

function t(key, params) {
  return setLanguage(lang).t(key, params);
}

function showError(key, detail) {
  const el = $("#error");
  el.textContent = [t(key), detail].filter(Boolean).join(" ");
  el.classList.remove("hidden");
}

function sourceLabel(source) {
  const map = { screen: "source_screen", tab: "source_tab", camera: "source_camera" };
  return t(map[source] || "source_screen");
}

function buildItem(record) {
  const item = document.createElement("article");
  item.className = "item";
  item.dataset.id = record.id;

  const info = document.createElement("div");
  info.className = "item-info";
  const name = document.createElement("b");
  name.className = "item-name";
  name.textContent = record.name;
  name.title = record.name;
  const meta = document.createElement("span");
  meta.className = "item-meta";
  meta.textContent = [
    formatTimestamp(record.createdAt, localeTag(lang)),
    formatDuration(record.durationMs || 0),
    formatBytes(record.size || 0),
    sourceLabel(record.source),
  ].join("  ·  ");
  info.append(name, meta);

  const actions = document.createElement("div");
  actions.className = "item-actions";

  const open = document.createElement("button");
  open.className = "primary";
  open.textContent = t("open_preview");
  open.addEventListener("click", () => {
    location.href = `../preview/preview.html?id=${encodeURIComponent(record.id)}`;
  });

  const rename = document.createElement("button");
  rename.className = "ghost";
  rename.textContent = t("rename");
  rename.addEventListener("click", () => startInlineRename(item, record, name));

  const del = document.createElement("button");
  del.className = "danger";
  del.textContent = t("delete_recording");
  del.addEventListener("click", async () => {
    if (!confirm(t("delete_confirm"))) return;
    await deleteRecording(record.id);
    recordings = recordings.filter((r) => r.id !== record.id);
    renderList();
  });

  actions.append(open, rename, del);
  item.append(info, actions);
  return item;
}

function startInlineRename(item, record, nameEl) {
  const input = document.createElement("input");
  input.type = "text";
  input.maxLength = 80;
  input.value = record.name;
  input.className = "rename-input";
  const finish = async (commit) => {
    let next = record.name;
    if (commit) {
      next = sanitizeFilename(input.value);
      if (next && next !== record.name) {
        await updateRecording(record.id, { name: next });
        record.name = next;
      }
    }
    nameEl.textContent = record.name;
    input.replaceWith(nameEl);
  };
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") finish(true);
    if (event.key === "Escape") finish(false);
  });
  input.addEventListener("blur", () => finish(true));
  nameEl.replaceWith(input);
  input.focus();
  input.select();
}

function renderList() {
  const list = $("#items");
  list.textContent = "";
  for (const record of recordings) {
    list.appendChild(buildItem(record));
  }
  $("#empty").classList.toggle("hidden", recordings.length > 0);
  $("#count").textContent = t("total_recordings", { count: recordings.length });
}

async function init() {
  lang = await loadLanguage();
  applyI18n(lang);
  try {
    recordings = await listRecordings();
  } catch (error) {
    showError("err_load", error?.message);
    recordings = [];
  }
  const { usage } = await estimateUsage();
  if (usage) $("#storage").textContent = t("storage_used", { size: formatBytes(usage) });
  renderList();
  $("#empty-cta").addEventListener("click", () => {
    location.href = "../popup/popup.html";
  });
}

// E2E hooks.
window.__library = { get count() { return recordings.length; } };

init();
