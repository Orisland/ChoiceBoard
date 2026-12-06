import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { deliverReply, type ReplyTransport } from "./deliver.js";
import { weightRound } from "./example-board.js";
import { emptyAnswer, emptyReply, type ReplyDraft } from "./reply.js";

const at = new Date(2026, 10, 7, 9, 5);
/** 设置里「提交后写进决策记录」开着，大多数用例都是这样。 */
const recordsOn = true;

type FakeTransport = ReplyTransport & { recorded: ReplyDraft[]; sent: string[] };

function transport(overrides: Partial<ReplyTransport> = {}): FakeTransport {
  const recorded: ReplyDraft[] = [];
  const sent: string[] = [];
  return {
    recorded,
    sent,
    record: async (_board, draft) => {
      recorded.push(draft);
      return { status: "accepted", text: "服务端整理的作答" };
    },
    send: async (text) => {
      sent.push(text);
      return true;
    },
    ...overrides,
  };
}

const ready: ReplyDraft = {
  ...emptyReply(),
  supplement: "一起带上。",
  answers: [
    { ...emptyAnswer("Q2"), optionIds: ["1"] },
    { ...emptyAnswer("Q3"), mode: "deferred" },
    { ...emptyAnswer("Q4"), optionIds: ["1", "2"], note: "第 3 种先不写。" },
  ],
};

describe("deliverReply", () => {
  it("有题没答时既不交给工具服务也不发送", async () => {
    const sink = transport();
    const result = await deliverReply(weightRound, emptyReply(), sink, at, recordsOn);
    assert.deepEqual(result, { status: "incomplete", gap: { kind: "question", questionId: "Q2", missing: "answer" } });
    assert.deepEqual(sink.recorded, []);
    assert.deepEqual(sink.sent, []);
  });

  it("工具服务收下后，把它整理的消息原样发进对话", async () => {
    const sink = transport();
    const result = await deliverReply(weightRound, ready, sink, at, recordsOn);
    assert.deepEqual(result, { status: "sent", text: "服务端整理的作答" });
    assert.deepEqual(sink.recorded, [ready]);
    assert.deepEqual(sink.sent, ["服务端整理的作答"]);
  });

  it("工具服务拒收时不发送，带回原因让用户改", async () => {
    const sink = transport({ record: async () => ({ status: "refused", message: "Q2 还没选。" }) });
    const result = await deliverReply(weightRound, ready, sink, at, recordsOn);
    assert.deepEqual(result, { status: "refused", message: "Q2 还没选。" });
    assert.deepEqual(sink.sent, []);
  });

  it("工具服务没回应时在本地整理同样的消息，并请模型补写记录", async () => {
    const sink = transport({
      record: async () => {
        throw new Error("连接已断开");
      },
    });
    const result = await deliverReply(weightRound, ready, sink, at, recordsOn);
    assert.equal(result.status, "sent");
    const text = sink.sent[0] ?? "";
    assert.match(text, /^选择板作答：权重同一档\n\nQ2 - /);
    assert.match(text, /补充：一起带上。/);
    assert.match(text, /【选择板】决策记录没有写入（选择板的工具服务没有回应）。请把上面的作答追加到 docs\/decisions\/2026-11-07\.md。$/);
  });

  it("工具服务没回应、用户又关掉了决策记录时，告诉模型不用补写", async () => {
    const sink = transport({
      record: async () => {
        throw new Error("连接已断开");
      },
    });
    await deliverReply(weightRound, ready, sink, at, false);
    assert.match(sink.sent[0] ?? "", /【选择板】用户在设置里关掉了决策记录，这一轮没有写入，也不用补写。$/);
  });

  it("发不出去时返回可复制的正文", async () => {
    const refusing = await deliverReply(weightRound, ready, transport({ send: async () => false }), at, recordsOn);
    assert.deepEqual(refusing, { status: "unsent", text: "服务端整理的作答" });
    const throwing = transport({
      send: async () => {
        throw new Error("宿主不支持");
      },
    });
    assert.deepEqual(await deliverReply(weightRound, ready, throwing, at, recordsOn), {
      status: "unsent",
      text: "服务端整理的作答",
    });
  });
});
