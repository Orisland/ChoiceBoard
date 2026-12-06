import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { DEFAULT_SETTINGS } from "./settings.js";
import { readSettings, updateSettings } from "./settings-store.js";

describe("设置文件", () => {
  let root = "";

  before(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), "choice-board-settings-"));
  });

  after(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  it("文件还不存在时读到默认值，也不报错", async (t) => {
    const logged = t.mock.method(console, "error", () => {});
    assert.deepEqual(await readSettings(path.join(root, "missing", "settings.json")), DEFAULT_SETTINGS);
    assert.equal(logged.mock.callCount(), 0);
  });

  it("改设置时建好目录写进文件，下次读回同样的内容", async () => {
    const file = path.join(root, "nested", "settings.json");
    const expected = { ...DEFAULT_SETTINGS, autoScroll: false };
    assert.deepEqual(await updateSettings(file, { autoScroll: false }), expected);
    assert.deepEqual(await readSettings(file), expected);
    assert.deepEqual(JSON.parse(await fs.readFile(file, "utf8")), expected);
  });

  it("只改传了的项，别的项保持文件里原来的值", async () => {
    const file = path.join(root, "keep.json");
    await updateSettings(file, { autoScroll: false });
    const expected = { ...DEFAULT_SETTINGS, autoScroll: false, enterAdvance: false };
    assert.deepEqual(await updateSettings(file, { enterAdvance: false }), expected);
    assert.deepEqual(await updateSettings(file, {}), expected);
  });

  it("标签整份替换，别的项不动", async () => {
    const file = path.join(root, "tags.json");
    await updateSettings(file, { autoScroll: false, tags: ["重要", "回头再看"] });
    const expected = { ...DEFAULT_SETTINGS, autoScroll: false, tags: ["回头再看"] };
    assert.deepEqual(await updateSettings(file, { tags: ["回头再看"] }), expected);
    assert.deepEqual(await readSettings(file), expected);
  });

  it("文件坏了时读到默认值并记一条错误，改设置会用好的内容盖掉它", async (t) => {
    const logged = t.mock.method(console, "error", () => {});
    const file = path.join(root, "broken.json");
    await fs.writeFile(file, "{ autoScroll", "utf8");
    assert.deepEqual(await readSettings(file), DEFAULT_SETTINGS);
    assert.equal(logged.mock.callCount(), 1);
    const expected = { ...DEFAULT_SETTINGS, autoScroll: false };
    assert.deepEqual(await updateSettings(file, { autoScroll: false }), expected);
    assert.deepEqual(await readSettings(file), expected);
  });
});
