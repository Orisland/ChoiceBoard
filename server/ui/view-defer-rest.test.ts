import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseBoard } from "../src/board.js";
import { weightRound } from "../src/example-board.js";
import { emptyAnswer } from "../src/reply.js";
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
  focused,
  mount,
  plainQuestion,
  press,
  scrolledToEnd,
  stubPage,
  typeInto,
  useDom,
} from "./view-test-kit.js";

useDom();

function deferRest(root: HTMLElement, questionId: string): HTMLButtonElement {
  return find<HTMLButtonElement>(card(root, questionId), "[data-role='defer-rest']");
}

function status(root: HTMLElement): HTMLElement {
  return find(root, "[data-role='status']");
}

/** 只点着「这题先不定」、别的都没动的作答。 */
function bareDeferred(questionId: string) {
  return { ...emptyAnswer(questionId), mode: "deferred" as const };
}

describe("「!」的位置和说明", () => {
  it("除了最后一题，每题右上角的「单选」「多选」后面都跟着「!」", () => {
    const { root } = mount();
    for (const id of ["Q2", "Q3"]) {
      const corner = find(card(root, id), ".card-corner");
      assert.equal(corner.firstElementChild?.classList.contains("pick-hint"), true);
      assert.equal(corner.lastElementChild, deferRest(root, id));
      assert.equal(deferRest(root, id).textContent, "!");
    }
    assert.equal(card(root, "Q4").querySelector("[data-role='defer-rest']"), null);
  });

  it("鼠标停上去显示简要说明，读屏念出它做什么", () => {
    const { root } = mount();
    const control = deferRest(root, "Q2");
    assert.match(control.title, /后面的题都改成「这题先不定」/);
    assert.match(control.title, /打回重新调整/);
    assert.equal(control.getAttribute("aria-label"), "后面的题都改成「这题先不定」");
  });
});

