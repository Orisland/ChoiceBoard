/**
 * 底部按钮栏上方那行提示。
 * 有的提示跟着一件事出现，那件事一过就过时了，例如缺项提示在作答一变时就不对了。
 * 这类提示带上 topic，由 dismiss 按 topic 清掉；别的提示不受影响。
 */
import { el } from "./dom.js";

export type StatusTone = "idle" | "ok" | "warn";

/** 提示跟着的那件事：gap 是指出缺项，confirm 是「!」在等第二下。 */
export type StatusTopic = "gap" | "defer-rest";

export type StatusLine = {
  readonly element: HTMLElement;
  /** 换上一句提示。topic 是它跟着的那件事，平常的提示不带。 */
  show(message: string, tone: StatusTone, topic?: StatusTopic): void;
  /** 眼下这句跟着 topic 时清掉，别的提示不动。 */
  dismiss(topic: StatusTopic): void;
};

export function createStatusLine(): StatusLine {
  const element = el("p", "status");
  element.dataset.role = "status";
  element.setAttribute("aria-live", "polite");
  let current: StatusTopic | null = null;

  function show(message: string, tone: StatusTone, topic?: StatusTopic): void {
    element.textContent = message;
    element.dataset.tone = tone;
    current = topic ?? null;
  }

  show("", "idle");
  return {
    element,
    show,
    dismiss(topic) {
      if (current === topic) show("", "idle");
    },
  };
}
