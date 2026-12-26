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
          <input v-model="domain" class="flex-1 min-w-0 px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono"
            placeholder="example.com（可粘完整链接）" @keydown.enter="queryDns" />
          <select v-model="recordType" class="px-3 py-3 rounded-[16px] liquid-glass-inset text-white outline-none">
            <option v-for="t in types" :key="t" :value="t">{{ t }}</option>
          </select>
          <button type="button" :disabled="dnsBusy" @click="queryDns"
            class="px-5 py-3 rounded-[16px] btn-ios btn-ios-primary font-semibold disabled:opacity-40 shrink-0">查询</button>
        </div>
        <p v-if="dnsError" class="text-[0.875rem] text-ios-red">{{ dnsError }}</p>
        <ul v-if="dnsRecords.length" class="space-y-1.5">
          <li v-for="(r, i) in dnsRecords" :key="i" class="px-4 py-2.5 rounded-[14px] liquid-glass-inset font-mono text-[0.875rem] text-zinc-200 break-all flex items-center gap-2"><span class="flex-1 min-w-0">{{ r }}</span><button type="button" class="shrink-0 text-ios-blue text-[0.75rem]" @click="copy(r)">{{ copied === r ? '已复制' : copied === '__fail__' ? '复制失败' : '复制' }}</button></li>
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
          <input v-model="ip" class="flex-1 min-w-0 px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono"
            placeholder="8.8.8.8 或 example.com" @keydown.enter="queryIp" />
          <button type="button" :disabled="ipBusy" @click="queryIp"
            class="px-5 py-3 rounded-[16px] btn-ios btn-ios-primary font-semibold disabled:opacity-40 shrink-0">查询</button>
        </div>
        <p v-if="ipError" class="text-[0.875rem] text-ios-red">{{ ipError }}</p>
        <dl v-if="ipInfo" class="rounded-[16px] liquid-glass-inset p-4 space-y-2 text-[0.875rem]">
          <div v-for="row in ipRows" :key="row[0]" class="flex gap-3">
            <dt class="w-20 shrink-0 text-zinc-500">{{ row[0] }}</dt>
            <dd class="flex-1 min-w-0 text-zinc-200 break-all">{{ row[1] || '—' }}</dd>
            <button v-if="row[1]" type="button" class="shrink-0 text-ios-blue text-[0.75rem]" @click="copy(String(row[1]))">{{ copied === String(row[1]) ? '已复制' : copied === '__fail__' ? '复制失败' : '复制' }}</button>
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

const copied = ref('');
async function copy(t) {
  copied.value = (await copyText(t)) ? t : '__fail__';
  setTimeout(() => { copied.value = ''; }, 1500);
}
const types = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS'];
const domain = ref('');
const recordType = ref('A');
const dnsBusy = ref(false);
const dnsRecords = ref([]);
const dnsNote = ref('');
const dnsError = ref('');

async function queryDns() {
  dnsBusy.value = true; dnsError.value = ''; dnsRecords.value = []; dnsNote.value = '';
  try {
    const r = await fetch(`${apiConfig.baseURL}/dns?name=${encodeURIComponent(domain.value.trim())}&type=${recordType.value}`);
    const d = await r.json();
    if (!d.ok) throw new Error(d.error || '查询失败');
    dnsRecords.value = d.records || [];
    dnsNote.value = d.note || '';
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
  ['经纬度', ipInfo.value.lat != null ? `${ipInfo.value.lat}, ${ipInfo.value.lon}` : ''],
] : []);

async function queryIp() {
  ipBusy.value = true; ipError.value = ''; ipInfo.value = null;
  try {
    const r = await fetch(`${apiConfig.baseURL}/ip-info?ip=${encodeURIComponent(ip.value.trim())}`);
    const d = await r.json();
    if (!d.ok) throw new Error(d.error || '查询失败');
    ipInfo.value = d;
  } catch (e) { ipError.value = e.message; }
  finally { ipBusy.value = false; }
}
</script>
