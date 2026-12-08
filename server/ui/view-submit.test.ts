import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { weightRound } from "../src/example-board.js";
import { emptyAnswer, type ReplyGap } from "../src/reply.js";
import { DEFAULT_SETTINGS } from "../src/settings.js";
import { CONFIRM_WINDOW_MS } from "./confirm-step.js";
import { gapText } from "./gap-rotation.js";
import {
  answer,
  card,
  clickFlag,
  clickMode,
  clickOption,
  clickTag,
  find,
  jumpTop,
  mount,
  scrolledToEnd,
  scrollStops,
  stubPage,
  typeInto,
  useDom,
} from "./view-test-kit.js";

useDom();

describe("整轮附言与提交", () => {
  it("只发补充时带上补充", () => {
    const { view, root, calls } = mount();
    typeInto(find<HTMLTextAreaElement>(root, "[data-role='supplement']"), "先补之前的调查。");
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
    assert.equal(status.textContent, gapText(question));
    assert.equal(status.dataset.tone, "warn");
    clickOption(root, "Q2", "1");
    assert.equal(status.textContent, "");

    view.showGap({ kind: "skip" });
    assert.equal(status.textContent, gapText({ kind: "skip" }));
    typeInto(find<HTMLTextAreaElement>(root, "[data-role='supplement']"), "先补背景。");
    assert.equal(status.textContent, "");
  });

  it("提示语点出对应的按钮", () => {
    assert.match(gapText({ kind: "question", questionId: "Q3", missing: "ask" }), /Q3 点了「有疑问」，还没写想问的/);
    assert.match(gapText({ kind: "question", questionId: "Q5", missing: "custom" }), /都不合适，自己写/);
    assert.match(gapText({ kind: "question", questionId: "Q2", missing: "answer" }), /还有题目没答：Q2/);
    assert.match(gapText({ kind: "skip" }), /这轮还想补充的话/);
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
    typeInto(find<HTMLTextAreaElement>(card(root, "Q2"), "[data-role='flag-text'][data-flag='ask']"), "为什么？");
    clickTag(root, "Q2", "重要");
    typeInto(find<HTMLTextAreaElement>(card(root, "Q2"), "[data-role='note']"), "先看数据。");
    clickMode(root, "Q3", "custom");
    const custom = find<HTMLTextAreaElement>(card(root, "Q3"), "[data-role='mode-text'][data-mode='custom']");
    typeInto(custom, "我自己定。");
    clickOption(root, "Q3", "2");
    clickFlag(root, "Q4", "verify");
    typeInto(find<HTMLTextAreaElement>(root, "[data-role='supplement']"), "补一句。");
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
