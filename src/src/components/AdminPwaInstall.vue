<template>
  <!-- 后台独立轻应用安装引导：安卓/桌面捕获安装事件，iOS 给三步引导；已安装不显示 -->
  <button
    v-if="canPromptInstall"
    type="button"
    data-admin-pwa-install
    class="btn-ios btn-ios-glass"
    @click="onInstall"
  >
    安装管理应用
  </button>
  <template v-else-if="showIosGuide">
    <button type="button" data-admin-pwa-ios-guide class="btn-ios btn-ios-glass" @click="guideOpen = true">
      安装管理应用
    </button>
    <Teleport to="body">
      <div
        v-if="guideOpen"
        class="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/40 p-4"
        role="presentation"
        @click.self="guideOpen = false"
      >
        <section
          class="w-full max-w-md rounded-3xl bg-white text-slate-900 shadow-xl dark:bg-zinc-900 dark:text-white"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-pwa-guide-title"
          :style="{ marginBottom: 'env(safe-area-inset-bottom)' }"
        >
          <div class="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5 dark:border-white/10">
            <h2 id="admin-pwa-guide-title" class="text-lg font-semibold">把管理后台装到主屏幕</h2>
            <button type="button" class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 active:scale-95 dark:bg-white/10" aria-label="关闭" @click="guideOpen = false">
              <IconX class="h-4 w-4" />
            </button>
          </div>
          <ol class="space-y-4 px-6 py-5 text-sm leading-6 text-slate-600 dark:text-zinc-300">
            <li class="flex items-start gap-3">
              <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ios-blue text-xs font-bold text-white">1</span>
              <span>点 Safari 底部工具栏的「分享」按钮 <IconShare2 class="inline h-4 w-4 align-[-2px] text-ios-blue" /></span>
            </li>
            <li class="flex items-start gap-3">
              <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ios-blue text-xs font-bold text-white">2</span>
              <span>在菜单里选「添加到主屏幕」 <IconSquarePlus class="inline h-4 w-4 align-[-2px] text-ios-blue" /></span>
            </li>
            <li class="flex items-start gap-3">
              <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ios-blue text-xs font-bold text-white">3</span>
              <span>点右上角「添加」，桌面会出现深色「proHub管理」图标，点开直达管理后台。</span>
            </li>
          </ol>
          <div class="flex gap-3 border-t border-slate-200 px-6 py-4 dark:border-white/10">
            <button type="button" class="flex-1 rounded-xl bg-ios-blue px-4 py-3 text-sm font-semibold text-white active:scale-[0.98]" @click="guideOpen = false">
              知道了
            </button>
            <button type="button" class="rounded-xl bg-slate-100 px-4 py-3 text-sm font-medium text-slate-500 active:scale-[0.98] dark:bg-white/10 dark:text-zinc-300" @click="dismissForever">
              不再提示
            </button>
          </div>
        </section>
      </div>
    </Teleport>
  </template>
</template>

<script setup>
import { computed, ref } from 'vue';
import { IconShare2, IconSquarePlus, IconX } from '@tabler/icons-vue';
import { installPromptEvent, isInstalled, promptInstall, detectIosSafari } from '../lib/pwa';

const DISMISS_KEY = 'prohub-admin-pwa-ios-guide-dismissed';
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
