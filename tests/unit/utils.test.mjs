import { describe, it, expect } from "vitest";
import {
  RECORDER_MIME_CANDIDATES,
  sanitizeFilename,
  formatDuration,
  formatBadgeDuration,
  formatBytes,
  formatTimestamp,
  pickRecorderMime,
  makeRecordingId,
  defaultRecordingName,
  canTransition,
  isRecordMode,
  validateMessage,
} from "../../common/utils.js";

describe("recording modes", () => {
  it("validates record modes", () => {
    expect(isRecordMode("screen")).toBe(true);
    expect(isRecordMode("tab")).toBe(true);
    expect(isRecordMode("camera")).toBe(true);
    expect(isRecordMode("window")).toBe(false);
    expect(isRecordMode(undefined)).toBe(false);
  });
});

describe("sanitizeFilename", () => {
  it("blocks path traversal", () => {
    expect(sanitizeFilename("../../etc/passwd")).toBe("-.-etc-passwd");
    expect(sanitizeFilename("..\\..\\windows\\system32")).not.toMatch(/\\|\.\./);
    expect(sanitizeFilename("a/../..//b")).not.toMatch(/\.\.|\/|\\/);
  });

  it("strips control characters and illegal filesystem characters", () => {
    const out = sanitizeFilename("rec\u0000ording: *?\"<>|x");
    expect(out).not.toMatch(/[\u0000:*?\"<>|]/);
    expect(out).toContain("x");
  });

  it("falls back for empty and dot-only names", () => {
    expect(sanitizeFilename("")).toBe("ali-recording");
    expect(sanitizeFilename("...")).toBe("ali-recording");
    expect(sanitizeFilename(null)).toBe("ali-recording");
    expect(sanitizeFilename(undefined, "custom")).toBe("custom");
  });

  it("handles Windows reserved device names", () => {
    expect(sanitizeFilename("CON")).toMatch(/ali-recording-CON/);
    expect(sanitizeFilename("com1")).toMatch(/ali-recording-com1/);
  });

  it("truncates very long names and trims whitespace", () => {
    const out = sanitizeFilename("  " + "a".repeat(300) + "  ");
    expect(out.length).toBeLessThanOrEqual(80);
    expect(out.startsWith("a")).toBe(true);
    expect(out.endsWith("a")).toBe(true);
  });

  it("keeps safe Persian and CJK names", () => {
    expect(sanitizeFilename("ضبط جلسه")).toBe("ضبط جلسه");
    expect(sanitizeFilename("录制 会议")).toBe("录制 会议");
  });
});

describe("formatting", () => {
  it("formats full durations as mm:ss and h:mm:ss", () => {
    expect(formatDuration(0)).toBe("00:00");
    expect(formatDuration(59_400)).toBe("00:59");
    expect(formatDuration(61_000)).toBe("01:01");
    expect(formatDuration(3_661_000)).toBe("1:01:01");
    expect(formatDuration(-5)).toBe("00:00");
  });

  it("formats compact badge text that stays short", () => {
    expect(formatBadgeDuration(0)).toBe("0:00");
    expect(formatBadgeDuration(59_400)).toBe("0:59");
    expect(formatBadgeDuration(61_000)).toBe("1:01");
    expect(formatBadgeDuration(599_000)).toBe("9:59");
    expect(formatBadgeDuration(3_599_000)).toBe("59:59");
    expect(formatBadgeDuration(3_600_000)).toBe("1h00");
    expect(formatBadgeDuration(3_661_000)).toBe("1h01");
    expect(formatBadgeDuration(39_600_000)).toBe("11h00");
    expect(formatBadgeDuration(-5)).toBe("0:00");
    // Chrome shows about four characters on the badge; the compact form fits.
    for (const ms of [0, 59_000, 599_000, 3_599_000, 3_600_000, 39_600_000]) {
      expect(formatBadgeDuration(ms).length).toBeLessThanOrEqual(5);
    }
  });

  it("formats byte sizes", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1023)).toBe("1023 B");
    expect(formatBytes(1024)).toBe("1.00 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.00 MB");
    expect(formatBytes(1.5 * 1024 ** 3)).toBe("1.50 GB");
    expect(formatBytes(undefined)).toBe("0 B");
  });

  it("formats timestamps without throwing", () => {
    const out = formatTimestamp(1766500000000, "en-US");
    expect(typeof out).toBe("string");
    expect(out.length).toBeGreaterThan(3);
  });
});

