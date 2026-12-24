# Ali Screen Recorder — ضبط‌کننده صفحه علی

افزونه‌ای محلی‌نگر (local-first) برای کروم با Manifest V3 که **صفحه‌نمایش، پنجره، تب مرورگر و دوربین** را همراه با میکروفون و صدای سیستم/تب ضبط می‌کند و خروجی واقعی **MP4 (H.264/AAC)**، **WEBM** و **GIF متحرک** می‌سازد. هیچ داده‌ای از دستگاه شما خارج نمی‌شود.

A local-first Chrome Manifest V3 extension for screen, tab and camera recording with real MP4/H.264, WEBM and animated GIF export. Everything stays on your device.

---

## قابلیت‌ها

- ضبط تمام صفحه و پنجره از طریق picker بومی کروم (`getDisplayMedia`)
- ضبط تب فعال با `chrome.tabCapture` + صدای تب (با حفظ شنیدن صدا حین ضبط)
- ضبط دوربین و میکروفون (`getUserMedia`) با مدیریت نبود دستگاه و رد مجوز
- میکس میکروفون با صدای سیستم/تب با Web Audio (بدون قطع صدای تب)
- پیش‌نمایش زنده، تایمر، وضعیت‌های روشن (idle / requesting / recording / stopping / saving / done / error)
- مدیریت ضبط‌ها: فهرست با نام/تاریخ/مدت/حجم/منبع، تغییر نام، حذف با تأیید، پخش
- خروجی‌ها:
  - **MP4** (پیش‌فرض): تبدیل واقعی با FFmpeg WASM به H.264 + AAC با `+faststart` — صرفاً تغییر پسوند نیست
  - **WEBM**: فایل اصلی MediaRecorder بدون هیچ تبدیلی
  - **GIF**: GIF متحرک واقعی با `palettegen/paletteuse`، حلقه بی‌پایان، بدون صدا (در UI ذکر شده)
- تنظیم کیفیت MP4 (CRF واقعی: 18 / 23 / 28)
- رابط سه‌زبانه **فارسی / انگلیسی / چینی** با RTL کامل و فونت محلی Vazirmatn
- همه‌چیز محلی: ذخیره در IndexedDB، تبدیل با WebAssembly، بدون هیچ سرور و بدون تحلیل‌گر

## نصب سریع (برای توسعه)

```bash
git clone https://github.com/fotros0002/ali-scr.git
cd ali-scr
npm ci          # نصب دقیق وابستگی‌ها از lockfile
npm run build   # vendor فایل‌های FFmpeg + بررسی‌های ساخت + ساخت ZIP در dist/
```

سپس در کروم:

1. `chrome://extensions` را باز کنید و **Developer mode** را روشن کنید.
2. **Load unpacked** و پوشه پروژه را انتخاب کنید.
3. آیکون افزونه را روی یک تب معمولی باز کنید، منبع ضبط را انتخاب و **Start recording** را بزنید.
4. پس از توقف، صفحه **Preview & Export** باز می‌شود؛ فرمت خروجی را انتخاب و دانلود کنید.

> **نکته مهم:** فایل‌های باینری FFmpeg WASM (حدود ۳۰MB) به‌دلیل سنگینی در گیت نگه‌داری نمی‌شوند و با `npm run vendor:ffmpeg` (بخشی از `npm run build`) از نسخه‌های pinned در `package-lock.json` ساخته می‌شوند. این روش کاملاً قابل تکرار است و در CI هم اجرا می‌شود. ZIP آماده نصب را می‌توانید از **GitHub Actions → Artifacts** بگیرید.

## دستورها

| دستور | کار |
| --- | --- |
| `npm ci` | نصب از lockfile (دقیق و قابل تکرار) |
| `npm run vendor:ffmpeg` | کپی build صحیح FFmpeg WASM به `assets/ffmpeg/` با ثبت SHA256 |
| `npm run check` | بررسی syntax همه فایل‌های JS |
| `npm run build` | vendor + check + بسته‌بندی ZIP در `dist/` |
| `npm run test:static` | بررسی‌های استاتیک: manifest، localeها، مسیرها، CSP، مجوزها، نبود secret |
| `npm run test:unit` | تست‌های واحد و یکپارچه (Vitest) |
| `npm test` | استاتیک + واحد |
| `npm run test:e2e` | E2E با Playwright در Chromium واقعی (نیازمند `xvfb-run` در لینوکس) |

