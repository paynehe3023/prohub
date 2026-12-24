<template>
  <div class="theme-page max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="chmod 权限计算器" />
    <div class="liquid-glass p-5 sm:p-6 space-y-5">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconLock class="w-4 h-4 text-ios-blue" /> 纯前端 · 即时换算
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">chmod 权限计算器</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">勾选权限或直接输入八进制，三种表示实时互转。</p>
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
          <input :value="octal" inputmode="numeric" maxlength="4" @input="onOctal"
            class="mt-1 w-full bg-transparent text-2xl font-bold font-mono text-white outline-none" />
        </div>
        <div class="rounded-[18px] liquid-glass-inset p-4">
          <p class="text-[0.75rem] text-zinc-500">符号表示</p>
          <p class="mt-1 text-2xl font-bold font-mono text-white">{{ symbolic }}</p>
        </div>
        <div class="rounded-[18px] liquid-glass-inset p-4">
          <p class="text-[0.75rem] text-zinc-500">命令</p>
          <p class="mt-1 text-[0.9375rem] font-mono text-zinc-100 break-all">chmod {{ octal }} 文件名
            <button type="button" class="ml-1 text-ios-blue text-[0.8125rem]" @click="copy(`chmod ${octal}`)">{{ copied ? '已复制' : '复制' }}</button>
          </p>
        </div>
      </div>

      <div class="flex flex-wrap gap-2">
        <button v-for="p in presets" :key="p.octal" type="button" @click="setOctal(p.octal)"
          class="px-3 py-1.5 rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-300 hover:text-white transition">
          {{ p.octal }} {{ p.label }}
        </button>
      </div>
      <p class="text-[0.8125rem] text-zinc-500 leading-relaxed">常见：755 目录/可执行文件、644 普通文件、600 私钥与敏感配置、777 谁都能改（慎用）。setuid 让程序以文件属主身份运行，sticky 粘滞位常用于 /tmp 防误删他人文件。</p>
    </div>
  </div>
</template>

<script setup>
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
const copied = ref(false);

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
  const v = e.target.value.replace(/[^0-7]/g, '').slice(0, 4);
  e.target.value = v;
  if (v.length >= 3) setOctal(v);
}
async function copy(t) {
  try { await navigator.clipboard.writeText(t); } catch {}
  copied.value = true; setTimeout(() => { copied.value = false; }, 1500);
}
</script>
