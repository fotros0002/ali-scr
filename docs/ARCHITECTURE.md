# معماری Ali Screen Recorder

این سند معماری نهایی پس از ممیزی و بازنویسی نسخه 1.1.0 را توضیح می‌دهد.

## نمای کلی

```
┌────────────┐  OPEN_RECORDER    ┌──────────────────┐
│   Popup    │ ────────────────▶ │ Background (SW)  │ ──▶ tabs.create(recorder.html)
│ (action)   │  GET_TAB_STREAM_ID│  type: module    │
│            │ ◀──────────────── │                  │
│  gesture   │  tabCapture.get   │  tabCapture      │
│  MediaStreamId({target, consumer})                │
└─────┬──────┘                   └────────┬─────────┘
      │ chrome.storage.session            │ CLAIM_TAB_STREAM (sender.tab.id)
      │  tabStream:<recorderTabId>        ▼
      │                          ┌──────────────────┐
      └────────────────────────▶ │  Recorder page   │
                                 │  getUserMedia /  │
                                 │  getDisplayMedia │
                                 │  MediaRecorder   │
                                 │  AudioContext mix│
                                 └───────┬──────────┘
                                         │ blob + metadata
                                         ▼
                                 ┌──────────────────┐
                                 │ IndexedDB (v2)   │
                                 └───────┬──────────┘
                                         │ id
                                         ▼
                              ┌────────────────────┐
                              │  Preview page      │
                              │  ffmpeg.wasm worker│──▶ MP4(H.264/AAC)/GIF
                              │  progress + cancel │──▶ chrome.downloads
                              └────────────────────┘
```

## اجزا

### Background service worker (`background.js`)
- `"type": "module"` در MV3؛ فاقد DOM است و هرگز MediaRecorder را لمس نمی‌کند.
- روتر پیام (`createMessageRouter`) با **تزریق وابستگی** تا در تست Node هم اجرا شود؛ در runtime واقعی با `chrome.*` رجیستر می‌شود.
- پیام‌های فرستنده خارجی (`sender.id !== runtime.id`) نادیده گرفته می‌شوند؛ payloadها با `validateMessage` اعتبارسنجی می‌شوند.
- `DOWNLOAD_URL` فقط `blob:chrome-extension://<runtime.id>/` را می‌پذیرد؛ نام فایل با `sanitizeFilename` پاک و با `conflictAction: "uniquify"` دانلود می‌شود.
- `CLAIM_TAB_STREAM`: شناسه stream تب که پاپ‌آپ مINT کرده را از `chrome.storage.session` به تب درخواست‌کننده تحویل و کلید را حذف می‌کند (یک‌بارمصرف).

### Popup
- انتخاب منبع (Screen/Tab/Camera)، میکروفون، صدای سیستم/تب، فرمت خروجی (ذخیره در `chrome.storage.local`).
- برای Tab: `chrome.tabCapture.getMediaStreamId` را **در همان کنترل کلیک (user gesture)** صدا می‌زند؛ `targetTabId` تب فعال و `consumerTabId` تب استودیو است. مسیر پشتیبان: درخواست از SW.
- شناسه stream در `chrome.storage.session` با کلید `tabStream:<recorderTabId>` ذخیره می‌شود (فقط contextهای معتبر افزونه، پاک‌سازی خودکار پایان نشست).

### Recorder page
- ماشین وضعیت متمرکز (`canTransition` در `common/utils.js`): idle → requesting → recording → stopping → saving → done / error.
- منابع: `getDisplayMedia` (screen) / `getUserMedia` با `chromeMediaSource: "tab"` (tab) / `getUserMedia` دوربین.
- میکس صدا: یک `AudioContext` مشترک؛ میکروفون + صدای تب → `MediaStreamDestination`؛ در حالت تب مسیر دومی به `audioContext.destination` تا صدای تب برای کاربر شنیده بماند (قابل خاموش‌کردن در تنظیمات). AudioContext در cleanup به‌طور کامل `close()` می‌شود.
- MediaRecorder با انتخاب MIME (vp9/opus → vp8/opus → webm) و timeslice یک‌ثانیه‌ای؛ پایان اشتراک از سمت کروم با رویداد `ended` ترک ویدئو مدیریت و **ضبط تا همان لحظه ذخیره** می‌شود.
- `beforeunload` حین ضبط هشدار می‌دهد؛ `unload` همه ترک‌ها و AudioContext را آزاد می‌کند.
- ذخیره: `saveRecording(id, blob, metadata)` در IndexedDB v2 + هدایت به Preview.

