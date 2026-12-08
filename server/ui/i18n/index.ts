import { FALLBACK_LANGUAGE, type Language } from "../../src/languages.js";
import { de } from "./de.js";
import { en } from "./en.js";
import { fr } from "./fr.js";
import { ja } from "./ja.js";
import { zhCN } from "./zh-CN.js";
import { zhTW } from "./zh-TW.js";

/** 界面全部文案的形状，以简体中文为基准。其余语言必须实现同样的键和函数签名。 */
export type Dict = typeof zhCN;

/** 每种语言的文案字典。zh-CN 是基准，其余按它翻译；键和函数签名由类型检查保证一致。 */
const PACKS: Record<Language, Dict> = {
  "zh-CN": zhCN,
  "zh-TW": zhTW,
  en,
  ja,
  fr,
  de,
};

let current: Language = FALLBACK_LANGUAGE;

/** 当前界面语言。 */
export function currentLanguage(): Language {
  return current;
}

/** 设定当前界面语言。整块重画前调用，之后 t() 返回这门语言的文案。 */
export function setLanguage(language: Language): void {
  current = language;
}

/** 当前语言的文案字典。界面所有可见文字都从这里取。 */
export function t(): Dict {
  return PACKS[current];
}
