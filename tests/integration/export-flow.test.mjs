import { describe, it, expect, beforeEach, afterEach } from "vitest";
import "fake-indexeddb/auto";
import { convertRecording, terminateConversion } from "../../assets/convert/convert.js";
import { saveRecording, getRecording, listRecordings, deleteRecording, clearAllRecordings, _resetForTests } from "../../common/storage.js";

/**
 * Integration: preview export pipeline.
 * convert.js (mocked engine) + storage.js (fake IndexedDB) + metadata updates,
 * mirroring what preview.js does for MP4 / GIF / WEBM exports.
 */
class FakeFFmpeg {
  constructor() {
    this.files = new Map();
    this.handlers = {};
  }
  on(event, cb) { this.handlers[event] = cb; }
  off(event) { delete this.handlers[event]; }
  emit(event, payload) { this.handlers[event]?.(payload); }
  async load() {}
  async writeFile(name, data) { this.files.set(name, data); }
  async exec(args) {
    const output = args[args.length - 1];
    this.files.set(output, new Uint8Array([9, 9, 9, 9]));
    return 0;
  }
  async readFile(name) { return this.files.get(name); }
  async deleteFile(name) { this.files.delete(name); }
  terminate() {}
}

const resolveURL = (p) => `chrome-extension://test/${p}`;

beforeEach(async () => {
  terminateConversion();
  _resetForTests();
  globalThis.FFmpegWASM = { FFmpeg: FakeFFmpeg };
  globalThis.fetch = async (url) =>
    String(url).endsWith("manifest.json")
      ? { ok: true, json: async () => ({ core: { pthreadWorker: false } }) }
      : Promise.reject(new Error("no fetch"));
  await clearAllRecordings().catch(() => {});
});

afterEach(() => {
  terminateConversion();
  delete globalThis.FFmpegWASM;
});

describe("preview export pipeline (convert + storage)", () => {
  it("exports MP4 and saves the artifact in the library", async () => {
    const original = new Blob([new Uint8Array([1, 2, 3])], { type: "video/webm" });
    const id = "rec_export";
    await saveRecording(id, original, { name: "session", durationMs: 5000, source: "camera" });

    const exported = await convertRecording((await getRecording(id)).blob, "mp4", { crf: 23, resolveURL });
    expect(exported.type).toBe("video/mp4");

    // The original recording stays untouched in the library (non-destructive export).
    const rows = await listRecordings();
    expect(rows).toHaveLength(1);
    expect(rows[0].blob.type).toBe("video/webm");
    expect(rows[0].durationMs).toBe(5000);
    expect(await exported.arrayBuffer()).not.toStrictEqual(await original.arrayBuffer());
  });

  it("exports WEBM without any conversion (identity)", async () => {
    const original = new Blob([new Uint8Array([4, 5])], { type: "video/webm" });
    const out = await convertRecording(original, "webm", { resolveURL });
    expect(out).toBe(original);
    expect((await out.arrayBuffer())).toStrictEqual(await original.arrayBuffer());
  });

  it("deletes the recording from the library after preview deletion", async () => {
    const blob = new Blob([new Uint8Array([7])], { type: "video/webm" });
    await saveRecording("rec_del", blob, { name: "tmp" });
    expect(await listRecordings()).toHaveLength(1);
    await deleteRecording("rec_del");
    expect(await listRecordings()).toHaveLength(0);
    expect(await getRecording("rec_del")).toBeNull();
  });

  it("keeps recordings isolated: two recordings never overwrite each other", async () => {
    const a = new Blob([new Uint8Array([1])], { type: "video/webm" });
    const b = new Blob([new Uint8Array([2, 2])], { type: "video/webm" });
    await saveRecording("first", a, { createdAt: 100 });
    await saveRecording("second", b, { createdAt: 200 });
    const first = await getRecording("first");
    const second = await getRecording("second");
    expect((await first.blob.arrayBuffer()).byteLength).toBe(1);
    expect((await second.blob.arrayBuffer()).byteLength).toBe(2);
    expect((await listRecordings()).map((r) => r.id)).toEqual(["second", "first"]);
  });

  it("surfaces conversion failures without losing the stored recording", async () => {
    class BrokenFFmpeg extends FakeFFmpeg {
      async exec() { return 1; }
    }
    globalThis.FFmpegWASM = { FFmpeg: BrokenFFmpeg };
    terminateConversion();
    const blob = new Blob([new Uint8Array([3])], { type: "video/webm" });
    await saveRecording("rec_fail", blob, { name: "keep me" });
    await expect(convertRecording((await getRecording("rec_fail")).blob, "mp4", { resolveURL })).rejects.toThrow("FFMPEG_EXIT_1");
    const rows = await listRecordings();
    expect(rows).toHaveLength(1);
    expect(rows[0].name).toBe("keep me");
  });
});
