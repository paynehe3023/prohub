<template>
  <div class="theme-page max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="DNS 与 IP 查询" />
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <section class="liquid-glass p-5 sm:p-6 space-y-4">
        <div>
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
            <IconWorld class="w-4 h-4 text-ios-blue" /> 服务器代查 · 阿里/腾讯/Google DNS
          </div>
          <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">DNS 记录查询</h1>
        </div>
        <div class="flex gap-2">
          <input v-model="domain" inputmode="url" autocomplete="off" spellcheck="false" autocapitalize="none" class="flex-1 min-w-0 px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono"
            placeholder="example.com（可粘完整链接）" @keydown.enter="queryDns" />
          <select v-model="recordType" class="px-3 py-3 rounded-[16px] liquid-glass-inset text-white outline-none">
            <option v-for="t in types" :key="t" :value="t">{{ t }}</option>
          </select>
          <button type="button" :disabled="dnsBusy" @click="queryDns"
            class="px-5 py-3 rounded-[16px] btn-ios btn-ios-primary font-semibold disabled:opacity-40 shrink-0">查询</button>
        </div>
        <p v-if="dnsError" class="text-[0.875rem] text-ios-red">{{ dnsError }}</p>
        <p v-if="dnsQueriedName" class="text-[0.8125rem] text-zinc-500">查询对象：<span class="font-mono">{{ dnsQueriedName }}</span> 的 {{ dnsQueriedType }} 记录</p>
        <ul v-if="dnsRecords.length" class="space-y-1.5">
          <li v-for="(r, i) in dnsRecords" :key="i" class="px-4 py-2.5 rounded-[14px] liquid-glass-inset font-mono text-[0.875rem] text-zinc-200 break-all flex items-center gap-2"><span class="flex-1 min-w-0">{{ r }}</span><button type="button" class="shrink-0 text-ios-blue text-[0.75rem]" @click="copy(r, 'dns-' + i)">{{ copiedId === 'dns-' + i ? (copiedOk ? '已复制' : '复制失败') : '复制' }}</button></li>
        </ul>
        <p v-else-if="dnsNote" class="text-[0.875rem] text-zinc-400">{{ dnsNote }}</p>
      </section>

      <section class="liquid-glass p-5 sm:p-6 space-y-4">
        <div>
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
            <IconMapPin class="w-4 h-4 text-ios-blue" /> IP 归属地
          </div>
          <h2 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">IP 地址查询</h2>
          <p v-if="myIp" class="mt-2 text-[0.875rem] text-zinc-400">你的 IP：<button type="button" class="font-mono text-ios-blue" @click="ip = myIp; queryIp()">{{ myIp }}</button>（点击查询）</p>
        </div>
        <div class="flex gap-2">
          <input v-model="ip" inputmode="text" autocomplete="off" spellcheck="false" autocapitalize="none" class="flex-1 min-w-0 px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono"
            placeholder="8.8.8.8、IPv6 或 example.com（可粘完整链接）" @keydown.enter="queryIp" />
          <button type="button" :disabled="ipBusy" @click="queryIp"
            class="px-5 py-3 rounded-[16px] btn-ios btn-ios-primary font-semibold disabled:opacity-40 shrink-0">查询</button>
        </div>
        <p v-if="ipError" class="text-[0.875rem] text-ios-red">{{ ipError }}</p>
        <dl v-if="ipInfo" class="rounded-[16px] liquid-glass-inset p-4 space-y-2 text-[0.875rem]">
          <div v-for="row in ipRows" :key="row[0]" class="flex gap-3">
            <dt class="w-20 shrink-0 text-zinc-500">{{ row[0] }}</dt>
            <dd class="flex-1 min-w-0 text-zinc-200 break-all">{{ row[1] || '—' }}</dd>
            <button v-if="row[1]" type="button" class="shrink-0 text-ios-blue text-[0.75rem]" @click="copy(String(row[1]), 'ip-' + row[0])">{{ copiedId === 'ip-' + row[0] ? (copiedOk ? '已复制' : '复制失败') : '复制' }}</button>
          </div>
        </dl>
      </section>
    </div>
  </div>
</template>

<script setup>
import { copyText } from '../../lib/clipboard-copy';
import { ref, computed, onMounted } from 'vue';
import { IconWorld, IconMapPin } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { apiConfig } from '../../config/api';

const copiedId = ref('');
const copiedOk = ref(false);
let copyTimer;
async function copy(t, id) {
  copiedOk.value = await copyText(t);
  copiedId.value = id;
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => { copiedId.value = ''; }, 1500);
}

