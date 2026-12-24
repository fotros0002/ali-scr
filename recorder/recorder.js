import { applyI18n, loadLanguage, setLanguage } from "../common/i18n.js";
import { saveRecording } from "../common/storage.js";
import {
  canTransition,
  defaultRecordingName,
  formatBadgeDuration,
  formatBytes,
  formatDuration,
  isRecordMode,
  makeRecordingId,
  pickRecorderMime,
} from "../common/utils.js";

const $ = (sel) => document.querySelector(sel);

const params = new URLSearchParams(location.search);
const mode = isRecordMode(params.get("mode")) ? params.get("mode") : "screen";
const micDefault = params.get("mic") !== "false";
const sysAudioDefault = params.get("sysAudio") !== "false";

let lang = "en";
let ui = null;
let state = "idle";
let stream = null;          // the composed capture stream (video + audio)
let micStream = null;       // dedicated microphone stream (mixed into `stream`)
let audioContext = null;    // Web Audio graph for mixing / keep-audible routing
let recorder = null;
let chunks = [];
let startedAt = 0;
let timerId = null;
let cancelled = false;
let sourceEnded = false;
let lastRecordingId = null;
let lastResult = null;
let lastBadgeText = "";

function t(key, params2) {
  return setLanguage(lang).t(key, params2);
}

function setStatusClass(next) {
  const map = { idle: "ready", done: "ready", requesting: "busy", recording: "recording", stopping: "busy", saving: "busy", error: "error" };
  const el = $("#status");
  el.className = `status status-${map[next] ?? "ready"}`;
}

/** Central, validated state machine; every UI change flows through here. */
function setState(next) {
  if (!canTransition(state, next)) {
    throw new Error(`Illegal recorder transition: ${state} -> ${next}`);
  }
  state = next;
  document.body.dataset.state = next;
  setStatusClass(next);
  $("#status").textContent = t(`status_${next === "idle" ? "ready" : next}`);
  const recordingLike = next === "recording";
  $("#record").disabled = recordingLike || next === "requesting" || next === "stopping" || next === "saving";
  $("#stop").disabled = !recordingLike;
  $("#cancel").classList.toggle("hidden", next !== "recording");
  $("#mic-row").classList.toggle("locked", recordingLike);
  $("#sys-row").classList.toggle("locked", recordingLike);
}

function showError(key, detail) {
  const el = $("#error");
  el.textContent = [t(key), detail].filter(Boolean).join(" ");
  el.classList.remove("hidden");
}

function showNotice(key, detail) {
  const el = $("#notice");
  el.textContent = [t(key), detail].filter(Boolean).join(" ");
  el.classList.remove("hidden");
}

function hideMessages() {
  $("#error").classList.add("hidden");
  $("#notice").classList.add("hidden");
}

function timerText(ms) {
  return formatDuration(ms);
}

/** Badge messages are best-effort; the service worker owns the badge itself. */
function sendBadge(message) {
  try {
    if (typeof chrome === "undefined" || !chrome.runtime?.sendMessage) return;
    chrome.runtime.sendMessage(message).catch(() => {});
  } catch {
    /* Badge updates must never interrupt recording. */
  }
}

/**
 * Push the elapsed time to the toolbar badge once per second. The badge shows
 * a compact form ("M:SS" / "HhMM"); the tooltip carries the full time.
 */
function publishBadge(ms) {
  const text = formatBadgeDuration(ms);
  if (text === lastBadgeText) return;
  lastBadgeText = text;
  sendBadge({
    type: "SET_BADGE",
    text,
    title: `${t("status_recording")} · ${formatDuration(ms)}`,
  });
}

function clearBadge() {
  if (!lastBadgeText) return;
  lastBadgeText = "";
  sendBadge({ type: "CLEAR_BADGE" });
}

function startTimer() {
  startedAt = Date.now();
  lastBadgeText = "";
  $("#timer").textContent = timerText(0);
  $("#timer").classList.add("on");
  publishBadge(0);
  timerId = setInterval(() => {
    const elapsed = Date.now() - startedAt;
    $("#timer").textContent = timerText(elapsed);
    publishBadge(elapsed);
  }, 250);
}

function stopTimer() {
  clearInterval(timerId);
  timerId = null;
}

/** Release every captured resource: tracks, audio graph, recorder, timers. */
function cleanupCapture() {
  stopTimer();
  clearBadge();
  for (const s of [stream, micStream]) {
    s?.getTracks().forEach((track) => track.stop());
  }
  stream = null;
  micStream = null;
  if (audioContext) {
    try { audioContext.close(); } catch { /* already closed */ }
    audioContext = null;
  }
  $("#live").srcObject = null;
  $("#timer").classList.remove("on");
  $("#timer").textContent = "00:00";
}

