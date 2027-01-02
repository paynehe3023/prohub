import { describe, it, expect } from 'vitest';
import { nearestIndex, interpWidth, clampCenter, isTap } from './catLensDrag';

const centers = [50, 150, 280];
const widths = [80, 100, 120];

describe('catLensDrag', () => {
  it('nearestIndex 取最近分类', () => {
    expect(nearestIndex(centers, 40)).toBe(0);
    expect(nearestIndex(centers, 160)).toBe(1);
    expect(nearestIndex(centers, 999)).toBe(2);
    expect(nearestIndex(centers, -50)).toBe(0);
  });
  it('interpWidth 相邻间连续变形、两端钳制', () => {
    expect(interpWidth(centers, widths, 0)).toBe(80);
    expect(interpWidth(centers, widths, 100)).toBe(90);
    expect(interpWidth(centers, widths, 215)).toBe(110);
    expect(interpWidth(centers, widths, 999)).toBe(120);
  });
  it('clampCenter 不出首尾分类中心', () => {
    expect(clampCenter(centers, -10)).toBe(50);
    expect(clampCenter(centers, 200)).toBe(200);
    expect(clampCenter(centers, 500)).toBe(280);
  });
  it('isTap 区分点按与拖拽', () => {
    expect(isTap(2, 1, 120)).toBe(true);
    expect(isTap(30, 0, 120)).toBe(false);
    expect(isTap(2, 1, 600)).toBe(false);
  });
});

import { coverRatio } from './catLensDrag';
describe('coverRatio', () => {
  it('full cover=1, no cover=0, half between neighbours sums ~1', () => {
    expect(coverRatio(100, 100, 100, 100)).toBe(1);
    expect(coverRatio(300, 100, 100, 100)).toBe(0);
    const a = coverRatio(150, 100, 100, 100);
    const b = coverRatio(150, 100, 200, 100);
    expect(a).toBeCloseTo(0.5); expect(b).toBeCloseTo(0.5);
  });
});

import { resolveCatIndex } from './catLensDrag';
describe('resolveCatIndex 点按/拖拽/横滚落位', () => {
  // 8 个分类，内容坐标中心（含横滚补偿后不变）
  const cs = [40, 140, 220, 320, 420, 520, 620, 720];
  it('点按非选中：透镜在旧位(40)、手指落在 320 -> 选 3，不选回旧分类', () => {
    expect(resolveCatIndex({ centers: cs, pointerX: 318, lensCenter: 42, isTapGesture: true, cancelled: false, currentIndex: 0 })).toBe(3);
  });
  it('点按每个分类都落到手指所在格', () => {
    cs.forEach((c, i) => {
      expect(resolveCatIndex({ centers: cs, pointerX: c + 5, lensCenter: cs[0], isTapGesture: true, cancelled: false, currentIndex: 0 })).toBe(i);
    });
  });
  it('拖拽跨多格松手：按透镜中心吸附最近格', () => {
    expect(resolveCatIndex({ centers: cs, pointerX: 640, lensCenter: 585, isTapGesture: false, cancelled: false, currentIndex: 0 })).toBe(6);
    expect(resolveCatIndex({ centers: cs, pointerX: 90, lensCenter: 95, isTapGesture: false, cancelled: false, currentIndex: 5 })).toBe(1);
  });
  it('横滚到末端点按：内容坐标已含 scrollLeft，落位不偏移', () => {
    const scrollLeft = 430; const clientOffset = 250; // 手指在可视区 250px 处
    const pointerX = clientOffset + scrollLeft; // = 680， nearest 620/720 -> 720
    expect(resolveCatIndex({ centers: cs, pointerX, lensCenter: 420, isTapGesture: true, cancelled: false, currentIndex: 4 })).toBe(7);
  });
  it('取消回当前分类；快速连点每次按当次落点', () => {
    expect(resolveCatIndex({ centers: cs, pointerX: 700, lensCenter: 700, isTapGesture: false, cancelled: true, currentIndex: 2 })).toBe(2);
    let cur = 0;
    [220, 620, 140].forEach((px) => {
      cur = resolveCatIndex({ centers: cs, pointerX: px, lensCenter: cs[cur], isTapGesture: true, cancelled: false, currentIndex: cur });
    });
    expect(cur).toBe(1);
  });
});
