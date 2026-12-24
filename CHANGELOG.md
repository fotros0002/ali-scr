# Changelog

## 1.1.0 — 2026-12-24

بازنویسی معماری پس از ممیزی کامل؛ تمرکز: MP4 واقعی، پایداری، تست‌پذیری و UI سه‌زبانه.

### رفع باگ‌های بحرانی
- **تبدیل MP4/GIF اصلاً کار نمی‌کرد**: `vendor:ffmpeg` به‌جای build UMD، فایل خالی `dist/esm/empty.mjs` را کپی می‌کرد (شرط `node` در exports بسته)؛ همچنین worker chunk (`814.ffmpeg.js`) کپی نمی‌شد و اسکریپت روی نبود `ffmpeg-core.worker.js` در core تک‌نخی 0.12.10 کرش می‌کرد. vendor بازنویسی شد (UMD + chunk + تشخیص threading + SHA256).
- مسیر import `convert.js` (`../common/utils.js` → باید `../../` باشد) باعث 404 در مرورگر می‌شد.
- تگ بارگذاری `assets/ffmpeg/ffmpeg.js` در preview.html جا افتاده بود و `FFmpegWASM` هرگز global نمی‌شد.
- `init()` استودیو به‌خاطر transition غیرمجاز `idle→idle` کرش می‌کرد و هیچ listenerای نصب نمی‌شد (صفحه ضبط عملاً مُرده بود).
- `cancelRecording` روی transition غیرمجاز `stopping→idle` خطا می‌داد.

### افزودنی‌ها
- خروجی MP4 پیش‌فرض با تبدیل واقعی H.264/AAC + faststart؛ WEBM بدون تبدیل؛ GIF متحرک با palette و هشدار طولانی‌بودن.
- progress واقعی تبدیل + لغو (AbortSignal + terminate) با رقابت‌گذاری ضد hang.
- صفحه جدید Library: فهرست با نام/تاریخ/مدت/حجم/منبع، تغییر نام درجا، حذف با تأیید، نمایش فضای مصرفی.
- Storage v2 با متادیتا و مهاجرت خودکار از v1؛ خطاهای سهمیه با پیام قابل فهم.
- میکس میکروفون/صدای تب با Web Audio + حفظ شنیدن صدای تب (قابل تنظیم) + پاک‌سازی کامل AudioContext.
- مدیریت کامل خطاها: رد مجوز، نبود دستگاه، لغو picker، نبود میکروفون، نبود موتور FFmpeg، قطع اشتراک از سمت کروم.
- i18n سه‌زبانه fa/en/zh با RTL کامل و فونت محلی Vazirmatn (OFL).
- تست‌ها: ۱۵ استاتیک، ۷۶ واحد/یکپارچه، ۱۷ E2E با احراز ffprobe؛ CI دوjobه با artifact ZIP.

### تغییرات دیگر
- مجوزها حداقلی شدند (`unlimitedStorage` اضافه؛ بدون `tabs`/host_permissions)؛ اعتبارسنجی پیام‌ها، محدودسازی blob URL به origin افزونه، `uniquify` دانلودها.
- background به روتر تزریق‌پذیر بازنویسی شد تا در Node هم تست شود.
- `minimum_chrome_version: 116`؛ `.gitignore` جامع؛ lockfile commit شد.

## 1.0.1 — (تاریخچه قبلی)

- ساختار اولیه popup/recorder/preview، `_locales` پایه، vendor script معیوب (بالا توضیح داده شد).
