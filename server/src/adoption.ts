import { z } from "zod";
import { parseBoard, type Board } from "./board.js";
import { isLanguage, type Language } from "./languages.js";
import { emptyAnswer, emptyReply, type ReplyDraft } from "./reply.js";
import type { BoardSettings } from "./settings.js";

/**
 * 打开选择板时，按「自动采纳建议并提交」定下的采纳方式。
 * none：照常等用户答。prefilled：有题没给建议，先替用户选上有建议的题，其余等用户答。
 * paused：每题都有建议，但连续自动交的轮数到了设置里的上限，先替用户选上全部建议，等用户过目后提交；
 * 工具服务同时替用户关掉自动采纳。
 * submitted：每题都有建议，工具服务已按建议作答并交给模型。
 */
export const ADOPTIONS = ["none", "prefilled", "paused", "submitted"] as const;
export type Adoption = (typeof ADOPTIONS)[number];

export function isAdoption(value: unknown): value is Adoption {
  return typeof value === "string" && (ADOPTIONS as readonly string[]).includes(value);
}

/**
 * 设置关着、或整轮一条建议都没有时，照常等用户答。
 * autoRounds 是在这之前已经连续自动交了几轮，用户亲手提交一次、或重新勾上自动采纳就从 0 算起。
 */
export function adoptionFor(board: Board, settings: BoardSettings, autoRounds: number): Adoption {
  if (!settings.autoAdopt) return "none";
  const recommended = board.questions.filter((question) => question.recommendation).length;
  if (recommended === 0) return "none";
  if (recommended < board.questions.length) return "prefilled";
  return autoRounds < settings.autoAdoptLimit ? "submitted" : "paused";
}

/** 按建议拼出整轮作答。没有建议的题留空。 */
export function recommendedDraft(board: Board): ReplyDraft {
  return {
    ...emptyReply(),
    answers: board.questions.map((question) => ({
      ...emptyAnswer(question.id),
      optionIds: [...(question.recommendation?.optionIds ?? [])],
    })),
  };
}

/**
 * 打开选择板的工具结果里交给界面的内容：整轮题目、采纳方式、工具服务的版本号，以及检测到的系统语言。
 * 界面拿版本号认出 Cursor 还在跑旧的工具服务；系统语言在「跟随系统」时用，认不出或旧服务没带时为 null。
 */
export type OpenedBoard = {
  board: Board;
  adoption: Adoption;
  serverVersion: string | null;
  systemLanguage: Language | null;
};

const openedBoardSchema = z
  .object({
    board: z.unknown(),
    adoption: z.enum(ADOPTIONS),
    serverVersion: z.string().optional(),
    systemLanguage: z.string().nullable().optional(),
  })
  .strict();

/**
 * 读打开选择板的工具结果。旧版工具服务只交整轮题目，按 none 处理；没带版本号或系统语言时记为 null。
 * 题目不合规时抛出 BoardInputError。
 */
export function parseOpenedBoard(input: unknown): OpenedBoard {
  const opened = openedBoardSchema.safeParse(input);
  if (!opened.success) {
    return { board: parseBoard(input), adoption: "none", serverVersion: null, systemLanguage: null };
  }
  const { board, adoption, serverVersion = null, systemLanguage } = opened.data;
  return {
    board: parseBoard(board),
    adoption,
    serverVersion,
    systemLanguage: isLanguage(systemLanguage) ? systemLanguage : null,
  };
}
