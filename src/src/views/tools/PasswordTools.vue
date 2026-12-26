<template>
  <div class="theme-page max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="密码与哈希" />
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <section class="liquid-glass p-5 sm:p-6 space-y-5">
        <div>
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
            <IconKey class="w-4 h-4 text-ios-blue" /> 本地生成 · 不上传
          </div>
          <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">强密码生成器</h1>
        </div>

        <div class="rounded-[16px] liquid-glass-inset p-4 flex items-center gap-3">
          <span class="flex-1 min-w-0 break-all font-mono text-[1rem] text-white">{{ password }}</span>
          <button type="button" class="shrink-0 text-ios-blue" @click="copy(password)" aria-label="复制密码">
            <span v-if="copiedKey === '__fail__:pwd'" class="text-[0.75rem] text-ios-red">复制失败</span>
            <IconCheck v-else-if="copiedKey === 'pwd'" class="w-5 h-5 text-ios-green" />
            <IconCopy v-else class="w-5 h-5" />
          </button>
          <button type="button" class="shrink-0 text-zinc-300 hover:text-white" @click="generate" aria-label="重新生成">
            <IconRefresh class="w-5 h-5" />
          </button>
        </div>

        <div>
          <div class="flex justify-between text-[0.8125rem] text-zinc-400 mb-1.5">
            <span>强度：<span :class="strength.color">{{ strength.label }}</span></span>
            <span>约 {{ strength.bits }} bit 熵</span>
          </div>
          <div class="h-2 rounded-full bg-white/10 overflow-hidden">
            <div class="h-full rounded-full transition-all" :class="strength.bar" :style="{ width: strength.pct + '%' }"></div>
          </div>
        </div>

        <div class="space-y-2">
          <label class="flex justify-between text-[0.8125rem] font-medium text-zinc-300 text-glass-sm">
            <span>长度</span><span class="font-mono">{{ length }}</span>
          </label>
          <input v-model.number="length" type="range" min="6" max="64" class="w-full accent-ios-blue" @input="generate" />
        </div>

        <div class="grid grid-cols-2 gap-2">
          <label v-for="o in options" :key="o.key" class="flex items-center gap-2.5 px-3.5 py-2.5 rounded-[14px] liquid-glass-inset cursor-pointer text-[0.875rem] text-zinc-200">
            <input v-model="o.on" type="checkbox" class="accent-ios-blue w-4 h-4" @change="generate" />
            {{ o.label }}
          </label>
        </div>
        <div class="space-y-2">
          <label class="flex items-center gap-2.5 px-3.5 py-2.5 rounded-[14px] liquid-glass-inset cursor-pointer text-[0.875rem] text-zinc-200">
            <input v-model="includeAmbiguous" type="checkbox" class="accent-ios-blue w-4 h-4" @change="generate" />
            包含易混淆字符 i/l/o/I/O/0/1（默认排除，防抄错）
          </label>
          <label class="flex items-center gap-2.5 px-3.5 py-2.5 rounded-[14px] liquid-glass-inset cursor-pointer text-[0.875rem] text-zinc-200">
            <input v-model="commonSymbolsOnly" type="checkbox" class="accent-ios-blue w-4 h-4" @change="generate" />
            符号仅用常用集 !@#$%^&amp;*（部分网站拒绝 ;:,.? 等符号时勾选）
          </label>
        </div>
        <p v-if="poolError" class="text-[0.875rem] text-ios-red">至少选择一种字符类型</p>
      </section>

      <section class="liquid-glass p-5 sm:p-6 space-y-5">
        <div>
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
            <IconHash class="w-4 h-4 text-ios-blue" /> 本地计算 · 不上传
          </div>
          <h2 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">哈希计算</h2>
        </div>
        <textarea v-model="hashInput" rows="4" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none resize-y"
          placeholder="输入要计算哈希的文本（留空显示空字符串的哈希）"></textarea>
        <p v-if="hashError" class="text-[0.875rem] text-ios-red">{{ hashError }}</p>
        <ul class="space-y-2">
          <li v-for="h in hashes" :key="h.name" class="px-4 py-3 rounded-[14px] liquid-glass-inset">
            <div class="flex items-center justify-between mb-1">
              <span class="text-[0.75rem] font-semibold tracking-wider text-zinc-400">{{ h.name }}<span v-if="h.name === 'MD5' || h.name === 'SHA-1'" class="ml-2 font-normal text-zinc-500">已不安全，不适合存密码</span></span>
              <button type="button" class="text-ios-blue text-[0.75rem]" @click="copy(h.value, h.name)">
                {{ copiedKey === h.name ? '已复制' : copiedKey === '__fail__:' + h.name ? '复制失败' : '复制' }}
              </button>
            </div>
            <p class="font-mono text-[0.8125rem] text-zinc-200 break-all">{{ h.value || '—' }}</p>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>

<script setup>
import { copyText } from '../../lib/clipboard-copy';
import { ref, computed, watch, onMounted } from 'vue';
import { IconKey, IconHash, IconCopy, IconCheck, IconRefresh } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';

