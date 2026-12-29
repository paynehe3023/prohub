import { ref } from 'vue';

// PWA 安装与更新状态（单例，main.js 尽早初始化以捕获 beforeinstallprompt）
export const installPromptEvent = ref(null);
export const isInstalled = ref(false);
export const updateRegistration = ref(null);

export function detectStandalone(win = window) {
  return Boolean(
    win.matchMedia?.('(display-mode: standalone)').matches
    || win.navigator?.standalone === true,
  );
}

export function detectIos(nav = navigator) {
  const ua = nav.userAgent || '';
  // iPadOS 13+ 伪装成 Macintosh，用触控点数区分
  return /iPhone|iPad|iPod/i.test(ua)
    || (/Macintosh/i.test(ua) && (nav.maxTouchPoints || 0) > 1);
}

export function detectIosSafari(nav = navigator) {
  if (!detectIos(nav)) return false;
  const ua = nav.userAgent || '';
  // iOS 上的 Chrome/Firefox/Edge/微信等内置浏览器没有「添加到主屏幕」的标准路径
  return /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|MicroMessenger|QQBrowser/i.test(ua);
}

let initialized = false;
export function initPwa() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  isInstalled.value = detectStandalone();
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPromptEvent.value = event;
  });
  window.addEventListener('appinstalled', () => {
    installPromptEvent.value = null;
    isInstalled.value = true;
  });
  registerServiceWorker();
}

async function registerServiceWorker() {
  if (!import.meta.env.PROD) return;
  if (!('serviceWorker' in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
    // 已有等待中的新版（上次没点刷新）
    if (registration.waiting && navigator.serviceWorker.controller) {
      updateRegistration.value = registration;
    }
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        // 有旧 SW 控制页面时，新版装好 = 有更新可提示；首次安装不提示
        if (worker.state === 'installed' && navigator.serviceWorker.controller) {
          updateRegistration.value = registration;
        }
      });
    });
    // 长时间不关的页面也定期查更新
    window.setInterval(() => registration.update().catch(() => {}), 60 * 60 * 1000);
  } catch {
    // SW 注册失败不影响正常使用（仍是普通网页）
  }
}

export async function promptInstall() {
  const event = installPromptEvent.value;
  if (!event) return false;
  installPromptEvent.value = null;
  event.prompt();
  const choice = await event.userChoice.catch(() => null);
  return choice?.outcome === 'accepted';
}

export function applyUpdate() {
  const registration = updateRegistration.value;
  if (!registration?.waiting) {
    window.location.reload();
    return;
  }
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded) return;
    reloaded = true;
    window.location.reload();
  });
  registration.waiting.postMessage({ type: 'SKIP_WAITING' });
  // 兜底：3 秒还没切换就直接刷新（页面 network-first，本来就拿最新）
  window.setTimeout(() => {
    if (!reloaded) window.location.reload();
  }, 3000);
}
