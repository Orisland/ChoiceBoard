/**
 * 界面文案的简体中文基准。其余语言按它翻译，键和函数签名都要一致，类型检查保证齐全。
 * 这里只放界面显示的文字：按钮、设置、提示、读屏说明。发给模型的作答消息、决策记录、工具说明在 src 一侧保持中文，不在这里。
 * 带数字或名字的句子写成函数，让各语言自行决定词序和量词。
 */
export const zhCN = {
  board: {
    eyebrow: "选择板",
    defaultTitle: "这一轮的选择",
    progress: (total: number, done: number) => `共 ${total} 题 · 已答 ${done}`,
    cleared: "已清空，从第一题重新答。",
    replyHelp: "交给对话的文字",
  },
  answer: {
    ask: "有疑问",
    verify: "需要实测",
    deferred: "这题先不定",
    custom: "都不合适，自己写",
    customHead: "都不合适",
    customTail: "，自己写",
    confirmClear: "确认清空",
    adoptRest: "剩余全部采纳",
    supplement: "这轮还想补充的话",
    skip: "只发补充，这轮先不答",
    tags: "标签",
    customTags: "自定义标签",
    autoAdopt: "自动采纳建议并提交",
  },
  card: {
    pickSingle: "单选",
    pickMultiple: "多选",
    need: "这题还没答完。",
    noteTitle: "补充原因",
    notePlaceholder: "可选。",
    suggestLabel: "建议 ",
    adoptNames: (numbers: readonly number[]) => numbers.map((n) => `第 ${n} 种`).join("、"),
    adoptTitle: (names: string) => `选上建议的${names}`,
    adoptAria: (names: string) => `采用建议：${names}`,
    askTitle: "想问的",
    askPlaceholder: "写下想先弄清的问题。",
    verifyTitle: "要验证什么",
    verifyPlaceholder: "可选。",
    customTitle: "你的决定",
    customPlaceholder: "用你自己的话写决定。",
  },
  deferRest: {
    label: (deferred: string) => `后面的题都改成「${deferred}」`,
    thisQuestion: "这题",
    hint: "发现整体方向偏了时用：后面的题先不答，打回重新调整。后面已经答过的会被清空，要再点一下确认。",
    armStatus: (losing: string, seconds: number, confirmClear: string, rest: string) =>
      `${losing} 已有作答，会被清掉。${seconds} 秒内再点一下「${confirmClear}」，把 ${rest} 改成先不定。`,
    appliedStatus: (rest: string, questionId: string) =>
      `已把 ${rest} 改成先不定。在 ${questionId} 写下为什么偏了，再提交。`,
  },
  footer: {
    submit: "提交并继续",
    revise: "再改一次",
    copy: "复制回答",
  },
  extra: {
    supplementPlaceholder: "跟某一题无关、但希望这次一起带上的话。",
    supplementHelp: "原因写在对应的题下面。这里只放整轮都算的附言。",
  },
  gap: {
    skip: (supplement: string) => `只发补充时，先在「${supplement}」里写点内容。`,
    custom: (questionId: string, custom: string) => `${questionId} 选了「${custom}」，还没写决定。`,
    ask: (questionId: string, ask: string) => `${questionId} 点了「${ask}」，还没写想问的。`,
    answer: (questionId: string) => `还有题目没答：${questionId}。点一个方案，或换一种答法。`,
  },
  restart: {
    label: "重新回答",
    title: "清空这块选择板的全部作答，回到第一题",
  },
  jump: {
    topLabel: "回到顶部，第一题",
    next: (after: number) => `下一题，后面还有 ${after} 题`,
    navAria: "跳转",
  },
  settings: {
    panelLabel: "设置",
    keyNote: "点到某题后按数字键 1 到 6 选方案。",
    languageLabel: "界面语言",
    followSystem: (name: string) => `跟随系统（${name}）`,
    autoScroll: "单选题选好后自动滚到下一题",
    enterAdvance: "文本框里按 Enter 跳到下一个框",
    enterAdvanceHelp: "最后一个框按 Enter 提交，Ctrl+Enter 换行。关掉后 Enter 照常换行。",
    mirrorRight: "右置模式",
    mirrorRightHelp: "答法那排按钮、标签行和底部按钮都靠右排。",
    markLastTouch: "标出最后一次选择或编辑的地方",
    markLastTouchHelp: "最后点过的按钮、方案，或最后写过字的文本框，带一圈淡蓝色外框。",
    writeRecords: "提交后把作答写进决策记录",
    writeRecordsHelp:
      "把这一轮的题目、你的作答和原因追加到当前工作区的 docs/decisions，有「需要实测」的题另写一份待验证清单。关掉后都不写，模型也不会补写。",
    autoAdoptHelp:
      "危险选项：打开选择板时直接选上全部建议并交给模型，不经你过目。只在任务很简单、或不想再答题时打开。勾选后从下一块选择板开始生效，之后的对话里也一样，直到连续自动交满下面的轮数时自动关掉；有题没给建议时，只替你选上有建议的题，其余等你来答。",
  },
  tagEditor: {
    help: (tags: string, maxTags: number, maxLength: number) =>
      `每题的答法按钮下面会多一排「${tags}」。点上的标签写进作答和决策记录，例如 #重要；模型会当作你对这题的态度参考，但不改变选择。最多 ${maxTags} 个，每个最多 ${maxLength} 个字，不能有空格或 #。`,
    addButton: "添加",
    namePlaceholder: "新标签，例如 重要",
    nameAria: "新标签",
    removeTag: (tag: string) => `删掉标签「${tag}」`,
    notices: {
      empty: "先写标签名。",
      tooMany: (maxTags: number) => `最多 ${maxTags} 个标签，先删掉一个再加。`,
      tooLong: (maxLength: number) => `标签最多 ${maxLength} 个字。`,
      badChars: "标签里不能有空格或 #。",
      duplicate: (tag: string) => `已经有「${tag}」了。`,
    },
  },
  adoptLimit: {
    linePrefix: (autoAdopt: string) => `「${autoAdopt}」最多连续交 `,
    lineSuffix: " 轮，之后停下并自动关掉",
    help: (min: number, max: number) =>
      `到了这个轮数，下一块选择板只先选上建议、等你过目，同时关掉上面的开关，要再用得重新勾上。没到这个轮数时，你在选择板里亲手提交一次就重新计数。可填 ${min} 到 ${max}。`,
  },
  adoption: {
    prefilled: (autoAdopt: string) =>
      `已按「${autoAdopt}」先选上有建议的题。没有建议的题答完后，点「提交并继续」。`,
    paused: (autoAdopt: string) =>
      `连续自动交满了设置里的轮数，「${autoAdopt}」已替你关掉。这块的建议都已选上，过目后点「提交并继续」；要再用，在设置里重新勾上。`,
    submitted: (autoAdopt: string) =>
      `已按「${autoAdopt}」采纳全部建议并交给模型。想改就点「再改一次」，改完再提交。`,
  },
  status: {
    submitting: "正在提交…",
    sentReply: "已发进对话，会按这段作答继续。",
    sentSupplement: "已发进对话，会按这段补充继续。",
    copyOk: "已复制。",
    copyManual: "复制没成功。文字已选中，按 Ctrl+C。",
    reorganizeFail: "回答无法整理。",
    unsentHost: "没能发进对话。复制下面的文字，贴回输入框。",
    unsentPreview: "预览不会送进对话。下面是将要提交的文字。",
    reviseHint: "可以继续改。改完再提交一次。",
    settingsUnsaved: "设置没能保存，这次只在这块选择板里生效。",
    submitFailed: "提交没有完成。",
  },
  boot: {
    notConnected: "选择板没能连上对话。",
    notOpened: "选择板没有打开。",
    boardUnavailable: "题目无法显示。",
    staleServer: "工具服务还是旧版本：在 Cursor 里执行 Developer: Reload Window。",
    previewBanner: "这是本地预览。提交只会显示将交给对话的文字。",
  },
};
