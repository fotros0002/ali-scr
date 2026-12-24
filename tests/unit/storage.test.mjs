import { describe, it, expect, beforeEach } from "vitest";
import "fake-indexeddb/auto";
import {
  DB_NAME,
  DB_VERSION,
  saveRecording,
  getRecording,
  listRecordings,
  updateRecording,
  deleteRecording,
  clearAllRecordings,
  makeWrapper,
  _resetForTests,
} from "../../common/storage.js";

function blobOf(bytes, type = "video/webm") {
  return new Blob([new Uint8Array(bytes)], { type });
}

beforeEach(() => {
  _resetForTests();
  return clearAllRecordings().catch(() => {});
});

describe("recording storage (IndexedDB v2)", () => {
  it("saves and reads back a recording with metadata", async () => {
    const blob = blobOf([1, 2, 3, 4, 5]);
    await saveRecording("rec_1", blob, {
      name: "جلسه هفتگی",
      mimeType: "video/webm",
      size: blob.size,
      durationMs: 65_000,
      source: "tab",
      createdAt: 1_700_000_000_000,
    });
    const rec = await getRecording("rec_1");
    expect(rec).not.toBeNull();
    expect(rec.id).toBe("rec_1");
    expect(rec.name).toBe("جلسه هفتگی");
    expect(rec.source).toBe("tab");
    expect(rec.durationMs).toBe(65_000);
    expect(rec.blob).toBeInstanceOf(Blob);
    expect(await rec.blob.arrayBuffer()).toStrictEqual(await blob.arrayBuffer());
  });

  it("rejects invalid save calls", async () => {
    await expect(saveRecording("", new Blob([]))).rejects.toThrow();
    await expect(saveRecording("x", null)).rejects.toThrow();
  });

  it("lists recordings newest first", async () => {
    await saveRecording("a", blobOf([1]), { createdAt: 1_000 });
    await saveRecording("b", blobOf([2]), { createdAt: 3_000 });
    await saveRecording("c", blobOf([3]), { createdAt: 2_000 });
    const all = await listRecordings();
    expect(all.map((r) => r.id)).toEqual(["b", "c", "a"]);
    expect(all.every((r) => r.blob instanceof Blob)).toBe(true);
  });

  it("renames via updateRecording and bumps updatedAt", async () => {
    await saveRecording("r", blobOf([1]), { name: "old", createdAt: 10 });
    const before = await getRecording("r");
    await new Promise((r) => setTimeout(r, 5));
    const updated = await updateRecording("r", { name: "new-name" });
    expect(updated.name).toBe("new-name");
    expect(updated.updatedAt).toBeGreaterThan(before.updatedAt);
    expect((await getRecording("r")).name).toBe("new-name");
  });

  it("throws when updating a missing recording", async () => {
    await expect(updateRecording("ghost", { name: "x" })).rejects.toThrow("not found");
  });

  it("deletes a recording", async () => {
    await saveRecording("d", blobOf([1]));
    await deleteRecording("d");
    expect(await getRecording("d")).toBeNull();
    expect(await listRecordings()).toHaveLength(0);
  });

  it("clears all recordings", async () => {
    await saveRecording("x", blobOf([1]));
    await saveRecording("y", blobOf([2]));
    await clearAllRecordings();
    expect(await listRecordings()).toHaveLength(0);
  });

  it("returns null for missing ids instead of throwing", async () => {
    expect(await getRecording("nope")).toBeNull();
  });

  it("migrates legacy v1 rows (bare Blobs) into v2 wrappers", async () => {
    // Simulate the old schema: wipe the v2 DB, then create a v1 DB with a
    // bare Blob value exactly like the previous release stored them.
    _resetForTests();
    await new Promise((r) => setTimeout(r, 20));
    await new Promise((resolve, reject) => {
      const del = indexedDB.deleteDatabase(DB_NAME);
      del.onsuccess = () => resolve();
      del.onerror = () => reject(del.error);
      del.onblocked = () => resolve(); // proceed once others release
    });
    const legacyBlob = blobOf([9, 9, 9]);
    await new Promise((resolve, reject) => {
      const open = indexedDB.open(DB_NAME, 1);
      open.onupgradeneeded = () => {
        const db = open.result;
        if (!db.objectStoreNames.contains("recordings")) db.createObjectStore("recordings");
      };
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction("recordings", "readwrite");
        tx.objectStore("recordings").put(legacyBlob, "recording_legacy");
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = () => reject(tx.error);
      };
      open.onerror = () => reject(open.error);
    });

    _resetForTests();
    const rec = await getRecording("recording_legacy");
    expect(rec).not.toBeNull();
    expect(rec.blob).toBeInstanceOf(Blob);
    expect(rec.source).toBe("screen");
    expect(rec.id).toBe("recording_legacy");

    // The upgrade must have rewritten the row as a wrapper (DB now at v2).
    const db = await new Promise((resolve, reject) => {
      const open = indexedDB.open(DB_NAME, DB_VERSION);
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const row = await new Promise((resolve, reject) => {
      const tx = db.transaction("recordings", "readonly");
      const req = tx.objectStore("recordings").get("recording_legacy");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    db.close();
    expect(row).not.toBeInstanceOf(Blob);
    expect(row.id).toBe("recording_legacy");
    expect(row.blob).toBeInstanceOf(Blob);
  });

  it("makeWrapper fills safe defaults", () => {
    const blob = blobOf([1]);
    const wrapper = makeWrapper("id", blob, { name: "  " });
    expect(wrapper.name).toBe("id");
    expect(wrapper.mimeType).toBe("video/webm");
    expect(wrapper.source).toBe("screen");
    expect(wrapper.durationMs).toBe(0);
  });
});
