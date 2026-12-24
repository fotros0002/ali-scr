import { describe, it, expect, beforeEach } from "vitest";
import { createMessageRouter } from "../../background.js";

/** Fake chrome environment mirroring the pieces the service worker touches. */
function makeEnv() {
  const state = {
    created: [],
    downloads: [],
    session: new Map(),
    lastError: null,
    getMediaStreamIdResult: "stream-abc",
    badge: { text: "", title: "", background: null, textColor: null },
  };
  const env = {
    runtime: {
      id: "test-ext-id",
      getURL: (p) => `chrome-extension://test-ext-id/${p}`,
    },
    tabs: {
      create: async (options) => {
        state.created.push(options);
        return { id: 777 };
      },
    },
    tabCapture: {
      getMediaStreamId: (options, callback) => {
        if (state.lastError) {
          callback(undefined);
        } else {
          callback(state.getMediaStreamIdResult);
        }
      },
    },
    downloads: {
      download: async (options) => {
        state.downloads.push(options);
        return 42;
      },
    },
    storage: {
      session: {
        get: async (key) => (state.session.has(key) ? { [key]: state.session.get(key) } : {}),
        remove: async (key) => {
          state.session.delete(key);
        },
        set: async (key, value) => {
          state.session.set(key, value);
        },
      },
    },
    action: {
      setBadgeText: ({ text }) => {
        state.badge.text = text;
      },
      setBadgeBackgroundColor: ({ color }) => {
        state.badge.background = color;
      },
      setBadgeTextColor: ({ color }) => {
        state.badge.textColor = color;
      },
      setTitle: ({ title }) => {
        state.badge.title = title;
      },
    },
    lastError: () => state.lastError,
    state,
  };
  return env;
}

function makeRouter() {
  const env = makeEnv();
  const router = createMessageRouter(env);
  const send = (message, sender = { id: "test-ext-id" }) =>
    new Promise((resolve) => {
      router.route(message, sender, resolve);
    });
  return { router, env, send };
}

beforeEach(() => {});

