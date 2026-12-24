/**
 * Shared pure helpers used by every extension page and by unit tests.
 * No chrome.* dependencies here so the module runs in Node as well.
 */

/**
 * MediaRecorder records MP4 directly (H.264 + AAC), built into Chrome 126+.
 * No post-processing or external encoder is involved.
 */
const RECORDER_MIME_CANDIDATES = [
  "video/mp4;codecs=avc1,mp4a.40.2",
  "video/mp4;codecs=avc1",
  "video/mp4",
];

const RECORD_MODES = ["screen", "tab", "camera"];

/**
 * Recorder state machine. Transitions are validated centrally so every page
 * renders exactly the controls that are legal in the current state.
 */
const RECORDER_STATES = [
  "idle",
  "requesting",
  "recording",
  "stopping",
  "saving",
  "done",
  "error",
];

const RECORDER_TRANSITIONS = {
  idle: ["requesting", "error"],
  requesting: ["recording", "idle", "error"],
  recording: ["stopping", "error"],
  stopping: ["saving", "idle", "error"],
  saving: ["done", "error"],
  done: ["idle"],
  error: ["idle"],
};

function canTransition(from, to) {
  // Same-state updates are idempotent UI refreshes, not illegal jumps.
  if (from === to) return true;
  return Boolean(RECORDER_TRANSITIONS[from]?.includes(to));
}

function isRecordMode(mode) {
  return RECORD_MODES.includes(mode);
}

/**
 * Sanitize a user-supplied file name for use with chrome.downloads and the
 * filesystem. Blocks path traversal, control characters, reserved Windows
 * names and over-long names, and always returns a non-empty safe stem.
 */
function sanitizeFilename(name, fallback = "ali-recording") {
  let stem = String(name ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/[\\/]/g, "-")
    .replace(/[:*?"<>|]/g, "-")
    .replace(/\.{2,}/g, ".")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+/, "")
    .slice(0, 80)
    .trim();
  if (!stem) stem = fallback;
  const reserved = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
  if (reserved.test(stem)) stem = `${fallback}-${stem}`;
  return stem;
}

/** mm:ss (or h:mm:ss) timer text; always Latin digits for tabular alignment. */
function formatDuration(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/**
 * Compact toolbar badge text. Chrome shows about four characters on the
 * action badge, so keep it short and readable:
 *   under 1 hour -> "M:SS" (e.g. "4:07", "12:30")
 *   1 hour or more -> "HhMM" (e.g. "1h05")
 * The full formatDuration() value goes to the tooltip (chrome.action.setTitle).
 */
function formatBadgeDuration(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}h${String(m).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function formatBytes(bytes) {
  const units = ["B", "KB", "MB", "GB"];
  let value = Number(bytes) || 0;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const digits = value >= 100 || unit === 0 ? 0 : value >= 10 ? 1 : 2;
  return `${value.toFixed(digits)} ${units[unit]}`;
}

/** Localized date/time with Intl; falls back to Latin digits when needed. */
function formatTimestamp(ms, locale = "en") {
  try {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
      numberingSystem: locale === "fa" ? "latn" : undefined,
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString();
  }
}

/** Pick the best supported MediaRecorder MIME type (MP4 only). */
function pickRecorderMime(supported = (t) => MediaRecorder?.isTypeSupported?.(t) ?? false) {
  for (const type of RECORDER_MIME_CANDIDATES) {
    if (supported(type)) return type;
  }
  return "";
}

function makeRecordingId(now = Date.now(), random = Math.random()) {
  return `rec_${now.toString(36)}_${random.toString(36).slice(2, 8)}`;
}

/** Default recording title, e.g. "ali-recording-2026-12-24_17-05-44". */
function defaultRecordingName(now = Date.now()) {
  const d = new Date(now);
  const p = (n) => String(n).padStart(2, "0");
  return `ali-recording-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
}

/** Validate an incoming runtime message payload; returns null when invalid. */
function validateMessage(message) {
  if (!message || typeof message !== "object") return null;
  switch (message.type) {
    case "OPEN_RECORDER":
      if (!isRecordMode(message.mode)) return null;
      return message;
    case "GET_TAB_STREAM_ID":
      if (!Number.isInteger(message.tabId) || message.tabId <= 0) return null;
      return message;
    case "CLAIM_TAB_STREAM":
      return message;
    case "GET_SELF_TAB_ID":
      return message;
    case "DOWNLOAD_URL":
      if (typeof message.url !== "string") return null;
      if (typeof message.filename !== "string") return null;
      return message;
    case "SET_BADGE":
      if (typeof message.text !== "string") return null;
      if (!message.text.trim() || message.text.length > 8) return null;
      if (message.title != null && (typeof message.title !== "string" || message.title.length > 160)) return null;
      return message;
    case "CLEAR_BADGE":
      return message;
    default:
      return null;
  }
}

export {
  RECORDER_MIME_CANDIDATES,
  RECORD_MODES,
  RECORDER_STATES,
  RECORDER_TRANSITIONS,
  canTransition,
  isRecordMode,
  sanitizeFilename,
  formatDuration,
  formatBadgeDuration,
  formatBytes,
  formatTimestamp,
  pickRecorderMime,
  makeRecordingId,
  defaultRecordingName,
  validateMessage,
};
