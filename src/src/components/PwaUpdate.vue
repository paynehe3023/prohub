<template>
  <div
    v-if="updateRegistration && !dismissed"
    data-pwa-update
    class="toast-pop fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-[90] mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-slate-200 bg-white/95 px-4 py-3 shadow-2xl shadow-slate-900/20 backdrop-blur-md dark:border-white/10 dark:bg-slate-900/95"
    role="status"
  >
    <IconRefresh class="h-5 w-5 shrink-0 text-ios-blue" />
    <p class="min-w-0 flex-1 text-sm font-medium text-slate-700 dark:text-zinc-200">{{ t('updateAvailable') }}</p>
    <button type="button" class="shrink-0 rounded-lg bg-ios-blue px-3.5 py-2 text-sm font-semibold text-white active:scale-95" @click="applyUpdate">
      {{ t('updateRefresh') }}
    </button>
    <button type="button" class="shrink-0 rounded-lg px-2.5 py-2 text-sm text-slate-400 active:scale-95" @click="dismissed = true">
      {{ t('updateLater') }}
    </button>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { IconRefresh } from '@tabler/icons-vue';
import { updateRegistration, applyUpdate } from '../lib/pwa';
import { t } from '../lib/i18n';

const dismissed = ref(false);
</script>