describe("service worker message router", () => {
  it("ignores messages from other extensions", async () => {
    const { router, send } = makeRouter();
    const responded = [];
    const handled = router.route(
      { type: "OPEN_RECORDER", mode: "screen" },
      { id: "malicious-extension" },
      (payload) => responded.push(payload)
    );
    expect(handled).toBe(false);
    await new Promise((r) => setTimeout(r, 10));
    expect(responded).toHaveLength(0);
    void send;
  });

  it("rejects unknown and malformed payloads", async () => {
    const { send } = makeRouter();
    await expect(send({ type: "TOTALLY_UNKNOWN" })).resolves.toEqual({ ok: false, error: "INVALID_MESSAGE" });
    await expect(send({ type: "OPEN_RECORDER", mode: "kernel" })).resolves.toEqual({ ok: false, error: "INVALID_MESSAGE" });
    await expect(send(null)).resolves.toEqual({ ok: false, error: "INVALID_MESSAGE" });
    await expect(send({ type: "GET_TAB_STREAM_ID", tabId: "7" })).resolves.toEqual({ ok: false, error: "INVALID_MESSAGE" });
    await expect(send({ type: "DOWNLOAD_URL", url: 5, filename: 6 })).resolves.toEqual({ ok: false, error: "INVALID_MESSAGE" });
    await expect(send({ type: "SET_BADGE", text: "123456789" })).resolves.toEqual({ ok: false, error: "INVALID_MESSAGE" });
  });

  it("opens the recorder tab with normalized parameters", async () => {
    const { env, send } = makeRouter();
    const response = await send({ type: "OPEN_RECORDER", mode: "tab", mic: false, sysAudio: true });
    expect(response).toEqual({ ok: true, tabId: 777 });
    expect(env.state.created[0].url).toBe("chrome-extension://test-ext-id/recorder/recorder.html?mode=tab&mic=false&sysAudio=true");
  });

  it("normalizes missing booleans to true (default-on capture settings)", async () => {
    const { env, send } = makeRouter();
    await send({ type: "OPEN_RECORDER", mode: "screen" });
    expect(env.state.created[0].url).toContain("mic=true&sysAudio=true");
  });

  it("mints a tab capture stream id and surfaces lastError", async () => {
    const { env, send } = makeRouter();
    await expect(send({ type: "GET_TAB_STREAM_ID", tabId: 12 })).resolves.toEqual({ ok: true, streamId: "stream-abc" });
    env.state.lastError = { message: "Extension has not been invoked" };
    await expect(send({ type: "GET_TAB_STREAM_ID", tabId: 12 })).resolves.toEqual({
      ok: false,
      error: "Extension has not been invoked",
    });
  });

  it("hands the popup-acquired stream to the claiming recorder tab", async () => {
    const { env, send } = makeRouter();
    // Popup flow: mint a stream id for the target tab, then store it for the recorder tab.
    const stream = await send({ type: "GET_TAB_STREAM_ID", tabId: 55 });
    expect(stream.ok).toBe(true);
    await env.storage.session.set("tabStream:777", { ok: true, streamId: stream.streamId });

    const claimed = await send({ type: "CLAIM_TAB_STREAM" }, { id: "test-ext-id", tab: { id: 777 } });
    expect(claimed).toEqual({ ok: true, streamId: "stream-abc" });
    expect(env.state.session.has("tabStream:777")).toBe(false); // one-time handoff
  });

  it("answers NO_TAB_STREAM when nothing was stored for the claiming tab", async () => {
    const { send } = makeRouter();
    await expect(send({ type: "CLAIM_TAB_STREAM" }, { id: "test-ext-id", tab: { id: 999 } })).resolves.toEqual({
      ok: false,
      error: "NO_TAB_STREAM",
    });
  });

  it("passes through a stored failure entry (popup could not capture)", async () => {
    const { env, send } = makeRouter();
    await env.storage.session.set("tabStream:777", { ok: false, error: "TAB_CAPTURE_FAILED" });
    await expect(send({ type: "CLAIM_TAB_STREAM" }, { id: "test-ext-id", tab: { id: 777 } })).resolves.toEqual({
      ok: false,
      error: "TAB_CAPTURE_FAILED",
    });
  });

  it("shows the recording timer on the badge and full time in the title", async () => {
    const { env, send } = makeRouter();
    const response = await send(
      { type: "SET_BADGE", text: "4:07", title: "RECORDING · 00:04:07" },
      { id: "test-ext-id", tab: { id: 777 } }
    );
    expect(response).toEqual({ ok: true });
    expect(env.state.badge.text).toBe("4:07");
    expect(env.state.badge.title).toBe("RECORDING · 00:04:07");
    expect(env.state.badge.background).toMatch(/^#[0-9a-f]{6}$/i);
    expect(env.state.badge.textColor).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it("clears the badge when recording ends", async () => {
    const { env, send } = makeRouter();
    await send({ type: "SET_BADGE", text: "0:05", title: "RECORDING · 00:00:05" }, { id: "test-ext-id", tab: { id: 777 } });
    await expect(send({ type: "CLEAR_BADGE" }, { id: "test-ext-id", tab: { id: 777 } })).resolves.toEqual({ ok: true });
    expect(env.state.badge.text).toBe("");
    expect(env.state.badge.title).toBe("");
  });

  it("clears the badge when the owning recorder tab is closed", async () => {
    const { router, env, send } = makeRouter();
    await send({ type: "SET_BADGE", text: "1:10", title: "RECORDING · 00:01:10" }, { id: "test-ext-id", tab: { id: 777 } });
    router.handleTabRemoved(555); // unrelated tab
    expect(env.state.badge.text).toBe("1:10");
    router.handleTabRemoved(777);
    expect(env.state.badge.text).toBe("");
    expect(env.state.badge.title).toBe("");
  });

  it("downloads only same-origin blob URLs", async () => {
    const { send } = makeRouter();
    await expect(
      send({ type: "DOWNLOAD_URL", url: "https://evil.example/video.mp4", filename: "x.mp4" })
    ).resolves.toEqual({ ok: false, error: "URL_NOT_ALLOWED" });
    await expect(
      send({ type: "DOWNLOAD_URL", url: "blob:chrome-extension://other-ext/x", filename: "x.mp4" })
    ).resolves.toEqual({ ok: false, error: "URL_NOT_ALLOWED" });
    await expect(
      send({ type: "DOWNLOAD_URL", url: "blob:chrome-extension://test-ext-id/abc-123", filename: "clip.mp4" })
    ).resolves.toEqual({ ok: true, downloadId: 42 });
  });

  it("sanitizes download filenames and forces uniquify", async () => {
    const { env, send } = makeRouter();
    await send({ type: "DOWNLOAD_URL", url: "blob:chrome-extension://test-ext-id/x", filename: "my: rec*ord?.mp4" });
    const call = env.state.downloads[0];
    expect(call.filename).toBe("my- rec-ord-.mp4");
    expect(call.conflictAction).toBe("uniquify");
    expect(call.saveAs).toBe(false);
  });

  it("defaults a missing extension to .mp4", async () => {
    const { env, send } = makeRouter();
    await send({ type: "DOWNLOAD_URL", url: "blob:chrome-extension://test-ext-id/x", filename: "clip" });
    expect(env.state.downloads[0].filename).toBe("clip.mp4");
  });

  it("keeps an explicit .mp4 extension intact", async () => {
    const { env, send } = makeRouter();
    await send({ type: "DOWNLOAD_URL", url: "blob:chrome-extension://test-ext-id/x", filename: "session.MP4" });
    expect(env.state.downloads[0].filename).toBe("session.MP4");
  });

  it("propagates download failures", async () => {
    const { env, send } = makeRouter();
    env.downloads.download = async () => {
      throw new Error("Download interrupted by the user");
    };
    const response = await send({ type: "DOWNLOAD_URL", url: "blob:chrome-extension://test-ext-id/x", filename: "a.mp4" });
    expect(response.ok).toBe(false);
    expect(response.error).toBe("Download interrupted by the user");
  });
});