describe("direct MP4 recorder mime selection", () => {
  it("offers only MP4 candidates", () => {
    expect(RECORDER_MIME_CANDIDATES.length).toBeGreaterThan(0);
    for (const type of RECORDER_MIME_CANDIDATES) {
      expect(type.startsWith("video/mp4")).toBe(true);
    }
  });

  it("prefers H.264 + AAC MP4 when supported", () => {
    const supported = (t) => t === "video/mp4;codecs=avc1,mp4a.40.2";
    expect(pickRecorderMime(supported)).toBe("video/mp4;codecs=avc1,mp4a.40.2");
  });

  it("falls back to avc1 and bare mp4, and returns empty when unsupported", () => {
    expect(pickRecorderMime((t) => t === "video/mp4;codecs=avc1")).toBe("video/mp4;codecs=avc1");
    expect(pickRecorderMime((t) => t === "video/mp4")).toBe("video/mp4");
    expect(pickRecorderMime((t) => t.includes("webm"))).toBe("");
    expect(pickRecorderMime(() => false)).toBe("");
  });
});

describe("recorder state machine", () => {
  it("allows the legal lifecycle", () => {
    expect(canTransition("idle", "requesting")).toBe(true);
    expect(canTransition("requesting", "recording")).toBe(true);
    expect(canTransition("recording", "stopping")).toBe(true);
    expect(canTransition("stopping", "saving")).toBe(true);
    expect(canTransition("saving", "done")).toBe(true);
    expect(canTransition("done", "idle")).toBe(true);
  });

  it("allows cancel and error recovery", () => {
    expect(canTransition("stopping", "idle")).toBe(true);
    expect(canTransition("requesting", "error")).toBe(true);
    expect(canTransition("error", "idle")).toBe(true);
    expect(canTransition("saving", "error")).toBe(true);
  });

  it("treats same-state updates as idempotent no-ops (init safety)", () => {
    expect(canTransition("idle", "idle")).toBe(true);
    expect(canTransition("done", "done")).toBe(true);
  });

  it("rejects illegal jumps", () => {
    expect(canTransition("idle", "recording")).toBe(false);
    expect(canTransition("recording", "idle")).toBe(false);
    expect(canTransition("recording", "done")).toBe(false);
    expect(canTransition("done", "recording")).toBe(false);
    expect(canTransition("idle", "done")).toBe(false);
  });
});

describe("ids and default names", () => {
  it("creates unique recording ids", () => {
    const a = makeRecordingId(1_000, 0.5);
    const b = makeRecordingId(1_000, 0.75);
    expect(a).not.toBe(b);
    expect(a).toMatch(/^rec_[0-9a-z]+_[0-9a-z]+$/);
  });

  it("builds sortable default names", () => {
    const name = defaultRecordingName(new Date("2026-12-24T10:11:12").getTime());
    expect(name).toBe("ali-recording-2026-12-24_10-11-12");
  });
});

describe("message validation", () => {
  it("accepts well-formed messages", () => {
    expect(validateMessage({ type: "OPEN_RECORDER", mode: "tab" })).not.toBeNull();
    expect(validateMessage({ type: "GET_TAB_STREAM_ID", tabId: 12 })).not.toBeNull();
    expect(validateMessage({ type: "CLAIM_TAB_STREAM" })).not.toBeNull();
    expect(validateMessage({ type: "DOWNLOAD_URL", url: "blob:chrome-extension://x/y", filename: "a.mp4" })).not.toBeNull();
    expect(validateMessage({ type: "SET_BADGE", text: "1:05", title: "RECORDING · 00:01:05" })).not.toBeNull();
    expect(validateMessage({ type: "CLEAR_BADGE" })).not.toBeNull();
  });

  it("rejects malformed messages", () => {
    expect(validateMessage(null)).toBeNull();
    expect(validateMessage("hello")).toBeNull();
    expect(validateMessage({ type: "OPEN_RECORDER", mode: "/kernel" })).toBeNull();
    expect(validateMessage({ type: "GET_TAB_STREAM_ID", tabId: -3 })).toBeNull();
    expect(validateMessage({ type: "GET_TAB_STREAM_ID", tabId: "12" })).toBeNull();
    expect(validateMessage({ type: "DOWNLOAD_URL" })).toBeNull();
    expect(validateMessage({ type: "DOWNLOAD_URL", url: 5, filename: "a.mp4" })).toBeNull();
    expect(validateMessage({ type: "TOTALLY_UNKNOWN" })).toBeNull();
  });

  it("bounds badge payloads", () => {
    expect(validateMessage({ type: "SET_BADGE" })).toBeNull();
    expect(validateMessage({ type: "SET_BADGE", text: "" })).toBeNull();
    expect(validateMessage({ type: "SET_BADGE", text: "   " })).toBeNull();
    expect(validateMessage({ type: "SET_BADGE", text: "123456789" })).toBeNull();
    expect(validateMessage({ type: "SET_BADGE", text: "1:05", title: 42 })).toBeNull();
    expect(validateMessage({ type: "SET_BADGE", text: "1:05", title: "x".repeat(161) })).toBeNull();
  });
});
