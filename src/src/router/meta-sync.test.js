import { describe, it, expect, beforeAll } from 'vitest';

// 路由切换时 og/canonical 必须同步成当前工具页的（微信/QQ 内转发卡片靠这个）
describe('router share meta sync', () => {
  let router;
  beforeAll(async () => {
    localStorage.setItem('prohub-notrack', '1');
    document.head.innerHTML = `
      <link rel="canonical" href="https://prohub.paynehe.me/" />
      <meta property="og:title" content="proHub - 全能在线工具箱" />
      <meta property="og:description" content="首页描述" />
      <meta property="og:url" content="https://prohub.paynehe.me/" />
      <meta property="og:image" content="https://prohub.paynehe.me/wallpaper-v2-1920.jpg" />
      <meta name="description" content="首页描述" />
      <meta name="keywords" content="工具箱" />`;
    router = (await import('./index.js')).default;
  });

  const meta = (sel) => document.querySelector(sel)?.getAttribute('content');

  it('工具页 og/canonical 指向自身与专属图', async () => {
    await router.push('/tools/face-blur');
    expect(meta('meta[property="og:title"]')).toContain('人脸自动打码');
    expect(meta('meta[property="og:description"]')).toContain('人脸自动打码');
    expect(meta('meta[property="og:url"]')).toBe('https://prohub.paynehe.me/tools/face-blur');
    expect(meta('meta[property="og:image"]')).toBe('https://prohub.paynehe.me/og/face-blur.png');
    expect(meta('meta[name="twitter:image"]')).toBe('https://prohub.paynehe.me/og/face-blur.png');
    expect(document.querySelector('link[rel="canonical"]').getAttribute('href'))
      .toBe('https://prohub.paynehe.me/tools/face-blur');
  });

  it('新工具 spreadsheet/chart 有专属 og 图', async () => {
    await router.push('/tools/spreadsheet');
    expect(meta('meta[property="og:image"]')).toBe('https://prohub.paynehe.me/og/spreadsheet.png');
    await router.push('/tools/chart');
    expect(meta('meta[property="og:image"]')).toBe('https://prohub.paynehe.me/og/chart.png');
  });

  it('剪贴板房间页 canonical 指回 /clipboard 不带房间号', async () => {
    await router.push('/clipboard/ABC123');
    expect(document.querySelector('link[rel="canonical"]').getAttribute('href'))
      .toBe('https://prohub.paynehe.me/clipboard');
    expect(meta('meta[property="og:image"]')).toBe('https://prohub.paynehe.me/og/clipboard.png');
  });

  it('回首页恢复通用卡', async () => {
    await router.push('/');
    expect(meta('meta[property="og:image"]')).toBe('https://prohub.paynehe.me/wallpaper-v2-1920.jpg');
    expect(document.querySelector('link[rel="canonical"]').getAttribute('href'))
      .toBe('https://prohub.paynehe.me/');
  });
});
