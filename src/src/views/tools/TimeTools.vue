<template>
  <div class="theme-page max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="时间戳与 Cron" />
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <section class="liquid-glass p-5 sm:p-6 space-y-5">
        <div>
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
            <IconClock class="w-4 h-4 text-ios-blue" /> 纯前端 · 即时换算
          </div>
          <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">时间戳换算</h1>
        </div>

        <div class="rounded-[16px] liquid-glass-inset p-4 space-y-1">
          <p class="text-[0.75rem] text-zinc-500">当前时间</p>
          <p class="text-lg font-semibold text-white">{{ nowText }}</p>
          <p class="text-[0.875rem] text-zinc-300">秒：<span class="font-mono">{{ nowSec }}</span>
            <button type="button" class="ml-2 text-ios-blue" @click="copy(String(nowSec))">复制</button></p>
          <p class="text-[0.875rem] text-zinc-300">毫秒：<span class="font-mono">{{ nowMs }}</span>
            <button type="button" class="ml-2 text-ios-blue" @click="copy(String(nowMs))">复制</button></p>
        </div>

        <div class="space-y-2">
          <label class="block text-[0.8125rem] font-medium text-zinc-300 text-glass-sm">时间戳 → 日期（自动识别秒/毫秒）</label>
          <input v-model="tsInput" inputmode="numeric" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono"
            placeholder="例如 1797525098" />
          <p v-if="tsResult" class="text-[0.875rem] text-zinc-200">{{ tsResult }}</p>
          <p v-else-if="tsInput" class="text-[0.875rem] text-ios-red">不是有效的时间戳</p>
        </div>

        <div class="space-y-2">
          <label class="block text-[0.8125rem] font-medium text-zinc-300 text-glass-sm">日期时间 → 时间戳</label>
          <input v-model="dtInput" type="datetime-local" step="1" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white outline-none" />
          <p v-if="dtResult" class="text-[0.875rem] text-zinc-200">
            秒：<span class="font-mono">{{ dtResult.sec }}</span>
            <button type="button" class="ml-2 text-ios-blue" @click="copy(String(dtResult.sec))">复制</button>
            <span class="mx-2 text-zinc-600">|</span>
            毫秒：<span class="font-mono">{{ dtResult.ms }}</span>
            <button type="button" class="ml-2 text-ios-blue" @click="copy(String(dtResult.ms))">复制</button>
          </p>
        </div>
        <p v-if="copied==='ok'" class="text-[0.8125rem] text-ios-green">已复制</p><p v-if="copied==='fail'" class="text-[0.8125rem] text-red-400">复制失败，请手动选中复制</p>
      </section>

      <section class="liquid-glass p-5 sm:p-6 space-y-5">
        <div>
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
            <IconCalendarClock class="w-4 h-4 text-ios-blue" /> 五段式 Cron
          </div>
          <h2 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">Cron 表达式解析</h2>
          <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">格式：分 时 日 月 周。支持 * 、*/n 、a-b 、a,b 与周日 0/7。</p>
        </div>
        <input v-model="cron" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono"
          placeholder="例如 0 9 * * 1-5" />
        <div class="flex flex-wrap gap-2">
          <button v-for="p in presets" :key="p.expr" type="button" @click="cron = p.expr"
            class="px-3 py-1.5 rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-300 hover:text-white transition">
            {{ p.label }}
          </button>
        </div>
        <p v-if="cronError" class="text-[0.875rem] text-ios-red">{{ cronError }}</p>
        <div v-else-if="cronRuns.length" class="space-y-2">
          <p class="text-[0.8125rem] font-medium text-zinc-300">接下来 5 次执行（本地时区）</p>
          <ul class="space-y-1.5">
            <li v-for="(r, i) in cronRuns" :key="i" class="px-4 py-2.5 rounded-[14px] liquid-glass-inset text-[0.875rem] text-zinc-200 font-mono">{{ r }}</li>
          </ul>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { copyText } from '../../lib/clipboard-copy';
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { IconClock, IconCalendarClock } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';

