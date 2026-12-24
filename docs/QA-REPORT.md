# گزارش جامع QA — Ali Screen Recorder v1.1.0

تاریخ: 2026-12-24 · شاخه: `main` فقط · اجراکننده: عامل ممیزی خودکار بر اساس Issue #1

> **به‌روزرسانی 1.2.0:** این گزارش تاریخچه نسخه 1.1.0 است. از نسخه 1.2.0 ضبط مستقیم MP4 با `MediaRecorder` کروم 126+ انجام می‌شود و FFmpeg WASM، مرحله تبدیل و خروجی‌های WEBM/GIF به‌طور کامل حذف شده‌اند؛ افزونه شمارنده زمان را روی بج نشان می‌دهد و پاپ‌آپ مینیمال‌تر است. جزئیات در `CHANGELOG.md`، `README.md` و `docs/ARCHITECTURE.md`.

---

## ۱. خلاصه مدیریتی

پروژه از وضعیت «ساختار موجود ولی تبدیل کاملاً خراب، UI ناقص، بدون تست/CI/مستندات» به یک افزونه MV3 قابل انتشار رسید:

- **تبدیل MP4/GIF که در عمل هرگز کار نمی‌کرد** ریشه‌یابی و رفع شد؛ خروجی MP4 با ffprobe در همان کد مسیر محصول در Chromium واقعی احراز شد: کانتینر `mp4`، ویدئو `h264`، صدا `aac`.
- خط لوله ضبط (popup → background → استودیو → IndexedDB → preview → دانلود) بازنویسی و با ۱۷ سناریوی E2E روی مرورگر واقعی پوشش داده شد.
- صفحه مدیریت ضبط‌ها (فهرست/تغییر نام/حذف/فضا) و صفحه تنظیمات واقعی اضافه شد؛ UI سه‌زبانه fa/en/zh با RTL کامل و فونت محلی.
- مجموعاً **۱۰۸ خودکار تست** (۱۵ استاتیک + ۷۶ واحد/یکپارچه + ۱۷ E2E) سبز است؛ CI دوjobه روی push به main با artifact ZIP اجرا می‌شود.
- صادقانه گزارش می‌شود: «ضبط تب با invocation واقعی تولبار» و «Stop sharing از نشانگر کروم» و سخت‌افزار واقعی (دوربین/میکروفون فیزیکی، Windows/macOS، نمایشگر دوم) **به‌صورت خودکار تست‌پذیر نبودند** و در چک‌لیست دستی (docs/TESTING.md) تعریف شده‌اند؛ دست‌دادن stream در مرورگر واقعی E2E شد.

## ۲. باگ‌های کشف‌شده، علت ریشه‌ای و اصلاح

### بحرانی
| # | باگ | علت ریشه‌ای | اصلاح | Commit |
| --- | --- | --- | --- | --- |
| 1 | MP4/GIF هرگز کار نمی‌کرد: «FFmpeg engine missing» | `require.resolve("@ffmpeg/ffmpeg")` به شرط `node` یعنی `dist/esm/empty.mjs` (فایل خالی) resolve می‌شد و vendor همان را کپی می‌کرد؛ `globalThis.FFmpegWASM` هیچ‌وقت ساخته نمی‌شد | vendor بازنویسی شد تا UMD واقعی (`dist/umd/ffmpeg.js`) کپی شود | `fa35ee5` |
| 2 | حتی با UMD، ساخت worker شکست می‌خورد | chunk کارگر `814.ffmpeg.js` کنار entry کپی نمی‌شد (URL نسبی از script src) | کپی همه chunkهای `*.ffmpeg.js` با همان نام | `fa35ee5` |
| 3 | `npm run vendor:ffmpeg` کرش می‌کرد | اسکریپت روی نبود `ffmpeg-core.worker.js` در core **تک‌نخی** 0.12.10 خطای سخت می‌داد (ناسازگاری با coreهای چندنخی قدیمی‌تر) | تشخیص خودکار threading؛ `workerURL` فقط برای coreهای دارای pthread درخواست می‌شود؛ ثبت نسخه/SHA256 در `assets/ffmpeg/manifest.json` | `fa35ee5` |
| 4 | 404 ماژول در مرورگر | مسیر import در convert.js (`../common/utils.js`) از `assets/convert/` یک پله بالا نمی‌رفت | `../../common/utils.js` | `d1d7f6b` |
| 5 | `FFmpegWASM` در preview تعریف نمی‌شد | تگ بارگذاری `assets/ffmpeg/ffmpeg.js` در بازنویسی preview.html جا مانده بود | script کلاسیک قبل از ماژول‌ها | `8285852` |
| 6 | صفحه ضبط کاملاً بی‌عملکرد بود | `init()` با transition غیرمجاز `idle→idle` در `setState` کرش می‌کرد و هیچ listener نصب نمی‌شد (در E2E کشف شد) | transition هم‌حالت به‌عنوان no-op مجاز شد + تست رگرسیون | `2eaa4ce` |
| 7 | لغو ضبط خطا می‌داد | transition غیرمجاز `stopping→idle` در مسیر cancel | افزودن مسیر مجاز + تست | `2eaa4ce` |
| 8 | کد تبدیل در مرورگر لود نمی‌شد (هم‌زمان با 4) | convert.js به عنوان classic script با `globalThis.FFmpegWASM` و بدون ماژول‌ها | بازنویسی به ES module با تزریق وابستگی و خط لوله کامل | `d1d7f6b` |