function resetWorkspace() {
  cleanupCapture();
  chunks = [];
  cancelled = false;
  sourceEnded = false;
  $("#placeholder").classList.remove("hidden");
  $("#result").classList.add("hidden");
  hideMessages();
}

/** Resolve the capture stream for the selected source. */
async function getSource() {
  if (mode === "camera") {
    return navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
      audio: $("#mic").checked,
    });
  }
  if (mode === "tab") {
    const streamId = await resolveTabStreamId();
    const wantAudio = $("#sysAudio").checked;
    return navigator.mediaDevices.getUserMedia({
      audio: wantAudio ? { mandatory: { chromeMediaSource: "tab", chromeMediaSourceId: streamId } } : false,
      video: { mandatory: { chromeMediaSource: "tab", chromeMediaSourceId: streamId } },
    });
  }
  return navigator.mediaDevices.getDisplayMedia({
    video: { frameRate: { ideal: 30 }, width: { ideal: 1920 }, height: { ideal: 1080 } },
    audio: $("#sysAudio").checked,
  });
}

/** Recorder tab receives the popup-minted stream ID via storage.session. */
async function resolveTabStreamId() {
  const claim = await chrome.runtime.sendMessage({ type: "CLAIM_TAB_STREAM" }).catch(() => null);
  if (claim?.ok && claim.streamId) return claim.streamId;
  // Legacy fallback: ask the service worker to mint a stream ID directly.
  const fallback = await chrome.runtime.sendMessage({ type: "GET_TAB_STREAM_ID", tabId: senderTabId() }).catch(() => null);
  if (fallback?.ok && fallback.streamId) return fallback.streamId;
  if (claim?.error === "NO_TAB_STREAM") {
    throw Object.assign(new Error("NO_TAB_STREAM"), { code: "no_tab_stream" });
  }
  throw Object.assign(new Error(claim?.error || fallback?.error || "TAB_CAPTURE_FAILED"), { code: "tab_capture" });
}

function senderTabId() {
  // The recorder page cannot see sender.tab (that is background-side info);
  // fall back to the tab the URL param came from when present.
  const fromParams = Number(params.get("tab"));
  return Number.isInteger(fromParams) && fromParams > 0 ? fromParams : undefined;
}

/**
 * Mix the microphone into the captured stream (and keep tab audio audible)
 * using one shared AudioContext that is fully closed on cleanup.
 */
async function attachAudioGraph(baseStream) {
  let keepAudible = mode === "tab" && $("#sysAudio").checked;
  if (keepAudible) {
    try {
      const stored = await chrome.storage.local.get("keepAudioAudible");
      keepAudible = stored.keepAudioAudible !== false;
    } catch { /* default: keep audible */ }
  }
  const baseAudioTracks = baseStream.getAudioTracks();
  const micWanted = mode !== "camera" && $("#mic").checked;
  if (!micWanted && !keepAudible) return;

  if (micWanted) {
    try {
      micStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
    } catch (error) {
      console.warn("Microphone unavailable, continuing without it", error);
      showNotice("err_mic_unavailable");
    }
  }

  audioContext = new AudioContext();
  try {
    await audioContext.resume();
  } catch { /* resume may reject on some platforms; mixing still works */ }
  const destination = audioContext.createMediaStreamDestination();
  if (baseAudioTracks.length) {
    const baseSource = audioContext.createMediaStreamSource(new MediaStream(baseAudioTracks));
    baseSource.connect(destination);
    if (keepAudible) baseSource.connect(audioContext.destination);
  }
  if (micStream) {
    audioContext.createMediaStreamSource(micStream).connect(destination);
  }
  if (destination.stream.getAudioTracks().length) {
    baseStream.getAudioTracks().forEach((track) => baseStream.removeTrack(track));
    destination.stream.getAudioTracks().forEach((track) => baseStream.addTrack(track));
  }
}

function describeSourceEnded() {
  sourceEnded = true;
  if (recorder?.state === "recording") stopRecording();
}

async function start() {
  if (state === "done") {
    resetWorkspace();
    setState("idle");
  }
  if (state !== "idle") return;
  hideMessages();
  setState("requesting");
  try {
    stream = await getSource();
    await attachAudioGraph(stream);
    if (mode !== "camera" && $("#sysAudio").checked && !stream.getAudioTracks().length) {
      showNotice("notice_no_audio_source");
    }
    if (!stream.getVideoTracks().length) {
      throw new Error("NO_VIDEO_TRACK");
    }
  } catch (error) {
    cleanupCapture();
    await handleStartError(error);
    return;
  }

  $("#placeholder").classList.add("hidden");
  $("#live").srcObject = stream;
  stream.getVideoTracks()[0]?.addEventListener("ended", describeSourceEnded);

  const mimeType = pickRecorderMime();
  if (!mimeType) {
    cleanupCapture();
    showError("err_mp4_unsupported");
    setState("idle");
    return;
  }
  const videoBitsPerSecond = mode === "camera" ? 2500000 : 5000000;
  try {
    recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond });
  } catch (error) {
    cleanupCapture();
    setState("idle");
    showError("err_generic", error?.message);
    return;
  }
  chunks = [];
  cancelled = false;
  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size) chunks.push(event.data);
  };
  recorder.onerror = (event) => {
    console.error("MediaRecorder error", event?.error);
    if (recorder?.state === "recording") stopRecording();
  };
  recorder.onstop = onRecorderStop;
  try {
    // Direct MP4: record in one piece so the MP4 muxer finalizes a complete file.
    recorder.start();
  } catch (error) {
    cleanupCapture();
    setState("idle");
    showError("err_generic", error?.message);
    return;
  }
  setState("recording");
  startTimer();
}

