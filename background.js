chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "OPEN_RECORDER") {
    const query = new URLSearchParams({ mode: message.mode || "screen", mic: String(message.mic !== false), tabId: String(message.tabId || "") });
    chrome.tabs.create({ url: chrome.runtime.getURL("recorder/recorder.html?"+query) })
      .then(tab => sendResponse({ ok: true, tabId: tab.id }))
      .catch(error => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message?.type === "GET_TAB_STREAM_ID") {
    chrome.tabCapture.getMediaStreamId({ targetTabId: message.tabId }, streamId => {
      const error = chrome.runtime.lastError;
      sendResponse(error ? { ok: false, error: error.message } : { ok: true, streamId });
    });
    return true;
  }
  if (message?.type === "DOWNLOAD_URL") {
    chrome.downloads.download({ url: message.url, filename: message.filename, saveAs: true })
      .then(downloadId => sendResponse({ ok: true, downloadId }))
      .catch(error => sendResponse({ ok: false, error: error.message }));
    return true;
  }
});