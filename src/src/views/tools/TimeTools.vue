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
          <p class="text-[0.75rem] text-zinc-500">当前时间（本地时区 {{ tzName }}）</p>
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
          <input v-model="tsInput" inputmode="text" autocomplete="off" spellcheck="false" autocapitalize="none" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono"
            placeholder="例如 1797525098（秒）、1797525098.123（小数秒）或负数" />
          <p v-if="tsResult" class="text-[0.875rem] text-zinc-200">{{ tsResult.text }}
            <button type="button" class="ml-2 text-ios-blue" @click="copy(tsResult.text)">复制</button></p>
          <p v-else-if="tsError" class="text-[0.875rem] text-ios-red">{{ tsError }}</p>
        </div>

        <div class="space-y-2">
          <label class="block text-[0.8125rem] font-medium text-zinc-300 text-glass-sm">日期时间（本地时区 {{ tzName }}）→ 时间戳</label>
          <input v-model="dtInput" type="datetime-local" step="1" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white outline-none" />
          <p v-if="dtResult" class="text-[0.875rem] text-zinc-200">
            秒：<span class="font-mono">{{ dtResult.sec }}</span>
            <button type="button" class="ml-2 text-ios-blue" @click="copy(String(dtResult.sec))">复制</button>
            <span class="mx-2 text-zinc-600">|</span>
            毫秒：<span class="font-mono">{{ dtResult.ms }}</span>
            <button type="button" class="ml-2 text-ios-blue" @click="copy(String(dtResult.ms))">复制</button>
          </p>
          <p v-else-if="dtError" class="text-[0.875rem] text-ios-red">{{ dtError }}</p>
        </div>
        <p v-if="copied==='ok'" class="text-[0.8125rem] text-ios-green">已复制</p><p v-if="copied==='fail'" class="text-[0.8125rem] text-red-400">复制失败，请手动选中复制</p>
      </section>

      <section class="liquid-glass p-5 sm:p-6 space-y-5">
        <div>
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
            <IconCalendarClock class="w-4 h-4 text-ios-blue" /> 五段式 Cron
          </div>
          <h2 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">Cron 表达式解析</h2>
          <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">格式：分 时 日 月 周。支持 * 、*/n 、a-b 、a,b、JAN/MON 英文名、@daily 等别名与周日 0/7；不支持 Quartz 的 L/W/#/?。</p>
        </div>
        <input v-model="cron" inputmode="text" autocomplete="off" spellcheck="false" autocapitalize="none" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono"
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
          <p class="text-[0.8125rem] font-medium text-zinc-300">接下来 {{ cronRuns.length }} 次执行（本地时区 {{ tzName }}）{{ cronRuns.length < 5 ? '，未来 5 年窗口内只有这么多次' : '' }}</p>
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
let copyTimer;
async function copy(t) {
  copied.value = (await copyText(t)) ? 'ok' : 'fail';
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => { copied.value = ''; }, 1500);
}
// 本地时区名与某时刻的 UTC 偏移（夏令时下随日期变化，故按日期算）
const tzName = Intl.DateTimeFormat().resolvedOptions().timeZone || '本地';
function tzOffset(d) {
  const off = -d.getTimezoneOffset();
  const sign = off < 0 ? '-' : '+';
  const abs = Math.abs(off);
  return `UTC${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}

const tsInput = ref('');
const tsUnit = ref('auto'); // auto | sec | ms
const tsParsed = computed(() => {
  // 归一化全角数字/小数点/符号（中文文档里粘过来的常见）
  const v = tsInput.value.trim()
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/．/g, '.').replace(/－/g, '-').replace(/＋/g, '+');
  if (!v) return { result: null, error: '' };
  if (!/^[+-]?\d+(\.\d+)?$/.test(v)) {
    return { result: null, error: '不是有效的时间戳：填整数或小数，如 1797525098 或 1797525098.123（负数表示 1970 年前）' };
  }
  const n = Number(v);
  // 自动识别按整数部分位数（去掉符号与前导零）：12 位及以上按毫秒，11 位及以下按秒
  const digits = v.replace(/^[+-]/, '').split('.')[0].replace(/^0+(?=\d)/, '').length;
  const unit = tsUnit.value !== 'auto' ? tsUnit.value : (digits >= 12 ? 'ms' : 'sec');
  const d = new Date(unit === 'ms' ? n : n * 1000);
  if (Number.isNaN(d.getTime())) {
    return { result: null, error: `超出可表示的日期范围（按${unit === 'ms' ? '毫秒' : '秒'}识别），请检查位数或手动切换秒/毫秒` };
  }
  return {
    result: { text: `${fmt(d)}（本地 ${tzName} ${tzOffset(d)}） · ${d.toISOString()}（UTC） · 按${unit === 'ms' ? '毫秒' : '秒'}识别`, unit },
    error: '',
  };
});
const tsResult = computed(() => tsParsed.value.result);
const tsError = computed(() => tsParsed.value.error);

const dtInput = ref('');
const dtParsed = computed(() => {
  if (!dtInput.value) return { result: null, error: '' };
  const d = new Date(dtInput.value);
  const m = dtInput.value.match(/^(\d{4,})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/);
  // 回读校验：2 月 30 日这类不存在的日期会被 Date 静默滚到 3 月，必须拦下
  if (Number.isNaN(d.getTime()) || !m
    || d.getFullYear() !== Number(m[1]) || d.getMonth() + 1 !== Number(m[2]) || d.getDate() !== Number(m[3])
    || d.getHours() !== Number(m[4]) || d.getMinutes() !== Number(m[5])) {
    return { result: null, error: '这个日期时间不存在或不完整，请检查年月日时分' };
  }
  return { result: { sec: Math.floor(d.getTime() / 1000), ms: d.getTime() }, error: '' };
});
const dtResult = computed(() => dtParsed.value.result);
const dtError = computed(() => dtParsed.value.error);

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

const MONTH_NAMES = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12, JANUARY: 1, FEBRUARY: 2, MARCH: 3, APRIL: 4, JUNE: 6, JULY: 7, AUGUST: 8, SEPTEMBER: 9, OCTOBER: 10, NOVEMBER: 11, DECEMBER: 12 };
const DOW_NAMES = { SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6, SUNDAY: 0, MONDAY: 1, TUESDAY: 2, WEDNESDAY: 3, THURSDAY: 4, FRIDAY: 5, SATURDAY: 6 };
const CRON_ALIASES = {
  '@yearly': '0 0 1 1 *', '@annually': '0 0 1 1 *', '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0', '@daily': '0 0 * * *', '@midnight': '0 0 * * *', '@hourly': '0 * * * *',
};
function parseField(text, min, max, names = {}) {
  const values = new Set();
  // Quartz 专有写法明确拒绝，而不是笼统报字段无效（注意 JUL/WED 里含 L/W，不可误杀）
  if (/[#?]/.test(text) || /(^|,)(L|LW|W|\d+L|\d+W)(,|$|\/)/i.test(text) || /-L(,|$|\/)/i.test(text)) {
    throw new Error(`不支持 Quartz 的 L/W/#/? 写法：${text}，请改写成五段式标准 Cron（如每月最后一天无直接写法）`);
  }
  const toNum = (tok) => {
    const upper = tok.toUpperCase();
    if (upper in names) return names[upper];
    if (/^\d+$/.test(tok)) return Number(tok);
    throw new Error(Object.keys(names).length
      ? `字段无效：${tok}（英文名只支持三字母或完整英文名，如 JAN/JANUARY、MON/MONDAY）`
      : `字段无效：${tok}（此字段只能填数字）`);
  };
  for (const part of text.split(',')) {
    const seg = part.split('/');
    if (seg.length > 2) throw new Error(`步长写法无效：${part}，只能有一个 /，如 */15`);
    const [range, stepText] = seg;
    if (seg.length === 2 && !/^\d+$/.test(stepText)) throw new Error(`步长无效：${part}，/ 后必须是正整数，如 */15`);
    const step = stepText ? Number(stepText) : 1;
    if (!Number.isInteger(step) || step < 1) throw new Error(`步长无效：${part}，步长至少为 1`);
    let lo, hi;
    if (range === '*') { lo = min; hi = max; }
    else if (/^[A-Za-z]+$/.test(range) || /^\d+$/.test(range)) {
      lo = toNum(range);
      hi = stepText ? max : lo; // Vixie 语义：5/15 = 5-max/15
    } else {
      const m = range.match(/^([A-Za-z]+|\d+)-([A-Za-z]+|\d+)$/);
      if (!m) throw new Error(`字段无效：${part}`);
      lo = toNum(m[1]); hi = toNum(m[2]);
    }
    if (lo > hi) throw new Error(`范围起始大于结束：${part}（Cron 范围不能跨界回绕，如 FRI-MON 请拆成 FRI,SAT,SUN,MON）`);
    if (lo < min || hi > max) throw new Error(`取值超出 ${min}-${max}：${part}`);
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
    if (!expr) throw new Error('请输入 Cron 表达式，如 0 9 * * 1-5');
    if (parts.length === 6) throw new Error('这是 6 段带秒的 Quartz 写法，本工具只支持 5 段（分 时 日 月 周），去掉第一段秒即可');
    if (parts.length === 7) throw new Error('这是 7 段带秒和年的 Quartz 写法，本工具只支持 5 段（分 时 日 月 周），去掉第一段秒和最后一段年');
    if (parts.length !== 5) throw new Error(`需要 5 段：分 时 日 月 周，你填了 ${parts.length} 段`);
    const [minute, hour, dom, month, dow] = [
      parseField(parts[0], 0, 59), parseField(parts[1], 0, 23),
      parseField(parts[2], 1, 31), parseField(parts[3], 1, 12, MONTH_NAMES),
      parseField(parts[4], 0, 7, DOW_NAMES),
    ];
    if (dow.has(7)) { dow.delete(7); dow.add(0); }
    return { parts, minute, hour, dom, month, dow, domAny: parts[2] === '*' || parts[2] === '*/1', dowAny: parts[4] === '*' || parts[4] === '*/1', error: '' };
  } catch (e) {
    return { error: e.message };
  }
});
const cronError = computed(() => cronParsed.value.error || '');

