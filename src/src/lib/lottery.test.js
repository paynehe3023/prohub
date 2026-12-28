import { describe, it, expect } from 'vitest';
import {
  weightedPickIndex, landedIndex, targetRotation, spinRotationAt, parseNames, groupNames, encodeShare, decodeShare,
} from './lottery.js';

const opts = [
  { label: 'A', weight: 1 }, { label: 'B', weight: 3 }, { label: 'C', weight: 1 }, { label: 'D', weight: 5 },
];

describe('lottery', () => {
  it('JS 逐帧动画：起点/终点/单调递增（reduced-motion 下 CSS transition 失效的回归）', () => {
    expect(spinRotationAt(0, 1800, 0)).toBe(0);
    expect(spinRotationAt(0, 1800, 1)).toBe(1800);
    expect(spinRotationAt(100, 1900, 2)).toBe(1900); // 超出钳制
    let prev = -Infinity;
    for (let p = 0; p <= 1.001; p += 0.05) {
      const v = spinRotationAt(0, 1800, p);
      expect(v).toBeGreaterThan(prev);
      prev = v;
    }
    // 前半程走完大半路程（先快后慢）
    expect(spinRotationAt(0, 1800, 0.5)).toBeGreaterThan(1800 * 0.8);
  });

  it('权重抽取边界', () => {
    expect(weightedPickIndex(opts, () => 0)).toBe(0);
    expect(weightedPickIndex(opts, () => 0.15)).toBe(1); // 1.5/10 落在 B(1-4)
    expect(weightedPickIndex(opts, () => 0.99)).toBe(3);
  });

  it('动画落点与选定结果一致（多目标多随机）', () => {
    for (let target = 0; target < opts.length; target += 1) {
      for (const r of [0, 0.25, 0.5, 0.75, 0.999]) {
        const rot = targetRotation(opts, target, 1234.5, () => r);
        expect(landedIndex(opts, rot)).toBe(target);
      }
    }
  });

  it('名单解析去重', () => {
    const { names, dup } = parseNames('张三\n李四,王五、张三；赵六 钱七');
    expect(names).toEqual(['张三', '李四', '王五', '赵六', '钱七']);
    expect(dup).toBe(1);
  });

  it('分组均匀：10 人 3 组为 4/3/3 且不重不漏', () => {
    const names = Array.from({ length: 10 }, (_, i) => `人${i}`);
    const groups = groupNames(names, 3, () => 0.42);
    expect(groups.map((g) => g.length).sort()).toEqual([3, 3, 4]);
    expect(groups.flat().sort()).toEqual([...names].sort());
  });

  it('分享编码往返（含中文）', () => {
    const back = decodeShare(encodeShare([{ label: '火锅', weight: 2 }, { label: '烧烤', weight: 1 }]));
    expect(back).toEqual([{ label: '火锅', weight: 2 }, { label: '烧烤', weight: 1 }]);
    expect(decodeShare('!!!bad')).toBeNull();
  });
});
