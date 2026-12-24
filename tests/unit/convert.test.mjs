import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { convertRecording, getFFmpeg, terminateConversion, isEngineInstalled } from "../../assets/convert/convert.js";

/**
 * Minimal in-memory FFmpeg mock mirroring the 0.12 public surface.
 * convert.js constructs its own instance via globalThis.FFmpegWASM.FFmpeg,
 * so tests fetch that very instance through getFFmpeg() and configure it.
 */
class FakeFFmpeg {
  constructor() {
    this.files = new Map();
    this.handlers = {};
    this.loaded = null;
    this.terminated = false;
    this.execDelayMs = 0;
    this.exitCode = 0;
    this.lastArgs = null;
  }
  on(event, cb) { this.handlers[event] = cb; }
  off(event) { delete this.handlers[event]; }
  emit(event, payload) { this.handlers[event]?.(payload); }
  async load(config) {
    this.loaded = config;
    return undefined;
  }
  async writeFile(name, data) {
    this.files.set(name, data);
  }
  async exec(args) {
    this.lastArgs = args;
    if (this.execDelayMs) await new Promise((r) => setTimeout(r, this.execDelayMs));
    if (this.exitCode === 0) {
      const output = args[args.length - 1];
      this.files.set(output, new Uint8Array([1, 2, 3, 4]));
    }
    return this.exitCode;
  }
  async readFile(name) {
    return this.files.get(name);
  }
  async deleteFile(name) {
    this.files.delete(name);
  }
  terminate() {
    this.terminated = true;
  }
}

const resolveURL = (p) => `chrome-extension://test-ext/${p}`;
const webmBlob = () => new Blob([new Uint8Array([26, 68, 65, 63])], { type: "video/webm" });

let engine;
async function freshEngine() {
  engine = await getFFmpeg({ resolveURL });
  return engine;
}

beforeEach(() => {
  terminateConversion();
  globalThis.FFmpegWASM = { FFmpeg: FakeFFmpeg };
  globalThis.fetch = async (url) =>
    String(url).endsWith("manifest.json")
      ? { ok: true, json: async () => ({ core: { pthreadWorker: false } }) }
      : Promise.reject(new Error("unexpected fetch"));
});

afterEach(() => {
  terminateConversion();
  delete globalThis.FFmpegWASM;
  delete globalThis.fetch;
});

describe("convertRecording", () => {
  it("passes WEBM through unchanged (never remuxes or renames)", async () => {
    const blob = webmBlob();
    const out = await convertRecording(blob, "webm", { resolveURL });
    expect(out).toBe(blob);
  });

  it("throws for unsupported formats", async () => {
    await expect(convertRecording(webmBlob(), "avi", { resolveURL })).rejects.toThrow("UNSUPPORTED_FORMAT");
  });

  it("converts to MP4 using the real argument pipeline and returns a video/mp4 blob", async () => {
    const out = await convertRecording(webmBlob(), "mp4", { crf: 18, resolveURL });
    const engine = await getFFmpeg({ resolveURL });
    expect(engine.loaded.coreURL).toBe("chrome-extension://test-ext/assets/ffmpeg/ffmpeg-core.js");
    expect(engine.loaded.wasmURL).toBe("chrome-extension://test-ext/assets/ffmpeg/ffmpeg-core.wasm");
    expect(engine.loaded.workerURL).toBeUndefined(); // single-threaded core
    expect(engine.lastArgs).toContain("libx264");
    expect(engine.lastArgs).toContain("+faststart");
    expect(engine.lastArgs).toContain("-crf");
    expect(engine.lastArgs[engine.lastArgs.indexOf("-crf") + 1]).toBe("18");
    expect(out.type).toBe("video/mp4");
    expect(out.size).toBeGreaterThan(0);
  });
  it("requests the pthread worker URL only for multi-threaded cores", async () => {
    terminateConversion();
    globalThis.fetch = async (url) =>
      String(url).endsWith("manifest.json")
        ? { ok: true, json: async () => ({ core: { pthreadWorker: true } }) }
        : Promise.reject(new Error("unexpected fetch"));
    await convertRecording(webmBlob(), "mp4", { resolveURL });
    const engine = await getFFmpeg({ resolveURL });
    expect(engine.loaded.workerURL).toBe("chrome-extension://test-ext/assets/ffmpeg/ffmpeg-core.worker.js");
  });

  it("converts to GIF with palette filters", async () => {
    const out = await convertRecording(webmBlob(), "gif", { resolveURL });
    const engine = await getFFmpeg({ resolveURL });
    expect(engine.lastArgs.join(" ")).toContain("palettegen");
    expect(engine.lastArgs.join(" ")).toContain("-loop");
    expect(out.type).toBe("image/gif");
  });

  it("reports progress ratios clamped to 0..1", async () => {
    await freshEngine();
    const seen = [];
    const originalExec = engine.exec.bind(engine);
    engine.exec = async (args) => {
      engine.emit("progress", { progress: 0.25 });
      engine.emit("progress", { progress: 1.7 }); // clamps to 1
      engine.emit("progress", { progress: -3 }); // clamps to 0
      return originalExec(args);
    };
    await convertRecording(webmBlob(), "mp4", { resolveURL, onProgress: (p) => seen.push(p) });
    expect(seen).toEqual([0.25, 1, 0]);
  });

  it("cleans up temporary MEMFS files after success", async () => {
    await convertRecording(webmBlob(), "mp4", { resolveURL });
    const engine = await getFFmpeg({ resolveURL });
    expect(engine.files.size).toBe(0);
  });

  it("surfaces a non-zero FFmpeg exit code as an error and still cleans up", async () => {
    await freshEngine();
    engine.exitCode = 1;
    await expect(convertRecording(webmBlob(), "mp4", { resolveURL })).rejects.toThrow("FFMPEG_EXIT_1");
    expect(engine.files.size).toBe(0);
  });

  it("cancels a running conversion when the abort signal fires", async () => {
    await freshEngine();
    engine.execDelayMs = 300;
    const controller = new AbortController();
    const pending = convertRecording(webmBlob(), "mp4", { resolveURL, signal: controller.signal });
    setTimeout(() => controller.abort(), 30);
    await expect(pending).rejects.toThrow("CONVERT_CANCELLED");
  });

  it("reports a missing engine with a dedicated error code", async () => {
    delete globalThis.FFmpegWASM;
    await expect(convertRecording(webmBlob(), "mp4", { resolveURL })).rejects.toMatchObject({ code: "engine_missing" });
  });

  it("reuses one engine instance across conversions (lazy load)", async () => {
    await convertRecording(webmBlob(), "mp4", { resolveURL });
    const first = await getFFmpeg({ resolveURL });
    await convertRecording(webmBlob(), "gif", { resolveURL });
    const second = await getFFmpeg({ resolveURL });
    expect(second).toBe(first);
  });
});

describe("isEngineInstalled", () => {
  it("is true when the vendored manifest is readable", async () => {
    expect(await isEngineInstalled(resolveURL)).toBe(true);
  });

  it("is false when the manifest cannot be fetched (not built)", async () => {
    globalThis.fetch = async () => ({ ok: false });
    expect(await isEngineInstalled(resolveURL)).toBe(false);
  });
});
