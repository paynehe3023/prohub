import { describe, it, expect } from 'vitest';
import { expandBox, clampBox, mosaicSize, blurRadius, exportName, dedupeNames } from './face-blur';

describe('expandBox', () => {
  it('扩边后框变大且居中', () => {
    const b = expandBox({ x: 100, y: 100, width: 50, height: 50 }, 1000, 1000);
    expect(b.x).toBeLessThan(100);
    expect(b.width).toBeGreaterThan(50);
    expect(b.x + b.width / 2).toBeCloseTo(125);
  });
  it('贴边人脸扩边不超出图片', () => {
    const b = expandBox({ x: 0, y: 0, width: 40, height: 40 }, 100, 100);
    expect(b.x).toBe(0);
    expect(b.y).toBe(0);
    expect(b.x + b.width).toBeLessThanOrEqual(100);
    const c = expandBox({ x: 90, y: 90, width: 10, height: 10 }, 100, 100);
    expect(c.x + c.width).toBeLessThanOrEqual(100);
    expect(c.y + c.height).toBeLessThanOrEqual(100);
    expect(c.width).toBeGreaterThan(0);
  });
});

describe('clampBox', () => {
  it('越界框被裁回图片内', () => {
    const b = clampBox({ x: -20, y: 50, width: 200, height: 200 }, 100, 100);
    expect(b.x).toBe(0);
    expect(b.width).toBe(100);
    expect(b.y + b.height).toBeLessThanOrEqual(100);
  });
});

describe('mosaicSize / blurRadius', () => {
  it('强度越大马赛克块越大（小图越小）', () => {
    expect(mosaicSize(200, 200, 10).w).toBeLessThan(mosaicSize(200, 200, 1).w);
    expect(mosaicSize(200, 200, 10).w).toBeGreaterThanOrEqual(2);
  });
  it('小脸不崩、保持宽高比', () => {
    const s = mosaicSize(20, 40, 5);
    expect(s.h).toBeGreaterThan(s.w);
    expect(s.w).toBeGreaterThanOrEqual(2);
  });
  it('模糊半径随强度与框宽增长且有下限', () => {
    expect(blurRadius(200, 10)).toBeGreaterThan(blurRadius(200, 1));
    expect(blurRadius(10, 1)).toBeGreaterThanOrEqual(4);
  });
});

describe('exportName / dedupeNames', () => {
  it('HEIC 转 jpg、PNG 保持 png', () => {
    expect(exportName('IMG_0001.HEIC', 'heic')).toBe('IMG_0001-打码.jpg');
    expect(exportName('截图.png', 'png')).toBe('截图-打码.png');
    expect(exportName('a.webp', 'webp')).toBe('a-打码.jpg');
  });
  it('同名加序号不覆盖', () => {
    expect(dedupeNames(['a-打码.jpg', 'a-打码.jpg', 'b-打码.png', 'a-打码.jpg']))
      .toEqual(['a-打码.jpg', 'a-打码 (2).jpg', 'b-打码.png', 'a-打码 (3).jpg']);
  });
});
