import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { detectIos, detectIosSafari, detectStandalone } from './pwa';

const IPHONE_SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0 Mobile/15E148 Safari/604.1';
const ANDROID_CHROME = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';
const IPAD_DESKTOP_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';

describe('PWA 平台检测', () => {
  it('iPhone Safari 识别为 iOS Safari（走添加到主屏幕引导）', () => {
    expect(detectIos({ userAgent: IPHONE_SAFARI, maxTouchPoints: 5 })).toBe(true);
    expect(detectIosSafari({ userAgent: IPHONE_SAFARI, maxTouchPoints: 5 })).toBe(true);
  });

  it('iOS Chrome 不走 Safari 引导，安卓不误判', () => {
    expect(detectIosSafari({ userAgent: IPHONE_CHROME, maxTouchPoints: 5 })).toBe(false);
    expect(detectIos({ userAgent: ANDROID_CHROME, maxTouchPoints: 5 })).toBe(false);
  });

  it('iPad 桌面 UA 靠触控点识别，真 Mac 不误判', () => {
    expect(detectIos({ userAgent: IPAD_DESKTOP_UA, maxTouchPoints: 5 })).toBe(true);
    expect(detectIos({ userAgent: IPAD_DESKTOP_UA, maxTouchPoints: 0 })).toBe(false);
  });

  it('standalone 两种信号都认', () => {
    expect(detectStandalone({ matchMedia: () => ({ matches: true }), navigator: {} })).toBe(true);
    expect(detectStandalone({ matchMedia: () => ({ matches: false }), navigator: { standalone: true } })).toBe(true);
    expect(detectStandalone({ matchMedia: () => ({ matches: false }), navigator: {} })).toBe(false);
  });
});

describe('manifest 字段', () => {
  const manifest = JSON.parse(readFileSync(
    join(process.cwd(), 'public/manifest.webmanifest'),
    'utf8',
  ));

  it('安装必需字段齐全', () => {
    expect(manifest.name).toContain('proHub');
    expect(manifest.short_name).toBe('proHub');
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');
    expect(manifest.display).toBe('standalone');
    expect(manifest.theme_color).toBe('#007aff');
    expect(manifest.background_color).toBe('#f8fafc');
  });

  it('192/512 图标含 any 与 maskable', () => {
    const byPurpose = (p) => manifest.icons.filter((i) => i.purpose === p).map((i) => i.sizes);
    expect(byPurpose('any')).toEqual(expect.arrayContaining(['192x192', '512x512']));
    expect(byPurpose('maskable')).toEqual(expect.arrayContaining(['192x192', '512x512']));
  });
});
