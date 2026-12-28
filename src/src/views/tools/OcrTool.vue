<template>
  <div class="theme-page max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="图片文字识别 OCR" />
    <div class="liquid-glass p-5 sm:p-6 space-y-4">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconTextScan2 class="w-4 h-4 text-ios-orange" /> 需上传服务器 · 不保留任何数据
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">图片文字识别 OCR</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">截图、拍照、扫描件提取文字，中英文识别。也可以直接 Ctrl+V 粘贴图片。</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button v-for="l in langs" :key="l.key" type="button" :disabled="busy" @click="lang = l.key"
          class="min-h-[44px] px-4 py-2 rounded-full text-[0.875rem] font-medium transition-all disabled:opacity-40"
          :class="lang === l.key ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'">{{ l.label }}</button>
      </div>
      <label class="block border-2 border-dashed rounded-[20px] p-8 text-center cursor-pointer transition-colors"
        :class="dragging ? 'border-ios-blue bg-ios-blue/10' : 'border-white/15 hover:border-ios-blue/50'"
        @dragover.prevent="dragging = true" @dragleave.prevent="dragging = false" @drop.prevent="onDrop">
        <input type="file" class="hidden" accept="image/*" @change="onFile" />
        <img v-if="preview" :src="preview" class="max-h-64 mx-auto rounded-[14px]" alt="待识别图片" />
        <template v-else>
          <IconUpload class="w-8 h-8 mx-auto text-zinc-400 mb-2" />
          <span class="text-[0.875rem] text-zinc-300 text-glass-sm">点击选择图片、拖拽到此处，或 Ctrl+V 粘贴截图</span>
        </template>
      </label>
      <p v-if="error" class="text-[0.875rem] text-ios-red">{{ error }}</p>
      <p v-if="note" class="text-[0.8125rem] text-ios-orange">{{ note }}</p>
      <div class="flex flex-wrap gap-2.5">
        <button type="button" :disabled="!file || busy" @click="run"
          class="px-6 py-3 rounded-[16px] btn-ios btn-ios-primary font-semibold disabled:opacity-40 transition-all">
          {{ busy ? '识别中…' : '开始识别' }}
        </button>
        <button v-if="busy" type="button" @click="cancelRun()"
          class="min-h-[44px] px-6 py-3 rounded-[16px] liquid-glass-inset text-zinc-200 font-semibold active:scale-[0.97] transition-all">
          取消识别
        </button>
        <button v-if="text" type="button" @click="exportTxt"
          class="px-6 py-3 rounded-[16px] liquid-glass-inset text-zinc-200 font-semibold active:scale-[0.97] transition-all">
          导出 txt
        </button>
        <button v-if="text" type="button" @click="copy"
          class="px-6 py-3 rounded-[16px] bg-ios-green text-white font-semibold active:scale-[0.97] transition-all">
          {{ copied==='ok' ? '已复制' : copied==='fail' ? '复制失败，请手动复制' : '复制文字' }}
        </button>
      </div>
      <textarea v-if="text !== null" v-model="text" rows="8" placeholder="识别结果（可编辑）"
        class="w-full px-4 py-3.5 rounded-[18px] liquid-glass-inset text-zinc-100 placeholder:text-zinc-500 outline-none resize-y text-[0.875rem] leading-relaxed"></textarea>
      <p class="text-[0.8125rem] text-zinc-500">印刷体效果最好；手写体、模糊小字准确率有限。图片只用于本次识别，服务器不保存。</p>
    </div>
  </div>
</template>

<script setup>
import { copyText } from '../../lib/clipboard-copy';
import { ref, onMounted, onBeforeUnmount } from 'vue';
import { IconTextScan2, IconUpload } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { saveBlob } from '../../lib/download';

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
const copied = ref('');
const dragging = ref(false);
const note = ref('');
let runSeq = 0;
let runController = null;
let runTimedOut = false;
let copyTimer = 0;

