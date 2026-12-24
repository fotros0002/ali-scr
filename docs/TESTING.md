# راهنمای تست Ali Screen Recorder

## لایه‌های تست

| لایه | دستور | ابزار | محیط |
| --- | --- | --- | --- |
| استاتیک/ساخت | `npm run test:static` | اسکریپت اختصاصی Node | بدون مرورگر |
| واحد + یکپارچه | `npm run test:unit` | Vitest + fake-indexeddb | Node |
| E2E | `npm run test:e2e` | Playwright (@playwright/test) | Chromium واقعی + Xvfb (لینوکس) |
| بسته‌بندی | `npm run build` | archiver + python zipfile | Node |

اجرای کامل محلی:

```bash
npm ci
npm run build          # check + zip
npm test               # استاتیک + واحد/یکپارچه
xvfb-run -a npm run test:e2e   # لینوکس؛ در مک/ویندوز بدون xvfb
```

## پوشش استاتیک (`tests/static/checks.mjs`)

- اعتبار Manifest V3، حداقل‌بودن مجوزها (ممنوعیت `tabs`، `host_permissions`، `<all_urls>`)، CSP دقیق (`script-src 'self'; object-src 'self'`)، `minimum_chrome_version: 126`، وجود همه مسیرهای manifest، ابعاد واقعی آیکون‌ها، تطابق نسخه manifest/package
- پارس JSON و هم‌کلید‌بودن `fa/en/zh` در `_locales`
- هم‌کلید‌بودن دیکشنری‌های i18n داخلی + تست interpolate/fallback
- وجود همه مسیرهای ارجاع‌شده در HTML و `url()`های CSS + ممنوعیت CDN
- `node --check` همه فایل‌های JS
- اسکن secret (الگوهای PAT/AWS/key)

## پوشش واحد/یکپارچه

- **utils**: پاک‌سازی نام فایل (traversal، کاراکترهای کنترل، نام‌های رزرو Windows، طول)، فرمت زمان/حجم، فرمت فشرده بج (`M:SS` / `HhMM`)، انتخاب MIME فقط MP4 و fallbackها، ماشین وضعیت ضبط، اعتبارسنجی پیام‌ها (شامل `SET_BADGE` / `CLEAR_BADGE`)
- **i18n**: پاریته کامل سه دیکشنری، interpolation، fallback، RTL
- **storage**: CRUD کامل روی fake-indexeddb، ترتیب لیست، تغییر نام، مهاجرت واقعی v1→v2، خطاهای آرگومان
- **integration/background-router**: روتر SW با chrome ساختگی — نادیده‌گرفتن فرستنده خارجی، رد payloadهای خراب، OPEN_RECORDER، lastError مسیر tabCapture، دست‌دادن یک‌بارمصرف stream از storage.session، نمایش بج/عنوان و پاک‌سازی آن (توقف و بسته‌شدن تب)، پذیرش فقط blob هم‌origin، پاک‌سازی نام دانلود
- **integration/export-flow**: ذخیره MP4 مستقیم و ساخت نام دانلود در Preview، جدا بودن ضبط‌ها، حذف از کتابخانه

## پوشش E2E (`tests/e2e/`)

فیکسچرها: `launchPersistentContext` با `--load-extension`، `--use-fake-ui-for-media-stream`، `--use-fake-device-for-media-stream`؛ سرور فیکسچر محلی برای تب هدف؛ دانلودها با CDP `Browser.setDownloadBehavior` رهگیری و با `inspectMp4()` (خواندن مستقیم بایت‌ها در Node) اعتبارسنجی می‌شوند — بدون نیاز به `ffprobe`.

