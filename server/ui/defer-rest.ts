/**
 * 「!」：读到某题发现整体方向偏了时点它，这题后面的题都改成「这题先不定」，打回重新调整；这题本身不动。
 * 后面有题已经答过时先要确认：第一下「!」换成红框的「确认清空」，底部写明哪几题的作答会被清掉，
 * CONFIRM_WINDOW_MS 内再点一下才全部清空并改成先不定。后面都没答过、或只点着先不定时，点一下就改。
 * 改完焦点留在点「!」的那题，数字键接着作用在它上面。同一时间只有一个「!」在等确认。
 */
import { answerHasContent, isBareDeferred } from "../src/reply.js";
import { deferCard, readAnswer, setDeferRestArmed } from "./card.js";
import { CONFIRM_WINDOW_MS, createConfirmStep } from "./confirm-step.js";
import { t } from "./i18n/index.js";
import type { StatusLine } from "./status-line.js";

/** 点一下「!」的结果：armed 是开始等第二下，作答没动；deferred 是后面的题已经改成先不定；none 是这题后面没有题。 */
export type DeferRestOutcome = "armed" | "deferred" | "none";

export type DeferRest = {
  /** 点了 card 右上角的「!」。 */
  press(card: HTMLElement): DeferRestOutcome;
  /** 不再等确认：「!」变回感叹号，底部的确认说明一并收起。没在等时什么也不做。 */
  reset(): void;
};

/** 列表里 item 后面的全部项，按原来的先后。item 不在列表里时为空。 */
function itemsAfter<T>(items: readonly T[], item: T): T[] {
  const index = items.indexOf(item);
  return index < 0 ? [] : items.slice(index + 1);
}

/** 改成先不定会丢掉作答的题：动过这题，而且不只是点着先不定。 */
function losesAnswer(card: HTMLElement): boolean {
  const answer = readAnswer(card);
  return answerHasContent(answer) && !isBareDeferred(answer);
}

/** 题号用顿号连起来，例如「Q3、Q4」。 */
function idList(cards: readonly HTMLElement[]): string {
  return cards.map((card) => card.dataset.questionId ?? "").join("、");
}

/** cards 是全部题目卡片，按页面顺序；status 是底部那行提示。 */
export function createDeferRest(cards: readonly HTMLElement[], status: StatusLine): DeferRest {
  /** 正在等第二下的那题。 */
  let armedCard: HTMLElement | null = null;
  const confirm = createConfirmStep((armed) => {
    if (armedCard) setDeferRestArmed(armedCard, armed);
    if (armed) return;
    armedCard = null;
    status.dismiss("defer-rest");
  });

  /** 开始等第二下：这题的「!」换成「确认清空」，底部写明哪几题的作答会被清掉。 */
  function arm(card: HTMLElement, rest: readonly HTMLElement[], losing: readonly HTMLElement[]): DeferRestOutcome {
    // confirm 开始等时会调 onChange，onChange 靠 armedCard 找到要换成「确认清空」的「!」，所以先记下这题。
    armedCard = card;
    confirm.press();
    const seconds = CONFIRM_WINDOW_MS / 1_000;
    const m = t();
    status.show(m.deferRest.armStatus(idList(losing), seconds, m.answer.confirmClear, idList(rest)), "warn", "defer-rest");
    return "armed";
  }

  /** 把后面的题清空后改成先不定，焦点留在这题，底部写明改了哪几题。 */
  function apply(card: HTMLElement, rest: readonly HTMLElement[]): DeferRestOutcome {
    rest.forEach((node) => deferCard(node));
    card.focus({ preventScroll: true });
    const m = t();
    status.show(m.deferRest.appliedStatus(idList(rest), card.dataset.questionId ?? m.deferRest.thisQuestion), "idle");
    return "deferred";
  }

  return {
    press(card) {
      const confirmed = armedCard === card;
      confirm.reset();
      const rest = itemsAfter(cards, card);
      if (confirmed) return apply(card, rest);
      if (rest.length === 0) return "none";
      const losing = rest.filter(losesAnswer);
      return losing.length > 0 ? arm(card, rest, losing) : apply(card, rest);
    },
    reset: () => confirm.reset(),
  };
}
