/** 选择板界面支持的语言。zh-CN 是文案基准，其余按它翻译。 */
export const LANGUAGES = ["zh-CN", "zh-TW", "en", "ja", "fr", "de"] as const;

export type Language = (typeof LANGUAGES)[number];

/** 认不出系统语言时回退到的语言。 */
export const FALLBACK_LANGUAGE: Language = "en";

export function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && (LANGUAGES as readonly string[]).includes(value);
}

/** 界面语言设置的取值：system 跟随系统显示语言，其余是具体语言。 */
export const LANGUAGE_SETTINGS = ["system", ...LANGUAGES] as const;

export type LanguageSetting = (typeof LANGUAGE_SETTINGS)[number];

export function isLanguageSetting(value: unknown): value is LanguageSetting {
  return typeof value === "string" && (LANGUAGE_SETTINGS as readonly string[]).includes(value);
}

/**
 * 把语言设置落到一种具体语言：选了具体语言就用它自己；选了「跟随系统」时用检测到的系统语言，
 * 系统语言也没有就回退到默认语言。system 是检测到的系统语言，检测不到传 null。
 */
export function resolveLanguage(setting: LanguageSetting, system: Language | null): Language {
  return setting === "system" ? system ?? FALLBACK_LANGUAGE : setting;
}

/** 语言下拉里每种语言的本族写法，不随界面语言变。 */
export const NATIVE_NAMES: Readonly<Record<Language, string>> = {
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
  en: "English",
  ja: "日本語",
  fr: "Français",
  de: "Deutsch",
};
