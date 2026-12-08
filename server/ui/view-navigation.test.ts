import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseBoard } from "../src/board.js";
import {
  answer,
  card,
  clickFlag,
  clickOption,
  find,
  focused,
  jumpNext,
  jumpTop,
  mount,
  plainQuestion,
  press,
  scrollPage,
  stubLayout,
  stubPage,
  typeInto,
  useDom,
  type PageLayout,
} from "./view-test-kit.js";

useDom();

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
    typeInto(note, "第一行第二行");
    note.setSelectionRange(3, 3);
    assert.equal(press(note, "Enter", { ctrlKey: true }), false);
    // happy-dom 的 setRangeText 在 end 模式下把光标算到了全文末尾，这里只核对文字。
    assert.equal(answer(view, "Q2")?.note, "第一行\n第二行");
    assert.equal(press(note, "Enter", { shiftKey: true }), true);
    assert.equal(press(note, "Enter", { isComposing: true }), true);
    assert.equal(document.activeElement, note);
  });
});
