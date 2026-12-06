import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { ListRootsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { BOARD_RESOURCE_URI, createServer } from "./create-server.js";
import { weightRoundInput } from "./example-board.js";
import { emptyAnswer, emptyReply, type ReplyDraft } from "./reply.js";
import { DEFAULT_SETTINGS } from "./settings.js";
import { PRESENT_TOOL_NAME, RECORD_TOOL_NAME, SETTINGS_TOOL_NAME } from "./tool-names.js";
import { VERSION } from "./version.js";

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const htmlPath = path.join(serverRoot, "dist", "choice-board.html");
/** 不测设置的用例也指到临时目录，免得碰到用户目录里真正的设置。 */
const unusedSettingsPath = path.join(os.tmpdir(), "choice-board-test-unused", "settings.json");

const complete: ReplyDraft = {
  ...emptyReply(),
  supplement: "一起带上。",
  answers: [
    { ...emptyAnswer("Q2"), optionIds: ["1"] },
    { ...emptyAnswer("Q3"), verify: "量一次加载耗时。" },
    { ...emptyAnswer("Q4"), optionIds: ["1", "2"] },
  ],
};

type ConnectOptions = {
  /** 给了时，客户端像 Cursor 一样通过 roots 报出工作区。 */
  workspace?: string;
  settingsPath?: string;
};

/** 连上一台内存里的服务。 */
async function connect({ workspace, settingsPath = unusedSettingsPath }: ConnectOptions = {}) {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const server = createServer({ htmlPath, settingsPath, now: () => new Date(2026, 10, 7, 9, 5) });
  const client = new Client(
    { name: "choice-board-test", version: "0.0.0" },
    { capabilities: workspace ? { roots: {} } : {} },
  );
  if (workspace) {
    client.setRequestHandler(ListRootsRequestSchema, async () => ({
      roots: [{ uri: pathToFileURL(workspace).href, name: "测试工作区" }],
    }));
  }
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  return {
    client,
    close: async () => {
      await client.close();
      await server.close();
    },
  };
}

function record(client: Client, board: unknown, draft: ReplyDraft) {
  return client.callTool({ name: RECORD_TOOL_NAME, arguments: { board, draft } });
}

/** 在临时目录里放一份设置文件。用完连同目录删掉。 */
async function tempSettings(settings: Record<string, unknown>): Promise<{ dir: string; settingsPath: string }> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "choice-board-settings-"));
  const settingsPath = path.join(dir, "settings.json");
  await fs.writeFile(settingsPath, JSON.stringify(settings), "utf8");
  return { dir, settingsPath };
}

/** 打开工具交给界面的内容。 */
function openedOf(result: unknown): { board?: { questions?: unknown[] }; adoption?: unknown; serverVersion?: unknown } {
  if (!result || typeof result !== "object" || !("structuredContent" in result)) return {};
  const content = result.structuredContent;
  return content && typeof content === "object" ? content : {};
}

function structuredOf(result: unknown): { accepted?: unknown; message?: unknown; text?: unknown } {
  if (!result || typeof result !== "object" || !("structuredContent" in result)) return {};
  const content = result.structuredContent;
  return content && typeof content === "object" ? content : {};
}

function textOf(result: unknown): string {
  if (!result || typeof result !== "object" || !("content" in result) || !Array.isArray(result.content)) return "";
  return result.content
    .flatMap((block) => {
      if (!block || typeof block !== "object" || !("type" in block) || block.type !== "text") return [];
      if (!("text" in block) || typeof block.text !== "string") return [];
      return [block.text];
    })
    .join("\n");
}

