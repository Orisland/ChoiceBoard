/**
 * 「重新回答」按钮：第一下换成红框的「确认清空」，在 CONFIRM_WINDOW_MS 内再点一下才算确认，过了时间就变回原样。
 * 只管按钮自己的样子，等确认的计时交给 confirm-step；清空作答由调用方做。
 */
import { createConfirmStep } from "./confirm-step.js";
import { button } from "./dom.js";
import { t } from "./i18n/index.js";

export type RestartButton = {
  readonly element: HTMLButtonElement;
  /** 点了一下。正在等确认时返回 true，表示该清空了；否则换成「确认清空」等第二下，返回 false。 */
  press(): boolean;
  /** 不再等确认，变回「重新回答」。 */
  reset(): void;
};

export function renderRestartButton(): RestartButton {
  const label = t().restart.label;
  const confirmClear = t().answer.confirmClear;
  const element = button("ghost restart", label, "restart");
  element.title = t().restart.title;
  const confirm = createConfirmStep((armed) => {
    element.textContent = armed ? confirmClear : label;
    element.classList.toggle("is-confirming", armed);
  });
  return { element, press: confirm.press, reset: confirm.reset };
}
