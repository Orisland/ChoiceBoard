import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it, type TestContext } from "node:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { parseBoard, type Board } from "../src/board.js";
import { weightRound } from "../src/example-board.js";
import { emptyAnswer, emptyReply, gapMessage, type ReplyDraft, type ReplyGap } from "../src/reply.js";
import { DEFAULT_SETTINGS, type SettingsPatch } from "../src/settings.js";
import { CONFIRM_WINDOW_MS } from "./restart-button.js";
import { mountBoard, type BoardActions, type BoardOptions, type BoardView } from "./view.js";

type Calls = Record<Exclude<keyof BoardActions, "onSettingsChange">, number>;

type Mounted = {
  view: BoardView;
  root: HTMLElement;
  calls: Calls;
  /** 每次 onSettingsChange 交出来的改动，按先后排。 */
  settingsChanges: SettingsPatch[];
};

function mount(board: Board = weightRound, options: BoardOptions = {}): Mounted {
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

function find<T extends Element = HTMLElement>(root: ParentNode, selector: string): T {
  const node = root.querySelector<T>(selector);
  assert.ok(node, `找不到 ${selector}`);
  return node;
}

function card(root: HTMLElement, questionId: string): HTMLElement {
  return find(root, `.card[data-question-id='${questionId}']`);
}

function clickOption(root: HTMLElement, questionId: string, optionId: string): void {
  find(card(root, questionId), `[data-option-id='${optionId}']`).click();
}

function clickMode(root: HTMLElement, questionId: string, mode: string): void {
  find(card(root, questionId), `[data-role='mode'][data-mode='${mode}']`).click();
}

function clickFlag(root: HTMLElement, questionId: string, flag: string): void {
  find(card(root, questionId), `[data-role='flag'][data-flag='${flag}']`).click();
}

function clickTag(root: HTMLElement, questionId: string, tag: string): void {
  find(card(root, questionId), `[data-role='tag'][data-tag='${tag}']`).click();
}

/** 这题标签行里的标签，按显示的先后。 */
function cardTags(root: HTMLElement, questionId: string): string[] {
  return [...card(root, questionId).querySelectorAll<HTMLElement>("[data-role='tag']")].map(
    (node) => node.dataset.tag ?? "",
  );
}

/** 设置面板里列出的标签。 */
function editorTags(root: HTMLElement): string[] {
  return [...root.querySelectorAll<HTMLElement>(".tag-list [data-role='tag-remove']")].map(
    (node) => node.dataset.tag ?? "",
  );
}

function type(input: HTMLTextAreaElement, value: string): void {
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function answer(view: BoardView, questionId: string) {
  return view.collect(false).answers.find((item) => item.questionId === questionId);
}

/** 发一次按键。返回 false 表示页面接管了这次按键，浏览器不会再照常处理。 */
function press(target: Element, key: string, init: KeyboardEventInit = {}): boolean {
  return target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }));
}

function focused(): Element {
  const node = document.activeElement;
  assert.ok(node, "没有聚焦的元素");
  return node;
}

function plainQuestion(id: string) {
  return {
    id,
    title: `题目 ${id}`,
    options: [
      { id: "1", text: "甲" },
      { id: "2", text: "乙" },
    ],
  };
}

before(() => {
  GlobalRegistrator.register();
});

after(async () => {
  await GlobalRegistrator.unregister();
});

describe("选方案", () => {
  let mounted: ReturnType<typeof mount>;
  beforeEach(() => {
    mounted = mount();
  });

  it("单选再点一次取消，多选按页面顺序并列", () => {
    const { view, root } = mounted;
    clickOption(root, "Q2", "1");
    assert.deepEqual(answer(view, "Q2")?.optionIds, ["1"]);
    clickOption(root, "Q2", "1");
    assert.deepEqual(answer(view, "Q2")?.optionIds, []);
    clickOption(root, "Q4", "3");
    clickOption(root, "Q4", "1");
    assert.deepEqual(answer(view, "Q4")?.optionIds, ["1", "3"]);
  });

  it("数字键选当前卡片的方案", () => {
    const { view, root } = mounted;
    card(root, "Q2").dispatchEvent(new KeyboardEvent("keydown", { key: "2", bubbles: true }));
    assert.deepEqual(answer(view, "Q2")?.optionIds, ["2"]);
  });

  it("进度随作答更新", () => {
    const { root } = mounted;
    const progress = find(root, ".progress");
    assert.equal(progress.textContent, "共 3 题 · 已答 0");
    clickOption(root, "Q2", "1");
    clickFlag(root, "Q3", "verify");
    assert.equal(progress.textContent, "共 3 题 · 已答 2");
  });
});

describe("答法", () => {
  it("方案下面依次是有疑问、需要实测、这题先不定、都不合适，自己写", () => {
    const { root } = mount();
    const labels = [...card(root, "Q2").querySelectorAll(".mode-row button")].map((node) => node.textContent);
    assert.deepEqual(labels, ["有疑问", "需要实测", "这题先不定", "都不合适，自己写"]);
  });

  it("「，自己写」单独一段，右置模式下样式表把它藏起来，按钮只写都不合适", () => {
    const { root } = mount();
    const custom = find(card(root, "Q2"), "[data-role='mode'][data-mode='custom']");
    assert.equal(custom.firstChild?.textContent, "都不合适");
    assert.equal(find(custom, ".mode-tail").textContent, "，自己写");
  });

  it("有疑问和需要实测叠加在已选的方案上，可以同时点、各自展开文本框，再点一次收起", () => {
    const { view, root } = mount();
    const q2 = card(root, "Q2");
    clickOption(root, "Q2", "1");
    clickFlag(root, "Q2", "ask");
    const askField = find<HTMLTextAreaElement>(q2, "[data-role='flag-text'][data-flag='ask']");
    assert.equal(find(q2, "[data-flag-field='ask']").hidden, false);
    assert.equal(find(q2, "[data-flag-field='verify']").hidden, true);
    assert.equal(document.activeElement, askField);
    type(askField, "最小整数是多少？");
    clickFlag(root, "Q2", "verify");
    assert.equal(find(q2, "[data-flag-field='verify']").hidden, false);
    assert.deepEqual(answer(view, "Q2"), {
      questionId: "Q2",
      mode: "options",
      optionIds: ["1"],
      text: "",
      ask: "最小整数是多少？",
      verify: "",
      tags: [],
      note: "",
    });
    assert.equal(q2.classList.contains("is-alt"), false);
    clickFlag(root, "Q2", "ask");
    assert.equal(answer(view, "Q2")?.ask, null);
    assert.deepEqual(answer(view, "Q2")?.optionIds, ["1"]);
    assert.equal(find(q2, "[data-flag-field='ask']").hidden, true);
  });

  it("先不定和自己写互斥：换过去清掉已点的方案，点方案又换回来；标记一直留着", () => {
    const { view, root } = mount();
    const q3 = card(root, "Q3");
    clickOption(root, "Q3", "1");
    clickFlag(root, "Q3", "verify");
    clickMode(root, "Q3", "deferred");
    assert.equal(q3.classList.contains("is-alt"), true);
    assert.equal(answer(view, "Q3")?.mode, "deferred");
    assert.deepEqual(answer(view, "Q3")?.optionIds, []);
    clickMode(root, "Q3", "custom");
    assert.equal(answer(view, "Q3")?.mode, "custom");
    assert.equal(find(q3, "[data-role='mode'][data-mode='deferred']").getAttribute("aria-pressed"), "false");
    assert.equal(document.activeElement, find(q3, "[data-role='mode-text'][data-mode='custom']"));
    clickOption(root, "Q3", "2");
    assert.equal(answer(view, "Q3")?.mode, "options");
    assert.deepEqual(answer(view, "Q3")?.optionIds, ["2"]);
    assert.equal(q3.classList.contains("is-alt"), false);
    assert.equal(answer(view, "Q3")?.verify, "");
  });
});

