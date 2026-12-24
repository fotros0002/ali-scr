# راهنمای توسعه

## پیش‌نیازها

- Node.js ≥ 20 (توسعه روی Node 24 انجام شده)، npm ≥ 10
- کروم ≥ 126 (`minimum_chrome_version` در manifest؛ ضبط مستقیم MP4)
- لینوکس برای E2E: `xvfb-run` (نیازی به `ffmpeg`/`ffprobe` نیست)

## گردش کار روزانه

```bash
npm ci                  # اولین بار و بعد از هر تغییر در package.json
npm run build           # syntax check + ZIP
npm run test:static     # سریع (~۱ ثانیه)
npx vitest run tests/unit tests/integration
xvfb-run -a npm run test:e2e    # فقط لینوکس
```

سبک کد:

- ES Modules همه‌جا؛ manifest background با `"type": "module"`.
- منطق قابل تست در `common/` (بدون وابستگی به `chrome`)؛ صفحات فقط glue code هستند.
- هیچ hardcoded متنی در UI؛ همه رشته‌ها با `data-i18n` و دیکشنری `common/i18n.js` (کلیدها باید در سه زبان موجود باشند — تست استاتیک جلوی ناقصی را می‌گیرد).
- هر منبعی که باز می‌شود (ترک‌ها، AudioContext، timer، Object URL، بج) باید مسیر release مشخص داشته باشد.
- همه پیام‌های runtime از `validateMessage` عبور می‌کنند؛ پیام از فرستنده خارجی نادیده گرفته می‌شود.

## ضبط MP4 مستقیم

- `common/utils.js` → `pickRecorderMime()` فقط کاندیدهای `video/mp4` را برمی‌گرداند (`avc1,mp4a.40.2` → `avc1` → `video/mp4`). خالی‌بودن نتیجه یعنی مرورگر پشتیبانی نمی‌کند (`err_mp4_unsupported`).
- `recorder/recorder.js` با `recorder.start()` بدون timeslice ضبط می‌کند و در پایان یک `Blob` با نوع `video/mp4` می‌سازد.
- هیچ مرحله تبدیل، WebAssembly یا وابستگی FFmpeg در پروژه نیست؛ وابستگی‌های runtime فقط فونت Vazirmatn است.

## شمارنده بج

- `formatBadgeDuration(ms)` در `common/utils.js`: زیر یک ساعت `M:SS`، از یک ساعت به بعد `HhMM`؛ `formatDuration(ms)` زمان کامل را برای tooltip می‌دهد.
- صفحه ضبط هر ثانیه `SET_BADGE` (`{ text, title }`) به service worker می‌فرستد و در توقف/لغو/خطا/بستن `CLEAR_BADGE`.
- SW با `chrome.action.setBadgeText / setBadgeBackgroundColor / setBadgeTextColor / setTitle` اعمال می‌کند و در `chrome.tabs.onRemoved` بج تب ضبط را پاک می‌کند.

## افزودن تست

- واحد: `tests/unit/<topic>.test.mjs` (Vitest، محیط Node).
- یکپارچه: `tests/integration/` — chrome ساختگی با `createMessageRouter` یا fake-indexeddb.
- E2E: `tests/e2e/NN-name.spec.mjs` با فیکسچرهای `tests/e2e/fixtures.mjs`؛ صفحه ضبط را با `data-state` روی body و hookهای `window.__recorder / __preview / __library` به‌صورت قطعی تست کنید. اعتبارسنجی MP4 با `inspectMp4(file)` (خواندن مستقیم بایت‌ها) انجام می‌شود و به ابزار بیرونی نیاز ندارد.

## انتشار

1. مطمئن شوید همه تست‌ها سبز است (لوکال + CI).
2. نسخه را در `package.json` و `manifest.json` (یکسان، تست استاتیک بررسی می‌کند) بالا ببرید.
3. `CHANGELOG.md` را به‌روز کنید.
4. Push به main؛ artifact ZIP از Actions قابل دریافت است.

## عیب‌یابی رایج

| نشانه | علت احتمالی | راه‌حل |
| --- | --- | --- |
| «This browser cannot record MP4 directly» | مرورگر قدیمی‌تر از Chrome 126 | کروم را به‌روزرسانی کنید |
| «This tab cannot be captured…» | صفحه chrome:// یا invocation ناقص | روی تب معمولی از popup تولبار شروع کنید |
| ضبط بی‌صدا در صفحه‌نمایش | تیک اشتراک صدا نزده‌اید یا OS اجازه نمی‌دهد | پنجره اشتراک کروم؛ مک/لینوکس فقط تب |
| دانلود دوبار با (1) | `conflictAction: uniquify` | طبیعی است |
| E2E: Missing X server | Xvfb روشن نیست | `xvfb-run -a npx playwright test` |
