// 默认壁纸响应式变体（性能审计 P0-1）：原 3840x2160 / 943KB 对所有访客下发，
// 占首访流量 71%。现按视口选 1920（桌面）/1280（移动），WebP 优先、JPEG 兜底；
// 文件名带版本 v2，服务端 immutable 长缓存（换图升版本号）。
// 生成脚本：src/scripts/generate-wallpaper-variants.py

export const DEFAULT_WALLPAPER_ID = 'local-space';
// 旧版默认壁纸地址：老访客 localStorage 里存的是它，恢复时要映射到变体，
// 不能再把 943KB 原图拉回来（原图已下线）。
export const LEGACY_WALLPAPER_URL = '/wallpaper.jpg';

const VARIANTS = {
  1920: { webp: '/wallpaper-v2-1920.webp', jpg: '/wallpaper-v2-1920.jpg' },
  1280: { webp: '/wallpaper-v2-1280.webp', jpg: '/wallpaper-v2-1280.jpg' },
};

// 按视口 CSS 宽度选档：<=820px（含手机横屏/小平板）用 1280，其余 1920。
// 壁纸还要压渐变罩+玻璃模糊，1280 在手机 DPR3 上 cover 裁剪后足够清晰；
// 桌面 1920 对 2K/4K 屏是轻微放大，罩层下看不出糊，换来体积降到原来的 1/6。
export function pickWallpaperUrl({ viewportWidth = 1920, webp = true } = {}) {
  const variant = viewportWidth <= 820 ? VARIANTS[1280] : VARIANTS[1920];
  return webp ? variant.webp : variant.jpg;
}

let webpSupport = null;
export function supportsWebp() {
  if (webpSupport !== null) return webpSupport;
  try {
    const canvas = document.createElement('canvas');
    webpSupport = canvas.toDataURL('image/webp').startsWith('data:image/webp');
  } catch {
    webpSupport = false;
  }
  return webpSupport;
}

export function defaultWallpaperUrl() {
  const width = typeof window !== 'undefined' ? window.innerWidth : 1920;
  return pickWallpaperUrl({ viewportWidth: width, webp: supportsWebp() });
}

// 存量背景是不是默认壁纸（旧地址或任一变体地址都算，id 优先）
export function isDefaultWallpaper(background) {
  if (!background) return false;
  if (background.id === DEFAULT_WALLPAPER_ID) return true;
  const url = background.imageUrl || '';
  return url === LEGACY_WALLPAPER_URL
    || Object.values(VARIANTS).some((v) => url === v.webp || url === v.jpg);
}
