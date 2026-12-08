/**
 * 整块选择板界面测试共用的东西：装上 DOM、挂载选择板、找元素、点按钮、打字和按键。
 * happy-dom 不排版，滚动相关的测试用 stubLayout、stubPage 摆出元素位置并接住滚动。
 */
import assert from "node:assert/strict";
import { after, before, beforeEach, type TestContext } from "node:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import type { Board } from "../src/board.js";
import { weightRound } from "../src/example-board.js";
import type { SettingsPatch } from "../src/settings.js";
import { setLanguage } from "./i18n/index.js";
import { mountBoard, type BoardActions, type BoardOptions, type BoardView } from "./view.js";

/** 在这个测试文件里装上 happy-dom 的全局 DOM，跑完再卸掉。每个界面测试文件开头调用一次。 */
export function useDom(): void {
  before(() => {
    GlobalRegistrator.register();
  });
  beforeEach(() => {
    // 界面默认语言是回退语言（English）。测试文案是中文，所以每个用例前都设回简体中文。
    setLanguage("zh-CN");
  });
  after(async () => {
    await GlobalRegistrator.unregister();
  });
}

export type Calls = Record<Exclude<keyof BoardActions, "onSettingsChange">, number>;

export type Mounted = {
  view: BoardView;
  root: HTMLElement;
  calls: Calls;
  /** 每次 onSettingsChange 交出来的改动，按先后排。 */
  settingsChanges: SettingsPatch[];
};

export function mount(board: Board = weightRound, options: BoardOptions = {}): Mounted {
  const root = document.createElement("div");
  document.body.replaceChildren(root);
  const calls: Calls = { onSubmit: 0, onSkip: 0, onCopy: 0, onRevise: 0 };
  const settingsChanges: SettingsPatch[] = [];
  const actions: BoardActions = {
    onSubmit: () => void (calls.onSubmit += 1),
    onSkip: () => void (calls.onSkip += 1),
    onCopy: () => void (calls.onCopy += 1),
    onRevise: () => void (calls.onRevise += 1),
    onSettingsChange: (next) => void settingsChanges.push(next),
  };
  return { view: mountBoard(root, board, actions, options), root, calls, settingsChanges };
}

export function find<T extends Element = HTMLElement>(root: ParentNode, selector: string): T {
  const node = root.querySelector<T>(selector);
  assert.ok(node, `找不到 ${selector}`);
  return node;
}

export function card(root: HTMLElement, questionId: string): HTMLElement {
  return find(root, `.card[data-question-id='${questionId}']`);
}

export function clickOption(root: HTMLElement, questionId: string, optionId: string): void {
  find(card(root, questionId), `[data-option-id='${optionId}']`).click();
}

export function clickMode(root: HTMLElement, questionId: string, mode: string): void {
  find(card(root, questionId), `[data-role='mode'][data-mode='${mode}']`).click();
}

export function clickFlag(root: HTMLElement, questionId: string, flag: string): void {
  find(card(root, questionId), `[data-role='flag'][data-flag='${flag}']`).click();
}

export function clickTag(root: HTMLElement, questionId: string, tag: string): void {
  find(card(root, questionId), `[data-role='tag'][data-tag='${tag}']`).click();
}

/** 这题标签行里的标签，按显示的先后。 */
export function cardTags(root: HTMLElement, questionId: string): string[] {
  return [...card(root, questionId).querySelectorAll<HTMLElement>("[data-role='tag']")].map(
    (node) => node.dataset.tag ?? "",
  );
}

/** 设置面板里列出的标签。 */
export function editorTags(root: HTMLElement): string[] {
  return [...root.querySelectorAll<HTMLElement>(".tag-list [data-role='tag-remove']")].map(
    (node) => node.dataset.tag ?? "",
  );
}

/** 在文本框里写字，像用户打字一样发出 input 事件。 */
export function typeInto(input: HTMLTextAreaElement, value: string): void {
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

export function answer(view: BoardView, questionId: string) {
  return view.collect(false).answers.find((item) => item.questionId === questionId);
}

/** 发一次按键。返回 false 表示页面接管了这次按键，浏览器不会再照常处理。 */
export function press(target: Element, key: string, init: KeyboardEventInit = {}): boolean {
  return target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }));
}

export function focused(): Element {
  const node = document.activeElement;
  assert.ok(node, "没有聚焦的元素");
  return node;
}

export function plainQuestion(id: string) {
  return {
    id,
    title: `题目 ${id}`,
    options: [
      { id: "1", text: "甲" },
      { id: "2", text: "乙" },
    ],
  };
}

/**
 * happy-dom 不排版，元素位置全是 0，算出来的滚动量也就是 0。这里把每个元素都摆在可视区顶部往下 480 处，
 * 再接住两种滚动：window.scrollBy 只滚选择板自己的页面，scrollIntoView 会连带滚动外层的 Cursor 对话。
 */
export function stubLayout(t: TestContext) {
  t.mock.method(HTMLElement.prototype, "getBoundingClientRect", () => new DOMRect(0, 480, 600, 280));
  return {
    scrollBy: t.mock.method(window, "scrollBy", () => {}),
    scrollIntoView: t.mock.method(HTMLElement.prototype, "scrollIntoView", () => {}),
  };
}

/** 各题卡片顶边到可视区顶部的距离，以及页面的滚动情况。测试里改它再发一次 scroll 事件，就像滚动了页面。 */
export type PageLayout = { tops: Record<string, number>; scrollTop: number; viewportHeight: number; scrollHeight: number };

/** happy-dom 不排版：按 layout 摆放卡片、报出页面的滚动情况，并接住 scrollBy 和 scrollTo。 */
export function stubPage(t: TestContext, layout: PageLayout) {
  t.mock.method(HTMLElement.prototype, "getBoundingClientRect", function (this: HTMLElement) {
    return new DOMRect(0, layout.tops[this.dataset.questionId ?? ""] ?? 0, 600, 280);
  });
  const page = document.documentElement;
  t.mock.getter(page, "scrollTop", () => layout.scrollTop);
  t.mock.getter(page, "clientHeight", () => layout.viewportHeight);
  t.mock.getter(page, "scrollHeight", () => layout.scrollHeight);
  return {
    scrollBy: t.mock.method(window, "scrollBy", () => {}),
    scrollTo: t.mock.method(window, "scrollTo", () => {}),
  };
}

/** 发一次滚动事件，等跳转箭头在下一帧重画完。 */
export async function scrollPage(): Promise<void> {
  window.dispatchEvent(new Event("scroll"));
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}

/** 发一次 scrollend，就像平滑滚动停下了，再等等着它的回调跑完。 */
export async function scrollStops(): Promise<void> {
  window.dispatchEvent(new Event("scrollend"));
  await new Promise((resolve) => setTimeout(resolve, 0));
}

export function jumpTop(root: HTMLElement): HTMLButtonElement {
  return find<HTMLButtonElement>(root, "[data-role='jump-top']");
}

export function jumpNext(root: HTMLElement): HTMLButtonElement {
  return find<HTMLButtonElement>(root, "[data-role='jump-next']");
}

/** 页面已经滚到底：示例三题都在可视区上方，最后一题在顶部。 */
export function scrolledToEnd(): PageLayout {
  return { tops: { Q2: -900, Q3: -400, Q4: 12 }, scrollTop: 1300, viewportHeight: 600, scrollHeight: 2400 };
}
