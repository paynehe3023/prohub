import { describe, it, expect } from 'vitest';
import { planPreload } from './preloadPolicy';

describe('planPreload 预载分级', () => {
  it('saveData 不预载', () => {
    expect(planPreload({ saveData: true, effectiveType: '4g' }))
      .toEqual({ hot: false, rest: false, concurrency: 0 });
  });
  it('2G / slow-2g 不预载', () => {
    expect(planPreload({ effectiveType: '2g' }).hot).toBe(false);
    expect(planPreload({ effectiveType: 'slow-2g' }).hot).toBe(false);
  });
  it('3G 只拉热门批、串行', () => {
    expect(planPreload({ effectiveType: '3g' }))
      .toEqual({ hot: true, rest: false, concurrency: 1 });
  });
  it('4G 热门+轻量、限并发 2', () => {
    expect(planPreload({ effectiveType: '4g' }))
      .toEqual({ hot: true, rest: true, concurrency: 2 });
  });
  it('无 Network Information API（Safari）按 4G 档', () => {
    expect(planPreload(undefined)).toEqual({ hot: true, rest: true, concurrency: 2 });
    expect(planPreload({})).toEqual({ hot: true, rest: true, concurrency: 2 });
  });
});
