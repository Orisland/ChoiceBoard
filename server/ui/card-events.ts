/**
 * 卡片里的点击和按键：采用建议、点标记、换答法、点标签、点方案，以及数字键选方案。
 * 只改这一张卡片的作答，交出这次带来了什么变化。点开要写字的文本框时，这里把焦点移进去，必要时滚到露出来；
 * 进度、选好后滚到下一题和提示由调用方按变化去做。
 */
import { isAnswerFlag, isAnswerMode } from "../src/reply.js";
import { adoptCard, chooseMode, flagField, modeField, toggleFlag, toggleOption, toggleTag } from "./card.js";
import { focusInBoard } from "./navigation.js";

/** 卡片里一次点击带来的变化：pick 是点了方案或采用了建议，edit 是点了标记、换了答法或点了标签。 */
export type CardChange = "none" | "edit" | "pick";

/** 点标记：点上时把焦点移到它的文本框。 */
function clickFlag(card: HTMLElement, toggle: HTMLElement): CardChange {
  const flag = toggle.dataset.flag;
  if (!isAnswerFlag(flag)) return "none";
  if (toggleFlag(card, flag)) {
    const field = flagField(card, flag);
    if (field) focusInBoard(field);
  }
  return "edit";
}

/** 换答法：换到要写字的答法时把焦点移到它的文本框。 */
function clickMode(card: HTMLElement, toggle: HTMLElement): CardChange {
  const mode = toggle.dataset.mode;
  if (!isAnswerMode(mode)) return "none";
  const field = modeField(card, chooseMode(card, mode));
  if (field) focusInBoard(field);
  return "edit";
}

/** 卡片里的点击：采用建议、点标记、换答法、点标签、点方案。 */
export function handleCardClick(card: HTMLElement, target: Element): CardChange {
  if (target.closest("[data-role='adopt']")) return adoptCard(card) ? "pick" : "none";
  const flag = target.closest<HTMLElement>("[data-role='flag']");
  if (flag) return clickFlag(card, flag);
  const mode = target.closest<HTMLElement>("[data-role='mode']");
  if (mode) return clickMode(card, mode);
  const tag = target.closest<HTMLElement>("[data-role='tag']");
  if (tag) {
    toggleTag(tag);
    return "edit";
  }
  const option = target.closest<HTMLButtonElement>("[data-option-id]");
  if (!option?.dataset.optionId || option.disabled) return "none";
  toggleOption(card, option.dataset.optionId);
  return "pick";
}

/** 数字键 1 到 6 选当前卡片的对应方案。返回选的方案和它所在的卡片，没处理这次按键时返回 null。 */
export function handleNumberKey(event: KeyboardEvent): { card: HTMLElement; option: HTMLButtonElement } | null {
  if (event.metaKey || event.ctrlKey || event.altKey || !/^[1-6]$/.test(event.key)) return null;
  const target = event.target;
  if (!(target instanceof Element) || target instanceof HTMLTextAreaElement) return null;
  const card = target.closest<HTMLElement>(".card");
  if (!card) return null;
  const option = [...card.querySelectorAll<HTMLButtonElement>("[data-option-id]")][Number(event.key) - 1];
  if (!option?.dataset.optionId || option.disabled) return null;
  event.preventDefault();
  toggleOption(card, option.dataset.optionId);
  return { card, option };
}
