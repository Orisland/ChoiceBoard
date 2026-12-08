import type { Dict } from "./index.js";

/** 英语界面文案。键和函数签名对齐 zh-CN 基准，由类型检查保证齐全。 */
export const en: Dict = {
  board: {
    eyebrow: "Choice Board",
    defaultTitle: "This round's choices",
    progress: (total, done) => `${done} of ${total} answered`,
    cleared: "Cleared. Start again from the first question.",
    replyHelp: "Text sent to the conversation",
  },
  answer: {
    ask: "Have a question",
    verify: "Needs testing",
    deferred: "Leave this one open",
    custom: "None fit, write my own",
    customHead: "None fit",
    customTail: ", write my own",
    confirmClear: "Confirm clear",
    adoptRest: "Adopt all remaining",
    supplement: "Anything to add this round",
    skip: "Send only the note, leave this round unanswered",
    tags: "Tags",
    customTags: "Custom tags",
    autoAdopt: "Adopt suggestions and submit automatically",
  },
  card: {
    pickSingle: "Single choice",
    pickMultiple: "Multiple choice",
    need: "This question isn't fully answered.",
    noteTitle: "Add a reason",
    notePlaceholder: "Optional.",
    suggestLabel: "Suggested ",
    adoptNames: (numbers) => numbers.map((n) => `option ${n}`).join(", "),
    adoptTitle: (names) => `Select the suggested ${names}`,
    adoptAria: (names) => `Adopt suggestion: ${names}`,
    askTitle: "Your question",
    askPlaceholder: "Write what you want cleared up first.",
    verifyTitle: "What to verify",
    verifyPlaceholder: "Optional.",
    customTitle: "Your decision",
    customPlaceholder: "Write your decision in your own words.",
  },
  deferRest: {
    label: (deferred) => `Change the rest to "${deferred}"`,
    thisQuestion: "this question",
    hint: "Use when the overall direction is off: leave the later questions unanswered and send them back for rework. Answers already given to them will be cleared, so it asks for one more confirming click.",
    armStatus: (losing, seconds, confirmClear, rest) =>
      `${losing} already has answers that will be cleared. Click "${confirmClear}" again within ${seconds}s to set ${rest} to open.`,
    appliedStatus: (rest, questionId) =>
      `Set ${rest} to open. Write why the direction was off in ${questionId}, then submit.`,
  },
  footer: {
    submit: "Submit and continue",
    revise: "Revise again",
    copy: "Copy answer",
  },
  extra: {
    supplementPlaceholder: "Something unrelated to any single question but worth sending this round.",
    supplementHelp: "Reasons go under each question. This is only for notes that apply to the whole round.",
  },
  gap: {
    skip: (supplement) => `To send only a note, write something in "${supplement}" first.`,
    custom: (questionId, custom) => `${questionId} picked "${custom}" but no decision is written yet.`,
    ask: (questionId, ask) => `${questionId} marked "${ask}" but no question is written yet.`,
    answer: (questionId) => `Still unanswered: ${questionId}. Pick an option, or switch how you answer.`,
  },
  restart: {
    label: "Start over",
    title: "Clear every answer on this board and go back to the first question",
  },
  jump: {
    topLabel: "Back to top, first question",
    next: (after) => `Next question, ${after} more after it`,
    navAria: "Jump",
  },
  settings: {
    panelLabel: "Settings",
    keyNote: "After focusing a question, press number keys 1 to 6 to pick an option.",
    languageLabel: "Interface language",
    followSystem: (name) => `Follow system (${name})`,
    autoScroll: "Scroll to the next question after a single-choice pick",
    enterAdvance: "Press Enter in a text box to jump to the next box",
    enterAdvanceHelp:
      "Enter in the last box submits; Ctrl+Enter inserts a newline. When off, Enter inserts a newline as usual.",
    mirrorRight: "Right-aligned mode",
    mirrorRightHelp: "The answer-mode buttons, tag row and bottom buttons all align right.",
    markLastTouch: "Mark the last place you picked or edited",
    markLastTouchHelp: "The last button, option, or text box you touched gets a light blue outline.",
    writeRecords: "Write answers to the decision record after submitting",
    writeRecordsHelp:
      'Append this round\'s questions, your answers and reasons to docs/decisions in the current workspace; questions marked "needs testing" also go to a separate to-verify checklist. When off, nothing is written and the model won\'t write it either.',
    autoAdoptHelp:
      "Dangerous option: when the board opens, select every suggestion and send it to the model without your review. Use only for very simple tasks, or when you don't want to answer. It takes effect from the next board on, and in later turns too, until the number of consecutive auto-submits below is reached, when it turns itself off; if some questions have no suggestion, only the ones with suggestions are selected and the rest wait for you.",
  },
  tagEditor: {
    help: (tags, maxTags, maxLength) =>
      `Each question gets an extra "${tags}" row below the answer buttons. Tags you select go into the answer and the decision record, e.g. #important; the model treats them as your stance on the question but they don't change your choice. Up to ${maxTags}, each at most ${maxLength} characters, no spaces or #.`,
    addButton: "Add",
    namePlaceholder: "New tag, e.g. important",
    nameAria: "New tag",
    removeTag: (tag) => `Remove tag "${tag}"`,
    notices: {
      empty: "Write a tag name first.",
      tooMany: (maxTags) => `At most ${maxTags} tags. Remove one before adding another.`,
      tooLong: (maxLength) => `A tag is at most ${maxLength} characters.`,
      badChars: "Tags can't contain spaces or #.",
      duplicate: (tag) => `"${tag}" already exists.`,
    },
  },
  adoptLimit: {
    linePrefix: (autoAdopt) => `"${autoAdopt}" for at most `,
    lineSuffix: " rounds in a row, then stop and turn itself off",
    help: (min, max) =>
      `At that count, the next board only pre-selects the suggestions for your review and turns off the switch above, which you'd re-enable to use again. Before that count, submitting once yourself on the board resets it. Allowed ${min} to ${max}.`,
  },
  adoption: {
    prefilled: (autoAdopt) =>
      `Pre-selected the questions with suggestions per "${autoAdopt}". After answering the ones without suggestions, click "Submit and continue".`,
    paused: (autoAdopt) =>
      `The set number of consecutive auto-submits was reached, so "${autoAdopt}" turned itself off. The suggestions here are all selected; review them and click "Submit and continue". To use it again, re-enable it in settings.`,
    submitted: (autoAdopt) =>
      `Adopted all suggestions and sent them to the model per "${autoAdopt}". To change, click "Revise again", then submit.`,
  },
  status: {
    submitting: "Submitting…",
    sentReply: "Sent to the conversation; it will continue from this answer.",
    sentSupplement: "Sent to the conversation; it will continue from this note.",
    copyOk: "Copied.",
    copyManual: "Copy didn't work. The text is selected, press Ctrl+C.",
    reorganizeFail: "The answer can't be assembled.",
    unsentHost: "Couldn't send to the conversation. Copy the text below and paste it back into the input box.",
    unsentPreview: "Preview won't send to the conversation. Below is the text that would be submitted.",
    reviseHint: "You can keep editing. Submit again when done.",
    settingsUnsaved: "Settings couldn't be saved; this applies only to this board.",
    submitFailed: "Submission didn't complete.",
  },
  boot: {
    notConnected: "The choice board couldn't connect to the conversation.",
    notOpened: "The choice board isn't open.",
    boardUnavailable: "The questions can't be shown.",
    staleServer: "The tool service is still an old version: run Developer: Reload Window in Cursor.",
    previewBanner: "This is a local preview. Submitting only shows the text that would go to the conversation.",
  },
};
