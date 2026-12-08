import { z } from "zod";

/** 设置里最多存几个标签。 */
export const MAX_TAGS = 8;

/** 一个标签最多几个字。 */
export const MAX_TAG_LENGTH = 10;

/** 标签在作答里写成「#名字」、以空格隔开，名字里有空白或井号就分不清边界。 */
const TAG_PATTERN = /^[^\s#]+$/u;

export const tagSchema = z.string().min(1).max(MAX_TAG_LENGTH).regex(TAG_PATTERN);

/** 设置里存的标签：按添加的先后排，不能重复。 */
export const tagListSchema = z
  .array(tagSchema)
  .max(MAX_TAGS)
  .refine((tags) => new Set(tags).size === tags.length, "标签不能重复");

/** 作答和决策记录里的写法，例如「#重要 #回头再看」。重复的只写一次。 */
export function formatTags(tags: readonly string[]): string {
  return [...new Set(tags)].map((tag) => `#${tag}`).join(" ");
}

/** 新标签被挡下的原因。界面按当前语言把它转成提示文字。 */
export type TagRejection =
  | { code: "empty" }
  | { code: "tooMany" }
  | { code: "tooLong" }
  | { code: "badChars" }
  | { code: "duplicate"; tag: string };

export type TagCheck = { ok: true; tag: string } | { ok: false; reason: TagRejection };

/**
 * 检查用户要新加的标签。去掉首尾空白和开头的井号后，不能为空、不能太长、不能带空白或井号，
 * 也不能和已有的重复；已经存满时不再收。挡下时返回原因码，文字由界面按语言生成。
 */
export function checkNewTag(input: string, existing: readonly string[]): TagCheck {
  const tag = input.trim().replace(/^#+/u, "");
  if (!tag) return { ok: false, reason: { code: "empty" } };
  if (existing.length >= MAX_TAGS) return { ok: false, reason: { code: "tooMany" } };
  if (tag.length > MAX_TAG_LENGTH) return { ok: false, reason: { code: "tooLong" } };
  if (!TAG_PATTERN.test(tag)) return { ok: false, reason: { code: "badChars" } };
  if (existing.includes(tag)) return { ok: false, reason: { code: "duplicate", tag } };
  return { ok: true, tag };
}
