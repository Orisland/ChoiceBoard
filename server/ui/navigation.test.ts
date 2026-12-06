import assert from "node:assert/strict";
import { after, before, describe, it, type TestContext } from "node:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { SETTLE_WAIT_MS, following, revealCard, scrollDelta } from "./navigation.js";

before(() => {
  GlobalRegistrator.register();
});

after(async () => {
  await GlobalRegistrator.unregister();
});

const noMargin = { top: 0, bottom: 0 };

describe("following", () => {
  it("返回下一项；最后一项和不在列表里的都是 null", () => {
    assert.equal(following(["a", "b", "c"], "a"), "b");
    assert.equal(following(["a", "b", "c"], "c"), null);
    assert.equal(following(["a", "b", "c"], "x"), null);
  });
});

describe("scrollDelta", () => {
  it("start 把目标顶边对齐到可视区顶部，并留出上边距", () => {
    assert.equal(scrollDelta({ top: 480, bottom: 760 }, { top: 12, bottom: 0 }, 600, "start"), 468);
    assert.equal(scrollDelta({ top: -200, bottom: 80 }, { top: 12, bottom: 0 }, 600, "start"), -212);
  });

  it("nearest 在目标已完整露出时不滚", () => {
    assert.equal(scrollDelta({ top: 100, bottom: 300 }, noMargin, 600, "nearest"), 0);
  });

  it("nearest 在目标露出一部分时只滚到刚好露全，边距也算进去", () => {
    assert.equal(scrollDelta({ top: 500, bottom: 650 }, noMargin, 600, "nearest"), 50);
    assert.equal(scrollDelta({ top: 400, bottom: 550 }, { top: 40, bottom: 100 }, 600, "nearest"), 50);
    assert.equal(scrollDelta({ top: -30, bottom: 100 }, noMargin, 600, "nearest"), -30);
  });

  it("nearest 在目标比可视区还高时对齐顶部", () => {
    assert.equal(scrollDelta({ top: 300, bottom: 1200 }, noMargin, 600, "nearest"), 300);
  });
});

/** happy-dom 不排版：卡片顶边离可视区顶部 top，页面已滚到 scrollTop，可视区高 600，页面总高 scrollHeight。 */
function stubScroll(t: TestContext, layout: { top: number; scrollTop: number; scrollHeight: number }) {
  t.mock.method(HTMLElement.prototype, "getBoundingClientRect", () => new DOMRect(0, layout.top, 600, 280));
  const page = document.documentElement;
  t.mock.getter(page, "scrollTop", () => layout.scrollTop);
  t.mock.getter(page, "clientHeight", () => 600);
  t.mock.getter(page, "scrollHeight", () => layout.scrollHeight);
  return t.mock.method(window, "scrollBy", () => {});
}

function focusableCard(): HTMLElement {
  const card = document.createElement("div");
  card.tabIndex = -1;
  document.body.append(card);
  return card;
}

/** promise 此刻落定了没有。 */
async function isSettled(promise: Promise<void>): Promise<boolean> {
  let settled = false;
  void promise.then(() => {
    settled = true;
  });
  await Promise.resolve();
  await Promise.resolve();
  return settled;
}

describe("revealCard", () => {
  it("页面要动时，等滚动停下才落定", async (t) => {
    const scrollBy = stubScroll(t, { top: 700, scrollTop: 0, scrollHeight: 2_400 });
    const card = focusableCard();
    const arrived = revealCard(card);
    assert.deepEqual(scrollBy.mock.calls[0]?.arguments, [{ top: 700, behavior: "smooth" }]);
    assert.equal(document.activeElement, card);
    assert.equal(await isSettled(arrived), false);

    window.dispatchEvent(new Event("scrollend"));
    assert.equal(await isSettled(arrived), true);
    card.remove();
  });

  it("页面已经滚到底、再滚也不会动时，马上落定", async (t) => {
    stubScroll(t, { top: 300, scrollTop: 1_800, scrollHeight: 2_400 });
    const card = focusableCard();
    assert.equal(await isSettled(revealCard(card)), true);
    card.remove();
  });

  it("一直等不到 scrollend 时，等够一会儿也算停下", async (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    stubScroll(t, { top: 700, scrollTop: 0, scrollHeight: 2_400 });
    const card = focusableCard();
    const arrived = revealCard(card);
    t.mock.timers.tick(SETTLE_WAIT_MS - 1);
    assert.equal(await isSettled(arrived), false);
    t.mock.timers.tick(1);
    assert.equal(await isSettled(arrived), true);
    card.remove();
  });
});
