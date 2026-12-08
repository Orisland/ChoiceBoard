import type { ChoiceOption, ChoiceQuestion } from "../src/board.js";
import {
  ANSWER_FLAGS,
  isAnswerMode,
  type AnswerDraft,
  type AnswerFlag,
  type AnswerMode,
  type QuestionGap,
} from "../src/reply.js";
import { button, el, textField } from "./dom.js";
import { t } from "./i18n/index.js";

/** 按钮点开的文本框。 */
type FieldSpec = { title: string; placeholder: string };

/** 方案下面那排的前两个按钮：可以叠加在任何答法上的标记，点上就展开各自的文本框。 */
type FlagSpec = { flag: AnswerFlag; label: string; field: FieldSpec };

function flagSpecs(): readonly FlagSpec[] {
  const m = t();
  return [
    { flag: "ask", label: m.answer.ask, field: { title: m.card.askTitle, placeholder: m.card.askPlaceholder } },
    {
      flag: "verify",
      label: m.answer.verify,
      field: { title: m.card.verifyTitle, placeholder: m.card.verifyPlaceholder },
    },
  ];
}

/** 方案下面那排的后两个按钮：和点方案互斥的答法。带 field 的答法会展开一个文本框。 */
type AltMode = Exclude<AnswerMode, "options">;

/** tail 是按钮字样的后半截，单独一段，右置模式下由样式表藏起来，按钮只写 label。 */
type AltModeSpec = { mode: AltMode; label: string; tail?: string; field?: FieldSpec };

function altModeSpecs(): readonly AltModeSpec[] {
  const m = t();
  return [
    { mode: "deferred", label: m.answer.deferred },
    {
      mode: "custom",
      label: m.answer.customHead,
      tail: m.answer.customTail,
      field: { title: m.card.customTitle, placeholder: m.card.customPlaceholder },
    },
  ];
}

export function cardMode(card: HTMLElement): AnswerMode {
  const mode = card.dataset.mode;
  return isAnswerMode(mode) ? mode : "options";
}

function pressedIds(card: HTMLElement): string[] {
  return [...card.querySelectorAll<HTMLButtonElement>("[data-option-id]")].flatMap((option) =>
    option.getAttribute("aria-pressed") === "true" && option.dataset.optionId ? [option.dataset.optionId] : [],
  );
}

function pressOptions(card: HTMLElement, ids: readonly string[]): void {
  card.querySelectorAll<HTMLButtonElement>("[data-option-id]").forEach((option) => {
    option.setAttribute("aria-pressed", ids.includes(option.dataset.optionId ?? "") ? "true" : "false");
  });
}

/** 换答法。换到选方案以外的答法时清掉已点的方案，免得看起来两种都算。 */
function setCardMode(card: HTMLElement, mode: AnswerMode): void {
  card.dataset.mode = mode;
  card.classList.toggle("is-alt", mode !== "options");
  card.querySelectorAll<HTMLButtonElement>("[data-role='mode']").forEach((toggle) => {
    toggle.setAttribute("aria-pressed", toggle.dataset.mode === mode ? "true" : "false");
  });
  card.querySelectorAll<HTMLElement>("[data-mode-field]").forEach((field) => {
    field.hidden = field.dataset.modeField !== mode;
  });
  if (mode !== "options") pressOptions(card, []);
}

/** 点答法按钮：再点一次已选中的答法，回到选方案。返回点完后的答法。 */
export function chooseMode(card: HTMLElement, mode: AnswerMode): AnswerMode {
  const next = cardMode(card) === mode ? "options" : mode;
  setCardMode(card, next);
  return next;
}

/** 点方案。原先在别的答法上时，先回到选方案。 */
export function toggleOption(card: HTMLElement, optionId: string): void {
  const current = cardMode(card) === "options" ? pressedIds(card) : [];
  setCardMode(card, "options");
  if (card.dataset.selection !== "multiple") {
    pressOptions(card, current.length === 1 && current[0] === optionId ? [] : [optionId]);
    return;
  }
  pressOptions(card, current.includes(optionId) ? current.filter((id) => id !== optionId) : [...current, optionId]);
}

function flagToggle(card: HTMLElement, flag: AnswerFlag): HTMLButtonElement | null {
  return card.querySelector<HTMLButtonElement>(`[data-role='flag'][data-flag='${flag}']`);
}

function isFlagOn(card: HTMLElement, flag: AnswerFlag): boolean {
  return flagToggle(card, flag)?.getAttribute("aria-pressed") === "true";
}

/** 这题点着的标记，按按钮的先后。 */
export function cardFlags(card: HTMLElement): AnswerFlag[] {
  return ANSWER_FLAGS.filter((flag) => isFlagOn(card, flag));
}

