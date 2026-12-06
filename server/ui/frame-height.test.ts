import assert from "node:assert/strict";
import { after, before, describe, it, type TestContext } from "node:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import {
  MIN_FRAME_HEIGHT,
  RESERVED_FOR_HOST,
  WINDOW_CHECK_MS,
  frameHeight,
  watchFrameHeight,
  type FrameHost,
  type FrameSize,
} from "./frame-height.js";

before(() => {
  GlobalRegistrator.register();
});

after(async () => {
  await GlobalRegistrator.unregister();
});

describe("frameHeight", () => {
  it("内容矮时有多高报多高", () => {
    assert.equal(frameHeight(420, { windowHeight: 1_040, hostMaxHeight: 800 }), 420);
  });

  it("内容高时不超过窗口高度减去留给 Cursor 的部分", () => {
    assert.equal(frameHeight(2_400, { windowHeight: 900, hostMaxHeight: 800 }), 900 - RESERVED_FOR_HOST);
  });

  it("窗口很高时不超过宿主的上限", () => {
    assert.equal(frameHeight(2_400, { windowHeight: 1_400, hostMaxHeight: 800 }), 800);
  });

  it("窗口很矮时不低于最低高度，宿主的上限更低时仍听宿主的", () => {
    assert.equal(frameHeight(2_400, { windowHeight: 500 }), MIN_FRAME_HEIGHT);
    assert.equal(frameHeight(2_400, { windowHeight: 500, hostMaxHeight: 280 }), 280);
  });

  it("量不到窗口高度时只看宿主的上限，宿主也没说就照内容报", () => {
    assert.equal(frameHeight(2_400, { windowHeight: 0, hostMaxHeight: 800 }), 800);
    assert.equal(frameHeight(2_400, { windowHeight: 0 }), 2_400);
  });
});

/** happy-dom 不排版：页面内容高 content、窗口外高 window、外框宽 width。测试里改它，就像内容或窗口变了。 */
type FrameLayout = { content: number; window: number; width: number };

function stubFrame(t: TestContext, layout: FrameLayout): void {
  t.mock.method(document.documentElement, "getBoundingClientRect", () => new DOMRect(0, 0, layout.width, layout.content));
  t.mock.getter(window, "outerHeight", () => layout.window);
  t.mock.getter(window, "innerWidth", () => layout.width);
}

/** 记下每次报给宿主的尺寸；limit 是宿主当前允许的最高高度。 */
function recordingHost(limit: { maxHeight?: number } = { maxHeight: 800 }) {
  const reports: FrameSize[] = [];
  const host: FrameHost = { maxHeight: () => limit.maxHeight, report: (size) => reports.push(size) };
  return { host, reports };
}

/** 接住选择板建的 ResizeObserver，测试里手动通知它内容变了。 */
class FakeResizeObserver {
  static latest: FakeResizeObserver | null = null;
  readonly targets: Element[] = [];
  disconnected = false;

  constructor(readonly notify: () => void) {
    FakeResizeObserver.latest = this;
  }

  observe(target: Element): void {
    this.targets.push(target);
  }

  disconnect(): void {
    this.disconnected = true;
  }
}

async function nextFrame(): Promise<void> {
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}

describe("watchFrameHeight", () => {
  it("一开始就报一次：内容比窗口给得出的高度高时，报窗口给得出的高度", (t) => {
    stubFrame(t, { content: 2_400, window: 900, width: 640 });
    const { host, reports } = recordingHost();
    const sizer = watchFrameHeight(host);
    assert.deepEqual(reports, [{ width: 640, height: 600 }]);
    sizer.stop();
  });

  it("量不到窗口外高时，按屏幕的可用高度算", (t) => {
    stubFrame(t, { content: 2_400, window: 0, width: 640 });
    const { host, reports } = recordingHost();
    const sizer = watchFrameHeight(host);
    assert.deepEqual(reports, [{ width: 640, height: window.screen.availHeight - RESERVED_FOR_HOST }]);
    sizer.stop();
  });

  it("尺寸和上次一样就不重报，内容或宽度变了才报", (t) => {
    const layout = { content: 2_400, window: 900, width: 640 };
    stubFrame(t, layout);
    const { host, reports } = recordingHost();
    const sizer = watchFrameHeight(host);
    sizer.update();
    assert.equal(reports.length, 1);

    layout.content = 480;
    sizer.update();
    layout.width = 430;
    sizer.update();
    assert.deepEqual(reports.slice(1), [
      { width: 640, height: 480 },
      { width: 430, height: 480 },
    ]);
    sizer.stop();
  });

  it("宿主改了上限，update 后按新的上限报", (t) => {
    stubFrame(t, { content: 2_400, window: 1_400, width: 640 });
    const limit = { maxHeight: 800 };
    const { host, reports } = recordingHost(limit);
    const sizer = watchFrameHeight(host);
    limit.maxHeight = 500;
    sizer.update();
    assert.deepEqual(reports.map((size) => size.height), [800, 500]);
    sizer.stop();
  });

  it("宿主窗口改了高度，下一次检查时重报；停下后不再检查", (t) => {
    t.mock.timers.enable({ apis: ["setInterval"] });
    const layout = { content: 2_400, window: 900, width: 640 };
    stubFrame(t, layout);
    const { host, reports } = recordingHost();
    const sizer = watchFrameHeight(host);

    t.mock.timers.tick(WINDOW_CHECK_MS);
    assert.equal(reports.length, 1);

    layout.window = 1_000;
    t.mock.timers.tick(WINDOW_CHECK_MS - 1);
    assert.equal(reports.length, 1);
    t.mock.timers.tick(1);
    assert.deepEqual(reports.at(-1), { width: 640, height: 700 });

    sizer.stop();
    layout.window = 1_100;
    t.mock.timers.tick(WINDOW_CHECK_MS * 2);
    assert.equal(reports.length, 2);
  });

  it("内容在同一帧里连着变几次，下一帧只量一次、报一次", async (t) => {
    t.mock.property(globalThis, "ResizeObserver", FakeResizeObserver as unknown as typeof ResizeObserver);
    const layout = { content: 300, window: 900, width: 640 };
    stubFrame(t, layout);
    const { host, reports } = recordingHost();
    const sizer = watchFrameHeight(host);
    const observer = FakeResizeObserver.latest;
    assert.ok(observer);
    assert.deepEqual(observer.targets, [document.documentElement, document.body]);

    layout.content = 520;
    observer.notify();
    observer.notify();
    assert.equal(reports.length, 1);
    await nextFrame();
    assert.deepEqual(reports, [
      { width: 640, height: 300 },
      { width: 640, height: 520 },
    ]);

    sizer.stop();
    assert.equal(observer.disconnected, true);
  });
});
