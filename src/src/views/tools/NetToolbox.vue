<template>
  <div class="theme-page max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="网络小工具" />
    <div class="liquid-glass p-5 sm:p-6 space-y-4">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconNetwork class="w-4 h-4 text-ios-blue" /> 纯前端 · 即时计算
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">网络小工具</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">子网计算、IP 转换、范围展开、MAC 查询与生成、IPv6 ULA 生成。</p>
      </div>

      <div class="flex flex-wrap gap-2">
        <button v-for="t in tabs" :key="t.key" type="button" @click="tab = t.key"
          class="px-3.5 py-2 rounded-full text-[0.8125rem] font-medium transition-all"
          :class="tab === t.key ? 'bg-ios-blue text-white shadow-md shadow-ios-blue/20' : 'liquid-glass-inset text-zinc-300 hover:text-white'">
          {{ t.label }}
        </button>
      </div>

      <!-- 子网计算 -->
      <div v-if="tab === 'subnet'" class="space-y-4">
        <div class="flex flex-wrap items-center gap-2">
          <input v-model="subnetIp" inputmode="text" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="192.168.1.10 或 192.168.1.10/24" class="flex-1 min-w-[10rem] px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono" />
          <input v-model="subnetMask" :disabled="subnetHasCidr" :class="subnetHasCidr ? 'opacity-50' : ''" inputmode="text" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="掩码：/24 或 255.255.255.0 或 0.0.0.255"
            class="flex-1 min-w-[12rem] px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono" />
          <input v-model.number="subnetPrefix" type="range" min="0" max="32" :disabled="subnetHasCidr" class="w-full accent-[#007AFF] disabled:opacity-50" @input="subnetMask = '/' + subnetPrefix" />
        </div>
        <p v-if="subnetHasCidr" class="text-[0.8125rem] text-zinc-500">已按 IP 后的前缀计算，掩码框与滑杆已锁定；要改掩码请先去掉 IP 后的 /xx。</p>
        <p v-if="subnetError" class="text-[0.875rem] text-ios-red">{{ subnetError }}</p>
        <p v-if="subnet && subnet.prefix === 31" class="text-[0.8125rem] text-zinc-500">/31 是点对点链路（RFC 3021）：两个地址都可用，没有网络/广播地址之分。</p>
        <p v-else-if="subnet && subnet.prefix === 32" class="text-[0.8125rem] text-zinc-500">/32 是单个主机地址。</p>
        <p v-else-if="subnet && subnet.prefix === 0" class="text-[0.8125rem] text-zinc-500">/0 覆盖全部 IPv4 地址（默认路由）。</p>
        <dl v-else-if="subnet" class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div v-for="row in subnetRows" :key="row[0]" class="flex items-baseline justify-between gap-3 rounded-[14px] liquid-glass-inset px-4 py-2.5">
            <dt class="text-[0.8125rem] text-zinc-400 shrink-0">{{ row[0] }}</dt>
            <dd class="font-mono text-[0.875rem] text-zinc-100 text-right break-all">{{ row[1] }}
              <button type="button" class="ml-2 text-ios-blue text-[0.75rem]" @click="copy(row[1])">复制</button>
            </dd>
          </div>
        </dl>
      </div>

      <!-- IP 转换 -->
      <div v-else-if="tab === 'convert'" class="space-y-4">
        <input v-model="convertInput" inputmode="text" autocomplete="off" spellcheck="false" placeholder="192.168.1.10 / 3232235786 / 0xC0A8010A / 二进制"
          class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono" />
        <p v-if="convertError" class="text-[0.875rem] text-ios-red">{{ convertError }}</p>
        <dl v-else-if="converted" class="space-y-2">
          <div v-for="row in convertRows" :key="row[0]" class="flex items-baseline justify-between gap-3 rounded-[14px] liquid-glass-inset px-4 py-2.5">
            <dt class="text-[0.8125rem] text-zinc-400 shrink-0">{{ row[0] }}</dt>
            <dd class="font-mono text-[0.875rem] text-zinc-100 text-right break-all">{{ row[1] }}
              <button type="button" class="ml-2 text-ios-blue text-[0.75rem]" @click="copy(row[1])">复制</button>
            </dd>
          </div>
        </dl>
      </div>

      <!-- 范围展开 -->
      <div v-else-if="tab === 'range'" class="space-y-4">
        <div class="flex flex-wrap items-center gap-2">
          <input v-model="rangeStart" inputmode="text" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="起始 IP 或 CIDR，如 192.168.1.0/24" class="flex-1 min-w-[12rem] px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono" />
          <span class="text-zinc-500">→</span>
          <input v-model="rangeEnd" inputmode="text" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="结束 IP（填 CIDR 时可空）" class="flex-1 min-w-[12rem] px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono" />
        </div>
        <p v-if="rangeError" class="text-[0.875rem] text-ios-red">{{ rangeError }}</p>
        <template v-else-if="range">
          <div class="flex items-center gap-2">
            <span class="text-[0.8125rem] text-zinc-400">共 {{ range.count }} 个地址{{ range.truncated ? `，只展开前 ${range.list.length} 个` : '' }}{{ range.swapped ? '（起始大于结束，已按从小到大展开）' : '' }}</span>
            <span class="flex-1"></span>
            <button type="button" class="px-4 py-2 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition" @click="copy(range.list.join('\n'))">{{ copied==='ok' ? '已复制' : copied==='fail' ? '复制失败，请手动复制' : '复制列表' }}</button>
          </div>
          <pre class="overflow-auto max-h-[40vh] rounded-[18px] liquid-glass-inset p-4 font-mono text-[0.8125rem] leading-relaxed text-zinc-100">{{ range.list.join('\n') }}</pre>
        </template>
      </div>

      <!-- MAC 查询 -->
      <div v-else-if="tab === 'mac-lookup'" class="space-y-4">
        <input v-model="macInput" inputmode="text" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="AA:BB:CC:DD:EE:FF，或只填 OUI 前缀 00:50:56 查厂商"
          class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono" />
        <p v-if="macError" class="text-[0.875rem] text-ios-red">{{ macError }}</p>
        <template v-else-if="macInfo">
          <div class="rounded-[18px] liquid-glass-inset p-4 space-y-1.5">
            <p class="text-[0.9375rem] text-zinc-100">厂商：<span class="font-semibold">{{ fullVendor || macInfo.vendor || (ouiLoading ? '全量库加载中…' : ouiLoadError ? '全量厂商库加载失败，内置子集未查到（不代表不存在）' : 'IEEE 库未收录（可能是随机/虚拟 MAC）') }}</span></p>
            <p class="text-[0.8125rem] text-zinc-400">OUI 前缀 {{ macInfo.oui }} · {{ macInfo.isBroadcast ? '广播地址' : macInfo.isUnspecified ? '未指定地址（全零）' : macInfo.isMulticast ? '组播地址' : '单播地址' }} · {{ macInfo.isBroadcast || macInfo.isUnspecified ? '特殊地址，不能用作网卡 MAC' : macInfo.isLocal ? '本地管理（随机/虚拟生成）' : '全局唯一（厂商烧录）' }}{{ macInfo.ouiOnly ? ' · 仅按 OUI 前缀查询' : '' }}</p>
          </div>
          <dl v-if="!macInfo.ouiOnly" class="space-y-2">
            <div v-for="(v, k) in macInfo.formats" :key="k" class="flex items-baseline justify-between gap-3 rounded-[14px] liquid-glass-inset px-4 py-2.5">
              <dt class="text-[0.8125rem] text-zinc-400">{{ { colon: '冒号', hyphen: '连字符', cisco: 'Cisco 点分', bare: '无分隔' }[k] }}</dt>
              <dd class="font-mono text-[0.875rem] text-zinc-100">{{ v }}
                <button type="button" class="ml-2 text-ios-blue text-[0.75rem]" @click="copy(v)">复制</button>
              </dd>
            </div>
          </dl>
        </template>
      </div>

      <!-- MAC 生成 -->
      <div v-else-if="tab === 'mac-gen'" class="space-y-4">
        <div class="flex flex-wrap items-center gap-3">
          <label class="flex items-center gap-2 text-[0.875rem] text-zinc-300 cursor-pointer select-none">
            <input type="checkbox" class="w-4 h-4 accent-[#007AFF]" v-model="macLocal" :disabled="!!macPrefix.trim()" /> 本地管理位（虚拟机/随机 MAC 推荐）{{ macPrefix.trim() ? '（已指定前缀，本地位由前缀决定）' : '' }}
          </label>
          <input v-model="macPrefix" inputmode="text" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="指定厂商前缀，如 00:50:56（可选）"
            class="flex-1 min-w-[14rem] px-4 py-2.5 rounded-[14px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono text-[0.875rem]" />
          <button type="button" class="px-4 py-2 rounded-full bg-ios-blue text-white text-[0.875rem] font-medium active:scale-[0.97] transition" @click="genMacs">生成 10 个</button>
        </div>
        <p v-if="macGenError" class="text-[0.875rem] text-ios-red">{{ macGenError }}</p>
        <ul v-if="generatedMacs.length" class="space-y-2">
          <li v-for="m in generatedMacs" :key="m" class="flex items-center justify-between rounded-[14px] liquid-glass-inset px-4 py-2.5 font-mono text-[0.9375rem] text-zinc-100">
            {{ m }}<button type="button" class="text-ios-blue text-[0.75rem]" @click="copy(m)">复制</button>
          </li>
        </ul>
        <p class="text-[0.8125rem] text-zinc-500">给虚拟机、容器、测试设备编 MAC 用。本地管理位为 1 表示非厂商烧录，和真实网卡撞号概率极低。</p>
      </div>

      <!-- IPv6 ULA -->
      <div v-else-if="tab === 'ula'" class="space-y-4">
        <p class="text-[0.875rem] text-zinc-400 leading-relaxed">ULA 是 IPv6 的内网地址段（相当于 192.168.x.x）。随机生成一个 fd 开头的 /48 前缀，内网规划直接套用，不会和公网冲突。</p>
        <button type="button" class="px-4 py-2 rounded-full bg-ios-blue text-white text-[0.875rem] font-medium active:scale-[0.97] transition" @click="genUla">随机生成</button>
        <dl v-if="ula" class="space-y-2">
          <div v-for="row in [['ULA 前缀', ula.prefix], ['网关示例', ula.example], ['子网示例', ula.subnetExample]]" :key="row[0]"
            class="flex items-baseline justify-between gap-3 rounded-[14px] liquid-glass-inset px-4 py-2.5">
            <dt class="text-[0.8125rem] text-zinc-400 shrink-0">{{ row[0] }}</dt>
            <dd class="font-mono text-[0.875rem] text-zinc-100">{{ row[1] }}
              <button type="button" class="ml-2 text-ios-blue text-[0.75rem]" @click="copy(row[1])">复制</button>
            </dd>
          </div>
        </dl>
      </div>

      <p v-if="copied==='ok'" class="text-[0.8125rem] text-ios-green">已复制</p><p v-if="copied==='fail'" class="text-[0.8125rem] text-red-400">复制失败，请手动选中复制</p>
    </div>
  </div>
