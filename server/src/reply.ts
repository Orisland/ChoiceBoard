import { z } from "zod";
import { BoardInputError, MAX_OPTIONS, MAX_QUESTIONS, type Board, type ChoiceQuestion } from "./board.js";
import { LABELS } from "./labels.js";
import { formatTags, MAX_TAGS, tagSchema } from "./tags.js";

/** 一题的答法，三种只能选一种：点方案、先不定、自己写。options 表示点选方案，另两种和方案下面最后两个按钮对应。 */
export const ANSWER_MODES = ["options", "deferred", "custom"] as const;
export type AnswerMode = (typeof ANSWER_MODES)[number];

/** 可以叠加在任何答法上的标记，和方案下面前两个按钮对应：有疑问、需要实测。两个也能同时点。 */
export const ANSWER_FLAGS = ["ask", "verify"] as const;
export type AnswerFlag = (typeof ANSWER_FLAGS)[number];

const answerDraftSchema = z
  .object({
    questionId: z.string().min(1).max(20),
    mode: z.enum(ANSWER_MODES),
    optionIds: z.array(z.string().min(1).max(40)).max(MAX_OPTIONS),
    /** custom 时自己写的决定。其余答法不用。 */
    text: z.string().max(4000),
    /** 有疑问：想问的。没点时为 null。 */
    ask: z.string().max(4000).nullable(),
    /** 需要实测：要验证什么，可以空着。没点时为 null。 */
    verify: z.string().max(4000).nullable(),
    /** 这题点上的自定义标签。 */
    tags: z.array(tagSchema).max(MAX_TAGS),
    note: z.string().max(4000),
  })
  .strict();

export const replyDraftSchema = z
  .object({
    answers: z.array(answerDraftSchema).max(MAX_QUESTIONS),
    /** 这轮先不答，只交补充。 */
    skipped: z.boolean(),
    supplement: z.string().max(8000),
  })
  .strict();

export type AnswerDraft = z.infer<typeof answerDraftSchema>;
export type ReplyDraft = z.infer<typeof replyDraftSchema>;

/** 一题缺的东西：custom 是选了自己写却没写决定，ask 是点了有疑问却没写问题，answer 是什么都没答。 */
export type QuestionGap = "answer" | "custom" | "ask";

/** 提交前还缺的东西：某题没答完，或只发补充却什么都没写。 */
export type ReplyGap =
  | { kind: "question"; questionId: string; missing: QuestionGap }
  | { kind: "skip" };

export function isAnswerMode(value: unknown): value is AnswerMode {
  return typeof value === "string" && (ANSWER_MODES as readonly string[]).includes(value);
}

export function isAnswerFlag(value: unknown): value is AnswerFlag {
  return typeof value === "string" && (ANSWER_FLAGS as readonly string[]).includes(value);
}

export function emptyAnswer(questionId: string): AnswerDraft {
  return { questionId, mode: "options", optionIds: [], text: "", ask: null, verify: null, tags: [], note: "" };
}

/** 这题点了哪些标记，按按钮的先后。 */
export function activeFlags(answer: AnswerDraft): AnswerFlag[] {
  return ANSWER_FLAGS.filter((flag) => answer[flag] !== null);
}

export function emptyReply(): ReplyDraft {
  return { answers: [], skipped: false, supplement: "" };
}

export function answerFor(question: ChoiceQuestion, draft: ReplyDraft): AnswerDraft {
  return draft.answers.find((answer) => answer.questionId === question.id) ?? emptyAnswer(question.id);
}

/** 按页面上的先后排好，单选只留一个。不认识的 id 直接丢掉。 */
function selectedIds(question: ChoiceQuestion, answer: AnswerDraft): string[] {
  const order = new Map(question.options.map((option, index) => [option.id, index]));
  const ids = [...new Set(answer.optionIds.filter((id) => order.has(id)))];
  ids.sort((left, right) => (order.get(left) ?? 0) - (order.get(right) ?? 0));
  return question.selection === "single" ? ids.slice(0, 1) : ids;
}

/** 答法本身定下了没有：点了方案、写了自己的决定，或者先不定。标记和标签不算。 */
export function hasChoice(question: ChoiceQuestion, answer: AnswerDraft): boolean {
  switch (answer.mode) {
    case "options":
      return selectedIds(question, answer).length > 0;
    case "custom":
      return answer.text.trim().length > 0;
    case "deferred":
      return true;
  }
}

