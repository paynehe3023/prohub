<template>
  <div class="theme-page max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="chmod 权限计算器" />
    <div class="liquid-glass p-5 sm:p-6 space-y-5">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconLock class="w-4 h-4 text-ios-blue" /> 纯前端 · 即时换算
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">chmod 权限计算器</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">勾选权限，或输入八进制 / 符号表示（如 rwxr-xr-x），三者实时互转。</p>
      </div>

      <div class="grid grid-cols-3 gap-3">
        <div v-for="(group, gi) in groups" :key="group.key" class="rounded-[18px] liquid-glass-inset p-4 space-y-2.5">
          <p class="text-[0.8125rem] font-semibold text-zinc-200">{{ group.label }} <span class="font-mono text-zinc-500">{{ digits[gi] }}</span></p>
          <label v-for="perm in perms" :key="perm.key" class="flex items-center gap-2 text-[0.875rem] text-zinc-300 cursor-pointer select-none">
            <input type="checkbox" class="w-4 h-4 accent-[#007AFF]" :checked="bits[gi][perm.key]" @change="toggle(gi, perm.key)" />
            {{ perm.label }} <span class="font-mono text-zinc-500">({{ perm.key }}={{ perm.value }})</span>
          </label>
        </div>
      </div>

      <div class="flex flex-wrap gap-x-5 gap-y-2">
        <label v-for="sp in specials" :key="sp.key" class="flex items-center gap-2 text-[0.875rem] text-zinc-300 cursor-pointer select-none">
          <input type="checkbox" class="w-4 h-4 accent-[#007AFF]" v-model="special[sp.key]" />
          {{ sp.label }} <span class="font-mono text-zinc-500">({{ sp.value }})</span>
        </label>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div class="rounded-[18px] liquid-glass-inset p-4">
          <p class="text-[0.75rem] text-zinc-500">八进制（可输入）</p>
          <input :value="octalDraft ?? octal" inputmode="numeric" maxlength="4" @input="onOctal" @blur="octalDraft = null; octalError = ''"
            class="mt-1 w-full bg-transparent text-2xl font-bold font-mono text-white outline-none" />
          <p v-if="octalError" class="text-[0.75rem] text-ios-red">{{ octalError }}</p>
        </div>
        <div class="rounded-[18px] liquid-glass-inset p-4">
          <p class="text-[0.75rem] text-zinc-500">符号表示（可输入）</p>
          <input :value="symbolicDraft ?? symbolic" maxlength="10" spellcheck="false" @input="onSymbolic" @blur="symbolicDraft = null"
            class="mt-1 w-full bg-transparent text-2xl font-bold font-mono text-white outline-none" />
          <p v-if="symbolicError" class="text-[0.75rem] text-ios-red">{{ symbolicError }}</p>
        </div>
        <div class="rounded-[18px] liquid-glass-inset p-4">
          <p class="text-[0.75rem] text-zinc-500">命令</p>
          <p class="mt-1 text-[0.9375rem] font-mono text-zinc-100 break-all">chmod {{ octal }} 文件名
            <button type="button" class="ml-1 text-ios-blue text-[0.8125rem] px-2 py-1.5" @click="copy(`chmod ${octal} <文件名>`)">{{ copied==='ok' ? '已复制' : copied==='fail' ? '复制失败，请手动复制' : '复制' }}</button>
          </p>
        </div>
      </div>

      <div class="flex flex-wrap gap-2">
        <button v-for="p in presets" :key="p.octal" type="button" @click="setOctal(p.octal)"
          class="px-3 py-1.5 rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-300 hover:text-white transition">
          {{ p.octal }} {{ p.label }}
        </button>
      </div>
      <p class="text-[0.8125rem] text-zinc-500 leading-relaxed">常见：755 目录/可执行文件、644 普通文件、600 私钥与敏感配置、777 谁都能改（慎用）。setuid 让程序以文件属主身份运行；setgid 让程序以文件属组身份运行，作用于目录时新建文件自动继承该目录的属组；sticky 粘滞位常用于 /tmp 防误删他人文件。</p>
    </div>
  </div>
</template>

<script setup>
import { copyText } from '../../lib/clipboard-copy';
import { ref, reactive, computed } from 'vue';
import { IconLock } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';

