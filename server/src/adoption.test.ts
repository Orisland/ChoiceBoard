import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { adoptionFor, isAdoption, parseOpenedBoard, recommendedDraft } from "./adoption.js";
import { BoardInputError, parseBoard } from "./board.js";
import { weightRound, weightRoundInput } from "./example-board.js";
import { findGap } from "./reply.js";
import { DEFAULT_SETTINGS } from "./settings.js";

const autoAdopt = { ...DEFAULT_SETTINGS, autoAdopt: true };

/** 去掉 Q3 的建议，凑出有题没建议的一轮。 */
const partial = parseBoard({
  ...weightRoundInput,
  questions: weightRoundInput.questions.map((question) =>
    question.id === "Q3" ? { ...question, recommendation: undefined } : question,
  ),
});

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

describe("adoptionFor", () => {
  it("设置关着时照常等用户答", () => {
    assert.equal(adoptionFor(weightRound, DEFAULT_SETTINGS, 0), "none");
  });

  it("开着时：每题都有建议就直接提交，有题没建议先替用户选上，一条建议都没有照常等", () => {
    assert.equal(adoptionFor(weightRound, autoAdopt, 0), "submitted");
    assert.equal(adoptionFor(partial, autoAdopt, 0), "prefilled");
    assert.equal(adoptionFor(bare, autoAdopt, 0), "none");
  });

  it("连续自动交到设置里的上限后，每题都有建议也先停下，只替用户选上", () => {
    const limited = { ...autoAdopt, autoAdoptLimit: 2 };
    assert.equal(adoptionFor(weightRound, limited, 1), "submitted");
    assert.equal(adoptionFor(weightRound, limited, 2), "paused");
    assert.equal(adoptionFor(weightRound, limited, 5), "paused");
    assert.equal(adoptionFor(partial, limited, 2), "prefilled");
  });
});

describe("recommendedDraft", () => {
  it("每题按建议选上，多选全部选上；没有建议的题留空", () => {
    const draft = recommendedDraft(partial);
    assert.deepEqual(
      draft.answers.map((answer) => [answer.questionId, answer.mode, answer.optionIds]),
      [
        ["Q2", "options", ["1"]],
        ["Q3", "options", []],
        ["Q4", "options", ["1", "2"]],
      ],
    );
    assert.equal(draft.skipped, false);
  });

  it("每题都有建议时拼出的作答没有缺项", () => {
    assert.equal(findGap(weightRound, recommendedDraft(weightRound)), null);
  });
});

describe("parseOpenedBoard", () => {
  it("读出题目、采纳方式、版本号和系统语言", () => {
    assert.deepEqual(
      parseOpenedBoard({
        board: weightRoundInput,
        adoption: "submitted",
        serverVersion: "0.4.0",
        systemLanguage: "ja",
      }),
      {
        board: weightRound,
        adoption: "submitted",
        serverVersion: "0.4.0",
        systemLanguage: "ja",
      },
    );
  });

  it("认不出的系统语言记为 null", () => {
    const opened = parseOpenedBoard({
      board: weightRoundInput,
      adoption: "none",
      serverVersion: "0.5.0",
      systemLanguage: "ko",
    });
    assert.equal(opened.systemLanguage, null);
  });

  it("加上版本号之前的工具服务不带版本号，记为 null", () => {
    assert.deepEqual(parseOpenedBoard({ board: weightRoundInput, adoption: "prefilled" }), {
      board: weightRound,
      adoption: "prefilled",
      serverVersion: null,
      systemLanguage: null,
    });
  });

  it("更早的工具服务只交题目时，按照常等用户答处理", () => {
    assert.deepEqual(parseOpenedBoard(weightRoundInput), {
      board: weightRound,
      adoption: "none",
      serverVersion: null,
      systemLanguage: null,
    });
  });

  it("题目不合规或采纳方式认不出时抛错", () => {
    assert.throws(() => parseOpenedBoard({ board: { questions: [] }, adoption: "none" }), BoardInputError);
    assert.throws(() => parseOpenedBoard({ board: weightRoundInput, adoption: "maybe" }), BoardInputError);
  });

  it("isAdoption 只认四种采纳方式", () => {
    assert.equal(isAdoption("prefilled"), true);
    assert.equal(isAdoption("paused"), true);
    assert.equal(isAdoption("maybe"), false);
    assert.equal(isAdoption(undefined), false);
  });
});