### عملکردی/معماری
| # | مشکل | اصلاح |
| --- | --- | --- |
| 9 | «فرمت خروجی» در popup یک pill بی‌عملکرد بود | select واقعی MP4/WEBM/GIF با ذخیره در storage و اعمال در preview |
| 10 | هیچ UI مدیریتی برای ضبط‌ها وجود نداشت (بدون فهرست/تغییر نام) | صفحه `library/` جدید با متادیتا، تغییر نام درجا، حذف با تأیید، فضای مصرفی |
| 11 | storage فقط Blob نگه می‌داشت (بدون نام/مدت/منبع) و خطاها بی‌صدا بودند | storage v2 با مهاجرت خودکار v1→v2 و انتشار خطاها (quota → پیام) |
| 12 | نشتی AudioContext در میکس (هرگز close نمی‌شد)، بدون resume، و در خطای میکروفون صدای سیستم هم حذف می‌شد | AudioContext مشترک با resume و close تضمینی؛ خطای میکروفون فقط اعلان |
| 13 | صدای تب حین capture بی‌صدا می‌شد | مسیردهی صدا به بلندگوها با Web Audio (قابل خاموش‌کردن در تنظیمات) |
| 14 | ضبط تب فقط مسیر SW داشت که gesture/invocation ندارد | popup با gesture مستقیم `getMediaStreamId({targetTabId, consumerTabId})` + تحویل یک‌بارمصرف از `storage.session` + fallback SW |
| 15 | progress تبدیل وجود نداشت و امکان لغو نبود | event `progress` واقعی (clamp 0..1) + لغو با AbortSignal + terminate با رقابت‌گذاری ضد hang |
| 16 | پایان اشتراک از سمت کروم مدیریت نمی‌شد | listener رویداد `ended` ترک ویدئو → ذخیره ناقص + اعلان |
| 17 | بدون `beforeunload`/cleanup در بستن صفحه | هشدار حین ضبط + آزادسازی کامل ترک‌ها/AudioContext/timer در unload |
| 18 | background بدون اعتبارسنجی فرستنده/payload، `saveAs:true` همیشگی، بدون بررسی origin فایل دانلود | روتر امن: نادیده‌گرفتن فرستنده خارجی، `validateMessage`، فقط `blob:chrome-extension://<id>/`، نام پاک‌شده + `uniquify`، `saveAs:false` |
| 19 | UI انگلیسی hardcoded (بدون zh)، بدون فونت فارسی محلی، آیکون emoji | دیکشنری سه‌زبانه با پاریته اجباری، RTL/LTR، فونت Vazirmatn (OFL) باندل‌شده، آیکون‌های SVG |
| 20 | صفحه options فقط متن تبلیغاتی بود | تنظیمات واقعی: زبان، فرمت/کیفیت پیش‌فرض، صداها، حذف همه، وضعیت موتور |
| 21 | GIF: `scale=720:-1` (ابعاد نامنظم)، بدون `-an`، بدون کنترل حجم/زمان | `scale=640:-2`، `-an`، fps≤12، تأیید کاربر برای ویدئوی >۲ دقیقه |
| 22 | لیبل‌های کیفیت MP4 گمراه‌کننده (23=High، 26=Balanced، 19=Very high) | presetهای واقعی CRF: 18/23/28 با توضیح درست |
| 23 | بدون lockfile/تست/CI/مستندات، بدون حداقل نسخه کروم | lockfile commit شد، ۱۱۰+ تست، CI دوjobه با artifact، `minimum_chrome_version:116` |

## ۳. محیط تست

| مؤلفه | نسخه |
| --- | --- |
| Node.js | v24.23.0 |
| npm | 11.21.3 |
| git | 2.47.3 |
| FFmpeg/ffprobe (برای احراز خروجی) | 7.1.5 (Debian) |
| Chromium | 161.0.8219.4 (Playwright، headed زیر Xvfb) |
| OS تست | Linux (sandbox) |
| @ffmpeg/ffmpeg / @ffmpeg/core | 0.12.15 / 0.12.10 (تک‌نخی، بدون SAB) |
| Playwright / Vitest / fake-indexeddb / archiver | 1.57.0 / 3.2.4 / 6.2.4 / 7.0.1 |