// 人话描述：常见模式模板 + 字段级兜底
const DOW_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
function describeField(text, unit, names, kind) {
  if (text === '*' || text === '*/1') return `每${unit}`;
  if (text.startsWith('*/')) {
    const n = text.slice(2);
    if (kind === 'dom') return `日期每 ${n} 天（从 1 日起）`;
    if (kind === 'month') return `月份每 ${n} 个月（从 1 月起）`;
    if (kind === 'dow') return `星期每 ${n} 天（从周日起）`;
    return `每 ${n} ${unit}`;
  }
  const stepFrom = text.match(/^(.+)\/(\d+)$/);
  if (stepFrom) return `${unit}从 ${names ? stepFrom[1].toUpperCase() : stepFrom[1]} 起每 ${stepFrom[2]} ${unit}`;
  if (kind === 'dow' && /^[0-7]$/.test(text)) return `星期为${DOW_LABELS[Number(text) % 7]}`;
  if (kind === 'dow' && /^[0-7]-[0-7]$/.test(text)) {
    const [a, b] = text.split('-').map(Number);
    return `星期为${DOW_LABELS[a % 7]}至${DOW_LABELS[b % 7]}`;
  }
  return `${unit}为 ${names ? text.toUpperCase() : text}`;
}
const cronDesc = computed(() => {
  const p = cronParsed.value;
  if (p.error) return '';
  const [mi, ho, dm, mo, dw] = p.parts;
  const pad = (n) => String(n).padStart(2, '0');
  const single = (set) => (set.size === 1 ? [...set][0] : null);
  const m1 = single(p.minute); const h1 = single(p.hour);
  if (m1 !== null && ho === '*' && dm === '*' && mo === '*' && dw === '*') return `每小时第 ${m1} 分钟执行`;
  if (mi.startsWith('*/') && ho === '*' && dm === '*' && mo === '*' && dw === '*') return `每 ${mi.slice(2)} 分钟执行一次`;
  if (m1 !== null && h1 !== null) {
    const time = `${pad(h1)}:${pad(m1)}`;
    if (p.domAny && mo === '*' && p.dowAny) return `每天 ${time} 执行`;
    if (p.domAny && mo === '*' && (dw === '1-5' || dw.toUpperCase() === 'MON-FRI')) return `工作日（周一至周五）每天 ${time} 执行`;
    if (mo === '*' && p.dow.size && p.domAny && !p.dowAny) {
      return `每${[...p.dow].sort().map((d) => DOW_LABELS[d]).join('、')} ${time} 执行`;
    }
    if (mo === '*' && p.dowAny && single(p.dom) !== null) return `每月 ${single(p.dom)} 日 ${time} 执行`;
    if (single(p.month) !== null && single(p.dom) !== null && p.dowAny) return `每年 ${single(p.month)} 月 ${single(p.dom)} 日 ${time} 执行`;
  }
  return `执行条件 — ${describeField(mi, '分钟')}，${describeField(ho, '小时')}，${describeField(dm, '日', false, 'dom')}，${describeField(mo, '月', true, 'month')}，${describeField(dw, '星期', true, 'dow')}（日与周都限定时满足其一即执行）`;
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