</template>

<script setup>
import { copyText } from '../../lib/clipboard-copy';
import { ref, computed, onMounted, watch } from 'vue';
import { IconNetwork } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { subnetInfo, parseMask, convertIpv4, expandRange, lookupMac, generateMac, generateUla } from '../../lib/net-toolbox';

const tabs = [
  { key: 'subnet', label: 'IPv4 子网计算器' },
  { key: 'convert', label: 'IPv4 地址转换器' },
  { key: 'range', label: 'IPv4 范围展开器' },
  { key: 'mac-lookup', label: 'MAC 地址查找' },
  { key: 'mac-gen', label: 'MAC 地址生成器' },
  { key: 'ula', label: 'IPv6 ULA 生成器' },
];
const tab = ref('subnet');
const copied = ref('');
let copyTimer;
async function copy(t) {
  copied.value = (await copyText(t)) ? 'ok' : 'fail';
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => { copied.value = ''; }, 1500);
}

const subnetIp = ref('192.168.1.10');
const subnetMask = ref('/24');
const subnetPrefix = ref(24);
const subnetHasCidr = computed(() => /^[\d.]+\/\d{1,3}$/.test(subnetIp.value.trim()));
const subnetParsed = computed(() => {
  let ip = subnetIp.value.trim();
  if (!ip || (!subnetHasCidr.value && !subnetMask.value.trim())) return { info: null, error: '' };
  try {
    let prefix;
    const cidrMatch = ip.match(/^([\d.]+)\/(\d{1,3})$/);
    if (cidrMatch) { ip = cidrMatch[1]; prefix = Number(cidrMatch[2]); }
    else prefix = parseMask(subnetMask.value);
    return { info: subnetInfo(ip, prefix), error: '' };
  } catch (e) { return { info: null, error: e.message }; }
});
// 滑杆/掩码框同步走 watch，不在 computed 里改状态（/33 等非法前缀也不会把滑杆顶出范围）
watch(subnetIp, (v) => {
  const m = v.trim().match(/^[\d.]+\/(\d{1,3})$/);
  if (m && Number(m[1]) <= 32) { subnetPrefix.value = Number(m[1]); subnetMask.value = '/' + m[1]; }
});
watch(subnetMask, (v) => {
  try { subnetPrefix.value = parseMask(v); } catch { /* 掩码填错时滑杆保持原位，错误由 subnetError 显示 */ }
});
const subnet = computed(() => subnetParsed.value.info);
const subnetError = computed(() => subnetParsed.value.error);
const subnetRows = computed(() => subnet.value ? [
  ['CIDR', subnet.value.cidr], ['网络地址', subnet.value.network], ['广播地址', subnet.value.broadcast],
  ['子网掩码', subnet.value.netmask], ['反掩码', subnet.value.wildcard],
  ['可用范围', `${subnet.value.firstHost} – ${subnet.value.lastHost}`],
  ['地址总数 / 可用', `${subnet.value.total} / ${subnet.value.usable}`],
  ['类别 / 所填 IP 性质', `${subnet.value.ipClass} 类 · ${subnet.value.special}`],
  ['二进制', subnet.value.binary],
] : []);