describe("采用建议", () => {
  it("点建议栏的序号圆圈采用本题建议，多选全部点上", () => {
    const { view, root } = mount();
    find(card(root, "Q4"), "[data-role='adopt']").click();
    assert.deepEqual(answer(view, "Q4")?.optionIds, ["1", "2"]);
  });

  it("序号圆圈写的是建议方案在页面上的序号，多个时按页面顺序排", () => {
    const options = [
      { id: "a", text: "甲" },
      { id: "b", text: "乙" },
      { id: "c", text: "丙" },
    ];
    const { view, root } = mount(
      parseBoard({
        questions: [
          { id: "Q1", title: "单选", options, recommendation: { optionIds: ["b"], note: "用乙。" } },
          {
            id: "Q2",
            title: "多选",
            selection: "multiple",
            options,
            recommendation: { optionIds: ["c", "a"], note: "用丙和甲。" },
          },
        ],
      }),
    );
    const numbers = (questionId: string) =>
      [...card(root, questionId).querySelectorAll("[data-role='adopt'] .index")].map((node) => node.textContent);
    assert.deepEqual(numbers("Q1"), ["2"]);
    assert.deepEqual(numbers("Q2"), ["1", "3"]);
    const adopt = find(card(root, "Q2"), "[data-role='adopt']");
    assert.equal(adopt.getAttribute("aria-label"), "采用建议：第 1 种、第 3 种");
    adopt.click();
    assert.deepEqual(answer(view, "Q2")?.optionIds, ["a", "c"]);
  });

  it("「剩余全部采纳」只填还没答的题", () => {
    const { view, root } = mount();
    clickOption(root, "Q2", "2");
    clickFlag(root, "Q3", "ask");
    find(root, "[data-role='adopt-rest']").click();
    assert.deepEqual(answer(view, "Q2")?.optionIds, ["2"]);
    assert.deepEqual(answer(view, "Q3")?.optionIds, []);
    assert.equal(answer(view, "Q3")?.ask, "");
    assert.deepEqual(answer(view, "Q4")?.optionIds, ["1", "2"]);
  });

  it("整轮都没有建议时不显示「剩余全部采纳」", () => {
    const bare = parseBoard({
      questions: [
        {
          id: "Q1",
          title: "没有建议",
          options: [
            { id: "1", text: "甲" },
            { id: "2", text: "乙" },
          ],
        },
      ],
    });
    const { root } = mount(bare);
    assert.equal(find(root, "[data-role='adopt-rest']").hidden, true);
  });
});

describe("整轮附言与提交", () => {
  it("只发补充时带上补充", () => {
    const { view, root, calls } = mount();
    type(find<HTMLTextAreaElement>(root, "[data-role='supplement']"), "先补之前的调查。");
    find(root, "[data-role='skip']").click();
    assert.equal(calls.onSkip, 1);
    assert.equal(calls.onSubmit, 0);
    const draft = view.collect(true);
    assert.equal(draft.skipped, true);
    assert.equal(draft.supplement, "先补之前的调查。");
  });

  it("标出缺项：缺答的卡片变红，聚焦缺的那个文本框；只发补充没写时聚焦补充框", () => {
    const { view, root } = mount();
    clickFlag(root, "Q3", "ask");
    view.showGap({ kind: "question", questionId: "Q3", missing: "ask" });
    assert.equal(card(root, "Q3").classList.contains("is-invalid"), true);
    assert.equal(document.activeElement, find(card(root, "Q3"), "[data-role='flag-text'][data-flag='ask']"));
    clickMode(root, "Q2", "custom");
    view.showGap({ kind: "question", questionId: "Q2", missing: "custom" });
    assert.equal(document.activeElement, find(card(root, "Q2"), "[data-role='mode-text'][data-mode='custom']"));
    view.showGap({ kind: "question", questionId: "Q4", missing: "answer" });
    assert.equal(document.activeElement, card(root, "Q4"));
    view.showGap({ kind: "skip" });
    assert.equal(card(root, "Q4").classList.contains("is-invalid"), false);
    assert.equal(document.activeElement, find(root, "[data-role='supplement']"));
  });

  it("底部按钮依次是提交并继续、重新回答、复制回答；再改一次排在提交并继续后面，平时藏着", () => {
    const { root } = mount();
    const buttons = [...find(root, "footer.footer").children].filter(
      (node): node is HTMLButtonElement => node instanceof HTMLButtonElement,
    );
    assert.deepEqual(
      buttons.map((node) => node.dataset.role),
      ["submit", "revise", "restart", "copy"],
    );
    assert.deepEqual(
      buttons.filter((node) => !node.hidden).map((node) => node.textContent),
      ["提交并继续", "重新回答", "复制回答"],
    );
  });

  it("锁定后「提交并继续」换成「再改一次」，只留复制和只管滚动的跳转箭头能点，页脚没有铺满窗口", () => {
    const { view, root, calls } = mount();
    assert.equal(root.querySelector("[data-role='expand']"), null);
    const submit = find<HTMLButtonElement>(root, "[data-role='submit']");
    view.setLocked(true);
    assert.equal(submit.disabled, true);
    assert.equal(submit.hidden, true);
    assert.equal(find<HTMLButtonElement>(root, "[data-role='restart']").disabled, true);
    assert.equal(find<HTMLButtonElement>(card(root, "Q2"), "[data-role='mode']").disabled, true);
    assert.equal(find<HTMLButtonElement>(card(root, "Q2"), "[data-role='flag']").disabled, true);
    assert.equal(find<HTMLTextAreaElement>(root, "[data-role='supplement']").disabled, true);
    assert.equal(find<HTMLButtonElement>(root, "[data-role='copy']").disabled, false);
    assert.equal(find<HTMLButtonElement>(root, "[data-role='jump-top']").disabled, false);
    assert.equal(find<HTMLButtonElement>(root, "[data-role='jump-next']").disabled, false);
    const revise = find<HTMLButtonElement>(root, "[data-role='revise']");
    assert.equal(revise.hidden, false);
    revise.click();
    assert.equal(calls.onRevise, 1);
    view.setLocked(false);
    assert.equal(revise.hidden, true);
    assert.equal(submit.hidden, false);
  });
});

