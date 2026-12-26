<template>
  <div class="theme-page max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="文本格式化工具" />

    <div class="space-y-4">
      <section class="liquid-glass p-5">
        <div class="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
          <div>
            <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
              <IconFileText class="w-4 h-4 text-ios-blue" />
              纯前端 · 安全处理
            </div>
            <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">文本格式化工具</h1>
            <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">JSON、Base64、URL 与文本统计，一站式完成常见文本处理。</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button v-for="mode in modes" :key="mode.key" type="button" @click="switchMode(mode.key)" class="px-3 py-2 rounded-full text-[0.8125rem] font-medium transition-all" :class="activeMode === mode.key ? 'bg-ios-blue text-white shadow-md shadow-ios-blue/20' : 'liquid-glass-inset text-zinc-300 hover:text-white'">{{ mode.label }}</button>
          </div>
        </div>
      </section>

      <div class="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <section class="liquid-glass p-5 space-y-4">
          <div class="flex items-center justify-between gap-3">
            <div><h2 class="text-base font-semibold text-white text-glass">输入文本</h2><p class="text-[0.75rem] text-zinc-500 text-glass-sm">{{ modeDescription }}</p></div>
            <button type="button" @click="clearText" class="text-[0.75rem] text-zinc-400 hover:text-white transition-colors">清空</button>
          </div>
          <textarea v-model="inputText" spellcheck="false" class="w-full min-h-[360px] resize-y rounded-[20px] liquid-glass-inset p-4 text-[0.875rem] leading-relaxed text-white placeholder:text-zinc-500 outline-none font-mono" :placeholder="placeholder"></textarea>
          <div v-if="activeMode === 'url'" class="flex flex-wrap items-center gap-2">
            <span class="text-[0.8125rem] text-zinc-400">编码范围</span>
            <button type="button" @click="urlEncodeMode = 'param'" class="px-3 py-1.5 rounded-full text-[0.8125rem] font-medium transition" :class="urlEncodeMode === 'param' ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300'">仅参数值（保留链接结构）</button>
            <button type="button" @click="urlEncodeMode = 'full'" class="px-3 py-1.5 rounded-full text-[0.8125rem] font-medium transition" :class="urlEncodeMode === 'full' ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300'">整串编码</button>
          </div>
          <div class="flex flex-wrap gap-2">
            <button v-for="action in actions" :key="action.key" type="button" @click="runAction(action.key)" class="btn-ios btn-ios-primary inline-flex items-center gap-2">{{ action.label }}</button>
          </div>
        </section>

        <section class="liquid-glass p-5 space-y-4">
          <div class="flex items-center justify-between gap-3">
            <div><h2 class="text-base font-semibold text-white text-glass">处理结果</h2><p class="text-[0.75rem] text-zinc-500 text-glass-sm">{{ statusMessage }}</p></div>
            <div class="flex gap-2">
              <button type="button" @click="copyResult" class="btn-ios btn-ios-glass inline-flex shrink-0 items-center gap-2 whitespace-nowrap"><IconCheck v-if="copyHint" class="w-4 h-4 text-ios-green" /><IconCopy v-else class="w-4 h-4" />{{ copyHint || '复制' }}</button>
              <button type="button" @click="downloadResult" class="btn-ios btn-ios-glass inline-flex shrink-0 items-center gap-2 whitespace-nowrap"><IconDownload class="w-4 h-4" />下载</button>
            </div>
          </div>
          <textarea v-model="resultText" readonly spellcheck="false" class="w-full min-h-[360px] resize-y rounded-[20px] liquid-glass-inset p-4 text-[0.875rem] leading-relaxed text-white outline-none font-mono"></textarea>
          <p class="text-[0.75rem] text-zinc-500">下方统计对象：{{ resultText ? '处理结果' : '输入文本' }}</p>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div class="liquid-glass-inset p-3"><p class="text-[0.6875rem] text-zinc-500 text-glass-sm">字符数</p><p class="mt-1 text-lg font-semibold text-white text-glass">{{ stats.characters }}</p></div>
            <div class="liquid-glass-inset p-3"><p class="text-[0.6875rem] text-zinc-500 text-glass-sm">UTF-8 字节</p><p class="mt-1 text-lg font-semibold text-white text-glass">{{ stats.bytes }}</p></div>
            <div class="liquid-glass-inset p-3"><p class="text-[0.6875rem] text-zinc-500 text-glass-sm">行数</p><p class="mt-1 text-lg font-semibold text-white text-glass">{{ stats.lines }}</p></div>
            <div class="liquid-glass-inset p-3"><p class="text-[0.6875rem] text-zinc-500 text-glass-sm">词数</p><p class="mt-1 text-lg font-semibold text-white text-glass">{{ stats.words }}</p></div>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup>
