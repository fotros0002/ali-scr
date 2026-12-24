# معماری Ali Screen Recorder

این سند معماری نسخه 1.2.0 را توضیح می‌دهد: ضبط مستقیم MP4 بدون مرحله تبدیل.

## نمای کلی

```
┌────────────┐  OPEN_RECORDER    ┌──────────────────┐
│   Popup    │ ────────────────▶ │ Background (SW)  │ ──▶ tabs.create(recorder.html)
│ (action)   │  GET_TAB_STREAM_ID│  type: module    │ ◀── SET_BADGE / CLEAR_BADGE (timer)
│            │ ◀──────────────── │  action badge    │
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
                                 │  (MP4 H.264/AAC) │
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
                              │  direct MP4 blob   │──▶ chrome.downloads
                              └────────────────────┘
```

## اجزا

### Background service worker (`background.js`)
- `"type": "module"` در MV3؛ فاقد DOM است و هرگز MediaRecorder را لمس نمی‌کند.
- روتر پیام (`createMessageRouter`) با **تزریق وابستگی** تا در تست Node هم اجرا شود؛ در runtime واقعی با `chrome.*` رجیستر می‌شود.
- پیام‌های فرستنده خارجی (`sender.id !== runtime.id`) نادیده گرفته می‌شوند؛ payloadها با `validateMessage` اعتبارسنجی می‌شوند.
- `SET_BADGE` / `CLEAR_BADGE`: بج اکشن (پس‌زمینه قرمز، متن سفید) و tooltip را به‌روز می‌کند. با بسته‌شدن تب ضبط (`tabs.onRemoved`) بج پاک می‌شود.
- `DOWNLOAD_URL` فقط `blob:chrome-extension://<runtime.id>/` را می‌پذیرد؛ نام فایل با `sanitizeFilename` پاک و با `conflictAction: "uniquify"` دانلود می‌شود.
- `CLAIM_TAB_STREAM`: شناسه stream تب که پاپ‌آپ mint کرده را از `chrome.storage.session` به تب درخواست‌کننده تحویل و کلید را حذف می‌کند (یک‌بارمصرف).

### Popup
- UI مینیمال و کوچک (عرض ۳۰۰ پیکسل): انتخاب منبع (Screen/Tab/Camera)، میکروفون، صدای سیستم/تب، دکمه شروع و لینک‌های فوتر. انتخاب فرمت/کیفیت حذف شده چون خروجی همیشه MP4 است.
- برای Tab: `chrome.tabCapture.getMediaStreamId` را **در همان کنترل کلیک (user gesture)** صدا می‌زند؛ `targetTabId` تب فعال و `consumerTabId` تب استودیو است. مسیر پشتیبان: درخواست از SW.
- شناسه stream در `chrome.storage.session` با کلید `tabStream:<recorderTabId>` ذخیره می‌شود (فقط contextهای معتبر افزونه، پاک‌سازی خودکار پایان نشست).

### Recorder page
- ماشین وضعیت متمرکز (`canTransition` در `common/utils.js`): idle → requesting → recording → stopping → saving → done / error.
- منابع: `getDisplayMedia` (screen) / `getUserMedia` با `chromeMediaSource: "tab"` (tab) / `getUserMedia` دوربین.
- میکس صدا: یک `AudioContext` مشترک؛ میکروفون + صدای تب → `MediaStreamDestination`؛ در حالت تب مسیر دومی به `audioContext.destination` تا صدای تب برای کاربر شنیده بماند (قابل خاموش‌کردن در تنظیمات). AudioContext در cleanup به‌طور کامل `close()` می‌شود.
- `MediaRecorder` با MIME مستقیم MP4 (`video/mp4;codecs=avc1,mp4a.40.2` → `video/mp4;codecs=avc1` → `video/mp4`) و `recorder.start()` بدون timeslice تا فایل MP4 کامل نهایی شود. اگر مرورگر MP4 را پشتیبانی نکند، خطای `err_mp4_unsupported` نمایش داده می‌شود.
- **شمارنده بج**: هر ثانیه (داخل همان interval تایمر صفحه) پیام `SET_BADGE` با متن فشرده (`formatBadgeDuration`: `M:SS` زیر یک ساعت، `HhMM` از یک ساعت به بعد) و tooltip شامل زمان کامل (`formatDuration`: `MM:SS` یا `H:MM:SS`) به service worker ارسال می‌شود. با توقف/لغو/خطا/بستن صفحه `CLEAR_BADGE` فرستاده می‌شود. SW خودش interval ندارد تا با suspend شدن از بین نرود.
- پایان اشتراک از سمت کروم با رویداد `ended` ترک ویدئو مدیریت و **ضبط تا همان لحظه ذخیره** می‌شود.
- `beforeunload` حین ضبط هشدار می‌دهد؛ `unload` همه ترک‌ها، AudioContext و بج را آزاد می‌کند.
- ذخیره: `saveRecording(id, blob, metadata)` در IndexedDB v2 با نوع `video/mp4` + هدایت به Preview.

### Storage (`common/storage.js`)
- نسخه ۲: هر رکورد `{ id, blob, name, mimeType, size, durationMs, source, createdAt, updatedAt }`.
- مهاجرت خودکار ردیف‌های نسخه ۱ (Blob خام) با cursor داخل `onupgradeneeded`.
- خطاهای تراکنش (از جمله `QuotaExceededError`) به‌صورت Promise رد شده با `code` و `friendlyMessage` بالا می‌آیند؛ هیچ خطایی بی‌صدا بلعیده نمی‌شود.

### Preview (`preview/preview.js`)
- پخش blob ذخیره‌شده، نمایش متادیتا، تغییر نام و حذف.
- **دانلود مستقیم**: همان `record.blob` (که از قبل MP4 معتبر است) با نام `<record.name>.mp4` از طریق `DOWNLOAD_URL` دانلود می‌شود؛ هیچ تبدیل، remux یا کتابخانه‌ای لازم نیست.

### Security
- بدون `host_permissions`، بدون `tabs`، بدون منبع خارجی (CSS/JS/فونت همه محلی).
- CSP: `script-src 'self'; object-src 'self'` (بدون wasm/eval).
- همه ورودی‌های UI (نام فایل) با `sanitizeFilename` پاک‌سازی می‌شوند؛ پیام‌های runtime اعتبارسنجی می‌شوند؛ هیچ `innerHTML` با داده کاربر استفاده نمی‌شود (فقط متن‌های ترجمه داخلی).
- داده‌ها از origin افزونه خارج نمی‌شوند؛ دانلود فقط blob هم‌origin.

## چرا این تصمیم‌ها؟

| تصمیم | دلیل |
| --- | --- |
| ضبط مستقیم MP4 با MediaRecorder | Chrome 126+ خودش H.264/AAC را در MP4 می‌نویسد؛ حذف کامل FFmpeg WASM (~۳۰MB)، مرحله تبدیل، progress و خطاهای موتور |
| صفحه ضبط مستقل (نه offscreen) | ضبط نیاز به UI دارد و عمر آن طولانی است |
| بج با پیام‌های صفحه ضبط | interval در SW با suspend شدن از بین می‌رود؛ صفحه ضبط در تمام مدت ضبط زنده است |
| storage.session برای stream ID | پاک‌سازی خودکار پایان نشست، بدون افشای شناسه در URL |
| i18n داخلی (نه chrome.i18n) | تغییر زبان داخل برنامه مستقل از locale مرورگر؛ `_locales` فقط برای manifest/store |
