import { describe, it, expect } from 'vitest';
import { fmtTime, clampSegment, validateSegment, estimateGifBytes, fmtBytes } from './media-edit.js';

describe('fmtTime', () => {
  it('格式化分:秒.十分位', () => {
    expect(fmtTime(0)).toBe('0:00.0');
    expect(fmtTime(65.34)).toBe('1:05.3');
    expect(fmtTime(-1)).toBe('0:00.0');
    expect(fmtTime(NaN)).toBe('0:00.0');
  });
});

describe('clampSegment', () => {
  it('结束超时长钳到时长', () => {
    expect(clampSegment(2, 99, 12)).toEqual({ start: 2, end: 12 });
  });
  it('负开始钳到 0，精度 0.1', () => {
    expect(clampSegment(-3, 5.26, 12)).toEqual({ start: 0, end: 5.3 });
  });
});

describe('validateSegment', () => {
  it('结束不大于开始报错', () => {
    expect(validateSegment(8, 4, 12)).toContain('大于');
  });
  it('超上限给提示', () => {
    expect(validateSegment(0, 60, 90, 30)).toContain('30');
  });
  it('正常片段无错误', () => {
    expect(validateSegment(1, 5, 12, 30)).toBe('');
  });
});

describe('estimateGifBytes', () => {
  it('宽度/帧率/时长越大估算越大，质量低更小', () => {
    const base = { width: 480, videoWidth: 640, videoHeight: 360, fps: 12, seconds: 4, quality: 'medium' };
    expect(estimateGifBytes(base)).toBeGreaterThan(0);
    expect(estimateGifBytes({ ...base, fps: 24 })).toBeGreaterThan(estimateGifBytes(base));
    expect(estimateGifBytes({ ...base, quality: 'low' })).toBeLessThan(estimateGifBytes(base));
    expect(estimateGifBytes({ ...base, seconds: 90 })).toBe(estimateGifBytes({ ...base, seconds: 30 }));
  });
  it('fmtBytes', () => {
    expect(fmtBytes(2048)).toBe('2 KB');
    expect(fmtBytes(3 * 1048576)).toBe('3.0 MB');
  });
});
