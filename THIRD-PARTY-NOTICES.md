# Third-party notices / اعلان‌های شخص ثالث

این پروژه از اجزای زیر استفاده می‌کند. هیچ‌کدام در صفحات افزونه از CDN بارگذاری نمی‌شوند؛ نسخه‌ها با lockfile قفل شده‌اند.

## Runtime (داخل بسته افزونه)

### FFmpeg (WASM core) — `@ffmpeg/core` 0.12.10
- منبع: https://github.com/ffmpegwasm/ffmpeg.wasm (ffmpeg.wasm project)
- لایسنس: FFmpeg تحت LGPL-2.1/GPL است؛ build بسته `@ffmpeg/core` به‌صورت GPL همراه libx264 ساخته می‌شود. اعلان کامل FFmpeg در سورس پروژه ffmpeg.wasm قابل مشاهده است. کاربر افزونه، تبدیل را کاملاً محلی اجرا می‌کند و هیچ بخشی از کد FFmpeg بازتوزیع‌شده روی شبکه قرار نمی‌گیرد.

### ffmpeg.wasm JavaScript API — `@ffmpeg/ffmpeg` 0.12.15
- منبع: https://github.com/ffmpegwasm/ffmpeg.wasm
- لایسنس: MIT

### Vazirmatn font — `fonts/Vazirmatn-*.woff2`
- منبع: https://github.com/rastikerdar/vazirmatn
- لایسنس: SIL Open Font License 1.1 — متن کامل در `fonts/OFL.txt`

## فقط ابزار توسعه (وارد بسته افزونه نمی‌شوند)

- Playwright / @playwright/test — Apache-2.0
- Vitest — MIT
- fake-indexeddb — Apache-2.0 (or MIT per package)
- archiver — MIT

## یادداشت انتشار

اگر بسته افزونه توزیع عمومی می‌شود (Chrome Web Store)، این فایل و پیوند سورس‌ها باید همراه اطلاعات فروشنده باقی بماند و بیانیه لایسنس FFmpeg/GPL در لیستینگ درج شود.
