import { describe, it, expect } from 'vitest';
import { detectTier, resolveTier, shouldDowngrade, isInDowngradeGrace } from './glassTier';

describe('detectTier 初始判定', () => {
  it('低配（2核/2GB）→ 0', () => {
    expect(detectTier({ cores: 2, memory: 2 })).toBe(0);
    expect(detectTier({ cores: 4, memory: 2 })).toBe(0);
  });
  it('高配桌面（8核/8GB）→ 2', () => {
    expect(detectTier({ cores: 8, memory: 8 })).toBe(2);
    expect(detectTier({ cores: 16, memory: 8 })).toBe(2);
  });
  it('iPhone 类（6核/无 deviceMemory/DPR3 小屏）→ 2', () => {
    expect(detectTier({ cores: 6, memory: null, dpr: 3, smallTouch: true })).toBe(2);
  });
  it('中配（4核/4GB）→ 1', () => {
    expect(detectTier({ cores: 4, memory: 4 })).toBe(1);
  });
  it('saveData / reduced-transparency → 0，不管硬件多强', () => {
    expect(detectTier({ cores: 16, memory: 8, saveData: true })).toBe(0);
    expect(detectTier({ cores: 16, memory: 8, reducedTransparency: true })).toBe(0);
  });
});

describe('resolveTier 手动覆盖优先', () => {
  it('手动档压过判定和降档上限', () => {
    expect(resolveTier({ manual: '2', cap: 0, detected: 0 })).toBe(2);
    expect(resolveTier({ manual: '0', cap: null, detected: 2 })).toBe(0);
  });
  it('自动时受降档上限约束', () => {
    expect(resolveTier({ manual: 'auto', cap: 1, detected: 2 })).toBe(1);
    expect(resolveTier({ manual: 'auto', cap: null, detected: 2 })).toBe(2);
  });
});

describe('shouldDowngrade 掉帧降档', () => {
  it('流畅 60fps 不降', () => {
    expect(shouldDowngrade(Array(120).fill(16.7))).toBe(false);
  });
  it('持续约 30fps 降', () => {
    expect(shouldDowngrade(Array(60).fill(33.3))).toBe(true);
  });
  it('长帧占比高降', () => {
    const frames = [...Array(40).fill(16), ...Array(15).fill(80)];
    expect(shouldDowngrade(frames)).toBe(true);
  });
  it('采样太短不降（防误判）', () => {
    expect(shouldDowngrade(Array(10).fill(50))).toBe(false);
    expect(shouldDowngrade([])).toBe(false);
  });
});

describe('isInDowngradeGrace 冷窗保护（P1-3）', () => {
  it('load 后 10s 内不降档，10s 后恢复采样', () => {
    expect(isInDowngradeGrace(5000, 2000)).toBe(true);
    expect(isInDowngradeGrace(11999, 2000)).toBe(true);
    expect(isInDowngradeGrace(12000, 2000)).toBe(false);
    expect(isInDowngradeGrace(60000, 2000)).toBe(false);
  });
  it('load 未触发时在保护期，但导航后 30s 封顶', () => {
    expect(isInDowngradeGrace(5000, null)).toBe(true);
    expect(isInDowngradeGrace(29999, null)).toBe(true);
    expect(isInDowngradeGrace(30000, null)).toBe(false);
  });
});
