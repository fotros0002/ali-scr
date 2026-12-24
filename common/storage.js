/**
 * IndexedDB storage for recordings.
 *
 * Schema v2 wraps each Blob with metadata so the library page can show name,
 * duration, size, source and dates without decoding media.
 *   v1 (legacy): value = Blob
 *   v2 (current): value = { id, blob, name, mimeType, size, durationMs,
 *                           source, createdAt, updatedAt }
 * Upgrading transparently migrates legacy rows. All failures are surfaced as
 * rejected promises (never silently swallowed).
 */
const DB_NAME = "ali-screen-recorder";
const DB_VERSION = 2;
const STORE = "recordings";

let dbPromise = null;

function openRecordingDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      const oldVersion = event?.oldVersion ?? request.oldVersion ?? 0;
      if (oldVersion < 2) {
        // Migrate legacy rows (plain Blobs) into the v2 wrapper shape.
        const store = request.transaction.objectStore(STORE);
        const cursorRequest = store.openCursor();
        cursorRequest.onsuccess = () => {
          const cursor = cursorRequest.result;
          if (!cursor) return;
          const value = cursor.value;
          if (value instanceof Blob) {
            cursor.update(makeWrapper(cursor.key, value, {}));
          }
          cursor.continue();
        };
        cursorRequest.onerror = () => {
          request.transaction.abort();
        };
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error("IndexedDB open failed"));
    };
    request.onblocked = () => {
      reject(new Error("IndexedDB upgrade blocked by another open tab"));
    };
  });
  return dbPromise;
}

function makeWrapper(id, blob, meta = {}) {
  const now = Date.now();
  return {
    id: String(id),
    blob,
    name: typeof meta.name === "string" && meta.name.trim() ? meta.name : String(id),
    mimeType: meta.mimeType || blob?.type || "video/webm",
    size: Number.isFinite(meta.size) ? meta.size : blob?.size || 0,
    durationMs: Number.isFinite(meta.durationMs) ? meta.durationMs : 0,
    source: meta.source || "screen",
    createdAt: Number.isFinite(meta.createdAt) ? meta.createdAt : now,
    updatedAt: Number.isFinite(meta.updatedAt) ? meta.updatedAt : now,
  };
}

function runTransaction(mode, executor) {
  return openRecordingDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        let tx;
        try {
          tx = db.transaction(STORE, mode);
        } catch (error) {
          reject(error);
          return;
        }
        let settled = false;
        tx.oncomplete = () => {
          if (!settled) settled = true, resolve(executor.result);
        };
        tx.onabort = tx.onerror = () => {
          if (!settled) {
            settled = true;
            const error = tx.error || new Error("IndexedDB transaction failed");
            if (error?.name === "QuotaExceededError") {
              error.code = "quota";
              error.friendlyMessage = "storage_full";
            }
            reject(error);
          }
        };
        executor.work(tx.objectStore(STORE), tx);
      })
  );
}

async function saveRecording(id, blob, meta = {}) {
  if (!id || typeof id !== "string") throw new Error("saveRecording: id is required");
  if (!(blob instanceof Blob)) throw new Error("saveRecording: blob is required");
  const wrapper = makeWrapper(id, blob, meta);
  await runTransaction("readwrite", {
    work(store) {
      store.put(cloneWithoutBlobMethods(wrapper), id);
    },
    result: wrapper,
  });
  return wrapper;
}

/** Stored records keep structured-clone-safe fields (Blob is fine itself). */
function cloneWithoutBlobMethods(wrapper) {
  return { ...wrapper };
}

async function getRecording(id) {
  return openRecordingDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readonly");
        const req = tx.objectStore(STORE).get(String(id));
        req.onsuccess = () => {
          const value = req.result;
          if (!value) return resolve(null);
          // Legacy row safety net (should be migrated, but stay defensive).
          if (value instanceof Blob) return resolve(makeWrapper(id, value, {}));
          if (!(value.blob instanceof Blob)) return resolve(null);
          resolve({ ...makeWrapper(id, value.blob, value), blob: value.blob });
        };
        req.onerror = () => reject(req.error ?? new Error("IndexedDB read failed"));
      })
  );
}

async function listRecordings() {
  return openRecordingDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readonly");
        const req = tx.objectStore(STORE).getAll();
        req.onsuccess = () => {
          const rows = (req.result || [])
            .filter((row) => row && row.blob instanceof Blob)
            .map((row) => ({ ...row }));
          rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          resolve(rows);
        };
        req.onerror = () => reject(req.error ?? new Error("IndexedDB list failed"));
      })
  );
}

async function updateRecording(id, patch = {}) {
  const existing = await getRecording(id);
  if (!existing) throw new Error(`Recording not found: ${id}`);
  const merged = { ...existing, ...patch, id: String(id), updatedAt: Date.now() };
  await runTransaction("readwrite", {
    work(store) {
      store.put(merged, String(id));
    },
    result: merged,
  });
  return merged;
}

async function deleteRecording(id) {
  await runTransaction("readwrite", {
    work(store) {
      store.delete(String(id));
    },
    result: true,
  });
  return true;
}

async function clearAllRecordings() {
  await runTransaction("readwrite", {
    work(store) {
      store.clear();
    },
    result: true,
  });
  return true;
}

async function estimateUsage() {
  try {
    const { usage = 0, quota = 0 } = (await navigator.storage?.estimate?.()) ?? {};
    return { usage, quota };
  } catch {
    return { usage: 0, quota: 0 };
  }
}

/** Test helper: close and drop the cached connection (fake-indexeddb swaps). */
function _resetForTests() {
  if (dbPromise) {
    dbPromise
      .then((db) => {
        try { db.close(); } catch { /* already closed */ }
      })
      .catch(() => {});
  }
  dbPromise = null;
}

export {
  DB_NAME,
  DB_VERSION,
  STORE,
  openRecordingDB,
  saveRecording,
  getRecording,
  listRecordings,
  updateRecording,
  deleteRecording,
  clearAllRecordings,
  estimateUsage,
  makeWrapper,
  _resetForTests,
};