const groups = [
  { key: 'owner', label: '属主 u' }, { key: 'group', label: '属组 g' }, { key: 'other', label: '其他 o' },
];
const perms = [
  { key: 'r', label: '读', value: 4 }, { key: 'w', label: '写', value: 2 }, { key: 'x', label: '执行', value: 1 },
];
const specials = [
  { key: 'setuid', label: 'setuid', value: 4 }, { key: 'setgid', label: 'setgid', value: 2 }, { key: 'sticky', label: 'sticky 粘滞位', value: 1 },
];
const presets = [
  { octal: '755', label: '目录/程序' }, { octal: '644', label: '普通文件' }, { octal: '600', label: '私钥' },
  { octal: '700', label: '私有目录' }, { octal: '777', label: '全放开' }, { octal: '1777', label: '/tmp' },
];
const bits = reactive([
  { r: true, w: true, x: true }, { r: true, w: false, x: true }, { r: true, w: false, x: true },
]);
const special = reactive({ setuid: false, setgid: false, sticky: false });
const copied = ref('');
const symbolicDraft = ref(null);
const octalDraft = ref(null);
const octalError = ref('');
const symbolicError = ref('');

const digits = computed(() => bits.map((b) => (b.r ? 4 : 0) + (b.w ? 2 : 0) + (b.x ? 1 : 0)));
const specialDigit = computed(() => (special.setuid ? 4 : 0) + (special.setgid ? 2 : 0) + (special.sticky ? 1 : 0));
const octal = computed(() => (specialDigit.value ? String(specialDigit.value) : '') + digits.value.join(''));
const symbolic = computed(() => bits.map((b, gi) => {
  let s = (b.r ? 'r' : '-') + (b.w ? 'w' : '-');
  const sp = gi === 0 ? special.setuid : gi === 1 ? special.setgid : special.sticky;
  if (sp) s += b.x ? (gi === 2 ? 't' : 's') : (gi === 2 ? 'T' : 'S');
  else s += b.x ? 'x' : '-';
  return s;
}).join(''));

function toggle(gi, key) { bits[gi][key] = !bits[gi][key]; }
function setOctal(str) {
  const s = str.padStart(4, '0');
  const sp = parseInt(s[0], 10);
  special.setuid = !!(sp & 4); special.setgid = !!(sp & 2); special.sticky = !!(sp & 1);
  for (let gi = 0; gi < 3; gi++) {
    const d = parseInt(s[gi + 1], 10);
    bits[gi].r = !!(d & 4); bits[gi].w = !!(d & 2); bits[gi].x = !!(d & 1);
  }
}
function onOctal(e) {
  const raw = e.target.value.slice(0, 4);
  octalDraft.value = raw;
  if (/[89]/.test(raw)) { octalError.value = '八进制每位只能是 0-7，没有 8 和 9'; return; }
  if (raw && !/^\d+$/.test(raw)) { octalError.value = '只能输入数字，如 755 或 4755'; return; }
  octalError.value = raw.length && raw.length < 3 ? '继续输入满 3 位（或 4 位含特殊位）才会生效' : '';
  if (raw.length >= 3) setOctal(raw);
}
function parseSymbolic(str) {
  let s = String(str || '').trim();
  if (s.length === 10) s = s.slice(1); // 容忍 ls -l 的文件类型位 d/-/l
  if (!/^[r-][w-][xSs-][r-][w-][xSs-][r-][w-][xTt-]$/.test(s)) return null;
  let oct = '';
  let sp = 0;
  for (let gi = 0; gi < 3; gi++) {
    const [r, w, x] = s.slice(gi * 3, gi * 3 + 3);
    let d = (r === 'r' ? 4 : 0) + (w === 'w' ? 2 : 0);
    if (x === 'x' || x === 's' || x === 't') d += 1;
    if ('sS'.includes(x)) sp += gi === 0 ? 4 : 2;
    if ('tT'.includes(x)) sp += 1;
    oct += d;
  }
  return (sp ? String(sp) : '') + oct;
}
function onSymbolic(e) {
  symbolicDraft.value = e.target.value;
  const parsed = parseSymbolic(e.target.value);
  if (parsed) { symbolicError.value = ''; setOctal(parsed); }
  else symbolicError.value = e.target.value.trim() ? '格式应为 9 位，如 rwxr-xr-x（s/S/t/T 表示特殊位）' : '';
}
async function copy(t) {
  copied.value = (await copyText(t)) ? 'ok' : 'fail';
   setTimeout(() => { copied.value = ''; }, 1500);
}
</script>
