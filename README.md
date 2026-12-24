# Ali Screen Recorder

A local-first Chrome Manifest V3 screen, tab and camera recorder with a polished compact UI.

## Current implementation

- Screen/window capture through the browser's native capture picker.
- Browser tab capture through `chrome.tabCapture`.
- Camera capture through `getUserMedia`.
- Optional microphone and system/tab audio.
- Recording continues in a dedicated extension tab, not in the popup.
- Local preview, delete and WEBM download.
- English, Persian and Chinese extension metadata.
- MP4 is selected by default in the export UI.

## Important export status

Chrome's MediaRecorder generally records WebM. Renaming that file to `.mp4` or running FFmpeg with `-c copy` does **not** make it a valid H.264 MP4. MP4 and GIF conversion require a compatible local FFmpeg WebAssembly build. The FFmpeg dependencies and vendor script are included, but the compiled vendor binaries are not committed in this initial source snapshot. Run:

```bash
npm install
npm run vendor:ffmpeg
npm run check
```

Verify that `assets/ffmpeg/ffmpeg-core.js`, `ffmpeg-core.wasm`, and `ffmpeg-core.worker.js` exist before loading the extension. The conversion UI intentionally does not generate a fake MP4 when the engine is missing.

## Load in Chrome

1. Open `chrome://extensions`.
2. Enable Developer mode.
3. Choose **Load unpacked** and select this directory.
4. Click the extension icon, choose a source and start recording.

## Known limitations in this initial version

- MP4 H.264 and GIF export are not active until the local FFmpeg conversion engine is integrated and verified.
- Screen audio availability depends on the source and Chrome's capture picker.
- Camera and microphone permissions are requested by the browser at runtime.
- Browser extension storage has quota limits; long recordings may need IndexedDB-backed storage in a future release.

## Privacy

Capture and preview happen locally in the browser. The extension does not upload recordings.
