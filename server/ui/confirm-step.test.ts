import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CONFIRM_WINDOW_MS, createConfirmStep } from "./confirm-step.js";

/** 建一个两步确认，并记下每次 onChange 交出的状态。 */
function track() {
  const changes: boolean[] = [];
  const step = createConfirmStep((armed) => changes.push(armed));
  return { step, changes };
}

describe("两步确认", () => {
  it("第一下开始等，返回 false；第二下退出等确认并返回 true", () => {
    const { step, changes } = track();
    assert.equal(step.press(), false);
    assert.deepEqual(changes, [true]);
    assert.equal(step.press(), true);
    assert.deepEqual(changes, [true, false]);
  });

  it("等的时间到了自动退出，之后又要点两下", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { step, changes } = track();
    step.press();
    t.mock.timers.tick(CONFIRM_WINDOW_MS - 1);
    assert.deepEqual(changes, [true]);
    t.mock.timers.tick(1);
    assert.deepEqual(changes, [true, false]);
    assert.equal(step.press(), false);
  });

  it("reset 立刻退出，原来的计时作废；没在等时 reset 什么都不做", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { step, changes } = track();
    step.reset();
    assert.deepEqual(changes, []);
    step.press();
    step.reset();
    t.mock.timers.tick(CONFIRM_WINDOW_MS);
    assert.deepEqual(changes, [true, false]);
    assert.equal(step.press(), false);
  });
});
