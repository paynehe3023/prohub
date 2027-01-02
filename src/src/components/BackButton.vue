<template>
  <button
    type="button"
    class="glass-press liquid-glass-inset inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-slate-700 dark:text-slate-300"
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
