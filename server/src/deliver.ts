import type { Board } from "./board.js";
import { recordNote, recordTarget, type RecordOutcome } from "./record-format.js";
import { answerMessage, findGap, type ReplyDraft, type ReplyGap } from "./reply.js";

/** 工具服务对一次提交的回应。unreachable 表示服务不在、或还是不认识这次请求的旧版本。 */
export type RecordReply =
  | { status: "accepted"; text: string }
  | { status: "refused"; message: string }
  | { status: "unreachable" };

export type ReplyTransport = {
  /** 交给工具服务检查作答、写决策记录，并取回要发进对话的作答消息。 */
  record(board: Board, draft: ReplyDraft): Promise<RecordReply>;
  /** 把作答消息作为用户消息发进对话。返回 false 表示宿主没收下。 */
  send(text: string): Promise<boolean>;
};

export type DeliverResult =
  | { status: "incomplete"; gap: ReplyGap }
  | { status: "refused"; message: string }
  | { status: "sent"; text: string }
  | { status: "unsent"; text: string };

const UNREACHABLE_REASON = "选择板的工具服务没有回应";

/**
 * 工具服务不可用时，在界面里整理同样的作答消息。
 * writeRecords 是这块选择板眼下的设置：开着时请模型自己补写决策记录，关着时告诉它不用补写。
 */
export function localAnswerMessage(board: Board, draft: ReplyDraft, at: Date, writeRecords: boolean): string {
  const outcome: RecordOutcome = writeRecords
    ? { status: "failed", reason: UNREACHABLE_REASON, ...recordTarget(board, draft, at) }
    : { status: "off" };
  return answerMessage(board, draft, recordNote(outcome));
}

async function recordSafely(transport: ReplyTransport, board: Board, draft: ReplyDraft): Promise<RecordReply> {
  try {
    return await transport.record(board, draft);
  } catch {
    return { status: "unreachable" };
  }
}

async function sendSafely(transport: ReplyTransport, text: string): Promise<boolean> {
  try {
    return await transport.send(text);
  } catch {
    return false;
  }
}

/**
 * 提交一轮作答：先查缺项，再交工具服务写记录并取回消息，最后作为用户消息发进对话。
 * 发不出去时把文字交回调用方，留给用户复制。writeRecords 只在工具服务不可用、要在界面里整理消息时用到。
 */
export async function deliverReply(
  board: Board,
  draft: ReplyDraft,
  transport: ReplyTransport,
  at: Date,
  writeRecords: boolean,
): Promise<DeliverResult> {
  const gap = findGap(board, draft);
  if (gap) return { status: "incomplete", gap };
  const recorded = await recordSafely(transport, board, draft);
  if (recorded.status === "refused") return recorded;
  const text = recorded.status === "accepted" ? recorded.text : localAnswerMessage(board, draft, at, writeRecords);
  return (await sendSafely(transport, text)) ? { status: "sent", text } : { status: "unsent", text };
}
