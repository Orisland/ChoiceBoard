import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { currentIndex, jumpState, READING_LINE, type PageMetrics } from "./jump-nav.js";

/** 可视区 600 高、整页 3000 高，滚过了 scrollTop。 */
function page(scrollTop: number): PageMetrics {
  return { scrollTop, viewportHeight: 600, scrollHeight: 3000 };
}

describe("currentIndex", () => {
  it("一张卡片都没过阅读线时算第一题", () => {
    assert.equal(currentIndex([250, 800, 1300]), 0);
  });

  it("过了阅读线的最后一张是当前这题", () => {
    assert.equal(currentIndex([-500, 40, 600]), 1);
    assert.equal(currentIndex([-900, -300, 50]), 2);
  });

  it("跳过去的卡片顶边停在 12px 处，算读到了这题；刚好压线也算", () => {
    assert.equal(currentIndex([-400, 12, 700]), 1);
    assert.equal(currentIndex([-400, READING_LINE, 700]), 1);
    assert.equal(currentIndex([-400, READING_LINE + 1, 700]), 0);
  });
});

describe("jumpState", () => {
  it("页面顶部：第一题算当前这题，后面还有两题，不显示 top 箭头", () => {
    assert.deepEqual(jumpState([250, 800, 1300], page(0)), { after: 2, awayFromTop: false });
  });

  it("往下滚过一题少一个，离开顶部后显示 top 箭头", () => {
    assert.deepEqual(jumpState([-500, 12, 600], page(700)), { after: 1, awayFromTop: true });
  });

  it("最后一题到了顶部时后面是 0 题", () => {
    assert.deepEqual(jumpState([-900, -300, 12], page(1300)), { after: 0, awayFromTop: true });
  });

  it("页面滚到底时后面算 0 题，哪怕最后一题还没到顶部；差一两像素也算到底", () => {
    assert.deepEqual(jumpState([-300, 200, 400], page(2400)), { after: 0, awayFromTop: true });
    assert.equal(jumpState([-300, 200, 400], page(2399)).after, 0);
    assert.equal(jumpState([-300, 200, 400], page(2390)).after, 2);
  });

  it("页面不用滚时两个箭头都不显示；没有题时也是 0 题", () => {
    assert.deepEqual(jumpState([100, 300], { scrollTop: 0, viewportHeight: 600, scrollHeight: 500 }), {
      after: 0,
      awayFromTop: false,
    });
    assert.deepEqual(jumpState([], page(0)), { after: 0, awayFromTop: false });
  });

  it("滚动位置带小数时，离顶部只差一点也算还在顶部", () => {
    assert.equal(jumpState([250, 800], page(1.5)).awayFromTop, false);
    assert.equal(jumpState([250, 800], page(3)).awayFromTop, true);
  });
});
