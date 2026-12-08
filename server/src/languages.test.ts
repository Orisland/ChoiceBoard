import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FALLBACK_LANGUAGE, isLanguage, LANGUAGES, NATIVE_NAMES, resolveLanguage } from "./languages.js";

describe("界面语言清单", () => {
  it("六种语言齐全，回退到 English", () => {
    assert.deepEqual([...LANGUAGES], ["zh-CN", "zh-TW", "en", "ja", "fr", "de"]);
    assert.equal(FALLBACK_LANGUAGE, "en");
  });

  it("每种语言都有本族写法", () => {
    for (const code of LANGUAGES) {
      assert.equal(typeof NATIVE_NAMES[code], "string");
      assert.ok(NATIVE_NAMES[code].length > 0);
    }
  });

  it("isLanguage 认出支持的 code，挡掉别的", () => {
    assert.equal(isLanguage("zh-CN"), true);
    assert.equal(isLanguage("en"), true);
    assert.equal(isLanguage("system"), false);
    assert.equal(isLanguage("ko"), false);
    assert.equal(isLanguage(null), false);
  });
});

describe("resolveLanguage 落到具体语言", () => {
  it("选了具体语言就用它自己，不看系统语言", () => {
    assert.equal(resolveLanguage("ja", "zh-CN"), "ja");
    assert.equal(resolveLanguage("en", null), "en");
  });

  it("跟随系统时用检测到的系统语言", () => {
    assert.equal(resolveLanguage("system", "zh-TW"), "zh-TW");
    assert.equal(resolveLanguage("system", "de"), "de");
  });

  it("跟随系统但检测不到时回退 English", () => {
    assert.equal(resolveLanguage("system", null), "en");
    assert.equal(resolveLanguage("system", null), FALLBACK_LANGUAGE);
  });
});