// 前端先归一化+校验（与服务端同一套规则）：完整 URL/带端口/带路径/尾点/大小写/中文域名
function normalizeHost(input) {
  let v = String(input || '').trim().replace(/\s+/g, '');
  if (!v) return '';
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(v)) {
    try { return new URL(v).hostname.replace(/\.$/, '').toLowerCase(); } catch { return ''; }
  }
  v = v.split(/[/?#]/)[0];
  if (v.includes('@')) v = v.split('@').pop();
  if (v.startsWith('[')) { const end = v.indexOf(']'); if (end > 0) v = v.slice(1, end); }
  else if ((v.match(/:/g) || []).length === 1) v = v.split(':')[0]; // host:port（IPv6 多冒号不动）
  v = v.replace(/\.$/, '').toLowerCase();
  try { return new URL('http://' + v).hostname.replace(/\.$/, ''); } catch { return v; }
}
const isIpv4 = (v) => /^\d{1,3}(\.\d{1,3}){3}$/.test(v) && v.split('.').every((x) => Number(x) <= 255);
const isDomain = (v) => /^[a-z0-9_]([a-z0-9_-]*[a-z0-9])?(\.[a-z0-9_]([a-z0-9_-]*[a-z0-9])?)+$/.test(v) // 放行 _dmarc/_sip._tcp 等下划线标签
  && !/^\d+$/.test(v.split('.').pop()); // 纯数字尾段不是域名（999.1.1.1 这类写错的 IP 不能当域名查）
async function fetchJson(url) {
  let r;
  try { r = await fetch(url); } catch { throw new Error('网络请求失败，请检查连接后重试'); }
  try { return await r.json(); } catch { throw new Error(`查询服务返回异常（HTTP ${r.status}），请稍后重试`); }
}
const types = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'CAA', 'SRV'];
const domain = ref('');
const recordType = ref('A');
const dnsBusy = ref(false);
const dnsRecords = ref([]);
const dnsNote = ref('');
const dnsError = ref('');
const dnsQueriedName = ref('');
const dnsQueriedType = ref('');

async function queryDns() {
  if (dnsBusy.value) return; // 回车连按不并发，免得旧结果覆盖新查询
  const name = normalizeHost(domain.value);
  dnsError.value = ''; dnsRecords.value = []; dnsNote.value = ''; dnsQueriedName.value = '';
  if (!name) { dnsError.value = '请输入域名，如 example.com（可粘完整链接）'; return; }
  if (isIpv4(name) || name.includes(':')) { dnsError.value = '这是 IP 地址：查归属地请用右侧 IP 查询，DNS 框请填域名'; return; }
  if (/^\d+(\.\d+){3}$/.test(name)) { dnsError.value = `IP 地址每段应在 0–255：${name}`; return; }
  if (!isDomain(name)) { dnsError.value = `域名格式不正确：${name}（应如 example.com，中文域名会自动转 punycode）`; return; }
  dnsBusy.value = true;
  try {
    const d = await fetchJson(`${apiConfig.baseURL}/dns?name=${encodeURIComponent(name)}&type=${recordType.value}`);
    if (!d.ok) throw new Error(d.error || '查询失败');
    dnsRecords.value = d.records || [];
    dnsNote.value = d.note || (dnsRecords.value.length ? '' : `没有查到 ${recordType.value} 记录`);
    dnsQueriedName.value = d.name || name;
    dnsQueriedType.value = d.type || recordType.value;
  } catch (e) { dnsError.value = e.message; }
  finally { dnsBusy.value = false; }
}

const ip = ref('');
const myIp = ref('');
const ipBusy = ref(false);
const ipInfo = ref(null);
const ipError = ref('');
onMounted(async () => {
  try {
    const d = await (await fetch(`${apiConfig.baseURL}/my-ip`)).json();
    myIp.value = d.ip || '';
  } catch {}
});
const ipRows = computed(() => ipInfo.value?.special ? [
  ...(ipInfo.value.resolvedFrom ? [['域名', ipInfo.value.resolvedFrom]] : []),
  ['IP', ipInfo.value.ip],
  ['类型', ipInfo.value.type],
  ['所属网段', ipInfo.value.range],
  ['说明', ipInfo.value.note],
] : ipInfo.value ? [
  ...(ipInfo.value.resolvedFrom ? [['域名', ipInfo.value.resolvedFrom]] : []),
  ['IP', ipInfo.value.ip],
  ['类型', '公网地址'],
  ['位置', [ipInfo.value.country, ipInfo.value.region, ipInfo.value.city].filter(Boolean).join(' · ')],
  ['运营商', ipInfo.value.isp],
  ['组织', ipInfo.value.org],
  ['AS', ipInfo.value.as],
  ['时区', ipInfo.value.timezone],
  ['经纬度', ipInfo.value.lat != null && ipInfo.value.lon != null ? `${ipInfo.value.lat}, ${ipInfo.value.lon}` : ''],
] : []);

async function queryIp() {
  if (ipBusy.value) return;
  const target = normalizeHost(ip.value);
  ipError.value = ''; ipInfo.value = null;
  if (!target) { ipError.value = '请输入 IP 地址或域名，如 8.8.8.8 或 example.com'; return; }
  if (/^\d+(\.\d+){3}$/.test(target) && !isIpv4(target)) {
    ipError.value = `IP 地址每段应在 0–255：${target}`;
    return;
  }
  const looksIpv6 = target.includes(':') && /^[0-9a-f:]+(\.[0-9]{1,3})?$/.test(target);
  if (!isIpv4(target) && !looksIpv6 && !isDomain(target)) {
    ipError.value = `格式不正确：${target}（应填 IPv4/IPv6 地址或域名，如 8.8.8.8、example.com）`;
    return;
  }
  ipBusy.value = true;
  try {
    const d = await fetchJson(`${apiConfig.baseURL}/ip-info?ip=${encodeURIComponent(target)}`);
    if (!d.ok) throw new Error(d.error || '查询失败');
    ipInfo.value = d;
  } catch (e) { ipError.value = e.message; }
  finally { ipBusy.value = false; }
}
</script>
