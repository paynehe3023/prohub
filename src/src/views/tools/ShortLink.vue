<template>
  <div class="theme-page max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="短链接生成" />
    <div class="liquid-glass p-5 sm:p-6 space-y-5">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconLink class="w-4 h-4 text-ios-blue" /> 长期有效 · 不跳广告
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">短链接生成</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">把长链接缩成 prohub.paynehe.me/s/xxxxxxx，适合分享、印刷和发朋友圈。</p>
      </div>

      <div class="flex flex-col sm:flex-row gap-2.5">
        <input v-model="input" class="flex-1 px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none"
          placeholder="粘贴要缩短的链接，如 example.com/page（自动补 https://）" @keydown.enter="create" />
        <button type="button" :disabled="busy || !input.trim()" @click="create"
          class="px-6 py-3 rounded-[16px] btn-ios btn-ios-primary font-semibold disabled:opacity-40 transition-all shrink-0">
          {{ busy ? '生成中…' : '生成短链' }}
        </button>
      </div>
      <p v-if="error" class="text-[0.875rem] text-ios-red">{{ error }}</p>
      <p class="text-[0.75rem] text-zinc-500 leading-relaxed">仅供合法用途，禁止用于钓鱼、诈骗等违法活动；仿冒官方品牌的域名会被拒绝。接到举报的短链将被删除并配合有关部门处理。</p>

      <div v-if="result" class="rounded-[16px] liquid-glass-inset p-4 space-y-4">
        <div class="flex flex-wrap items-center gap-3">
          <a :href="result" target="_blank" rel="noopener" class="flex-1 min-w-0 break-all font-mono text-ios-blue">{{ result }}</a>
          <button type="button" class="px-4 py-2 min-h-[40px] rounded-full bg-ios-blue text-white text-[0.875rem] font-medium active:scale-[0.97] transition" @click="copy(result)">
            {{ copied==='ok' ? '已复制' : copied==='fail' ? '复制失败，请手动复制' : '复制' }}
          </button>
        </div>
        <div v-if="qrDataUrl" class="flex flex-wrap items-center gap-4">
          <img :src="qrDataUrl" alt="短链接二维码" class="w-36 h-36 rounded-[14px] bg-white p-2" />
          <div class="space-y-2">
            <p class="text-[0.8125rem] text-zinc-400">扫码打开短链接，适合印刷、海报和线下分享。</p>
            <button type="button" class="px-4 min-h-[40px] rounded-full liquid-glass-inset text-zinc-100 text-[0.875rem] font-medium active:scale-[0.97] transition" @click="downloadQr">下载二维码 PNG</button>
          </div>
        </div>
      </div>

      <div v-if="history.length" class="space-y-2">
        <p class="text-[0.8125rem] font-medium text-zinc-300">我生成的（保存在本浏览器）</p>
        <ul class="space-y-1.5">
          <li v-for="h in history" :key="h.short" class="flex items-center gap-3 px-4 py-2.5 rounded-[14px] liquid-glass-inset">
            <a :href="h.short" target="_blank" rel="noopener" class="font-mono text-[0.875rem] text-ios-blue shrink-0">{{ h.short.replace(/^https?:\/\//, '') }}</a>
            <span class="flex-1 min-w-0 truncate text-[0.8125rem] text-zinc-500">{{ h.long }}</span>
            <span v-if="h.clicks !== undefined" class="text-[0.75rem] text-zinc-500 shrink-0">{{ h.clicks }} 次点击</span>
            <button type="button" class="text-zinc-400 hover:text-white shrink-0" @click="copyHistory(h)" aria-label="复制">
              <span v-if="copiedHistory === 'fail:' + h.short" class="text-[0.75rem] text-ios-red">复制失败</span>
              <IconCheck v-else-if="copiedHistory === h.short" class="w-4 h-4 text-ios-green" />
              <IconCopy v-else class="w-4 h-4" />
            </button>
            <button type="button" :disabled="removing === h.short" class="text-zinc-500 hover:text-ios-red shrink-0 text-[0.75rem] disabled:opacity-40" @click="remove(h)">{{ removing === h.short ? '删除中…' : '删除' }}</button>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup>
import { copyText } from '../../lib/clipboard-copy';
import { ref, onMounted } from 'vue';
import { IconLink, IconCopy, IconCheck } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { apiConfig } from '../../config/api';
import QRCode from 'qrcode';
import { saveBlob } from '../../lib/download';

const input = ref('');
const busy = ref(false);
const error = ref('');
const result = ref('');
const copied = ref('');
const qrDataUrl = ref('');
const KEY = 'prohub-short-history';
// 本地历史可能被改坏/是旧格式：只保留结构完整的条目，避免模板渲染崩掉整页
const history = ref((() => {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((h) => h && typeof h.short === 'string' && typeof h.long === 'string');
  } catch { return []; }
})());
const copiedHistory = ref('');
const removing = ref('');

let copyTimer = null;
async function copy(t) {
  copied.value = (await copyText(t)) ? 'ok' : 'fail';
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => { copied.value = ''; }, 1500);
}
let copyHistoryTimer = null;
async function copyHistory(h) {
  // 历史条目的复制反馈必须落在被点的条目上，不能只改结果区的按钮状态
  copiedHistory.value = (await copyText(h.short)) ? h.short : 'fail:' + h.short;
  clearTimeout(copyHistoryTimer);
  copyHistoryTimer = setTimeout(() => { copiedHistory.value = ''; }, 1500);
}

// 等价输入归一化：无协议补 https://。host:port（如 example.com:8080/p、
// localhost:3000）若原样发给服务器，会被误判成 scheme 而拒绝，这里先补协议；
// javascript:/mailto: 等带 scheme 的原样交给服务器校验拒绝。
function normalizeUrl(input) {
  const raw = input.trim();
  if (!raw) return raw;
  if (/^\/\//.test(raw)) return 'https:' + raw;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(raw)) return raw;
  if (/^[^/\s?#]+:\d+(?:[/?#]|$)/.test(raw)) return 'https://' + raw;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw)) return raw;
  return 'https://' + raw;
}
// 请求超时信号：老浏览器没有 AbortSignal.timeout 时降级为手动 abort
function timeoutSignal(ms) {
  if (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) return AbortSignal.timeout(ms);
  const ctrl = new AbortController();
  setTimeout(() => ctrl.abort(), ms);
  return ctrl.signal;
}
function serverError(message) {
  const e = new Error(message);
  e.fromServer = true;
  return e;
}

async function create() {
  // 回车也能触发：生成中/空输入时直接返回，避免重复生成多条短链
  if (busy.value || !input.value.trim()) return;
  busy.value = true; error.value = ''; result.value = ''; qrDataUrl.value = '';
  const url = normalizeUrl(input.value);
  try {
    const r = await fetch(`${apiConfig.baseURL}/short`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
      signal: timeoutSignal(15000),
    });
    const d = await r.json().catch(() => null);
    if (!d) throw serverError('服务器响应异常，请稍后重试');
    if (!r.ok || !d.ok) throw serverError(d.error || '生成失败');
    if (!d.path) throw serverError('服务器响应异常，请稍后重试');
    result.value = `${location.origin}${d.path}`;
    try {
      qrDataUrl.value = await QRCode.toDataURL(result.value, { width: 512, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } });
    } catch {
      qrDataUrl.value = '';
      error.value = '短链已生成，但二维码生成失败，可直接复制短链接使用';
    }
    history.value = [{ id: d.id, short: result.value, long: url, clicks: 0 },
      ...history.value.filter((h) => h.short !== result.value)].slice(0, 20);
    try { localStorage.setItem(KEY, JSON.stringify(history.value)); } catch {}
  } catch (e) {
    error.value = e?.name === 'TimeoutError' || e?.name === 'AbortError'
      ? '请求超时，请检查网络后重试'
      : e?.fromServer ? e.message : '网络请求失败，请检查网络后重试';
  } finally {
    busy.value = false;
  }
}
async function downloadQr() {
  if (!qrDataUrl.value) return;
  try {
    const blob = await (await fetch(qrDataUrl.value)).blob();
    await saveBlob(blob, 'short-link-qrcode.png');
  } catch {
    error.value = '二维码下载失败，请长按/右键二维码图片保存';
  }
}
function saveHistory() { try { localStorage.setItem(KEY, JSON.stringify(history.value)); } catch {} }
async function remove(h) {
  if (removing.value) return;
  const id = h.id || h.short.split('/s/')[1];
  if (!id) {
    // 记录损坏、解析不出 id：只清本地条目，并明说服务器上的短链没有被删
    history.value = history.value.filter((x) => x.short !== h.short);
    saveHistory();
    error.value = '这条记录已损坏，已从本地列表移除（服务器短链未删除）';
    return;
  }
  if (!window.confirm('删除后该短链立即失效，确定删除？')) return;
  removing.value = h.short;
  try {
    const r = await fetch(`${apiConfig.baseURL}/short/${id}`, { method: 'DELETE', signal: timeoutSignal(15000) });
    const d = await r.json().catch(() => null);
    if (!d) throw serverError('服务器响应异常，请稍后重试');
    if (!r.ok || !d.ok) throw serverError(d.error || '删除失败');
    history.value = history.value.filter((x) => x.short !== h.short);
    saveHistory();
  } catch (e) {
    error.value = e?.name === 'TimeoutError' || e?.name === 'AbortError'
      ? '删除请求超时，短链可能未删除，请刷新后确认'
      : e?.fromServer ? e.message : '网络请求失败，短链未删除';
  } finally {
    removing.value = '';
  }
}
onMounted(async () => {
  for (const h of history.value) {
    const id = h.id || h.short.split('/s/')[1];
    if (!id) continue;
    try {
      const r = await fetch(`${apiConfig.baseURL}/short/${id}/stats`, { signal: timeoutSignal(10000) });
      const d = await r.json().catch(() => null);
      if (d?.ok) h.clicks = d.clicks;
      // 服务器明确说不存在/已失效时清掉旧点击数，不再展示过期数字；
      // 网络失败则保留本地缓存值
      else if (r.status === 404) h.clicks = undefined;
    } catch {}
  }
  saveHistory();
});
</script>