const nowMs = ref(Date.now());
let timer;
onMounted(() => { timer = setInterval(() => { nowMs.value = Date.now(); }, 500); });
onUnmounted(() => clearInterval(timer));
const nowSec = computed(() => Math.floor(nowMs.value / 1000));
const fmt = (d) => d.toLocaleString('zh-CN', { hour12: false });
const nowText = computed(() => fmt(new Date(nowMs.value)));

const copied = ref('');
async function copy(t) {
  copied.value = (await copyText(t)) ? 'ok' : 'fail';
  
  setTimeout(() => { copied.value = ''; }, 1500);
}

const tsInput = ref('');
const tsResult = computed(() => {
  const v = tsInput.value.trim();
  if (!/^-?\d+$/.test(v)) return '';
  const n = Number(v);
  const ms = Math.abs(n) >= 1e12 ? n : n * 1000;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '';
  return `${fmt(d)}（本地） · ${d.toISOString()}（UTC）`;
});

const dtInput = ref('');
const dtResult = computed(() => {
  if (!dtInput.value) return null;
  const d = new Date(dtInput.value);
  if (Number.isNaN(d.getTime())) return null;
  return { sec: Math.floor(d.getTime() / 1000), ms: d.getTime() };
});

// ---- Cron ----
const cron = ref('0 9 * * 1-5');
const presets = [
  { label: '每分钟', expr: '* * * * *' },
  { label: '每小时整点', expr: '0 * * * *' },
  { label: '每天凌晨 3 点', expr: '0 3 * * *' },
  { label: '工作日 9 点', expr: '0 9 * * 1-5' },
  { label: '每月 1 号', expr: '0 0 1 * *' },
  { label: '每 15 分钟', expr: '*/15 * * * *' },
];

function parseField(text, min, max) {
  const values = new Set();
  for (const part of text.split(',')) {
    const [range, stepText] = part.split('/');
    const step = stepText ? Number(stepText) : 1;
    if (!Number.isInteger(step) || step < 1) throw new Error(`步长无效：${part}`);
    let lo, hi;
    if (range === '*') { lo = min; hi = max; }
    else if (/^\d+$/.test(range)) { lo = hi = Number(range); }
    else {
      const m = range.match(/^(\d+)-(\d+)$/);
      if (!m) throw new Error(`字段无效：${part}`);
      lo = Number(m[1]); hi = Number(m[2]);
    }
    if (lo < min || hi > max || lo > hi) throw new Error(`取值超出 ${min}-${max}：${part}`);
    for (let v = lo; v <= hi; v += step) values.add(v);
  }
  return values;
}

const cronParsed = computed(() => {
  try {
    const parts = cron.value.trim().split(/\s+/);
    if (parts.length !== 5) throw new Error('需要 5 段：分 时 日 月 周');
    const [minute, hour, dom, month, dow] = [
      parseField(parts[0], 0, 59), parseField(parts[1], 0, 23),
      parseField(parts[2], 1, 31), parseField(parts[3], 1, 12),
      parseField(parts[4], 0, 7),
    ];
    if (dow.has(7)) { dow.delete(7); dow.add(0); }
    return { minute, hour, dom, month, dow, domAny: parts[2] === '*', dowAny: parts[4] === '*', error: '' };
  } catch (e) {
    return { error: e.message };
  }
});
const cronError = computed(() => cronParsed.value.error || '');
const cronRuns = computed(() => {
  const p = cronParsed.value;
  if (p.error) return [];
  const runs = [];
  const d = new Date();
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() + 1);
  const limit = new Date(d.getTime() + 366 * 24 * 3600 * 1000);
  while (runs.length < 5 && d < limit) {
    const domOk = p.dom.has(d.getDate());
    const dowOk = p.dow.has(d.getDay());
    // 标准 cron：日与周都限定时取或
    const dayOk = p.domAny && p.dowAny ? true : p.domAny ? dowOk : p.dowAny ? domOk : (domOk || dowOk);
    if (p.minute.has(d.getMinutes()) && p.hour.has(d.getHours()) && p.month.has(d.getMonth() + 1) && dayOk) {
      runs.push(fmt(d));
    }
    d.setMinutes(d.getMinutes() + 1);
  }
  return runs;
});
</script>