function stopRecording() {
  if (state !== "recording" || !recorder || recorder.state !== "recording") return;
  clearBadge();
  setState("stopping");
  recorder.stop(); // onstop -> onRecorderStop
}

function cancelRecording() {
  if (state !== "recording") return;
  cancelled = true;
  if (recorder?.state === "recording") {
    recorder.ondataavailable = null;
    recorder.onstop = null;
    setState("stopping");
    recorder.stop();
    cleanupCapture();
    setState("idle");
    recorder = null;
  }
}

async function onRecorderStop() {
  if (cancelled) return;
  const durationMs = startedAt ? Date.now() - startedAt : 0;
  setState("saving");
  try {
    if (!chunks.length) {
      throw new Error("EMPTY_RECORDING");
    }
    const blob = new Blob(chunks, { type: "video/mp4" });
    chunks = [];
    lastRecordingId = makeRecordingId();
    lastResult = await saveRecording(lastRecordingId, blob, {
      name: defaultRecordingName(),
      mimeType: blob.type,
      size: blob.size,
      durationMs,
      source: mode,
      createdAt: Date.now(),
    });
    cleanupCapture();
    setState("done");
    $("#duration").textContent = t("saved_duration_size", {
      duration: formatDuration(durationMs),
      size: formatBytes(blob.size),
    });
    $("#result").classList.remove("hidden");
    if (sourceEnded) showNotice("err_stream_ended");
  } catch (error) {
    cleanupCapture();
    setState("error");
    if (error?.code === "quota" || error?.name === "QuotaExceededError") {
      showError("err_storage_full");
    } else {
      showError("err_generic", error?.message);
    }
  }
}

async function handleStartError(error) {
  setState("error");
  const name = error?.name || "";
  if (error?.code === "no_tab_stream") {
    showError("err_no_tab");
  } else if (error?.code === "tab_capture") {
    showError("err_tab_capture", error.message);
  } else if (name === "NotAllowedError") {
    const msg = String(error?.message || "");
    if (/dismissed|cancel/i.test(msg)) showError("err_pick_cancelled");
    else showError("err_denied");
  } else if (name === "NotFoundError" || name === "OverconstrainedError") {
    showError("err_device_missing");
  } else {
    showError("err_generic", error?.message);
  }
  setState("idle");
}

function wireUi() {
  $("#mic").checked = micDefault;
  $("#sysAudio").checked = sysAudioDefault;
  $("#source").textContent = t(mode === "camera" ? "source_camera" : mode === "tab" ? "source_tab" : "source_screen");
  $("#sys-row").classList.toggle("hidden", mode === "camera");

  $("#record").addEventListener("click", () => { start(); });
  $("#stop").addEventListener("click", () => { stopRecording(); });
  $("#cancel").addEventListener("click", () => { cancelRecording(); });
  $("#again").addEventListener("click", () => {
    resetWorkspace();
    setState("idle");
  });
  $("#preview").addEventListener("click", () => {
    if (!lastRecordingId) return;
    location.href = `../preview/preview.html?id=${encodeURIComponent(lastRecordingId)}`;
  });

  window.addEventListener("beforeunload", (event) => {
    if (state === "recording") {
      event.preventDefault();
      event.returnValue = "";
    }
  });
  window.addEventListener("unload", () => {
    if (state === "recording") cancelled = true;
    clearBadge();
    for (const s of [stream, micStream]) s?.getTracks().forEach((track) => track.stop());
    if (audioContext) { try { audioContext.close(); } catch { /* noop */ } }
  });
}

async function init() {
  lang = await loadLanguage();
  ui = setLanguage(lang);
  applyI18n(lang);
  sendBadge({ type: "CLEAR_BADGE" }); // clear any stale badge from a previous session
  setState("idle");
  wireUi();
}

// Test hooks (harmless in production, used by the E2E suite).
window.__recorder = {
  get state() { return state; },
  get lastId() { return lastRecordingId; },
  get streamTracks() {
    return stream ? { video: stream.getVideoTracks().length, audio: stream.getAudioTracks().length } : null;
  },
};

init();