## ۴. دستورهای دقیق

```bash
npm ci                      # نصب از lockfile
npm run build               # vendor ffmpeg + syntax check + ZIP در dist/
npm test                    # استاتیک + واحد/یکپارچه
xvfb-run -a npm run test:e2e  # E2E روی Chromium واقعی (لینوکس)
node scripts/collect-media-evidence.mjs   # تولید شواهد ffprobe با خط لوله واقعی
```

## ۵. نتایج تست‌ها

| دسته | نتیجه | جزئیات |
| --- | --- | --- |
| استاتیک | **۱۵/۱۵ پاس** | manifest، مجوزها، CSP، مسیرها، آیکون‌ها، پاریته locale/i18n، no-CDN، syntax، secrets، صحت vendor |
| واحد + یکپارچه | **۷۶/۷۶ پاس** | Vitest: utils، i18n، storage+migration، convert (progress/abort/cleanup)، روتر background، جریان export |
| E2E | **۱۷/۱۷ پاس** | Chromium واقعی: لود بدون خطای console، ضبط دوربین→MP4/H.264 با ffprobe، WEBM بدون تبدیل، GIF چندفریم، handoff تب، مدیریت فایل‌ها، fa/zh، خطاها |
| ساخت/بسته | پاس | `dist/ali-screen-recorder-v1.1.0.zip` = 10.02MB، ۳۷ فایل، صحت با python zipfile |
| CI (GitHub Actions) | **سبز — هر دو job موفق** | run `51584523077` روی commit `0e425a7`: «Static checks, unit/integration tests, package» ✅ و «E2E in real Chromium (unpacked extension)» ✅؛ artifact ZIP قابل دریافت. (run اول `51584127539` روی commit `b152bcd` به‌خاطر ایمیج ubuntu-26.04 که Playwright 1.57 از chromium آن پشتیبانی نمی‌کرد شکست خورد و با پین‌کردن `ubuntu-24.04` رفع شد — commit `0e425a7`.) |

**Skipها / موارد اجرا‌نشده و دلیل:**

1. **ضبط تب واقعی با invocation تولبار** — به‌طور خودکار غیرممکن است: Playwright نمی‌تواند دکمه toolbar را کلیک کند و کروم بدون invocation خطای «Extension has not been invoked» می‌دهد (به‌صورت تجربی در این ممیزی تأیید شد). پوشش جایگزین معتبر: تست E2E دست‌دادن stream در مرورگر واقعی + تست واحد روتر + تست E2E مسیر خطا + چک‌لیست دستی M4.
2. **رویداد `ended` واقعی «Stop sharing» کروم** — Chromium رویداد ended را برای stop() سمت صفحه fire نمی‌کند (تجربی). E2E هندلر را با dispatch مصنوعی پوشش می‌دهد؛ سناریوی واقعی → چک‌لیست دستی M5.
3. **سخت‌افزار فیزیکی** (دوربین/میکروفون واقعی، نمایشگر دوم، Windows/macOS، ضبط طولانی ۱۰ دقیقه، player مستقل) — در sandbox موجود نیست؛ چک‌لیست دستی M2–M13.
4. **شبیه‌سازی runtime پرشدن دیسک** — نگاشت خطای quota در واحد پوشش داده شد؛ سناریوی دیسک واقعاً پر → دستی M13.

هیچ تستی «اجراشده» اعلام نشده مگر با شواهد بالا؛ هیچ خروجی mock به‌عنوان خروجی واقعی معرفی نشده است.

## ۶. شواهد خروجی رسانه (خط لوله واقعی افزونه در Chromium)

فایل‌ها در `docs/qa-evidence/` و JSON کامل در `docs/qa-evidence/evidence.json`. Fixture ورودی: VP8+Opus WebM سه‌ثانیه‌ای (هم‌خانواده خروجی MediaRecorder). تبدیل با خودِ `convertRecording` محصول در صفحه preview افزونه انجام شد (بدون mock).

**MP4 (output.mp4):**
- کانتینر: `mov,mp4,m4a,3gp,3g2,mj2` — یعنی MP4 واقعی
- ویدئو: **codec_name=h264**، pix_fmt=yuv420p
- صدا: **codec_name=aac**
- مدت: 3.007s — حجم: 91,677B — بدون خطای صفحه

**WEBM (output.webm):**
- کانتینر: `matroska,webm`، ویدئو: vp8
- حجم **دقیقاً برابر فایل ورودی (112,840B)** — فایل اصلی بدون تبدیل است (همان سیاست «هرگز پسوند عوض نمی‌شود»)

