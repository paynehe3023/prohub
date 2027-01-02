// 空闲调度工具：把非首屏必需的工作（壁纸、预载、次要 API）挪到
// load / LCP 之后、主线程空闲时再做，不和首屏关键路径抢带宽与主线程。
// 性能审计 P0-1/P0-2/P2 的共用底座。

// requestIdleCallback 优先；Safari 无 rIC 时用 setTimeout 兜底（仍晚于首帧渲染）。
export function scheduleIdle(callback, { timeout = 2000, fallbackDelay = 300 } = {}) {
  if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
    return window.requestIdleCallback(callback, { timeout });
  }
  return setTimeout(() => callback(null), fallbackDelay);
}

// 等 window load 完成后再空闲执行；已 load 的直接空闲执行。
// load 长时间不触发（慢网下预载/图片拖住）时用 maxWait 兜底，避免永远不跑：
// 兜底到点后仍走 idle，不在忙碌期硬插。
export function afterLoadIdle(callback, { timeout = 2000, maxWait = 8000 } = {}) {
  if (typeof window === 'undefined') return;
  let fired = false;
  const run = () => {
    if (fired) return;
    fired = true;
    scheduleIdle(callback, { timeout });
  };
  if (document.readyState === 'complete') {
    run();
    return;
  }
  window.addEventListener('load', run, { once: true });
  setTimeout(run, maxWait);
}
