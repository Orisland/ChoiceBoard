import {
  App,
  applyDocumentTheme,
  applyHostFonts,
  applyHostStyleVariables,
  type McpUiHostContext,
} from "@modelcontextprotocol/ext-apps";
import { isAdoption, parseOpenedBoard, type Adoption, type OpenedBoard } from "../src/adoption.js";
import { parseBoard, type Board } from "../src/board.js";
import { deliverReply, type DeliverResult, type RecordReply, type ReplyTransport } from "../src/deliver.js";
import { weightRound } from "../src/example-board.js";
import { formatReply, type ReplyDraft } from "../src/reply.js";
import { RECORD_TOOL_NAME } from "../src/tool-names.js";
import { isStaleServer, VERSION } from "../src/version.js";
import { showAdoption } from "./adoption.js";
import { watchFrameHeight, type FrameHost, type FrameSizer } from "./frame-height.js";
import { settingsStore, type SettingsStore } from "./settings-store.js";
import { isTheme, previewTheme, type Theme } from "./theme.js";
import type { BoardActions, BoardView } from "./view.js";
import { mountBoard } from "./view.js";
import "./styles.css";

const rootNode = document.querySelector("#root");
if (!(rootNode instanceof HTMLElement)) {
  throw new Error("缺少 #root");
}
const root: HTMLElement = rootNode;

function textOf(result: { content?: Array<{ type: string; text?: string }> }): string {
  return (result.content ?? [])
    .filter((block) => block.type === "text")
    .map((block) => block.text ?? "")
    .join("\n");
}

function argumentsOf(params: unknown): unknown {
  if (!params || typeof params !== "object" || !("arguments" in params)) return undefined;
  return (params as { arguments?: unknown }).arguments;
}

/** 读工具服务的回应。认不出的回应按服务不可用处理，由界面在本地整理作答。 */
function readRecordReply(body: unknown): RecordReply {
  if (!body || typeof body !== "object") return { status: "unreachable" };
  const reply = body as { accepted?: unknown; text?: unknown; message?: unknown };
  if (reply.accepted === true && typeof reply.text === "string") return { status: "accepted", text: reply.text };
  if (reply.accepted === false && typeof reply.message === "string") {
    return { status: "refused", message: reply.message };
  }
  return { status: "unreachable" };
}

/** 交给工具服务检查作答、写决策记录，并取回要发进对话的作答消息。 */
async function recordWithServer(app: App, board: Board, draft: ReplyDraft): Promise<RecordReply> {
  try {
    const result = await app.callServerTool(
      { name: RECORD_TOOL_NAME, arguments: { board, draft } },
      { timeout: 15_000 },
    );
    if (result.isError) {
      console.error("选择板的工具服务没有收下这次提交", textOf(result));
      return { status: "unreachable" };
    }
    return readRecordReply(result.structuredContent);
  } catch (error) {
    console.error(error);
    return { status: "unreachable" };
  }
}

/** 这段时间内没有报错，就当宿主已经收下了作答消息。 */
const SEND_SETTLE_MS = 2_000;
const SEND_TIMEOUT_MS = 2 * 60 * 60 * 1_000;

/**
 * 把作答作为用户消息发进对话。
 * Cursor 没有在能力里声明 message，但会处理 ui/message，所以不按能力拦截。
 * 它要等新的一轮对话跑完才回应，所以只看开头一小段时间里有没有报错；之后的结果只记日志。
 */
async function sendToChat(app: App, text: string): Promise<boolean> {
  const sending = app
    .sendMessage({ role: "user", content: [{ type: "text", text }] }, { timeout: SEND_TIMEOUT_MS })
    .then(
      (result) => !result.isError,
      (error: unknown) => {
        console.error(error);
        return false;
      },
    );
  const settled = new Promise<"pending">((resolve) => setTimeout(() => resolve("pending"), SEND_SETTLE_MS));
  const early = await Promise.race([sending, settled]);
  if (early !== "pending") return early;
  void sending.then((sent) => {
    if (!sent) console.error("作答消息发出后，宿主报告没有收下。");
  });
  return true;
}

