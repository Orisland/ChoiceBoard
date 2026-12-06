/**
 * 标出最后一次选择或编辑的地方：最后点过的方案、答法、标签或采用建议的按钮，或者最后写过字的文本框。
 * 同一时间只标一处，标到别处时原来那处去掉。样子在样式表里：is-last-touched 是一圈淡蓝色的外框。
 */
export type LastTouch = {
  /** 标出 node，原来标着的那处去掉；null 时谁都不标。 */
  mark(node: Element | null): void;
};

export function createLastTouch(): LastTouch {
  let current: Element | null = null;
  return {
    mark(node) {
      current?.classList.remove("is-last-touched");
      node?.classList.add("is-last-touched");
      current = node;
    },
  };
}
