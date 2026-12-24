# Ali Screen Recorder

A polished, local-first Chrome Manifest V3 extension for screen, tab and camera recording.

## Features

- Screen/window capture using Chrome's native screen picker.
- Browser tab capture using `chrome.tabCapture`.
- Camera capture using `getUserMedia`.
- Optional microphone and system/tab audio.
- Dedicated recorder tab so closing the popup does not stop capture.
- Local preview, recording deletion and export controls.
- MP4 (H.264) selected by default; WEBM and GIF alternatives.
- English, Persian and Chinese extension metadata.
- IndexedDB-backed recording storage; no cloud upload.

## Install / prepare FFmpeg

The FFmpeg WebAssembly binaries are not committed in this source repository. Install the pinned packages and copy the local runtime assets:

```bash
npm install
npm run vendor:ffmpeg
npm run check
```

The vendor command prepares:
- `assets/ffmpeg/ffmpeg.js`
- `assets/ffmpeg/ffmpeg-core.js`
- `assets/ffmpeg/ffmpeg-core.wasm`
- `assets/ffmpeg/ffmpeg-core.worker.js`

The compiled FFmpeg files are generated locally and are intentionally not checked into Git. If the installed `@ffmpeg/core` package does not contain the worker file, the vendor step will report the missing asset and stop; use a compatible package build before loading the extension.

## Load in Chrome

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Select **Load unpacked** and choose the project directory.
4. Open a normal web tab, click the extension, choose Screen, Browser tab or Camera, then click **Start recording**.
5. In the recorder tab, grant the requested Chrome capture permissions.
6. Stop the recording and open Preview & Export.

## Export behavior

- WEBM downloads the original MediaRecorder output without transcoding.
- MP4 is transcoded locally to H.264 / AAC using FFmpeg WASM.
- GIF is generated locally using an FPS/scale filter and palette generation.
- The MP4 quality selector controls the H.264 CRF value.

The extension never changes a WebM filename to `.mp4` or pretends a remux is a valid H.264 conversion.

## Notes

- Actual screen/system audio availability depends on the source chosen in Chrome's picker and browser/OS support.
- Long recordings consume local browser storage and memory during export. IndexedDB quota is browser-managed.
- This repository has not yet been tested on every Chrome/OS combination. Verify capture, audio and all export formats on the target machine before production release.

## Privacy

Capture, storage, preview and conversion run locally in the browser. The extension does not upload recordings.
