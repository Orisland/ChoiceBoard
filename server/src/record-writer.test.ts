import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { parseBoard } from "./board.js";
import { weightRoundInput } from "./example-board.js";
import { writeDecisionRecord } from "./record-writer.js";
import { emptyAnswer, emptyReply, type ReplyDraft } from "./reply.js";

const board = parseBoard({ ...weightRoundInput, record: "0003-插件加载权重" });
const at = new Date(2026, 10, 7, 9, 5);

function reply(overrides: Partial<ReplyDraft>): ReplyDraft {
  return { ...emptyReply(), ...overrides };
}

const plain = reply({
  answers: [
    { ...emptyAnswer("Q2"), optionIds: ["1"] },
    { ...emptyAnswer("Q3"), optionIds: ["1"] },
    { ...emptyAnswer("Q4"), optionIds: ["1"] },
  ],
});

const withVerify = reply({
  answers: [
    { ...emptyAnswer("Q2"), verify: "量一次加载耗时。" },
    { ...emptyAnswer("Q3"), optionIds: ["1"] },
    { ...emptyAnswer("Q4"), optionIds: ["1"] },
  ],
});

describe("writeDecisionRecord", () => {
  let root = "";

  before(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), "choice-board-record-"));
  });

  after(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  it("第一轮带表头建文件，之后的轮次空一行接在后面", async () => {
    const first = await writeDecisionRecord(root, board, plain, at);
    assert.deepEqual(first, { status: "written", log: "docs/decisions/0003-插件加载权重.md", verify: null });
    await writeDecisionRecord(root, board, plain, new Date(2026, 10, 7, 9, 30));
    const text = await fs.readFile(path.join(root, first.log), "utf8");
    assert.match(text, /^# 决策记录：0003-插件加载权重\n\n选择板每次提交后自动追加。/);
    assert.equal(text.match(/^## /gm)?.length, 2);
    assert.match(text, /- 选择：第 1 种\n\n## 2026-11-07 09:30 · 权重同一档/);
    await assert.rejects(fs.access(path.join(root, "docs/decisions/0003-插件加载权重-待验证.md")));
  });

  it("有需要实测的题时另建待验证清单，后续条目紧接着追加", async () => {
    const first = await writeDecisionRecord(root, board, withVerify, at);
    assert.equal(first.verify, "docs/decisions/0003-插件加载权重-待验证.md");
    await writeDecisionRecord(root, board, withVerify, new Date(2026, 10, 7, 10, 0));
    const text = await fs.readFile(path.join(root, first.verify ?? ""), "utf8");
    assert.match(text, /^# 待验证：0003-插件加载权重\n/);
    assert.match(text, /量一次加载耗时。（2026-11-07 09:05）\n- \[ \] Q2 - .+（2026-11-07 10:00）\n$/);
  });

  it("按设置自动采纳的一轮，记录里在标题下交代一句", async () => {
    const adopted = parseBoard({ ...weightRoundInput, record: "自动采纳" });
    const outcome = await writeDecisionRecord(root, adopted, plain, at, "auto");
    const text = await fs.readFile(path.join(root, outcome.log), "utf8");
    assert.match(text, /\n## 2026-11-07 09:05 · 权重同一档\n\n按设置自动采纳建议，没有逐题看过。\n\n/);
  });

  it("没有工作区路径时不写文件，只报告该写到哪", async () => {
    const outcome = await writeDecisionRecord(null, board, withVerify, at);
    assert.deepEqual(outcome, {
      status: "unavailable",
      log: "docs/decisions/0003-插件加载权重.md",
      verify: "docs/decisions/0003-插件加载权重-待验证.md",
    });
  });

  it("写失败时不抛错，带回原因", async () => {
    const blocker = path.join(root, "不是目录");
    await fs.writeFile(blocker, "");
    const outcome = await writeDecisionRecord(blocker, board, plain, at);
    assert.equal(outcome.status, "failed");
  });
});
