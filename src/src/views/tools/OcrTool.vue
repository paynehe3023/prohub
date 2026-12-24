<template>
  <div class="theme-page max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="图片文字识别 OCR" />
    <div class="liquid-glass p-5 sm:p-6 space-y-4">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconScanText class="w-4 h-4 text-ios-orange" /> 需上传服务器 · 不保留任何数据
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">图片文字识别 OCR</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">截图、拍照、扫描件提取文字，中英文识别。也可以直接 Ctrl+V 粘贴图片。</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button v-for="l in langs" :key="l.key" type="button" @click="lang = l.key"
          class="px-4 py-2 rounded-full text-[0.875rem] font-medium transition-all"
          :class="lang === l.key ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'">{{ l.label }}</button>
      </div>
      <label class="block border-2 border-dashed border-white/15 hover:border-ios-blue/50 rounded-[20px] p-8 text-center cursor-pointer transition-colors">
        <input type="file" class="hidden" accept="image/*" @change="onFile" />
        <img v-if="preview" :src="preview" class="max-h-64 mx-auto rounded-[14px]" alt="待识别图片" />
        <template v-else>
          <IconUpload class="w-8 h-8 mx-auto text-zinc-400 mb-2" />
          <span class="text-[0.875rem] text-zinc-300 text-glass-sm">点击选择图片，或 Ctrl+V 粘贴截图</span>
        </template>
      </label>
      <p v-if="error" class="text-[0.875rem] text-ios-red">{{ error }}</p>
      <div class="flex flex-wrap gap-2.5">
        <button type="button" :disabled="!file || busy" @click="run"
          class="px-6 py-3 rounded-[16px] btn-ios btn-ios-primary font-semibold disabled:opacity-40 transition-all">
          {{ busy ? '识别中…' : '开始识别' }}
        </button>
        <button v-if="text" type="button" @click="copy"
          class="px-6 py-3 rounded-[16px] bg-ios-green text-white font-semibold active:scale-[0.97] transition-all">
          {{ copied ? '已复制' : '复制文字' }}
        </button>
      </div>
      <textarea v-if="text !== null" v-model="text" rows="8" placeholder="识别结果（可编辑）"
        class="w-full px-4 py-3.5 rounded-[18px] liquid-glass-inset text-zinc-100 placeholder:text-zinc-500 outline-none resize-y text-[0.875rem] leading-relaxed"></textarea>
      <p class="text-[0.8125rem] text-zinc-500">印刷体效果最好；手写体、模糊小字准确率有限。图片只用于本次识别，服务器不保存。</p>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue';
import { IconScanText, IconUpload } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';

const langs = [
  { key: 'chi_sim+eng', label: '中英文' },
  { key: 'chi_sim', label: '中文' },
  { key: 'eng', label: '英文' },
];
const lang = ref('chi_sim+eng');
const file = ref(null);
const preview = ref('');
const text = ref(null);
const error = ref('');
const busy = ref(false);
const copied = ref(false);

function setFile(f) {
  if (!f) return;
  if (f.size > 15 * 1024 * 1024) { error.value = '图片不能超过 15MB'; return; }
  error.value = '';
  file.value = f;
  preview.value = URL.createObjectURL(f);
  text.value = null;
}
function onFile(e) { setFile(e.target.files[0]); e.target.value = ''; }
function onPaste(e) {
  const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'));
  if (item) setFile(item.getAsFile());
}
onMounted(() => window.addEventListener('paste', onPaste));
onBeforeUnmount(() => window.removeEventListener('paste', onPaste));

async function run() {
  busy.value = true; error.value = '';
  try {
    const fd = new FormData();
    fd.append('file', file.value);
    fd.append('lang', lang.value);
    const res = await fetch('/video-worker/ocr', { method: 'POST', body: fd });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || data.error || `识别失败（${res.status}）`);
    text.value = data.text || '';
    if (!text.value) error.value = '没识别到文字，换张更清晰的图试试';
  } catch (e) {
    error.value = e.message || '识别失败';
  } finally { busy.value = false; }
}
async function copy() {
  try { await navigator.clipboard.writeText(text.value); } catch {}
  copied.value = true; setTimeout(() => { copied.value = false; }, 1500);
}
</script>