/** 点上或收起一个标记，连带它的文本框。不动已点的方案和答法。 */
function setFlag(card: HTMLElement, flag: AnswerFlag, on: boolean): void {
  flagToggle(card, flag)?.setAttribute("aria-pressed", on ? "true" : "false");
  const field = card.querySelector<HTMLElement>(`[data-flag-field='${flag}']`);
  if (field) field.hidden = !on;
}

/** 点标记按钮：没点着就点上，点着就收起。返回点完后是否点着。 */
export function toggleFlag(card: HTMLElement, flag: AnswerFlag): boolean {
  const next = !isFlagOn(card, flag);
  setFlag(card, flag, next);
  return next;
}

/** 回到选方案并点上这些方案。单选题只留第一个。 */
function selectOptions(card: HTMLElement, ids: readonly string[]): void {
  setCardMode(card, "options");
  pressOptions(card, card.dataset.selection === "multiple" ? ids : ids.slice(0, 1));
}

/** 采用这题的建议。没有建议时什么都不做，返回 false。 */
export function adoptCard(card: HTMLElement): boolean {
  const ids = (card.dataset.recommendIds ?? "").split(",").filter(Boolean);
  if (ids.length === 0) return false;
  selectOptions(card, ids);
  return true;
}

/** 用户还没动过答法、没点方案、也没点标记的题。「剩余全部采纳」只填这些；只点了标签的也算。 */
export function isBlank(card: HTMLElement): boolean {
  return cardMode(card) === "options" && pressedIds(card).length === 0 && cardFlags(card).length === 0;
}

/** 单选题已点中一个方案。多选题可能还要接着点，不算。 */
export function isSinglePicked(card: HTMLElement): boolean {
  return card.dataset.selection !== "multiple" && cardMode(card) === "options" && pressedIds(card).length === 1;
}

export function modeField(card: HTMLElement, mode: AnswerMode): HTMLTextAreaElement | null {
  return card.querySelector<HTMLTextAreaElement>(`[data-role='mode-text'][data-mode='${mode}']`);
}

export function flagField(card: HTMLElement, flag: AnswerFlag): HTMLTextAreaElement | null {
  return card.querySelector<HTMLTextAreaElement>(`[data-role='flag-text'][data-flag='${flag}']`);
}

/** 缺项时该聚焦的文本框：没写决定聚焦决定框，没写疑问聚焦疑问框；整题没答时没有对应的框。 */
export function gapField(card: HTMLElement, missing: QuestionGap): HTMLTextAreaElement | null {
  switch (missing) {
    case "custom":
      return modeField(card, "custom");
    case "ask":
      return flagField(card, "ask");
    case "answer":
      return null;
  }
}

function noteField(card: HTMLElement): HTMLTextAreaElement | null {
  return card.querySelector<HTMLTextAreaElement>("[data-role='note']");
}

function tagToggles(card: HTMLElement): HTMLButtonElement[] {
  return [...card.querySelectorAll<HTMLButtonElement>("[data-role='tag']")];
}

/** 这题点着的标签，按标签行的先后。 */
function pressedTags(card: HTMLElement): string[] {
  return tagToggles(card).flatMap((toggle) =>
    toggle.getAttribute("aria-pressed") === "true" && toggle.dataset.tag ? [toggle.dataset.tag] : [],
  );
}

function pressTags(card: HTMLElement, tags: readonly string[]): void {
  tagToggles(card).forEach((toggle) => {
    toggle.setAttribute("aria-pressed", tags.includes(toggle.dataset.tag ?? "") ? "true" : "false");
  });
}

/** 点标签：点上或取消。标签不算答法，不动这题别的作答。 */
export function toggleTag(toggle: HTMLElement): void {
  toggle.setAttribute("aria-pressed", toggle.getAttribute("aria-pressed") === "true" ? "false" : "true");
}

function renderTag(tag: string, pressed: boolean): HTMLButtonElement {
  const toggle = button("tag-toggle", `#${tag}`, "tag");
  toggle.dataset.tag = tag;
  toggle.setAttribute("aria-pressed", pressed ? "true" : "false");
  return toggle;
}

/** 按设置里的标签重画这题的标签行。还在的标签保留点选，删掉的连同点选一起去掉；一个标签都没有时整行藏起来。 */
export function syncTags(card: HTMLElement, tags: readonly string[]): void {
  const row = card.querySelector<HTMLElement>(".tag-row");
  if (!row) return;
  const pressed = new Set(pressedTags(card));
  tagToggles(card).forEach((toggle) => toggle.remove());
  row.append(...tags.map((tag) => renderTag(tag, pressed.has(tag))));
  row.hidden = tags.length === 0;
}

