import { z } from "zod";
import { LANGUAGE_SETTINGS } from "./languages.js";
import { tagListSchema } from "./tags.js";

/** 「自动采纳建议并提交」最多连续交几轮，可调的范围。 */
export const ADOPT_LIMIT_RANGE = { min: 1, max: 20 } as const;

const settingsShape = {
  /** 单选题选好后自动滚到下一题 */
  autoScroll: z.boolean(),
  /** 文本框里按 Enter 跳到下一个框，最后一个框按 Enter 提交，Ctrl+Enter 换行。关掉后 Enter 照常换行。 */
  enterAdvance: z.boolean(),
  /** 右置模式：答法那排按钮、标签行和底部按钮栏都靠右排。只改摆放，不改作答。 */
  mirrorRight: z.boolean(),
  /** 最后一次选择或编辑的地方带一圈淡蓝色外框，提醒上次停在哪。只改样子。 */
  markLastTouch: z.boolean(),
  /**
   * 每次提交后把这一轮写进工作区 docs/decisions 下的决策记录，有「需要实测」的题另写待验证清单。
   * 关掉后都不写，作答末尾告诉模型不用补写。由工具服务在提交时读取。
   */
  writeRecords: z.boolean(),
  /** 打开选择板时直接采纳全部建议并提交，不经用户过目。危险选项，默认关闭；由工具服务在打开时读取，所以从下一块选择板起生效。 */
  autoAdopt: z.boolean(),
  /**
   * 「自动采纳建议并提交」最多连续交几轮。到了这个轮数，下一块选择板只先选上建议，等用户过目后提交；
   * 用户在选择板里亲手提交一次后重新计数。
   */
  autoAdoptLimit: z.number().int().min(ADOPT_LIMIT_RANGE.min).max(ADOPT_LIMIT_RANGE.max),
  /** 用户自己加的标签。每题都能点，点上的写进作答和决策记录。改的时候整份替换。 */
  tags: tagListSchema,
  /** 界面语言。system 跟随系统显示语言，认不出时回退默认语言；其余是具体语言。由界面在渲染时读取。 */
  language: z.enum(LANGUAGE_SETTINGS),
};

/** 选择板「设置」里的选项。跨选择板保留，由工具服务存在用户目录。 */
export const settingsSchema = z.object(settingsShape).strict();

export type BoardSettings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: BoardSettings = {
  autoScroll: true,
  enterAdvance: true,
  mirrorRight: false,
  markLastTouch: true,
  writeRecords: true,
  autoAdopt: false,
  autoAdoptLimit: 3,
  tags: [],
  language: "system",
};

/** 只改传了的项。界面和服务端版本不一致时，也不会把对方不认识的项冲掉。 */
export const settingsPatchSchema = settingsSchema.partial().strict();

export type SettingsPatch = z.infer<typeof settingsPatchSchema>;

/** 读存下来的设置时不认识的项直接丢掉，免得旧版本读新文件时整份作废。 */
const storedSchema = z.object(settingsShape).partial();

/** 把存下来的内容还原成整份设置：缺的项用默认值，内容认不出时整份用默认值。 */
export function settingsFrom(stored: unknown): BoardSettings {
  const parsed = storedSchema.safeParse(stored);
  return parsed.success ? { ...DEFAULT_SETTINGS, ...parsed.data } : { ...DEFAULT_SETTINGS };
}
