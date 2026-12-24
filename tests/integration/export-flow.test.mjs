import { describe, it, expect, beforeEach, afterEach } from "vitest";
import "fake-indexeddb/auto";
import { saveRecording, getRecording, listRecordings, deleteRecording, clearAllRecordings, _resetForTests } from "../../common/storage.js";
import { formatBytes, formatDuration, sanitizeFilename } from "../../common/utils.js";

/**
 * Integration: direct MP4 export pipeline.
 * storage.js (fake IndexedDB) + the download metadata preview.js builds.
 * There is no conversion step: the stored MP4 blob is downloaded as-is.
 */
beforeEach(async () => {
  _resetForTests();
  await clearAllRecordings().catch(() => {});
});

afterEach(() => {
  _resetForTests();
});

describe("direct MP4 export pipeline (storage + preview download)", () => {
  it("stores a direct MP4 recording and builds the download filename", async () => {
    const original = new Blob([new Uint8Array([1, 2, 3, 4])], { type: "video/mp4" });
    const id = "rec_direct";
    await saveRecording(id, original, {
      name: "session",
      mimeType: original.type,
      size: original.size,
      durationMs: 5000,
      source: "camera",
    });

    const record = await getRecording(id);
    expect(record.blob.type).toBe("video/mp4");
    expect(record.mimeType).toBe("video/mp4");
    expect(`${sanitizeFilename(record.name)}.mp4`).toBe("session.mp4");
    expect(formatDuration(record.durationMs)).toBe("00:05");
    expect(formatBytes(record.size)).toBe("4 B");

    // The exported blob is the exact stored recording: no conversion or remux.
    expect(new Uint8Array(await record.blob.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3, 4]));
  });

  it("deletes the recording from the library after preview deletion", async () => {
    const blob = new Blob([new Uint8Array([7])], { type: "video/mp4" });
    await saveRecording("rec_del", blob, { name: "tmp" });
    expect(await listRecordings()).toHaveLength(1);
    await deleteRecording("rec_del");
    expect(await listRecordings()).toHaveLength(0);
    expect(await getRecording("rec_del")).toBeNull();
  });

  it("keeps recordings isolated: two recordings never overwrite each other", async () => {
    const a = new Blob([new Uint8Array([1])], { type: "video/mp4" });
    const b = new Blob([new Uint8Array([2, 2])], { type: "video/mp4" });
    await saveRecording("first", a, { createdAt: 100 });
    await saveRecording("second", b, { createdAt: 200 });
    const first = await getRecording("first");
    const second = await getRecording("second");
    expect((await first.blob.arrayBuffer()).byteLength).toBe(1);
    expect((await second.blob.arrayBuffer()).byteLength).toBe(2);
    expect((await listRecordings()).map((r) => r.id)).toEqual(["second", "first"]);
  });

  it("defaults legacy rows without metadata to a safe wrapper", async () => {
    const legacy = new Blob([new Uint8Array([5])], { type: "video/mp4" });
    await saveRecording("rec_legacy", legacy, {});
    const record = await getRecording("rec_legacy");
    expect(record.name).toBe("rec_legacy");
    expect(record.mimeType).toBe("video/mp4");
    expect(record.source).toBe("screen");
  });
});
