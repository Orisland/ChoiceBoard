import type { Board, ChoiceQuestion } from "./board.js";
import {
  answerExtras,
  answerFor,
  choiceSummary,
  hasChoice,
  NO_VERIFY_TARGET,
  sourceLines,
  type AnswerDraft,
  type ReplyDraft,
  type ReplySource,
} from "./reply.js";

/** 决策记录相对工作区根目录的位置。 */
export const DECISIONS_DIR = "docs/decisions";

export type RecordFiles = {
  /** 每轮追加的完整记录 */
  log: string;
  /** 「需要实测」的勾选清单，有这类题时才创建 */
  verify: string;
};

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function localDate(at: Date): string {
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
}

export function localTime(at: Date): string {
  return `${localDate(at)} ${pad(at.getHours())}:${pad(at.getMinutes())}`;
}

/** 模型给了记录名就用它，没给就记到当天日期的文件。 */
export function recordName(board: Board, at: Date): string {
  return board.record ?? localDate(at);
}

export function recordFiles(name: string): RecordFiles {
  return {
    log: `${DECISIONS_DIR}/${name}.md`,
    verify: `${DECISIONS_DIR}/${name}-待验证.md`,
  };
}

/** 这一轮要写的文件，路径相对工作区根目录。verify 为 null 表示这轮没有需要实测的题。 */
export type RecordTarget = { log: string; verify: string | null };

/** 动手写决策记录的结果：写成了、拿不到工作区，或写失败。 */
export type RecordWriteOutcome =
  | ({ status: "written" } & RecordTarget)
  | ({ status: "unavailable" } & RecordTarget)
  | ({ status: "failed"; reason: string } & RecordTarget);

/** 这一轮的记录去向。off：用户在设置里关掉了决策记录，没写，也不该补写。 */
export type RecordOutcome = RecordWriteOutcome | { status: "off" };

export function recordTarget(board: Board, draft: ReplyDraft, at: Date): RecordTarget {
  const files = recordFiles(recordName(board, at));
  return { log: files.log, verify: verifyItems(board, draft, at).length > 0 ? files.verify : null };
}

/** 告诉模型记录写到了哪里；没写成时请它自己补，用户关掉了决策记录时请它别补。 */
export function recordNote(outcome: RecordOutcome): string {
  if (outcome.status === "off") return "【选择板】用户在设置里关掉了决策记录，这一轮没有写入，也不用补写。";
  if (outcome.status === "written") {
    const verify = outcome.verify ? `；需要实测的题已加到 ${outcome.verify}` : "";
    return `【选择板】决策记录已追加到 ${outcome.log}${verify}。`;
  }
  const why = outcome.status === "unavailable" ? "宿主没有提供工作区路径" : outcome.reason;
  const verify = outcome.verify ? `；需要实测的题另记到 ${outcome.verify}` : "";
  return `【选择板】决策记录没有写入（${why}）。请把上面的作答追加到 ${outcome.log}${verify}。`;
}

export function logHeader(name: string): string {
  return `# 决策记录：${name}\n\n选择板每次提交后自动追加。改先前的决定以后面的记录为准。\n`;
}

export function verifyHeader(name: string): string {
  return `# 待验证：${name}\n\n需要实测才能定的题。验证完打勾，在这一项末尾写上结果和日期。\n`;
}

/** 列表项里的多行文字要缩进，才能留在同一项里。 */
function item(label: string, text: string): string {
  return `- ${label}：${text.trim().replace(/\r?\n/g, "\n  ")}`;
}

/** 选择之外还要留下的原话：自己写的决定，以及有疑问、需要实测和标签。 */
function answerItems(answer: AnswerDraft): string[] {
  const decision = answer.mode === "custom" ? answer.text.trim() : "";
  return [
    ...(decision ? [item("决定", decision)] : []),
    ...answerExtras(answer).map(({ label, text }) => item(label, text)),
  ];
}

function ordinals(question: ChoiceQuestion, optionIds: readonly string[]): string {
  return optionIds
    .map((id) => question.options.findIndex((option) => option.id === id) + 1)
    .filter((ordinal) => ordinal > 0)
    .map((ordinal) => `第 ${ordinal} 种`)
    .join("、");
}

/** 一题：全部方案、建议、选择和原因。方案全列出来，日后写 ADR 时能看到当时比过什么。 */
function questionSection(question: ChoiceQuestion, draft: ReplyDraft): string {
  const answer = answerFor(question, draft);
  const lines = [`### ${question.id} - ${question.title}`, ""];
  if (question.detail) lines.push(question.detail, "");
  question.options.forEach((option, index) => {
    const label = option.label ? `${option.label}：` : "";
    lines.push(`${index + 1}. ${label}${option.text.replace(/\r?\n/g, "\n   ")}`);
  });
  lines.push("");
  if (question.recommendation) {
    const { optionIds, note } = question.recommendation;
    lines.push(item("建议", ordinals(question, optionIds)), item("建议理由", note));
  }
  lines.push(item("选择", choiceSummary(question, answer)), ...answerItems(answer));
  if (answer.note.trim()) lines.push(item("原因", answer.note));
  return lines.join("\n");
}

function quote(text: string): string {
  return text
    .trim()
    .split(/\r?\n/)
    .map((line) => `> ${line}`)
    .join("\n");
}

function roundItems(draft: ReplyDraft): string[] {
  return draft.supplement.trim() ? [item("补充", draft.supplement)] : [];
}

/** 一轮在决策记录里的一节，以空行结尾，便于直接接在上一节后面。自动采纳的一轮在标题下交代一句。 */
export function roundSection(board: Board, draft: ReplyDraft, at: Date, source: ReplySource = "user"): string {
  const lines = [`## ${localTime(at)} · ${board.title ?? "这一轮的选择"}`, ""];
  for (const line of sourceLines(source)) lines.push(line, "");
  if (board.preamble) lines.push(quote(board.preamble), "");
  if (draft.skipped) {
    lines.push("本轮先不答：", "", ...board.questions.map((question) => `- ${question.id} - ${question.title}`), "");
  } else {
    for (const question of board.questions) lines.push(questionSection(question, draft), "");
  }
  const round = roundItems(draft);
  if (round.length > 0) lines.push("**整轮**", "", ...round, "");
  return lines.join("\n");
}

/**
 * 待验证清单里交代暂定的选择，验证完照它定下或推翻。
 * 同时有疑问时这题整个要重问，不算暂定；没选或先不定时没有可暂定的。
 */
function tentativeNote(question: ChoiceQuestion, answer: AnswerDraft): string {
  if (answer.ask !== null || !hasChoice(question, answer)) return "";
  switch (answer.mode) {
    case "options":
      return `（暂定${choiceSummary(question, answer)}）`;
    case "custom":
      return "（暂定自己写的决定）";
    case "deferred":
      return "";
  }
}

/** 「需要实测」的题，各成一条待勾选的清单项。有暂定的选择时写在题目后面。 */
export function verifyItems(board: Board, draft: ReplyDraft, at: Date): string[] {
  if (draft.skipped) return [];
  return board.questions.flatMap((question) => {
    const answer = answerFor(question, draft);
    if (answer.verify === null) return [];
    const target = answer.verify.trim().replace(/\r?\n/g, " ") || NO_VERIFY_TARGET;
    return [`- [ ] ${question.id} - ${question.title}${tentativeNote(question, answer)}：${target}（${localTime(at)}）`];
  });
}
