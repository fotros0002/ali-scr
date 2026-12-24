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
    screen: "Screen",
    tab: "Browser tab",
    camera: "Camera",
    microphone: "Microphone",
    system_audio: "System / tab audio",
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
    output_note: "Format",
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
    err_mp4_unsupported: "This browser cannot record MP4 directly. Use Chrome 126 or newer.",

    // Preview
    your_recording: "YOUR RECORDING",
    preview_heading: "Looking good.",
    preview_sub: "Preview your capture and download the MP4 file.",
    saved_locally: "Saved locally",
    download_mp4: "Download MP4",
    msg_mp4: "MP4 is recorded directly (H.264/AAC) with no conversion step.",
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
    done_note: "Download started. Chrome saves the MP4 file to your download folder.",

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
    privacy_body: "Recordings are stored only in this browser (IndexedDB). Nothing is uploaded to any server. No conversion or external engine is used.",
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

    screen: "صفحه‌نمایش",
    tab: "تب مرورگر",
    camera: "دوربین",
    microphone: "میکروفون",
    system_audio: "صدای سیستم / تب",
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
    output_note: "فرمت",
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
    err_mp4_unsupported: "این مرورگر نمی‌تواند مستقیم MP4 ضبط کند. از Chrome 126 یا جدیدتر استفاده کنید.",

    your_recording: "ضبط شما",
    preview_heading: "عالی به نظر می‌رسد.",
    preview_sub: "ضبط را ببینید و فایل MP4 را دانلود کنید.",
    saved_locally: "ذخیره‌شده محلی",
    download_mp4: "دانلود MP4",
    msg_mp4: "MP4 مستقیماً (H.264/AAC) ضبط می‌شود و مرحله تبدیل ندارد.",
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
    done_note: "دانلود آغاز شد. کروم فایل MP4 را در پوشه دانلود ذخیره می‌کند.",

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
    privacy_body: "ضبط‌ها فقط در همین مرورگر (IndexedDB) ذخیره می‌شوند. هیچ داده‌ای به سروری ارسال نمی‌شود و هیچ تبدیل یا موتور بیرونی استفاده نمی‌شود.",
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

    screen: "屏幕",
    tab: "浏览器标签页",
    camera: "摄像头",
    microphone: "麦克风",
    system_audio: "系统 / 标签页声音",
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
    output_note: "格式",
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
    err_mp4_unsupported: "此浏览器无法直接录制 MP4。请使用 Chrome 126 或更高版本。",

    your_recording: "您的录像",
    preview_heading: "效果不错。",
    preview_sub: "预览录像并下载 MP4 文件。",
    saved_locally: "已本地保存",
    download_mp4: "下载 MP4",
    msg_mp4: "直接录制为 MP4（H.264/AAC），无需转换步骤。",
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
    done_note: "下载已开始。Chrome 会将 MP4 文件保存到下载文件夹。",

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
    privacy_body: "录像仅存储在此浏览器（IndexedDB）中，不会上传到任何服务器。不使用任何转换或外部引擎。",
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
