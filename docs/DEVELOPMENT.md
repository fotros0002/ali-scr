# راهنمای توسعه

## پیش‌نیازها

- Node.js ≥ 20 (توسعه روی Node 24 انجام شده)، npm ≥ 10
- کروم ≥ 116 (`minimum_chrome_version` در manifest)
- لینوکس برای E2E: `xvfb-run` و `ffmpeg`/`ffprobe`

## گردش کار روزانه

```bash
npm ci                  # اولین بار و بعد از هر تغییر در package.json
npm run build           # vendor ffmpeg + syntax check + ZIP
npm run test:static     # سریع (~۱ ثانیه)
npx vitest run tests/unit tests/integration
xvfb-run -a npm run test:e2e    # فقط لینوکس
```

سبک کد:

- ES Modules همه‌جا؛ manifest background با `"type": "module"`.
- منطق قابل تست در `common/` (بدون وابستگی به `chrome`)؛ صفحات فقط glue code هستند.
- هیچ hardcoded متنی در UI؛ همه رشته‌ها با `data-i18n` و دیکشنری `common/i18n.js` (کلیدها باید در سه زبان موجود باشند — تست استاتیک جلوی ناقصی را می‌گیرد).
- هر منبعی که باز می‌شود (ترک‌ها، AudioContext، timer، Object URL، فایل MEMFS) باید مسیر release مشخص داشته باشد.
- همه پیام‌های runtime از `validateMessage` عبور می‌کنند؛ پیام از فرستنده خارجی نادیده گرفته می‌شود.

## vendor کردن FFmpeg

`scripts/vendor-ffmpeg.mjs`:

1. ریشه بسته‌ها را از `node_modules` پیدا می‌کند (نه از `exports` Node که فایل خالی ESM می‌دهد).
2. `dist/umd/ffmpeg.js` (UMD واقعی که `FFmpegWASM` را می‌سازد) + worker chunk `814.ffmpeg.js` + coreهای `@ffmpeg/core` را در `assets/ffmpeg/` کپی می‌کند.
3. اگر core فایل pthread worker داشته باشد آن را هم کپی می‌کند و `core.threading` را در `assets/ffmpeg/manifest.json` ثبت می‌کند تا convert.js بداند `workerURL` بفرستد یا نه.
4. SHA256 و اندازه هر فایل را ثبت و چاپ می‌کند؛ تست استاتیک این manifest را با فایل‌های واقعی مقایسه می‌کند.

نسخه‌ها در `package.json` pinned و در `package-lock.json` قفل شده‌اند؛ در CI با `npm ci` دقیقاً همین‌ها نصب می‌شود.

## افزودن تست

- واحد: `tests/unit/<topic>.test.mjs` (Vitest، محیط Node).
- یکپارچه: `tests/integration/` — chrome ساختگی با `createMessageRouter` یا fake-indexeddb.
- E2E: `tests/e2e/NN-name.spec.mjs` با فیکسچرهای `tests/e2e/fixtures.mjs`؛ صفحه ضبط را با `data-state` روی body و hookهای `window.__recorder / __preview / __library` به‌صورت قطعی تست کنید.

## انتشار

1. مطمئن شوید همه تست‌ها سبز است (لوکال + CI).
2. نسخه را در `package.json` و `manifest.json` (یکسان، تست استاتیک بررسی می‌کند) بالا ببرید.
3. `CHANGELOG.md` را به‌روز کنید.
4. Push به main؛ artifact ZIP از Actions قابل دریافت است.

## عیب‌یابی رایج

| نشانه | علت احتمالی | راه‌حل |
| --- | --- | --- |
| «FFmpeg engine is not installed» | `npm run build` اجرا نشده | اجرای build و reload افزونه |
| «This tab cannot be captured…» | صفحه chrome:// یا invocation ناقص | روی تب معمولی از popup تولبار شروع کنید |
| ضبط بی‌صدا در صفحه‌نمایش | تیک اشتراک صدا نزده‌اید یا OS اجازه نمی‌دهد | پنجره اشتراک کروم؛ مک/لینوکس فقط تب |
| دانلود دوبار با (1) | `conflictAction: uniquify` | طبیعی است |
| E2E: Missing X server | Xvfb روشن نیست | `xvfb-run -a npx playwright test` |
