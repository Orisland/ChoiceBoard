import type { Board } from "../src/board.js";
import { LABELS } from "../src/labels.js";
import {
  countAnswered,
  emptyAnswer,
  gapAfter,
  gapMessage,
  isAnswerFlag,
  isAnswerMode,
  replyHasContent,
  type ReplyDraft,
  type ReplyGap,
} from "../src/reply.js";
import { DEFAULT_SETTINGS, type BoardSettings, type SettingsPatch } from "../src/settings.js";
import {
  adoptCard,
  cardFlags,
  chooseMode,
  clearCard,
  fillCard,
  flagField,
  gapField,
  isBlank,
  isSinglePicked,
  modeField,
  readAnswer,
  renderCard,
  syncTags,
  toggleFlag,
  toggleOption,
  toggleTag,
} from "./card.js";
import { button, el, textField } from "./dom.js";
import { mountJumpNav } from "./jump-nav.js";
import { createGapHighlight } from "./gap-highlight.js";
import { createLastTouch } from "./last-touch.js";
import { focusInBoard, following, handleFieldKey, revealCard, revealTop } from "./navigation.js";
import { renderRestartButton } from "./restart-button.js";
import { renderSettingsPanel } from "./settings-panel.js";

export type BoardActions = {
  onSubmit(): void;
  /** 只发补充，这轮先不答 */
  onSkip(): void;
  onCopy(): void;
  onRevise(): void;
  /** 用户在「设置」里改了某一项，只交出改了的那项去保存。 */
  onSettingsChange(patch: SettingsPatch): void;
};

export type BoardOptions = {
  /** 页头上方的提示，例如本地预览说明。 */
  banner?: string;
  /** 打开时先用的设置。保存的设置读回来后用 BoardView.applySettings 更新。 */
  settings?: BoardSettings;
};

export type BoardView = {
  readonly board: Board;
  /** skipped 为 true 时表示只发补充。 */
  collect(skipped: boolean): ReplyDraft;
  /** 把一份作答填回页面，和 collect 相反。草稿里没有的题清空；skipped 不在页面上，不填。 */
  fill(draft: ReplyDraft): void;
  /** 把还没答的题按建议填上，和「剩余全部采纳」按钮一样。 */
  adoptRest(): void;
  /**
   * 连续点提交时这次该指出的缺项：上次指出的那题后面的下一道没答完的，后面没有就绕回最前面。
   * 都答完时返回 null，之后再有缺项又从最前面找。
   */
  nextGap(draft: ReplyDraft): ReplyGap | null;
  /**
   * 标出缺项：题目没答完就把那张卡滚到顶部，滚到位后红光呼吸几下，再留着暗淡的红光；缺字时光标放进那个框。只发补充却没写就聚焦补充框。
   * 底部同时写明缺什么，作答一有变动这句就清掉。
   */
  showGap(gap: ReplyGap): void;
  setStatus(message: string, tone: "idle" | "ok" | "warn"): void;
  showReply(text: string): void;
  focusReply(): void;
  setLocked(locked: boolean): void;
  /** 换上读回来的设置，面板跟着更新。 */
  applySettings(settings: BoardSettings): void;
};

/** 锁定后仍可用的按钮：复制、再改一次、只管滚动的跳转箭头，以及打开设置的齿轮。 */
const ALWAYS_ON = new Set(["copy", "revise", "jump-top", "jump-next", "settings-toggle"]);

/** 锁定时要停用的控件：作答用的按钮和文本框。设置不算作答，锁定时照样能改。 */
function lockableControls(root: ParentNode): Array<HTMLButtonElement | HTMLTextAreaElement> {
  return [...root.querySelectorAll<HTMLButtonElement | HTMLTextAreaElement>("button, textarea")].filter(
    (node) => !ALWAYS_ON.has(node.dataset.role ?? "") && !node.closest(".settings"),
  );
}

/** 页头。toolbar 是进度那一行，设置齿轮排在它最左端。 */
function renderHeader(board: Board): { header: HTMLElement; toolbar: HTMLElement; progress: HTMLElement } {
  const header = el("header");
  header.append(el("p", "eyebrow", "选择板"), el("h1", "title", board.title ?? "这一轮的选择"));
  if (board.preamble) header.append(el("p", "preamble", board.preamble));
  const progress = el("p", "progress");
  const adoptRest = button("ghost", LABELS.adoptRest, "adopt-rest");
  adoptRest.hidden = !board.questions.some((question) => question.recommendation);
  const toolbar = el("div", "toolbar");
  toolbar.append(progress, adoptRest);
  header.append(toolbar);
  return { header, toolbar, progress };
}

