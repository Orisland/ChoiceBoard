/**
 * 开发用：模拟 Cursor 把选择板嵌在对话里。
 * 用 SDK 的宿主端把真正的选择板装进外框，外框高度照 Cursor 的规矩跟着选择板报上来的高度走。
 */
import { AppBridge, PostMessageTransport, type McpUiHostContext } from "@modelcontextprotocol/ext-apps/app-bridge";
import { weightRound } from "../src/example-board.js";
import { DEFAULT_SETTINGS, settingsFrom, settingsPatchSchema, type BoardSettings } from "../src/settings.js";
import { SETTINGS_TOOL_NAME } from "../src/tool-names.js";
import { VERSION } from "../src/version.js";
import { previewTheme, type Theme } from "./theme.js";

/** Cursor 给 MCP App 外框的最高高度（第三方实测，Cursor 文档没写）。 */
const CURSOR_MAX_HEIGHT = 800;
/** Cursor 对话面板常见的宽度。 */
const PANEL_WIDTH = 640;

function byId(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`缺少 #${id}`);
  return node;
}

const info = byId("frame-info");
const transcript = byId("transcript");
const column = byId("column");

/** 和 Cursor 一样：只能嵌在对话里，外框最高 800 像素，宽度跟着面板。 */
function hostContext(theme: Theme): McpUiHostContext {
  return {
    theme,
    displayMode: "inline",
    availableDisplayModes: ["inline"],
    containerDimensions: { maxHeight: CURSOR_MAX_HEIGHT, width: PANEL_WIDTH },
    platform: "desktop",
  };
}

const sizes = { reported: 0, frame: 0 };

/** 顶部那行：选择板报的高度、外框实际多高、对话区露出多高，以及外框放不放得下。 */
function showFrameInfo(): void {
  const visible = transcript.clientHeight;
  const over = sizes.frame - visible;
  info.dataset.fit = over > 0 ? "over" : "fits";
  info.textContent =
    `模拟 Cursor 对话 · 选择板报的高度 ${sizes.reported} · 外框 ${sizes.frame}（上限 ${CURSOR_MAX_HEIGHT}）` +
    ` · 对话区露出 ${visible} · ${over > 0 ? `超出 ${over} 像素` : "整块放得下"}`;
}

/** 对话停在最底下时，内容长高后仍停在最底下，和 Cursor 一样。 */
function keepAtBottom(change: () => void): void {
  const atBottom = transcript.scrollHeight - transcript.scrollTop - transcript.clientHeight < 4;
  change();
  if (atBottom) transcript.scrollTop = transcript.scrollHeight;
}

function resizeFrame(frame: HTMLIFrameElement, reported: number): void {
  sizes.reported = reported;
  sizes.frame = Math.min(reported, CURSOR_MAX_HEIGHT);
  keepAtBottom(() => {
    frame.style.height = `${sizes.frame}px`;
  });
  showFrameInfo();
}

/** 选择板交上来的作答，像一条用户消息那样排在选择板下面。 */
function showSent(text: string): void {
  const bubble = document.createElement("p");
  bubble.className = "sent";
  bubble.textContent = text;
  keepAtBottom(() => column.append(bubble));
}

let settings: BoardSettings = { ...DEFAULT_SETTINGS };

/** 只接设置工具，设置存在这一页里。写决策记录的工具没接，选择板会自己整理作答再发出来。 */
function connectTools(bridge: AppBridge): void {
  bridge.oncalltool = async (params) => {
    if (params.name !== SETTINGS_TOOL_NAME) {
      return { isError: true, content: [{ type: "text", text: `本地模拟没有接 ${params.name}` }] };
    }
    const patch = settingsPatchSchema.safeParse(params.arguments?.update);
    if (patch.success) settings = settingsFrom({ ...settings, ...patch.data });
    return { content: [{ type: "text", text: JSON.stringify(settings) }], structuredContent: settings };
  };
  bridge.onmessage = async (params) => {
    showSent(params.content.map((block) => (block.type === "text" ? block.text : "")).join("\n"));
    return {};
  };
}

/** 打开工具交给界面的内容。地址里写了 server=old 时不带版本号，像旧版工具服务那样，用来看旧版本提示。 */
function openedContent(params: URLSearchParams): Record<string, unknown> {
  const opened = { board: weightRound, adoption: "none" };
  return params.get("server") === "old" ? opened : { ...opened, serverVersion: VERSION };
}

/** 先接好通道再让外框载入选择板，免得选择板的第一声招呼没人接。 */
async function openBoard(theme: Theme, opened: Record<string, unknown>): Promise<void> {
  const frame = document.createElement("iframe");
  frame.className = "board-frame";
  frame.title = "选择板";
  column.append(frame);
  const target = frame.contentWindow;
  if (!target) throw new Error("外框没有窗口");

  const bridge = new AppBridge(
    null,
    { name: "本地模拟的 Cursor", version: "0.0.0" },
    { serverTools: {} },
    { hostContext: hostContext(theme) },
  );
  connectTools(bridge);
  bridge.onsizechange = ({ height }) => {
    if (height !== undefined) resizeFrame(frame, height);
  };
  bridge.oninitialized = () => {
    void bridge.sendToolInput({ arguments: weightRound });
    void bridge.sendToolResult({
      content: [{ type: "text", text: "选择板已打开。" }],
      structuredContent: opened,
    });
  };
  await bridge.connect(new PostMessageTransport(target, target));
  frame.src = "/choice-board.html";
}

const params = new URLSearchParams(location.search);
const theme = previewTheme(params);
document.documentElement.dataset.theme = theme;
window.addEventListener("resize", showFrameInfo);
openBoard(theme, openedContent(params)).catch((error: unknown) => {
  info.textContent = `选择板没能打开：${error instanceof Error ? error.message : String(error)}`;
  console.error(error);
});
