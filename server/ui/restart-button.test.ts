import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { CONFIRM_WINDOW_MS } from "./confirm-step.js";
import { setLanguage } from "./i18n/index.js";
import { renderRestartButton } from "./restart-button.js";

before(() => {
  GlobalRegistrator.register();
});

beforeEach(() => {
  setLanguage("zh-CN");
});

after(async () => {
  await GlobalRegistrator.unregister();
});

describe("重新回答按钮", () => {
  it("第一下换成红框的「确认清空」，第二下才算确认，确认后变回原样", () => {
    const restart = renderRestartButton();
    assert.equal(restart.element.textContent, "重新回答");
    assert.equal(restart.element.dataset.role, "restart");

    assert.equal(restart.press(), false);
    assert.equal(restart.element.textContent, "确认清空");
    assert.equal(restart.element.classList.contains("is-confirming"), true);

    assert.equal(restart.press(), true);
    assert.equal(restart.element.textContent, "重新回答");
    assert.equal(restart.element.classList.contains("is-confirming"), false);
  });

  it("等确认的时间过了就变回原样，之后又要点两下", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const restart = renderRestartButton();
    restart.press();
    t.mock.timers.tick(CONFIRM_WINDOW_MS - 1);
    assert.equal(restart.element.textContent, "确认清空");
    t.mock.timers.tick(1);
    assert.equal(restart.element.textContent, "重新回答");
    assert.equal(restart.element.classList.contains("is-confirming"), false);
    assert.equal(restart.press(), false);
  });

  it("reset 立刻收起确认，原来的计时也作废", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const restart = renderRestartButton();
    restart.press();
    t.mock.timers.tick(CONFIRM_WINDOW_MS - 1_000);
    restart.reset();
    assert.equal(restart.element.textContent, "重新回答");

    assert.equal(restart.press(), false);
    t.mock.timers.tick(1_500);
    assert.equal(restart.element.textContent, "确认清空");
    assert.equal(restart.press(), true);
  });
});