### Storage (`common/storage.js`)
- نسخه ۲: هر رکورد `{ id, blob, name, mimeType, size, durationMs, source, createdAt, updatedAt }`.
- مهاجرت خودکار ردیف‌های نسخه ۱ (Blob خام) با cursor داخل `onupgradeneeded`.
- خطاهای تراکنش (از جمله `QuotaExceededError`) به‌صورت Promise رد شده با `code` و `friendlyMessage` بالا می‌آیند؛ هیچ خطایی بی‌صدا بلعیده نمی‌شود.

### Conversion (`assets/convert/convert.js`)
- Lazy-load: تا اولین تبدیل واقعی هیچ بارگذاری سنگینی رخ نمی‌دهد.
- **بارگذاری صحیح UMD**: `assets/ffmpeg/ffmpeg.js` (UMD رسمی `@ffmpeg/ffmpeg 0.12.15` که `globalThis.FFmpegWASM` را می‌سازد) به‌صورت script کلاسیک در preview.html قبل از ماژول‌ها لود می‌شود؛ worker chunk هم‌نام (`814.ffmpeg.js`) کنارش کپی می‌شود.
- Core: `@ffmpeg/core 0.12.10` **تک‌نخی** (بدون pthreads) → نیازی به SharedArrayBuffer ندارد و CSP فقط `'wasm-unsafe-eval'` می‌خواهد. `workerURL` فقط برای coreهای multi-thread درخواست می‌شود (تشخیص خودکار از `assets/ffmpeg/manifest.json`).
- progress واقعی از event `progress` افزونه ffmpeg (clamp به 0..1)؛ لغو با `AbortSignal` + `ffmpeg.terminate()` و رقابت‌گذاری Promise تا هیچ انتظار معلقی روی worker مرده نماند؛ فایل‌های موقت MEMFS همیشه پاک می‌شوند.
- WEBM عمداً بدون تبدیل برمی‌گردد (هرگز remux/تغییر پسوند نمی‌شود).

### Security
- بدون `host_permissions`، بدون `tabs`، بدون منبع خارجی (CSS/JS/فونت همه محلی).
- CSP: `script-src 'self' 'wasm-unsafe-eval'; object-src 'self'`.
- همه ورودی‌های UI (نام فایل) با `sanitizeFilename` پاک‌سازی می‌شوند؛ پیام‌های runtime اعتبارسنجی می‌شوند؛ هیچ `innerHTML` با داده کاربر استفاده نمی‌شود (فقط متن‌های ترجمه داخلی).
- تبدیل‌ها روی blobهای محلی در worker انجام می‌شود؛ هیچ داده‌ای از origin افزونه خارج نمی‌شود.

## چرا این تصمیم‌ها؟

| تصمیم | دلیل |
| --- | --- |
| صفحه ضبط مستقل (نه offscreen) | ضبط نیاز به UI دارد و عمر آن طولانی است؛ offscreen برای WASM لازم نبود چون core تک‌نخی است |
| تبدیل در Preview | worker داخل صفحه، progress واقعی، بدون نیاز به مجوز offscreen؛ اگر کاربر صفحه را ببندد تبدیل قطع می‌شود (مستند‌شده) |
| storage.session برای stream ID | پاک‌سازی خودکار پایان نشست، بدون افشای شناسه در URL |
| عدم commit باینری WASM | حجم ~۳۰MB؛ بازتولید قطعی با lockfile و اجرا در CI؛ ZIP نهایی شامل همه‌چیز است |
| i18n داخلی (نه chrome.i18n) | تغییر زبان داخل برنامه مستقل از locale مرورگر؛ `_locales` فقط برای manifest/store |