/**
 * happy-dom 不排版，元素位置全是 0，算出来的滚动量也就是 0。这里把每个元素都摆在可视区顶部往下 480 处，
 * 再接住两种滚动：window.scrollBy 只滚选择板自己的页面，scrollIntoView 会连带滚动外层的 Cursor 对话。
 */
function stubLayout(t: TestContext) {
  t.mock.method(HTMLElement.prototype, "getBoundingClientRect", () => new DOMRect(0, 480, 600, 280));
  return {
    scrollBy: t.mock.method(window, "scrollBy", () => {}),
    scrollIntoView: t.mock.method(HTMLElement.prototype, "scrollIntoView", () => {}),
  };
}

describe("选好后滚到下一题", () => {
  it("单选题选好后只在选择板里滚到下一题，数字键接着作用在下一题", (t) => {
    const scroll = stubLayout(t);
    const { view, root } = mount();
    clickOption(root, "Q2", "1");
    assert.deepEqual(scroll.scrollBy.mock.calls[0]?.arguments, [{ top: 480, behavior: "smooth" }]);
    assert.equal(document.activeElement, card(root, "Q3"));
    press(focused(), "2");
    assert.deepEqual(answer(view, "Q3")?.optionIds, ["2"]);
    assert.equal(scroll.scrollBy.mock.callCount(), 2);
    assert.equal(document.activeElement, card(root, "Q4"));
    assert.equal(scroll.scrollIntoView.mock.callCount(), 0);
  });

  it("单选题上点建议的序号圆圈也算选好", (t) => {
    const scroll = stubLayout(t);
    const { root } = mount();
    find(card(root, "Q2"), "[data-role='adopt']").click();
    assert.equal(scroll.scrollBy.mock.callCount(), 1);
    assert.equal(document.activeElement, card(root, "Q3"));
  });

  it("取消选中、多选题和最后一题都不滚", (t) => {
    const scroll = stubLayout(t);
    const { root } = mount();
    clickOption(root, "Q2", "1");
    clickOption(root, "Q2", "1");
    clickOption(root, "Q4", "1");
    assert.equal(scroll.scrollBy.mock.callCount(), 1);

    const pair = mount(parseBoard({ questions: [plainQuestion("Q1"), plainQuestion("Q2")] }));
    clickOption(pair.root, "Q2", "1");
    assert.equal(scroll.scrollBy.mock.callCount(), 1);
  });

  it("点着有疑问或需要实测时，选好方案也不滚，留在这题接着写", (t) => {
    const scroll = stubLayout(t);
    const { root } = mount();
    clickFlag(root, "Q2", "verify");
    const before = scroll.scrollBy.mock.callCount();
    clickOption(root, "Q2", "1");
    assert.equal(scroll.scrollBy.mock.callCount(), before);
    assert.notEqual(document.activeElement, card(root, "Q3"));
  });
});

/** 各题卡片顶边到可视区顶部的距离，以及页面的滚动情况。测试里改它再发一次 scroll 事件，就像滚动了页面。 */
type PageLayout = { tops: Record<string, number>; scrollTop: number; viewportHeight: number; scrollHeight: number };

