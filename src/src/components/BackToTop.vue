<template>
  <Transition name="back-to-top">
    <button
      v-show="visible"
      type="button"
      class="back-to-top-btn fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom))] right-[calc(0.75rem+env(safe-area-inset-right))] z-40 flex h-9 w-9 items-center justify-center rounded-full liquid-glass text-slate-600 shadow-md motion-interactive will-change-transform hover:text-slate-950 hover:shadow-lg active:scale-95 dark:text-white/80 dark:hover:text-white sm:bottom-[calc(5.25rem+env(safe-area-inset-bottom))] sm:right-[calc(1.5rem+env(safe-area-inset-right))] sm:h-10 sm:w-10"
      title="回到顶部"
      aria-label="回到顶部"
      @click="scrollToTop"
    >
      <IconArrowUp class="h-4 w-4" />
    </button>
  </Transition>
</template>

<script setup>
import { onMounted, onUnmounted, ref } from 'vue';
import { IconArrowUp } from '@tabler/icons-vue';

const SCROLL_THRESHOLD = 300;
const visible = ref(false);
let animationFrameId = null;

function getScrollTop() {
  const scrollingElement = document.scrollingElement;
  return Math.max(
    window.scrollY || 0,
    scrollingElement?.scrollTop || 0,
    document.documentElement.scrollTop || 0,
    document.body.scrollTop || 0,
  );
}

function updateVisibility() {
  const nextVisible = getScrollTop() > SCROLL_THRESHOLD;
  if (visible.value !== nextVisible) visible.value = nextVisible;
}

function scheduleVisibilityUpdate() {
  if (animationFrameId !== null) return;
  animationFrameId = window.requestAnimationFrame(() => {
    animationFrameId = null;
    updateVisibility();
  });
}

function scrollToTop() {
  const scrollingElement = document.scrollingElement;
  if (scrollingElement) {
    scrollingElement.scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

onMounted(() => {
  updateVisibility();
  window.addEventListener('scroll', scheduleVisibilityUpdate, { passive: true });
  document.addEventListener('scroll', scheduleVisibilityUpdate, { passive: true, capture: true });
});

onUnmounted(() => {
  window.removeEventListener('scroll', scheduleVisibilityUpdate);
  document.removeEventListener('scroll', scheduleVisibilityUpdate, true);
  if (animationFrameId !== null) window.cancelAnimationFrame(animationFrameId);
  animationFrameId = null;
});
</script>

<style scoped>
.back-to-top-enter-active,
.back-to-top-leave-active {
  transition: opacity 220ms cubic-bezier(0.16,1,0.3,1), transform 300ms cubic-bezier(0.34,1.35,0.64,1);
}

.back-to-top-enter-from,
.back-to-top-leave-to {
  opacity: 0;
  transform: translateY(8px) scale(0.92);
}
</style>
