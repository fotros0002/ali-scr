# Ali Screen Recorder — ضبط‌کننده صفحه علی

افزونه‌ای محلی‌نگر (local-first) برای کروم با Manifest V3 که **صفحه‌نمایش، پنجره، تب مرورگر و دوربین** را همراه با میکروفون و صدای سیستم/تب ضبط می‌کند و **مستقیماً خروجی MP4 (H.264/AAC)** می‌سازد — بدون مرحله تبدیل، بدون FFmpeg و بدون هیچ سرور. هنگام ضبط، زمان روی **بج افزونه** نمایش داده می‌شود.

A local-first Chrome Manifest V3 extension for screen, tab and camera recording. It records **MP4 (H.264/AAC) directly** with no conversion step, and shows the elapsed time on the toolbar badge. Everything stays on your device.

---

## قابلیت‌ها

- ضبط مستقیم MP4 (H.264 + AAC) با `MediaRecorder` داخلی کروم 126+ — بدون مرحله تبدیل
- ضبط تمام صفحه و پنجره از طریق picker بومی کروم (`getDisplayMedia`)
- ضبط تب فعال با `chrome.tabCapture` + صدای تب (با حفظ شنیدن صدا حین ضبط)
- ضبط دوربین و میکروفون (`getUserMedia`) با مدیریت نبود دستگاه و رد مجوز
- میکس میکروفون با صدای سیستم/تب با Web Audio (بدون قطع صدای تب)
- پیش‌نمایش زنده، تایمر، وضعیت‌های روشن (idle / requesting / recording / stopping / saving / done / error)
- **شمارنده زمان روی بج افزونه** حین ضبط: بج فشرده `M:SS` (زیر یک ساعت) و `HhMM` (از یک ساعت به بعد)؛ زمان کامل `MM:SS` / `H:MM:SS` در tooltip بج
- پاپ‌آپ کوچک و مینیمال (عرض ۳۰۰ پیکسل)
- مدیریت ضبط‌ها: فهرست با نام/تاریخ/مدت/حجم/منبع، تغییر نام، حذف با تأیید، پخش
- دانلود مستقیم همان فایل MP4 ضبط‌شده (بدون تبدیل یا تغییر پسوند)
- رابط سه‌زبانه **فارسی / انگلیسی / چینی** با RTL کامل و فونت محلی Vazirmatn
- همه‌چیز محلی: ذخیره در IndexedDB، بدون هیچ سرور و بدون تحلیل‌گر

## نصب سریع (برای توسعه)

```bash
git clone https://github.com/fotros0002/ali-scr.git
cd ali-scr
npm ci          # نصب دقیق وابستگی‌ها از lockfile
npm run build   # بررسی‌های ساخت + ساخت ZIP در dist/
```

سپس در کروم (نسخه ۱۲۶ یا جدیدتر):

1. `chrome://extensions` را باز کنید و **Developer mode** را روشن کنید.
2. **Load unpacked** و پوشه پروژه را انتخاب کنید.
3. آیکون افزونه را روی یک تب معمولی باز کنید، منبع ضبط را انتخاب و **Start recording** را بزنید.
4. پس از توقف، صفحه **Preview** باز می‌شود؛ **Download MP4** را بزنید.

> **نکته:** ضبط مستقیم MP4 به پشتیبانی `MediaRecorder` از `video/mp4` در کروم 126+ وابسته است (`minimum_chrome_version: 126`). اگر مرورگر پشتیبانی نکند، پیام روشن `err_mp4_unsupported` نمایش داده می‌شود.

## دستورها

| دستور | کار |
| --- | --- |
| `npm ci` | نصب از lockfile (دقیق و قابل تکرار) |
| `npm run check` | بررسی syntax همه فایل‌های JS |
| `npm run build` | check + بسته‌بندی ZIP در `dist/` |
| `npm run test:static` | بررسی‌های استاتیک: manifest، localeها، مسیرها، CSP، مجوزها، نبود secret |
| `npm run test:unit` | تست‌های واحد و یکپارچه (Vitest) |
| `npm test` | استاتیک + واحد |
| `npm run test:e2e` | E2E با Playwright در Chromium واقعی (نیازمند `xvfb-run` در لینوکس) |

