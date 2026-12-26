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
          <div class="flex items-center justify-between gap-2">
            <label class="block text-[0.8125rem] font-medium text-zinc-300 text-glass-sm">时间戳 → 日期</label>
            <div class="flex gap-1">
              <button v-for="m in [['auto', '自动'], ['sec', '秒'], ['ms', '毫秒']]" :key="m[0]" type="button" @click="tsUnit = m[0]"
                class="px-2.5 py-1 rounded-full text-[0.75rem] transition"
                :class="tsUnit === m[0] ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300'">{{ m[1] }}</button>
            </div>
          </div>
          <input v-model="tsInput" inputmode="numeric" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono"
            placeholder="例如 1797525098（秒）或 1797525098000（毫秒）" />
          <p v-if="tsResult" class="text-[0.875rem] text-zinc-200">{{ tsResult.text }}
            <button type="button" class="ml-2 text-ios-blue" @click="copy(tsResult.text)">复制</button></p>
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
          <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">格式：分 时 日 月 周。支持 * 、*/n 、a-b 、a,b、JAN/MON 英文名、@daily 等别名与周日 0/7。</p>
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
        <template v-else>
          <p v-if="cronDesc" class="text-[0.875rem] text-zinc-200">{{ cronDesc }}</p>
          <p v-if="!cronRuns.length" class="text-[0.875rem] text-ios-red">未来 5 年内无执行时间，表达式可能无解（如 2 月 30 日）或周期超过 5 年。</p>
        </template>
        <div v-if="!cronError && cronRuns.length" class="space-y-2">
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
const tsUnit = ref('auto'); // auto | sec | ms
const tsResult = computed(() => {
  const v = tsInput.value.trim();
  if (!/^-?\d+$/.test(v)) return null;
  const n = Number(v);
  // 自动识别按位数：12 位及以上按毫秒（覆盖 2001 年前的 12 位毫秒戳），10 位及以下按秒
  const digits = v.replace('-', '').length;
  const unit = tsUnit.value !== 'auto' ? tsUnit.value : (digits >= 12 ? 'ms' : 'sec');
  const ms = unit === 'ms' ? n : n * 1000;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return null;
  return { text: `${fmt(d)}（本地） · ${d.toISOString()}（UTC） · 按${unit === 'ms' ? '毫秒' : '秒'}识别`, unit };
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

const MONTH_NAMES = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 };
const DOW_NAMES = { SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6 };
const CRON_ALIASES = {
  '@yearly': '0 0 1 1 *', '@annually': '0 0 1 1 *', '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0', '@daily': '0 0 * * *', '@midnight': '0 0 * * *', '@hourly': '0 * * * *',
};
function parseField(text, min, max, names = {}) {
  const values = new Set();
  const toNum = (tok) => {
    const upper = tok.toUpperCase();
    if (upper in names) return names[upper];
    if (/^\d+$/.test(tok)) return Number(tok);
    throw new Error(`字段无效：${tok}`);
  };
  for (const part of text.split(',')) {
    const [range, stepText] = part.split('/');
    const step = stepText ? Number(stepText) : 1;
    if (!Number.isInteger(step) || step < 1) throw new Error(`步长无效：${part}`);
    let lo, hi;
    if (range === '*') { lo = min; hi = max; }
    else if (/^[A-Za-z]{3}$/.test(range) || /^\d+$/.test(range)) {
      lo = toNum(range);
      hi = stepText ? max : lo; // Vixie 语义：5/15 = 5-max/15
    } else {
      const m = range.match(/^([A-Za-z]{3}|\d+)-([A-Za-z]{3}|\d+)$/);
      if (!m) throw new Error(`字段无效：${part}`);
      lo = toNum(m[1]); hi = toNum(m[2]);
    }
    if (lo < min || hi > max || lo > hi) throw new Error(`取值超出 ${min}-${max}：${part}`);
    for (let v = lo; v <= hi; v += step) values.add(v);
  }
  return values;
}

const cronParsed = computed(() => {
  try {
    let expr = cron.value.trim();
    if (expr.startsWith('@')) {
      const alias = CRON_ALIASES[expr.toLowerCase()];
      if (!alias) throw new Error(`不支持的别名 ${expr}，可用：${Object.keys(CRON_ALIASES).join(' ')}（@reboot 是开机执行，无固定时间）`);
      expr = alias;
    }
    const parts = expr.split(/\s+/);
    if (parts.length !== 5) throw new Error('需要 5 段：分 时 日 月 周（6 段带秒的 Quartz 写法不支持，去掉第一段秒）');
    const [minute, hour, dom, month, dow] = [
      parseField(parts[0], 0, 59), parseField(parts[1], 0, 23),
      parseField(parts[2], 1, 31), parseField(parts[3], 1, 12, MONTH_NAMES),
      parseField(parts[4], 0, 7, DOW_NAMES),
    ];
    if (dow.has(7)) { dow.delete(7); dow.add(0); }
    return { parts, minute, hour, dom, month, dow, domAny: parts[2] === '*', dowAny: parts[4] === '*', error: '' };
  } catch (e) {
    return { error: e.message };
  }
});
const cronError = computed(() => cronParsed.value.error || '');

// 人话描述：常见模式模板 + 字段级兜底
const DOW_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
function describeField(text, unit, names) {
  if (text === '*') return `每${unit}`;
  if (text.startsWith('*/')) return `每 ${text.slice(2)} ${unit}`;
  return `${unit}为 ${names ? text.toUpperCase() : text}`;
}
const cronDesc = computed(() => {
  const p = cronParsed.value;
  if (p.error) return '';
  const [mi, ho, dm, mo, dw] = p.parts;
  const pad = (n) => String(n).padStart(2, '0');
  const single = (set) => (set.size === 1 ? [...set][0] : null);
  const m1 = single(p.minute); const h1 = single(p.hour);
  if (mi.startsWith('*/') && ho === '*' && dm === '*' && mo === '*' && dw === '*') return `每 ${mi.slice(2)} 分钟执行一次`;
  if (m1 !== null && h1 !== null) {
    const time = `${pad(h1)}:${pad(m1)}`;
    if (dm === '*' && mo === '*' && dw === '*') return `每天 ${time} 执行`;
    if (dm === '*' && mo === '*' && (dw === '1-5' || dw.toUpperCase() === 'MON-FRI')) return `工作日（周一至周五）每天 ${time} 执行`;
    if (dm === '*' && mo === '*' && p.dow.size && p.domAny) {
      return `每${[...p.dow].sort().map((d) => DOW_LABELS[d]).join('、')} ${time} 执行`;
    }
    if (mo === '*' && dw === '*' && single(p.dom) !== null) return `每月 ${single(p.dom)} 日 ${time} 执行`;
    if (single(p.month) !== null && single(p.dom) !== null && dw === '*') return `每年 ${single(p.month)} 月 ${single(p.dom)} 日 ${time} 执行`;
  }
  if (m1 !== null && ho === '*' && dm === '*' && mo === '*' && dw === '*') return `每小时第 ${m1} 分钟执行`;
  return `执行条件 — ${describeField(mi, '分钟')}，${describeField(ho, '小时')}，${describeField(dm, '日')}，${describeField(mo, '月', true)}，${describeField(dw, '星期', true)}（日与周都限定时满足其一即执行）`;
});

const cronRuns = computed(() => {
  const p = cronParsed.value;
  if (p.error) return [];
  const runs = [];
  const hours = [...p.hour].sort((a, b) => a - b);
  const minutes = [...p.minute].sort((a, b) => a - b);
  const now = new Date();
  // 按天扫描 5 年（约 1827 天），每天只枚举命中的时/分组合，性能可控
  for (let dayOffset = 0; dayOffset <= 366 * 5 && runs.length < 5; dayOffset += 1) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset);
    if (!p.month.has(day.getMonth() + 1)) continue;
    const domOk = p.dom.has(day.getDate());
    const dowOk = p.dow.has(day.getDay());
    const dayOk = p.domAny && p.dowAny ? true : p.domAny ? dowOk : p.dowAny ? domOk : (domOk || dowOk);
    if (!dayOk) continue;
    for (const h of hours) {
      for (const m of minutes) {
        const t = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
        if (t > now) {
          runs.push(fmt(t));
          if (runs.length >= 5) break;
        }
      }
      if (runs.length >= 5) break;
    }
  }
  return runs;
});
</script>
