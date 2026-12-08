/**
 * 底部按钮栏上方那行提示。
 * 有的提示跟着一件事出现，那件事一过就过时了，例如缺项提示在作答一变时就不对了。
 * 这类提示带上 topic，由 dismiss 按 topic 清掉；别的提示不受影响。
 */
import { el } from "./dom.js";

export type StatusTone = "idle" | "ok" | "warn";

/** 提示跟着的那件事：gap 是指出缺项，confirm 是「!」在等第二下。 */
export type StatusTopic = "gap" | "defer-rest";

/** 眼下这行提示的内容，换语言整块重画时取下、再填回新界面。 */
export type StatusState = {
  message: string;
  tone: StatusTone;
  topic: StatusTopic | null;
};

export type StatusLine = {
  readonly element: HTMLElement;
  /** 换上一句提示。topic 是它跟着的那件事，平常的提示不带。 */
  show(message: string, tone: StatusTone, topic?: StatusTopic): void;
  /** 眼下这句跟着 topic 时清掉，别的提示不动。 */
  dismiss(topic: StatusTopic): void;
  /** 取下眼下这行提示，供重画后用 show 填回。 */
  read(): StatusState;
};

export function createStatusLine(): StatusLine {
  const element = el("p", "status");
  element.dataset.role = "status";
  element.setAttribute("aria-live", "polite");
  let state: StatusState = { message: "", tone: "idle", topic: null };

  function show(message: string, tone: StatusTone, topic?: StatusTopic): void {
    state = { message, tone, topic: topic ?? null };
    element.textContent = message;
    element.dataset.tone = tone;
  }

  show("", "idle");
  return {
    element,
    show,
    dismiss(topic) {
      if (state.topic === topic) show("", "idle");
    },
    read: () => state,
  };
}
