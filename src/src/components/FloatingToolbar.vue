<template>
  <div
    class="floating-bar-root floating-toolbar fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] right-[calc(1.5rem+env(safe-area-inset-right))] z-[80] flex items-center gap-2"
    :class="{ 'floating-bar-hidden': barHidden }"
  >
    <button
      type="button"
      data-refresh-button
      class="float-glass-btn inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200/60 bg-white/80 text-slate-700 shadow-lg backdrop-blur-md transition hover:bg-slate-50 active:scale-95 disabled:opacity-70 dark:border-slate-700/60 dark:bg-slate-900/80 dark:text-slate-200 motion-interactive"
      :aria-label="lang === 'zh' ? '刷新页面' : 'Refresh page'"
      :title="lang === 'zh' ? '刷新页面' : 'Refresh page'"
      :disabled="refreshing"
      @click="refreshPage"
    >
      <IconRefresh class="h-[18px] w-[18px] text-ios-blue" :class="{ 'refresh-spin': refreshing }" />
    </button>
    <div class="relative">
      <button
        type="button"
        class="float-glass-btn inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200/60 bg-white/80 px-3.5 text-xs font-semibold text-slate-700 shadow-lg backdrop-blur-md transition hover:bg-slate-50 dark:border-slate-700/60 dark:bg-slate-900/80 dark:text-slate-200 motion-interactive"
        :aria-expanded="tierOpen"
        :title="t('glassTierTitle')" data-no-translate
        @click="tierOpen = !tierOpen"
      >
        <IconSparkles class="h-4 w-4 text-ios-blue" />
        <span class="hidden min-[420px]:inline">{{ t('glass') }}·{{ tierLabel }}</span><span class="min-[420px]:hidden">{{ t('glass') }}·{{ tierNames[tierCurrent] }}</span>
      </button>
      <div v-if="tierOpen" data-no-translate class="liquid-glass tier-menu absolute bottom-full right-0 mb-2 w-52 max-w-[calc(100vw-1.5rem)] p-2 flex flex-col gap-1">
        <button v-for="opt in tierOptions" :key="opt.value" type="button"
          class="flex items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold text-left motion-interactive"
          :class="tierManual === opt.value ? 'bg-ios-blue text-white' : 'text-slate-700 dark:text-slate-200 hover:bg-white/50 dark:hover:bg-white/10'"
          @click="chooseTier(opt.value)">
          <span>{{ opt.label }}</span>
          <span v-if="opt.value === 'auto'" class="opacity-70">{{ t('glassCurrent') }}{{ lang === 'zh' ? '' : ' ' }}{{ tierNames[tierCurrent] }}</span>
        </button>
        <p class="px-3 pb-1 text-[0.625rem] leading-relaxed whitespace-pre-line text-slate-500 dark:text-zinc-400">{{ t('glassTierHint') }}</p>
      </div>
    </div>
    <button
      type="button"
      class="float-glass-btn inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200/60 bg-white/80 px-3.5 text-xs font-semibold text-slate-700 shadow-lg backdrop-blur-md transition hover:bg-slate-50 dark:border-slate-700/60 dark:bg-slate-900/80 dark:text-slate-200 motion-interactive"
      @click="feedbackOpen = true"
    >
      <IconMessageCircle class="h-4 w-4 text-ios-blue" />
      <span class="hidden sm:inline">反馈</span>
    </button>
    <button
      type="button"
      class="float-glass-btn inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200/60 bg-white/80 px-3.5 text-xs font-semibold text-slate-700 shadow-lg backdrop-blur-md transition hover:bg-slate-50 dark:border-slate-700/60 dark:bg-slate-900/80 dark:text-slate-200 motion-interactive"
      @click="donateOpen = true"
    >
      <IconCoffee class="h-4 w-4 text-orange-500" />
      <span class="hidden sm:inline">赞赏支持</span>
    </button>
  </div>

  <FeedbackModal v-model:open="feedbackOpen" @submitted="showToast('反馈已成功发送至管理员邮箱！感谢你的支持。')" @copied="showToast('邮箱已复制到剪贴板')" />
  <DonateModal v-model:open="donateOpen" />

  <Teleport to="body">
    <Transition name="floating-toast">
      <div v-if="toastMessage" class="fixed right-4 top-[calc(4.5rem+env(safe-area-inset-top))] z-[9999] max-w-[min(92vw,360px)] rounded-2xl border border-emerald-300/50 bg-white/95 px-4 py-3 text-sm text-emerald-700 shadow-2xl shadow-slate-900/25 backdrop-blur-md dark:border-emerald-400/30 dark:bg-slate-950/95 dark:text-emerald-200">
        <div class="flex items-center gap-2">
          <IconCheck class="h-4 w-4 shrink-0" />
          <span>{{ toastMessage }}</span>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { computed, onUnmounted, ref } from 'vue';
