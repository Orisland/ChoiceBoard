import {
  FALLBACK_LANGUAGE,
  isLanguageSetting,
  LANGUAGES,
  NATIVE_NAMES,
  type Language,
  type LanguageSetting,
} from "../src/languages.js";
import type { BoardSettings, SettingsPatch } from "../src/settings.js";
import { renderAdoptLimitField } from "./adopt-limit-field.js";
import { button, el } from "./dom.js";
import { t } from "./i18n/index.js";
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

/** 「设置」里的开关清单，文案按当前语言取。 */
function toggleSpecs(): readonly ToggleSpec[] {
  const s = t().settings;
  return [
    { key: "autoScroll", role: "auto-scroll", label: s.autoScroll },
    { key: "enterAdvance", role: "enter-advance", label: s.enterAdvance, help: s.enterAdvanceHelp },
    { key: "mirrorRight", role: "mirror-right", label: s.mirrorRight, help: s.mirrorRightHelp },
    { key: "markLastTouch", role: "mark-last-touch", label: s.markLastTouch, help: s.markLastTouchHelp },
    { key: "writeRecords", role: "write-records", label: s.writeRecords, help: s.writeRecordsHelp },
    { key: "autoAdopt", role: "auto-adopt", label: t().answer.autoAdopt, help: s.autoAdoptHelp, danger: true },
  ];
}

const PANEL_ID = "board-settings";

export type SettingsPanel = {
  /** 打开、收起设置的小齿轮，由页面摆进进度那一行。 */
  readonly toggle: HTMLButtonElement;
  /** 点开齿轮后露出来的设置，平时藏着。 */
  readonly element: HTMLElement;
  /** 把外面读到的设置填进面板，不触发 onChange。 */
  apply(settings: BoardSettings): void;
  /** 展开或收起设置。换语言整块重画后，用它恢复之前的展开状态。 */
  setOpen(open: boolean): void;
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
function renderGearToggle(panel: HTMLElement, onToggle: () => void): HTMLButtonElement {
  const toggle = button("settings-toggle", "", "settings-toggle");
  const panelLabel = t().settings.panelLabel;
  toggle.title = panelLabel;
  toggle.setAttribute("aria-label", panelLabel);
  toggle.setAttribute("aria-controls", panel.id);
  toggle.setAttribute("aria-expanded", "false");
  toggle.append(gearIcon());
  toggle.addEventListener("click", onToggle);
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

/** 语言下拉：第一项「跟随系统（当前系统语言）」，其余按各语言的本族写法列出。改了只交出 language 一项。 */
function renderLanguageField(
  current: LanguageSetting,
  systemLanguage: Language | null,
  onChange: (language: LanguageSetting) => void,
): { element: HTMLLabelElement; select: HTMLSelectElement } {
  const select = el("select");
  select.dataset.role = "language";
  const follow = el("option");
  follow.value = "system";
  follow.textContent = t().settings.followSystem(NATIVE_NAMES[systemLanguage ?? FALLBACK_LANGUAGE]);
  select.append(follow);
  for (const code of LANGUAGES) {
    const option = el("option");
    option.value = code;
    option.textContent = NATIVE_NAMES[code];
    select.append(option);
  }
  select.value = current;
  select.addEventListener("change", () => {
    if (isLanguageSetting(select.value)) onChange(select.value);
  });
  const field = el("label", "setting setting-language");
  field.append(el("span", undefined, t().settings.languageLabel), select);
  return { element: field, select };
}

/** 选择板的「设置」，平时收起，只露出小齿轮。用户改了哪一项，就只交出那一项。 */
export function renderSettingsPanel(
  settings: BoardSettings,
  systemLanguage: Language | null,
  onChange: (patch: SettingsPatch) => void,
): SettingsPanel {
  const element = el("div", "settings");
  element.id = PANEL_ID;
  element.hidden = true;
  const toggle = renderGearToggle(element, () => setOpen(Boolean(element.hidden)));
  function setOpen(open: boolean): void {
    element.hidden = !open;
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
  }
  const languageField = renderLanguageField(settings.language, systemLanguage, (language) => onChange({ language }));
  const toggles = toggleSpecs().map((spec) => {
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
  element.append(
    languageField.element,
    ...labels(false),
    el("p", "settings-note", t().settings.keyNote),
    tagEditor.element,
    dangerZone,
  );

  const apply = (next: BoardSettings): void => {
    languageField.select.value = next.language;
    toggles.forEach(({ spec, input }) => {
      input.checked = next[spec.key];
    });
    tagEditor.apply(next.tags);
    limitField.apply(next.autoAdoptLimit);
  };
  apply(settings);
  return { toggle, element, apply, setOpen };
}
