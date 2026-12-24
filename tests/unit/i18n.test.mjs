import { describe, it, expect } from "vitest";
import { I18N, DEFAULT_LANG, translate, detectLang, isRtl, dirFor, localeTag, dictionaryKeys } from "../../common/i18n.js";

describe("i18n dictionaries", () => {
  it("covers all three UI languages", () => {
    expect(Object.keys(I18N).sort()).toEqual(["en", "fa", "zh"]);
    expect(DEFAULT_LANG).toBe("en");
  });

  it("has identical key sets across languages", () => {
    const en = dictionaryKeys("en");
    expect(en.length).toBeGreaterThan(80);
    expect(dictionaryKeys("fa")).toEqual(en);
    expect(dictionaryKeys("zh")).toEqual(en);
  });

  it("has no empty or placeholder-only strings", () => {
    for (const [lang, dict] of Object.entries(I18N)) {
      for (const [key, value] of Object.entries(dict)) {
        expect(typeof value, `${lang}:${key}`).toBe("string");
        expect(value.trim().length, `${lang}:${key}`).toBeGreaterThan(0);
      }
    }
  });

  it("keeps every key of one dictionary present in the others (deep diff)", () => {
    const en = Object.keys(I18N.en);
    for (const key of en) {
      expect(I18N.fa[key], `fa missing ${key}`).toBeTruthy();
      expect(I18N.zh[key], `zh missing ${key}`).toBeTruthy();
    }
  });
});

describe("translate()", () => {
  it("interpolates named params", () => {
    expect(translate("en", "total_recordings", { count: 7 })).toContain("7");
    expect(translate("fa", "saved_duration_size", { duration: "01:00", size: "2 MB" })).toContain("01:00");
    expect(translate("en", "saved_duration_size", { duration: "01:00", size: "2 MB" })).toContain("01:00");
  });

  it("falls back to English for unknown languages and missing keys", () => {
    expect(translate("xx", "status_ready")).toBe(I18N.en.status_ready);
    expect(translate("en", "missing_key")).toBe("missing_key");
  });
});

describe("locale helpers", () => {
  it("detects language from navigator languages", () => {
    expect(detectLang(["fa-IR", "en"])).toBe("fa");
    expect(detectLang(["zh-CN"])).toBe("zh");
    expect(detectLang(["de-DE", "en-US"])).toBe("en");
    expect(detectLang([])).toBe("en");
  });

  it("resolves direction and locale tags", () => {
    expect(isRtl("fa")).toBe(true);
    expect(isRtl("en")).toBe(false);
    expect(dirFor("fa")).toBe("rtl");
    expect(dirFor("zh")).toBe("ltr");
    expect(localeTag("fa")).toBe("fa-IR");
    expect(localeTag("zh")).toBe("zh-CN");
    expect(localeTag("zz")).toBe("en-US");
  });
});
