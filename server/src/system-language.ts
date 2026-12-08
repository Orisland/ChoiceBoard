import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { LANGUAGES, type Language } from "./languages.js";

const run = promisify(execFile);

/** 无地区或脚本后缀的单段语言标签，直接对到同名界面语言；中文带后缀、按简繁另判，不在此列。 */
const SINGLE_TAG_LANGUAGES: Readonly<Record<string, Language>> = Object.fromEntries(
  LANGUAGES.filter((language) => !language.includes("-")).map((language) => [language, language]),
);

/** 作繁体中文看待的脚本或地区。其余中文按简体。 */
const TRADITIONAL = ["hant", "tw", "hk", "mo"];

/**
 * 把系统给的语言标签（如 zh-Hans-CN、en-US）对到支持的界面语言，对不上返回 null。
 * 中文按脚本或地区分简繁：带 Hant 或 TW/HK/MO 作繁体，其余作简体。
 */
export function matchLanguage(tag: string): Language | null {
  const parts = tag.trim().toLowerCase().split(/[-_]/).filter(Boolean);
  const primary = parts[0];
  if (!primary) return null;
  if (primary === "zh") {
    return parts.slice(1).some((part) => TRADITIONAL.includes(part)) ? "zh-TW" : "zh-CN";
  }
  return SINGLE_TAG_LANGUAGES[primary] ?? null;
}

/** 从 reg.exe query 的输出里取第一个语言标签。认不出返回 null。 */
export function firstLanguageTag(stdout: string): string | null {
  const match = stdout.match(/REG_(?:MULTI_)?SZ\s+(.+)/);
  if (!match) return null;
  const first = match[1].trim().split(/\\0|\s+/).filter(Boolean)[0];
  return first ?? null;
}

async function queryRegistry(key: string, name: string): Promise<string | null> {
  try {
    const { stdout } = await run("reg.exe", ["query", key, "/v", name], { windowsHide: true });
    return firstLanguageTag(stdout);
  } catch {
    return null;
  }
}

/** Windows 显示语言的标签：先读用户的首选 UI 语言，没有再读缓存的那份。读不到返回 null。 */
async function readPreferredUILanguage(): Promise<string | null> {
  const sources: ReadonlyArray<readonly [string, string]> = [
    ["HKCU\\Control Panel\\Desktop", "PreferredUILanguages"],
    ["HKCU\\Control Panel\\Desktop\\MuiCached", "MachinePreferredUILanguages"],
  ];
  for (const [key, name] of sources) {
    const tag = await queryRegistry(key, name);
    if (tag) return tag;
  }
  return null;
}

/**
 * 检测 Windows 显示语言并对到支持的界面语言。读不到或对不上返回 null，由界面回退到默认语言。
 * 只读注册表里的显示语言，不碰 Cursor 自己的语言，也和时区无关。
 */
export async function detectSystemLanguage(): Promise<Language | null> {
  const tag = await readPreferredUILanguage();
  return tag ? matchLanguage(tag) : null;
}
