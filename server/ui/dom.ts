export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** 页面上的按钮都靠 data-role 区分，事件统一在外层分派。 */
export function button(className: string, text: string, role: string): HTMLButtonElement {
  const node = el("button", className, text);
  node.type = "button";
  node.dataset.role = role;
  return node;
}

/** 带标题的文本框。help 是标题下的一行说明。 */
export function textField(
  title: string,
  role: string,
  options: { placeholder?: string; rows?: number; help?: string } = {},
): { field: HTMLLabelElement; input: HTMLTextAreaElement } {
  const field = el("label", "field");
  field.append(el("span", "field-title", title));
  if (options.help) field.append(el("span", "field-help", options.help));
  const input = el("textarea");
  input.dataset.role = role;
  input.rows = options.rows ?? 2;
  if (options.placeholder) input.placeholder = options.placeholder;
  field.append(input);
  return { field, input };
}