/** happy-dom 不排版：按 layout 摆放卡片、报出页面的滚动情况，并接住 scrollBy 和 scrollTo。 */
function stubPage(t: TestContext, layout: PageLayout) {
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
async function scrollPage(): Promise<void> {
  window.dispatchEvent(new Event("scroll"));
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}

/** 发一次 scrollend，就像平滑滚动停下了，再等等着它的回调跑完。 */
async function scrollStops(): Promise<void> {
  window.dispatchEvent(new Event("scrollend"));
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function jumpTop(root: HTMLElement): HTMLButtonElement {
  return find<HTMLButtonElement>(root, "[data-role='jump-top']");
}

function jumpNext(root: HTMLElement): HTMLButtonElement {
  return find<HTMLButtonElement>(root, "[data-role='jump-next']");
}

describe("跳转箭头", () => {
  /** 示例三题，页面还在顶部：第一题在页头下面，可视区 600 高，整页 2400 高。 */
  function atTop(): PageLayout {
    return { tops: { Q2: 250, Q3: 800, Q4: 1300 }, scrollTop: 0, viewportHeight: 600, scrollHeight: 2400 };
  }

  it("排在底部按钮栏最后，窄的时候就落在按钮那一行的右端", () => {
    const { root } = mount();
    assert.equal(find(root, "footer.footer").lastElementChild?.classList.contains("jump-nav"), true);
  });

  it("页面顶部只显示向下箭头，数字是第一题后面还有几题", (t) => {
    stubPage(t, atTop());
    const { root } = mount();
    assert.equal(jumpTop(root).hidden, true);
    assert.equal(jumpNext(root).hidden, false);
    assert.equal(find(jumpNext(root), ".jump-count").textContent, "2");
    assert.equal(jumpNext(root).getAttribute("aria-label"), "下一题，后面还有 2 题");
  });

  it("滚动后重算：离开顶部显示 top 箭头，滚过一题少一个，滚到底藏起向下箭头", async (t) => {
    const layout = atTop();
    stubPage(t, layout);
    const { root } = mount();

    Object.assign(layout, { tops: { Q2: -300, Q3: 12, Q4: 500 }, scrollTop: 550 });
    await scrollPage();
    assert.equal(jumpTop(root).hidden, false);
    assert.equal(find(jumpNext(root), ".jump-count").textContent, "1");

    Object.assign(layout, { tops: { Q2: -900, Q3: -400, Q4: 100 }, scrollTop: 1800 });
    await scrollPage();
    assert.equal(jumpNext(root).hidden, true);
    assert.equal(jumpTop(root).hidden, false);
  });

  it("页面不用滚时两个箭头都不显示，整排也藏起来，不在按钮栏里占位；能滚了再露出来", async (t) => {
    const layout: PageLayout = { tops: { Q2: 250, Q3: 400, Q4: 550 }, scrollTop: 0, viewportHeight: 800, scrollHeight: 800 };
    stubPage(t, layout);
    const { root } = mount();
    const nav = find(root, ".jump-nav");
    assert.equal(nav.hidden, true);

    Object.assign(layout, atTop());
    await scrollPage();
    assert.equal(nav.hidden, false);
  });

  it("点向下箭头把当前这题的下一题滚到顶部，只滚选择板自己，焦点跟过去", (t) => {
    const scroll = stubPage(t, { ...atTop(), tops: { Q2: 12, Q3: 640, Q4: 1200 }, scrollTop: 300 });
    const { root } = mount();
    jumpNext(root).click();
    assert.deepEqual(scroll.scrollBy.mock.calls[0]?.arguments, [{ top: 640, behavior: "smooth" }]);
    assert.equal(document.activeElement, card(root, "Q3"));
  });

  it("点 top 箭头滚回页面最顶上，焦点放到第一题，数字键直接作用在第一题", (t) => {
    const scroll = stubPage(t, { ...atTop(), tops: { Q2: -900, Q3: -400, Q4: 12 }, scrollTop: 1300 });
    const { view, root } = mount();
    jumpTop(root).click();
    assert.deepEqual(scroll.scrollTo.mock.calls[0]?.arguments, [{ top: 0, behavior: "smooth" }]);
    assert.equal(scroll.scrollBy.mock.callCount(), 0);
    assert.equal(document.activeElement, card(root, "Q2"));
    press(focused(), "2");
    assert.deepEqual(answer(view, "Q2")?.optionIds, ["2"]);
  });

  it("回到顶部检查时，当时答过的题再改选不自动滚；当时没答的题照常滚，设置不变", (t) => {
    const scroll = stubPage(t, atTop());
    const { view, root, settingsChanges } = mount();
    clickOption(root, "Q2", "1");
    assert.equal(scroll.scrollBy.mock.callCount(), 1);

    jumpTop(root).click();
    clickOption(root, "Q2", "2");
    press(focused(), "1");
    assert.equal(scroll.scrollBy.mock.callCount(), 1);
    assert.deepEqual(answer(view, "Q2")?.optionIds, ["1"]);

    clickOption(root, "Q3", "1");
    assert.equal(scroll.scrollBy.mock.callCount(), 2);
    assert.equal(document.activeElement, card(root, "Q4"));
    assert.equal(find<HTMLInputElement>(root, "[data-role='auto-scroll']").checked, true);
    assert.deepEqual(settingsChanges, []);
  });

  it("回到顶部的暂停只在这块选择板里，换一块新的选择板照常自动滚", (t) => {
    const scroll = stubPage(t, atTop());
    const checked = mount();
    clickOption(checked.root, "Q2", "1");
    jumpTop(checked.root).click();

    const next = mount();
    clickOption(next.root, "Q2", "2");
    assert.equal(scroll.scrollBy.mock.callCount(), 2);
    assert.equal(document.activeElement, card(next.root, "Q3"));
  });
});

/** 页面已经滚到底：示例三题都在可视区上方，最后一题在顶部。 */
function scrolledToEnd(): PageLayout {
  return { tops: { Q2: -900, Q3: -400, Q4: 12 }, scrollTop: 1300, viewportHeight: 600, scrollHeight: 2400 };
}

describe("没答完时的跳转", () => {
  it("把没答完的那题滚到顶部并标红，滚法和选好后自动滚一样；缺字时光标放进那个框，滚动仍按整张卡片算", (t) => {
    const scroll = stubPage(t, { tops: { Q2: 700, Q3: 1200, Q4: 1700 }, scrollTop: 0, viewportHeight: 600, scrollHeight: 2400 });
    const { view, root } = mount();
    view.showGap({ kind: "question", questionId: "Q4", missing: "answer" });
    assert.deepEqual(scroll.scrollBy.mock.calls.at(-1)?.arguments, [{ top: 1700, behavior: "smooth" }]);
    assert.equal(document.activeElement, card(root, "Q4"));
    assert.equal(card(root, "Q4").classList.contains("is-invalid"), true);

    clickFlag(root, "Q3", "ask");
    view.showGap({ kind: "question", questionId: "Q3", missing: "ask" });
    assert.deepEqual(scroll.scrollBy.mock.calls.at(-1)?.arguments, [{ top: 1200, behavior: "smooth" }]);
    assert.equal(document.activeElement, find(card(root, "Q3"), "[data-role='flag-text'][data-flag='ask']"));
    assert.equal(card(root, "Q3").classList.contains("is-invalid"), true);
  });

  it("滚到位后那题才呼吸；还没滚到就动了作答，红光收起、也不再呼吸", async (t) => {
    stubPage(t, { tops: { Q2: 700, Q3: 1200, Q4: 1700 }, scrollTop: 0, viewportHeight: 600, scrollHeight: 2400 });
    const { view, root } = mount();
    view.showGap({ kind: "question", questionId: "Q4", missing: "answer" });
    assert.equal(card(root, "Q4").classList.contains("is-breathing"), false);
    await scrollStops();
    assert.equal(card(root, "Q4").classList.contains("is-breathing"), true);

    view.showGap({ kind: "question", questionId: "Q2", missing: "answer" });
    assert.equal(card(root, "Q4").classList.contains("is-invalid"), false);
    clickOption(root, "Q2", "1");
    await scrollStops();
    assert.equal(card(root, "Q2").classList.contains("is-invalid"), false);
    assert.equal(card(root, "Q2").classList.contains("is-breathing"), false);
  });

  it("连续指出缺项：从最前面那道起，接着上次那道往后找，到最后绕回；都答完后又从最前面找", () => {
    const { view, root } = mount();
    /** 像点了一次提交：找出这次该指出的缺项并标出来，交出题号。 */
    const submitOnce = (): string | null => {
      const gap = view.nextGap(view.collect(false));
      if (gap) view.showGap(gap);
      return gap?.kind === "question" ? gap.questionId : null;
    };
    clickOption(root, "Q3", "1");
    assert.equal(submitOnce(), "Q2");
    assert.equal(submitOnce(), "Q4");
    assert.equal(submitOnce(), "Q2");

    clickOption(root, "Q2", "1");
    clickOption(root, "Q4", "1");
    assert.equal(submitOnce(), null);

    clickOption(root, "Q2", "1");
    clickOption(root, "Q4", "1");
    assert.equal(submitOnce(), "Q2");
  });
});

describe("缺项提示", () => {
  it("指出缺项时底部写着缺什么；作答一有变动就清掉，补充框里写字也算", () => {
    const { view, root } = mount();
    const status = find(root, "[data-role='status']");
    const question: ReplyGap = { kind: "question", questionId: "Q3", missing: "answer" };
    view.showGap(question);
    assert.equal(status.textContent, gapMessage(question));
    assert.equal(status.dataset.tone, "warn");
    clickOption(root, "Q2", "1");
    assert.equal(status.textContent, "");

    view.showGap({ kind: "skip" });
    assert.equal(status.textContent, gapMessage({ kind: "skip" }));
    type(find<HTMLTextAreaElement>(root, "[data-role='supplement']"), "先补背景。");
    assert.equal(status.textContent, "");
  });

  it("别的提示不因作答变动而清掉", () => {
    const { view, root } = mount();
    const status = find(root, "[data-role='status']");
    view.setStatus("已复制。", "ok");
    clickOption(root, "Q2", "1");
    assert.equal(status.textContent, "已复制。");
  });
});

describe("重新回答", () => {
  function restartButton(root: HTMLElement): HTMLButtonElement {
    return find<HTMLButtonElement>(root, "[data-role='restart']");
  }

  it("还什么都没填时，点一下直接回到顶部，不用确认", (t) => {
    const scroll = stubPage(t, scrolledToEnd());
    const { root } = mount();
    restartButton(root).click();
    assert.deepEqual(scroll.scrollTo.mock.calls[0]?.arguments, [{ top: 0, behavior: "smooth" }]);
    assert.equal(document.activeElement, card(root, "Q2"));
    assert.equal(restartButton(root).textContent, "重新回答");
  });

  it("填过时第一下只换成「确认清空」，第二下清空整块：每题和整轮补充都清掉，回到第一题", (t) => {
    const scroll = stubPage(t, scrolledToEnd());
    const { view, root } = mount(weightRound, { settings: { ...DEFAULT_SETTINGS, tags: ["重要"] } });
    clickOption(root, "Q2", "1");
    clickFlag(root, "Q2", "ask");
    type(find<HTMLTextAreaElement>(card(root, "Q2"), "[data-role='flag-text'][data-flag='ask']"), "为什么？");
    clickTag(root, "Q2", "重要");
    type(find<HTMLTextAreaElement>(card(root, "Q2"), "[data-role='note']"), "先看数据。");
    clickMode(root, "Q3", "custom");
    const custom = find<HTMLTextAreaElement>(card(root, "Q3"), "[data-role='mode-text'][data-mode='custom']");
    type(custom, "我自己定。");
    clickOption(root, "Q3", "2");
    clickFlag(root, "Q4", "verify");
    type(find<HTMLTextAreaElement>(root, "[data-role='supplement']"), "补一句。");
    const filled = view.collect(false);

    restartButton(root).click();
    assert.equal(restartButton(root).textContent, "确认清空");
    assert.equal(restartButton(root).classList.contains("is-confirming"), true);
    assert.deepEqual(view.collect(false), filled);
    assert.equal(scroll.scrollTo.mock.callCount(), 0);

    restartButton(root).click();
    assert.deepEqual(view.collect(false), {
      answers: ["Q2", "Q3", "Q4"].map((id) => emptyAnswer(id)),
      skipped: false,
      supplement: "",
    });
    assert.equal(custom.value, "");
    assert.equal(find(card(root, "Q2"), "[data-flag-field='ask']").hidden, true);
    assert.equal(find(root, ".progress").textContent, "共 3 题 · 已答 0");
    assert.equal(find(root, "[data-role='status']").textContent, "已清空，从第一题重新答。");
    assert.equal(restartButton(root).textContent, "重新回答");
    assert.deepEqual(scroll.scrollTo.mock.calls[0]?.arguments, [{ top: 0, behavior: "smooth" }]);
    assert.equal(document.activeElement, card(root, "Q2"));
  });

  it("清空后，回到顶部检查时的暂停和缺项的轮转都从头来", (t) => {
    const scroll = stubPage(t, { tops: { Q2: 250, Q3: 800, Q4: 1300 }, scrollTop: 0, viewportHeight: 600, scrollHeight: 2400 });
    const { view, root } = mount();
    clickOption(root, "Q2", "1");
    jumpTop(root).click();
    const shown = view.nextGap(view.collect(false));
    assert.deepEqual(shown, { kind: "question", questionId: "Q3", missing: "answer" });
    assert.ok(shown);
    view.showGap(shown);
    restartButton(root).click();
    restartButton(root).click();

    const scrolled = scroll.scrollBy.mock.callCount();
    clickOption(root, "Q2", "2");
    assert.equal(scroll.scrollBy.mock.callCount(), scrolled + 1);
    assert.deepEqual(view.nextGap(view.collect(false)), { kind: "question", questionId: "Q3", missing: "answer" });
  });

  it("等确认的时间过了就变回「重新回答」，作答不动；锁定时也收起确认", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { view, root } = mount();
    clickOption(root, "Q2", "1");
    restartButton(root).click();
    t.mock.timers.tick(CONFIRM_WINDOW_MS);
    assert.equal(restartButton(root).textContent, "重新回答");
    assert.deepEqual(answer(view, "Q2")?.optionIds, ["1"]);

    restartButton(root).click();
    view.setLocked(true);
    assert.equal(restartButton(root).textContent, "重新回答");
    assert.equal(restartButton(root).disabled, true);
  });
});

describe("设置", () => {
  it("进度那一行最左端是设置齿轮；设置默认收起，键盘说明收在里面", () => {
    const { root } = mount();
    const gear = find<HTMLButtonElement>(root, "[data-role='settings-toggle']");
    const settings = find(root, ".settings");
    assert.equal(find(root, ".toolbar").firstElementChild, gear);
    assert.equal(gear.getAttribute("aria-label"), "设置");
    assert.equal(gear.getAttribute("aria-expanded"), "false");
    assert.equal(settings.hidden, true);
    assert.match(settings.textContent ?? "", /数字键 1 到 6/);
    assert.match(settings.textContent ?? "", /Ctrl\+Enter 换行/);
    assert.equal(root.querySelector(".keyhint"), null);
  });

  it("点齿轮展开设置，再点收起；锁定作答时齿轮照样能点", () => {
    const { view, root } = mount();
    const gear = find<HTMLButtonElement>(root, "[data-role='settings-toggle']");
    const settings = find(root, ".settings");
    view.setLocked(true);
    assert.equal(gear.disabled, false);
    gear.click();
    assert.equal(gear.getAttribute("aria-expanded"), "true");
    assert.equal(settings.hidden, false);
    gear.click();
    assert.equal(gear.getAttribute("aria-expanded"), "false");
    assert.equal(settings.hidden, true);
  });

  it("关掉自动滚动后选好不再滚，改动交出去保存；读回来的设置会更新开关", (t) => {
    const scroll = stubLayout(t);
    const { view, root, settingsChanges } = mount();
    const toggle = find<HTMLInputElement>(root, "[data-role='auto-scroll']");
    assert.equal(toggle.checked, true);
    toggle.click();
    assert.deepEqual(settingsChanges, [{ autoScroll: false }]);
    clickOption(root, "Q2", "1");
    assert.equal(scroll.scrollBy.mock.callCount(), 0);

    view.applySettings({ ...DEFAULT_SETTINGS, autoScroll: true });
    assert.equal(toggle.checked, true);
    clickOption(root, "Q3", "1");
    assert.equal(scroll.scrollBy.mock.callCount(), 1);
    assert.equal(settingsChanges.length, 1);
  });

  it("打开时先用传进来的设置", (t) => {
    const scroll = stubLayout(t);
    const { root } = mount(weightRound, { settings: { ...DEFAULT_SETTINGS, autoScroll: false } });
    assert.equal(find<HTMLInputElement>(root, "[data-role='auto-scroll']").checked, false);
    clickOption(root, "Q2", "1");
    assert.equal(scroll.scrollBy.mock.callCount(), 0);
  });

  it("右置模式默认关；勾上后整块镜像、只交出这一项，取消后复原", () => {
    const { root, settingsChanges } = mount();
    const board = find(root, ".board");
    const toggle = find<HTMLInputElement>(root, "[data-role='mirror-right']");
    assert.equal(toggle.checked, false);
    assert.equal(board.classList.contains("is-mirrored"), false);
    toggle.click();
    assert.equal(board.classList.contains("is-mirrored"), true);
    toggle.click();
    assert.equal(board.classList.contains("is-mirrored"), false);
    assert.deepEqual(settingsChanges, [{ mirrorRight: true }, { mirrorRight: false }]);
  });

  it("右置模式开着时打开就是镜像的；读回来的设置关着时复原", () => {
    const { view, root } = mount(weightRound, { settings: { ...DEFAULT_SETTINGS, mirrorRight: true } });
    const board = find(root, ".board");
    assert.equal(board.classList.contains("is-mirrored"), true);
    view.applySettings({ ...DEFAULT_SETTINGS });
    assert.equal(board.classList.contains("is-mirrored"), false);
    assert.equal(find<HTMLInputElement>(root, "[data-role='mirror-right']").checked, false);
  });

  it("关掉 Enter 开关后，文本框里的 Enter 照常换行，不跳框也不提交", () => {
    const { root, calls, settingsChanges } = mount();
    find<HTMLInputElement>(root, "[data-role='enter-advance']").click();
    assert.deepEqual(settingsChanges, [{ enterAdvance: false }]);
    const supplement = find<HTMLTextAreaElement>(root, "[data-role='supplement']");
    supplement.focus();
    assert.equal(press(supplement, "Enter"), true);
    assert.equal(document.activeElement, supplement);
    assert.equal(calls.onSubmit, 0);
  });

  it("写进决策记录默认开、不在淡红框里；关掉只交出这一项，当前这块照常能提交", () => {
    const { root, settingsChanges } = mount();
    const toggle = find<HTMLInputElement>(root, "[data-role='write-records']");
    assert.equal(toggle.checked, true);
    assert.equal(toggle.closest(".is-danger"), null);
    assert.match(toggle.closest(".setting")?.textContent ?? "", /docs\/decisions/);
    toggle.click();
    assert.deepEqual(settingsChanges, [{ writeRecords: false }]);
    assert.equal(find<HTMLButtonElement>(root, "[data-role='submit']").disabled, false);
  });

  it("锁定作答时设置仍能改，包括自定义标签", () => {
    const { view, root } = mount();
    view.setLocked(true);
    assert.equal(find<HTMLInputElement>(root, "[data-role='auto-scroll']").disabled, false);
    assert.equal(find<HTMLInputElement>(root, "[data-role='tag-name']").disabled, false);
    assert.equal(find<HTMLButtonElement>(root, "[data-role='tag-add']").disabled, false);
  });

  it("自动采纳建议默认关，和它的轮数上限一起框在最后的淡红框里；勾上只交出改动，当前这块不动", () => {
    const { view, root, calls, settingsChanges } = mount();
    const toggle = find<HTMLInputElement>(root, "[data-role='auto-adopt']");
    assert.equal(toggle.checked, false);
    const zone = toggle.closest(".is-danger");
    assert.equal(zone, find(root, ".settings").lastElementChild);
    assert.ok(zone?.querySelector("[data-role='auto-adopt-limit']"));
    assert.match(zone?.textContent ?? "", /危险选项/);
    toggle.click();
    assert.deepEqual(settingsChanges, [{ autoAdopt: true }]);
    assert.deepEqual(answer(view, "Q2")?.optionIds, []);
    assert.equal(calls.onSubmit, 0);
    assert.equal(find<HTMLButtonElement>(root, "[data-role='submit']").disabled, false);
  });
});

describe("自动采纳的轮数上限", () => {
  it("默认 3 轮；改了只交出这一项，读回来的设置填进框里", () => {
    const { view, root, settingsChanges } = mount();
    const input = find<HTMLInputElement>(root, "[data-role='auto-adopt-limit']");
    assert.equal(input.value, "3");
    input.value = "6";
    input.dispatchEvent(new Event("change", { bubbles: true }));
    assert.deepEqual(settingsChanges, [{ autoAdoptLimit: 6 }]);
    view.applySettings({ ...DEFAULT_SETTINGS, autoAdoptLimit: 9 });
    assert.equal(input.value, "9");
  });
});

describe("淡蓝框提醒最后一次选择或编辑", () => {
  /** 带着标记的控件，按页面顺序。 */
  function touched(root: HTMLElement): Element[] {
    return [...root.querySelectorAll(".is-last-touched")];
  }

  it("默认打开；最后点过的方案、答法按钮、标签或采用建议的按钮带标记，同一时间只有一处", () => {
    const { root } = mount(weightRound, { settings: { ...DEFAULT_SETTINGS, tags: ["重要"] } });
    assert.equal(find(root, ".board").classList.contains("marks-last-touch"), true);
    assert.deepEqual(touched(root), []);
    clickOption(root, "Q2", "1");
    assert.deepEqual(touched(root), [find(card(root, "Q2"), "[data-option-id='1']")]);
    clickFlag(root, "Q3", "verify");
    assert.deepEqual(touched(root), [find(card(root, "Q3"), "[data-role='flag'][data-flag='verify']")]);
    clickTag(root, "Q3", "重要");
    assert.deepEqual(touched(root), [find(card(root, "Q3"), "[data-role='tag'][data-tag='重要']")]);
    const adopt = find(card(root, "Q4"), "[data-role='adopt']");
    adopt.click();
    assert.deepEqual(touched(root), [adopt]);
  });

  it("在文本框里写字，标记换到那个框；数字键选的方案也带标记", () => {
    const { root } = mount();
    clickOption(root, "Q2", "1");
    const note = find<HTMLTextAreaElement>(card(root, "Q2"), "[data-role='note']");
    type(note, "理由");
    assert.deepEqual(touched(root), [note]);
    card(root, "Q3").focus();
    press(focused(), "2");
    assert.deepEqual(touched(root), [find(card(root, "Q3"), "[data-option-id='2']")]);
  });

  it("改设置、点复制不算；点「剩余全部采纳」时标在这个按钮上", () => {
    const { root } = mount();
    clickOption(root, "Q2", "1");
    const option = find(card(root, "Q2"), "[data-option-id='1']");
    find<HTMLInputElement>(root, "[data-role='auto-scroll']").click();
    find(root, "[data-role='copy']").click();
    assert.deepEqual(touched(root), [option]);
    const adoptRest = find(root, "[data-role='adopt-rest']");
    adoptRest.click();
    assert.deepEqual(touched(root), [adoptRest]);
  });

  it("「重新回答」清空和按建议整轮填回时，标记去掉", () => {
    const { view, root } = mount();
    clickOption(root, "Q2", "1");
    const restart = find(root, "[data-role='restart']");
    restart.click();
    restart.click();
    assert.deepEqual(touched(root), []);
    clickOption(root, "Q2", "1");
    view.fill({ ...emptyReply(), answers: [{ ...emptyAnswer("Q4"), optionIds: ["2"] }] });
    assert.deepEqual(touched(root), []);
  });

  it("在设置里关掉后整块不显示、只交出这一项；标记照记，再打开就看到最后那处", () => {
    const { root, settingsChanges } = mount();
    const board = find(root, ".board");
    const toggle = find<HTMLInputElement>(root, "[data-role='mark-last-touch']");
    assert.equal(toggle.checked, true);
    toggle.click();
    assert.equal(board.classList.contains("marks-last-touch"), false);
    clickOption(root, "Q2", "1");
    assert.deepEqual(touched(root), [find(card(root, "Q2"), "[data-option-id='1']")]);
    toggle.click();
    assert.equal(board.classList.contains("marks-last-touch"), true);
    assert.deepEqual(settingsChanges, [{ markLastTouch: false }, { markLastTouch: true }]);
  });

  it("传进来的设置关着时打开就不显示；读回来的设置打开时复原", () => {
    const { view, root } = mount(weightRound, { settings: { ...DEFAULT_SETTINGS, markLastTouch: false } });
    const board = find(root, ".board");
    assert.equal(board.classList.contains("marks-last-touch"), false);
    assert.equal(find<HTMLInputElement>(root, "[data-role='mark-last-touch']").checked, false);
    view.applySettings({ ...DEFAULT_SETTINGS });
    assert.equal(board.classList.contains("marks-last-touch"), true);
  });
});

describe("填回作答", () => {
  it("fill 和 collect 互为逆操作：方案、别的答法、标记、标签、原因和整轮附言都填回去", () => {
    const { view, root } = mount(weightRound, { settings: { ...DEFAULT_SETTINGS, tags: ["重要"] } });
    const draft: ReplyDraft = {
      answers: [
        {
          questionId: "Q2",
          mode: "options",
          optionIds: ["2"],
          text: "",
          ask: null,
          verify: "跑一次旧版本。",
          tags: ["重要"],
          note: "按规格来。",
        },
        {
          questionId: "Q3",
          mode: "custom",
          optionIds: [],
          text: "两种都不要。",
          ask: "为什么只有两种？",
          verify: null,
          tags: [],
          note: "",
        },
        { ...emptyAnswer("Q4"), optionIds: ["1", "3"] },
      ],
      skipped: false,
      supplement: "先补一句。",
    };
    view.fill(draft);
    assert.deepEqual(view.collect(false), draft);
    assert.equal(find(root, ".progress").textContent, "共 3 题 · 已答 3");
  });

  it("fill 盖掉页面上原有的作答，草稿里没有的题清空", () => {
    const { view, root } = mount();
    clickOption(root, "Q2", "1");
    clickMode(root, "Q3", "deferred");
    clickFlag(root, "Q3", "ask");
    view.fill({ ...emptyReply(), answers: [{ ...emptyAnswer("Q4"), optionIds: ["2"] }] });
    assert.deepEqual(answer(view, "Q2")?.optionIds, []);
    assert.equal(answer(view, "Q3")?.mode, "options");
    assert.equal(answer(view, "Q3")?.ask, null);
    assert.equal(find(card(root, "Q3"), "[data-flag-field='ask']").hidden, true);
    assert.deepEqual(answer(view, "Q4")?.optionIds, ["2"]);
  });
});

describe("标签", () => {
  const tagged = { ...DEFAULT_SETTINGS, tags: ["重要", "回头再看"] };

  it("设置里没有标签时不显示标签行", () => {
    const { root } = mount();
    assert.equal(find(card(root, "Q2"), ".tag-row").hidden, true);
  });

  it("标签在答法按钮和它们的文本框下面单独一排，行首写「标签」；点上写进作答，再点取消，不算答了这题", () => {
    const { view, root } = mount(weightRound, { settings: tagged });
    const q2 = card(root, "Q2");
    const row = find(q2, ".tag-row");
    assert.equal(row.hidden, false);
    assert.equal(row.firstElementChild?.textContent, "标签");
    assert.deepEqual(
      [...row.querySelectorAll("[data-role='tag']")].map((node) => node.textContent),
      ["#重要", "#回头再看"],
    );
    const order = [...q2.children];
    assert.ok(order.indexOf(row) > order.indexOf(find(q2, "[data-mode-field='custom']")));
    assert.equal(row.nextElementSibling, find(q2, "[data-role='note']").closest(".field"));
    clickTag(root, "Q2", "回头再看");
    clickTag(root, "Q2", "重要");
    assert.deepEqual(answer(view, "Q2")?.tags, ["重要", "回头再看"]);
    clickTag(root, "Q2", "重要");
    assert.deepEqual(answer(view, "Q2")?.tags, ["回头再看"]);
    assert.equal(find(root, ".progress").textContent, "共 3 题 · 已答 0");
  });

  it("只点了标签的题，「剩余全部采纳」照样按建议填上，标签留着", () => {
    const { view, root } = mount(weightRound, { settings: tagged });
    clickTag(root, "Q2", "重要");
    find(root, "[data-role='adopt-rest']").click();
    assert.deepEqual(answer(view, "Q2")?.optionIds, ["1"]);
    assert.deepEqual(answer(view, "Q2")?.tags, ["重要"]);
  });

  it("在设置里加标签，每题马上多一个，整份交出去保存；按 Enter 也能加", () => {
    const { root, settingsChanges } = mount();
    const input = find<HTMLInputElement>(root, "[data-role='tag-name']");
    input.value = "重要";
    find(root, "[data-role='tag-add']").click();
    input.value = "#回头再看";
    assert.equal(press(input, "Enter"), false);
    assert.deepEqual(settingsChanges, [{ tags: ["重要"] }, { tags: ["重要", "回头再看"] }]);
    assert.equal(input.value, "");
    assert.deepEqual(editorTags(root), ["重要", "回头再看"]);
    assert.equal(find(card(root, "Q4"), ".tag-row").hidden, false);
    assert.deepEqual(cardTags(root, "Q4"), ["重要", "回头再看"]);
  });

  it("输入法确认候选词的 Enter 不加标签", () => {
    const { root, settingsChanges } = mount();
    const input = find<HTMLInputElement>(root, "[data-role='tag-name']");
    input.value = "重要";
    assert.equal(press(input, "Enter", { isComposing: true }), true);
    assert.deepEqual(settingsChanges, []);
  });

  it("删标签时，每题的这个标签连同点选一起去掉", () => {
    const { view, root, settingsChanges } = mount(weightRound, { settings: tagged });
    clickTag(root, "Q2", "重要");
    clickTag(root, "Q2", "回头再看");
    find(root, ".tag-list [data-role='tag-remove'][data-tag='重要']").click();
    assert.deepEqual(settingsChanges, [{ tags: ["回头再看"] }]);
    assert.deepEqual(editorTags(root), ["回头再看"]);
    assert.deepEqual(cardTags(root, "Q2"), ["回头再看"]);
    assert.deepEqual(answer(view, "Q2")?.tags, ["回头再看"]);
  });

  it("标签名不合规时说明原因，不交出改动；改对后提示消失", () => {
    const { root, settingsChanges } = mount(weightRound, { settings: tagged });
    const input = find<HTMLInputElement>(root, "[data-role='tag-name']");
    const notice = find(root, ".tag-notice");
    input.value = "重要";
    find(root, "[data-role='tag-add']").click();
    assert.deepEqual(settingsChanges, []);
    assert.equal(notice.hidden, false);
    assert.match(notice.textContent ?? "", /已经有「重要」了/);
    assert.equal(input.value, "重要");
    input.value = "待讨论";
    find(root, "[data-role='tag-add']").click();
    assert.equal(notice.hidden, true);
    assert.deepEqual(settingsChanges, [{ tags: ["重要", "回头再看", "待讨论"] }]);
  });

  it("读回来的设置更新面板里的标签和每题的标签行，还在的标签保留点选", () => {
    const { view, root } = mount(weightRound, { settings: tagged });
    clickTag(root, "Q2", "回头再看");
    view.applySettings({ ...DEFAULT_SETTINGS, tags: ["回头再看", "待讨论"] });
    assert.deepEqual(editorTags(root), ["回头再看", "待讨论"]);
    assert.deepEqual(cardTags(root, "Q3"), ["回头再看", "待讨论"]);
    assert.deepEqual(answer(view, "Q2")?.tags, ["回头再看"]);
  });

  it("锁定后标签按钮也锁住；这时在设置里新加的标签，画出来同样锁着", () => {
    const { view, root } = mount(weightRound, { settings: tagged });
    view.setLocked(true);
    assert.equal(find<HTMLButtonElement>(card(root, "Q2"), "[data-role='tag']").disabled, true);
    find<HTMLInputElement>(root, "[data-role='tag-name']").value = "待讨论";
    find(root, "[data-role='tag-add']").click();
    const buttons = () => [...card(root, "Q2").querySelectorAll<HTMLButtonElement>("[data-role='tag']")];
    assert.equal(buttons().length, 3);
    assert.equal(buttons().every((node) => node.disabled), true);
    view.setLocked(false);
    assert.equal(buttons().some((node) => node.disabled), false);
  });
});

describe("文本框里的 Enter", () => {
  it("跳到下一个还能填的框，跳过藏起来的；最后一个框按 Enter 提交", () => {
    const { root, calls } = mount();
    clickFlag(root, "Q3", "ask");
    const q2Note = find<HTMLTextAreaElement>(card(root, "Q2"), "[data-role='note']");
    q2Note.focus();
    assert.equal(press(q2Note, "Enter"), false);
    assert.equal(document.activeElement, find(card(root, "Q3"), "[data-role='flag-text'][data-flag='ask']"));
    press(focused(), "Enter");
    assert.equal(document.activeElement, find(card(root, "Q3"), "[data-role='note']"));
    press(focused(), "Enter");
    assert.equal(document.activeElement, find(card(root, "Q4"), "[data-role='note']"));
    press(focused(), "Enter");
    const supplement = find<HTMLTextAreaElement>(root, "[data-role='supplement']");
    assert.equal(document.activeElement, supplement);
    press(supplement, "Enter");
    assert.equal(calls.onSubmit, 1);
  });

  it("Ctrl+Enter 在光标处换行；Shift+Enter 和输入法确认候选词的 Enter 不接管", () => {
    const { view, root } = mount();
    const note = find<HTMLTextAreaElement>(card(root, "Q2"), "[data-role='note']");
    note.focus();
    type(note, "第一行第二行");
    note.setSelectionRange(3, 3);
    assert.equal(press(note, "Enter", { ctrlKey: true }), false);
    // happy-dom 的 setRangeText 在 end 模式下把光标算到了全文末尾，这里只核对文字。
    assert.equal(answer(view, "Q2")?.note, "第一行\n第二行");
    assert.equal(press(note, "Enter", { shiftKey: true }), true);
    assert.equal(press(note, "Enter", { isComposing: true }), true);
    assert.equal(document.activeElement, note);
  });
});
