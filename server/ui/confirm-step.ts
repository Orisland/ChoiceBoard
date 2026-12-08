/**
 * 两步确认：第一下开始等确认，CONFIRM_WINDOW_MS 内再点一下才算数，过了时间自动退出等确认。
 * 只管等没等、等多久；按钮在等确认时长什么样，由调用方在 onChange 里换。
 */

/** 等第二下的时长。 */
export const CONFIRM_WINDOW_MS = 3_000;

export type ConfirmStep = {
  /** 点了一下。正在等确认时退出等确认并返回 true，表示该动手了；否则开始等第二下，返回 false。 */
  press(): boolean;
  /** 不再等确认。本来就没在等时什么都不做。 */
  reset(): void;
};

/** onChange 在开始等确认和退出等确认时各调用一次，参数是现在是否在等。 */
export function createConfirmStep(onChange: (armed: boolean) => void): ConfirmStep {
  let timer: ReturnType<typeof setTimeout> | null = null;

  function reset(): void {
    if (timer === null) return;
    clearTimeout(timer);
    timer = null;
    onChange(false);
  }

  function press(): boolean {
    if (timer !== null) {
      reset();
      return true;
    }
    timer = setTimeout(reset, CONFIRM_WINDOW_MS);
    onChange(true);
    return false;
  }

  return { press, reset };
}