/**
 * 这题还缺什么，答完时返回 null。选了自己写就要写出决定，点了有疑问就要写出问题；需要实测可以不写验证内容。
 * 有选择或点了标记都算答了这题，只点标签不算。
 */
export function questionGap(question: ChoiceQuestion, answer: AnswerDraft): QuestionGap | null {
  if (answer.mode === "custom" && !answer.text.trim()) return "custom";
  if (answer.ask !== null && !answer.ask.trim()) return "ask";
  return hasChoice(question, answer) || activeFlags(answer).length > 0 ? null : "answer";
}

export function isAnswered(question: ChoiceQuestion, answer: AnswerDraft): boolean {
  return questionGap(question, answer) === null;
}

type QuestionReplyGap = Extract<ReplyGap, { kind: "question" }>;

/** 每道没答完的题和它缺的东西，按题目先后。 */
function questionGaps(board: Board, draft: ReplyDraft): QuestionReplyGap[] {
  return board.questions.flatMap((question) => {
    const missing = questionGap(question, answerFor(question, draft));
    return missing ? [{ kind: "question" as const, questionId: question.id, missing }] : [];
  });
}

export function findGap(board: Board, draft: ReplyDraft): ReplyGap | null {
  if (draft.skipped) {
    return draft.supplement.trim() ? null : { kind: "skip" };
  }
  return questionGaps(board, draft)[0] ?? null;
}

/**
 * 连续指出缺项时的下一个：after 那题后面第一道没答完的，后面没有就绕回最前面；after 为 null 时从最前面找。
 * 只发补充时和 findGap 一样。
 */
export function gapAfter(board: Board, draft: ReplyDraft, after: string | null): ReplyGap | null {
  if (draft.skipped) return findGap(board, draft);
  const order = board.questions.map((question) => question.id);
  const from = after === null ? -1 : order.indexOf(after);
  const gaps = questionGaps(board, draft);
  return gaps.find((gap) => order.indexOf(gap.questionId) > from) ?? gaps[0] ?? null;
}

export function countAnswered(board: Board, draft: ReplyDraft): number {
  return board.questions.filter((question) => isAnswered(question, answerFor(question, draft))).length;
}

/** 这题有没有动过：换过答法，点过方案、标记或标签，或者写了字。只有空白的字不算。 */
export function answerHasContent(answer: AnswerDraft): boolean {
  return (
    answer.mode !== "options" ||
    answer.optionIds.length > 0 ||
    activeFlags(answer).length > 0 ||
    answer.tags.length > 0 ||
    [answer.text, answer.note].some((text) => text.trim() !== "")
  );
}

/** 只点着「这题先不定」，别的都没动：没点标记和标签，补充原因也没写。只有空白的字不算写了。 */
export function isBareDeferred(answer: AnswerDraft): boolean {
  return (
    answer.mode === "deferred" && activeFlags(answer).length === 0 && answer.tags.length === 0 && !answer.note.trim()
  );
}

/** 整轮作答里有没有填过任何东西：哪一题动过，或者写了补充。 */
export function replyHasContent(draft: ReplyDraft): boolean {
  return draft.answers.some(answerHasContent) || draft.supplement.trim() !== "";
}

/** 缺项提示。界面拦下提交和服务端拒收时共用。 */
export function gapMessage(gap: ReplyGap): string {
  if (gap.kind === "skip") {
    return `只发补充时，先在「${LABELS.supplement}」里写点内容。`;
  }
  switch (gap.missing) {
    case "custom":
      return `${gap.questionId} 选了「${LABELS.custom}」，还没写决定。`;
    case "ask":
      return `${gap.questionId} 点了「${LABELS.ask}」，还没写想问的。`;
    case "answer":
      return `还有题目没答：${gap.questionId}。点一个方案，或换一种答法。`;
  }
}

function optionOrdinal(question: ChoiceQuestion, optionId: string): number {
  const index = question.options.findIndex((option) => option.id === optionId);
  if (index < 0) {
    throw new BoardInputError(`${question.id} 的作答指向了不存在的选项：${optionId}`);
  }
  return index + 1;
}

function optionText(question: ChoiceQuestion, optionId: string): string {
  return question.options.find((option) => option.id === optionId)?.text ?? "";
}

/** 只点了有疑问或需要实测、没有选择时，「选择：」后面写的词。 */
export const NO_CHOICE = "没选";

