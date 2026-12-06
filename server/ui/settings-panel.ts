import { LABELS } from "../src/labels.js";
import type { BoardSettings, SettingsPatch } from "../src/settings.js";
import { renderAdoptLimitField } from "./adopt-limit-field.js";
import { button, el } from "./dom.js";
import { renderTagEditor } from "./tag-editor.js";

/** 设置里用勾选框开关的项，也就是取值为真假的那些。 */
type ToggleKey = { [K in keyof BoardSettings]: BoardSettings[K] extends boolean ? K : never }[keyof BoardSettings];

/** 「设置」里的开关，每项一个勾选框。help 是勾选框文字下面的一行说明。 */
type ToggleSpec = {
  key: ToggleKey;
  role: string;
  label: string;
  help?: string;
  /** 危险的开关放在最后，和自动采纳的轮数上限一起框在淡红框里，提醒用户想清楚再开。 */
  danger?: boolean;
};

const TOGGLES: readonly ToggleSpec[] = [
  { key: "autoScroll", role: "auto-scroll", label: "单选题选好后自动滚到下一题" },
  {
    key: "enterAdvance",
    role: "enter-advance",
    label: "文本框里按 Enter 跳到下一个框",
    help: "最后一个框按 Enter 提交，Ctrl+Enter 换行。关掉后 Enter 照常换行。",
  },
  {
    key: "mirrorRight",
    role: "mirror-right",
    label: "右置模式",
    help: "答法那排按钮、标签行和底部按钮都靠右排。",
  },
  {
    key: "markLastTouch",
    role: "mark-last-touch",
    label: "标出最后一次选择或编辑的地方",
    help: "最后点过的按钮、方案，或最后写过字的文本框，带一圈淡蓝色外框。",
  },
  {
    key: "writeRecords",
    role: "write-records",
    label: "提交后把作答写进决策记录",
    help: "把这一轮的题目、你的作答和原因追加到当前工作区的 docs/decisions，有「需要实测」的题另写一份待验证清单。关掉后都不写，模型也不会补写。",
  },
  {
    key: "autoAdopt",
    role: "auto-adopt",
    label: LABELS.autoAdopt,
    help: "危险选项：打开选择板时直接选上全部建议并交给模型，不经你过目。只在任务很简单、或不想再答题时打开。勾选后从下一块选择板开始生效，之后的对话里也一样，直到连续自动交满下面的轮数时自动关掉；有题没给建议时，只替你选上有建议的题，其余等你来答。",
    danger: true,
  },
];

/** 不能开关的键盘用法，放在开关下面。 */
const KEY_NOTE = "点到某题后按数字键 1 到 6 选方案。";

const PANEL_LABEL = "设置";

const PANEL_ID = "board-settings";

export type SettingsPanel = {
  /** 打开、收起设置的小齿轮，由页面摆进进度那一行。 */
  readonly toggle: HTMLButtonElement;
  /** 点开齿轮后露出来的设置，平时藏着。 */
  readonly element: HTMLElement;
  /** 把外面读到的设置填进面板，不触发 onChange。 */
  apply(settings: BoardSettings): void;
};

const SVG_NS = "http://www.w3.org/2000/svg";

/** 齿轮外形，画在 24×24 的格子里：8 个梯形齿，齿尖半径 10.5、齿根半径 8，中间挖掉半径 3.2 的圆孔。 */
function gearPath(): string {
  const teeth = 8;
  const [outer, root, hole] = [10.5, 8, 3.2];
  const step = (Math.PI * 2) / teeth;
  const at = (radius: number, angle: number): string =>
    `${(12 + radius * Math.cos(angle)).toFixed(2)} ${(12 + radius * Math.sin(angle)).toFixed(2)}`;
  const segments = Array.from({ length: teeth }, (_, index) => {
    const center = index * step;
    return (
      `L ${at(outer, center - step * 0.18)} L ${at(outer, center + step * 0.18)} ` +
      `L ${at(root, center + step * 0.3)} A ${root} ${root} 0 0 1 ${at(root, center + step * 0.7)}`
    );
  });
  const ring = `M ${12 + hole} 12 A ${hole} ${hole} 0 1 0 ${12 - hole} 12 A ${hole} ${hole} 0 1 0 ${12 + hole} 12 Z`;
  return `M ${at(root, -step * 0.3)} ${segments.join(" ")} Z ${ring}`;
}

const GEAR_PATH = gearPath();

/** 齿轮图标，颜色由样式表跟着按钮文字色走。 */
function gearIcon(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", GEAR_PATH);
  path.setAttribute("fill-rule", "evenodd");
  svg.append(path);
  return svg;
}

/** 小齿轮：点一下展开设置，再点收起。展开时 aria-expanded 为 true，样式表据此给齿轮加淡绿光。 */
function renderGearToggle(panel: HTMLElement): HTMLButtonElement {
  const toggle = button("settings-toggle", "", "settings-toggle");
  toggle.title = PANEL_LABEL;
  toggle.setAttribute("aria-label", PANEL_LABEL);
  toggle.setAttribute("aria-controls", panel.id);
  toggle.setAttribute("aria-expanded", "false");
  toggle.append(gearIcon());
  toggle.addEventListener("click", () => {
    const open = panel.hidden;
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
  });
  return toggle;
}

function renderToggle(spec: ToggleSpec): { label: HTMLLabelElement; input: HTMLInputElement } {
  const input = el("input");
  input.type = "checkbox";
  input.dataset.role = spec.role;
  const label = el("label", "setting");
  label.append(input, el("span", undefined, spec.label));
  if (spec.help) label.append(el("span", "setting-help", spec.help));
  return { label, input };
}

/** 选择板的「设置」，平时收起，只露出小齿轮。用户改了哪一项，就只交出那一项。 */
export function renderSettingsPanel(
  settings: BoardSettings,
  onChange: (patch: SettingsPatch) => void,
): SettingsPanel {
  const element = el("div", "settings");
  element.id = PANEL_ID;
  element.hidden = true;
  const toggles = TOGGLES.map((spec) => {
    const { label, input } = renderToggle(spec);
    input.addEventListener("change", () => {
      const patch: SettingsPatch = {};
      patch[spec.key] = input.checked;
      onChange(patch);
    });
    return { spec, label, input };
  });
  const tagEditor = renderTagEditor(settings.tags, (tags) => onChange({ tags }));
  const limitField = renderAdoptLimitField(settings.autoAdoptLimit, (autoAdoptLimit) => onChange({ autoAdoptLimit }));
  const labels = (danger: boolean) =>
    toggles.filter(({ spec }) => Boolean(spec.danger) === danger).map(({ label }) => label);
  const dangerZone = el("div", "setting-group is-danger");
  dangerZone.append(...labels(true), limitField.element);
  element.append(...labels(false), el("p", "settings-note", KEY_NOTE), tagEditor.element, dangerZone);

  const apply = (next: BoardSettings): void => {
    toggles.forEach(({ spec, input }) => {
      input.checked = next[spec.key];
    });
    tagEditor.apply(next.tags);
    limitField.apply(next.autoAdoptLimit);
  };
  apply(settings);
  return { toggle: renderGearToggle(element), element, apply };
}
