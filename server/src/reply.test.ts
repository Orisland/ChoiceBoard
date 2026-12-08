import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseBoard } from "./board.js";
import { weightRound, weightRoundInput } from "./example-board.js";
import {
  ANSWER_HEADING,
  answerHasContent,
  answerMessage,
  countAnswered,
  emptyAnswer,
  emptyReply,
  findGap,
  formatReply,
  gapAfter,
  gapMessage,
  isBareDeferred,
  replyDraftSchema,
  replyHasContent,
  type ReplyDraft,
} from "./reply.js";

function reply(overrides: Partial<ReplyDraft>): ReplyDraft {
  return { ...emptyReply(), ...overrides };
}

const twoOptions = [
  { id: "1", text: "甲" },
  { id: "2", text: "乙" },
];

describe("formatReply", () => {
  const board = parseBoard({ questions: [weightRoundInput.questions[0]] });

  it("按第几种写出单选、原因和整轮补充", () => {
    const text = formatReply(
      board,
      reply({
        supplement: "这张票不选那个数。",
        answers: [{ ...emptyAnswer("Q2"), optionIds: ["1"], note: "具体整数不改变规则。" }],
      }),
    );
    assert.equal(
      text,
      [
        "Q2 - 最低权重和写出来的最小权重算不算同一档",
        "选择：第 1 种",
        "最低就是规格里的最小整数。写成这个数的插件，和没写权重的插件同一档，同一档按发现顺序。",
        "原因：具体整数不改变规则。",
        "",
        "补充：这张票不选那个数。",
      ].join("\n"),
    );
  });

  it("多选并列，自己写的和先不定各走各的句子", () => {
    const multiple = parseBoard({
      questions: [
        weightRoundInput.questions[2],
        { id: "Q5", title: "用自己的话", options: twoOptions },
        { id: "Q6", title: "先放着", options: twoOptions },
      ],
    });
    const text = formatReply(
      multiple,
      reply({
        supplement: "  ",
        answers: [
          { ...emptyAnswer("Q4"), optionIds: ["3", "1"] },
          { ...emptyAnswer("Q5"), mode: "custom", text: " 最低和没写不是一档。 " },
          { ...emptyAnswer("Q6"), mode: "deferred", optionIds: ["1"], text: "不该出现", note: "等规格草稿。" },
        ],
      }),
    );
    assert.match(text, /选择：第 1 种、第 3 种/);
    assert.match(text, /第 1 种：都写成同一个数字。/);
    assert.match(text, /第 3 种：一个写成最小整数，一个没写。/);
    assert.match(text, /选择：自己写的\n最低和没写不是一档。/);
    assert.match(text, /Q6 - 先放着\n选择：先不定\n原因：等规格草稿。/);
    assert.equal(text.includes("不该出现"), false);
    assert.equal(text.includes("补充："), false);
  });

  it("只点有疑问或需要实测时选择写「没选」，问题和要验证的各占一行", () => {
    const board = parseBoard({
      questions: [
        { id: "Q10", title: "空世界还是固定种子", options: twoOptions },
        { id: "Q11", title: "探针开销上限", options: twoOptions },
        { id: "Q12", title: "要不要压制全部变量", options: twoOptions },
      ],
    });
    const text = formatReply(
      board,
      reply({
        answers: [
          { ...emptyAnswer("Q10"), ask: "正常生成的时间成本考虑过吗？" },
          { ...emptyAnswer("Q11"), verify: "测一次探针占 Tick 预算的比例。" },
          { ...emptyAnswer("Q12"), verify: "" },
        ],
      }),
    );
    assert.match(text, /Q10 - 空世界还是固定种子\n选择：没选\n有疑问：正常生成的时间成本考虑过吗？/);
    assert.match(text, /Q11 - 探针开销上限\n选择：没选\n需要实测：测一次探针占 Tick 预算的比例。/);
    assert.match(text, /Q12 - 要不要压制全部变量\n选择：没选\n需要实测：（没写要验证什么）$/);
  });

  it("标记和标签跟在选择后面，依次是有疑问、需要实测、标签，原因在最后", () => {
    const board = parseBoard({ questions: [{ id: "Q1", title: "叠加", options: twoOptions }] });
    const text = formatReply(
      board,
      reply({
        answers: [
          {
            ...emptyAnswer("Q1"),
            optionIds: ["2"],
            ask: " 乙在旧版本上能用吗？ ",
            verify: "跑一次旧版本。",
            tags: ["重要", "回头再看"],
            note: "倾向乙。",
          },
        ],
      }),
    );
    assert.equal(
      text,
      [
        "Q1 - 叠加",
        "选择：第 2 种",
        "乙",
        "有疑问：乙在旧版本上能用吗？",
        "需要实测：跑一次旧版本。",
        "标签：#重要 #回头再看",
        "原因：倾向乙。",
      ].join("\n"),
    );
  });

  it("先不定和自己写也能带标记", () => {
    const board = parseBoard({
      questions: [
        { id: "Q1", title: "先放着", options: twoOptions },
        { id: "Q2", title: "用自己的话", options: twoOptions },
      ],
    });
    const text = formatReply(
      board,
      reply({
        answers: [
          { ...emptyAnswer("Q1"), mode: "deferred", verify: "量一次耗时。" },
          { ...emptyAnswer("Q2"), mode: "custom", text: "两种都不要。", tags: ["回头再看"] },
        ],
      }),
    );
    assert.match(text, /Q1 - 先放着\n选择：先不定\n需要实测：量一次耗时。/);
    assert.match(text, /Q2 - 用自己的话\n选择：自己写的\n两种都不要。\n标签：#回头再看$/);
  });

  it("补充接在各题后面", () => {
    const text = formatReply(
      board,
      reply({
        answers: [{ ...emptyAnswer("Q2"), optionIds: ["2"] }],
        supplement: "先补一句背景。",
      }),
    );
    assert.match(text, /选择：第 2 种[\s\S]*\n\n补充：先补一句背景。$/);
  });

  it("只发补充时不列每题，只点出这轮的题号", () => {
    const text = formatReply(
      weightRound,
      reply({
        skipped: true,
        answers: [{ ...emptyAnswer("Q2"), optionIds: ["1"] }],
        supplement: "先补之前的调查。",
      }),
    );
    assert.equal(text, "本轮先不答：Q2、Q3、Q4\n\n补充：先补之前的调查。");
  });
});

describe("findGap", () => {
  it("没选方案、自己写或有疑问却空着，都算没答完", () => {
    assert.deepEqual(findGap(weightRound, reply({})), { kind: "question", questionId: "Q2", missing: "answer" });
    const asking = reply({
      answers: [
        { ...emptyAnswer("Q2"), mode: "deferred" },
        { ...emptyAnswer("Q3"), ask: "  " },
      ],
    });
    assert.deepEqual(findGap(weightRound, asking), { kind: "question", questionId: "Q3", missing: "ask" });
  });

  it("选了方案也要写出疑问；选了自己写，点了需要实测也要写出决定", () => {
    const picked = reply({ answers: [{ ...emptyAnswer("Q2"), optionIds: ["1"], ask: "" }] });
    assert.deepEqual(findGap(weightRound, picked), { kind: "question", questionId: "Q2", missing: "ask" });
    const custom = reply({ answers: [{ ...emptyAnswer("Q2"), mode: "custom", text: " ", verify: "" }] });
    assert.deepEqual(findGap(weightRound, custom), { kind: "question", questionId: "Q2", missing: "custom" });
  });

  it("需要实测和先不定不用写字也算答完", () => {
    const draft = reply({
      answers: [
        { ...emptyAnswer("Q2"), verify: "" },
        { ...emptyAnswer("Q3"), mode: "deferred" },
        { ...emptyAnswer("Q4"), optionIds: ["1"] },
      ],
    });
    assert.equal(findGap(weightRound, draft), null);
    assert.equal(countAnswered(weightRound, draft), 3);
  });

  it("只点标签不算答了这题", () => {
    const tagged = reply({ answers: [{ ...emptyAnswer("Q2"), tags: ["重要"] }] });
    assert.deepEqual(findGap(weightRound, tagged), { kind: "question", questionId: "Q2", missing: "answer" });
    assert.equal(countAnswered(weightRound, tagged), 0);
  });

  it("只发补充时要写补充，只写空白不算", () => {
    assert.deepEqual(findGap(weightRound, reply({ skipped: true, supplement: " " })), { kind: "skip" });
    assert.equal(findGap(weightRound, reply({ skipped: true, supplement: "先补背景。" })), null);
  });

  it("提示语点出对应的按钮", () => {
    assert.match(gapMessage({ kind: "question", questionId: "Q3", missing: "ask" }), /Q3 点了「有疑问」，还没写想问的/);
    assert.match(gapMessage({ kind: "question", questionId: "Q5", missing: "custom" }), /都不合适，自己写/);
    assert.match(gapMessage({ kind: "question", questionId: "Q2", missing: "answer" }), /还有题目没答：Q2/);
    assert.match(gapMessage({ kind: "skip" }), /这轮还想补充的话/);
  });
});

describe("gapAfter", () => {
  const picked = (questionId: string) => ({ ...emptyAnswer(questionId), optionIds: ["1"] });

  it("从最前面找起，之后接着上次那题往后找，到最后绕回最前面", () => {
    const draft = reply({ answers: [picked("Q3")] });
    assert.deepEqual(gapAfter(weightRound, draft, null), { kind: "question", questionId: "Q2", missing: "answer" });
    assert.deepEqual(gapAfter(weightRound, draft, "Q2"), { kind: "question", questionId: "Q4", missing: "answer" });
    assert.deepEqual(gapAfter(weightRound, draft, "Q4"), { kind: "question", questionId: "Q2", missing: "answer" });
  });

  it("跳过答完的题；上次那题答完了，也从它后面接着找", () => {
    const draft = reply({ answers: [picked("Q2"), { ...emptyAnswer("Q3"), ask: "" }] });
    assert.deepEqual(gapAfter(weightRound, draft, "Q2"), { kind: "question", questionId: "Q3", missing: "ask" });
    assert.deepEqual(gapAfter(weightRound, draft, "Q3"), { kind: "question", questionId: "Q4", missing: "answer" });
  });

  it("都答完时为 null；不认识的题号从最前面找；只发补充时和 findGap 一样", () => {
    const done = reply({ answers: [picked("Q2"), picked("Q3"), picked("Q4")] });
    assert.equal(gapAfter(weightRound, done, "Q3"), null);
    assert.deepEqual(gapAfter(weightRound, reply({}), "Q9"), { kind: "question", questionId: "Q2", missing: "answer" });
    assert.deepEqual(gapAfter(weightRound, reply({ skipped: true }), "Q2"), { kind: "skip" });
  });
});

describe("replyHasContent", () => {
  it("一点没填时为 false，只写了空白也算没填", () => {
    assert.equal(replyHasContent(reply({})), false);
    assert.equal(replyHasContent(reply({ supplement: "  ", answers: [{ ...emptyAnswer("Q2"), note: " " }] })), false);
  });

  it("动过任何一题，或者写了补充，都算填过", () => {
    const touched = [
      { optionIds: ["1"] },
      { mode: "deferred" as const },
      { mode: "custom" as const },
      { verify: "" },
      { tags: ["重要"] },
      { note: "先看数据。" },
    ];
    for (const change of touched) {
      assert.equal(replyHasContent(reply({ answers: [{ ...emptyAnswer("Q2"), ...change }] })), true);
    }
    assert.equal(replyHasContent(reply({ supplement: "补一句。" })), true);
  });
});

describe("answerHasContent", () => {
  it("没动过的题为 false，只写了空白的原因也算没动；点过方案或换过答法就算动过", () => {
    assert.equal(answerHasContent(emptyAnswer("Q2")), false);
    assert.equal(answerHasContent({ ...emptyAnswer("Q2"), note: " " }), false);
    assert.equal(answerHasContent({ ...emptyAnswer("Q2"), optionIds: ["1"] }), true);
    assert.equal(answerHasContent({ ...emptyAnswer("Q2"), mode: "deferred" }), true);
  });
});

describe("isBareDeferred", () => {
  const deferred = { ...emptyAnswer("Q2"), mode: "deferred" as const };

  it("只点着先不定时为 true，原因只写了空白也算", () => {
    assert.equal(isBareDeferred(deferred), true);
    assert.equal(isBareDeferred({ ...deferred, note: "  " }), true);
  });

  it("别的答法，或者先不定上还点了标记、标签、写了原因，都为 false", () => {
    const extras = [{ ask: "为什么？" }, { verify: "" }, { tags: ["重要"] }, { note: "先看数据。" }];
    for (const extra of extras) assert.equal(isBareDeferred({ ...deferred, ...extra }), false);
    assert.equal(isBareDeferred(emptyAnswer("Q2")), false);
    assert.equal(isBareDeferred({ ...emptyAnswer("Q2"), mode: "custom", text: "自己定。" }), false);
  });
});

describe("replyDraftSchema", () => {
  it("拒绝不认识的答法和多出来的字段", () => {
    const valid = reply({ answers: [{ ...emptyAnswer("Q2"), optionIds: ["1"] }] });
    assert.equal(replyDraftSchema.safeParse(valid).success, true);
    const unknownMode = { ...valid, answers: [{ ...emptyAnswer("Q2"), mode: "maybe" }] };
    assert.equal(replyDraftSchema.safeParse(unknownMode).success, false);
    assert.equal(replyDraftSchema.safeParse({ ...valid, extra: true }).success, false);
  });

  it("有疑问和需要实测是标记，不再是答法；标签要合规", () => {
    const valid = reply({ answers: [{ ...emptyAnswer("Q2"), ask: "为什么？", verify: null, tags: ["重要"] }] });
    assert.equal(replyDraftSchema.safeParse(valid).success, true);
    const oldMode = { ...valid, answers: [{ ...emptyAnswer("Q2"), mode: "ask" }] };
    assert.equal(replyDraftSchema.safeParse(oldMode).success, false);
    const badTag = { ...valid, answers: [{ ...emptyAnswer("Q2"), tags: ["有 空格"] }] };
    assert.equal(replyDraftSchema.safeParse(badTag).success, false);
  });
});

describe("answerMessage", () => {
  const draft = reply({ answers: [{ ...emptyAnswer("Q2"), optionIds: ["1"] }] });

  it("开头点明来自选择板，正文是整轮作答，记录说明放在最后", () => {
    const board = parseBoard({ title: "权重同一档", questions: [weightRoundInput.questions[0]] });
    assert.equal(
      answerMessage(board, draft, "【选择板】已记录。"),
      `${ANSWER_HEADING}：权重同一档\n\n${formatReply(board, draft)}\n\n【选择板】已记录。`,
    );
  });

  it("没有标题时用通用的称呼", () => {
    const board = parseBoard({ questions: [weightRoundInput.questions[0]] });
    assert.match(answerMessage(board, draft, "说明"), /^选择板作答：这一轮的选择\n\n/);
  });

  it("按设置自动采纳的作答在标题下交代一句，用户提交的没有", () => {
    const board = parseBoard({ title: "权重同一档", questions: [weightRoundInput.questions[0]] });
    assert.equal(
      answerMessage(board, draft, "【选择板】已记录。", "auto"),
      `${ANSWER_HEADING}：权重同一档\n\n按设置自动采纳建议，没有逐题看过。\n\n${formatReply(board, draft)}\n\n【选择板】已记录。`,
    );
    assert.equal(answerMessage(board, draft, "说明").includes("自动采纳"), false);
  });
});
