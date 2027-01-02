<template>
  <!-- 安卓/桌面 Chrome：捕获到安装事件才显示按钮，不弹窗骚扰 -->
  <button
    v-if="canPromptInstall"
    type="button"
    data-pwa-install
    class="glass-press hero-glass-btn inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/25 px-5 sm:px-6 py-3 whitespace-nowrap text-sm font-semibold hero-text backdrop-blur-md transition-colors hover:bg-black/40 active:scale-95"
    @click="onInstall"
  >
    <IconDeviceMobile class="w-4 h-4" /> {{ t('installApp') }}
  </button>
  <!-- iOS Safari：无自动安装，给图文引导；关闭后记住不再提示 -->
  <template v-else-if="showIosGuide">
    <button
      type="button"
      data-pwa-ios-guide
      class="glass-press hero-glass-btn inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/25 px-5 sm:px-6 py-3 whitespace-nowrap text-sm font-semibold hero-text backdrop-blur-md transition-colors hover:bg-black/40 active:scale-95"
      @click="guideOpen = true"
    >
      <IconDeviceMobile class="w-4 h-4" /> {{ t('installApp') }}
    </button>
    <Teleport to="body">
      <div
        v-if="guideOpen"
        data-modal-overlay
        class="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/40 p-4 dark:bg-black/60"
        role="presentation"
        @click.self="guideOpen = false"
      >
        <section
          class="liquid-glass w-full max-w-md text-slate-900 dark:text-white"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          :style="{ marginBottom: 'env(safe-area-inset-bottom)' }"
        >
          <div class="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5 dark:border-white/10">
            <h2 id="pwa-guide-title" class="text-lg font-semibold">{{ t('iosGuideTitle') }}</h2>
            <button type="button" class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full liquid-glass-inset text-slate-500 active:scale-95" aria-label="关闭" @click="guideOpen = false">
              <IconX class="h-4 w-4" />
            </button>
          </div>
          <ol class="space-y-4 px-6 py-5 text-sm leading-6 text-slate-600 dark:text-zinc-300">
            <li class="flex items-start gap-3">
              <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ios-blue text-xs font-bold text-white">1</span>
              <span>{{ t('iosGuideStep1') }} <IconShare2 class="inline h-4 w-4 align-[-2px] text-ios-blue" /></span>
            </li>
            <li class="flex items-start gap-3">
              <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ios-blue text-xs font-bold text-white">2</span>
              <span>{{ t('iosGuideStep2') }} <IconSquarePlus class="inline h-4 w-4 align-[-2px] text-ios-blue" /></span>
            </li>
            <li class="flex items-start gap-3">
              <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ios-blue text-xs font-bold text-white">3</span>
              <span>{{ t('iosGuideStep3') }}</span>
            </li>
          </ol>
          <div class="flex gap-3 border-t border-slate-200 px-6 py-4 dark:border-white/10">
            <button type="button" class="flex-1 rounded-xl bg-ios-blue px-4 py-3 text-sm font-semibold text-white active:scale-[0.98]" @click="guideOpen = false">
              {{ t('iosGuideDone') }}
            </button>
            <button type="button" class="rounded-xl liquid-glass-inset px-4 py-3 text-sm font-medium text-slate-500 dark:text-zinc-300 active:scale-[0.98]" @click="dismissForever">
              {{ t('iosGuideNever') }}
            </button>
          </div>
        </section>
      </div>
    </Teleport>
  </template>
</template>

<script setup>
import { computed, ref } from 'vue';
import { IconDeviceMobile, IconShare2, IconSquarePlus, IconX } from '@tabler/icons-vue';
import { installPromptEvent, isInstalled, promptInstall, detectIosSafari } from '../lib/pwa';
import { t } from '../lib/i18n';

const DISMISS_KEY = 'prohub-pwa-ios-guide-dismissed';
const dismissed = ref((() => { try { return localStorage.getItem(DISMISS_KEY) === '1'; } catch { return false; } })());
const guideOpen = ref(false);

const canPromptInstall = computed(() => Boolean(installPromptEvent.value) && !isInstalled.value);
const showIosGuide = computed(() => !isInstalled.value && !dismissed.value && detectIosSafari());

async function onInstall() {
  await promptInstall();
}

function dismissForever() {
  dismissed.value = true;
  guideOpen.value = false;
  try { localStorage.setItem(DISMISS_KEY, '1'); } catch {}
}
</script>
