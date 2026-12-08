import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { recommendedDraft } from "../src/adoption.js";
import { parseBoard, type Board } from "../src/board.js";
import { weightRound, weightRoundInput } from "../src/example-board.js";
import { showAdoption } from "./adoption.js";
import { setLanguage } from "./i18n/index.js";
import { mountBoard, type BoardActions, type BoardView } from "./view.js";

const noop = (): void => {};
const actions: BoardActions = {
  onSubmit: noop,
  onSkip: noop,
  onCopy: noop,
  onRevise: noop,
  onSettingsChange: noop,
};

function mount(board: Board = weightRound): { view: BoardView; root: HTMLElement } {
  const root = document.createElement("div");
  document.body.replaceChildren(root);
  return { view: mountBoard(root, board, actions), root };
}

function find<T extends Element = HTMLElement>(root: ParentNode, selector: string): T {
  const node = root.querySelector<T>(selector);
  assert.ok(node, `找不到 ${selector}`);
  return node;
}

function picked(view: BoardView, questionId: string): string[] | undefined {
  return view.collect(false).answers.find((answer) => answer.questionId === questionId)?.optionIds;
}

function status(root: HTMLElement): string {
  return find(root, "[data-role='status']").textContent ?? "";
}

before(() => {
  GlobalRegistrator.register();
});

beforeEach(() => {
  setLanguage("zh-CN");
});

after(async () => {
  await GlobalRegistrator.unregister();
});

describe("showAdoption", () => {
  it("none 时什么都不动", () => {
    const { view, root } = mount();
    showAdoption(view, "none");
    assert.deepEqual(picked(view, "Q2"), []);
    assert.equal(status(root), "");
  });

  it("prefilled 只替用户选上有建议的题，不锁定", () => {
    const partial = parseBoard({
      ...weightRoundInput,
      questions: weightRoundInput.questions.map((question) =>
        question.id === "Q3" ? { ...question, recommendation: undefined } : question,
      ),
    });
    const { view, root } = mount(partial);
    showAdoption(view, "prefilled");
    assert.deepEqual(picked(view, "Q2"), ["1"]);
    assert.deepEqual(picked(view, "Q3"), []);
    assert.deepEqual(picked(view, "Q4"), ["1", "2"]);
    assert.equal(find<HTMLButtonElement>(root, "[data-role='submit']").disabled, false);
    assert.match(status(root), /先选上有建议的题/);
  });

  it("paused 替用户选上全部建议、不锁定，并说明到了连续自动交的上限、开关已关掉", () => {
    const { view, root } = mount();
    showAdoption(view, "paused");
    assert.deepEqual(view.collect(false), recommendedDraft(weightRound));
    assert.equal(find<HTMLButtonElement>(root, "[data-role='submit']").disabled, false);
    assert.match(status(root), /连续自动交满了设置里的轮数，「自动采纳建议并提交」已替你关掉/);
    assert.match(status(root), /要再用，在设置里重新勾上/);
  });

  it("submitted 显示交出去的作答并锁定，盖掉结果到达前点过的方案，留着「再改一次」", () => {
    const { view, root } = mount();
    find(root, ".card[data-question-id='Q2'] [data-option-id='2']").click();
    showAdoption(view, "submitted");
    assert.deepEqual(view.collect(false), recommendedDraft(weightRound));
    assert.equal(find<HTMLButtonElement>(root, "[data-role='submit']").disabled, true);
    assert.equal(find<HTMLButtonElement>(root, "[data-role='revise']").hidden, false);
    assert.match(status(root), /采纳全部建议并交给模型/);
  });
});
