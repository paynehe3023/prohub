<template>
  <div class="theme-page max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="开发小工具" />
    <div class="liquid-glass p-5 sm:p-6 space-y-4">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconCode class="w-4 h-4 text-ios-blue" /> 纯前端 · 数据不上传
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">开发小工具</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">正则测试、JWT 解析、UUID 生成。</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button v-for="t in tabs" :key="t.key" type="button" @click="tab = t.key"
          class="px-4 py-2 rounded-full text-[0.875rem] font-medium transition-all"
          :class="tab === t.key ? 'bg-ios-blue text-white shadow-md shadow-ios-blue/20' : 'liquid-glass-inset text-zinc-300 hover:text-white'">
          {{ t.label }}
        </button>
      </div>

      <!-- 正则 -->
      <div v-if="tab === 'regex'" class="space-y-4">
        <div class="flex items-center gap-2">
          <span class="font-mono text-zinc-500">/</span>
          <input v-model="pattern" placeholder="正则表达式，如 1[3-9]\d{9}" spellcheck="false"
            class="flex-1 min-w-0 px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono text-[0.875rem]" />
          <span class="font-mono text-zinc-500">/</span>
          <input v-model="flags" placeholder="gim" spellcheck="false"
            class="w-16 px-3 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono text-center" />
        </div>
        <div class="flex flex-wrap gap-2">
          <button v-for="p in regexPresets" :key="p.label" type="button" @click="pattern = p.pattern; flags = p.flags"
            class="px-3 py-1.5 rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-300 hover:text-white transition">{{ p.label }}</button>
        </div>
        <textarea v-model="testText" rows="4" spellcheck="false" placeholder="要测试的文本"
          class="w-full px-4 py-3.5 rounded-[18px] liquid-glass-inset text-zinc-100 placeholder:text-zinc-500 outline-none resize-y font-mono text-[0.8125rem] leading-relaxed"></textarea>
        <p v-if="regexError" class="text-[0.875rem] text-ios-red">{{ regexError }}</p>
        <template v-else-if="pattern">
          <p class="text-[0.8125rem] text-zinc-400">匹配 {{ matches.length }} 处</p>
          <div class="rounded-[18px] liquid-glass-inset p-4 font-mono text-[0.8125rem] leading-relaxed text-zinc-200 whitespace-pre-wrap break-words" v-html="highlighted"></div>
          <ul v-if="matches.length" class="space-y-1.5">
            <li v-for="(m, i) in matches.slice(0, 20)" :key="i" class="rounded-[14px] liquid-glass-inset px-4 py-2 font-mono text-[0.8125rem] text-zinc-200 break-all">
              #{{ i + 1 }} {{ m[0] }}<span v-if="m.length > 1" class="text-zinc-500"> · 分组：{{ m.slice(1).map((g) => g ?? '∅').join(' | ') }}</span>
            </li>
          </ul>
        </template>
      </div>

      <!-- JWT -->
      <div v-else-if="tab === 'jwt'" class="space-y-4">
        <textarea v-model="jwtInput" rows="4" spellcheck="false" placeholder="粘贴 JWT（eyJ... 开头），纯本地解码不上传"
          class="w-full px-4 py-3.5 rounded-[18px] liquid-glass-inset text-zinc-100 placeholder:text-zinc-500 outline-none resize-y font-mono text-[0.75rem] leading-relaxed"></textarea>
        <p v-if="jwtError" class="text-[0.875rem] text-ios-red">{{ jwtError }}</p>
        <template v-else-if="jwt">
          <div v-if="jwt.expText" class="rounded-[18px] p-4" :class="jwt.expired ? 'bg-ios-red/15 border border-ios-red/30' : 'bg-ios-green/15 border border-ios-green/30'">
            <p class="text-[0.9375rem] font-semibold" :class="jwt.expired ? 'text-ios-red' : 'text-ios-green'">{{ jwt.expText }}</p>
          </div>
          <div>
            <p class="text-[0.8125rem] font-medium text-zinc-300 mb-1.5">Header</p>
            <pre class="overflow-auto rounded-[18px] liquid-glass-inset p-4 font-mono text-[0.8125rem] text-zinc-100">{{ jwt.header }}</pre>
          </div>
          <div>
            <p class="text-[0.8125rem] font-medium text-zinc-300 mb-1.5">Payload</p>
            <pre class="overflow-auto rounded-[18px] liquid-glass-inset p-4 font-mono text-[0.8125rem] text-zinc-100">{{ jwt.payload }}</pre>
          </div>
          <p class="text-[0.8125rem] text-zinc-500">只解码不验签——签名是否可信要拿密钥在服务端验证，别把生产 token 贴到不可信网站（本站纯本地处理）。</p>
        </template>
      </div>

      <!-- UUID -->
      <div v-else class="space-y-4">
        <div class="flex flex-wrap items-center gap-3">
          <label class="flex items-center gap-2 text-[0.875rem] text-zinc-300">数量
            <input v-model.number="uuidCount" type="number" min="1" max="100" class="w-20 px-3 py-2 rounded-[14px] liquid-glass-inset text-white outline-none text-center" />
          </label>
          <label class="flex items-center gap-2 text-[0.875rem] text-zinc-300 cursor-pointer select-none">
            <input type="checkbox" class="w-4 h-4 accent-[#007AFF]" v-model="uuidUpper" /> 大写
          </label>
          <label class="flex items-center gap-2 text-[0.875rem] text-zinc-300 cursor-pointer select-none">
            <input type="checkbox" class="w-4 h-4 accent-[#007AFF]" v-model="uuidNoDash" /> 去连字符
          </label>
          <button type="button" class="px-4 py-2 rounded-full bg-ios-blue text-white text-[0.875rem] font-medium active:scale-[0.97] transition" @click="genUuids">重新生成</button>
          <button v-if="uuids.length" type="button" class="px-4 py-2 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition" @click="copy(uuids.join('\n'))">{{ copied ? '已复制全部' : '复制全部' }}</button>
        </div>
        <ul class="space-y-1.5">
          <li v-for="u in uuids" :key="u" class="flex items-center justify-between rounded-[14px] liquid-glass-inset px-4 py-2.5 font-mono text-[0.875rem] text-zinc-100 break-all">
            {{ u }}<button type="button" class="ml-2 shrink-0 text-ios-blue text-[0.75rem]" @click="copy(u)">复制</button>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { IconCode } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';

