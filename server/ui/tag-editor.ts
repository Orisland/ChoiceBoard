import { LABELS } from "../src/labels.js";
import { checkNewTag, MAX_TAG_LENGTH, MAX_TAGS } from "../src/tags.js";
import { button, el } from "./dom.js";

export type TagEditor = {
  readonly element: HTMLElement;
  /** 换上外面读到的标签，不触发 onChange。 */
  apply(tags: readonly string[]): void;
};

const HELP =
  `每题的答法按钮下面会多一排「${LABELS.tags}」。点上的标签写进作答和决策记录，例如 #重要；` +
  `模型会当作你对这题的态度参考，但不改变选择。最多 ${MAX_TAGS} 个，每个最多 ${MAX_TAG_LENGTH} 个字，不能有空格或 #。`;

function renderChip(tag: string): HTMLElement {
  const chip = el("span", "tag-chip");
  const remove = button("tag-remove", "×", "tag-remove");
  remove.dataset.tag = tag;
  remove.title = `删掉标签「${tag}」`;
  remove.setAttribute("aria-label", `删掉标签「${tag}」`);
  chip.append(el("span", undefined, `#${tag}`), remove);
  return chip;
}

function renderNameInput(): HTMLInputElement {
  const input = el("input");
  input.type = "text";
  input.maxLength = MAX_TAG_LENGTH;
  input.placeholder = "新标签，例如 重要";
  input.dataset.role = "tag-name";
  input.setAttribute("aria-label", "新标签");
  return input;
}

/** 「设置」里的自定义标签：列出已有的标签，可以删，也可以新加。每次改动都把整份标签交出去保存。 */
export function renderTagEditor(initial: readonly string[], onChange: (tags: string[]) => void): TagEditor {
  let tags = [...initial];
  const list = el("div", "tag-list");
  const input = renderNameInput();
  const add = button("ghost tag-add-button", "添加", "tag-add");
  const form = el("div", "tag-add");
  form.append(input, add);
  const notice = el("p", "tag-notice");
  notice.setAttribute("aria-live", "polite");
  notice.hidden = true;
  const element = el("div", "tag-editor");
  element.append(el("p", "tag-editor-title", LABELS.customTags), el("p", "tag-editor-help", HELP), list, form, notice);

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
      showNotice(checked.reason);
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
