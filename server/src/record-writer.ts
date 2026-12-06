import fs from "node:fs/promises";
import path from "node:path";
import type { Board } from "./board.js";
import {
  logHeader,
  recordName,
  recordTarget,
  roundSection,
  verifyHeader,
  verifyItems,
  type RecordWriteOutcome,
} from "./record-format.js";
import type { ReplyDraft, ReplySource } from "./reply.js";

function isAlreadyThere(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "EEXIST";
}

/** 文件不存在时连表头一起建；已存在就接在末尾。gap 是和上一段之间的分隔。 */
async function appendBlock(file: string, header: string, block: string, gap: string): Promise<void> {
  try {
    await fs.writeFile(file, `${header}\n${block}`, { encoding: "utf8", flag: "wx" });
  } catch (error) {
    if (!isAlreadyThere(error)) throw error;
    await fs.appendFile(file, `${gap}${block}`, "utf8");
  }
}

/**
 * 把这一轮追加进 docs/decisions。拿不到工作区或写失败时不抛错，
 * 交给调用方告诉模型去补写。source 标明这一轮是用户提交的，还是按设置自动采纳的。
 */
export async function writeDecisionRecord(
  root: string | null,
  board: Board,
  draft: ReplyDraft,
  at: Date,
  source: ReplySource = "user",
): Promise<RecordWriteOutcome> {
  const target = recordTarget(board, draft, at);
  if (!root) return { status: "unavailable", ...target };
  const name = recordName(board, at);
  try {
    await fs.mkdir(path.join(root, path.dirname(target.log)), { recursive: true });
    await appendBlock(path.join(root, target.log), logHeader(name), roundSection(board, draft, at, source), "\n");
    if (target.verify) {
      const items = verifyItems(board, draft, at);
      await appendBlock(path.join(root, target.verify), verifyHeader(name), `${items.join("\n")}\n`, "");
    }
    return { status: "written", ...target };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error(`choice-board: 决策记录没写成 ${reason}`);
    return { status: "failed", ...target, reason };
  }
}
