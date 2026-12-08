import type { Dict } from "./index.js";

/** 日语界面文案。键和函数签名对齐 zh-CN 基准，由类型检查保证齐全。 */
export const ja: Dict = {
  board: {
    eyebrow: "選択ボード",
    defaultTitle: "今回の選択",
    progress: (total, done) => `全 ${total} 問 · 回答済み ${done}`,
    cleared: "クリアしました。最初の問題から回答し直してください。",
    replyHelp: "会話に送るテキスト",
  },
  answer: {
    ask: "質問がある",
    verify: "要検証",
    deferred: "この問題は保留",
    custom: "どれも合わない、自分で書く",
    customHead: "どれも合わない",
    customTail: "、自分で書く",
    confirmClear: "クリアを確認",
    adoptRest: "残りをすべて採用",
    supplement: "今回補足したいこと",
    skip: "補足だけ送り、今回は回答しない",
    tags: "タグ",
    customTags: "カスタムタグ",
    autoAdopt: "提案を自動採用して送信",
  },
  card: {
    pickSingle: "単一選択",
    pickMultiple: "複数選択",
    need: "この問題はまだ回答し終えていません。",
    noteTitle: "理由を補足",
    notePlaceholder: "任意。",
    suggestLabel: "提案 ",
    adoptNames: (numbers) => numbers.map((n) => `${n} 番目`).join("、"),
    adoptTitle: (names) => `提案の${names}を選ぶ`,
    adoptAria: (names) => `提案を採用：${names}`,
    askTitle: "質問したいこと",
    askPlaceholder: "先に確かめたいことを書いてください。",
    verifyTitle: "検証したいこと",
    verifyPlaceholder: "任意。",
    customTitle: "あなたの決定",
    customPlaceholder: "自分の言葉で決定を書いてください。",
  },
  deferRest: {
    label: (deferred) => `以降の問題をすべて「${deferred}」にする`,
    thisQuestion: "この問題",
    hint: "全体の方向がずれていると気づいたときに使います：以降の問題は回答せず、差し戻して立て直します。すでに回答した分はクリアされるので、もう一度確認のクリックが必要です。",
    armStatus: (losing, seconds, confirmClear, rest) =>
      `${losing} には回答があり、クリアされます。${seconds} 秒以内にもう一度「${confirmClear}」を押すと、${rest} を保留にします。`,
    appliedStatus: (rest, questionId) =>
      `${rest} を保留にしました。${questionId} になぜずれたかを書いてから送信してください。`,
  },
  footer: {
    submit: "送信して続ける",
    revise: "もう一度直す",
    copy: "回答をコピー",
  },
  extra: {
    supplementPlaceholder: "どの問題とも関係ないが、今回一緒に伝えたいこと。",
    supplementHelp: "理由は各問題の下に書きます。ここは今回全体にかかる補足だけを書きます。",
  },
  gap: {
    skip: (supplement) => `補足だけ送るときは、先に「${supplement}」に何か書いてください。`,
    custom: (questionId, custom) => `${questionId} は「${custom}」を選びましたが、まだ決定が書かれていません。`,
    ask: (questionId, ask) => `${questionId} は「${ask}」を押しましたが、まだ質問が書かれていません。`,
    answer: (questionId) => `まだ回答していない問題があります：${questionId}。選択肢を選ぶか、回答方法を変えてください。`,
  },
  restart: {
    label: "回答をやり直す",
    title: "この選択ボードの回答をすべてクリアし、最初の問題に戻る",
  },
  jump: {
    topLabel: "先頭へ、最初の問題",
    next: (after) => `次の問題、あと ${after} 問`,
    navAria: "ジャンプ",
  },
  settings: {
    panelLabel: "設定",
    keyNote: "問題を選んでから数字キー 1 〜 6 で選択肢を選べます。",
    languageLabel: "表示言語",
    followSystem: (name) => `システムに合わせる（${name}）`,
    autoScroll: "単一選択の問題を選んだら次の問題へ自動スクロール",
    enterAdvance: "テキスト欄で Enter を押すと次の欄へ移動",
    enterAdvanceHelp: "最後の欄で Enter を押すと送信、Ctrl+Enter で改行。オフにすると Enter は通常どおり改行します。",
    mirrorRight: "右寄せモード",
    mirrorRightHelp: "回答方法のボタン列、タグ行、下部のボタンをすべて右寄せにします。",
    markLastTouch: "最後に選択・編集した場所を示す",
    markLastTouchHelp: "最後に押したボタンや選択肢、最後に文字を書いたテキスト欄に薄い青色の枠が付きます。",
    writeRecords: "送信後に回答を決定記録へ書き込む",
    writeRecordsHelp:
      "今回の問題・あなたの回答・理由を現在のワークスペースの docs/decisions に追記します。「要検証」の問題は別の検証待ちリストにも書きます。オフにすると何も書かず、モデルも書き足しません。",
    autoAdoptHelp:
      "危険な設定：選択ボードを開くと、すべての提案をそのまま選んであなたの確認なしにモデルへ送ります。とても簡単なタスクのとき、またはもう回答したくないときだけ使ってください。チェックすると次の選択ボードから有効になり、以降の会話でも同様です。下の回数だけ連続で自動送信すると自動的にオフになります。提案のない問題があるときは、提案のある問題だけを選び、残りはあなたの回答を待ちます。",
  },
  tagEditor: {
    help: (tags, maxTags, maxLength) =>
      `各問題の回答ボタンの下に「${tags}」の行が増えます。選んだタグは回答と決定記録に書かれます（例：#重要）。モデルはそれをその問題へのあなたの姿勢の参考にしますが、選択は変えません。最大 ${maxTags} 個、各 ${maxLength} 文字まで、スペースや # は使えません。`,
    addButton: "追加",
    namePlaceholder: "新しいタグ、例：重要",
    nameAria: "新しいタグ",
    removeTag: (tag) => `タグ「${tag}」を削除`,
    notices: {
      empty: "先にタグ名を書いてください。",
      tooMany: (maxTags) => `タグは最大 ${maxTags} 個です。1 つ削除してから追加してください。`,
      tooLong: (maxLength) => `タグは最大 ${maxLength} 文字です。`,
      badChars: "タグにスペースや # は使えません。",
      duplicate: (tag) => `「${tag}」はすでにあります。`,
    },
  },
  adoptLimit: {
    linePrefix: (autoAdopt) => `「${autoAdopt}」は連続で最大 `,
    lineSuffix: " 回まで、その後は止まって自動的にオフ",
    help: (min, max) =>
      `この回数に達すると、次の選択ボードは提案を選んでおくだけであなたの確認を待ち、同時に上のスイッチをオフにします。再び使うには付け直してください。この回数に達する前に、選択ボードで自分で一度送信すると数え直します。${min} 〜 ${max} を入力できます。`,
  },
  adoption: {
    prefilled: (autoAdopt) =>
      `「${autoAdopt}」に従って提案のある問題を選んでおきました。提案のない問題に答えたら、「送信して続ける」を押してください。`,
    paused: (autoAdopt) =>
      `設定した連続自動送信の回数に達したため、「${autoAdopt}」を自動的にオフにしました。ここの提案はすべて選んであります。確認して「送信して続ける」を押してください。再び使うには設定で付け直してください。`,
    submitted: (autoAdopt) =>
      `「${autoAdopt}」に従ってすべての提案を採用し、モデルへ送りました。変えたいときは「もう一度直す」を押し、直してから送信してください。`,
  },
  status: {
    submitting: "送信しています…",
    sentReply: "会話に送りました。この回答に沿って続きます。",
    sentSupplement: "会話に送りました。この補足に沿って続きます。",
    copyOk: "コピーしました。",
    copyManual: "コピーできませんでした。テキストは選択済みです。Ctrl+C を押してください。",
    reorganizeFail: "回答をまとめられません。",
    unsentHost: "会話に送れませんでした。下のテキストをコピーして入力欄に貼り戻してください。",
    unsentPreview: "プレビューは会話に送られません。下は送信されるテキストです。",
    reviseHint: "続けて直せます。直したらもう一度送信してください。",
    settingsUnsaved: "設定を保存できませんでした。今回はこの選択ボードだけで有効です。",
    submitFailed: "送信が完了しませんでした。",
  },
  boot: {
    notConnected: "選択ボードが会話につながりませんでした。",
    notOpened: "選択ボードは開いていません。",
    boardUnavailable: "問題を表示できません。",
    staleServer: "ツールサービスがまだ古いバージョンです：Cursor で Developer: Reload Window を実行してください。",
    previewBanner: "これはローカルプレビューです。送信しても会話に渡すテキストを表示するだけです。",
  },
};
