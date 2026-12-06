import { LABELS } from "../src/labels.js";
import { ADOPT_LIMIT_RANGE } from "../src/settings.js";
import { el } from "./dom.js";

export type AdoptLimitField = {
  readonly element: HTMLElement;
  /** 换上外面读到的轮数，不触发 onChange。 */
  apply(limit: number): void;
};

const HELP =
  `到了这个轮数，下一块选择板只先选上建议、等你过目，同时关掉上面的开关，要再用得重新勾上。` +
  `没到这个轮数时，你在选择板里亲手提交一次就重新计数。可填 ${ADOPT_LIMIT_RANGE.min} 到 ${ADOPT_LIMIT_RANGE.max}。`;

/** 把框里的字读成轮数：空着或不是整数时返回 null，超出范围的拉回范围里。 */
export function readAdoptLimit(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const value = Number(trimmed);
  if (!Number.isInteger(value)) return null;
  return Math.min(ADOPT_LIMIT_RANGE.max, Math.max(ADOPT_LIMIT_RANGE.min, value));
}

function renderNumberInput(): HTMLInputElement {
  const input = el("input");
  input.type = "number";
  input.min = String(ADOPT_LIMIT_RANGE.min);
  input.max = String(ADOPT_LIMIT_RANGE.max);
  input.step = "1";
  input.inputMode = "numeric";
  input.dataset.role = "auto-adopt-limit";
  return input;
}

/**
 * 「设置」里「自动采纳建议并提交」最多连续交几轮。改完离开输入框、或点框边的上下箭头时交出；
 * 认不出的字退回原来的轮数，超出范围的拉回范围里，和原来一样时不交。
 */
export function renderAdoptLimitField(initial: number, onChange: (limit: number) => void): AdoptLimitField {
  let limit = initial;
  const input = renderNumberInput();
  input.value = String(limit);
  input.addEventListener("change", () => {
    const next = readAdoptLimit(input.value);
    input.value = String(next ?? limit);
    if (next === null || next === limit) return;
    limit = next;
    onChange(next);
  });
  const line = el("span", "setting-limit-line");
  line.append(`「${LABELS.autoAdopt}」最多连续交 `, input, " 轮，之后停下并自动关掉");
  const element = el("label", "setting-limit");
  element.append(line, el("span", "setting-help", HELP));
  return {
    element,
    apply(next) {
      limit = next;
      input.value = String(next);
    },
  };
}
