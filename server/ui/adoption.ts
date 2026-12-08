import { recommendedDraft, type Adoption } from "../src/adoption.js";
import { t } from "./i18n/index.js";
import type { BoardView } from "./view.js";

/** 按工具服务打开时定下的采纳方式更新选择板。只在刚打开时调用一次。 */
export function showAdoption(view: BoardView, adoption: Adoption): void {
  const m = t();
  switch (adoption) {
    case "none":
      return;
    case "prefilled":
      view.adoptRest();
      view.setStatus(m.adoption.prefilled(m.answer.autoAdopt), "idle");
      return;
    case "paused":
      view.adoptRest();
      view.setStatus(m.adoption.paused(m.answer.autoAdopt), "idle");
      return;
    case "submitted":
      view.fill(recommendedDraft(view.board));
      view.setLocked(true);
      view.setStatus(m.adoption.submitted(m.answer.autoAdopt), "ok");
      return;
  }
}
