/**
 * 「重新回答」按钮：第一下换成红框的「确认清空」，在 CONFIRM_WINDOW_MS 内再点一下才算确认，过了时间就变回原样。
 * 只管按钮自己的样子和计时，清空作答由调用方做。
 */
import { button } from "./dom.js";

/** 等第二下的时长。 */
export const CONFIRM_WINDOW_MS = 3_000;

const LABEL = "重新回答";
const CONFIRM_LABEL = "确认清空";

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
  let timer: ReturnType<typeof setTimeout> | null = null;

  function reset(): void {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    element.textContent = LABEL;
    element.classList.remove("is-confirming");
  }

  function press(): boolean {
    if (timer !== null) {
      reset();
      return true;
    }
    element.textContent = CONFIRM_LABEL;
    element.classList.add("is-confirming");
    timer = setTimeout(reset, CONFIRM_WINDOW_MS);
    return false;
  }

  return { element, press, reset };
}
