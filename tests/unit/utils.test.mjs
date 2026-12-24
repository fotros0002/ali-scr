import { describe, it, expect } from "vitest";
import {
  DEFAULT_FORMAT,
  FORMATS,
  MP4_QUALITY,
  sanitizeFilename,
  formatDuration,
  formatBytes,
  formatTimestamp,
  pickRecorderMime,
  buildMp4Args,
  buildGifArgs,
  buildConvertArgs,
  makeRecordingId,
  defaultRecordingName,
  canTransition,
  isRecordMode,
  isFormat,
  validateMessage,
} from "../../common/utils.js";

describe("format mapping", () => {
  it("defaults to MP4 and exposes the three formats", () => {
    expect(DEFAULT_FORMAT).toBe("mp4");
    expect(FORMATS).toEqual(["mp4", "webm", "gif"]);
    expect(isFormat("mp4")).toBe(true);
    expect(isFormat("avi")).toBe(false);
  });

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
    expect(out).not.toMatch(/[\u0000:*?"<>|]/);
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
  it("formats durations as mm:ss and h:mm:ss", () => {
    expect(formatDuration(0)).toBe("00:00");
    expect(formatDuration(59_400)).toBe("00:59");
    expect(formatDuration(61_000)).toBe("01:01");
    expect(formatDuration(3_661_000)).toBe("1:01:01");
    expect(formatDuration(-5)).toBe("00:00");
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

describe("recorder mime selection", () => {
  it("prefers vp9+opus when supported", () => {
    const supported = (t) => t.includes("vp9");
    expect(pickRecorderMime(supported)).toBe("video/webm;codecs=vp9,opus");
  });

  it("falls back through vp8 to bare webm", () => {
    expect(pickRecorderMime((t) => t.includes("vp8"))).toBe("video/webm;codecs=vp8,opus");
    expect(pickRecorderMime((t) => t === "video/webm")).toBe("video/webm");
    expect(pickRecorderMime(() => false)).toBe("");
  });
});

describe("ffmpeg argument builders", () => {
  it("builds a real H.264 MP4 command", () => {
    const args = buildMp4Args({ input: "in.webm", output: "out.mp4", crf: 23, hasAudio: true });
    expect(args).toContain("libx264");
    expect(args).toContain("-crf");
    expect(args[args.indexOf("-crf") + 1]).toBe("23");
    expect(args).toContain("yuv420p");
    expect(args).toContain("+faststart");
    expect(args).toContain("aac");
    expect(args[args.length - 1]).toBe("out.mp4");
    expect(args[args.indexOf("-i") + 1]).toBe("in.webm");
  });

  it("omits audio flags for audio-less MP4 exports", () => {
    const args = buildMp4Args({ input: "i.webm", output: "o.mp4", hasAudio: false });
    expect(args).not.toContain("aac");
  });

  it("clamps CRF to the sane range", () => {
    const args = buildMp4Args({ input: "i", output: "o", crf: 3, hasAudio: false });
    expect(args[args.indexOf("-crf") + 1]).toBe("14");
    const args2 = buildMp4Args({ input: "i", output: "o", crf: 99, hasAudio: false });
    expect(args2[args2.indexOf("-crf") + 1]).toBe("34");
  });

  it("builds an animated GIF command with palette", () => {
    const args = buildGifArgs({ input: "in.webm", output: "out.gif" });
    expect(args).toContain("-an"); // GIF has no audio
    expect(args.join(" ")).toContain("palettegen");
    expect(args.join(" ")).toContain("paletteuse");
    expect(args.join(" ")).toContain("scale=640:-2");
    expect(args).toContain("-loop");
    expect(args[args.indexOf("-loop") + 1]).toBe("0");
    expect(args[args.length - 1]).toBe("out.gif");
  });

  it("passes WEBM through without transcoding", () => {
    expect(buildConvertArgs("webm", { input: "i", output: "o" })).toBeNull();
    expect(buildConvertArgs("mp4", { input: "i", output: "o" })).toBeInstanceOf(Array);
    expect(buildConvertArgs("gif", { input: "i", output: "o" })).toBeInstanceOf(Array);
  });

  it("exposes the MP4 quality preset mapping", () => {
    expect(MP4_QUALITY).toEqual({ high: 18, balanced: 23, compact: 28 });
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
});
