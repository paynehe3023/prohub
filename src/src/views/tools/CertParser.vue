<template>
  <div class="theme-page max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="SSL 证书解析" />
    <div class="liquid-glass p-5 sm:p-6 space-y-4">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconCertificate class="w-4 h-4 text-ios-blue" /> 纯前端 · 证书不上传
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">SSL 证书解析</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">贴 PEM 证书，看域名、颁发者、到期时间还剩多少天，不用敲 openssl。</p>
      </div>
      <textarea v-model="input" rows="7" spellcheck="false" placeholder="-----BEGIN CERTIFICATE-----&#10;MIIB...&#10;-----END CERTIFICATE-----"
        class="w-full px-4 py-3.5 rounded-[18px] liquid-glass-inset text-zinc-100 placeholder:text-zinc-500 outline-none resize-y font-mono text-[0.75rem] leading-relaxed"></textarea>
      <label class="inline-block px-4 py-2 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition cursor-pointer">
        导入 .pem/.crt 文件
        <input type="file" class="hidden" accept=".pem,.crt,.cer,.txt" @change="onFile" />
      </label>
      <p v-if="error" class="text-[0.875rem] text-ios-red">{{ error }}</p>
      <template v-if="cert">
        <div class="rounded-[18px] p-4" :class="cert.expired ? 'bg-ios-red/15 border border-ios-red/30' : (cert.notYetValid || cert.daysLeft <= 30) ? 'bg-ios-orange/15 border border-ios-orange/30' : 'bg-ios-green/15 border border-ios-green/30'">
          <p class="text-[0.9375rem] font-semibold" :class="cert.expired ? 'text-ios-red' : (cert.notYetValid || cert.daysLeft <= 30) ? 'text-ios-orange' : 'text-ios-green'">
            {{ cert.expired ? '证书已过期' : cert.notYetValid ? '证书尚未生效' : cert.daysLeft <= 1 ? '证书有效，今天内到期' : `证书有效，还剩 ${cert.daysLeft} 天` }}
          </p>
          <p class="mt-1 text-[0.8125rem] text-zinc-300">{{ fmt(cert.notBefore) }} 至 {{ fmt(cert.notAfter) }}</p>
          <p v-if="cert.certCount > 1" class="mt-1 text-[0.8125rem] text-zinc-300">检测到证书链共 {{ cert.certCount }} 张证书，以下解析的是第一张（叶子证书）。</p>
          <p v-if="cert.selfSigned" class="mt-1 text-[0.8125rem] text-zinc-300">主体与颁发者相同，这是一张自签证书（浏览器默认不信任）。</p>
        </div>
        <dl class="space-y-2">
          <div v-for="row in rows" :key="row[0]" class="flex items-baseline justify-between gap-3 rounded-[14px] liquid-glass-inset px-4 py-2.5">
            <dt class="text-[0.8125rem] text-zinc-400 shrink-0">{{ row[0] }}</dt>
            <dd class="text-[0.875rem] text-zinc-100 text-right break-all">{{ row[1] }}</dd>
          </div>
        </dl>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { IconCertificate } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { parseCertificate, sha256Fingerprint } from '../../lib/x509';

const input = ref('');
const fingerprint = ref('');
async function onFile(e) {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  const buf = new Uint8Array(await f.arrayBuffer());
  const text = new TextDecoder().decode(buf);
  if (text.includes('-----BEGIN CERTIFICATE-----')) { input.value = text; return; }
  // DER 二进制证书（.cer/.der 常见）：转成 PEM 再解析
  if (buf[0] === 0x30) {
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    const b64 = btoa(bin).replace(/(.{64})/g, '$1\n');
    input.value = `-----BEGIN CERTIFICATE-----\n${b64}\n-----END CERTIFICATE-----`;
    return;
  }
  input.value = text;
}
const parsed = computed(() => {
  if (!input.value.trim()) return { cert: null, error: '' };
  try { return { cert: parseCertificate(input.value), error: '' }; }
  catch (e) { return { cert: null, error: e.message }; }
});
const cert = computed(() => parsed.value.cert);
const error = computed(() => parsed.value.error);
let fpSeq = 0;
watch(cert, async (c) => {
  const seq = ++fpSeq;
  const fp = c ? await sha256Fingerprint(c.der) : '';
  if (seq === fpSeq) fingerprint.value = fp;
});
const nameStr = (items) => items.map((i) => `${i.label.split(' ')[0]}=${i.value}`).join(', ');
const fmt = (d) => d.toLocaleString('zh-CN', { hour12: false });
const rows = computed(() => cert.value ? [
  ['主体', nameStr(cert.value.subject)],
  ['颁发者', nameStr(cert.value.issuer)],
  ['备用名 (SAN)', cert.value.san.join(', ') || '无'],
  ['公钥', cert.value.publicKey],
  ['签名算法', cert.value.signatureAlgorithm],
  ['序列号', cert.value.serial],
  ['SHA-256 指纹', fingerprint.value || '计算中…'],
] : []);
</script>
