/** 「都不合适，自己写」分前后两截：右置模式下按钮只露出前半截。 */
const CUSTOM_HEAD = "都不合适";
const CUSTOM_TAIL = "，自己写";

/** 界面上的按钮和栏目名。提示语提到它们时从这里取，两处写法才不会走样。 */
export const LABELS = {
  custom: `${CUSTOM_HEAD}${CUSTOM_TAIL}`,
  customHead: CUSTOM_HEAD,
  customTail: CUSTOM_TAIL,
  ask: "有疑问",
  verify: "需要实测",
  deferred: "这题先不定",
  confirmClear: "确认清空",
  adoptRest: "剩余全部采纳",
  supplement: "这轮还想补充的话",
  skip: "只发补充，这轮先不答",
  autoAdopt: "自动采纳建议并提交",
  tags: "标签",
  customTags: "自定义标签",
} as const;