## ساختار پروژه

```
manifest.json            Manifest V3 با حداقل مجوزها
background.js            Service worker: باز کردن استودیو، بروکر stream ID، دانلودها
common/                  utils (پاک‌سازی نام، فرمت‌ها، state machine)، i18n سه‌زبانه، storage v2
popup/                   پاپ‌آپ شروع ضبط
recorder/                استودیو ضبط (زنده، تایمر، توقف، لغو)
preview/                 پخش، تغییر نام، خروجی با progress و لغو
library/                 فهرست و مدیریت ضبط‌ها
options/                 تنظیمات (زبان، فرمت، کیفیت، صدا، حافظه)
assets/convert/          خط لوله تبدیل FFmpeg WASM با progress و cancel
assets/ffmpeg/           خروجی build (گیت‌نوری) — UMD + core تک‌نخی
fonts/                   Vazirmatn (OFL) برای فارسی
_locales/                رشته‌های chrome.i18n برای manifest/store
tests/                   static / unit / integration / e2e
docs/                    معماری، تست، محدودیت‌ها، گزارش QA
.github/workflows/ci.yml تست و artifact خودکار روی main
```

## خروجی‌ها و اعتبارسنجی

خروجی‌های سه فرمت در محیط واقعی Chromium با خودِ خط لوله افزونه تولید و با `ffprobe` احراز شده‌اند؛ فایل‌ها و JSON شواهد در [`docs/qa-evidence/`](docs/qa-evidence/) و گزارش کامل در [`docs/QA-REPORT.md`](docs/QA-REPORT.md) هستند.

- MP4: کانتینر `mp4`، ویدئو `h264` (yuv420p)، صدا `aac`
- WEBM: همان فایل اصلی (vp8/vp9 + opus) بدون تبدیل
- GIF: کدک `gif`، چندفریم، حلقه بی‌پایان

## محدودیت‌های مرورگر

خلاصه در [docs/BROWSER-LIMITS.md](docs/BROWSER-LIMITS.md):
- صدای سیستم در ضبط صفحه به چیزی که در پنجره اشتراک کروم تیک می‌زنید وابسته است (در ویندوز «کل سیستم»، در مک/لینوکس فقط تب).
- ضبط تب نیازمند invocation واقعی افزونه از تولبار است؛ صفحات `chrome://`، Chrome Web Store و PDF viewer قابل ضبط نیستند.
- GIF از ویدئوی طولانی کند است و فایل بزرگ می‌سازد (در UI هشدار داده می‌شود).

## حریم خصوصی

- ضبط فقط با اقدام صریح کاربر شروع می‌شود.
- ذخیره‌سازی، پیش‌نمایش و تبدیل همه در مرورگر انجام می‌شود؛ **هیچ فایل یا داده‌ای به سروری ارسال نمی‌شود** (بدون analytics، بدون CDN).
- مجوزها حداقلی است و دلیل هرکدام در [docs/PRIVACY.md](docs/PRIVACY.md) توضیح داده شده است.

## مجوزها و منابع شخص ثالث

- کد پروژه: استفاده آزاد برای مالکان مخزن (به‌روزرسانی LICENSE در صورت نیاز).
- [FFmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm) — LGPL/GPL build؛ اعلان در [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)
- [Vazirmatn Font](https://github.com/rastikerdar/vazirmatn) — SIL OFL 1.1 (`fonts/OFL.txt`)
- [Playwright](https://playwright.dev), [Vitest](https://vitest.dev) — فقط ابزار توسعه

## گزارش اشکال

Issue #1 مخزن شامل مأموریت کامل ممیزی و پذیرش است؛ وضعیت فعلی و شواهد در [docs/QA-REPORT.md](docs/QA-REPORT.md) ثبت می‌شود.
