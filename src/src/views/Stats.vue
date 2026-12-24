<template>
  <div class="theme-page max-w-3xl mx-auto px-4 sm:px-6 py-8">
    <div class="liquid-glass p-5 sm:p-6">
      <h1 class="text-xl font-bold text-slate-900 dark:text-white text-glass">工具使用统计</h1>
      <p class="mt-1 text-[0.8125rem] text-slate-500 dark:text-zinc-400">
        自 {{ data.since || '—' }} 起累计打开 {{ data.total || 0 }} 次 · 只记次数，不记个人信息
      </p>
      <p v-if="error" class="mt-4 text-sm text-ios-orange">{{ error }}</p>
      <div v-else class="mt-5 space-y-2">
        <div v-for="tool in rows" :key="tool.id" class="flex items-center gap-3">
          <span class="w-40 shrink-0 truncate text-[0.8125rem] text-slate-700 dark:text-zinc-200">{{ tool.title }}</span>
          <div class="h-4 flex-1 overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
            <div class="h-full rounded-full bg-ios-blue" :style="{ width: barWidth(tool.count) }"></div>
          </div>
          <span class="w-16 shrink-0 text-right font-mono text-[0.8125rem] text-slate-600 dark:text-zinc-300">
            {{ tool.count }}<span v-if="tool.today" class="text-zinc-400"> (+{{ tool.today }})</span>
          </span>
        </div>
        <p v-if="!rows.length" class="py-8 text-center text-sm text-zinc-500">还没有数据，有人打开工具页后这里会出现</p>
      </div>
      <p class="mt-5 text-[0.6875rem] text-zinc-500">括号内为今日次数 · 原始数据：/api/stats</p>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { tools } from '../config/tools';

const data = ref({ total: 0, tools: [], daily: {} });
const error = ref('');
const titleOf = (id) => tools.find((t) => t.id === id)?.title || id;
const rows = computed(() => {
  const today = new Date().toISOString().slice(0, 10);
  const todayMap = data.value.daily?.[today] || {};
  const seen = new Set((data.value.tools || []).map((t) => t.id));
  const all = [...(data.value.tools || [])];
  for (const t of tools) if (!seen.has(t.id)) all.push({ id: t.id, count: 0 });
  return all
    .map((t) => ({ ...t, title: titleOf(t.id), today: todayMap[t.id] || 0 }))
    .sort((a, b) => b.count - a.count);
});
const max = computed(() => Math.max(1, ...rows.value.map((r) => r.count)));
const barWidth = (count) => `${Math.round((count / max.value) * 100)}%`;

onMounted(async () => {
  try {
    const res = await fetch('/api/stats');
    if (!res.ok) throw new Error('stats');
    data.value = await res.json();
  } catch {
    error.value = '统计数据加载失败，稍后再试';
  }
});
</script>
