/**
 * 「重新回答」按钮：第一下换成红框的「确认清空」，在 CONFIRM_WINDOW_MS 内再点一下才算确认，过了时间就变回原样。
 * 只管按钮自己的样子，等确认的计时交给 confirm-step；清空作答由调用方做。
 */
import { LABELS } from "../src/labels.js";
import { createConfirmStep } from "./confirm-step.js";
import { button } from "./dom.js";

const LABEL = "重新回答";

export type RestartButton = {
  readonly element: HTMLButtonElement;
  /** 点了一下。正在等确认时返回 true，表示该清空了；否则换成「确认清空」等第二下，返回 false。 */
  press(): boolean;
  /** 不再等确认，变回「重新回答」。 */
  reset(): void;
};

export function renderRestartButton(): RestartButton {
  const element = button("ghost restart", LABEL, "restart");
  element.title = "清空这块选择板的全部作答，回到第一题";
  const confirm = createConfirmStep((armed) => {
    element.textContent = armed ? LABELS.confirmClear : LABEL;
    element.classList.toggle("is-confirming", armed);
  });
  return { element, press: confirm.press, reset: confirm.reset };
}
