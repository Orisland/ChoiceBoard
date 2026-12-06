import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { App } from "@modelcontextprotocol/ext-apps";
import { DEFAULT_SETTINGS } from "../src/settings.js";
import { settingsStore } from "./settings-store.js";

/** 只接设置工具的假宿主：读设置时交回 stored；改设置时 saveOk 为 false 就报错，像旧版工具服务那样。 */
function fakeApp(stored: Record<string, unknown>, saveOk: boolean): App {
  const app = {
    callServerTool: async (params: { arguments?: { update?: unknown } }) => {
      if (params.arguments?.update !== undefined && !saveOk) {
        return { isError: true, content: [{ type: "text", text: "写不进去" }] };
      }
      return { content: [], structuredContent: stored };
    },
  };
  return app as unknown as App;
}

describe("settingsStore", () => {
  it("预览时没有服务：先用默认值，改了就算数", async () => {
    const store = settingsStore(null);
    assert.deepEqual(store.current(), DEFAULT_SETTINGS);
    assert.equal(await store.save({ writeRecords: false }), true);
    assert.equal(store.current().writeRecords, false);
  });

  it("读回来的设置成为眼下的设置；没存成的改动也算进去，和页面上一致", async (t) => {
    t.mock.method(console, "error", () => {});
    const store = settingsStore(fakeApp({ writeRecords: false }, false));
    await store.load();
    assert.equal(store.current().writeRecords, false);
    assert.equal(await store.save({ markLastTouch: false }), false);
    assert.equal(store.current().markLastTouch, false);
    assert.equal(store.current().writeRecords, false);
  });
});