import { copyText } from '../../lib/clipboard-copy';
import { computed, ref } from 'vue';
import { useHead } from '@vueuse/head';
import { IconFileText, IconCopy, IconCheck, IconDownload } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { saveBlob } from '../../lib/download';

const description = '在线文本格式化工具，支持 JSON 格式化、压缩、校验、UTF-8 Base64、URL 编解码、文本统计和复制下载。';
useHead({ title: '文本格式化工具 - proHub', meta: [{ name: 'description', content: description }, { name: 'keywords', content: 'JSON格式化,Base64,URL编解码,文本统计,文本工具' }] });

const modes = [{ key: 'json', label: 'JSON' }, { key: 'base64', label: 'Base64' }, { key: 'url', label: 'URL' }, { key: 'text', label: '文本处理' }, { key: 'stats', label: '文本统计' }];
const activeMode = ref('json');
const inputText = ref('{\n  "name": "proHub",\n  "type": "toolbox"\n}');
const resultText = ref(inputText.value);
const statusMessage = ref('输入内容后选择操作');
const copyHint = ref('');
const urlEncodeMode = ref('param');
const modeDescription = computed(() => ({ json: '格式化、压缩或校验 JSON 数据', base64: '使用 UTF-8 安全处理中文文本', url: '编码或还原 URL 与查询参数', text: '转换大小写或清理多余空白', stats: '实时查看文本规模与字符构成' }[activeMode.value]));
const placeholder = computed(() => ({ json: '{"key":"value"}', base64: '请输入要编码或解码的文本', url: 'https://example.com/search?q=你好', text: '请输入需要处理的文本', stats: '请输入或粘贴需要统计的文本' }[activeMode.value]));
const actions = computed(() => ({ json: [{ key: 'format', label: '格式化' }, { key: 'minify', label: '压缩' }, { key: 'validate', label: '校验' }], base64: [{ key: 'encode', label: '编码' }, { key: 'decode', label: '解码' }], url: [{ key: 'encode', label: '编码' }, { key: 'decode', label: '解码' }], text: [{ key: 'upper', label: '转大写' }, { key: 'lower', label: '转小写' }, { key: 'trim', label: '清理首尾空白' }, { key: 'collapse', label: '合并多余空白' }], stats: [{ key: 'analyze', label: '更新统计' }] }[activeMode.value]));
const stats = computed(() => { const value = resultText.value || inputText.value; return { characters: [...value].length, bytes: new TextEncoder().encode(value).length, lines: value ? value.split(/\r\n|\r|\n/).length : 0, words: value.trim() ? value.trim().split(/\s+/).length : 0 }; });

