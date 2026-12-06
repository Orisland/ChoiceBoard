import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { DEFAULT_SETTINGS, settingsFrom, type BoardSettings, type SettingsPatch } from "./settings.js";

/** 设置放在用户目录下，换工作区、重装插件都还在。 */
export function defaultSettingsPath(): string {
  return path.join(os.homedir(), ".cursor", "choice-board", "settings.json");
}

function isMissingFile(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

/** 读设置。文件还不存在或读不出来时用默认值。 */
export async function readSettings(file: string): Promise<BoardSettings> {
  try {
    return settingsFrom(JSON.parse(await fs.readFile(file, "utf8")));
  } catch (error) {
    if (!isMissingFile(error)) console.error(`choice-board: 设置文件读不出来，改用默认值 ${file}`, error);
    return { ...DEFAULT_SETTINGS };
  }
}

/** 改设置并写回文件，返回改完的整份设置。写不进去时抛错。 */
export async function updateSettings(file: string, patch: SettingsPatch): Promise<BoardSettings> {
  const next: BoardSettings = { ...(await readSettings(file)), ...patch };
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  return next;
}
