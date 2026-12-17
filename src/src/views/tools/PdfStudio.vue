<template>
  <div class="theme-page max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="PDF 工具" />
    <div class="liquid-glass p-5 sm:p-6 space-y-5">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconFileTypePdf class="w-4 h-4 text-ios-blue" /> 纯前端 · 文件不上传
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">PDF 工具</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">合并多个 PDF、按页拆分提取、图片转 PDF，全部在浏览器本地完成。</p>
      </div>

      <div class="flex flex-wrap gap-2">
        <button v-for="t in tabs" :key="t.key" type="button" @click="switchTab(t.key)"
          class="px-4 py-2 rounded-full text-[0.875rem] font-medium transition-all"
          :class="tab === t.key ? 'bg-ios-blue text-white shadow-md shadow-ios-blue/20' : 'liquid-glass-inset text-zinc-300 hover:text-white'">
          {{ t.label }}
        </button>
      </div>

      <label class="block border-2 border-dashed border-white/15 hover:border-ios-blue/50 rounded-[20px] p-8 text-center cursor-pointer transition-colors">
        <input type="file" class="hidden" :accept="tab === 'img2pdf' ? 'image/*' : 'application/pdf'" multiple @change="onFiles" />
        <IconUpload class="w-8 h-8 mx-auto text-zinc-400 mb-2" />
        <span class="text-[0.875rem] text-zinc-300 text-glass-sm">{{ tab === 'img2pdf' ? '点击选择图片（可多选）' : '点击选择 PDF 文件（可多选）' }}</span>
      </label>

      <ul v-if="files.length" class="space-y-2">
        <li v-for="(f, i) in files" :key="i" class="flex items-center gap-3 px-4 py-2.5 rounded-[16px] liquid-glass-inset">
          <span class="flex-1 min-w-0 truncate text-[0.875rem] text-zinc-200">{{ f.name }}</span>
          <span class="text-[0.75rem] text-zinc-500">{{ fmtSize(f.size) }}{{ f.pages ? ` · ${f.pages} 页` : '' }}</span>
          <button v-if="i > 0" type="button" class="text-zinc-400 hover:text-white" @click="move(i, -1)" aria-label="上移"><IconArrowUp class="w-4 h-4" /></button>
          <button v-if="i < files.length - 1" type="button" class="text-zinc-400 hover:text-white" @click="move(i, 1)" aria-label="下移"><IconArrowDown class="w-4 h-4" /></button>
          <button type="button" class="text-ios-red/80 hover:text-ios-red" @click="files.splice(i, 1)" aria-label="移除"><IconX class="w-4 h-4" /></button>
        </li>
      </ul>

      <div v-if="tab === 'split' && files.length" class="space-y-2">
        <label class="block text-[0.8125rem] font-medium text-zinc-300 text-glass-sm">要提取的页码（留空 = 每页拆成一个文件）</label>
        <input v-model="pageRange" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none"
          placeholder="例如 1-3,5,8-10" />
      </div>

      <div v-if="error" class="p-4 rounded-[16px] bg-ios-red/20 border border-ios-red/30 text-[0.875rem] text-ios-red">{{ error }}</div>
      <div v-if="done" class="p-4 rounded-[16px] bg-ios-green/15 border border-ios-green/30 text-[0.875rem] text-ios-green">{{ done }}</div>

      <div class="flex flex-wrap gap-2.5">
        <button type="button" :disabled="!files.length || busy" @click="run"
          class="px-6 py-3 rounded-[16px] btn-ios btn-ios-primary font-semibold disabled:opacity-40 transition-all">
          {{ busy ? '处理中…' : actionLabel }}
        </button>
        <button v-if="resultBlob" type="button" @click="saveResult"
          class="px-6 py-3 rounded-[16px] bg-ios-green text-white font-semibold active:scale-[0.97] transition-all">
          保存文件（{{ resultName }}）
        </button>
      </div>
      <p v-if="resultBlob" class="text-[0.8125rem] text-zinc-500">手机上点「保存文件」后，在分享面板里选「存储到文件」即可保存。</p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { IconFileTypePdf, IconUpload, IconArrowUp, IconArrowDown, IconX } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { saveBlob } from '../../lib/download';

const tabs = [
  { key: 'merge', label: '合并 PDF' },
  { key: 'split', label: '拆分 / 提取页' },
  { key: 'img2pdf', label: '图片转 PDF' },
];
const tab = ref('merge');
function switchTab(key) {
  if (tab.value === key) return;
  tab.value = key;
  files.value = [];
  resultBlob.value = null;
  error.value = '';
  done.value = '';
}
const files = ref([]);
const pageRange = ref('');
const busy = ref(false);
const error = ref('');
const done = ref('');