const convertInput = ref('192.168.1.10');
const convertParsed = computed(() => {
  if (!convertInput.value.trim()) return { info: null, error: '' };
  try { return { info: convertIpv4(convertInput.value), error: '' }; }
  catch (e) { return { info: null, error: e.message }; }
});
const converted = computed(() => convertParsed.value.info);
const convertError = computed(() => convertParsed.value.error);
const convertRows = computed(() => converted.value ? [
  ['点分十进制', converted.value.dotted], ['整数', converted.value.integer],
  ['十六进制', converted.value.hex], ['二进制', converted.value.binary],
  ['IPv6 映射', converted.value.ipv6Mapped], ['反向 DNS', converted.value.reverseDns],
] : []);

const rangeStart = ref('192.168.1.0/29');
const rangeEnd = ref('');
const rangeParsed = computed(() => {
  if (!rangeStart.value.trim()) return { info: null, error: '' };
  try { return { info: expandRange(rangeStart.value, rangeEnd.value), error: '' }; }
  catch (e) { return { info: null, error: e.message }; }
});
const range = computed(() => rangeParsed.value.info);
const rangeError = computed(() => rangeParsed.value.error);

const macInput = ref('');
const macParsed = computed(() => {
  if (!macInput.value.trim()) return { info: null, error: '' };
  try { return { info: lookupMac(macInput.value), error: '' }; }
  catch (e) { return { info: null, error: e.message }; }
});
const macInfo = computed(() => macParsed.value.info);
const ouiDb = ref(null);
const ouiLoading = ref(false);
const ouiLoadError = ref(false);
async function loadOui() {
  if (ouiDb.value || ouiLoading.value) return;
  ouiLoading.value = true;
  try {
    const r = await fetch('/oui.json');
    if (!r.ok) throw new Error('oui http ' + r.status);
    ouiDb.value = await r.json();
  } catch { ouiDb.value = {}; ouiLoadError.value = true; }
  ouiLoading.value = false;
}
const fullVendor = computed(() => {
  if (!macInfo.value || !ouiDb.value) return null;
  const key = macInfo.value.oui.replace(/:/g, '');
  return ouiDb.value[key] || ouiDb.value[key.toLowerCase()] || null;
});
const macError = computed(() => macParsed.value.error);

const macLocal = ref(true);
const macPrefix = ref('');
const generatedMacs = ref([]);
const macGenError = ref('');
function genMacs() {
  try {
    const set = new Set();
    while (set.size < 10) set.add(generateMac({ local: macLocal.value, prefix: macPrefix.value }));
    generatedMacs.value = [...set];
    macGenError.value = '';
  } catch (e) {
    generatedMacs.value = [];
    macGenError.value = e.message;
  }
}

const ula = ref(null);
function genUla() { ula.value = generateUla(); }
onMounted(() => { genMacs(); genUla(); });watch(tab, (t) => { if (t === 'mac-lookup') loadOui(); });
</script>