1. لود افزونه، باز شدن همه صفحات بدون خطای console، پاپ‌آپ فشرده (عرض ≤ ۳۲۰px، بدون انتخاب فرمت)
2. مجوزهای manifest دقیقاً حداقلی + CSP + نسخه 1.2.0 + حداقل کروم 126
3. ضبط دوربین → **بج زمان (`M:SS`) و tooltip زمان کامل** → ذخیره → پاک‌شدن بج → پیش‌نمایش بدون کنترل تبدیل → **دانلود MP4 و احراز `ftyp`/`avc1`/`mp4a`/`moov`/`mdat`**
4. گارد double-click (شروع هم‌زمان ممنوع)
5. reload حین ضبط → هشدار → پاک‌شدن بج → بدون خرابی کتابخانه
6. ضبط صفحه → **MP4 مستقیم (H.264)** بدون تبدیل
7. دانلود Preview **بایت‌به‌بایت همان blob ذخیره‌شده** (هم‌اندازه) و نام فایل از نام ضبط
8. handoff stream تب از storage.session در مرورگر واقعی + یک‌بارمصرف بودن
9. مسیر خطای ضبط تب بدون handoff (پیام قابل فهم)
10. فهرست/تغییر نام/حذف در Library + ماندگاری IndexedDB
11. حذف از Preview و از Library (جداسازی رکوردها)
12. فارسی RTL و چینی LTR در popup/recorder/options
13. رد مجوز دوربین → پیام محلی‌شده و بدون رکورد ناقص
14. هندلر ended-track → ذخیره ضبط ناقص + اعلان

### سناریوهایی که در اتوماسیون قابل اجرا نیستند (تست دستی الزامی)

Playwright نمی‌تواند دکمه toolbar کروم را کلیک کند؛ `chrome.tabCapture.getMediaStreamId` بدون invocation واقعی از سمت کروم رد می‌شود (`Extension has not been invoked`). همین‌طور رویداد `ended` برای stop() سمت صفحه dispatch نمی‌شود (رفتار Chromium). این موارد را **دستی روی کروم واقعی** تست کنید:

## چک‌لیست تست دستی (Chrome واقعی، Windows/macOS/Linux)

| # | سناریو | انتظار | نتیجه |
| --- | --- | --- | --- |
| M1 | Load unpacked از clone تازه پس از `npm run build` | بدون خطای manifest/SW | ☐ |
| M2 | ضبط تمام صفحه با صدای سیستم (تیک «Share system audio») | MP4 با صدا؛ ویندوز: کل سیستم، مک: فقط تب | ☐ |
| M3 | ضبط پنجره | فقط همان پنجره | ☐ |
| M4 | ضبط تب فعال از popup تولبار | ویدئو+صدای تب؛ صدا حین ضبط شنیده می‌شود | ☐ |
| M5 | Stop از نشانگر اشتراک کروم (نه از UI افزونه) | ذخیره ضبط تا همان لحظه + اعلان + پاک‌شدن بج | ☐ |
| M6 | Cancel پنجره picker | بازگشت به idle بدون رکورد | ☐ |
| M7 | رد مجوز دوربین/میکروفون | پیام خطای محلی، بدون crash | ☐ |
| M8 | ضبط ≥ ۳۰ ثانیه و یک ضبط طولانی (~۱۰ دقیقه) | تایمر و بج دقیق، حجم منطقی، RAM پایدار | ☐ |
| M9 | میکروفون+صدای تب هم‌زمان | میکس بدون تکرار/لغزش محسوس | ☐ |
| M10 | خروجی MP4 و پخش در کروم و یک player مستقل (مثلاً VLC) | پخش درست | ☐ |
| M11 | تغییر رزولوشن نمایشگر/نمایشگر دوم | نسبت تصویر حفظ شود | ☐ |
| M12 | تغییر زبان fa/en/zh و تست RTL/LTR | بدون متن hardcoded انگلیسی در fa | ☐ |
| M13 | چک quota با دیسک پر / حالت incognito | پیام قابل فهم، بدون از دست رفتن داده | ☐ |
| M14 | بسته‌شدن تب recorder حین ضبط | هشدار beforeunload؛ بج پاک شود؛ بدون رکورد خراب | ☐ |
| M15 | نگه‌داشتن موس روی آیکون در حال ضبط | tooltip زمان کامل `MM:SS` / `H:MM:SS` | ☐ |

نسخه محیط تست خودکار این مخزن: Chromium (Playwright) 161 / Node 24 / Linux (Xvfb) — نتایج در `docs/QA-REPORT.md`.

## نکات CI

- Workflow روی هر push به main اجرا می‌شود: نصب با `npm ci`، استاتیک، واحد/یکپارچه، ساخت ZIP (artifact) و E2E کامل با `xvfb-run`.
- برای E2E در CI، فقط `xvfb` با apt نصب می‌شود؛ اعتبارسنجی MP4 داخلی است و به `ffmpeg`/`ffprobe` نیاز نیست. Chromium با `npx playwright install --with-deps chromium` نصب می‌شود.