const actionLabel = computed(() => ({ merge: '开始合并', split: '开始拆分', img2pdf: '生成 PDF' }[tab.value]));
const fmtSize = (n) => n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

async function onFiles(e) {
  error.value = ''; done.value = '';
  const list = [...e.target.files];
  e.target.value = '';
  const { PDFDocument } = await import('pdf-lib');
  for (const f of list) {
    const item = { name: f.name, size: f.size, file: f, pages: 0 };
    if (f.type === 'application/pdf') {
      try { item.pages = (await PDFDocument.load(await f.arrayBuffer())).getPageCount(); }
      catch { error.value = `「${f.name}」无法读取，可能已加密或损坏`; continue; }
    }
    files.value.push(item);
  }
}
function move(i, d) {
  const [x] = files.value.splice(i, 1);
  files.value.splice(i + d, 0, x);
}
const resultBlob = ref(null);
const resultName = ref('');
function setResult(bytes, name, type = 'application/pdf') {
  resultBlob.value = new Blob([bytes], { type });
  resultName.value = name;
}
async function saveResult() {
  if (resultBlob.value) await saveBlob(resultBlob.value, resultName.value);
}
function parseRange(text, total) {
  const pages = new Set();
  for (const part of text.split(/[,，\s]+/).filter(Boolean)) {
    const m = part.match(/^(\d+)(?:-(\d+))?$/);
    if (!m) throw new Error(`页码格式不对：${part}`);
    const a = Number(m[1]), b = m[2] ? Number(m[2]) : a;
    if (a < 1 || b > total || a > b) throw new Error(`页码超出范围（共 ${total} 页）：${part}`);
    for (let p = a; p <= b; p++) pages.add(p - 1);
  }
  return [...pages].sort((x, y) => x - y);
}

async function run() {
  busy.value = true; error.value = ''; done.value = ''; resultBlob.value = null;
  try {
    const { PDFDocument } = await import('pdf-lib');
    if (tab.value === 'merge') {
      if (files.value.length < 2) throw new Error('合并至少需要 2 个 PDF');
      const out = await PDFDocument.create();
      for (const f of files.value) {
        const src = await PDFDocument.load(await f.file.arrayBuffer());
        (await out.copyPages(src, src.getPageIndices())).forEach((p) => out.addPage(p));
      }
      setResult(await out.save(), 'merged.pdf');
      done.value = `已合并 ${files.value.length} 个文件，共 ${out.getPageCount()} 页`;
    } else if (tab.value === 'split') {
      let count = 0;
      for (const f of files.value) {
        const src = await PDFDocument.load(await f.file.arrayBuffer());
        const base = f.name.replace(/\.pdf$/i, '');
        if (pageRange.value.trim()) {
          const idx = parseRange(pageRange.value, src.getPageCount());
          const out = await PDFDocument.create();
          (await out.copyPages(src, idx)).forEach((p) => out.addPage(p));
          setResult(await out.save(), `${base}-extract.pdf`);
          count += 1;
        } else {
          const JSZip = (await import('jszip')).default;
          const zip = new JSZip();
          for (let i = 0; i < src.getPageCount(); i++) {
            const out = await PDFDocument.create();
            const [pg] = await out.copyPages(src, [i]);
            out.addPage(pg);
            zip.file(`${base}-p${i + 1}.pdf`, await out.save());
            count += 1;
          }
          setResult(await zip.generateAsync({ type: 'uint8array' }), `${base}-split.zip`, 'application/zip');
        }
      }
      done.value = `已生成 ${count} 个 PDF 文件，点下方「保存文件」下载`;
    } else {
      const out = await PDFDocument.create();
      for (const f of files.value) {
        const buf = await f.file.arrayBuffer();
        let img;
        if (f.file.type === 'image/png') img = await out.embedPng(buf);
        else if (f.file.type === 'image/jpeg') img = await out.embedJpg(buf);
        else {
          // 其他格式先经 canvas 转 PNG
          const bmp = await createImageBitmap(f.file);
          const c = document.createElement('canvas');
          c.width = bmp.width; c.height = bmp.height;
          c.getContext('2d').drawImage(bmp, 0, 0);
          const png = await new Promise((r) => c.toBlob(r, 'image/png'));
          img = await out.embedPng(await png.arrayBuffer());
        }
        const page = out.addPage([img.width, img.height]);
        page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
      }
      setResult(await out.save(), 'images.pdf');
      done.value = `已生成 PDF，共 ${out.getPageCount()} 页`;
    }
  } catch (e) {
    error.value = e.message || '处理失败';
  } finally {
    busy.value = false;
  }
}
</script>
