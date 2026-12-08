import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { adoptionFor, recommendedDraft, type OpenedBoard } from "./adoption.js";
import { BoardInputError, boardSchema, parseBoard, type Board } from "./board.js";
import { LABELS } from "./labels.js";
import { recordNote, type RecordOutcome } from "./record-format.js";
import { writeDecisionRecord } from "./record-writer.js";
import {
  ANSWER_HEADING,
  answerMessage,
  findGap,
  replyDraftSchema,
  type ReplyDraft,
  type ReplySource,
} from "./reply.js";
import { settingsPatchSchema, type BoardSettings } from "./settings.js";
import { defaultSettingsPath, readSettings, updateSettings } from "./settings-store.js";
import { detectSystemLanguage } from "./system-language.js";
import { PRESENT_TOOL_NAME, RECORD_TOOL_NAME, SETTINGS_TOOL_NAME } from "./tool-names.js";
import { VERSION } from "./version.js";
import { askWorkspaceRoot } from "./workspace-root.js";

export const BOARD_RESOURCE_URI = "ui://choice-board/board.html";

const recordSchema = z
  .object({
    /** 界面手上的整轮题目。服务端重新校验，不信任界面传来的结构。 */
    board: z.unknown(),
    draft: replyDraftSchema,
  })
  .strict();

type RecordArgs = z.infer<typeof recordSchema>;

const settingsToolSchema = z
  .object({
    /** 带上时先改设置再返回；不带时只读。 */
    update: settingsPatchSchema.optional(),
  })
  .strict();

type SettingsArgs = z.infer<typeof settingsToolSchema>;

export type ServerOptions = {
  htmlPath?: string;
  /** 决策记录上的时间，测试时可以固定。 */
  now?: () => Date;
  /** 设置文件的位置，测试时指到临时目录。 */
  settingsPath?: string;
};

