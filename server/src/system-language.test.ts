import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { firstLanguageTag, matchLanguage } from "./system-language.js";

describe("系统语言对到界面语言", () => {
  it("简体中文的各种写法都对到 zh-CN", () => {
    for (const tag of ["zh-CN", "zh-Hans-CN", "zh-Hans", "zh-SG", "zh"]) {
      assert.equal(matchLanguage(tag), "zh-CN", tag);
    }
  });

  it("繁体中文的各种写法都对到 zh-TW", () => {
    for (const tag of ["zh-TW", "zh-Hant", "zh-Hant-TW", "zh-HK", "zh-MO"]) {
      assert.equal(matchLanguage(tag), "zh-TW", tag);
    }
  });

  it("英日法德各自对上", () => {
    assert.equal(matchLanguage("en-US"), "en");
    assert.equal(matchLanguage("ja-JP"), "ja");
    assert.equal(matchLanguage("fr-FR"), "fr");
    assert.equal(matchLanguage("de-DE"), "de");
  });

  it("不支持的语言或空标签返回 null", () => {
    assert.equal(matchLanguage("ko-KR"), null);
    assert.equal(matchLanguage("es"), null);
    assert.equal(matchLanguage(""), null);
    assert.equal(matchLanguage("   "), null);
  });
});

describe("解析注册表输出", () => {
  it("REG_MULTI_SZ 取第一个语言标签", () => {
    const stdout =
      "\r\nHKEY_CURRENT_USER\\Control Panel\\Desktop\r\n    PreferredUILanguages    REG_MULTI_SZ    zh-CN\\0en-US\r\n\r\n";
    assert.equal(firstLanguageTag(stdout), "zh-CN");
  });

  it("REG_SZ 取那个值", () => {
    assert.equal(firstLanguageTag("    PreferredUILanguages    REG_SZ    en-US\r\n"), "en-US");
  });

  it("没有值时返回 null", () => {
    assert.equal(firstLanguageTag("错误: 系统找不到指定的注册表项或值。"), null);
  });
});
