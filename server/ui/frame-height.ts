/** 窗口高度里留给 Cursor 标题栏、对话标题和输入框的部分。是估算值：对话区下面还开着终端等面板时会不够。 */
export const RESERVED_FOR_HOST = 300;

/** 窗口再矮，外框也不低于这个高度，否则除了按钮栏几乎看不到题目。 */
export const MIN_FRAME_HEIGHT = 320;

/** 宿主窗口改高度时，外框里收不到任何事件，只能隔一会儿看一眼。 */
export const WINDOW_CHECK_MS = 1_000;

export type FrameLimits = {
  /** 整个宿主窗口的高度，量不到时为 0。 */
  windowHeight: number;
  /** 宿主允许的最高外框高度，宿主没说时不填。 */
  hostMaxHeight?: number;
};

/**
 * 要报给宿主的外框高度：内容有多高报多高，但不超过窗口给得出的高度和宿主的上限。
 * 外框比对话区露出来的部分高时，贴在外框下沿的按钮栏会被挤出视野。
 */
export function frameHeight(contentHeight: number, limits: FrameLimits): number {
  const caps = [contentHeight];
  if (limits.windowHeight > 0) caps.push(Math.max(MIN_FRAME_HEIGHT, limits.windowHeight - RESERVED_FOR_HOST));
  if (limits.hostMaxHeight !== undefined) caps.push(limits.hostMaxHeight);
  return Math.min(...caps);
}

/** 内容本来有多高：临时让 html 按内容撑开再量，html 被样式定了高度时也量得准。 */
function contentHeight(): number {
  const html = document.documentElement;
  const previous = html.style.height;
  html.style.height = "max-content";
  const height = Math.ceil(html.getBoundingClientRect().height);
  html.style.height = previous;
  return height;
}

/** 嵌在宿主里时，outerHeight 量的仍是整个宿主窗口。量不到时退回屏幕的可用高度。 */
function windowHeight(): number {
  return window.outerHeight || window.screen.availHeight || 0;
}

export type FrameSize = { width: number; height: number };

/** 外框尺寸报给谁。接上对话时报给宿主。 */
export type FrameHost = {
  /** 宿主允许的最高外框高度，宿主没说时为 undefined。 */
  maxHeight(): number | undefined;
  report(size: FrameSize): void;
};

export type FrameSizer = {
  /** 马上量一次，和上次报的不一样才报。宿主改了上限时调用。 */
  update(): void;
  stop(): void;
};

/** 量出外框该多高并报给宿主。内容变了、宿主窗口改了高度，都重新报。 */
export function watchFrameHeight(host: FrameHost): FrameSizer {
  let reported: FrameSize | null = null;
  let queued = false;
  let lastWindowHeight = windowHeight();

  function update(): void {
    const size: FrameSize = {
      width: Math.ceil(window.innerWidth),
      height: frameHeight(contentHeight(), { windowHeight: windowHeight(), hostMaxHeight: host.maxHeight() }),
    };
    if (reported && reported.width === size.width && reported.height === size.height) return;
    reported = size;
    host.report(size);
  }

  /** 同一帧里内容连着变几次，只量一次。 */
  function queueUpdate(): void {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      update();
    });
  }

  const observer = new ResizeObserver(queueUpdate);
  observer.observe(document.documentElement);
  observer.observe(document.body);
  const timer = setInterval(() => {
    const height = windowHeight();
    if (height === lastWindowHeight) return;
    lastWindowHeight = height;
    update();
  }, WINDOW_CHECK_MS);

  update();
  return {
    update,
    stop() {
      observer.disconnect();
      clearInterval(timer);
    },
  };
}