function parseJson() { return JSON.parse(inputText.value); }
function runAction(action) {
  try {
    if (activeMode.value === 'json') {
      const data = parseJson();
      if (action === 'format') resultText.value = JSON.stringify(data, null, 2);
      if (action === 'minify') resultText.value = JSON.stringify(data);
      if (action === 'validate') resultText.value = 'JSON 校验通过\n\n类型：' + (Array.isArray(data) ? 'Array' : typeof data);
      const bigInt = /(?:^|[^\d.])-?\d{16,}(?![\d.])/.test(inputText.value);
      statusMessage.value = (action === 'validate' ? 'JSON 有效' : '处理完成')
        + (bigInt ? '（警告：检测到 16 位以上整数，超出 JS 安全整数范围，结果可能丢精度，请改用字符串保存）' : '');
    } else if (activeMode.value === 'base64') {
      resultText.value = action === 'encode' ? encodeBase64(inputText.value) : decodeBase64(inputText.value.trim());
      statusMessage.value = action === 'encode' ? 'Base64 编码完成' : 'Base64 解码完成';
    } else if (activeMode.value === 'url') {
      resultText.value = action === 'encode' ? encodeUrl(inputText.value) : decodeURIComponent(inputText.value);
      statusMessage.value = action === 'encode'
        ? (urlEncodeMode.value === 'param' ? 'URL 编码完成（仅参数值，链接结构保留）' : 'URL 编码完成（整串）')
        : 'URL 解码完成';
    } else if (activeMode.value === 'text') {
      const transforms = { upper: (value) => value.toUpperCase(), lower: (value) => value.toLowerCase(), trim: (value) => value.trim(), collapse: (value) => value.replace(/\s+/g, ' ') };
      resultText.value = transforms[action](inputText.value);
      statusMessage.value = '文本处理完成';
    } else { resultText.value = inputText.value; statusMessage.value = '统计已更新'; }
  } catch (error) {
    resultText.value = '';
    const hints = { json: 'JSON 格式错误，请检查括号、引号和逗号是否完整', base64: 'Base64 内容无效，请确认粘贴的是完整的 Base64 文本', url: 'URL 编码内容无效，请检查 % 后面的字符' };
    const detail = error && error.message ? `（${error.message}）` : '';
    statusMessage.value = (error && error.userMessage) || ((hints[activeMode.value] || '处理失败，请检查输入内容') + detail);
  }
}
function encodeUrl(value) {
  const input = value.trim();
  if (urlEncodeMode.value === 'full') return encodeURIComponent(input);
  // 仅参数值：完整 URL 只编码查询参数的值，保留 scheme/域名/路径结构
  try {
    const url = new URL(input);
    if (url.search) {
      const params = new URLSearchParams(url.search);
      const encoded = [...params.entries()].map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
      const auth = url.username ? `${url.username}${url.password ? ':' + url.password : ''}@` : '';
      const base = url.origin !== 'null' ? `${url.protocol}//${auth}${url.host}` : `${url.protocol}//${auth}${url.host}`;
      return `${base}${encodeURI(url.pathname)}?${encoded}${encodeURI(url.hash)}`;
    }
    return input;
  } catch { /* 不是完整 URL，按查询串/参数值处理 */ }
  if (/^[^=\s&]+=[^&]*(?:&[^=\s&]+=[^&]*)*$/.test(input)) {
    return input.split('&').map((pair) => {
      const i = pair.indexOf('=');
      let v = pair.slice(i + 1);
      try { v = decodeURIComponent(v); } catch { /* 原样编码 */ }
      return `${pair.slice(0, i)}=${encodeURIComponent(v)}`;
    }).join('&');
  }
  return encodeURIComponent(input);
}
function encodeBase64(value) { const bytes = new TextEncoder().encode(value); let binary = ''; bytes.forEach((byte) => { binary += String.fromCharCode(byte); }); return btoa(binary); }
function decodeBase64(value) {
  // 兼容 URL-safe Base64（- _）与缺失 padding
  let normalized = value.replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(normalized)) {
    const e = new Error('invalid base64'); e.userMessage = 'Base64 内容无效：含非法字符，请确认粘贴完整（支持标准与 URL-safe 两种）'; throw e;
  }
  while (normalized.length % 4) normalized += '=';
  let binary;
  try { binary = atob(normalized); } catch {
    const e = new Error('invalid base64'); e.userMessage = 'Base64 内容无效，请确认粘贴的是完整的 Base64 文本'; throw e;
  }
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    const e = new Error('not utf-8');
    e.userMessage = `解码成功但结果不是 UTF-8 文本（共 ${bytes.length} 字节，可能是图片/文件等二进制数据），无法以文本显示`;
    throw e;
  }
}
function switchMode(key) { if (activeMode.value === key) return; activeMode.value = key; resultText.value = ''; statusMessage.value = '输入内容后选择操作'; }
function clearText() { inputText.value = ''; resultText.value = ''; statusMessage.value = '已清空'; }
async function copyResult() {
  if (!resultText.value) { statusMessage.value = '还没有处理结果，先点左侧操作按钮生成'; return; }
  copyHint.value = (await copyText(resultText.value)) ? '已复制' : '复制失败，请手动选中复制';
  window.setTimeout(() => { copyHint.value = ''; }, 1600);
}
async function downloadResult() {
  if (!resultText.value) { statusMessage.value = '还没有处理结果，先点左侧操作按钮生成'; return; }
  await saveBlob(new Blob([resultText.value], { type: 'text/plain;charset=utf-8' }), `prohub-${activeMode.value}.txt`);
}
</script>
