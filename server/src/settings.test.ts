import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_SETTINGS, settingsFrom, settingsPatchSchema } from "./settings.js";

describe("settingsFrom", () => {
  it("缺的项用默认值，不认识的项丢掉", () => {
    assert.deepEqual(settingsFrom({}), DEFAULT_SETTINGS);
    assert.deepEqual(settingsFrom({ autoScroll: false, later: 1 }), { ...DEFAULT_SETTINGS, autoScroll: false });
    assert.deepEqual(settingsFrom({ enterAdvance: false }), { ...DEFAULT_SETTINGS, enterAdvance: false });
    assert.deepEqual(settingsFrom({ mirrorRight: true }), { ...DEFAULT_SETTINGS, mirrorRight: true });
    assert.deepEqual(settingsFrom({ markLastTouch: false }), { ...DEFAULT_SETTINGS, markLastTouch: false });
    assert.deepEqual(settingsFrom({ writeRecords: false }), { ...DEFAULT_SETTINGS, writeRecords: false });
    assert.deepEqual(settingsFrom({ autoAdopt: true }), { ...DEFAULT_SETTINGS, autoAdopt: true });
    assert.deepEqual(settingsFrom({ autoAdoptLimit: 8 }), { ...DEFAULT_SETTINGS, autoAdoptLimit: 8 });
    assert.deepEqual(settingsFrom({ tags: ["重要"] }), { ...DEFAULT_SETTINGS, tags: ["重要"] });
  });

  it("自动采纳建议和右置模式默认关闭，最多连续自动交 3 轮，淡蓝框提醒和决策记录默认打开，标签默认没有", () => {
    assert.equal(DEFAULT_SETTINGS.autoAdopt, false);
    assert.equal(DEFAULT_SETTINGS.autoAdoptLimit, 3);
    assert.equal(DEFAULT_SETTINGS.mirrorRight, false);
    assert.equal(DEFAULT_SETTINGS.markLastTouch, true);
    assert.equal(DEFAULT_SETTINGS.writeRecords, true);
    assert.deepEqual(DEFAULT_SETTINGS.tags, []);
  });

  it("内容不对时整份用默认值", () => {
    assert.deepEqual(settingsFrom(null), DEFAULT_SETTINGS);
    assert.deepEqual(settingsFrom("on"), DEFAULT_SETTINGS);
    assert.deepEqual(settingsFrom({ autoScroll: "no" }), DEFAULT_SETTINGS);
    assert.deepEqual(settingsFrom({ tags: ["重要", "重要"] }), DEFAULT_SETTINGS);
  });

  it("每次返回新的一份，改它不会改到默认值", () => {
    const settings = settingsFrom(undefined);
    settings.autoScroll = false;
    assert.equal(DEFAULT_SETTINGS.autoScroll, true);
  });
});

describe("settingsPatchSchema", () => {
  it("只改传了的项，拒收不认识的项和错的类型", () => {
    assert.deepEqual(settingsPatchSchema.parse({}), {});
    assert.deepEqual(settingsPatchSchema.parse({ autoScroll: false }), { autoScroll: false });
    assert.deepEqual(settingsPatchSchema.parse({ enterAdvance: false }), { enterAdvance: false });
    assert.deepEqual(settingsPatchSchema.parse({ mirrorRight: true }), { mirrorRight: true });
    assert.deepEqual(settingsPatchSchema.parse({ markLastTouch: false }), { markLastTouch: false });
    assert.deepEqual(settingsPatchSchema.parse({ writeRecords: false }), { writeRecords: false });
    assert.deepEqual(settingsPatchSchema.parse({ autoAdopt: true }), { autoAdopt: true });
    assert.equal(settingsPatchSchema.safeParse({ later: 1 }).success, false);
    assert.equal(settingsPatchSchema.safeParse({ autoScroll: "no" }).success, false);
  });

  it("自动采纳的轮数上限只收 1 到 20 的整数", () => {
    assert.deepEqual(settingsPatchSchema.parse({ autoAdoptLimit: 1 }), { autoAdoptLimit: 1 });
    assert.deepEqual(settingsPatchSchema.parse({ autoAdoptLimit: 20 }), { autoAdoptLimit: 20 });
    for (const wrong of [0, 21, 2.5, "3"]) {
      assert.equal(settingsPatchSchema.safeParse({ autoAdoptLimit: wrong }).success, false, String(wrong));
    }
  });

  it("标签整份交来，拒收不合规或重复的", () => {
    assert.deepEqual(settingsPatchSchema.parse({ tags: ["重要", "回头再看"] }), { tags: ["重要", "回头再看"] });
    assert.deepEqual(settingsPatchSchema.parse({ tags: [] }), { tags: [] });
    assert.equal(settingsPatchSchema.safeParse({ tags: ["有 空格"] }).success, false);
    assert.equal(settingsPatchSchema.safeParse({ tags: ["重要", "重要"] }).success, false);
  });
});
