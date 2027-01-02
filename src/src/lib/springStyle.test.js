import { describe, expect, it } from 'vitest';
import { SPRING_STYLES, getSpringStyle } from './springStyle';

function sim(k, damp, T = 240) {
  let x = 0; let v = 0; let peak = 0; let over = 0; const extrema = []; let pv = 0;
  for (let i = 1; i < 400; i++) {
    v = (v + (T - x) * k) * damp; x += v;
    peak = Math.max(peak, Math.abs(v)); over = Math.max(over, x - T);
    if ((pv > 0 && v <= 0) || (pv < 0 && v >= 0)) { if (i > 2) extrema.push(x - T); }
    pv = v;
    if (Math.abs(T - x) <= 0.5 && Math.abs(v) <= 0.5) return { t: i / 60, overPct: (over / T) * 100, peak, extrema };
  }
  throw new Error('not settled');
}

describe('spring styles', () => {
  it('only E preset remains', () => { expect(Object.keys(SPRING_STYLES)).toEqual(['E']); expect(getSpringStyle()).toBe('E'); });
  it('E apple settles 1.25-1.35s, 0-2% overshoot, width no rebound undershoot', () => {
    const s = SPRING_STYLES.E; const T = 240; const W = 120;
    let l = 0; let r = W; let vl = 0; let vr = 0; let maxw = W; let minw = W; let over = 0; let t = 0;
    for (let i = 1; i < 400; i++) {
      vr = (vr + (T + W - r) * s.leadK) * s.leadDamp; r += vr;
      vl = (vl + (T - l) * s.trailK) * s.trailDamp; l += vl;
      maxw = Math.max(maxw, r - l); if (i > 30) minw = Math.min(minw, r - l);
      over = Math.max(over, (l + r) / 2 - (T + W / 2));
      if (Math.abs(T + W - r) <= 0.5 && Math.abs(T - l) <= 0.5 && Math.abs(vl) <= 0.5 && Math.abs(vr) <= 0.5) { t = i / 60; break; }
    }
    expect(t).toBeGreaterThanOrEqual(1.25); expect(t).toBeLessThanOrEqual(1.35);
    expect((over / T) * 100).toBeGreaterThanOrEqual(0); expect((over / T) * 100).toBeLessThanOrEqual(2);
    expect(maxw).toBeLessThanOrEqual(W * 1.05);
    expect(minw).toBeGreaterThanOrEqual(W - 1); // 宽度不下冲再回摆
    expect(s.swell).toBeGreaterThanOrEqual(0.23); expect(s.swell).toBeLessThanOrEqual(0.27);
  });
});
