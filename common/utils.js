/**
 * Shared pure helpers used by every extension page and by unit tests.
 * No chrome.* dependencies here so the module runs in Node as well.
 */

/** Supported export formats and their mapping. MP4 is the default. */
const FORMATS = ["mp4", "webm", "gif"];
const DEFAULT_FORMAT = "mp4";

const FORMAT_MIME = {
  mp4: "video/mp4",
  webm: "video/webm",
  gif: "image/gif",
};

const FORMAT_EXT = {
  mp4: "mp4",
  webm: "webm",
  gif: "gif",
};

/** MP4 quality presets -> H.264 CRF (lower = better quality). */
const MP4_QUALITY = {
  high: 18,
  balanced: 23,
  compact: 28,
};
const DEFAULT_MP4_QUALITY = "balanced";

/** GIF export tuning (no audio in GIF by definition). */
const GIF_FPS = 12;
const GIF_WIDTH = 640;

const RECORDER_MIME_CANDIDATES = [
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm;codecs=h264,opus",
  "video/webm",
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

function isFormat(format) {
  return FORMATS.includes(format);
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

function clamp(value, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.round(n)));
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

/** Pick the best supported MediaRecorder MIME type. */
function pickRecorderMime(supported = (t) => MediaRecorder?.isTypeSupported?.(t) ?? false) {
  for (const type of RECORDER_MIME_CANDIDATES) {
    if (supported(type)) return type;
  }
  return "";
}

/** Pure FFmpeg argument builders (unit-tested; convert.js consumes them). */
function buildMp4Args({ input, output, crf = MP4_QUALITY[DEFAULT_MP4_QUALITY], hasAudio = true }) {
  const args = ["-i", input, "-c:v", "libx264", "-preset", "superfast", "-crf", String(clamp(crf, 14, 34)), "-pix_fmt", "yuv420p"];
  if (hasAudio) args.push("-c:a", "aac", "-b:a", "128k");
  args.push("-movflags", "+faststart", output);
  return args;
}

function buildGifArgs({ input, output, fps = GIF_FPS, width = GIF_WIDTH }) {
  return [
    "-i", input,
    "-an",
    "-vf", `fps=${clamp(fps, 5, 20)},scale=${clamp(width, 160, 1280)}:-2:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=bayer`,
    "-loop", "0",
    output,
  ];
}

/**
 * Build the FFmpeg command for a target format. `webm` intentionally returns
 * null: the original MediaRecorder file IS a valid WebM and is exported
 * without transcoding (never renamed to another container).
 */
function buildConvertArgs(format, { input, output, crf, hasAudio }) {
  if (format === "mp4") return buildMp4Args({ input, output, crf, hasAudio });
  if (format === "gif") return buildGifArgs({ input, output });
  return null;
}

function makeRecordingId(now = Date.now(), random = Math.random()) {
  return `rec_${now.toString(36)}_${random.toString(36).slice(2, 8)}`;
}

/** Default recording title, e.g. "Ali recording 2026-12-24 17-05-44". */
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
    default:
      return null;
  }
}

export {
  FORMATS,
  DEFAULT_FORMAT,
  FORMAT_MIME,
  FORMAT_EXT,
  MP4_QUALITY,
  DEFAULT_MP4_QUALITY,
  GIF_FPS,
  GIF_WIDTH,
  RECORDER_MIME_CANDIDATES,
  RECORD_MODES,
  RECORDER_STATES,
  RECORDER_TRANSITIONS,
  canTransition,
  isRecordMode,
  isFormat,
  sanitizeFilename,
  clamp,
  formatDuration,
  formatBytes,
  formatTimestamp,
  pickRecorderMime,
  buildMp4Args,
  buildGifArgs,
  buildConvertArgs,
  makeRecordingId,
  defaultRecordingName,
  validateMessage,
};
