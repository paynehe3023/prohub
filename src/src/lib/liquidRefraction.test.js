import { describe, expect, it } from 'vitest';
import { detectGlassEngine, supportsRefraction } from './liquidRefraction';

const WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko)';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko)';

describe('supportsRefraction 浏览器引擎判定', () => {
  it('桌面 Chromium 内核走真折射：Chrome/Edge/360/QQ/Opera/Brave', () => {
    expect(supportsRefraction({ userAgent: `${WIN} Chrome/131.0.0.0 Safari/537.36` })).toBe(true);
    expect(supportsRefraction({ userAgent: `${WIN} Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0` })).toBe(true);
    expect(supportsRefraction({ userAgent: `${WIN} Chrome/120.0.0.0 Safari/537.36 360SE/15.0` })).toBe(true);
    expect(supportsRefraction({ userAgent: `${WIN} Chrome/120.0.0.0 Safari/537.36 QQBrowser/12.0` })).toBe(true);
    expect(supportsRefraction({ userAgent: `${WIN} Chrome/131.0.0.0 Safari/537.36 OPR/116.0.0.0` })).toBe(true);
    // Brave UA 与 Chrome 相同，靠 brands 识别 Chromium
    expect(supportsRefraction({
      userAgent: `${WIN} Chrome/131.0.0.0 Safari/537.36`,
      userAgentData: { brands: [{ brand: 'Brave', version: '131' }, { brand: 'Chromium', version: '131' }] },
    })).toBe(true);
    // 只有 brands、UA 被精简时也能判定
    expect(supportsRefraction({
      userAgent: WIN,
      userAgentData: { brands: [{ brand: 'Microsoft Edge', version: '131' }, { brand: 'Chromium', version: '131' }] },
    })).toBe(true);
  });

  it('Firefox / Mac Safari 走模拟厚玻璃', () => {
    expect(supportsRefraction({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0' })).toBe(false);
    expect(supportsRefraction({ userAgent: `${MAC.replace('537.36', '605.1.15')} Version/18.2 Safari/605.1.15`, maxTouchPoints: 0 })).toBe(false);
  });

  it('iOS 全系 WebKit 走模拟：iPhone Chrome/Edge、iPad 桌面 UA', () => {
    expect(supportsRefraction({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.0.0 Mobile/15E148 Safari/604.1' })).toBe(false);
    expect(supportsRefraction({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) EdgiOS/131.0.0.0 Mobile/15E148 Safari/605.1.15' })).toBe(false);
    expect(supportsRefraction({ userAgent: `${MAC} Version/18.2 Safari/605.1.15`, maxTouchPoints: 5 })).toBe(false);
  });

  it('detectGlassEngine 返回 refraction/simulated', () => {
    expect(detectGlassEngine({ userAgent: `${WIN} Chrome/131.0.0.0 Safari/537.36` })).toBe('refraction');
    expect(detectGlassEngine({ userAgent: 'Mozilla/5.0 Firefox/133.0' })).toBe('simulated');
  });
});