const FALLBACK_HTML = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>选择板</title><p>选择板界面还没有构建。在 server 目录运行 npm run build。</p>`;

/** 按设置自动采纳后，工具结果的开头。规则靠它认出这一轮不用等用户。 */
const ADOPTED_HEADING = "选择板已按用户的设置自动采纳建议";

/** 作答没答完时，记录工具兜底的拒收说明。界面正常会先拦下，这句一般不会出现。 */
const INCOMPLETE_NOTICE = "作答还没答完，请在选择板里补齐后再提交。";

const SERVER_INSTRUCTIONS = [
  "每一轮要用户在方案里拍板时，都调用 present_choice_board，包括刚收到作答、要问下一轮的时候。已打开的会话同样如此。",
  `调用后立即结束本轮，等用户在选择板里提交。作答会作为用户的下一条消息发来，开头是「${ANSWER_HEADING}」。`,
  `例外：用户在设置里开了「${LABELS.autoAdopt}」、且每题都有建议时，工具直接返回按建议作答的结果，开头是「${ADOPTED_HEADING}」。这时不结束本轮，照作答继续。`,
  "连续自动交到用户设置的轮数上限后，工具照常返回「选择板已打开」，照常结束本轮等用户。",
  "按每题的「选择」和「原因」继续。「选择」可能是第几种、自己写的、先不定，或只点了标记时的「没选」；「先不定」留到以后。",
  "带「有疑问」的题不管选了什么都先不算：先回答疑问，想清楚方案是否合理，再把这题重新问一次。",
  "带「需要实测」的题：选了方案或自己写的算暂定，照它安排验证，结果支持就定下，不支持就带着结果再问；没选或先不定时先验证再问。验证完在 <记录名>-待验证.md 里把这一项打勾，写上结果和日期。",
  "「标签」是用户自己加的记号，当作用户对这题的态度参考，例如标了重要就多核对一遍，但不改变选择。",
  "「本轮先不答」表示用户只交了补充，先处理补充再重新问这一轮；补充里改了先前的决定时，以新决定为准，更新受影响的结论。",
  "同一场访谈每轮传同一个 record，作答会追加到工作区的 docs/decisions/<record>.md。",
  "用户在设置里关掉决策记录时不写，作答末尾「【选择板】」那句会说明，这时也不要自己补写。",
].join("");

const PRESENT_DESCRIPTION = [
  "打开嵌在对话里的选择板，让用户点选这一轮的方案，并写下原因或补充。",
  "每次要用户拍板都调用，包括刚收到选择板作答、准备问下一轮的时候。已打开的会话也调用，不必等用户再点技能。",
  "方案里要写的事实在起草前查好。调用前先在正文写一两句这一轮的结论或进展，题目和方案只放进这次调用。",
  "一次调用放进这一轮的全部问题。工具立即返回「选择板已打开」，返回后结束本轮，正文里不要再写一遍题目。",
  `用户提交后，作答作为用户的下一条消息发来，开头是「${ANSWER_HEADING}」。`,
  `例外：用户在设置里开了「${LABELS.autoAdopt}」、且每题都有建议时，工具直接返回按建议作答的结果，开头是「${ADOPTED_HEADING}」，这时不结束本轮，照作答继续；连续自动交到用户设置的轮数上限后，照常返回「选择板已打开」。`,
  "每题的「选择」可能是第几种、自己写的、先不定，或只点了标记时的「没选」；下面可能跟着「有疑问」「需要实测」「标签」几行。整轮可能是「本轮先不答」，或带「补充」。",
  "record 是决策记录名：同一场访谈每轮相同，有 ADR 序号时写成 0003-短名；只用对话里已知的信息起名，不必为此去查文件；省略时记到当天日期的文件。",
  "selection 省略时视为 single。选项 id 用 \"1\"、\"2\"。",
  "recommendation.optionIds 必须是这些 id；单选的建议只放一个 id。",
].join("");

export function defaultHtmlPath(): string {
  return path.join(path.dirname(fileURLToPath(import.meta.url)), "choice-board.html");
}

async function readBoardHtml(htmlPath: string): Promise<string> {
  try {
    return await fs.readFile(htmlPath, "utf8");
  } catch (error) {
    console.error(`choice-board: 读不到界面文件 ${htmlPath}`, error);
    return FALLBACK_HTML;
  }
}

/** 打开后给模型的说明：结束本轮，等作答作为下一条消息发来。 */
export function openedMessage(board: Board): string {
  const ids = board.questions.map((question) => question.id).join("、");
  return `选择板已打开：${ids}。现在结束本轮，正文里不要再写这些题。用户提交后，作答会作为用户的下一条消息发来，开头是「${ANSWER_HEADING}」。`;
}

/** 按设置自动采纳后给模型的说明：不结束本轮，照后面的作答继续。 */
export function adoptedMessage(board: Board, answer: string): string {
  const ids = board.questions.map((question) => question.id).join("、");
  return `${ADOPTED_HEADING}：${ids}。不要结束本轮，按下面的作答直接继续。\n\n${answer}`;
}

/** 按设置写决策记录：用户关掉了决策记录时不写，也不去向宿主要工作区路径。 */
async function recordRound(
  server: McpServer,
  settings: BoardSettings,
  board: Board,
  draft: ReplyDraft,
  at: Date,
  source: ReplySource = "user",
): Promise<RecordOutcome> {
  if (!settings.writeRecords) return { status: "off" };
  return writeDecisionRecord(await askWorkspaceRoot(server.server), board, draft, at, source);
}

/** 按建议作答：按设置写决策记录，再整理交给模型的文字。 */
async function submitAdopted(server: McpServer, settings: BoardSettings, board: Board, at: Date): Promise<string> {
  const draft = recommendedDraft(board);
  const outcome = await recordRound(server, settings, board, draft, at, "auto");
  return adoptedMessage(board, answerMessage(board, draft, recordNote(outcome), "auto"));
}

/**
 * 连续按设置自动交了几轮。用户在选择板里亲手提交一次、或在设置里重新勾上自动采纳，就从 0 重新算。
 * 只记在这个工具服务进程里，Cursor 重新加载窗口后也从 0 算起。
 */
type AutoRounds = { count: number };

/**
 * 连续自动交到上限、这块先停下时，替用户关掉「自动采纳建议并提交」并存进设置文件，要再用得重新勾上。
 * 写不进去时照样停下；开关还开着，轮数也还在上限，下一块会再关一次。
 */
async function switchOffAutoAdopt(settingsPath: string): Promise<void> {
  try {
    await updateSettings(settingsPath, { autoAdopt: false });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error(`choice-board: 自动采纳没能关掉 ${reason}`);
  }
}

/**
 * 打开选择板：校验题目，按设置定下采纳方式后立即返回，界面从返回结果里拿到题目和采纳方式。
 * 开了自动采纳、每题都有建议、连续自动交的轮数也没到上限时，当场按建议作答，按设置追加决策记录；
 * 到了上限时先停下，并替用户关掉自动采纳。两种情况都会写文件，所以不标只读。
 */
function registerPresentTool(server: McpServer, settingsPath: string, now: () => Date, autoRounds: AutoRounds): void {
  registerAppTool(
    server,
    PRESENT_TOOL_NAME,
    {
      title: "打开选择板",
      description: PRESENT_DESCRIPTION,
      inputSchema: boardSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: false,
        idempotentHint: false,
      },
      _meta: {
        ui: { resourceUri: BOARD_RESOURCE_URI },
      },
    },
    async (args: unknown) => {
      let board: Board;
      try {
        board = parseBoard(args);
      } catch (error) {
        const message = error instanceof BoardInputError ? error.message : "选择板参数无法读取。";
        console.error(`choice-board: ${message}`);
        return { isError: true, content: [{ type: "text" as const, text: message }] };
      }
      const settings = await readSettings(settingsPath);
      const adoption = adoptionFor(board, settings, autoRounds.count);
      if (adoption === "paused") await switchOffAutoAdopt(settingsPath);
      if (adoption === "submitted") autoRounds.count += 1;
      const text = adoption === "submitted" ? await submitAdopted(server, settings, board, now()) : openedMessage(board);
      const systemLanguage = await detectSystemLanguage();
      const opened: OpenedBoard = { board, adoption, serverVersion: VERSION, systemLanguage };
      return { content: [{ type: "text" as const, text }], structuredContent: opened };
    },
  );
}

type RecordResult = { accepted: true; text: string } | { accepted: false; message: string };

function recordResult(result: RecordResult) {
  const text = result.accepted ? result.text : result.message;
  return { content: [{ type: "text" as const, text }], structuredContent: result };
}

/**
 * 界面专用：检查作答、按设置写决策记录，并返回要发进对话的作答消息。
 * 发消息由界面负责，只有界面能请宿主把一段话作为用户消息提交。
 * 收下的都是用户亲手提交的，连续自动交的轮数从 0 重新算。
 */
function registerRecordTool(server: McpServer, settingsPath: string, now: () => Date, autoRounds: AutoRounds): void {
  registerAppTool(
    server,
    RECORD_TOOL_NAME,
    {
      title: "记录选择板作答",
      description: "只由选择板界面调用：检查作答、按设置追加决策记录，返回要发进对话的作答消息。",
      inputSchema: recordSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: false,
        idempotentHint: false,
      },
      _meta: {
        ui: { resourceUri: BOARD_RESOURCE_URI, visibility: ["app"] },
      },
    },
    async (args: RecordArgs) => {
      let board: Board;
      try {
        board = parseBoard(args.board);
      } catch (error) {
        const message = error instanceof BoardInputError ? error.message : "题目无法读取。";
        return recordResult({ accepted: false, message });
      }
      const gap = findGap(board, args.draft);
      if (gap) return recordResult({ accepted: false, message: INCOMPLETE_NOTICE });
      autoRounds.count = 0;
      const outcome = await recordRound(server, await readSettings(settingsPath), board, args.draft, now());
      return recordResult({ accepted: true, text: answerMessage(board, args.draft, recordNote(outcome)) });
    },
  );
}

/**
 * 界面专用：读选择板设置；带 update 时先改再返回。设置写不进去时返回错误，界面会提示只在本块生效。
 * 用户重新勾上自动采纳时，连续自动交的轮数从 0 算起，免得刚勾上就因为到了上限又被关掉。
 */
function registerSettingsTool(server: McpServer, settingsPath: string, autoRounds: AutoRounds): void {
  registerAppTool(
    server,
    SETTINGS_TOOL_NAME,
    {
      title: "选择板设置",
      description: "只由选择板界面调用：读取选择板设置；带 update 时先改再返回。",
      inputSchema: settingsToolSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: false,
        idempotentHint: true,
      },
      _meta: {
        ui: { resourceUri: BOARD_RESOURCE_URI, visibility: ["app"] },
      },
    },
    async (args: SettingsArgs) => {
      try {
        const settings = args.update ? await updateSettings(settingsPath, args.update) : await readSettings(settingsPath);
        if (args.update?.autoAdopt === true) autoRounds.count = 0;
        return { content: [{ type: "text" as const, text: JSON.stringify(settings) }], structuredContent: settings };
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        console.error(`choice-board: 设置没能保存 ${reason}`);
        return { isError: true, content: [{ type: "text" as const, text: `设置没能保存：${reason}` }] };
      }
    },
  );
}

function registerBoardResource(server: McpServer, htmlPath: string): void {
  registerAppResource(
    server,
    "选择板界面",
    BOARD_RESOURCE_URI,
    { _meta: { ui: { prefersBorder: true } } },
    async () => {
      const html = await readBoardHtml(htmlPath);
      return {
        contents: [{ uri: BOARD_RESOURCE_URI, mimeType: RESOURCE_MIME_TYPE, text: html }],
      };
    },
  );
}

/** 注册选择板工具和它的界面。 */
export function createServer(options: ServerOptions = {}): McpServer {
  const { htmlPath = defaultHtmlPath(), now = () => new Date(), settingsPath = defaultSettingsPath() } = options;
  const server = new McpServer(
    { name: "choice-board", version: VERSION },
    { instructions: SERVER_INSTRUCTIONS },
  );
  const autoRounds: AutoRounds = { count: 0 };
  registerPresentTool(server, settingsPath, now, autoRounds);
  registerRecordTool(server, settingsPath, now, autoRounds);
  registerSettingsTool(server, settingsPath, autoRounds);
  registerBoardResource(server, htmlPath);
  return server;
}
