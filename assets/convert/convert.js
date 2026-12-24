/**
 * FFmpeg WASM conversion pipeline (ES module).
 *
 * The engine is lazy-loaded on first conversion and runs entirely inside a
 * Web Worker, so the UI thread never blocks. The single-threaded core
 * (@ffmpeg/core 0.12.10) needs no SharedArrayBuffer, which keeps the
 * extension CSP minimal ('wasm-unsafe-eval' only).
 *
 * Conversion contract:
 *   - webm  -> returned as-is (the original MediaRecorder file IS valid WebM;
 *              never renamed into another container).
 *   - mp4   -> real transcode to H.264/AAC in an MP4 container with faststart.
 *   - gif   -> real animated GIF via palettegen/paletteuse, no audio.
 *
 * The module is dependency-injectable (resolveURL) so unit tests can exercise
 * it without chrome.runtime.
 */
import { FORMAT_MIME, buildConvertArgs } from "../../common/utils.js";

let ffmpegInstance = null;
let loadPromise = null;

function defaultResolveURL(path) {
  return chrome.runtime.getURL(path);
}

function hasEngine() {
  return typeof globalThis.FFmpegWASM?.FFmpeg === "function";
}

/** True when the vendored engine manifest is present and readable. */
async function isEngineInstalled(resolveURL = defaultResolveURL) {
  try {
    const response = await fetch(resolveURL("assets/ffmpeg/manifest.json"));
    return response.ok;
  } catch {
    return false;
  }
}

async function getFFmpeg({ resolveURL = defaultResolveURL, onLog } = {}) {
  if (ffmpegInstance) return ffmpegInstance;
  if (!loadPromise) {
    loadPromise = (async () => {
      if (!hasEngine()) {
        const error = new Error("ENGINE_MISSING");
        error.code = "engine_missing";
        throw error;
      }
      const { FFmpeg } = globalThis.FFmpegWASM;
      const ffmpeg = new FFmpeg();
      if (onLog) ffmpeg.on("log", onLog);
      const base = resolveURL("assets/ffmpeg/");
      const config = {
        coreURL: `${base}ffmpeg-core.js`,
        wasmURL: `${base}ffmpeg-core.wasm`,
      };
      // Only request the pthread worker when the core actually ships one
      // (0.12.10 is single-threaded and has no ffmpeg-core.worker.js).
      try {
        const manifestResponse = await fetch(`${base}manifest.json`);
        if (manifestResponse.ok) {
          const manifest = await manifestResponse.json();
          if (manifest?.core?.pthreadWorker) {
            config.workerURL = `${base}ffmpeg-core.worker.js`;
          }
        }
      } catch { /* single-threaded default */ }
      await ffmpeg.load(config);
      return ffmpeg;
    })();
  }
  try {
    ffmpegInstance = await loadPromise;
    return ffmpegInstance;
  } catch (error) {
    loadPromise = null;
    throw error;
  }
}

/** Hard-cancel: kills the worker; the next conversion reloads the engine. */
function terminateConversion() {
  if (ffmpegInstance) {
    try { ffmpegInstance.terminate(); } catch { /* already dead */ }
  }
  ffmpegInstance = null;
  loadPromise = null;
}

async function convertRecording(blob, format, options = {}) {
  const { crf, onProgress, onLog, resolveURL, signal } = options;
  if (format === "webm") return blob;
  if (format !== "mp4" && format !== "gif") {
    throw new Error(`UNSUPPORTED_FORMAT:${format}`);
  }
  const ffmpeg = await getFFmpeg({ resolveURL, onLog });
  const stamp = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const input = `in_${stamp}.webm`;
  const output = `out_${stamp}.${format}`;

  const progressHandler = ({ progress }) => {
    if (typeof progress === "number" && Number.isFinite(progress)) {
      onProgress?.(Math.max(0, Math.min(1, progress)));
    }
  };
  ffmpeg.on("progress", progressHandler);

  // The 0.12 worker may never answer after terminate(); race the abort so
  // callers never hang on a dead worker.
  const abortPromise = new Promise((_, reject) => {
    signal?.addEventListener("abort", () => {
      const abortError = new Error("CONVERT_CANCELLED");
      abortError.code = "cancelled";
      reject(abortError);
    }, { once: true });
  });
  const raceAbort = (promise) => Promise.race([promise, abortPromise]);

  try {
    await raceAbort(ffmpeg.writeFile(input, new Uint8Array(await blob.arrayBuffer())));
    const args = buildConvertArgs(format, { input, output, crf, hasAudio: true });
    const code = await raceAbort(ffmpeg.exec(args));
    if (code !== 0) {
      throw new Error(`FFMPEG_EXIT_${code}`);
    }
    const data = await raceAbort(ffmpeg.readFile(output));
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    if (!bytes.length) {
      throw new Error("EMPTY_OUTPUT");
    }
    return new Blob([bytes], { type: FORMAT_MIME[format] });
  } catch (error) {
    if (error?.code === "cancelled") throw error;
    if (error?.code === "engine_missing") throw error;
    const wrapped = new Error(error?.message || "CONVERT_FAILED");
    wrapped.cause = error;
    throw wrapped;
  } finally {
    try { ffmpeg.off?.("progress", progressHandler); } catch { /* older builds */ }
    for (const file of [input, output]) {
      try { await ffmpeg.deleteFile(file); } catch { /* best effort */ }
    }
  }
}

export { getFFmpeg, convertRecording, terminateConversion, isEngineInstalled, hasEngine };
