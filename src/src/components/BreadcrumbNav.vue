<template>
  <div class="breadcrumb-bar sticky top-[4.25rem] z-40 -mx-1 mb-3 flex flex-wrap items-center justify-between gap-3 rounded-full px-2 py-1.5 liquid-glass" :style="barStyle">
    <BackButton />
    <nav class="flex min-w-0 items-center gap-1.5 text-[0.8125rem] tracking-[-0.01em] text-slate-700 dark:text-zinc-200 text-glass-sm">
      <router-link to="/" class="shrink-0 transition-colors hover:text-slate-950 dark:hover:text-white">首页</router-link>
      <IconChevronRight class="h-3.5 w-3.5 shrink-0" />
      <span class="truncate font-medium text-slate-900 dark:text-white">{{ label }}</span>
    </nav>
  </div>
</template>

<script setup lang="ts">
import { IconChevronRight } from '@tabler/icons-vue';
import BackButton from './BackButton.vue';
import { useHideOnScroll } from '../composables/useHideOnScroll';
const { progress } = useHideOnScroll({ idleTimeout: 0 });
import { computed } from 'vue';
const barStyle = computed(() => ({
  opacity: 1 - progress.value,
  transform: `translateY(${-progress.value * 160}%)`,
  pointerEvents: progress.value > 0.5 ? 'none' : 'auto',
}));
defineProps<{ label: string }>();
</script>

