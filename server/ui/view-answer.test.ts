import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { parseBoard } from "../src/board.js";
import { weightRound } from "../src/example-board.js";
import { emptyAnswer, emptyReply, type ReplyDraft } from "../src/reply.js";
import { DEFAULT_SETTINGS } from "../src/settings.js";
import { answer, card, clickFlag, clickMode, clickOption, find, mount, typeInto, useDom } from "./view-test-kit.js";

useDom();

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
    typeInto(askField, "最小整数是多少？");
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
