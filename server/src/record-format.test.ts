import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseBoard } from "./board.js";
import { weightRound, weightRoundInput } from "./example-board.js";
import {
  localTime,
  recordFiles,
  recordName,
  recordNote,
  recordTarget,
  roundSection,
  verifyItems,
} from "./record-format.js";
import { emptyAnswer, emptyReply, type ReplyDraft } from "./reply.js";

const at = new Date(2026, 10, 7, 9, 5);

function reply(overrides: Partial<ReplyDraft>): ReplyDraft {
  return { ...emptyReply(), ...overrides };
}

describe("记录名与文件", () => {
  it("有记录名用记录名，没有就用当天日期", () => {
    assert.equal(recordName(parseBoard({ ...weightRoundInput, record: "0003-插件加载权重" }), at), "0003-插件加载权重");
    assert.equal(recordName(weightRound, at), "2026-11-07");
    assert.equal(localTime(at), "2026-11-07 09:05");
  });

  it("记录和待验证清单放在 docs/decisions", () => {
    assert.deepEqual(recordFiles("0003-插件加载权重"), {
      log: "docs/decisions/0003-插件加载权重.md",
      verify: "docs/decisions/0003-插件加载权重-待验证.md",
    });
  });
});

describe("roundSection", () => {
  it("列出全部方案、建议、选择和多行原因", () => {
    const text = roundSection(
      weightRound,
      reply({
        answers: [
          { ...emptyAnswer("Q2"), optionIds: ["1"], note: "具体整数不改变规则。\n另见 Q1。" },
          { ...emptyAnswer("Q3"), mode: "custom", text: "等规格草稿再定。" },
          { ...emptyAnswer("Q4"), optionIds: ["1", "2"] },
        ],
        supplement: "这张票不选那个数。",
      }),
      at,
    );
    assert.match(text, /^## 2026-11-07 09:05 · 权重同一档\n\n> 排序规则本身不变。/);
    assert.match(text, /### Q2 - 最低权重和写出来的最小权重算不算同一档\n\n1\. 最低就是规格里的最小整数。/);
    assert.match(text, /\n2\. 没写的插件单独排在任何写出来的权重之后。/);
    assert.match(text, /- 建议：第 1 种\n- 建议理由：用第 1 种。排序仍是一条规则/);
    assert.match(text, /- 选择：第 1 种\n- 原因：具体整数不改变规则。\n {2}另见 Q1。/);
    assert.match(text, /- 选择：自己写的\n- 决定：等规格草稿再定。/);
    assert.match(text, /- 建议：第 1 种、第 2 种/);
    assert.match(text, /\*\*整轮\*\*\n\n- 补充：这张票不选那个数。\n$/);
  });

  it("有疑问、需要实测和标签跟在选择后面，说法和作答一致", () => {
    const text = roundSection(
      weightRound,
      reply({
        answers: [
          { ...emptyAnswer("Q2"), ask: "最小整数是多少？" },
          { ...emptyAnswer("Q3"), optionIds: ["1"], verify: "量一次加载耗时。", tags: ["重要", "回头再看"] },
          { ...emptyAnswer("Q4"), mode: "deferred" },
        ],
      }),
      at,
    );
    assert.match(text, /- 选择：没选\n- 有疑问：最小整数是多少？/);
    assert.match(text, /- 选择：第 1 种\n- 需要实测：量一次加载耗时。\n- 标签：#重要 #回头再看/);
    assert.match(text, /- 选择：先不定\n$/);
    assert.equal(text.includes("**整轮**"), false);
  });

  it("按设置自动采纳的一轮在标题下、导语前交代一句，用户提交的没有", () => {
    const answers = reply({ answers: [{ ...emptyAnswer("Q2"), optionIds: ["1"] }] });
    const text = roundSection(weightRound, answers, at, "auto");
    assert.match(text, /^## 2026-11-07 09:05 · 权重同一档\n\n按设置自动采纳建议，没有逐题看过。\n\n> 排序规则本身不变。/);
    assert.equal(roundSection(weightRound, answers, at).includes("自动采纳"), false);
  });

  it("只发补充时只列题号和题目", () => {
    const text = roundSection(weightRound, reply({ skipped: true, supplement: "先补调查。" }), at);
    assert.match(text, /本轮先不答：\n\n- Q2 - 最低权重和写出来的最小权重算不算同一档\n- Q3 - /);
    assert.equal(text.includes("### Q2"), false);
    assert.match(text, /- 补充：先补调查。/);
  });
});

describe("verifyItems", () => {
  it("每道需要实测的题成一条待勾选项，选了方案的写上暂定第几种", () => {
    const draft = reply({
      answers: [
        { ...emptyAnswer("Q2"), verify: "量一次\n加载耗时。" },
        { ...emptyAnswer("Q3"), optionIds: ["2"], verify: "" },
        { ...emptyAnswer("Q4"), optionIds: ["1"] },
      ],
    });
    assert.deepEqual(verifyItems(weightRound, draft, at), [
      "- [ ] Q2 - 最低权重和写出来的最小权重算不算同一档：量一次 加载耗时。（2026-11-07 09:05）",
      "- [ ] Q3 - 这张票要不要现在定最小整数的具体值（暂定第 2 种）：（没写要验证什么）（2026-11-07 09:05）",
    ]);
  });

  it("自己写的也算暂定；同时有疑问或先不定时不写暂定", () => {
    const draft = reply({
      answers: [
        { ...emptyAnswer("Q2"), mode: "custom", text: "按规格来。", verify: "核对规格。" },
        { ...emptyAnswer("Q3"), optionIds: ["1"], ask: "为什么？", verify: "测一次。" },
        { ...emptyAnswer("Q4"), mode: "deferred", verify: "量一次。" },
      ],
    });
    assert.deepEqual(verifyItems(weightRound, draft, at), [
      "- [ ] Q2 - 最低权重和写出来的最小权重算不算同一档（暂定自己写的决定）：核对规格。（2026-11-07 09:05）",
      "- [ ] Q3 - 这张票要不要现在定最小整数的具体值：测一次。（2026-11-07 09:05）",
      "- [ ] Q4 - 同一档之内还要比较哪些情况：量一次。（2026-11-07 09:05）",
    ]);
  });

  it("只发补充的一轮不产生待验证项", () => {
    const draft = reply({ skipped: true, supplement: "先补调查。", answers: [{ ...emptyAnswer("Q2"), verify: "" }] });
    assert.deepEqual(verifyItems(weightRound, draft, at), []);
  });
});

describe("recordTarget", () => {
  it("有需要实测的题时才带上待验证清单", () => {
    const verifying = reply({ answers: [{ ...emptyAnswer("Q2"), verify: "" }] });
    assert.deepEqual(recordTarget(weightRound, verifying, at), {
      log: "docs/decisions/2026-11-07.md",
      verify: "docs/decisions/2026-11-07-待验证.md",
    });
    assert.equal(recordTarget(weightRound, reply({}), at).verify, null);
  });
});

describe("recordNote", () => {
  it("用户关掉了决策记录时，说明没写、也不用补写", () => {
    assert.equal(recordNote({ status: "off" }), "【选择板】用户在设置里关掉了决策记录，这一轮没有写入，也不用补写。");
  });

  it("写成时说明位置，没写成时请模型补写", () => {
    assert.equal(
      recordNote({ status: "written", log: "docs/decisions/a.md", verify: "docs/decisions/a-待验证.md" }),
      "【选择板】决策记录已追加到 docs/decisions/a.md；需要实测的题已加到 docs/decisions/a-待验证.md。",
    );
    assert.equal(
      recordNote({ status: "unavailable", log: "docs/decisions/a.md", verify: null }),
      "【选择板】决策记录没有写入（宿主没有提供工作区路径）。请把上面的作答追加到 docs/decisions/a.md。",
    );
    assert.match(
      recordNote({ status: "failed", log: "docs/decisions/a.md", verify: null, reason: "EACCES" }),
      /没有写入（EACCES）/,
    );
  });
});