/** 点着的标记交出文本框里的字，没点的是 null。 */
function flagText(card: HTMLElement, flag: AnswerFlag): string | null {
  return isFlagOn(card, flag) ? (flagField(card, flag)?.value ?? "") : null;
}

export function readAnswer(card: HTMLElement): AnswerDraft {
  const mode = cardMode(card);
  return {
    questionId: card.dataset.questionId ?? "",
    mode,
    optionIds: mode === "options" ? pressedIds(card) : [],
    text: modeField(card, mode)?.value ?? "",
    ask: flagText(card, "ask"),
    verify: flagText(card, "verify"),
    tags: pressedTags(card),
    note: noteField(card)?.value ?? "",
  };
}

/** 把一题的作答填回卡片，和 readAnswer 相反。设置里已经没有的标签没有按钮，填不回去。 */
export function fillCard(card: HTMLElement, answer: AnswerDraft): void {
  if (answer.mode === "options") selectOptions(card, answer.optionIds);
  else setCardMode(card, answer.mode);
  const field = modeField(card, answer.mode);
  if (field) field.value = answer.text;
  for (const flag of ANSWER_FLAGS) {
    const text = answer[flag];
    setFlag(card, flag, text !== null);
    const input = flagField(card, flag);
    if (input) input.value = text ?? "";
  }
  pressTags(card, answer.tags);
  const note = noteField(card);
  if (note) note.value = answer.note;
}

/** 把一题清回刚画出来的样子：回到选方案，方案、标记、标签都不点，连收起来的文本框也清空。 */
export function clearCard(card: HTMLElement): void {
  setCardMode(card, "options");
  pressOptions(card, []);
  ANSWER_FLAGS.forEach((flag) => setFlag(card, flag, false));
  pressTags(card, []);
  card.querySelectorAll<HTMLTextAreaElement>("textarea").forEach((input) => {
    input.value = "";
  });
}

/** 把一题改成只点着「这题先不定」。清的范围必须和「重新回答」清一题相同。 */
export function deferCard(card: HTMLElement): void {
  clearCard(card);
  setCardMode(card, "deferred");
}

/** 「!」平时只写一个感叹号；读屏念的和鼠标停上去显示的说明另写，按当前语言生成。 */
const DEFER_REST_MARK = "!";
function deferRestLabel(): string {
  return t().deferRest.label(t().answer.deferred);
}
function deferRestHint(): string {
  return `${deferRestLabel()}\n${t().deferRest.hint}`;
}

/** 题目右上角的「!」。点了做什么由整块选择板决定，这里只画按钮。 */
function renderDeferRestButton(): HTMLButtonElement {
  const control = button("defer-rest", DEFER_REST_MARK, "defer-rest");
  control.title = deferRestHint();
  control.setAttribute("aria-label", deferRestLabel());
  return control;
}

/** 「!」换成等确认的样子（红框的「确认清空」），或者换回感叹号。这题没有「!」时什么都不做。 */
export function setDeferRestArmed(card: HTMLElement, armed: boolean): void {
  const control = card.querySelector<HTMLButtonElement>("[data-role='defer-rest']");
  if (!control) return;
  const confirmClear = t().answer.confirmClear;
  control.textContent = armed ? confirmClear : DEFER_REST_MARK;
  control.classList.toggle("is-confirming", armed);
  control.setAttribute("aria-label", armed ? confirmClear : deferRestLabel());
}

/** 卡片头：左边是题号和标题；右上角是「单选」或「多选」，withDeferRest 时后面再跟一个「!」。 */
function renderHead(question: ChoiceQuestion, withDeferRest: boolean): HTMLElement {
  const head = el("div", "card-head");
  const title = el("h2", "card-title");
  title.append(el("span", "qid", question.id), document.createTextNode(question.title));
  const corner = el("div", "card-corner");
  corner.append(el("span", "pick-hint", question.selection === "multiple" ? t().card.pickMultiple : t().card.pickSingle));
  if (withDeferRest) corner.append(renderDeferRestButton());
  head.append(title, corner);
  return head;
}

/** 建议方案在页面上的序号，和方案左边圆圈里的数字一致，按页面顺序排。 */
function recommendedNumbers(question: ChoiceQuestion): number[] {
  const ids = question.recommendation?.optionIds ?? [];
  return question.options.flatMap((option, index) => (ids.includes(option.id) ? [index + 1] : []));
}

