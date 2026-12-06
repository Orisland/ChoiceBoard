import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { createLastTouch } from "./last-touch.js";

before(() => {
  GlobalRegistrator.register();
});

after(async () => {
  await GlobalRegistrator.unregister();
});

function marked(nodes: readonly Element[]): boolean[] {
  return nodes.map((node) => node.classList.contains("is-last-touched"));
}

describe("最后一次选择或编辑的标记", () => {
  it("标到别处时原来那处去掉，同一时间只标一处", () => {
    const nodes = [document.createElement("button"), document.createElement("textarea")];
    const lastTouch = createLastTouch();
    lastTouch.mark(nodes[0]);
    assert.deepEqual(marked(nodes), [true, false]);
    lastTouch.mark(nodes[1]);
    assert.deepEqual(marked(nodes), [false, true]);
  });

  it("同一处再标一次仍标着", () => {
    const node = document.createElement("button");
    const lastTouch = createLastTouch();
    lastTouch.mark(node);
    lastTouch.mark(node);
    assert.deepEqual(marked([node]), [true]);
  });

  it("标 null 时谁都不标", () => {
    const node = document.createElement("button");
    const lastTouch = createLastTouch();
    lastTouch.mark(node);
    lastTouch.mark(null);
    assert.deepEqual(marked([node]), [false]);
  });
});