describe("点「!」把后面的题改成先不定", () => {
  it("后面都没答时点一下就改：这题不动，焦点留在这题，进度和底部提示跟着变", () => {
    const { view, root } = mount();
    clickOption(root, "Q2", "1");
    typeInto(find<HTMLTextAreaElement>(card(root, "Q2"), "[data-role='note']"), "方向不对。");
    const kept = answer(view, "Q2");

    deferRest(root, "Q2").click();
    assert.deepEqual(answer(view, "Q2"), kept);
    assert.deepEqual(answer(view, "Q3"), bareDeferred("Q3"));
    assert.deepEqual(answer(view, "Q4"), bareDeferred("Q4"));
    const deferredToggle = find(card(root, "Q3"), "[data-role='mode'][data-mode='deferred']");
    assert.equal(deferredToggle.getAttribute("aria-pressed"), "true");
    assert.equal(document.activeElement, card(root, "Q2"));
    assert.equal(find(root, ".progress").textContent, "共 3 题 · 已答 3");
    assert.equal(status(root).textContent, "已把 Q3、Q4 改成先不定。在 Q2 写下为什么偏了，再提交。");
    assert.equal(deferRest(root, "Q2").textContent, "!");
    assert.equal(deferRest(root, "Q2").classList.contains("is-last-touched"), true);
  });

  it("后面只点着先不定的题不算有作答，点一下就改，不用确认", () => {
    const { view, root } = mount();
    clickMode(root, "Q4", "deferred");
    deferRest(root, "Q2").click();
    assert.deepEqual(answer(view, "Q3"), bareDeferred("Q3"));
    assert.deepEqual(answer(view, "Q4"), bareDeferred("Q4"));
    assert.equal(deferRest(root, "Q2").textContent, "!");
  });

  it("后面有题答过时，第一下只换成红框的「确认清空」并写明会清掉哪几题；第二下全部清空，只剩先不定", () => {
    const { view, root } = mount(weightRound, { settings: { ...DEFAULT_SETTINGS, tags: ["重要"] } });
    clickOption(root, "Q3", "2");
    clickFlag(root, "Q3", "ask");
    typeInto(find<HTMLTextAreaElement>(card(root, "Q3"), "[data-role='flag-text'][data-flag='ask']"), "为什么？");
    clickTag(root, "Q3", "重要");
    typeInto(find<HTMLTextAreaElement>(card(root, "Q3"), "[data-role='note']"), "先看数据。");
    clickMode(root, "Q4", "custom");
    const custom = find<HTMLTextAreaElement>(card(root, "Q4"), "[data-role='mode-text'][data-mode='custom']");
    typeInto(custom, "我自己定。");
    clickFlag(root, "Q4", "verify");
    const filled = view.collect(false);

    const control = deferRest(root, "Q2");
    control.click();
    assert.equal(control.textContent, "确认清空");
    assert.equal(control.classList.contains("is-confirming"), true);
    assert.equal(control.getAttribute("aria-label"), "确认清空");
    assert.equal(
      status(root).textContent,
      "Q3、Q4 已有作答，会被清掉。3 秒内再点一下「确认清空」，把 Q3、Q4 改成先不定。",
    );
    assert.equal(status(root).dataset.tone, "warn");
    assert.deepEqual(view.collect(false), filled);

    control.click();
    assert.deepEqual(answer(view, "Q2"), emptyAnswer("Q2"));
    assert.deepEqual(answer(view, "Q3"), bareDeferred("Q3"));
    assert.deepEqual(answer(view, "Q4"), bareDeferred("Q4"));
    assert.equal(custom.value, "");
    assert.equal(find(card(root, "Q4"), "[data-mode-field='custom']").hidden, true);
    assert.equal(find(card(root, "Q3"), "[data-flag-field='ask']").hidden, true);
    assert.equal(control.textContent, "!");
    assert.equal(control.classList.contains("is-confirming"), false);
    assert.equal(status(root).textContent, "已把 Q3、Q4 改成先不定。在 Q2 写下为什么偏了，再提交。");
  });

  it("底部只列出真会丢作答的题：没答的和只点着先不定的不算", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const four = parseBoard({ questions: ["Q1", "Q2", "Q3", "Q4"].map((id) => plainQuestion(id)) });
    const { root } = mount(four);
    clickMode(root, "Q3", "deferred");
    clickOption(root, "Q4", "1");
    deferRest(root, "Q1").click();
    assert.equal(
      status(root).textContent,
      "Q4 已有作答，会被清掉。3 秒内再点一下「确认清空」，把 Q2、Q3、Q4 改成先不定。",
    );
  });

  it("这题没答时，改完后提交仍然停在这题", () => {
    const { view, root } = mount();
    deferRest(root, "Q2").click();
    assert.deepEqual(view.nextGap(view.collect(false)), { kind: "question", questionId: "Q2", missing: "answer" });
  });

  it("改成先不定的题算已答：这题答完后，提交不再报缺项", () => {
    const { view, root } = mount();
    deferRest(root, "Q2").click();
    clickOption(root, "Q2", "1");
    assert.equal(view.nextGap(view.collect(false)), null);
  });

  it("改成先不定的题算已答：「剩余全部采纳」只填还没答的这题，不再填它们", () => {
    const { view, root } = mount();
    deferRest(root, "Q2").click();
    find(root, "[data-role='adopt-rest']").click();
    assert.deepEqual(answer(view, "Q2")?.optionIds, ["1"]);
    assert.deepEqual(answer(view, "Q3"), bareDeferred("Q3"));
    assert.deepEqual(answer(view, "Q4"), bareDeferred("Q4"));
  });

  it("改完后数字键接着作用在这题上", () => {
    const { view, root } = mount();
    deferRest(root, "Q2").click();
    press(focused(), "2");
    assert.deepEqual(answer(view, "Q2")?.optionIds, ["2"]);
    assert.deepEqual(answer(view, "Q3"), bareDeferred("Q3"));
  });
});