/** 预览页没有宿主：服务端和对话都不可用，提交只显示将要发出的文字。 */
function chatTransport(app: App | null): ReplyTransport {
  if (!app) {
    return {
      record: async () => ({ status: "unreachable" }),
      send: async () => false,
    };
  }
  return {
    record: (board, draft) => recordWithServer(app, board, draft),
    send: (text) => sendToChat(app, text),
  };
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  applyDocumentTheme(theme);
}

function applyHost(ctx: McpUiHostContext): void {
  if (isTheme(ctx.theme)) applyTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  if (ctx.styles?.css?.fonts) applyHostFonts(ctx.styles.css.fonts);
  if (ctx.safeAreaInsets) {
    document.body.style.paddingTop = `${ctx.safeAreaInsets.top}px`;
    document.body.style.paddingRight = `${ctx.safeAreaInsets.right}px`;
    document.body.style.paddingBottom = `${ctx.safeAreaInsets.bottom}px`;
    document.body.style.paddingLeft = `${ctx.safeAreaInsets.left}px`;
  }
}

/** 宿主允许的最高外框高度。宿主没说、或者给的是固定高度时，按没有上限处理。 */
function hostMaxHeight(ctx: McpUiHostContext | undefined): number | undefined {
  const dimensions = ctx?.containerDimensions;
  return dimensions && "maxHeight" in dimensions ? dimensions.maxHeight : undefined;
}

function frameHost(app: App): FrameHost {
  return {
    maxHeight: () => hostMaxHeight(app.getHostContext()),
    report: (size) => {
      app.sendSizeChanged(size).catch((error: unknown) => console.error(error));
    },
  };
}

function showBoot(message: string): void {
  const note = document.createElement("p");
  note.className = "boot";
  note.textContent = message;
  root.replaceChildren(note);
}

function createActions(app: App | null, store: SettingsStore): BoardActions & { use(view: BoardView): void } {
  let view: BoardView | null = null;
  let busy = false;
  const transport = chatTransport(app);

  /** 按提交结果更新选择板：缺项和被拒时解锁让用户改，发不出去时把文字留给用户复制。 */
  function showOutcome(current: BoardView, result: DeliverResult, skipped: boolean): void {
    switch (result.status) {
      case "incomplete":
        current.setLocked(false);
        current.showGap(result.gap);
        return;
      case "refused":
        current.setLocked(false);
        current.setStatus(result.message, "warn");
        return;
      case "sent":
        current.setStatus(skipped ? "已发进对话，会按这段补充继续。" : "已发进对话，会按这段作答继续。", "ok");
        return;
      case "unsent":
        current.showReply(result.text);
        current.focusReply();
        current.setStatus(
          app ? "没能发进对话。复制下面的文字，贴回输入框。" : "预览不会送进对话。下面是将要提交的文字。",
          "warn",
        );
        return;
    }
  }

  /** skipped 为 true 时只发补充，这轮的题先不答。 */
  async function runSubmit(skipped: boolean): Promise<void> {
    if (!view || busy) return;
    const current = view;
    const draft = current.collect(skipped);
    const gap = current.nextGap(draft);
    if (gap) {
      current.showGap(gap);
      return;
    }
    busy = true;
    current.setLocked(true);
    current.setStatus("正在提交…", "idle");
    const writeRecords = store.current().writeRecords;
    try {
      showOutcome(current, await deliverReply(current.board, draft, transport, new Date(), writeRecords), skipped);
    } catch (error) {
      current.setLocked(false);
      current.setStatus(error instanceof Error ? error.message : "提交没有完成。", "warn");
    } finally {
      busy = false;
    }
  }

  async function runCopy(): Promise<void> {
    if (!view) return;
    try {
      const text = formatReply(view.board, view.collect(false));
      if (await copyText(text)) {
        view.setStatus("已复制。", "ok");
        return;
      }
      view.showReply(text);
      view.focusReply();
      view.setStatus("复制没成功。文字已选中，按 Ctrl+C。", "warn");
    } catch (error) {
      view.setStatus(error instanceof Error ? error.message : "回答无法整理。", "warn");
    }
  }

  return {
    use(next) {
      view = next;
    },
    onSubmit() {
      void runSubmit(false);
    },
    onSkip() {
      void runSubmit(true);
    },
    onCopy() {
      void runCopy();
    },
    onRevise() {
      view?.setLocked(false);
      view?.setStatus("可以继续改。改完再提交一次。", "idle");
    },
    onSettingsChange(patch) {
      void store.save(patch).then((saved) => {
        if (!saved) view?.setStatus("设置没能保存，这次只在这块选择板里生效。", "warn");
      });
    },
  };
}

