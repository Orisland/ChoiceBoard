import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { createStatusLine } from "./status-line.js";

before(() => {
  GlobalRegistrator.register();
});

after(async () => {
  await GlobalRegistrator.unregister();
});

describe("底部提示行", () => {
  it("开始时是空的，写上提示时带上语气", () => {
    const status = createStatusLine();
    assert.equal(status.element.textContent, "");
    assert.equal(status.element.dataset.tone, "idle");
    status.show("Q3 还没答。", "warn", "gap");
    assert.equal(status.element.textContent, "Q3 还没答。");
    assert.equal(status.element.dataset.tone, "warn");
  });

  it("收起某件事的提示时，只收起这件事自己的", () => {
    const status = createStatusLine();
    status.show("Q4 已有作答，会被清掉。", "warn", "defer-rest");
    status.dismiss("gap");
    assert.equal(status.element.textContent, "Q4 已有作答，会被清掉。");
    status.dismiss("defer-rest");
    assert.equal(status.element.textContent, "");
    assert.equal(status.element.dataset.tone, "idle");
  });

  it("别的提示盖上去以后，原来那件事收起时不碰它；不跟着哪件事的提示不会被收起", () => {
    const status = createStatusLine();
    status.show("Q3 还没答。", "warn", "gap");
    status.show("已复制。", "ok");
    status.dismiss("gap");
    assert.equal(status.element.textContent, "已复制。");
  });
});