describe("「!」等确认的收起", () => {
  it("等确认的时间过了就变回「!」，作答不动，底部提示收起；再点又从第一下开始", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { view, root } = mount();
    clickOption(root, "Q4", "1");
    const control = deferRest(root, "Q2");
    control.click();
    t.mock.timers.tick(CONFIRM_WINDOW_MS);
    assert.equal(control.textContent, "!");
    assert.equal(control.classList.contains("is-confirming"), false);
    assert.equal(status(root).textContent, "");
    assert.deepEqual(answer(view, "Q4")?.optionIds, ["1"]);

    control.click();
    assert.equal(control.textContent, "确认清空");
    assert.deepEqual(answer(view, "Q4")?.optionIds, ["1"]);
  });

  it("等确认时点了另一题的「!」，前一个变回「!」，改由新点的那题等确认", () => {
    const { view, root } = mount();
    clickOption(root, "Q4", "1");
    deferRest(root, "Q2").click();
    deferRest(root, "Q3").click();
    assert.equal(deferRest(root, "Q2").textContent, "!");
    assert.equal(deferRest(root, "Q3").textContent, "确认清空");
    assert.equal(status(root).textContent, "Q4 已有作答，会被清掉。3 秒内再点一下「确认清空」，把 Q4 改成先不定。");
    assert.deepEqual(answer(view, "Q4")?.optionIds, ["1"]);

    deferRest(root, "Q3").click();
    assert.deepEqual(answer(view, "Q3"), emptyAnswer("Q3"));
    assert.deepEqual(answer(view, "Q4"), bareDeferred("Q4"));
  });

  it("锁定时收起等确认的「!」并停用，解锁后可以再点", () => {
    const { view, root } = mount();
    clickOption(root, "Q4", "1");
    const control = deferRest(root, "Q2");
    control.click();
    view.setLocked(true);
    assert.equal(control.textContent, "!");
    assert.equal(control.disabled, true);
    assert.equal(status(root).textContent, "");

    view.setLocked(false);
    assert.equal(control.disabled, false);
  });

  it("等确认时作答有了变动，「!」变回原样、底部提示收起；再点从第一下开始，重新列出会清掉的题", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const four = parseBoard({ questions: ["Q1", "Q2", "Q3", "Q4"].map((id) => plainQuestion(id)) });
    const { view, root } = mount(four);
    clickOption(root, "Q3", "1");
    const control = deferRest(root, "Q1");
    control.click();
    clickOption(root, "Q4", "2");
    assert.equal(control.textContent, "!");
    assert.equal(control.classList.contains("is-confirming"), false);
    assert.equal(status(root).textContent, "");
    assert.deepEqual(answer(view, "Q4")?.optionIds, ["2"]);

    control.click();
    assert.equal(control.textContent, "确认清空");
    assert.equal(
      status(root).textContent,
      "Q3、Q4 已有作答，会被清掉。3 秒内再点一下「确认清空」，把 Q2、Q3、Q4 改成先不定。",
    );
  });

  it("同一时间只留一个在等确认：点「重新回答」时「!」变回原样、底部提示收起，再点一下照常清空", (t) => {
    stubPage(t, scrolledToEnd());
    const { root } = mount();
    clickOption(root, "Q4", "1");
    deferRest(root, "Q2").click();
    const restart = find<HTMLButtonElement>(root, "[data-role='restart']");
    restart.click();
    assert.equal(deferRest(root, "Q2").textContent, "!");
    assert.equal(restart.textContent, "确认清空");
    assert.equal(status(root).textContent, "");

    restart.click();
    assert.equal(status(root).textContent, "已清空，从第一题重新答。");
  });

  it("同一时间只留一个在等确认：点「!」时「重新回答」变回原样", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { root } = mount();
    clickOption(root, "Q4", "1");
    const restart = find<HTMLButtonElement>(root, "[data-role='restart']");
    restart.click();
    deferRest(root, "Q2").click();
    assert.equal(restart.textContent, "重新回答");
    assert.equal(restart.classList.contains("is-confirming"), false);
    assert.equal(deferRest(root, "Q2").textContent, "确认清空");
  });

  it("指出缺项时「!」变回原样，底部只写缺什么；再点「!」从第一下开始", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { view, root } = mount();
    clickOption(root, "Q4", "1");
    const control = deferRest(root, "Q2");
    control.click();
    const gap = view.nextGap(view.collect(false));
    assert.ok(gap);
    view.showGap(gap);
    assert.equal(control.textContent, "!");
    assert.equal(status(root).textContent, gapText(gap));

    control.click();
    assert.equal(control.textContent, "确认清空");
    assert.deepEqual(answer(view, "Q4")?.optionIds, ["1"]);
  });
});
