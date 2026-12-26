<template>
  <div class="theme-page max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="文本 Diff 对比" />
    <div class="liquid-glass p-5 sm:p-6 space-y-4">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
            <IconGitCompare class="w-4 h-4 text-ios-blue" /> 纯前端 · 逐行对比
          </div>
          <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">文本 Diff 对比</h1>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <label class="flex items-center gap-1.5 text-[0.8125rem] text-zinc-300 cursor-pointer select-none">
            <input type="checkbox" class="w-4 h-4 accent-[#007AFF]" v-model="ignoreWhitespace" /> 忽略空白
          </label>
          <label class="flex items-center gap-1.5 text-[0.8125rem] text-zinc-300 cursor-pointer select-none">
            <input type="checkbox" class="w-4 h-4 accent-[#007AFF]" v-model="ignoreCase" /> 忽略大小写
          </label>
          <button type="button" class="px-4 py-2 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition" @click="swap">交换左右</button>
          <button type="button" class="px-4 py-2 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition" @click="left = ''; right = ''">清空</button>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <label class="block text-[0.8125rem] font-medium text-zinc-300 mb-2">原文</label>
          <textarea v-model="left" rows="10" spellcheck="false"
            class="w-full px-4 py-3.5 rounded-[18px] liquid-glass-inset text-zinc-100 placeholder:text-zinc-500 outline-none resize-y font-mono text-[0.8125rem] leading-relaxed"
            placeholder="粘贴原文…"></textarea>
        </div>
        <div>
          <label class="block text-[0.8125rem] font-medium text-zinc-300 mb-2">新文</label>
          <textarea v-model="right" rows="10" spellcheck="false"
            class="w-full px-4 py-3.5 rounded-[18px] liquid-glass-inset text-zinc-100 placeholder:text-zinc-500 outline-none resize-y font-mono text-[0.8125rem] leading-relaxed"
            placeholder="粘贴新文…"></textarea>
        </div>
      </div>

      <template v-if="left || right">
        <p class="text-[0.875rem] text-zinc-400">
          <span class="text-ios-green">+{{ stats.add }} 行新增</span>
          <span class="mx-2 text-zinc-600">|</span>
          <span class="text-ios-red">−{{ stats.del }} 行删除</span>
          <span class="mx-2 text-zinc-600">|</span>
          {{ stats.same }} 行相同
        </p>
        <p v-if="degraded" class="text-[0.875rem] text-ios-orange">文本过大，已切换粗略对比（只判断行是否存在，不保证顺序与重复行计数准确）。</p>
        <div class="rounded-[18px] liquid-glass-inset overflow-auto max-h-[55vh] font-mono text-[0.8125rem] leading-relaxed">
          <div v-for="(row, i) in rows" :key="i" class="flex"
            :class="row.type === 'add' ? 'bg-ios-green/10' : row.type === 'del' ? 'bg-ios-red/10' : ''">
            <span class="w-10 shrink-0 text-right pr-2 py-0.5 text-zinc-600 select-none">{{ row.oldNo || '' }}</span>
            <span class="w-10 shrink-0 text-right pr-2 py-0.5 text-zinc-600 select-none">{{ row.newNo || '' }}</span>
            <span class="w-5 shrink-0 text-center py-0.5 select-none"
              :class="row.type === 'add' ? 'text-ios-green' : row.type === 'del' ? 'text-ios-red' : 'text-zinc-600'">
              {{ row.type === 'add' ? '+' : row.type === 'del' ? '−' : ' ' }}
            </span>
            <span class="flex-1 min-w-0 py-0.5 pr-3 whitespace-pre-wrap break-all"
              :class="row.type === 'same' ? 'text-zinc-400' : 'text-zinc-100'">{{ row.text || ' ' }}</span>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { IconGitCompare } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';

const left = ref('');
const right = ref('');
const ignoreWhitespace = ref(false);
const ignoreCase = ref(false);
function swap() { [left.value, right.value] = [right.value, left.value]; }

const splitLines = (v) => (v ? v.replace(/\r\n|\r/g, '\n').replace(/\n$/, '').split('\n') : []);
const lineKey = (t) => {
  let k = t;
  if (ignoreWhitespace.value) k = k.trim().replace(/\s+/g, ' ');
  if (ignoreCase.value) k = k.toLowerCase();
  return k;
};
const degraded = computed(() => splitLines(left.value).length * splitLines(right.value).length > 400000);

// LCS 逐行 diff（行数过大时退化为简单对比，避免卡死）
const rows = computed(() => {
  const a = splitLines(left.value);
  const b = splitLines(right.value);
  const ka = a.map(lineKey);
  const kb = b.map(lineKey);
  if (a.length * b.length > 400000) {
    const setB = new Set(kb);
    const setA = new Set(ka);
    return [
      ...a.map((t, i) => ({ type: setB.has(ka[i]) ? 'same' : 'del', text: t, oldNo: i + 1 })),
      ...b.map((t, j) => ({ t, j })).filter(({ j }) => !setA.has(kb[j])).map(({ t, j }) => ({ type: 'add', text: t, newNo: j + 1 })),
    ];
  }
  const dp = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      dp[i][j] = ka[i] === kb[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out = [];
  let i = 0, j = 0;
  while (i < a.length && j < b.length) {
    if (ka[i] === kb[j]) { out.push({ type: 'same', text: a[i], oldNo: i + 1, newNo: j + 1 }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push({ type: 'del', text: a[i], oldNo: i + 1 }); i++; }
    else { out.push({ type: 'add', text: b[j], newNo: j + 1 }); j++; }
  }
  while (i < a.length) { out.push({ type: 'del', text: a[i], oldNo: i + 1 }); i++; }
  while (j < b.length) { out.push({ type: 'add', text: b[j], newNo: j + 1 }); j++; }
  return out;
});
const stats = computed(() => ({
  add: rows.value.filter((r) => r.type === 'add').length,
  del: rows.value.filter((r) => r.type === 'del').length,
  same: rows.value.filter((r) => r.type === 'same').length,
}));
</script>
