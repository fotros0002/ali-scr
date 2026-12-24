/**
 * Lightweight in-app i18n for fa / en / zh.
 *
 * Why not chrome.i18n for page content? chrome.i18n follows the *browser*
 * locale, but this extension offers an explicit in-app language switch (the
 * user may run an English browser and still want the Persian UI). _locales/
 * still provides chrome.i18n strings for the manifest (name/description) and
 * store metadata; UI text comes from here. Tests enforce that all three
 * dictionaries expose exactly the same key set.
 */

const LOCALES = {
  en: "en-US",
  fa: "fa-IR",
  zh: "zh-CN",
};

const RTL = ["fa"];

const I18N = {
  en: {
    app_name: "Ali Screen Recorder",
    tagline: "Capture every moment",
    privacy: "Private by design · No uploads",
    nav_settings: "Settings",
    nav_library: "Recordings",
    nav_back: "Back",

    // Popup
    ready: "READY WHEN YOU ARE",
    headline: "What would you<br>like to record?",
    subhead: "Choose a source. Your recordings stay on your device.",
    screen: "Screen",
    screen_desc: "Entire screen or window",
    tab: "Browser tab",
    tab_desc: "A single Chrome tab",
    camera: "Camera",
    camera_desc: "Camera and microphone",
    microphone: "Microphone",
    mic_hint: "Include your voice",
    system_audio: "System / tab audio",
    system_audio_hint: "Capture computer or tab sound",
    export_format: "Export format",
    format_hint: "Applied when you export the recording",
    format_mp4: "MP4 · H.264 (default)",
    format_webm: "WEBM · original",
    format_gif: "GIF · animated",
    start: "Start recording",
    tab_note: "The currently active tab will be captured",
    err_open_failed: "Could not open the recorder",
    err_tab_stream: "Could not capture this tab. Open the popup again on the tab you want to record.",
    recordings: "My recordings",

    // Recorder
    studio: "Recording studio",
    status_ready: "READY",
    status_requesting: "REQUESTING PERMISSION…",
    status_recording: "RECORDING",
    status_stopping: "STOPPING…",
    status_saving: "SAVING…",
    status_done: "SAVED",
    status_error: "ERROR",
    source_screen: "Screen / window",
    source_tab: "Browser tab",
    source_camera: "Camera",
    capture_source: "CAPTURE SOURCE",
    recording_settings: "RECORDING SETTINGS",
    output_note: "Export",
    placeholder_title: "Your live preview appears here",
    placeholder_sub: "Choose a source and start recording",
    start_recording: "Start recording",
    stop_recording: "Stop recording",
    cancel_recording: "Cancel",
    preview_export: "Open preview & export",
    record_again: "Record again",
    result_title: "Recording saved locally",
    hint_privacy: "Your recording is processed locally. No files are uploaded.",
    unload_warning: "A recording is in progress. Leaving this page discards it.",
    err_generic: "Something went wrong. Please try again.",
    err_denied: "Permission denied. Grant access to this source and try again.",
    err_no_tab: "The target tab could not be identified. Reopen the popup on the tab you want to record.",
    err_tab_capture: "This tab cannot be captured. Chrome blocks capture on system pages and protected tabs.",
    err_pick_cancelled: "Screen sharing was cancelled.",
    err_mic_unavailable: "Microphone unavailable — continuing without it.",
    err_stream_ended: "The source stopped sharing. The recording was saved up to this point.",
    err_device_missing: "No suitable capture device was found.",
    err_storage_full: "Not enough local storage. Delete some recordings and try again.",
    notice_no_audio_source: "No system/tab audio was shared, so the recording will be silent. Enable audio in Chrome's share dialog.",
    saved_duration_size: "Duration {duration} · Size {size}",

    // Preview
    your_recording: "YOUR RECORDING",
    preview_heading: "Looking good.",
    preview_sub: "Preview your capture and choose an export format.",
    saved_locally: "Saved locally",
    export_format: "Export format",
    mp4_desc: "H.264 + AAC · Recommended",
    webm_desc: "Original recording · Fast",
    gif_desc: "Animated image · No audio",
    mp4_quality: "MP4 quality",
    q_high: "High quality (larger file)",
    q_balanced: "Balanced",
    q_compact: "Smaller file (lower quality)",
    download_as: "Download {format}",
    preparing: "Preparing export…",
    converting: "Converting… {percent}%",
    cancel_convert: "Cancel conversion",
    msg_mp4: "MP4 export converts to real H.264 locally with faststart.",
    msg_webm: "WEBM exports the original file — no conversion, fastest.",
    msg_gif: "GIF export is animated with an optimized palette and has no audio.",
    gif_long_warning: "GIF export of long recordings can be slow and produce very large files. Continue?",
    err_engine_missing: "The FFmpeg engine is not installed in this build. Run `npm run build` and reload the extension.",
    err_convert_failed: "Conversion failed. The recording is still saved — try a different format.",
    err_convert_cancelled: "Conversion cancelled.",
    err_download: "Download failed. Please try again.",
    rename: "Rename",
    name_label: "Name",
    meta_date: "Recorded",
    meta_duration: "Duration",
    meta_size: "Size",
    meta_source: "Source",
    back_library: "All recordings",
    delete_recording: "Delete recording",
    delete_confirm: "Delete this recording permanently?",
    done_note: "Export started. The file is saved by Chrome to your download folder.",

    // Library
    library_title: "My recordings",
    library_sub: "Everything stays on this device.",
    open_preview: "Open preview",
    empty_title: "No recordings yet",
    empty_sub: "Start your first recording from the extension popup.",
    empty_cta: "Open the recorder",
    total_recordings: "{count} recording(s)",
    storage_used: "Storage used: {size}",
    rename_prompt: "New name",
    err_load: "Recordings could not be loaded.",

    // Options
    settings_title: "Settings & privacy",
    language: "Language",
    lang_fa: "Persian (فارسی)",
    lang_en: "English",
    lang_zh: "Chinese (中文)",
    default_format: "Default export format",
    default_quality: "Default MP4 quality",
    defaults_capture: "New recordings",
    defaults_mic: "Include microphone by default",
    defaults_system: "Include system / tab audio by default",
    keep_audio_audible: "Keep tab audio audible while recording",
    keep_audio_desc: "Routes the captured tab sound back to your speakers.",
    storage_section: "Local storage",
    storage_used_label: "Storage used",
    clear_all: "Delete all recordings",
    clear_all_confirm: "Delete ALL recordings on this device? This cannot be undone.",
    privacy_title: "Privacy",
    privacy_body: "Recordings are stored only in this browser (IndexedDB). Nothing is uploaded to any server. Conversion runs locally via WebAssembly.",
    engine_title: "MP4 conversion engine",
    engine_ok: "FFmpeg engine installed (local WebAssembly).",
    engine_missing: "FFmpeg engine missing. Run `npm run build` in the project and reload the extension.",
    permissions_title: "Permissions",
    permissions_body: "Capture permission is requested only when you start a recording. Camera and microphone access are controlled by Chrome.",
    saved_note: "Settings are saved automatically.",
  },

  fa: {
    app_name: "ضبط‌کننده صفحه علی",
    tagline: "ثبت حرفه‌ای تصویر و صدا",
    privacy: "حریم خصوصی · بدون بارگذاری",
    nav_settings: "تنظیمات",
    nav_library: "ضبط‌ها",
    nav_back: "بازگشت",

    ready: "آماده شروع هستید؟",
    headline: "چه چیزی را می‌خواهید<br>ضبط کنید؟",
    subhead: "منبع ضبط را انتخاب کنید. فایل‌ها روی دستگاه شما می‌مانند.",
    screen: "صفحه‌نمایش",
    screen_desc: "تمام صفحه یا پنجره",
    tab: "تب مرورگر",
    tab_desc: "یک زبانه کروم",
    camera: "دوربین",
    camera_desc: "دوربین و میکروفون",
    microphone: "میکروفون",
    mic_hint: "صدای شما هم ضبط شود",
    system_audio: "صدای سیستم / تب",
    system_audio_hint: "ضبط صدای رایانه یا زبانه",
    export_format: "فرمت خروجی",
    format_hint: "هنگام خروجی گرفتن از ضبط اعمال می‌شود",
    format_mp4: "MP4 · H.264 (پیش‌فرض)",
    format_webm: "WEBM · فایل اصلی",
    format_gif: "GIF · تصویر متحرک",
    start: "شروع ضبط",
    tab_note: "زبانه فعال فعلی ضبط خواهد شد",
    err_open_failed: "باز کردن صفحه ضبط ممکن نشد",
    err_tab_stream: "ضبط این زبانه ممکن نشد. پاپ‌آپ را دوباره روی زبانه موردنظر باز کنید.",
    recordings: "ضبط‌های من",

    studio: "استودیو ضبط",
    status_ready: "آماده",
    status_requesting: "درخواست مجوز…",
    status_recording: "در حال ضبط",
    status_stopping: "در حال توقف…",
    status_saving: "در حال ذخیره…",
    status_done: "ذخیره شد",
    status_error: "خطا",
    source_screen: "صفحه‌نمایش / پنجره",
    source_tab: "تب مرورگر",
    source_camera: "دوربین",
    capture_source: "منبع ضبط",
    recording_settings: "تنظیمات ضبط",
    output_note: "خروجی",
    placeholder_title: "پیش‌نمایش زنده اینجا نمایش داده می‌شود",
    placeholder_sub: "منبع را انتخاب و ضبط را شروع کنید",
    start_recording: "شروع ضبط",
    stop_recording: "توقف ضبط",
    cancel_recording: "لغو",
    preview_export: "پیش‌نمایش و خروجی",
    record_again: "ضبط دوباره",
    result_title: "ضبط به‌صورت محلی ذخیره شد",
    hint_privacy: "پردازش ضبط به‌صورت محلی انجام می‌شود. هیچ فایلی بارگذاری نمی‌شود.",
    unload_warning: "ضبط در جریان است. با ترک این صفحه، ضبط از دست می‌رود.",
    err_generic: "مشکلی پیش آمد. لطفاً دوباره تلاش کنید.",
    err_denied: "مجوز داده نشد. دسترسی به این منبع را بدهید و دوباره تلاش کنید.",
    err_no_tab: "زبانه هدف شناسایی نشد. پاپ‌آپ را روی زبانه موردنظر دوباره باز کنید.",
    err_tab_capture: "این زبانه قابل ضبط نیست. کروم ضبط صفحات سیستمی و زبانه‌های محافظت‌شده را مسدود می‌کند.",
    err_pick_cancelled: "اشتراک‌گذاری صفحه لغو شد.",
    err_mic_unavailable: "میکروفون در دسترس نیست — بدون میکروفون ادامه می‌دهیم.",
    err_stream_ended: "منبع اشتراک‌گذاری را متوقف کرد. ضبط تا همین لحظه ذخیره شد.",
    err_device_missing: "دستگاه ضبط مناسبی پیدا نشد.",
    err_storage_full: "فضای ذخیره‌سازی کافی نیست. چند ضبط را حذف کنید و دوباره تلاش کنید.",
    notice_no_audio_source: "صدای سیستم/تب به اشتراک گذاشته نشد، بنابراین ضبط بی‌صدا خواهد بود. صدا را در پنجره اشتراک‌گذاری کروم فعال کنید.",
    saved_duration_size: "مدت {duration} · حجم {size}",

    your_recording: "ضبط شما",
    preview_heading: "عالی به نظر می‌رسد.",
    preview_sub: "ضبط را ببینید و فرمت خروجی را انتخاب کنید.",
    saved_locally: "ذخیره‌شده محلی",
    export_format: "فرمت خروجی",
    mp4_desc: "H.264 + AAC · پیشنهادی",
    webm_desc: "فایل اصلی · سریع",
    gif_desc: "تصویر متحرک · بدون صدا",
    mp4_quality: "کیفیت MP4",
    q_high: "کیفیت بالا (حجم بیشتر)",
    q_balanced: "متعادل",
    q_compact: "حجم کمتر (کیفیت کمتر)",
    download_as: "دانلود {format}",
    preparing: "آماده‌سازی خروجی…",
    converting: "در حال تبدیل… {percent}٪",
    cancel_convert: "لغو تبدیل",
    msg_mp4: "خروجی MP4 به‌صورت محلی به H.264 واقعی با faststart تبدیل می‌شود.",
    msg_webm: "خروجی WEBM همان فایل اصلی است — بدون تبدیل و سریع‌ترین حالت.",
    msg_gif: "خروجی GIF متحرک با پالت بهینه است و صدا ندارد.",
    gif_long_warning: "تبدیل GIF برای ضبط‌های طولانی کند است و فایل بسیار بزرگ می‌سازد. ادامه می‌دهید؟",
    err_engine_missing: "موتور FFmpeg در این نسخه نصب نیست. دستور `npm run build` را اجرا و افزونه را دوباره بارگذاری کنید.",
    err_convert_failed: "تبدیل ناموفق بود. ضبط همچنان ذخیره است — فرمت دیگری را امتحان کنید.",
    err_convert_cancelled: "تبدیل لغو شد.",
    err_download: "دانلود ناموفق بود. لطفاً دوباره تلاش کنید.",
    rename: "تغییر نام",
    name_label: "نام",
    meta_date: "تاریخ ضبط",
    meta_duration: "مدت",
    meta_size: "حجم",
    meta_source: "منبع",
    back_library: "همه ضبط‌ها",
    delete_recording: "حذف ضبط",
    delete_confirm: "این ضبط برای همیشه حذف شود؟",
    done_note: "خروجی آغاز شد. فایل توسط کروم در پوشه دانلود ذخیره می‌شود.",

    library_title: "ضبط‌های من",
    library_sub: "همه چیز روی همین دستگاه می‌ماند.",
    open_preview: "پیش‌نمایش",
    empty_title: "هنوز ضبطی وجود ندارد",
    empty_sub: "اولین ضبط خود را از پاپ‌آپ افزونه شروع کنید.",
    empty_cta: "باز کردن ضبط",
    total_recordings: "{count} ضبط",
    storage_used: "فضای مصرفی: {size}",
    rename_prompt: "نام جدید",
    err_load: "بارگذاری ضبط‌ها ممکن نشد.",

    settings_title: "تنظیمات و حریم خصوصی",
    language: "زبان",
    lang_fa: "فارسی",
    lang_en: "انگلیسی",
    lang_zh: "چینی (中文)",
    default_format: "فرمت خروجی پیش‌فرض",
    default_quality: "کیفیت پیش‌فرض MP4",
    defaults_capture: "ضبط‌های جدید",
    defaults_mic: "ضبط میکروفون به‌صورت پیش‌فرض",
    defaults_system: "ضبط صدای سیستم / تب به‌صورت پیش‌فرض",
    keep_audio_audible: "صدا audible بماند حین ضبط تب",
    keep_audio_desc: "صدای ضبط‌شده زبانه به بلندگوها هم مسیردهی می‌شود.",
    storage_section: "ذخیره‌سازی محلی",
    storage_used_label: "فضای مصرفی",
    clear_all: "حذف همه ضبط‌ها",
    clear_all_confirm: "همه ضبط‌های این دستگاه حذف شود؟ این کار بازگشت‌پذیر نیست.",
    privacy_title: "حریم خصوصی",
    privacy_body: "ضبط‌ها فقط در همین مرورگر (IndexedDB) ذخیره می‌شوند. هیچ داده‌ای به سروری ارسال نمی‌شود و تبدیل‌ها به‌صورت محلی با WebAssembly انجام می‌شود.",
    engine_title: "موتور تبدیل MP4",
    engine_ok: "موتور FFmpeg نصب است (WebAssembly محلی).",
    engine_missing: "موتور FFmpeg نصب نیست. دستور `npm run build` را در پروژه اجرا و افزونه را دوباره بارگذاری کنید.",
    permissions_title: "مجوزها",
    permissions_body: "مجوز ضبط فقط هنگام شروع ضبط درخواست می‌شود. دسترسی دوربین و میکروفون توسط کروم مدیریت می‌شود.",
    saved_note: "تنظیمات به‌طور خودکار ذخیره می‌شوند.",
  },

  zh: {
    app_name: "Ali 屏幕录制器",
    tagline: "捕捉每一个瞬间",
    privacy: "隐私优先 · 不上传",
    nav_settings: "设置",
    nav_library: "录像",
    nav_back: "返回",

    ready: "随时可以开始",
    headline: "您想录制<br>什么内容？",
    subhead: "选择来源。录像只保存在您的设备上。",
    screen: "屏幕",
    screen_desc: "整个屏幕或窗口",
    tab: "浏览器标签页",
    tab_desc: "单个 Chrome 标签页",
    camera: "摄像头",
    camera_desc: "摄像头和麦克风",
    microphone: "麦克风",
    mic_hint: "同时录制您的声音",
    system_audio: "系统 / 标签页声音",
    system_audio_hint: "录制电脑或标签页的声音",
    export_format: "导出格式",
    format_hint: "导出录像时应用",
    format_mp4: "MP4 · H.264（默认）",
    format_webm: "WEBM · 原始文件",
    format_gif: "GIF · 动图",
    start: "开始录制",
    tab_note: "将录制当前活动的标签页",
    err_open_failed: "无法打开录制页面",
    err_tab_stream: "无法录制该标签页。请在目标标签页上重新打开弹窗。",
    recordings: "我的录像",

    studio: "录制工作室",
    status_ready: "就绪",
    status_requesting: "正在请求权限…",
    status_recording: "正在录制",
    status_stopping: "正在停止…",
    status_saving: "正在保存…",
    status_done: "已保存",
    status_error: "错误",
    source_screen: "屏幕 / 窗口",
    source_tab: "浏览器标签页",
    source_camera: "摄像头",
    capture_source: "录制来源",
    recording_settings: "录制设置",
    output_note: "导出",
    placeholder_title: "实时预览将显示在这里",
    placeholder_sub: "选择来源并开始录制",
    start_recording: "开始录制",
    stop_recording: "停止录制",
    cancel_recording: "取消",
    preview_export: "打开预览与导出",
    record_again: "再次录制",
    result_title: "录像已在本地保存",
    hint_privacy: "录制仅在本地处理，不会上传任何文件。",
    unload_warning: "正在录制中。离开此页面将丢弃当前录像。",
    err_generic: "出现问题，请重试。",
    err_denied: "权限被拒绝。请授予该来源的访问权限后重试。",
    err_no_tab: "无法识别目标标签页。请在要录制的标签页上重新打开弹窗。",
    err_tab_capture: "该标签页无法录制。Chrome 会阻止录制系统页面和受保护的标签页。",
    err_pick_cancelled: "已取消屏幕共享。",
    err_mic_unavailable: "麦克风不可用 — 将在不录制麦克风的情况下继续。",
    err_stream_ended: "来源已停止共享。录像已保存到当前进度。",
    err_device_missing: "未找到合适的采集设备。",
    err_storage_full: "本地存储空间不足。请删除部分录像后重试。",
    notice_no_audio_source: "未共享系统/标签页声音，录像将没有声音。请在 Chrome 的共享对话框中开启音频。",
    saved_duration_size: "时长 {duration} · 大小 {size}",

    your_recording: "您的录像",
    preview_heading: "效果不错。",
    preview_sub: "预览录像并选择导出格式。",
    saved_locally: "已本地保存",
    export_format: "导出格式",
    mp4_desc: "H.264 + AAC · 推荐",
    webm_desc: "原始录像 · 快速",
    gif_desc: "动图 · 无音频",
    mp4_quality: "MP4 质量",
    q_high: "高质量（文件较大）",
    q_balanced: "均衡",
    q_compact: "文件更小（画质较低）",
    download_as: "下载 {format}",
    preparing: "正在准备导出…",
    converting: "转换中… {percent}%",
    cancel_convert: "取消转换",
    msg_mp4: "MP4 导出会在本地转换为真正的 H.264 并启用 faststart。",
    msg_webm: "WEBM 直接导出原始文件 — 无需转换，速度最快。",
    msg_gif: "GIF 导出为优化调色板的动图，没有音频。",
    gif_long_warning: "长录像的 GIF 导出会很慢且文件非常大。是否继续？",
    err_engine_missing: "此构建未安装 FFmpeg 引擎。请运行 `npm run build` 并重新加载扩展。",
    err_convert_failed: "转换失败。录像仍已保存 — 请尝试其他格式。",
    err_convert_cancelled: "转换已取消。",
    err_download: "下载失败，请重试。",
    rename: "重命名",
    name_label: "名称",
    meta_date: "录制时间",
    meta_duration: "时长",
    meta_size: "大小",
    meta_source: "来源",
    back_library: "全部录像",
    delete_recording: "删除录像",
    delete_confirm: "永久删除这条录像？",
    done_note: "导出已开始。文件由 Chrome 保存到下载文件夹。",

    library_title: "我的录像",
    library_sub: "所有内容都保存在本设备上。",
    open_preview: "打开预览",
    empty_title: "还没有录像",
    empty_sub: "从扩展弹窗开始您的第一次录制。",
    empty_cta: "打开录制器",
    total_recordings: "{count} 条录像",
    storage_used: "已用空间：{size}",
    rename_prompt: "新名称",
    err_load: "无法加载录像列表。",

    settings_title: "设置与隐私",
    language: "语言",
    lang_fa: "波斯语 (فارسی)",
    lang_en: "英语",
    lang_zh: "中文",
    default_format: "默认导出格式",
    default_quality: "默认 MP4 质量",
    defaults_capture: "新录制",
    defaults_mic: "默认包含麦克风",
    defaults_system: "默认包含系统 / 标签页声音",
    keep_audio_audible: "录制标签页时保持声音可听",
    keep_audio_desc: "将捕获的标签页声音回放到扬声器。",
    storage_section: "本地存储",
    storage_used_label: "已用空间",
    clear_all: "删除全部录像",
    clear_all_confirm: "删除本设备上的全部录像？此操作无法撤销。",
    privacy_title: "隐私",
    privacy_body: "录像仅存储在此浏览器（IndexedDB）中，不会上传到任何服务器。转换通过 WebAssembly 在本地完成。",
    engine_title: "MP4 转换引擎",
    engine_ok: "已安装 FFmpeg 引擎（本地 WebAssembly）。",
    engine_missing: "未安装 FFmpeg 引擎。请在项目中运行 `npm run build` 并重新加载扩展。",
    permissions_title: "权限",
    permissions_body: "仅在开始录制时请求捕获权限。摄像头和麦克风访问由 Chrome 控制。",
    saved_note: "设置会自动保存。",
  },
};

