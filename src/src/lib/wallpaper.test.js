import { describe, it, expect } from 'vitest';
import { pickWallpaperUrl, isDefaultWallpaper } from './wallpaper';

describe('pickWallpaperUrl 按视口选变体', () => {
  it('移动视口用 1280 WebP', () => {
    expect(pickWallpaperUrl({ viewportWidth: 390, webp: true })).toBe('/wallpaper-v2-1280.webp');
    expect(pickWallpaperUrl({ viewportWidth: 820, webp: true })).toBe('/wallpaper-v2-1280.webp');
  });
  it('桌面视口用 1920 WebP', () => {
    expect(pickWallpaperUrl({ viewportWidth: 821, webp: true })).toBe('/wallpaper-v2-1920.webp');
    expect(pickWallpaperUrl({ viewportWidth: 2560, webp: true })).toBe('/wallpaper-v2-1920.webp');
  });
  it('不支持 WebP 时走 JPEG 兜底', () => {
    expect(pickWallpaperUrl({ viewportWidth: 390, webp: false })).toBe('/wallpaper-v2-1280.jpg');
    expect(pickWallpaperUrl({ viewportWidth: 1440, webp: false })).toBe('/wallpaper-v2-1920.jpg');
  });
});

describe('isDefaultWallpaper 存量识别', () => {
  it('旧地址 /wallpaper.jpg 算默认壁纸（恢复时映射变体，不拉原图）', () => {
    expect(isDefaultWallpaper({ id: 'local-space', imageUrl: '/wallpaper.jpg' })).toBe(true);
    expect(isDefaultWallpaper({ imageUrl: '/wallpaper.jpg' })).toBe(true);
  });
  it('变体地址算默认壁纸', () => {
    expect(isDefaultWallpaper({ imageUrl: '/wallpaper-v2-1280.webp' })).toBe(true);
    expect(isDefaultWallpaper({ imageUrl: '/wallpaper-v2-1920.jpg' })).toBe(true);
  });
  it('Bing/纯色/空不算', () => {
    expect(isDefaultWallpaper({ id: 'bing:20270102', imageUrl: 'https://example.com/a.jpg' })).toBe(false);
    expect(isDefaultWallpaper({ id: 'solid-white', color: '#FFFFFF' })).toBe(false);
    expect(isDefaultWallpaper(null)).toBe(false);
  });
});