const copiedKey = ref('');
let copyTimer = null;
async function copy(t, key = 'pwd') {
  // 失败状态带上 key：只在被点的那个按钮上提示，不误报到其他按钮
  copiedKey.value = (await copyText(t)) ? key : '__fail__:' + key;
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => { copiedKey.value = ''; }, 1500);
}

// ---- 密码生成 ----
const length = ref(16);
const includeAmbiguous = ref(false);
const commonSymbolsOnly = ref(false);
const options = ref([
  { key: 'lower', label: '小写字母', chars: 'abcdefghjkmnpqrstuvwxyz', full: 'abcdefghijklmnopqrstuvwxyz', on: true },
  { key: 'upper', label: '大写字母', chars: 'ABCDEFGHJKMNPQRSTUVWXYZ', full: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', on: true },
  { key: 'digit', label: '数字', chars: '23456789', full: '0123456789', on: true },
  { key: 'symbol', label: '符号 !@#$…', chars: '!@#$%^&*()-_=+[]{};:,.?', common: '!@#$%^&*', on: true },
]);
function charsOf(o) {
  if (o.key === 'symbol') return commonSymbolsOnly.value ? o.common : o.chars;
  return includeAmbiguous.value ? o.full : o.chars;
}
const pool = computed(() => options.value.filter((o) => o.on).map((o) => charsOf(o)).join(''));
const poolError = computed(() => !pool.value);
const password = ref('');

function generate() {
  if (!pool.value) { password.value = ''; return; }
  const sets = options.value.filter((o) => o.on);
  // 拒绝采样取 [0, n) 均匀随机，避免取模偏差（选字符和洗牌共用）
  const randBelow = (n) => {
    const buf = new Uint32Array(1);
    const limit = Math.floor(0xffffffff / n) * n;
    do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
    return buf[0] % n;
  };
  const pick = (chars) => chars[randBelow(chars.length)];
  // 保证每种已选字符至少出现一次
  const chars = sets.map((o) => pick(charsOf(o)));
  while (chars.length < length.value) chars.push(pick(pool.value));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randBelow(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  password.value = chars.slice(0, length.value).join('');
}
const strength = computed(() => {
  const bits = pool.value ? Math.round(length.value * Math.log2(pool.value.length)) : 0;
  const pct = Math.min(100, Math.round((bits / 128) * 100));
  if (bits < 40) return { bits, pct, label: '弱', color: 'text-ios-red', bar: 'bg-ios-red' };
  if (bits < 70) return { bits, pct, label: '中', color: 'text-ios-orange', bar: 'bg-ios-orange' };
  if (bits < 100) return { bits, pct, label: '强', color: 'text-ios-green', bar: 'bg-ios-green' };
  return { bits, pct, label: '极强', color: 'text-ios-green', bar: 'bg-ios-green' };
});
onMounted(() => { generate(); hashInput.value = ''; });

// ---- 哈希 ----
const hashInput = ref('');
const hashes = ref([
  { name: 'MD5', value: '' }, { name: 'SHA-1', value: '' },
  { name: 'SHA-256', value: '' }, { name: 'SHA-512', value: '' },
]);
const hashError = ref('');
watch(hashInput, async (text) => {
  const data = new TextEncoder().encode(text);
  hashes.value[0].value = md5(text);
  const algos = ['SHA-1', 'SHA-256', 'SHA-512'];
  try {
    // crypto.subtle 只在 HTTPS 等安全上下文可用；不可用时明说并清掉旧值，
    // 不能把上一次输入的 SHA 留在页面上冒充当前结果
    if (!crypto.subtle) throw new Error('unavailable');
    for (let i = 0; i < algos.length; i++) {
      const digest = await crypto.subtle.digest(algos[i], data);
      if (hashInput.value !== text) return;
      hashes.value[i + 1].value = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    if (hashInput.value === text) hashError.value = '';
  } catch {
    if (hashInput.value !== text) return;
    for (let i = 0; i < algos.length; i++) hashes.value[i + 1].value = '';
    hashError.value = 'SHA 计算需要 HTTPS 安全上下文，当前环境不可用（MD5 仍可计算）';
  }
}, { immediate: true });

// MD5（RFC 1321，UTF-8 输入）
function md5(input) {
  const bytes = new TextEncoder().encode(input);
  const origLen = bytes.length;
  const padded = new Uint8Array((((origLen + 8) >> 6) + 1) << 6);
  padded.set(bytes);
  padded[origLen] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, (origLen << 3) >>> 0, true);
  view.setUint32(padded.length - 4, Math.floor(origLen / 0x20000000), true);
  const S = [7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
  const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296));
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  const rotl = (x, c) => (x << c) | (x >>> (32 - c));
  for (let off = 0; off < padded.length; off += 64) {
    const M = Array.from({ length: 16 }, (_, i) => view.getUint32(off + i * 4, true));
    let [A, B, C, D] = [a0, b0, c0, d0];
    for (let i = 0; i < 64; i++) {
      let F, g;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      F = (F + A + K[i] + M[g]) | 0;
      A = D; D = C; C = B;
      B = (B + rotl(F, S[i])) | 0;
    }
    a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
  }
  return [a0, b0, c0, d0].map((n) =>
    [0, 8, 16, 24].map((s) => ((n >>> s) & 0xff).toString(16).padStart(2, '0')).join('')
  ).join('');
}
</script>