import { IconCheck, IconCoffee, IconMessageCircle, IconRefresh, IconSparkles } from '@tabler/icons-vue';
import { getGlassTierState, setManualTier } from '../lib/glassTier';
import FeedbackModal from './FeedbackModal.vue';
import DonateModal from './DonateModal.vue';
import { useHideOnScroll } from '../composables/useHideOnScroll';
import { lang, t } from '../lib/i18n';

const { hidden: scrollHidden } = useHideOnScroll();

const refreshing = ref(false);
function refreshPage() {
  if (refreshing.value) return;
  refreshing.value = true;
  window.setTimeout(() => window.location.reload(), 350);
}

// 任一模态框打开时不隐藏
const feedbackOpen = ref(false);
// 液体玻璃档位手动切换：自动/省电/标准/增强，持久化，立即生效
const tierNames = computed(() => [t('glassEco'), t('glassStandard'), t('glassEnhanced')]);
const tierOptions = computed(() => [
  { value: 'auto', label: t('glassAuto') },
  { value: '0', label: t('glassEco') },
  { value: '1', label: t('glassStandard') },
  { value: '2', label: t('glassEnhanced') },
]);
const tierOpen = ref(false);
const tierManual = ref(getGlassTierState().manual);
const tierCurrent = ref(getGlassTierState().tier);
const tierLabel = computed(() => (tierManual.value === 'auto' ? `${t('glassAuto')}${lang.value === 'zh' ? '' : ' '}${tierNames.value[tierCurrent.value]}` : tierNames.value[tierCurrent.value]));
function syncTier(e) { tierManual.value = e.detail.manual; tierCurrent.value = e.detail.tier; }
window.addEventListener('prohub:glass-tier', syncTier);
onUnmounted(() => window.removeEventListener('prohub:glass-tier', syncTier));
function chooseTier(value) {
  const next = setManualTier(value);
  tierManual.value = next.manual; tierCurrent.value = next.tier;
  tierOpen.value = false;
}
const donateOpen = ref(false);
const barHidden = computed(() => scrollHidden.value && !feedbackOpen.value && !donateOpen.value);

const toastMessage = ref('');
let toastTimer = null;

function showToast(message) {
  toastMessage.value = message;
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastMessage.value = '';
    toastTimer = null;
  }, 2600);
}

onUnmounted(() => {
  if (toastTimer) window.clearTimeout(toastTimer);
});
</script>

<style scoped>
/* 与顶栏一致的下滑隐藏动画（340ms cubic-bezier），向下滑出视口底部 + 渐隐更柔和 */
.floating-bar-root {
  transition: transform 340ms cubic-bezier(0.16, 1, 0.3, 1), opacity 260ms ease;
}

.floating-bar-hidden {
  transform: translateY(calc(100% + 1.5rem + env(safe-area-inset-bottom)));
  opacity: 0;
  pointer-events: none;
}

@media (prefers-reduced-motion: reduce) {
  .floating-bar-root {
    transition: none;
  }
}

.refresh-spin { animation: refresh-spin 0.6s cubic-bezier(0.4, 0, 0.2, 1); }
@keyframes refresh-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

.floating-toast-enter-active,
.floating-toast-leave-active {
  transition: opacity 240ms cubic-bezier(0.16,1,0.3,1), transform 320ms cubic-bezier(0.34,1.35,0.64,1);
}

.floating-toast-enter-from,
.floating-toast-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}
</style>
