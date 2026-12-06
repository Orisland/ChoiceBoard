/**
 * 辅助导航：单选题选好后滚到下一题，文本框里用 Enter 往下跳，回到页面顶部。
 * 只管焦点和滚动，不改作答。
 */

/** 列表里 item 后面的那一项。item 已是最后一项或不在列表里时返回 null。 */
export function following<T>(items: readonly T[], item: T): T | null {
  const index = items.indexOf(item);
  return index < 0 ? null : (items[index + 1] ?? null);
}

/** start 把目标对齐到可视区顶部；nearest 只在目标没完整露出时才滚，滚得最少。 */
export type ScrollBlock = "start" | "nearest";

type Edges = { top: number; bottom: number };

/**
 * 让目标按 block 的方式露出来要滚多少，正数往下滚。target 是目标相对可视区的上下边，margin 是要额外留出的空白。
 * nearest 在目标比可视区还高、或在可视区上方时对齐顶部。
 */
export function scrollDelta(target: Edges, margin: Edges, viewportHeight: number, block: ScrollBlock): number {
  const top = target.top - margin.top;
  if (block === "start") return top;
  const bottom = target.bottom + margin.bottom;
  if (top < 0 || bottom - top > viewportHeight) return top;
  return bottom > viewportHeight ? bottom - viewportHeight : 0;
}

/** 留白取自样式表里的 scroll-margin，改留白只需改样式。 */
function scrollMargins(target: Element): Edges {
  const style = getComputedStyle(target);
  return { top: parseFloat(style.scrollMarginTop) || 0, bottom: parseFloat(style.scrollMarginBottom) || 0 };
}

/** 页面朝 delta 方向实际还能滚多少：滚到顶或到底就停。 */
function reachableDelta(delta: number): number {
  const page = document.documentElement;
  const bottom = Math.max(0, page.scrollHeight - page.clientHeight);
  return Math.min(bottom, Math.max(0, page.scrollTop + delta)) - page.scrollTop;
}

/**
 * 只滚选择板自己的页面。scrollIntoView 会连带滚动外层的 Cursor 对话面板，所以不用它。
 * 返回页面会不会真的动：要滚的距离被顶部或底部挡掉时不会动。
 */
function scrollWithinBoard(target: HTMLElement, block: ScrollBlock, behavior: ScrollBehavior): boolean {
  const viewportHeight = document.documentElement.clientHeight;
  const delta = scrollDelta(target.getBoundingClientRect(), scrollMargins(target), viewportHeight, block);
  const moves = Math.abs(reachableDelta(delta)) >= 1;
  if (delta !== 0) window.scrollBy({ top: delta, behavior });
  return moves;
}

/** 浏览器一直没发 scrollend（滚动被打断，或不支持这个事件）时，最多等这么久就当已经停下。 */
export const SETTLE_WAIT_MS = 1_200;

/** 等这次滚动停下：收到 scrollend 就算停下。 */
function scrollSettled(): Promise<void> {
  return new Promise((resolve) => {
    const finish = (): void => {
      clearTimeout(timer);
      window.removeEventListener("scrollend", finish);
      resolve();
    };
    const timer = setTimeout(finish, SETTLE_WAIT_MS);
    window.addEventListener("scrollend", finish);
  });
}

/** 把焦点移到 target，并只在选择板里滚到能看见它的位置。聚焦本身不许滚，免得浏览器去滚外层。 */
export function focusInBoard(target: HTMLElement, block: ScrollBlock = "nearest", behavior: ScrollBehavior = "smooth"): void {
  target.focus({ preventScroll: true });
  scrollWithinBoard(target, block, behavior);
}

/**
 * 把卡片滚到选择板顶部，焦点放到卡片里的 focusTarget 上，默认是卡片本身，让数字键接着作用在这张卡片上。
 * 返回的 Promise 在滚动停下时落定，不用滚时马上落定。
 */
export function revealCard(card: HTMLElement, focusTarget: HTMLElement = card): Promise<void> {
  focusTarget.focus({ preventScroll: true });
  return scrollWithinBoard(card, "start", "smooth") ? scrollSettled() : Promise.resolve();
}

/** 滚回页面最顶上，并把焦点放到第一题，让数字键直接作用在第一题。 */
export function revealTop(first: HTMLElement | undefined): void {
  first?.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

type FieldKeyIntent = "advance" | "newline";

/** Shift+Enter 交给浏览器照常换行；输入法组字时的 Enter 是在确认候选词，也不接管。 */
function fieldKeyIntent(event: KeyboardEvent): FieldKeyIntent | null {
  if (event.key !== "Enter" || event.isComposing || event.shiftKey || event.altKey || event.metaKey) return null;
  return event.ctrlKey ? "newline" : "advance";
}

/** 还能接着填的文本框：没被锁定，也没藏在隐藏的区域里。 */
function isFillable(input: HTMLTextAreaElement): boolean {
  return !input.disabled && input.closest("[hidden]") === null;
}

function nextField(root: ParentNode, current: HTMLTextAreaElement): HTMLTextAreaElement | null {
  const fields = [...root.querySelectorAll("textarea")].filter((input) => input === current || isFillable(input));
  return following(fields, current);
}

/** 在光标处换行。execCommand 能保住文本框自带的撤销记录；不支持它的环境改用 setRangeText。 */
function insertLineBreak(input: HTMLTextAreaElement): void {
  if (document.execCommand?.("insertText", false, "\n")) return;
  input.setRangeText("\n", input.selectionStart, input.selectionEnd, "end");
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

/**
 * 文本框里的 Enter 跳到页面顺序里下一个还能填的框，已是最后一个就调用 onLast；Ctrl+Enter 换行。
 * 返回是否接管了这次按键。
 */
export function handleFieldKey(event: KeyboardEvent, root: ParentNode, onLast: () => void): boolean {
  const input = event.target;
  if (!(input instanceof HTMLTextAreaElement)) return false;
  const intent = fieldKeyIntent(event);
  if (!intent) return false;
  event.preventDefault();
  if (intent === "newline") {
    insertLineBreak(input);
    return true;
  }
  const next = nextField(root, input);
  if (next) focusInBoard(next);
  else onLast();
  return true;
}
