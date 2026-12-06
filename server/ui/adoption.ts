import { recommendedDraft, type Adoption } from "../src/adoption.js";
import { LABELS } from "../src/labels.js";
import type { BoardView } from "./view.js";

/** 按工具服务打开时定下的采纳方式更新选择板。只在刚打开时调用一次。 */
export function showAdoption(view: BoardView, adoption: Adoption): void {
  switch (adoption) {
    case "none":
      return;
    case "prefilled":
      view.adoptRest();
      view.setStatus(`已按「${LABELS.autoAdopt}」先选上有建议的题。没有建议的题答完后，点「提交并继续」。`, "idle");
      return;
    case "paused":
      view.adoptRest();
      view.setStatus(
        `连续自动交满了设置里的轮数，「${LABELS.autoAdopt}」已替你关掉。` +
          "这块的建议都已选上，过目后点「提交并继续」；要再用，在设置里重新勾上。",
        "idle",
      );
      return;
    case "submitted":
      view.fill(recommendedDraft(view.board));
      view.setLocked(true);
      view.setStatus(`已按「${LABELS.autoAdopt}」采纳全部建议并交给模型。想改就点「再改一次」，改完再提交。`, "ok");
      return;
  }
}
