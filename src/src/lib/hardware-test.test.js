import { describe, it, expect } from 'vitest';
import {
  KEYBOARD_LAYOUTS, layoutKeyCodes, isChatter, refreshStats, cpsResult, buildSystemReport,
} from './hardware-test.js';

describe('keyboard layouts', () => {
  it('full layout has numpad and arrows, codes unique', () => {
    const codes = layoutKeyCodes('full');
    expect(codes).toContain('Numpad7');
    expect(codes).toContain('ArrowUp');
    expect(codes).toContain('Space');
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes.length).toBeGreaterThanOrEqual(100);
  });
  it('tkl has no numpad, 75% is smaller', () => {
    expect(layoutKeyCodes('tkl')).not.toContain('Numpad7');
    expect(layoutKeyCodes('compact75').length).toBeLessThan(layoutKeyCodes('tkl').length);
    for (const id of Object.keys(KEYBOARD_LAYOUTS)) {
      const codes = layoutKeyCodes(id);
      expect(new Set(codes).size).toBe(codes.length);
    }
  });
});

describe('chatter', () => {
  it('flags re-press within threshold only', () => {
    expect(isChatter(1000, 1020)).toBe(true);
    expect(isChatter(1000, 1039)).toBe(true);
    expect(isChatter(1000, 1040)).toBe(false);
    expect(isChatter(1000, 1200)).toBe(false);
    expect(isChatter(null, 1200)).toBe(false);
    expect(isChatter(1000, 900)).toBe(false);
  });
});

describe('refreshStats', () => {
  it('60Hz and 144Hz synthetic frames', () => {
    const ts60 = Array.from({ length: 121 }, (_, i) => i * (1000 / 60));
    expect(refreshStats(ts60).hz).toBe(60);
    const ts144 = Array.from({ length: 289 }, (_, i) => i * (1000 / 144));
    expect(refreshStats(ts144).hz).toBe(144);
  });
  it('ignores long gaps and rejects too few samples', () => {
    expect(refreshStats([0, 16, 32])).toBeNull();
    const ts = Array.from({ length: 61 }, (_, i) => i * (1000 / 60));
    ts[30] += 500; // 一次卡顿长间隔应被剔除
    for (let i = 31; i < ts.length; i++) ts[i] += 500;
    expect(refreshStats(ts).hz).toBe(60);
  });
});

describe('cps + report', () => {
  it('cps', () => {
    expect(cpsResult(35, 5)).toBe(7);
    expect(cpsResult(0, 5)).toBe(0);
    expect(cpsResult(10, 0)).toBe(0);
  });
  it('report states missing fields honestly', () => {
    const text = buildSystemReport({ platform: 'Win32', screen: '1920×1080', dpr: 1 }, new Date('2026-12-28T14:00:00'));
    expect(text).toContain('操作系统/平台：Win32');
    expect(text).toContain('浏览器未提供');
    expect(text).toContain('1920×1080');
  });
});
