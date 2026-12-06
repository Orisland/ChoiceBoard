import type { App } from "@modelcontextprotocol/ext-apps";
import { DEFAULT_SETTINGS, settingsFrom, type BoardSettings, type SettingsPatch } from "../src/settings.js";
import { SETTINGS_TOOL_NAME } from "../src/tool-names.js";

/** 选择板设置的存取。接上对话时存在工具服务那边；本地预览没有服务，只在页面里生效，不算失败。 */
export type SettingsStore = {
  /** 这块选择板眼下的设置：最近一次读到的，加上之后改过的项。没存成的改动也算，和页面上一致。 */
  current(): BoardSettings;
  load(): Promise<BoardSettings>;
  /** 只存改了的项，返回是否存成了。 */
  save(patch: SettingsPatch): Promise<boolean>;
};

/** 设置真正存放的地方：工具服务，或预览时什么都不存。 */
type SettingsRemote = Pick<SettingsStore, "load" | "save">;

const SETTINGS_TIMEOUT_MS = 10_000;

/** 读不到时用默认值，选择板照常能用。 */
async function loadFromServer(app: App): Promise<BoardSettings> {
  try {
    const result = await app.callServerTool(
      { name: SETTINGS_TOOL_NAME, arguments: {} },
      { timeout: SETTINGS_TIMEOUT_MS },
    );
    if (!result.isError) return settingsFrom(result.structuredContent);
    console.error("选择板设置没读到，先用默认值", result.content);
  } catch (error) {
    console.error(error);
  }
  return { ...DEFAULT_SETTINGS };
}

async function saveToServer(app: App, patch: SettingsPatch): Promise<boolean> {
  try {
    const result = await app.callServerTool(
      { name: SETTINGS_TOOL_NAME, arguments: { update: patch } },
      { timeout: SETTINGS_TIMEOUT_MS },
    );
    if (result.isError) console.error("选择板设置没能保存", result.content);
    return !result.isError;
  } catch (error) {
    console.error(error);
    return false;
  }
}

function remoteFor(app: App | null): SettingsRemote {
  if (!app) {
    return {
      load: async () => ({ ...DEFAULT_SETTINGS }),
      save: async () => true,
    };
  }
  return {
    load: () => loadFromServer(app),
    save: (patch) => saveToServer(app, patch),
  };
}

export function settingsStore(app: App | null): SettingsStore {
  const remote = remoteFor(app);
  let current: BoardSettings = { ...DEFAULT_SETTINGS };
  return {
    current: () => current,
    async load() {
      current = await remote.load();
      return current;
    },
    save(patch) {
      current = { ...current, ...patch };
      return remote.save(patch);
    },
  };
}