function showBoard(board: Board, app: App | null, banner?: string): BoardView {
  const store = settingsStore(app);
  const actions = createActions(app, store);
  const view = mountBoard(root, board, actions, { banner });
  actions.use(view);
  void store.load().then((settings) => view.applySettings(settings));
  return view;
}

/** 预览页的采纳方式：地址里写了 adoption=prefilled 或 adoption=submitted 就照它，方便看自动采纳后的样子。 */
function previewAdoption(params: URLSearchParams): Adoption {
  const asked = params.get("adoption");
  return isAdoption(asked) ? asked : "none";
}

function startPreview(params: URLSearchParams): void {
  applyTheme(previewTheme(params));
  const view = showBoard(weightRound, null, "这是本地预览。提交只会显示将交给对话的文字。");
  showAdoption(view, previewAdoption(params));
}

/** 打开结果里的工具服务版本号和界面不一样时，底部的提示。 */
const STALE_SERVER_NOTICE = "工具服务还是旧版本：在 Cursor 里执行 Developer: Reload Window。";

function startHost(): void {
  // SDK 自带的自动报告报的是整块内容的高度，会盖掉 watchFrameHeight 报的上限。
  const app = new App({ name: "选择板", version: VERSION }, {}, { autoResize: false });
  let view: BoardView | null = null;
  let frame: FrameSizer | null = null;
  let adoptionShown = false;

  /** 只画一次：题目先从工具参数来，参数不完整时等工具结果。 */
  function mount(board: Board): BoardView {
    view ??= showBoard(board, app);
    return view;
  }

  /**
   * 工具结果带着整轮题目、采纳方式和工具服务的版本号。采纳方式只照做一次，宿主重发结果时不再动用户改过的作答。
   * 工具服务还是旧版本时，底部的提示换成重新加载窗口的说明：旧服务存不了设置、写不了决策记录。
   */
  function showResult(content: unknown): void {
    let opened: OpenedBoard;
    try {
      opened = parseOpenedBoard(content);
    } catch (error) {
      if (!view) showBoot(error instanceof Error ? error.message : "题目无法显示。");
      return;
    }
    const current = mount(opened.board);
    if (adoptionShown) return;
    adoptionShown = true;
    showAdoption(current, opened.adoption);
    if (isStaleServer(opened.serverVersion)) current.setStatus(STALE_SERVER_NOTICE, "warn");
  }

  app.ontoolinput = (params) => {
    if (view) return;
    try {
      mount(parseBoard(argumentsOf(params)));
    } catch {
      // 参数不完整时等工具结果。
    }
  };
  app.ontoolresult = (result) => {
    if (result.isError) {
      showBoot(textOf(result) || "选择板没有打开。");
      return;
    }
    if (result.structuredContent) showResult(result.structuredContent);
  };
  app.onhostcontextchanged = (ctx) => {
    applyHost(ctx);
    frame?.update();
  };
  app.onerror = (error) => {
    console.error(error);
  };
  app.connect()
    .then(() => {
      const ctx = app.getHostContext();
      if (ctx) applyHost(ctx);
      frame = watchFrameHeight(frameHost(app));
    })
    .catch((error: unknown) => {
      showBoot("选择板没能连上对话。");
      console.error(error);
    });
}

const params = new URLSearchParams(location.search);
if (params.has("preview")) startPreview(params);
else startHost();
