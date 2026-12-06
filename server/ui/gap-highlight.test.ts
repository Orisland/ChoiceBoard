import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { createGapHighlight } from "./gap-highlight.js";

before(() => {
  GlobalRegistrator.register();
});

after(async () => {
  await GlobalRegistrator.unregister();
});

function cardsOf(count: number): HTMLElement[] {
  return Array.from({ length: count }, () => document.createElement("div"));
}

/** 手动落定的 Promise，代替“滚动停下了”。 */
function arrival(): { promise: Promise<void>; arrive: () => void } {
  let arrive = (): void => {};
  const promise = new Promise<void>((resolve) => {
    arrive = resolve;
  });
  return { promise, arrive };
}

/** 等落定的 Promise 把回调都跑完。 */
async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

/** 卡片现在的样子：框着暗淡的红光记「框」，正在呼吸记「呼吸」，都没有记「无」。 */
function look(card: HTMLElement): string {
  const marks = [card.classList.contains("is-invalid") ? "框" : "", card.classList.contains("is-breathing") ? "呼吸" : ""];
  return marks.join("") || "无";
}

describe("没答完那题的红光", () => {
  it("先框上暗淡的红光，滚到位后才呼吸", async () => {
    const [first, second] = cardsOf(2);
    const highlight = createGapHighlight([first, second]);
    const scroll = arrival();
    highlight.show(second, scroll.promise);
    await settle();
    assert.deepEqual([look(first), look(second)], ["无", "框"]);

    scroll.arrive();
    await settle();
    assert.deepEqual([look(first), look(second)], ["无", "框呼吸"]);
  });

  it("不用滚时马上呼吸", async () => {
    const [first] = cardsOf(1);
    const highlight = createGapHighlight([first]);
    highlight.show(first);
    await settle();
    assert.equal(look(first), "框呼吸");
  });

  it("滚到位前又指出了另一题：早先那题不再框、也不呼吸，只有后来那题呼吸", async () => {
    const [first, second] = cardsOf(2);
    const highlight = createGapHighlight([first, second]);
    const toFirst = arrival();
    const toSecond = arrival();
    highlight.show(first, toFirst.promise);
    highlight.show(second, toSecond.promise);
    toFirst.arrive();
    await settle();
    assert.deepEqual([look(first), look(second)], ["无", "框"]);

    toSecond.arrive();
    await settle();
    assert.deepEqual([look(first), look(second)], ["无", "框呼吸"]);
  });

  it("清掉后谁都不框，还没开始的呼吸也作废", async () => {
    const [first] = cardsOf(1);
    const highlight = createGapHighlight([first]);
    const scroll = arrival();
    highlight.show(first, scroll.promise);
    highlight.show(null);
    scroll.arrive();
    await settle();
    assert.equal(look(first), "无");
  });

  it("同一题再指出一次：先收起呼吸、留着暗淡的红光，滚到位后重新呼吸", async () => {
    const [first] = cardsOf(1);
    const highlight = createGapHighlight([first]);
    highlight.show(first);
    await settle();
    assert.equal(look(first), "框呼吸");

    const again = arrival();
    highlight.show(first, again.promise);
    assert.equal(look(first), "框");
    again.arrive();
    await settle();
    assert.equal(look(first), "框呼吸");
  });
});
