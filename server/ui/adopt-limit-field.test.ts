import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { readAdoptLimit, renderAdoptLimitField } from "./adopt-limit-field.js";

before(() => {
  GlobalRegistrator.register();
});

after(async () => {
  await GlobalRegistrator.unregister();
});

/** 像用户改完离开输入框那样写进一个值。 */
function enter(input: HTMLInputElement, value: string): void {
  input.value = value;
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

describe("readAdoptLimit", () => {
  it("整数照收，超出 1 到 20 的拉回范围里", () => {
    assert.equal(readAdoptLimit("5"), 5);
    assert.equal(readAdoptLimit(" 7 "), 7);
    assert.equal(readAdoptLimit("0"), 1);
    assert.equal(readAdoptLimit("25"), 20);
  });

  it("空着或不是整数时认不出", () => {
    for (const text of ["", "  ", "2.5", "三"]) assert.equal(readAdoptLimit(text), null, text);
  });
});

describe("renderAdoptLimitField", () => {
  function render(initial = 3) {
    const changes: number[] = [];
    const field = renderAdoptLimitField(initial, (limit) => changes.push(limit));
    document.body.replaceChildren(field.element);
    const input = field.element.querySelector<HTMLInputElement>("[data-role='auto-adopt-limit']");
    assert.ok(input);
    return { field, input, changes };
  }

  it("改了才交出；和原来一样时不交", () => {
    const { input, changes } = render();
    assert.equal(input.value, "3");
    enter(input, "8");
    enter(input, "8");
    assert.deepEqual(changes, [8]);
  });

  it("超出范围的拉回范围里再交出，认不出的字退回原来的轮数", () => {
    const { input, changes } = render();
    enter(input, "30");
    assert.equal(input.value, "20");
    enter(input, "");
    assert.equal(input.value, "20");
    assert.deepEqual(changes, [20]);
  });

  it("apply 换上外面读到的轮数，不交出；之后按新轮数比较", () => {
    const { field, input, changes } = render();
    field.apply(5);
    assert.equal(input.value, "5");
    enter(input, "5");
    assert.deepEqual(changes, []);
  });
});