type ExtraParts = {
  extra: HTMLElement;
  supplement: HTMLTextAreaElement;
};

/** 整轮附言：补充，以及只发补充的按钮。 */
function renderExtra(): ExtraParts {
  const extra = el("section", "extra");
  const supplement = textField(LABELS.supplement, "supplement", {
    rows: 3,
    placeholder: "跟某一题无关、但希望这次一起带上的话。",
    help: "原因写在对应的题下面。这里只放整轮都算的附言。",
  });
  const actions = el("div", "extra-actions");
  actions.append(button("ghost", LABELS.skip, "skip"));
  extra.append(supplement.field, actions);
  return { extra, supplement: supplement.input };
}

type FooterParts = {
  footer: HTMLElement;
  status: HTMLElement;
  submit: HTMLButtonElement;
  /** 提交后顶替「提交并继续」的位置，平时藏着。 */
  revise: HTMLButtonElement;
};

/**
 * 吸底的按钮栏：提交并继续（提交后换成再改一次）、重新回答、复制回答。
 * 跳转箭头排在最后，窄的时候就落在按钮那一行的右端。
 */
function renderFooter(restart: HTMLButtonElement, jumpNav: HTMLElement): FooterParts {
  const status = el("p", "status");
  status.dataset.role = "status";
  status.dataset.tone = "idle";
  status.setAttribute("aria-live", "polite");
  const submit = button("primary", "提交并继续", "submit");
  const revise = button("ghost", "再改一次", "revise");
  revise.hidden = true;
  const footer = el("footer", "footer");
  footer.append(status, submit, revise, restart, button("ghost", "复制回答", "copy"), jumpNav);
  return { footer, status, submit, revise };
}

function renderReply(): { wrap: HTMLElement; reply: HTMLElement } {
  const wrap = el("section", "reply-wrap");
  wrap.hidden = true;
  const reply = el("pre", "reply");
  reply.tabIndex = 0;
  wrap.append(el("p", "field-help", "交给对话的文字"), reply);
  return { wrap, reply };
}

/** 卡片里一次点击带来的变化：pick 是点了方案或采用了建议，edit 是点了标记、换了答法或点了标签。 */
type CardChange = "none" | "edit" | "pick";

/** 点标记：点上时把焦点移到它的文本框。 */
function clickFlag(card: HTMLElement, toggle: HTMLElement): CardChange {
  const flag = toggle.dataset.flag;
  if (!isAnswerFlag(flag)) return "none";
  if (toggleFlag(card, flag)) {
    const field = flagField(card, flag);
    if (field) focusInBoard(field);
  }
  return "edit";
}

/** 换答法：换到要写字的答法时把焦点移到它的文本框。 */
function clickMode(card: HTMLElement, toggle: HTMLElement): CardChange {
  const mode = toggle.dataset.mode;
  if (!isAnswerMode(mode)) return "none";
  const field = modeField(card, chooseMode(card, mode));
  if (field) focusInBoard(field);
  return "edit";
}

/** 卡片里的点击：采用建议、点标记、换答法、点标签、点方案。 */
function handleCardClick(card: HTMLElement, target: Element): CardChange {
  if (target.closest("[data-role='adopt']")) return adoptCard(card) ? "pick" : "none";
  const flag = target.closest<HTMLElement>("[data-role='flag']");
  if (flag) return clickFlag(card, flag);
  const mode = target.closest<HTMLElement>("[data-role='mode']");
  if (mode) return clickMode(card, mode);
  const tag = target.closest<HTMLElement>("[data-role='tag']");
  if (tag) {
    toggleTag(tag);
    return "edit";
  }
  const option = target.closest<HTMLButtonElement>("[data-option-id]");
  if (!option?.dataset.optionId || option.disabled) return "none";
  toggleOption(card, option.dataset.optionId);
  return "pick";
}