const DEFAULT_LANG = "en";

/** Pure lookup with {placeholder} interpolation; never throws. */
function translate(lang, key, params) {
  const dict = I18N[lang] ?? I18N[DEFAULT_LANG];
  let text = dict[key] ?? I18N[DEFAULT_LANG][key] ?? key;
  if (params) {
    for (const [name, value] of Object.entries(params)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}

function detectLang(navLangs = typeof navigator !== "undefined" ? navigator.languages || [navigator.language] : []) {
  for (const tag of navLangs) {
    const base = String(tag || "").toLowerCase().split("-")[0];
    if (I18N[base]) return base;
  }
  return DEFAULT_LANG;
}

function isRtl(lang) {
  return RTL.includes(lang);
}

function dirFor(lang) {
  return isRtl(lang) ? "rtl" : "ltr";
}

function localeTag(lang) {
  return LOCALES[lang] ?? LOCALES[DEFAULT_LANG];
}

/** All languages must expose identical key sets (enforced by tests). */
function dictionaryKeys(lang = "en") {
  return Object.keys(I18N[lang]).sort();
}

export { I18N, LOCALES, DEFAULT_LANG, translate, detectLang, isRtl, dirFor, localeTag, dictionaryKeys };

/**
 * DOM applier used by every page. Chrome APIs are optional so tests can run
 * this module in Node with a fake document.
 */
export async function loadLanguage() {
  try {
    const stored = await chrome.storage.local.get("lang");
    return I18N[stored.lang] ? stored.lang : detectLang();
  } catch {
    return detectLang();
  }
}

export async function saveLanguage(lang) {
  if (!I18N[lang]) return;
  await chrome.storage.local.set({ lang });
}

export function applyI18n(lang, root = document) {
  root.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.dataset.i18n;
    if (I18N[lang]?.[key] != null) el.innerHTML = translate(lang, key);
  });
  root.querySelectorAll("[data-i18n-attr]").forEach((el) => {
    const [attr, key] = el.dataset.i18nAttr.split(":");
    if (attr && key && I18N[lang]?.[key] != null) el.setAttribute(attr, translate(lang, key));
  });
  root.documentElement.lang = lang;
  root.documentElement.dir = dirFor(lang);
}

export function setLanguage(lang) {
  if (!I18N[lang]) throw new Error(`Unknown language: ${lang}`);
  return { lang, t: (key, params) => translate(lang, key, params), dir: dirFor(lang), locale: localeTag(lang) };
}
