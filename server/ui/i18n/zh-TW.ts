import type { Dict } from "./index.js";

/** 繁体中文界面文案。键和函数签名对齐 zh-CN 基准，由类型检查保证齐全。 */
export const zhTW: Dict = {
  board: {
    eyebrow: "選擇板",
    defaultTitle: "這一輪的選擇",
    progress: (total, done) => `共 ${total} 題 · 已答 ${done}`,
    cleared: "已清空，從第一題重新作答。",
    replyHelp: "交給對話的文字",
  },
  answer: {
    ask: "有疑問",
    verify: "需要實測",
    deferred: "這題先不定",
    custom: "都不合適，自己寫",
    customHead: "都不合適",
    customTail: "，自己寫",
    confirmClear: "確認清空",
    adoptRest: "剩餘全部採納",
    supplement: "這輪還想補充的話",
    skip: "只發補充，這輪先不答",
    tags: "標籤",
    customTags: "自訂標籤",
    autoAdopt: "自動採納建議並提交",
  },
  card: {
    pickSingle: "單選",
    pickMultiple: "多選",
    need: "這題還沒答完。",
    noteTitle: "補充原因",
    notePlaceholder: "可選。",
    suggestLabel: "建議 ",
    adoptNames: (numbers) => numbers.map((n) => `第 ${n} 種`).join("、"),
    adoptTitle: (names) => `選上建議的${names}`,
    adoptAria: (names) => `採用建議：${names}`,
    askTitle: "想問的",
    askPlaceholder: "寫下想先弄清的問題。",
    verifyTitle: "要驗證什麼",
    verifyPlaceholder: "可選。",
    customTitle: "你的決定",
    customPlaceholder: "用你自己的話寫決定。",
  },
  deferRest: {
    label: (deferred) => `後面的題都改成「${deferred}」`,
    thisQuestion: "這題",
    hint: "發現整體方向偏了時用：後面的題先不答，打回重新調整。後面已經答過的會被清空，要再點一下確認。",
    armStatus: (losing, seconds, confirmClear, rest) =>
      `${losing} 已有作答，會被清掉。${seconds} 秒內再點一下「${confirmClear}」，把 ${rest} 改成先不定。`,
    appliedStatus: (rest, questionId) =>
      `已把 ${rest} 改成先不定。在 ${questionId} 寫下為什麼偏了，再提交。`,
  },
  footer: {
    submit: "提交並繼續",
    revise: "再改一次",
    copy: "複製回答",
  },
  extra: {
    supplementPlaceholder: "跟某一題無關、但希望這次一起帶上的話。",
    supplementHelp: "原因寫在對應的題下面。這裡只放整輪都算的附言。",
  },
  gap: {
    skip: (supplement) => `只發補充時，先在「${supplement}」裡寫點內容。`,
    custom: (questionId, custom) => `${questionId} 選了「${custom}」，還沒寫決定。`,
    ask: (questionId, ask) => `${questionId} 點了「${ask}」，還沒寫想問的。`,
    answer: (questionId) => `還有題目沒答：${questionId}。點一個方案，或換一種答法。`,
  },
  restart: {
    label: "重新作答",
    title: "清空這塊選擇板的全部作答，回到第一題",
  },
  jump: {
    topLabel: "回到頂部，第一題",
    next: (after) => `下一題，後面還有 ${after} 題`,
    navAria: "跳轉",
  },
  settings: {
    panelLabel: "設定",
    keyNote: "點到某題後按數字鍵 1 到 6 選方案。",
    languageLabel: "介面語言",
    followSystem: (name) => `跟隨系統（${name}）`,
    autoScroll: "單選題選好後自動捲到下一題",
    enterAdvance: "文字框裡按 Enter 跳到下一個框",
    enterAdvanceHelp: "最後一個框按 Enter 提交，Ctrl+Enter 換行。關掉後 Enter 照常換行。",
    mirrorRight: "靠右模式",
    mirrorRightHelp: "答法那排按鈕、標籤行和底部按鈕都靠右排。",
    markLastTouch: "標出最後一次選擇或編輯的地方",
    markLastTouchHelp: "最後點過的按鈕、方案，或最後寫過字的文字框，帶一圈淡藍色外框。",
    writeRecords: "提交後把作答寫進決策記錄",
    writeRecordsHelp:
      "把這一輪的題目、你的作答和原因追加到目前工作區的 docs/decisions，有「需要實測」的題另寫一份待驗證清單。關掉後都不寫，模型也不會補寫。",
    autoAdoptHelp:
      "危險選項：開啟選擇板時直接選上全部建議並交給模型，不經你過目。只在任務很簡單、或不想再答題時開啟。勾選後從下一塊選擇板開始生效，之後的對話裡也一樣，直到連續自動交滿下面的輪數時自動關掉；有題沒給建議時，只替你選上有建議的題，其餘等你來答。",
  },
  tagEditor: {
    help: (tags, maxTags, maxLength) =>
      `每題的答法按鈕下面會多一排「${tags}」。點上的標籤寫進作答和決策記錄，例如 #重要；模型會當作你對這題的態度參考，但不改變選擇。最多 ${maxTags} 個，每個最多 ${maxLength} 個字，不能有空格或 #。`,
    addButton: "新增",
    namePlaceholder: "新標籤，例如 重要",
    nameAria: "新標籤",
    removeTag: (tag) => `刪掉標籤「${tag}」`,
    notices: {
      empty: "先寫標籤名。",
      tooMany: (maxTags) => `最多 ${maxTags} 個標籤，先刪掉一個再加。`,
      tooLong: (maxLength) => `標籤最多 ${maxLength} 個字。`,
      badChars: "標籤裡不能有空格或 #。",
      duplicate: (tag) => `已經有「${tag}」了。`,
    },
  },
  adoptLimit: {
    linePrefix: (autoAdopt) => `「${autoAdopt}」最多連續交 `,
    lineSuffix: " 輪，之後停下並自動關掉",
    help: (min, max) =>
      `到了這個輪數，下一塊選擇板只先選上建議、等你過目，同時關掉上面的開關，要再用得重新勾上。沒到這個輪數時，你在選擇板裡親手提交一次就重新計數。可填 ${min} 到 ${max}。`,
  },
  adoption: {
    prefilled: (autoAdopt) => `已按「${autoAdopt}」先選上有建議的題。沒有建議的題答完後，點「提交並繼續」。`,
    paused: (autoAdopt) =>
      `連續自動交滿了設定裡的輪數，「${autoAdopt}」已替你關掉。這塊的建議都已選上，過目後點「提交並繼續」；要再用，在設定裡重新勾上。`,
    submitted: (autoAdopt) => `已按「${autoAdopt}」採納全部建議並交給模型。想改就點「再改一次」，改完再提交。`,
  },
  status: {
    submitting: "正在提交…",
    sentReply: "已發進對話，會按這段作答繼續。",
    sentSupplement: "已發進對話，會按這段補充繼續。",
    copyOk: "已複製。",
    copyManual: "複製沒成功。文字已選中，按 Ctrl+C。",
    reorganizeFail: "回答無法整理。",
    unsentHost: "沒能發進對話。複製下面的文字，貼回輸入框。",
    unsentPreview: "預覽不會送進對話。下面是將要提交的文字。",
    reviseHint: "可以繼續改。改完再提交一次。",
    settingsUnsaved: "設定沒能儲存，這次只在這塊選擇板裡生效。",
    submitFailed: "提交沒有完成。",
  },
  boot: {
    notConnected: "選擇板沒能連上對話。",
    notOpened: "選擇板沒有開啟。",
    boardUnavailable: "題目無法顯示。",
    staleServer: "工具服務還是舊版本：在 Cursor 裡執行 Developer: Reload Window。",
    previewBanner: "這是本機預覽。提交只會顯示將交給對話的文字。",
  },
};
