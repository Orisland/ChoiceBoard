import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkNewTag, formatTags, MAX_TAG_LENGTH, MAX_TAGS, tagListSchema } from "./tags.js";

describe("formatTags", () => {
  it("每个标签前加井号，以空格隔开，重复的只写一次", () => {
    assert.equal(formatTags(["重要", "回头再看", "重要"]), "#重要 #回头再看");
    assert.equal(formatTags([]), "");
  });
});

describe("checkNewTag", () => {
  const full = Array.from({ length: MAX_TAGS }, (_, index) => `标签${index}`);

  it("去掉首尾空白和开头的井号后收下", () => {
    assert.deepEqual(checkNewTag("  重要 ", []), { ok: true, tag: "重要" });
    assert.deepEqual(checkNewTag("#回头再看", ["重要"]), { ok: true, tag: "回头再看" });
  });

  it("空的、太长的、带空格或井号的、重复的都不收，并给出原因码", () => {
    assert.deepEqual(checkNewTag("  ", []), { ok: false, reason: { code: "empty" } });
    assert.deepEqual(checkNewTag("#", []), { ok: false, reason: { code: "empty" } });
    assert.deepEqual(checkNewTag("长".repeat(MAX_TAG_LENGTH + 1), []), {
      ok: false,
      reason: { code: "tooLong" },
    });
    assert.deepEqual(checkNewTag("回头 再看", []), { ok: false, reason: { code: "badChars" } });
    assert.deepEqual(checkNewTag("重#要", []), { ok: false, reason: { code: "badChars" } });
    assert.deepEqual(checkNewTag("重要", ["重要"]), { ok: false, reason: { code: "duplicate", tag: "重要" } });
  });

  it("存满后不再收", () => {
    assert.deepEqual(checkNewTag("再来一个", full), {
      ok: false,
      reason: { code: "tooMany" },
    });
  });

  it("收下的标签都能通过设置的校验", () => {
    const result = checkNewTag(" #重要 ", ["回头再看"]);
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(tagListSchema.safeParse(["回头再看", result.tag]).success, true);
  });
});

describe("tagListSchema", () => {
  it("拒收重复、超量和不合规的标签", () => {
    assert.equal(tagListSchema.safeParse(["重要", "回头再看"]).success, true);
    assert.equal(tagListSchema.safeParse(["重要", "重要"]).success, false);
    assert.equal(tagListSchema.safeParse([...Array.from({ length: MAX_TAGS }, (_, i) => `t${i}`), "多"]).success, false);
    assert.equal(tagListSchema.safeParse(["有 空格"]).success, false);
    assert.equal(tagListSchema.safeParse([""]).success, false);
  });
});