## ساختار پروژه

```
manifest.json            Manifest V3 با حداقل مجوزها (Chrome 126+)
background.js            Service worker: باز کردن استودیو، بروکر stream ID، بج زمان ضبط، دانلودها
common/                  utils (پاک‌سازی نام، زمان/بج، state machine)، i18n سه‌زبانه، storage v2
popup/                   پاپ‌آپ کوچک شروع ضبط
recorder/                استودیو ضبط (زنده، تایمر، توقف، لغو، بج زمان)
preview/                 پخش، تغییر نام، دانلود مستقیم MP4
library/                 فهرست و مدیریت ضبط‌ها
options/                 تنظیمات (زبان، صدا، حافظه)
fonts/                   Vazirmatn (OFL) برای فارسی
_locales/                رشته‌های chrome.i18n برای manifest/store
tests/                   static / unit / integration / e2e
docs/                    معماری، تست، محدودیت‌ها، گزارش QA
.github/workflows/ci.yml تست و artifact خودکار روی main
```

## خروجی و اعتبارسنجی

- ضبط با `MediaRecorder` روی `video/mp4;codecs=avc1,mp4a.40.2` انجام می‌شود و فایل با کانتینر `mp4`، ویدئو `h264` و صدای `aac` ذخیره می‌شود.
- دانلود در صفحه Preview همان blob ذخیره‌شده را بدون تبدیل و بدون تغییر پسوند تحویل می‌دهد.
- تست‌های E2E با یک بازرس سبک MP4 (خواندن مستقیم بایت‌ها در Node) امضای `ftyp`، وجود `avc1`/`mp4a` و `moov`/`mdat` را بررسی می‌کنند و به `ffprobe` نیاز ندارند.

## محدودیت‌های مرورگر

خلاصه در [docs/BROWSER-LIMITS.md](docs/BROWSER-LIMITS.md):
- صدای سیستم در ضبط صفحه به چیزی که در پنجره اشتراک کروم تیک می‌زنید وابسته است (در ویندوز «کل سیستم»، در مک/لینوکس فقط تب).
- ضبط تب نیازمند invocation واقعی افزونه از تولبار است؛ صفحات `chrome://`، Chrome Web Store و PDF viewer قابل ضبط نیستند.
- بج کروم فقط حدود ۴ کاراکتر نمایش می‌دهد؛ به همین دلیل بج فشرده است و زمان کامل در tooltip قرار دارد.

## حریم خصوصی

- ضبط فقط با اقدام صریح کاربر شروع می‌شود.
- ذخیره‌سازی، پیش‌نمایش و دانلود همه در مرورگر انجام می‌شود؛ **هیچ فایل یا داده‌ای به سروری ارسال نمی‌شود** (بدون analytics، بدون CDN).
- مجوزها حداقلی است و دلیل هرکدام در [docs/PRIVACY.md](docs/PRIVACY.md) توضیح داده شده است.

## مجوزها و منابع شخص ثالث

- کد پروژه: استفاده آزاد برای مالکان مخزن (به‌روزرسانی LICENSE در صورت نیاز).
- [Vazirmatn Font](https://github.com/rastikerdar/vazirmatn) — SIL OFL 1.1 (`fonts/OFL.txt`)
- [Playwright](https://playwright.dev), [Vitest](https://vitest.dev) — فقط ابزار توسعه
- ضبط MP4 با `MediaRecorder` داخلی کروم انجام می‌شود؛ هیچ کتابخانه یا باینری کدک شخص ثالثی در بسته نیست. جزئیات در [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## گزارش اشکال

Issue #1 مخزن شامل مأموریت کامل ممیزی و پذیرش است؛ وضعیت فعلی و شواهد در [docs/QA-REPORT.md](docs/QA-REPORT.md) ثبت می‌شود.