const tabs = [
  { key: 'regex', label: '正则测试' },
  { key: 'jwt', label: 'JWT 解析' },
  { key: 'uuid', label: 'UUID 生成' },
];
const tab = ref('regex');
const copied = ref(false);
async function copy(t) {
  try { await navigator.clipboard.writeText(t); } catch {}
  copied.value = true; setTimeout(() => { copied.value = false; }, 1500);
}

// 正则
const pattern = ref('1[3-9]\\d{9}');
const flags = ref('g');
const testText = ref('联系电话 13812345678，备用 19987654321，座机 010-88888888');
const regexPresets = [
  { label: '手机号', pattern: '1[3-9]\\d{9}', flags: 'g' },
  { label: '邮箱', pattern: '[\\w.+-]+@[\\w-]+\\.[\\w.]+', flags: 'g' },
  { label: '身份证', pattern: '\\d{17}[\\dXx]', flags: 'g' },
  { label: 'IPv4', pattern: '(?:\\d{1,3}\\.){3}\\d{1,3}', flags: 'g' },
  { label: 'URL', pattern: 'https?://[^\\s]+', flags: 'g' },
  { label: '中文', pattern: '[\\u4e00-\\u9fa5]+', flags: 'g' },
  { label: '日期', pattern: '\\d{4}-\\d{2}-\\d{2}', flags: 'g' },
];
const regexParsed = computed(() => {
  if (!pattern.value) return { matches: [], error: '' };
  try {
    const f = flags.value.includes('g') ? flags.value : flags.value + 'g';
    const re = new RegExp(pattern.value, f);
    const matches = [...testText.value.matchAll(re)].filter((m) => m[0] !== '');
    return { matches, error: '' };
  } catch (e) { return { matches: [], error: `正则语法错误：${e.message}` }; }
});
const matches = computed(() => regexParsed.value.matches);
const regexError = computed(() => regexParsed.value.error);
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const highlighted = computed(() => {
  let out = '', last = 0;
  for (const m of matches.value) {
    out += escHtml(testText.value.slice(last, m.index));
    out += `<mark class="bg-ios-blue/40 text-white rounded px-0.5">${escHtml(m[0])}</mark>`;
    last = m.index + m[0].length;
  }
  return out + escHtml(testText.value.slice(last));
});

// JWT
const jwtInput = ref('');
const jwtParsed = computed(() => {
  const s = jwtInput.value.trim();
  if (!s) return { jwt: null, error: '' };
  const parts = s.split('.');
  if (parts.length !== 3) return { jwt: null, error: 'JWT 应为三段式（header.payload.signature）' };
  try {
    const decode = (p) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(p.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
    const header = decode(parts[0]);
    const payload = decode(parts[1]);
    let expText = '', expired = false;
    if (payload.exp) {
      const expDate = new Date(payload.exp * 1000);
      expired = Date.now() > expDate;
      expText = expired
        ? `已过期（${expDate.toLocaleString('zh-CN', { hour12: false })}）`
        : `有效，到期 ${expDate.toLocaleString('zh-CN', { hour12: false })}`;
    }
    return { jwt: { header: JSON.stringify(header, null, 2), payload: JSON.stringify(payload, null, 2), expText, expired }, error: '' };
  } catch { return { jwt: null, error: '解码失败，检查 token 是否完整' }; }
});
const jwt = computed(() => jwtParsed.value.jwt);
const jwtError = computed(() => jwtParsed.value.error);

// UUID
const uuidCount = ref(5);
const uuidUpper = ref(false);
const uuidNoDash = ref(false);
const uuids = ref([]);
function genUuids() {
  const n = Math.min(100, Math.max(1, uuidCount.value || 1));
  uuids.value = Array.from({ length: n }, () => {
    let u = crypto.randomUUID();
    if (uuidNoDash.value) u = u.replace(/-/g, '');
    if (uuidUpper.value) u = u.toUpperCase();
    return u;
  });
}
onMounted(genUuids);
</script>
