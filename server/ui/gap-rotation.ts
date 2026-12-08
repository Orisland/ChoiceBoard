/**
 * 缺项轮转：连续点「提交并继续」时，轮流指出没答完的题。
 * 从上次指出的那题后面接着找，后面没有就绕回最前面；都答完后又从最前面找。
 * 指出时把那题滚到顶部、框上红光，底部写明缺什么；作答一变，红光和这句提示一起收起。
 */
import type { Board } from "../src/board.js";
import { gapAfter, type ReplyDraft, type ReplyGap } from "../src/reply.js";
import { gapField } from "./card.js";
import { createGapHighlight } from "./gap-highlight.js";
import { t } from "./i18n/index.js";
import { focusInBoard, revealCard } from "./navigation.js";
import type { StatusLine } from "./status-line.js";

/** 缺项提示的当前语言文字。界面拦下提交时显示。 */
export function gapText(gap: ReplyGap): string {
  const m = t();
  if (gap.kind === "skip") return m.gap.skip(m.answer.supplement);
  switch (gap.missing) {
    case "custom":
      return m.gap.custom(gap.questionId, m.answer.custom);
    case "ask":
      return m.gap.ask(gap.questionId, m.answer.ask);
    case "answer":
      return m.gap.answer(gap.questionId);
  }
}

export type GapRotation = {
  /** 这次该指出的缺项。都答完时返回 null，之后再有缺项又从最前面找。 */
  next(draft: ReplyDraft): ReplyGap | null;
  /**
   * 标出缺项：题目没答完就把那张卡滚到顶部，滚到位后红光呼吸几下，再留着暗淡的红光；缺字时光标放进那个框。
   * 只发补充却没写就聚焦补充框。底部同时写明缺什么。
   */
  show(gap: ReplyGap): void;
  /** 作答有了变动：红光收起，底部那句缺项提示也清掉，别的提示不动。 */
  dismiss(): void;
  /** 下次从最前面找。「重新回答」清空后调用。 */
  reset(): void;
};

/** 指出缺项要用到的页面部分：题目卡片（按页面顺序）、整轮补充框和底部提示行。 */
export type GapParts = {
  cards: readonly HTMLElement[];
  supplement: HTMLTextAreaElement;
  status: StatusLine;
};

export function createGapRotation(board: Board, parts: GapParts): GapRotation {
  const highlight = createGapHighlight(parts.cards);
  /** 上次指出缺项的那题。 */
  let shown: string | null = null;

  return {
    next(draft) {
      const gap = gapAfter(board, draft, shown);
      if (!gap) shown = null;
      return gap;
    },
    show(gap) {
      parts.status.show(gapText(gap), "warn", "gap");
      if (gap.kind === "skip") {
        highlight.show(null);
        focusInBoard(parts.supplement, "nearest", "auto");
        return;
      }
      const card = parts.cards.find((node) => node.dataset.questionId === gap.questionId);
      if (!card) {
        highlight.show(null);
        return;
      }
      shown = gap.questionId;
      highlight.show(card, revealCard(card, gapField(card, gap.missing) ?? card));
    },
    dismiss() {
      highlight.show(null);
      parts.status.dismiss("gap");
    },
    reset() {
      shown = null;
    },
  };
}
