/**
 * 跳转箭头：向下箭头带着「当前这题后面还有几题」，点了跳到下一题；top 箭头回到页面最顶上、第一题。
 * 摆在哪由样式表决定：窄的时候横排在底部按钮栏右端（右置模式下也在最右端），右侧空白放得下时竖排浮在那里。只管滚动和焦点，不改作答。
 */
import { button, el } from "./dom.js";
import { t } from "./i18n/index.js";
import { revealCard, revealTop } from "./navigation.js";

/**
 * 卡片顶边到了可视区顶部往下这么多以内，就算读到了这题。
 * 跳到某题时它的顶边停在 scroll-margin-top（12px）处，这条线得在那下面，跳过去才算读到。
 */
export const READING_LINE = 96;

/** 滚动位置可能带小数（例如缩放后），离顶部或底部只差这么一点也算到了。 */
const EDGE_SLACK = 2;

/** 页面的滚动情况：scrollTop 是已经滚过的高度，viewportHeight 是可视区高度，scrollHeight 是整页高度。 */
export type PageMetrics = { scrollTop: number; viewportHeight: number; scrollHeight: number };

/** 两个箭头显示什么：after 是当前这题后面还有几题，awayFromTop 是已经离开页面顶部。 */
export type JumpState = { after: number; awayFromTop: boolean };

/**
 * 当前这题的下标：顶边已经过了阅读线的最后一张卡片；一张都没过时算第一题。
 * tops 是各卡片顶边到可视区顶部的距离，按页面顺序。
 */
export function currentIndex(tops: readonly number[], line: number = READING_LINE): number {
  let current = 0;
  tops.forEach((top, index) => {
    if (top <= line) current = index;
  });
  return current;
}

/** 两个箭头的状态。页面滚到底时后面算 0 题：剩下的题都已露出来，再往下也滚不动。 */
export function jumpState(tops: readonly number[], page: PageMetrics): JumpState {
  const atBottom = page.scrollTop + page.viewportHeight >= page.scrollHeight - EDGE_SLACK;
  const after = tops.length === 0 || atBottom ? 0 : tops.length - 1 - currentIndex(tops);
  return { after, awayFromTop: page.scrollTop > EDGE_SLACK };
}

function cardTops(cards: readonly HTMLElement[]): number[] {
  return cards.map((card) => card.getBoundingClientRect().top);
}

/** 选择板只滚自己的页面，读的是这一页根元素的滚动情况。 */
function readPage(): PageMetrics {
  const root = document.documentElement;
  return { scrollTop: root.scrollTop, viewportHeight: root.clientHeight, scrollHeight: root.scrollHeight };
}

/** 页面滚动、改变大小或内容变高变矮时，每帧最多调用一次 update。 */
function followLayout(update: () => void): void {
  let pending = false;
  const schedule = (): void => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      update();
    });
  };
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  if (typeof ResizeObserver === "function") new ResizeObserver(schedule).observe(document.body);
}

function renderTopButton(): HTMLButtonElement {
  const top = button("jump-button jump-top", "↑", "jump-top");
  const label = t().jump.topLabel;
  top.title = label;
  top.setAttribute("aria-label", label);
  return top;
}

function renderNextButton(): { next: HTMLButtonElement; count: HTMLElement } {
  const next = button("jump-button jump-next", "", "jump-next");
  const count = el("span", "jump-count");
  next.append(el("span", "jump-arrow", "↓"), count);
  return { next, count };
}

export type JumpNav = {
  readonly element: HTMLElement;
  /** 按当前滚动位置重画两个箭头。之后滚动、改变大小或内容变高变矮时会自己重画，挂上页面后先调一次。 */
  update(): void;
};

/** 跳转箭头。cards 是题目卡片，按页面顺序；onTop 在点 top 箭头回到顶部时调用。 */
export function mountJumpNav(cards: readonly HTMLElement[], onTop: () => void): JumpNav {
  const top = renderTopButton();
  const { next, count } = renderNextButton();
  const element = el("nav", "jump-nav");
  element.setAttribute("aria-label", t().jump.navAria);
  element.append(top, next);

  function update(): void {
    const { after, awayFromTop } = jumpState(cardTops(cards), readPage());
    top.hidden = !awayFromTop;
    next.hidden = after === 0;
    // 两个都不显示时整排藏起来，免得空着的一排在按钮栏里多占一道间距。
    element.hidden = top.hidden && next.hidden;
    count.textContent = String(after);
    const label = t().jump.next(after);
    next.title = label;
    next.setAttribute("aria-label", label);
  }

  top.addEventListener("click", () => {
    revealTop(cards[0]);
    onTop();
  });
  next.addEventListener("click", () => {
    const target = cards[currentIndex(cardTops(cards)) + 1];
    if (target) void revealCard(target);
  });
  followLayout(update);
  return { element, update };
}
