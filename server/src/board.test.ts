import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BoardInputError, parseBoard } from "./board.js";
import { weightRound, weightRoundInput } from "./example-board.js";

const q2 = weightRound.questions[0];
if (!q2) throw new Error("示例缺少 Q2");

describe("parseBoard", () => {
  it("收下示例整轮，并补上默认单选", () => {
    const board = parseBoard({
      questions: [
        {
          id: "Q2",
          title: q2.title,
          options: q2.options.map((option) => ({ id: option.id, text: option.text })),
        },
        weightRoundInput.questions[1],
      ],
    });
    assert.equal(board.questions[0]?.selection, "single");
    assert.equal(board.questions.length, 2);
  });

  it("把数字 id 收成字符串", () => {
    const board = parseBoard({
      questions: [
        {
          id: 2,
          title: "数字编号",
          options: [
            { id: 1, text: "甲" },
            { id: 2, text: "乙" },
          ],
          recommendation: { optionIds: [1], note: "用第 1 种。" },
        },
      ],
    });
    assert.equal(board.questions[0]?.id, "2");
    assert.equal(board.questions[0]?.options[0]?.id, "1");
    assert.deepEqual(board.questions[0]?.recommendation?.optionIds, ["1"]);
  });

  it("拒绝重复题目、不存在的建议，以及单选上的多个建议", () => {
    assert.throws(
      () =>
        parseBoard({
          questions: [
            { id: "Q1", title: "甲", options: [{ id: "1", text: "一" }, { id: "2", text: "二" }] },
            { id: "Q1", title: "乙", options: [{ id: "1", text: "一" }, { id: "2", text: "二" }] },
          ],
        }),
      (error: unknown) => error instanceof BoardInputError && /题目 id 重复/.test(error.message),
    );
    assert.throws(
      () =>
        parseBoard({
          questions: [
            {
              id: "Q2",
              title: q2.title,
              options: q2.options,
              recommendation: { optionIds: ["9"], note: "不存在" },
            },
          ],
        }),
      /不存在的选项/,
    );
    assert.throws(
      () =>
        parseBoard({
          questions: [
            {
              id: "Q2",
              title: q2.title,
              selection: "single",
              options: q2.options,
              recommendation: { optionIds: ["1", "2"], note: "两个都要" },
            },
          ],
        }),
      /建议只能指向一个选项/,
    );
  });

  it("往返 JSON 后仍然合法", () => {
    const again = parseBoard(JSON.parse(JSON.stringify(weightRound)));
    assert.equal(again.questions.length, weightRound.questions.length);
    assert.equal(again.questions[2]?.selection, "multiple");
  });

  it("收下带 ADR 序号的记录名，拒绝不能当文件名的", () => {
    const named = parseBoard({ ...weightRoundInput, record: " 0003-插件加载权重 " });
    assert.equal(named.record, "0003-插件加载权重");
    for (const record of ["../外面", "a/b", "名字.md", "-开头", "CON", "com¹"]) {
      assert.throws(
        () => parseBoard({ ...weightRoundInput, record }),
        (error: unknown) => error instanceof BoardInputError && /记录名不能当文件名/.test(error.message),
        record,
      );
    }
  });
});