/** 采用建议的按钮：不写字，只放建议方案的序号圆圈，点一下就选上这些方案。 */
function renderAdoptButton(numbers: readonly number[]): HTMLButtonElement {
  const adopt = button("adopt", "", "adopt");
  const m = t();
  const names = m.card.adoptNames(numbers);
  adopt.title = m.card.adoptTitle(names);
  adopt.setAttribute("aria-label", m.card.adoptAria(names));
  adopt.append(...numbers.map((number) => el("span", "index", String(number))));
  return adopt;
}

function renderSuggestion(note: string, numbers: readonly number[]): HTMLElement {
  const suggestion = el("div", "suggestion");
  const copy = el("p");
  copy.append(el("span", "suggest-label", t().card.suggestLabel), document.createTextNode(note));
  suggestion.append(copy, renderAdoptButton(numbers));
  return suggestion;
}

function renderOption(option: ChoiceOption, index: number): HTMLButtonElement {
  const node = el("button", "option");
  node.type = "button";
  node.dataset.optionId = option.id;
  node.setAttribute("aria-pressed", "false");
  const body = el("span", "option-body");
  if (option.label) body.append(el("span", "option-label", option.label));
  body.append(el("span", "option-text", option.text));
  node.append(el("span", "index", String(index + 1)), body);
  return node;
}

function renderToggle(label: string, role: "flag" | "mode"): HTMLButtonElement {
  const toggle = button("ghost mode-toggle", label, role);
  toggle.setAttribute("aria-pressed", "false");
  return toggle;
}

/** 方案下面那排按钮：先是可以叠加的有疑问、需要实测，再是互斥的先不定、自己写。 */
function renderModeRow(): HTMLElement {
  const row = el("div", "mode-row");
  for (const spec of flagSpecs()) {
    const toggle = renderToggle(spec.label, "flag");
    toggle.dataset.flag = spec.flag;
    row.append(toggle);
  }
  for (const spec of altModeSpecs()) {
    const toggle = renderToggle(spec.label, "mode");
    toggle.dataset.mode = spec.mode;
    if (spec.tail) toggle.append(el("span", "mode-tail", spec.tail));
    row.append(toggle);
  }
  return row;
}

function renderHiddenField(spec: FieldSpec, role: string): { field: HTMLLabelElement; input: HTMLTextAreaElement } {
  const parts = textField(spec.title, role, { placeholder: spec.placeholder, rows: 3 });
  parts.field.hidden = true;
  return parts;
}

/** 按钮点开的文本框，和按钮同样的先后：想问的、要验证什么、你的决定。平时藏着。 */
function renderModeFields(): HTMLElement[] {
  const flagFields = flagSpecs().map((spec) => {
    const { field, input } = renderHiddenField(spec.field, "flag-text");
    field.dataset.flagField = spec.flag;
    input.dataset.flag = spec.flag;
    return field;
  });
  const modeFields = altModeSpecs().flatMap((spec) => {
    if (!spec.field) return [];
    const { field, input } = renderHiddenField(spec.field, "mode-text");
    field.dataset.modeField = spec.mode;
    input.dataset.mode = spec.mode;
    return [field];
  });
  return [...flagFields, ...modeFields];
}

/** 标签单独一排，行首写「标签」。按钮由 syncTags 按设置里的标签画上。 */
function renderTagRow(): HTMLElement {
  const row = el("div", "tag-row");
  row.append(el("span", "tag-row-label", t().answer.tags));
  return row;
}

/** 画卡片时的选项：tags 是设置里的标签；deferRest 为 true 时右上角放「!」，最后一题后面没有题，不放。 */
export type CardOptions = { tags?: readonly string[]; deferRest?: boolean };

/** 一题一张卡：方案、答法按钮、按钮点开的文本框、标签、补充原因，最后是没答完时的提示。 */
export function renderCard(question: ChoiceQuestion, { tags = [], deferRest = false }: CardOptions = {}): HTMLElement {
  const card = el("section", "card");
  card.tabIndex = 0;
  card.dataset.questionId = question.id;
  card.dataset.selection = question.selection;
  card.dataset.recommendIds = question.recommendation?.optionIds.join(",") ?? "";
  card.dataset.mode = "options";
  card.setAttribute("role", "group");
  card.setAttribute("aria-label", `${question.id} ${question.title}`);

  card.append(renderHead(question, deferRest));
  if (question.detail) card.append(el("p", "detail", question.detail));
  if (question.recommendation) {
    card.append(renderSuggestion(question.recommendation.note, recommendedNumbers(question)));
  }
  const options = el("div", "options");
  question.options.forEach((option, index) => options.append(renderOption(option, index)));
  card.append(options, renderModeRow(), ...renderModeFields(), renderTagRow());
  card.append(textField(t().card.noteTitle, "note", { placeholder: t().card.notePlaceholder }).field);
  card.append(el("p", "need", t().card.need));
  syncTags(card, tags);
  return card;
}
