import type { Board } from "../src/board.js";
import { LABELS } from "../src/labels.js";
import { countAnswered, emptyAnswer, replyHasContent, type ReplyDraft, type ReplyGap } from "../src/reply.js";
import { DEFAULT_SETTINGS, type BoardSettings, type SettingsPatch } from "../src/settings.js";
import {
  adoptCard,
  cardFlags,
  clearCard,
  fillCard,
  isBlank,
  isSinglePicked,
  readAnswer,
  renderCard,
  syncTags,
} from "./card.js";
import { handleCardClick, handleNumberKey } from "./card-events.js";
import { createDeferRest } from "./defer-rest.js";
import { button, el, textField } from "./dom.js";
import { createGapRotation } from "./gap-rotation.js";
import { mountJumpNav } from "./jump-nav.js";
import { createLastTouch } from "./last-touch.js";
import { following, handleFieldKey, revealCard, revealTop } from "./navigation.js";
import { renderRestartButton } from "./restart-button.js";
import { renderSettingsPanel } from "./settings-panel.js";
import { createStatusLine, type StatusTone } from "./status-line.js";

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
   * 底部同时写明缺什么，作答一有变动这句就清掉。正在等确认的「!」先收起，免得按钮和底部说明对不上。
   */
  showGap(gap: ReplyGap): void;
  setStatus(message: string, tone: StatusTone): void;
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
  submit: HTMLButtonElement;
  /** 提交后顶替「提交并继续」的位置，平时藏着。 */
  revise: HTMLButtonElement;
};

/**
 * 吸底的按钮栏：最上面一行是提示，下面是提交并继续（提交后换成再改一次）、重新回答、复制回答。
 * 跳转箭头排在最后，窄的时候就落在按钮那一行的右端。
 */
function renderFooter(status: HTMLElement, restart: HTMLButtonElement, jumpNav: HTMLElement): FooterParts {
  const submit = button("primary", "提交并继续", "submit");
  const revise = button("ghost", "再改一次", "revise");
  revise.hidden = true;
  const footer = el("footer", "footer");
  footer.append(status, submit, revise, restart, button("ghost", "复制回答", "copy"), jumpNav);
  return { footer, submit, revise };
}

function renderReply(): { wrap: HTMLElement; reply: HTMLElement } {
  const wrap = el("section", "reply-wrap");
  wrap.hidden = true;
  const reply = el("pre", "reply");
  reply.tabIndex = 0;
  wrap.append(el("p", "field-help", "交给对话的文字"), reply);
  return { wrap, reply };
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
  const last = board.questions.length - 1;
  const cards = board.questions.map((question, index) =>
    renderCard(question, { tags: settings.tags, deferRest: index < last }),
  );
  const list = el("div", "cards");
  list.append(...cards);
  const { extra, supplement } = renderExtra();
  /**
   * 点 top 箭头回去检查时已经答过的题。这些题再改选不自动滚，免得检查到一半被带走；
   * 当时还没答的题照常滚。只在这块选择板里有效，不改设置；「重新回答」清空后作废。
   */
  const reviewing = new Set<HTMLElement>();
  const jumpNav = mountJumpNav(cards, () => {
    cards.filter((card) => !isBlank(card)).forEach((card) => reviewing.add(card));
  });
  const restart = renderRestartButton();
  const status = createStatusLine();
  const { footer, submit, revise } = renderFooter(status.element, restart.element, jumpNav.element);
  const replyParts = renderReply();
  boardEl.append(header, list, extra, el("div", "footer-spacer"), footer, replyParts.wrap);
  root.replaceChildren(boardEl);
  jumpNav.update();

  const gaps = createGapRotation(board, { cards, supplement, status });
  const deferRest = createDeferRest(cards, status);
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
    nextGap: (draft) => gaps.next(draft),
    showGap(gap) {
      deferRest.reset();
      gaps.show(gap);
    },
    setStatus: (message, tone) => status.show(message, tone),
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

  /** 锁定时停用作答控件，「提交并继续」换成「再改一次」，正在等确认的「重新回答」和「!」也收起来。 */
  function applyLock(): void {
    lockableControls(boardEl).forEach((node) => {
      node.disabled = locked;
    });
    submit.hidden = locked;
    revise.hidden = !locked;
    if (!locked) return;
    restart.reset();
    deferRest.reset();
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

  /** 作答有了变动：更新进度。缺项提示和等确认的「!」说的都是变动前的作答，一并收起。 */
  function refresh(): void {
    gaps.dismiss();
    deferRest.reset();
    const done = countAnswered(board, view.collect(false));
    progress.textContent = `共 ${board.questions.length} 题 · 已答 ${done}`;
  }

  function adoptRest(): void {
    cards.filter((card) => isBlank(card)).forEach((card) => adoptCard(card));
    refresh();
  }

  /** 「重新回答」：什么都没填时直接回到顶部；填过时第一下等确认，确认后清空整块。同一时间只留一个在等确认，所以先收起「!」的。 */
  function restartBoard(): void {
    deferRest.reset();
    if (!replyHasContent(view.collect(false))) {
      restart.reset();
      revealTop(cards[0]);
      return;
    }
    if (restart.press()) clearBoard();
  }

  /** 清空整块作答，变回一题没答的样子，再回到第一题。检查中的暂停、缺项的轮转和等确认的「!」都从头来。 */
  function clearBoard(): void {
    cards.forEach((card) => clearCard(card));
    supplement.value = "";
    replyParts.wrap.hidden = true;
    reviewing.clear();
    gaps.reset();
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

  /**
   * 点「!」：同一时间只留一个在等确认，所以先收起「重新回答」的。
   * 后面的题改好后标出这个按钮、更新进度；只是开始等第二下时作答没动。
   */
  function pressDeferRest(control: HTMLElement): void {
    const card = control.closest<HTMLElement>(".card");
    if (!card) return;
    restart.reset();
    if (deferRest.press(card) !== "deferred") return;
    lastTouch.mark(control);
    refresh();
  }

  /** 整块层面的按钮，按 data-role 分派：卡片外面的按钮，以及会动到后面几题的「!」。control 是点到的那个按钮。 */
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
    ["defer-rest", pressDeferRest],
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
