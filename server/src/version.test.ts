import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { describe, it } from "node:test";
import { isStaleServer, VERSION } from "./version.js";

describe("版本号", () => {
  it("插件清单的版本号和 package.json 一致（构建时同步）", async () => {
    const manifestUrl = new URL("../../.cursor-plugin/plugin.json", import.meta.url);
    const manifest: { version?: unknown } = JSON.parse(await fs.readFile(manifestUrl, "utf8"));
    assert.equal(manifest.version, VERSION);
  });

  it("工具服务的版本号和界面一样才不算旧；没带版本号的算旧", () => {
    assert.equal(isStaleServer(VERSION), false);
    assert.equal(isStaleServer("0.0.1"), true);
    assert.equal(isStaleServer(null), true);
  });
});
