import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

/**
 * 滚动跟手渐隐（AppHeader 顶栏 + 面包屑 + 底部浮动按钮 共用）
 * - progress 0→1 随滚动距离线性变化：向下滚 range 像素完全隐藏，向上滚同样距离完全显示
 * - 停在哪淡到哪，不做二段式跳变；方向反转立即跟随
 * - 距顶部 < topOffset：progress 强制 0（常显）
 * - idleTimeout > 0 时静置超时自动隐藏（浮动按钮用）；0 表示不静置隐藏
 * - hidden 为 progress>=1 的布尔兼容层
 * 仅移动端/触屏生效，电脑端常显。
 */
function isTouchPrimaryDevice() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(pointer: coarse)').matches;
}

export function useHideOnScroll(options = {}) {
  const { topOffset = 72, range = 48, idleTimeout = 5000 } = options;
  const progress = ref(0);
  const hidden = computed(() => progress.value >= 1);
  let enabled = false;
  let lastScrollY = 0;
  let rafId = 0;
  let idleTimer = 0;
  let acc = 0;

  function clearIdleTimer() {
    if (idleTimer) { window.clearTimeout(idleTimer); idleTimer = 0; }
  }
  function resetIdleTimer() {
    clearIdleTimer();
    if (!idleTimeout) return;
    idleTimer = window.setTimeout(() => {
      if (window.scrollY >= topOffset) { acc = range; progress.value = 1; }
    }, idleTimeout);
  }
  function handleScroll() {
    if (!enabled || rafId) return;
    rafId = window.requestAnimationFrame(() => {
      rafId = 0;
      const currentY = window.scrollY;
      const delta = currentY - lastScrollY;
      lastScrollY = currentY;
      acc = currentY < topOffset ? 0 : Math.min(range, Math.max(0, acc + delta));
      progress.value = acc / range;
      resetIdleTimer();
    });
  }
  function handleTouchStart() {
    if (!enabled) return;
    resetIdleTimer();
  }
  onMounted(() => {
    enabled = isTouchPrimaryDevice();
    if (!enabled) return;
    lastScrollY = window.scrollY;
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    resetIdleTimer();
  });
  onBeforeUnmount(() => {
    window.removeEventListener('scroll', handleScroll);
    window.removeEventListener('touchstart', handleTouchStart);
    if (rafId) window.cancelAnimationFrame(rafId);
    clearIdleTimer();
  });
  return { hidden, progress };
}
