import { checkNewTag, MAX_TAG_LENGTH, MAX_TAGS, type TagRejection } from "../src/tags.js";
import { button, el } from "./dom.js";
import { t } from "./i18n/index.js";

export type TagEditor = {
  readonly element: HTMLElement;
  /** 换上外面读到的标签，不触发 onChange。 */
  apply(tags: readonly string[]): void;
};

/** 新标签被挡下的原因，按当前语言写成提示。 */
function tagNoticeText(reason: TagRejection): string {
  const notices = t().tagEditor.notices;
  switch (reason.code) {
    case "empty":
      return notices.empty;
    case "tooMany":
      return notices.tooMany(MAX_TAGS);
    case "tooLong":
      return notices.tooLong(MAX_TAG_LENGTH);
    case "badChars":
      return notices.badChars;
    case "duplicate":
      return notices.duplicate(reason.tag);
  }
}

function renderChip(tag: string): HTMLElement {
  const chip = el("span", "tag-chip");
  const remove = button("tag-remove", "×", "tag-remove");
  remove.dataset.tag = tag;
  const label = t().tagEditor.removeTag(tag);
  remove.title = label;
  remove.setAttribute("aria-label", label);
  chip.append(el("span", undefined, `#${tag}`), remove);
  return chip;
}

function renderNameInput(): HTMLInputElement {
  const input = el("input");
  input.type = "text";
  input.maxLength = MAX_TAG_LENGTH;
  input.placeholder = t().tagEditor.namePlaceholder;
  input.dataset.role = "tag-name";
  input.setAttribute("aria-label", t().tagEditor.nameAria);
  return input;
}

/** 「设置」里的自定义标签：列出已有的标签，可以删，也可以新加。每次改动都把整份标签交出去保存。 */
export function renderTagEditor(initial: readonly string[], onChange: (tags: string[]) => void): TagEditor {
  let tags = [...initial];
  const list = el("div", "tag-list");
  const input = renderNameInput();
  const add = button("ghost tag-add-button", t().tagEditor.addButton, "tag-add");
  const form = el("div", "tag-add");
  form.append(input, add);
  const notice = el("p", "tag-notice");
  notice.setAttribute("aria-live", "polite");
  notice.hidden = true;
  const element = el("div", "tag-editor");
  element.append(
    el("p", "tag-editor-title", t().answer.customTags),
    el("p", "tag-editor-help", t().tagEditor.help(t().answer.tags, MAX_TAGS, MAX_TAG_LENGTH)),
    list,
    form,
    notice,
  );

  function showNotice(message: string | null): void {
    notice.textContent = message ?? "";
    notice.hidden = message === null;
  }

  function render(): void {
    list.replaceChildren(...tags.map(renderChip));
    list.hidden = tags.length === 0;
  }

  function commit(next: string[]): void {
    tags = next;
    render();
    onChange([...next]);
  }

  function addFromInput(): void {
    const checked = checkNewTag(input.value, tags);
    if (!checked.ok) {
      showNotice(tagNoticeText(checked.reason));
      return;
    }
    input.value = "";
    showNotice(null);
    commit([...tags, checked.tag]);
  }

  add.addEventListener("click", addFromInput);
  input.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    addFromInput();
  });
  list.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const tag = target?.closest<HTMLElement>("[data-role='tag-remove']")?.dataset.tag;
    if (!tag) return;
    showNotice(null);
    commit(tags.filter((item) => item !== tag));
  });

  render();
  return {
    element,
    apply(next) {
      tags = [...next];
      render();
    },
  };
}