/** 点了需要实测却没写验证什么时，作答和记录里的写法。 */
export const NO_VERIFY_TARGET = "（没写要验证什么）";

/** 「选择：」后面那一段，例如「第 1 种、第 3 种」「自己写的」。只点了标记时是「没选」，什么都没答时是「未作答」。 */
export function choiceSummary(question: ChoiceQuestion, answer: AnswerDraft): string {
  if (!hasChoice(question, answer)) return activeFlags(answer).length > 0 ? NO_CHOICE : "未作答";
  switch (answer.mode) {
    case "options":
      return selectedIds(question, answer)
        .map((id) => `第 ${optionOrdinal(question, id)} 种`)
        .join("、");
    case "custom":
      return "自己写的";
    case "deferred":
      return "先不定";
  }
}

/** 选择行下面跟的原文：选中方案的正文，或用户自己写的决定。 */
function choiceDetail(question: ChoiceQuestion, answer: AnswerDraft): string[] {
  if (!hasChoice(question, answer)) return [];
  switch (answer.mode) {
    case "options": {
      const ids = selectedIds(question, answer);
      if (ids.length === 1) return ids.map((id) => optionText(question, id));
      return ids.map((id) => `第 ${optionOrdinal(question, id)} 种：${optionText(question, id)}`);
    }
    case "custom":
      return [answer.text.trim()];
    case "deferred":
      return [];
  }
}

/** 选择之外随这题带上的一项，例如「有疑问」和用户的问题。 */
export type AnswerExtra = { label: string; text: string };

/** 有疑问、需要实测和标签，按界面上的先后，没点的不列。作答正文和决策记录都按它写，两处说法才一致。 */
export function answerExtras(answer: AnswerDraft): AnswerExtra[] {
  const extras: AnswerExtra[] = [];
  if (answer.ask !== null) extras.push({ label: LABELS.ask, text: answer.ask.trim() });
  if (answer.verify !== null) extras.push({ label: LABELS.verify, text: answer.verify.trim() || NO_VERIFY_TARGET });
  if (answer.tags.length > 0) extras.push({ label: LABELS.tags, text: formatTags(answer.tags) });
  return extras;
}

function questionBlock(question: ChoiceQuestion, draft: ReplyDraft): string {
  const answer = answerFor(question, draft);
  const lines = [
    `${question.id} - ${question.title}`,
    `选择：${choiceSummary(question, answer)}`,
    ...choiceDetail(question, answer),
    ...answerExtras(answer).map(({ label, text }) => `${label}：${text}`),
  ];
  const note = answer.note.trim();
  if (note) lines.push(`原因：${note}`);
  return lines.join("\n");
}

/** 整轮附言：写了补充时接在最后。 */
function roundLines(draft: ReplyDraft): string[] {
  const supplement = draft.supplement.trim();
  return supplement ? [`补充：${supplement}`] : [];
}

/** 把一轮作答收成交给对话的正文。 */
export function formatReply(board: Board, draft: ReplyDraft): string {
  const head = draft.skipped
    ? [`本轮先不答：${board.questions.map((question) => question.id).join("、")}`]
    : board.questions.map((question) => questionBlock(question, draft));
  return [...head, ...roundLines(draft)].join("\n\n");
}

/** 作答消息的开头。规则靠它认出这条用户消息来自选择板。 */
export const ANSWER_HEADING = "选择板作答";

/** 作答由谁交出：user 是用户在选择板里提交，auto 是工具服务按「自动采纳建议并提交」在打开时直接交出。 */
export type ReplySource = "user" | "auto";

/** 自动采纳的一轮，作答开头和决策记录里都写上这句，日后分得清哪些决定不是用户亲自定的。 */
export const AUTO_ADOPT_NOTE = "按设置自动采纳建议，没有逐题看过。";

/** 作答来源要交代的话。用户亲自提交时没有。 */
export function sourceLines(source: ReplySource): string[] {
  return source === "auto" ? [AUTO_ADOPT_NOTE] : [];
}

/** 发进对话的作答消息：开头点明来自选择板，自动采纳的再交代一句，末尾一句说明决策记录的去向。 */
export function answerMessage(board: Board, draft: ReplyDraft, note: string, source: ReplySource = "user"): string {
  const heading = `${ANSWER_HEADING}：${board.title ?? "这一轮的选择"}`;
  return [heading, ...sourceLines(source), formatReply(board, draft), note].join("\n\n");
}