function setFile(f) {
  if (!f) return;
  if (!f.type || !f.type.startsWith('image/')) {
    error.value = `这不是图片文件，请选择截图或图片（PNG / JPG / WebP 等）${file.value ? '；仍保留上一张图片' : ''}`;
    return;
  }
  if (f.size > 15 * 1024 * 1024) {
    error.value = `图片不能超过 15MB${file.value ? '；仍保留上一张图片' : ''}`;
    return;
  }
  cancelRun(true); // 换图作废在途识别，旧结果不许落到新图上
  error.value = '';
  note.value = '';
  file.value = f;
  if (preview.value) URL.revokeObjectURL(preview.value);
  preview.value = URL.createObjectURL(f);
  text.value = null;
  copied.value = '';
}
function onFile(e) { setFile(e.target.files[0]); e.target.value = ''; }
function onDrop(e) {
  dragging.value = false;
  const files = [...(e.dataTransfer?.files || [])];
  const f = files.find((x) => x.type.startsWith('image/'));
  if (!f) { error.value = '拖入的不是图片文件，请拖入 JPG/PNG/WebP 图片'; return; }
  setFile(f);
  if (files.length > 1 && !error.value) note.value = '一次只识别一张，已选第一张图片。';
}
async function exportTxt() {
  if (!text.value) return;
  try { await saveBlob(new Blob([text.value], { type: 'text/plain;charset=utf-8' }), 'ocr-识别结果.txt'); }
  catch { error.value = '导出失败，请重试'; }
}
function onPaste(e) {
  const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'));
  if (item) setFile(item.getAsFile());
}
onMounted(() => window.addEventListener('paste', onPaste));
onBeforeUnmount(() => {
  window.removeEventListener('paste', onPaste);
  cancelRun(true);
  if (preview.value) URL.revokeObjectURL(preview.value);
});

function cancelRun(silent = false) {
  runSeq += 1;
  if (runController) { runController.abort(); runController = null; }
  if (busy.value) {
    busy.value = false;
    if (!silent) error.value = '已取消识别';
  }
}
// 与 PrivacyMask 一致的摆正实现：EXIF 方向摆正后生成副本上传，
// 避免服务器按存储方向识别导致横躺照片识别率差；副本同时不带 EXIF。
async function decodeImage(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch { /* 继续降级 */ }
  try {
    return await createImageBitmap(file);
  } catch { /* 继续降级 */ }
  const url = URL.createObjectURL(file);
  try {
    const el = new Image();
    await new Promise((resolve, reject) => {
      el.onload = resolve;
      el.onerror = reject;
      el.src = url;
    });
    return el;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

async function orientedUpload(file) {
  try {
    const bmp = await decodeImage(file);
    const w = bmp.width || bmp.naturalWidth;
    const h = bmp.height || bmp.naturalHeight;
    if (!w || !h) throw new Error('no size');
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; // 白底防透明 PNG 转 JPEG 黑底黑字
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bmp, 0, 0);
    bmp.close?.();
    const blob = await new Promise((resolve) => c.toBlob(resolve, 'image/jpeg', 0.92));
    if (!blob) throw new Error('encode failed');
    return { blob, name: 'ocr.jpg', oriented: true };
  } catch {
    return { blob: file, name: file.name || 'ocr-image', oriented: false };
  }
}

async function run() {
  if (!file.value || busy.value) return;
  const seq = ++runSeq;
  const currentFile = file.value;
  const currentLang = lang.value;
  busy.value = true; error.value = ''; note.value = '';
  const ctrl = new AbortController();
  runController = ctrl;
  runTimedOut = false;
  const timer = setTimeout(() => { runTimedOut = true; ctrl.abort(); }, 60000);
  try {
    const upload = await orientedUpload(currentFile);
    if (seq !== runSeq) return;
    if (!upload.oriented) note.value = '图片方向摆正失败，已按原图识别，横拍照片结果可能不准。';
    const fd = new FormData();
    fd.append('file', upload.blob, upload.name);
    fd.append('lang', currentLang);
    const res = await fetch('/video-worker/ocr', { method: 'POST', body: fd, signal: ctrl.signal });
    const data = await res.json().catch(() => ({}));
    if (seq !== runSeq) return; // 已取消/换图，旧结果丢弃
    if (!res.ok) throw new Error(data.detail || data.error || `识别失败（${res.status}）`);
    text.value = typeof data.text === 'string' ? data.text : '';
    if (!text.value) error.value = '没识别到文字，换张更清晰的图试试';
  } catch (e) {
    if (seq !== runSeq) return;
    error.value = e.name === 'AbortError'
      ? (runTimedOut ? '识别超时（60 秒），图片可能过大或服务繁忙，请缩小图片后重试' : '已取消识别')
      : (e.message || '识别失败');
  } finally {
    clearTimeout(timer);
    if (seq === runSeq) { busy.value = false; runController = null; }
  }
}
async function copy() {
  copied.value = (await copyText(text.value)) ? 'ok' : 'fail';
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => { copied.value = ''; }, 1500);
}
</script>
