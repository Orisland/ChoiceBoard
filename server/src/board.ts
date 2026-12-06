import { z } from "zod";

/** 选择板参数不合法时抛出。消息直接给模型看，方便它改完重发。 */
export class BoardInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BoardInputError";
  }
}

export const MAX_QUESTIONS = 8;
export const MAX_OPTIONS = 6;

/** 记录名会成为 docs/decisions 下的文件名，只收文字、数字、- 和 _。 */
const RECORD_NAME = /^[\p{L}\p{N}][\p{L}\p{N}_-]*$/u;
/** Windows 的设备名，带上标数字的也算。 */
const RESERVED_FILE_NAMES = /^(con|prn|aux|nul|com[\d¹²³]|lpt[\d¹²³])$/i;

const optionSchema = z
  .object({
    id: z.string().trim().min(1, "选项 id 不能为空").max(40, "选项 id 太长"),
    text: z.string().trim().min(1, "选项正文不能为空").max(800, "选项正文太长"),
    label: z.string().trim().min(1, "选项短标题不能为空").max(40, "选项短标题太长").optional(),
  })
  .strict();

const recommendationSchema = z
  .object({
    optionIds: z.array(z.string().trim().min(1)).min(1, "建议至少指向一个选项").max(MAX_OPTIONS),
    note: z.string().trim().min(1, "建议理由不能为空").max(400, "建议理由太长"),
  })
  .strict();

const questionSchema = z
  .object({
    id: z.string().trim().min(1, "题目 id 不能为空").max(20, "题目 id 太长"),
    title: z.string().trim().min(1, "题目不能为空").max(160, "题目太长"),
    detail: z.string().trim().min(1).max(600, "题目说明太长").optional(),
    selection: z.enum(["single", "multiple"]).default("single"),
    options: z.array(optionSchema).min(2, "至少两个方案").max(MAX_OPTIONS, "至多六个方案"),
    recommendation: recommendationSchema.optional(),
  })
  .strict();

export const boardSchema = z
  .object({
    title: z.string().trim().min(1, "标题不能为空").max(80, "标题太长").optional(),
    preamble: z.string().trim().min(1).max(400, "导语太长").optional(),
    record: z
      .string()
      .trim()
      .min(1, "记录名不能为空")
      .max(60, "记录名太长")
      .optional()
      .describe(
        "决策记录名，对应 docs/decisions/<记录名>.md。同一场访谈每轮相同；有对应 ADR 序号时写成 0003-短名。只用对话里已知的信息起名，不必为此去查文件。只用文字、数字、- 和 _。",
      ),
    questions: z.array(questionSchema).min(1, "至少一题").max(MAX_QUESTIONS, "一轮至多八题"),
  })
  .strict();

export type ChoiceOption = z.infer<typeof optionSchema>;
export type ChoiceQuestion = z.infer<typeof questionSchema>;
export type Board = z.infer<typeof boardSchema>;

/**
 * 把模型偶尔写成数字的 id 收成字符串。
 * 只处理有限数字，避免把对象收成无意义的文字。
 */
function relaxIds(input: unknown): unknown {
  if (!input || typeof input !== "object") return input;
  const source = input as { questions?: unknown };
  if (!Array.isArray(source.questions)) return input;
  return {
    ...source,
    questions: source.questions.map((question) => relaxQuestion(question)),
  };
}

function asId(value: unknown): unknown {
  return typeof value === "number" && Number.isFinite(value) ? String(value) : value;
}

function relaxQuestion(question: unknown): unknown {
  if (!question || typeof question !== "object") return question;
  const source = question as {
    id?: unknown;
    options?: unknown;
    recommendation?: { optionIds?: unknown } | null;
  };
  const recommendation = source.recommendation;
  return {
    ...source,
    id: asId(source.id),
    options: Array.isArray(source.options) ? source.options.map((option) => relaxOption(option)) : source.options,
    recommendation:
      recommendation && typeof recommendation === "object"
        ? {
            ...recommendation,
            optionIds: Array.isArray(recommendation.optionIds)
              ? recommendation.optionIds.map((id) => asId(id))
              : recommendation.optionIds,
          }
        : recommendation,
  };
}

function relaxOption(option: unknown): unknown {
  if (!option || typeof option !== "object") return option;
  const source = option as { id?: unknown };
  return { ...source, id: asId(source.id) };
}

function summarize(error: z.ZodError): string {
  const lines = error.issues.slice(0, 4).map((issue) => {
    const path = issue.path.length > 0 ? issue.path.join(".") : "参数";
    return `${path}：${issue.message}`;
  });
  return `选择板参数不符合约定。${lines.join("；")}。`;
}

/** 校验并规范化一轮题目。跨字段问题在这里拒绝，不静默改掉建议。 */
export function parseBoard(input: unknown): Board {
  const parsed = boardSchema.safeParse(relaxIds(input));
  if (!parsed.success) {
    throw new BoardInputError(summarize(parsed.error));
  }
  return checkBoard(parsed.data);
}

function checkRecordName(record: string | undefined): void {
  if (record === undefined) return;
  if (!RECORD_NAME.test(record) || RESERVED_FILE_NAMES.test(record)) {
    throw new BoardInputError(
      `记录名不能当文件名：${record}。只用文字、数字、- 和 _，并以文字或数字开头。`,
    );
  }
}

function checkBoard(board: Board): Board {
  checkRecordName(board.record);
  const questionIds = new Set<string>();
  const questions = board.questions.map((question) => {
    if (questionIds.has(question.id)) {
      throw new BoardInputError(`题目 id 重复：${question.id}`);
    }
    questionIds.add(question.id);
    const optionIds = new Set<string>();
    for (const option of question.options) {
      if (optionIds.has(option.id)) {
        throw new BoardInputError(`${question.id} 的选项 id 重复：${option.id}`);
      }
      optionIds.add(option.id);
    }
    if (!question.recommendation) return question;
    const missing = question.recommendation.optionIds.filter((id) => !optionIds.has(id));
    if (missing.length > 0) {
      throw new BoardInputError(`${question.id} 的建议指向了不存在的选项：${missing.join("、")}`);
    }
    const uniqueIds = [...new Set(question.recommendation.optionIds)];
    if (question.selection === "single" && uniqueIds.length !== 1) {
      throw new BoardInputError(`${question.id} 是单选，建议只能指向一个选项。`);
    }
    return {
      ...question,
      recommendation: { optionIds: uniqueIds, note: question.recommendation.note },
    };
  });
  return { ...board, questions };
}
