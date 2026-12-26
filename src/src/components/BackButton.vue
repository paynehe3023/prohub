<template>
  <button
    type="button"
    class="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-900/5 hover:text-slate-900 active:scale-95 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
    aria-label="回到上一级"
    @click="goBack"
  >
    <IconArrowLeft class="h-4 w-4" />
    返回
  </button>
</template>

<script setup>
import { useRouter } from 'vue-router';
import { IconArrowLeft } from '@tabler/icons-vue';

const router = useRouter();

function goBack() {
  if (window.history.state?.back) {
    router.back();
    return;
  }
  router.push({ name: 'Home' });
}
</script>