describe("选择板服务", () => {
  it("列出三个工具，界面专用的两个不给模型用；拒绝不存在的建议", async () => {
    const { client, close } = await connect();
    try {
      const listed = await client.listTools();
      assert.ok(listed.tools.some((tool) => tool.name === PRESENT_TOOL_NAME));
      for (const name of [RECORD_TOOL_NAME, SETTINGS_TOOL_NAME]) {
        const appOnly = listed.tools.find((tool) => tool.name === name);
        assert.deepEqual(appOnly?._meta?.ui, { resourceUri: BOARD_RESOURCE_URI, visibility: ["app"] }, name);
      }

      const rejected = await client.callTool({
        name: PRESENT_TOOL_NAME,
        arguments: {
          questions: [
            {
              id: "Q2",
              title: "建议指错了",
              options: [
                { id: "1", text: "甲" },
                { id: "2", text: "乙" },
              ],
              recommendation: { optionIds: ["9"], note: "没有这个方案" },
            },
          ],
        },
      });
      assert.equal(rejected.isError, true);
      assert.match(textOf(rejected), /不存在的选项/);
    } finally {
      await close();
    }
  });

  it("打开后立即返回：请模型结束本轮，并把题目和工具服务的版本号交给界面", async () => {
    const { client, close } = await connect();
    try {
      const opened = await client.callTool({ name: PRESENT_TOOL_NAME, arguments: weightRoundInput });
      assert.equal(opened.isError, undefined);
      assert.match(textOf(opened), /^选择板已打开：Q2、Q3、Q4。现在结束本轮/);
      assert.match(textOf(opened), /开头是「选择板作答」/);
      assert.equal(openedOf(opened).board?.questions?.length, 3);
      assert.equal(openedOf(opened).adoption, "none");
      assert.equal(openedOf(opened).serverVersion, VERSION);
    } finally {
      await close();
    }
  });

  it("开了自动采纳建议、每题都有建议时：当场按建议作答并写进记录，请模型不结束本轮", async () => {
    const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "choice-board-workspace-"));
    const { dir, settingsPath } = await tempSettings({ autoAdopt: true });
    const { client, close } = await connect({ workspace, settingsPath });
    try {
      const opened = await client.callTool({
        name: PRESENT_TOOL_NAME,
        arguments: { ...weightRoundInput, record: "自动采纳" },
      });
      const text = textOf(opened);
      assert.match(text, /^选择板已按用户的设置自动采纳建议：Q2、Q3、Q4。不要结束本轮/);
      assert.match(text, /\n\n选择板作答：权重同一档\n\n按设置自动采纳建议，没有逐题看过。\n\nQ2 - /);
      assert.match(text, /Q4 - .+\n选择：第 1 种、第 2 种/);
      assert.match(text, /【选择板】决策记录已追加到 docs\/decisions\/自动采纳\.md。$/);
      assert.equal(openedOf(opened).adoption, "submitted");
      const log = await fs.readFile(path.join(workspace, "docs/decisions/自动采纳.md"), "utf8");
      assert.match(log, /## 2026-11-07 09:05 · 权重同一档\n\n按设置自动采纳建议，没有逐题看过。\n/);
    } finally {
      await close();
      await fs.rm(workspace, { recursive: true, force: true });
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it("开了自动采纳建议、有题没建议时：照常打开、不写记录，请界面先选上有建议的题", async () => {
    const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "choice-board-workspace-"));
    const { dir, settingsPath } = await tempSettings({ autoAdopt: true });
    const { client, close } = await connect({ workspace, settingsPath });
    const partial = {
      ...weightRoundInput,
      questions: weightRoundInput.questions.map((question) =>
        question.id === "Q3" ? { ...question, recommendation: undefined } : question,
      ),
    };
    try {
      const opened = await client.callTool({ name: PRESENT_TOOL_NAME, arguments: partial });
      assert.match(textOf(opened), /^选择板已打开：Q2、Q3、Q4。现在结束本轮/);
      assert.equal(openedOf(opened).adoption, "prefilled");
      await assert.rejects(fs.access(path.join(workspace, "docs")));
    } finally {
      await close();
      await fs.rm(workspace, { recursive: true, force: true });
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it("连续自动交到设置里的上限后先停下、只请界面选上建议，并把自动采纳关掉存进设置文件", async () => {
    const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "choice-board-workspace-"));
    const { dir, settingsPath } = await tempSettings({ autoAdopt: true, autoAdoptLimit: 2 });
    const { client, close } = await connect({ workspace, settingsPath });
    const open = () => client.callTool({ name: PRESENT_TOOL_NAME, arguments: weightRoundInput });
    try {
      assert.equal(openedOf(await open()).adoption, "submitted");
      assert.equal(openedOf(await open()).adoption, "submitted");
      const paused = await open();
      assert.match(textOf(paused), /^选择板已打开：Q2、Q3、Q4。现在结束本轮/);
      assert.equal(openedOf(paused).adoption, "paused");
      assert.equal(JSON.parse(await fs.readFile(settingsPath, "utf8")).autoAdopt, false);
      assert.equal(openedOf(await open()).adoption, "none");
    } finally {
      await close();
      await fs.rm(workspace, { recursive: true, force: true });
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it("没到上限时亲手提交一次就重新计数；在设置里重新勾上自动采纳也从 0 算起", async () => {
    const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "choice-board-workspace-"));
    const { dir, settingsPath } = await tempSettings({ autoAdopt: true, autoAdoptLimit: 2 });
    const { client, close } = await connect({ workspace, settingsPath });
    const open = async () => openedOf(await client.callTool({ name: PRESENT_TOOL_NAME, arguments: weightRoundInput }));
    const threeOpens = async () => [(await open()).adoption, (await open()).adoption, (await open()).adoption];
    try {
      assert.equal((await open()).adoption, "submitted");
      assert.equal(structuredOf(await record(client, weightRoundInput, complete)).accepted, true);
      assert.deepEqual(await threeOpens(), ["submitted", "submitted", "paused"]);

      await client.callTool({ name: SETTINGS_TOOL_NAME, arguments: { update: { autoAdopt: true } } });
      assert.deepEqual(await threeOpens(), ["submitted", "submitted", "paused"]);
    } finally {
      await close();
      await fs.rm(workspace, { recursive: true, force: true });
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it("记录工具：缺项时退回原因；补齐后返回作答消息，并把记录写进工作区", async () => {
    const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "choice-board-workspace-"));
    const { client, close } = await connect({ workspace });
    const board = { ...weightRoundInput, record: "0003-插件加载权重" };
    try {
      const refused = await record(client, board, emptyReply());
      assert.deepEqual(structuredOf(refused), { accepted: false, message: "还有题目没答：Q2。点一个方案，或换一种答法。" });
      await assert.rejects(fs.access(path.join(workspace, "docs")));

      const accepted = structuredOf(await record(client, board, complete));
      assert.equal(accepted.accepted, true);
      const text = typeof accepted.text === "string" ? accepted.text : "";
      assert.match(text, /^选择板作答：权重同一档\n\n/);
      assert.match(text, /Q3 - .+\n选择：没选\n需要实测：量一次加载耗时。/);
      assert.match(
        text,
        /【选择板】决策记录已追加到 docs\/decisions\/0003-插件加载权重\.md；需要实测的题已加到 docs\/decisions\/0003-插件加载权重-待验证\.md。$/,
      );

      const log = await fs.readFile(path.join(workspace, "docs/decisions/0003-插件加载权重.md"), "utf8");
      assert.match(log, /## 2026-11-07 09:05 · 权重同一档/);
      const verify = await fs.readFile(path.join(workspace, "docs/decisions/0003-插件加载权重-待验证.md"), "utf8");
      assert.match(verify, /- \[ \] Q3 - .+：量一次加载耗时。/);
    } finally {
      await close();
      await fs.rm(workspace, { recursive: true, force: true });
    }
  });

  it("记录工具拒收不合规的题目", async () => {
    const { client, close } = await connect();
    try {
      const refused = structuredOf(await record(client, { questions: [] }, complete));
      assert.equal(refused.accepted, false);
      assert.equal(typeof refused.message, "string");
    } finally {
      await close();
    }
  });

  it("设置工具：先读到默认值；改了就写进设置文件，再读是改过的；不认识的项拒收", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "choice-board-settings-"));
    const settingsPath = path.join(dir, "settings.json");
    const { client, close } = await connect({ settingsPath });
    const settings = (args: Record<string, unknown>) => client.callTool({ name: SETTINGS_TOOL_NAME, arguments: args });
    try {
      assert.deepEqual((await settings({})).structuredContent, DEFAULT_SETTINGS);
      const changed = { ...DEFAULT_SETTINGS, autoScroll: false };
      assert.deepEqual((await settings({ update: { autoScroll: false } })).structuredContent, changed);
      assert.deepEqual(JSON.parse(await fs.readFile(settingsPath, "utf8")), changed);
      assert.deepEqual((await settings({})).structuredContent, changed);
      assert.equal((await settings({ update: { later: true } })).isError, true);
    } finally {
      await close();
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it("宿主不给工作区时，请模型自己补写记录", async () => {
    const { client, close } = await connect();
    try {
      const accepted = structuredOf(await record(client, weightRoundInput, complete));
      assert.match(
        String(accepted.text),
        /决策记录没有写入（宿主没有提供工作区路径）。请把上面的作答追加到 docs\/decisions\/2026-11-07\.md/,
      );
    } finally {
      await close();
    }
  });

  it("在设置里关掉决策记录后：亲手提交和自动采纳都不写文件，作答末尾请模型别补写", async () => {
    const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "choice-board-workspace-"));
    const { dir, settingsPath } = await tempSettings({ writeRecords: false, autoAdopt: true });
    const { client, close } = await connect({ workspace, settingsPath });
    const offNote = /【选择板】用户在设置里关掉了决策记录，这一轮没有写入，也不用补写。$/;
    try {
      const adopted = await client.callTool({ name: PRESENT_TOOL_NAME, arguments: weightRoundInput });
      assert.equal(openedOf(adopted).adoption, "submitted");
      assert.match(textOf(adopted), offNote);

      const accepted = structuredOf(await record(client, weightRoundInput, complete));
      assert.equal(accepted.accepted, true);
      assert.match(String(accepted.text), offNote);
      await assert.rejects(fs.access(path.join(workspace, "docs")));
    } finally {
      await close();
      await fs.rm(workspace, { recursive: true, force: true });
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it("打包后的进程能列出工具并读出界面", async () => {
    const transport = new StdioClientTransport({
      command: "node",
      args: [path.join(serverRoot, "dist", "index.js")],
      cwd: serverRoot,
      stderr: "pipe",
    });
    let logs = "";
    transport.stderr?.on("data", (chunk: Buffer | string) => {
      logs += chunk.toString();
    });
    const client = new Client({ name: "choice-board-stdio", version: "0.0.0" });
    try {
      await client.connect(transport);
      const listed = await client.listTools();
      assert.ok(listed.tools.some((tool) => tool.name === PRESENT_TOOL_NAME));
      assert.ok(listed.tools.some((tool) => tool.name === RECORD_TOOL_NAME));
      assert.ok(listed.tools.some((tool) => tool.name === SETTINGS_TOOL_NAME));
      const resource = await client.readResource({ uri: BOARD_RESOURCE_URI });
      const block = resource.contents[0];
      const html = block && "text" in block ? (block.text ?? "") : "";
      assert.match(html, /选择板/);
      assert.equal(html.includes("还没有构建"), false);
    } finally {
      await client.close();
      if (transport.pid) {
        try {
          process.kill(transport.pid);
        } catch {
          // 进程已经随客户端关掉。
        }
      }
    }
    assert.match(logs, /choice-board ready/);
  });
});
