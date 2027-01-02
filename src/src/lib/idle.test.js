import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { scheduleIdle, afterLoadIdle } from './idle';

describe('scheduleIdle', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('有 requestIdleCallback 时走 rIC 并带 timeout', () => {
    const ric = vi.fn((cb) => { cb(null); return 1; });
    vi.stubGlobal('requestIdleCallback', ric);
    const cb = vi.fn();
    scheduleIdle(cb, { timeout: 1500 });
    expect(ric).toHaveBeenCalledWith(cb, { timeout: 1500 });
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('无 rIC（Safari）时 setTimeout 兜底，不同步执行', () => {
    vi.stubGlobal('requestIdleCallback', undefined);
    const cb = vi.fn();
    scheduleIdle(cb, { fallbackDelay: 300 });
    expect(cb).not.toHaveBeenCalled();
    vi.advanceTimersByTime(300);
    expect(cb).toHaveBeenCalledTimes(1);
  });
});

describe('afterLoadIdle', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    Object.defineProperty(document, 'readyState', { value: 'loading', configurable: true });
  });
  afterEach(() => {
    vi.useRealTimers(); vi.unstubAllGlobals();
    Object.defineProperty(document, 'readyState', { value: 'complete', configurable: true });
  });

  it('load 未触发前不执行，load 后空闲执行且只跑一次', () => {
    vi.stubGlobal('requestIdleCallback', undefined);
    const cb = vi.fn();
    afterLoadIdle(cb, { maxWait: 8000 });
    vi.advanceTimersByTime(1000);
    expect(cb).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('load'));
    vi.advanceTimersByTime(300); // idle 兜底延迟
    expect(cb).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(10000); // maxWait 兜底不应重复跑
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('load 长时间不触发时 maxWait 兜底执行', () => {
    vi.stubGlobal('requestIdleCallback', undefined);
    const cb = vi.fn();
    afterLoadIdle(cb, { maxWait: 8000 });
    vi.advanceTimersByTime(8000 + 300);
    expect(cb).toHaveBeenCalledTimes(1);
  });
});