**GIF (output.gif):**
- کانتینر: `gif`، کدک: `gif`
- **nb_frames = 36 (>۳ فریم)** → متحرک واقعی، مدت 3.010s، حلقه بی‌پایان (`-loop 0`)

علاوه بر این، E2E دانلودهای واقعی کاربر را از طریق chrome.downloads رهگیری و با ffprobe احراز می‌کند (h264/aac، vp8/vp9، nb_frames>3).

## ۷. محدودیت‌های شناخته‌شده باقی‌مانده

- سرعت تبدیل به WASM تک‌نخی وابسته است؛ برای ویدئوهای طولانی چند دقیقه طول می‌کشد (progress + لغو موجود است). انتخاب core چندنخی نیازمند SAB است که در صفحات افزونه قابل اتکا نیست؛ به‌صورت عمدی core تک‌نخی pinned شد.
- اگر کاربر صفحه preview را حین تبدیل ببندد، تبدیل قطع می‌شود (ضبط خود ذخیره شده است). انتقال تبدیل به offscreen document به‌عنوان کار آینده ممکن است.
- صدای «کل سیستم» در macOS/Linux توسط کروم ارائه نمی‌شود (محدودیت پلتفرم؛ در UI اعلان می‌شود).
- GIF برای ویدئوی طولانی فایل بزرگ می‌سازد (هشدار UI + fps≤12 + عرض 640).
- thumbnail ضبط‌ها در فهرست تولید نمی‌شود (کار آینده؛ هزینه decode بالا).
- تست دستی روی سخت‌افزار واقعی طبق چک‌لیست M1–M14 انجام نشده و **به‌عنوان تست‌نشده اعلام می‌شود**.

## ۸. وضعیت Git و commitهای اصلاحات

تمام کار **مستقیماً روی `main`** انجام شد؛ هیچ شاخه جدید و هیچ PR ساخته نشد.

| Commit | موضوع |
| --- | --- |
| `fa35ee5` | fix(vendor): UMD واقعی + worker chunk + تشخیص threading |
| `2eaa4ce` | feat(core): utils، i18n سه‌زبانه، storage v2 + مهاجرت |
| `4412b1c` | feat(background): روتر امن، handoff تب، دانلودهای امن |
| `8285852` | feat(ui): popup/recorder/preview + library + options + فونت |
| `d1d7f6b` | feat(convert): خط لوله تبدیل با progress/لغو + رفع import و لود موتور |
| `8e5f980` | test: استاتیک/واحد/یکپارچه/E2E + packaging + lockfile |
| `b152bcd` | ci+docs: GitHub Actions و مستندات کامل |
| `0e425a7` | ci: پین‌کردن رانرها به ubuntu-24.04 (پشتیبانی Playwright) |
| (این commit) | docs(qa): گزارش QA + متن محلی‌شده progress |

- Push به `origin/main` انجام شد؛ `git status` پاک و local main با origin/main همگام است.
- نسخه افزونه و package به **1.1.0** ارتقا یافت (پس از سبز شدن تست‌ها).
- Artifact ZIP نصب‌پذیر از **GitHub Actions → Artifacts** قابل دریافت است.

## ۹. جمع‌بندی پذیرش (DoD)

| معیار | وضعیت |
| --- | --- |
| نصب/build از clone تمیز با npm ci | ✅ |
| لود افزونه در Chromium بدون خطای manifest/SW | ✅ (E2E #1) |
| ضبط دوربین در محیط پشتیبانی‌شده | ✅ (E2E با fake device؛ سخت‌افزار واقعی دستی) |
| ضبط صفحه/پنجره | ✅ (E2E؛ انتخاب منبع با picker کروم) |
| ضبط تب | ⚠️ خط لوله و handoff تست شد؛ capture محتوای تب واقعی نیازمند invocation تولبار → دستی M4 |
| میکروفون/صدای تب مطابق محدودیت مرورگر | ✅ منطق میکس/ناحیه‌ها + مستندات؛ صدای واقعی → دستی |
| توقف/ذخیره/پخش/مدیریت | ✅ |
| MP4 واقعاً H.264 | ✅ با ffprobe (شواهد فایل) |
| WEBM معتبر (بدون تغییر پسوند) | ✅ بایت‌به‌بایت همان ورودی |
| GIF متحرک معتبر | ✅ ۳۶ فریم با ffprobe |
| آزادسازی منابع | ✅ (کد + تست‌ها؛ cleanup بعد از stop/error/unload) |
| تست‌های قابل اجرا سبز | ✅ ۱۰۸/۱۰۸ |
| UI و فارسی‌سازی قابل قبول | ✅ RTL کامل، سه زبان، فونت محلی (ممیزی بصری دستی پیشنهاد می‌شود) |
| گزارش QA کامل | ✅ همین سند |
| همه تغییرات روی main + همگام با origin | ✅ |
