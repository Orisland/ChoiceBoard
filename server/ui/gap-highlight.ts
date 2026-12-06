/**
 * 标出没答完的那题：卡片先框上暗淡的红光，滚到位后像呼吸灯一样亮暗几次，之后仍留着暗淡的红光。
 * 红光长什么样在样式表里：is-invalid 是暗淡的红光，is-breathing 是呼吸。
 */
export type GapHighlight = {
  /** 框上 card，arrived 落定后开始呼吸，不传就马上呼吸。card 为 null 时谁都不框，等着的呼吸也作废。 */
  show(card: HTMLElement | null, arrived?: Promise<void>): void;
};

/** 同一个类名去掉又加上，中间不让浏览器重算一次样式，动画就不会重播。 */
function breathe(card: HTMLElement): void {
  card.classList.remove("is-breathing");
  void card.offsetWidth;
  card.classList.add("is-breathing");
}

export function createGapHighlight(cards: readonly HTMLElement[]): GapHighlight {
  /** 每框一次加一。滚动停下时只有最近这次还算数，免得早先那题跟着呼吸。 */
  let generation = 0;

  return {
    show(card, arrived = Promise.resolve()) {
      generation += 1;
      const current = generation;
      cards.forEach((node) => {
        node.classList.toggle("is-invalid", node === card);
        node.classList.remove("is-breathing");
      });
      if (!card) return;
      void arrived.then(() => {
        if (current === generation) breathe(card);
      });
    },
  };
}