/** 数字键 1 到 6 选当前卡片的对应方案。返回选的方案和它所在的卡片，没处理这次按键时返回 null。 */
function handleNumberKey(event: KeyboardEvent): { card: HTMLElement; option: HTMLButtonElement } | null {
  if (event.metaKey || event.ctrlKey || event.altKey || !/^[1-6]$/.test(event.key)) return null;
  const target = event.target;
  if (!(target instanceof Element) || target instanceof HTMLTextAreaElement) return null;
  const card = target.closest<HTMLElement>(".card");
  if (!card) return null;
  const option = [...card.querySelectorAll<HTMLButtonElement>("[data-option-id]")][Number(event.key) - 1];
  if (!option?.dataset.optionId || option.disabled) return null;
  event.preventDefault();
  toggleOption(card, option.dataset.optionId);
  return { card, option };
}

/** 把一轮题目画成卡片。作答以页面上的按钮和文本框为准。 */
export function mountBoard(
  root: HTMLElement,
  board: Board,
  actions: BoardActions,
  options: BoardOptions = {},
): BoardView {
  let settings = options.settings ?? DEFAULT_SETTINGS;
  let locked = false;
  const boardEl = el("div", "board");
  applyAppearance();
  if (options.banner) boardEl.append(el("p", "banner", options.banner));
  const { header, toolbar, progress } = renderHeader(board);
  const settingsPanel = renderSettingsPanel(settings, (patch) => {
    settings = { ...settings, ...patch };
    actions.onSettingsChange(patch);
    if (patch.tags) syncAllTags();
    applyAppearance();
  });
  toolbar.prepend(settingsPanel.toggle);
  header.append(settingsPanel.element);
  const cards = board.questions.map((question) => renderCard(question, settings.tags));
  const list = el("div", "cards");
  list.append(...cards);
  const { extra, supplement } = renderExtra();
  /**
   * 点 top 箭头回去检查时已经答过的题。这些题再改选不自动滚，免得检查到一半被带走；
   * 当时还没答的题照常滚。只在这块选择板里有效，不改设置；「重新回答」清空后作废。
   */
  const reviewing = new Set<HTMLElement>();
  /** 上次指出缺项的那题。连续点提交时从它后面接着找；都答完或「重新回答」后从最前面找。 */
  let shownGap: string | null = null;
  /** 底部那行正在说缺什么。作答一变这句就过时了，refresh 时清掉；别的提示不动。 */
  let gapNotice = false;
  const jumpNav = mountJumpNav(cards, () => {
    cards.filter((card) => !isBlank(card)).forEach((card) => reviewing.add(card));
  });
  const restart = renderRestartButton();
  const { footer, status, submit, revise } = renderFooter(restart.element, jumpNav.element);
  const replyParts = renderReply();
  boardEl.append(header, list, extra, el("div", "footer-spacer"), footer, replyParts.wrap);
  root.replaceChildren(boardEl);
  jumpNav.update();

  const gapHighlight = createGapHighlight(cards);
  const lastTouch = createLastTouch();

  const view: BoardView = {
    board,
    collect: (skipped) => ({
      answers: cards.map((card) => readAnswer(card)),
      skipped,
      supplement: supplement.value,
    }),
    fill(draft) {
      cards.forEach((card) => {
        const questionId = card.dataset.questionId ?? "";
        fillCard(card, draft.answers.find((item) => item.questionId === questionId) ?? emptyAnswer(questionId));
      });
      supplement.value = draft.supplement;
      lastTouch.mark(null);
      refresh();
    },
    adoptRest,
    nextGap(draft) {
      const gap = gapAfter(board, draft, shownGap);
      if (!gap) shownGap = null;
      return gap;
    },
    showGap(gap) {
      view.setStatus(gapMessage(gap), "warn");
      gapNotice = true;
      if (gap.kind === "skip") {
        gapHighlight.show(null);
        focusInBoard(supplement, "nearest", "auto");
        return;
      }
      const card = cards.find((node) => node.dataset.questionId === gap.questionId);
      if (!card) {
        gapHighlight.show(null);
        return;
      }
      shownGap = gap.questionId;
      gapHighlight.show(card, revealCard(card, gapField(card, gap.missing) ?? card));
    },
    setStatus(message, tone) {
      status.textContent = message;
      status.dataset.tone = tone;
      gapNotice = false;
    },
    showReply(text) {
      replyParts.reply.textContent = text;
      replyParts.wrap.hidden = false;
    },
    focusReply() {
      const range = document.createRange();
      range.selectNodeContents(replyParts.reply);
      const selection = document.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    },
    setLocked(next) {
      locked = next;
      applyLock();
    },
    applySettings(next) {
      settings = next;
      settingsPanel.apply(next);
      syncAllTags();
      applyAppearance();
    },
  };

  /** 锁定时停用作答控件，「提交并继续」换成「再改一次」，正在等确认的「重新回答」也收起来。 */
  function applyLock(): void {
    lockableControls(boardEl).forEach((node) => {
      node.disabled = locked;
    });
    submit.hidden = locked;
    revise.hidden = !locked;
    if (locked) restart.reset();
  }

  /** 设置里的标签变了，每题的标签行跟着重画。锁定时新画的标签按钮同样锁住。 */
  function syncAllTags(): void {
    cards.forEach((card) => syncTags(card, settings.tags));
    if (locked) applyLock();
  }

  /** 只改样子的设置：右置模式和淡蓝框提醒。给整块加上或去掉对应的标记，怎么显示由样式表决定。 */
  function applyAppearance(): void {
    boardEl.classList.toggle("is-mirrored", settings.mirrorRight);
    boardEl.classList.toggle("marks-last-touch", settings.markLastTouch);
  }

  function refresh(): void {
    gapHighlight.show(null);
    if (gapNotice) view.setStatus("", "idle");
    const done = countAnswered(board, view.collect(false));
    progress.textContent = `共 ${board.questions.length} 题 · 已答 ${done}`;
  }

  function adoptRest(): void {
    cards.filter((card) => isBlank(card)).forEach((card) => adoptCard(card));
    refresh();
  }

  /** 「重新回答」：什么都没填时直接回到顶部；填过时第一下等确认，确认后清空整块。 */
  function restartBoard(): void {
    if (!replyHasContent(view.collect(false))) {
      restart.reset();
      revealTop(cards[0]);
      return;
    }
    if (restart.press()) clearBoard();
  }

  /** 清空整块作答，变回一题没答的样子，再回到第一题。检查中的暂停和缺项的轮转都从头来。 */
  function clearBoard(): void {
    cards.forEach((card) => clearCard(card));
    supplement.value = "";
    replyParts.wrap.hidden = true;
    reviewing.clear();
    shownGap = null;
    lastTouch.mark(null);
    refresh();
    view.setStatus("已清空，从第一题重新答。", "idle");
    revealTop(cards[0]);
  }

  /**
   * 单选题选好后滚到下一题。设置里关掉时、回到顶部检查中的题、最后一题、取消选中、多选题，
   * 以及点着标记还要接着写的题都不滚。
   */
  function advanceAfterPick(card: HTMLElement): void {
    if (!settings.autoScroll || reviewing.has(card)) return;
    if (!isSinglePicked(card) || cardFlags(card).length > 0) return;
    const next = following(cards, card);
    if (next) void revealCard(next);
  }

  /** 卡片外面的按钮，按 data-role 分派；control 是点到的那个按钮。 */
  const boardRoles = new Map<string, (control: HTMLElement) => void>([
    ["submit", () => actions.onSubmit()],
    ["skip", () => actions.onSkip()],
    ["copy", () => actions.onCopy()],
    ["revise", () => actions.onRevise()],
    [
      "adopt-rest",
      (control) => {
        adoptRest();
        lastTouch.mark(control);
      },
    ],
    ["restart", restartBoard],
  ]);

  boardEl.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const control = target.closest<HTMLElement>("[data-role]");
    const run = boardRoles.get(control?.dataset.role ?? "");
    if (control && run) {
      run(control);
      return;
    }
    const card = target.closest<HTMLElement>(".card");
    if (!card) return;
    const change = handleCardClick(card, target);
    if (change === "none") return;
    lastTouch.mark(target.closest("button"));
    refresh();
    if (change === "pick") advanceAfterPick(card);
  });

  boardEl.addEventListener("input", (event) => {
    if (!(event.target instanceof HTMLTextAreaElement)) return;
    lastTouch.mark(event.target);
    refresh();
  });

  boardEl.addEventListener("keydown", (event) => {
    if (settings.enterAdvance && handleFieldKey(event, boardEl, () => actions.onSubmit())) return;
    const picked = handleNumberKey(event);
    if (!picked) return;
    lastTouch.mark(picked.option);
    refresh();
    advanceAfterPick(picked.card);
  });

  refresh();
  return view;
}
