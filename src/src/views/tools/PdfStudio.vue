<template>
  <div class="theme-page max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="PDF 工具" />
    <div class="liquid-glass p-5 sm:p-6 space-y-5">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconFileTypePdf class="w-4 h-4 text-ios-blue" /> 纯前端 · 文件不上传
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">PDF 工具</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">合并、拆分、旋转、加水印、加页码、删页、图片转 PDF、隐私打码、签名盖章、压缩瘦身，全部在浏览器本地完成，文件不上传。</p>
      </div>

      <div class="flex flex-wrap gap-2">
        <button v-for="t in tabs" :key="t.key" type="button" @click="switchTab(t.key)"
          class="px-4 min-h-[40px] rounded-full text-[0.875rem] font-medium transition-all"
          :class="tab === t.key ? 'bg-ios-blue text-white shadow-md shadow-ios-blue/20' : 'liquid-glass-inset text-zinc-300 hover:text-white'">
          {{ t.label }}
        </button>
      </div>

      <label class="block border-2 border-dashed border-white/15 hover:border-ios-blue/50 rounded-[20px] p-8 text-center cursor-pointer transition-colors"
        @dragover.prevent @drop.prevent="onDrop">
        <input type="file" class="hidden" :accept="tab === 'img2pdf' ? 'image/*' : 'application/pdf'" :multiple="!isAdvanced" @change="onFiles" />
        <IconUpload class="w-8 h-8 mx-auto text-zinc-400 mb-2" />
        <span class="text-[0.875rem] text-zinc-300 text-glass-sm">{{ tab === 'img2pdf' ? '点击选择或拖拽图片（可多选）' : isAdvanced ? '点击选择或拖拽 PDF 文件（单个，50MB 以内）' : '点击选择或拖拽 PDF 文件（可多选）' }}</span>
      </label>

      <ul v-if="files.length" class="space-y-2">
        <li v-for="(f, i) in files" :key="i" class="flex items-center gap-3 px-4 py-2.5 rounded-[16px] liquid-glass-inset">
          <span class="flex-1 min-w-0 truncate text-[0.875rem] text-zinc-200">{{ f.name }}</span>
          <span class="text-[0.75rem] text-zinc-500">{{ fmtSize(f.size) }}{{ f.pages ? ` · ${f.pages} 页` : '' }}</span>
          <button v-if="i > 0" type="button" class="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-zinc-400 hover:text-white" @click="move(i, -1)" aria-label="上移"><IconArrowUp class="w-4 h-4" /></button>
          <button v-if="i < files.length - 1" type="button" class="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-zinc-400 hover:text-white" @click="move(i, 1)" aria-label="下移"><IconArrowDown class="w-4 h-4" /></button>
          <button type="button" class="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-ios-red/80 hover:text-ios-red" @click="files.splice(i, 1)" aria-label="移除"><IconX class="w-4 h-4" /></button>
        </li>
      </ul>

      <div v-if="tab === 'rotate' && files.length" class="space-y-2">
        <label class="block text-[0.8125rem] font-medium text-zinc-300 text-glass-sm">旋转角度（全部页面）</label>
        <div class="flex gap-2">
          <button v-for="deg in [90, 180, 270]" :key="deg" type="button" @click="rotateDeg = deg"
            class="px-4 min-h-[40px] rounded-full text-[0.875rem] font-medium transition-all"
            :class="rotateDeg === deg ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'">{{ deg }}°</button>
        </div>
      </div>
      <div v-if="tab === 'watermark' && files.length" class="space-y-2">
        <label class="block text-[0.8125rem] font-medium text-zinc-300 text-glass-sm">水印文字（仅支持英文/数字，中文会被忽略并提示）</label>
        <input v-model="watermarkText" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none"
          placeholder="例如 CONFIDENTIAL / DRAFT / 2026" />
      </div>
      <div v-if="tab === 'delete' && files.length" class="space-y-2">
        <label class="block text-[0.8125rem] font-medium text-zinc-300 text-glass-sm">要删除的页码</label>
        <input v-model="pageRange" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none"
          placeholder="例如 2,5-7" />
      </div>
      <div v-if="tab === 'split' && files.length" class="space-y-2">
        <label class="block text-[0.8125rem] font-medium text-zinc-300 text-glass-sm">要提取的页码（留空 = 每页拆成一个文件）</label>
        <input v-model="pageRange" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none"
          placeholder="例如 1-3,5,8-10" />
      </div>

      <PdfAdvanced v-if="isAdvanced && files.length" :tab="tab" :file-item="files[0]" />

      <div v-if="error" class="p-4 rounded-[16px] bg-ios-red/20 border border-ios-red/30 text-[0.875rem] text-ios-red">{{ error }}</div>
      <div v-if="done" class="p-4 rounded-[16px] bg-ios-green/15 border border-ios-green/30 text-[0.875rem] text-ios-green">{{ done }}</div>

      <div v-if="!isAdvanced" class="flex flex-wrap gap-2.5">
        <button type="button" :disabled="!files.length || busy" @click="run"
          class="px-6 py-3 rounded-[16px] btn-ios btn-ios-primary font-semibold disabled:opacity-40 transition-all">
          {{ busy ? '处理中…' : actionLabel }}
        </button>
        <button v-if="resultBlob" type="button" @click="saveResult"
          class="px-6 py-3 rounded-[16px] bg-ios-green text-white font-semibold active:scale-[0.97] transition-all">
          保存文件（{{ resultName }}）
        </button>
      </div>
      <p v-if="!isAdvanced && resultBlob" class="text-[0.8125rem] text-zinc-500">手机上点「保存文件」后，在分享面板里选「存储到文件」即可保存。</p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { IconFileTypePdf, IconUpload, IconArrowUp, IconArrowDown, IconX } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import PdfAdvanced from '../../components/PdfAdvanced.vue';
import { saveBlob } from '../../lib/download';
import { PDF_ADVANCED_MAX_BYTES } from '../../lib/pdf-advanced';
import { readJpegOrientation } from '../../lib/exif-clean';

const tabs = [
  { key: 'merge', label: '合并 PDF' },
  { key: 'split', label: '拆分 / 提取页' },
  { key: 'rotate', label: '旋转页面' },
  { key: 'watermark', label: '加水印' },
  { key: 'pagenum', label: '加页码' },
  { key: 'delete', label: '删除页面' },
  { key: 'img2pdf', label: '图片转 PDF' },
  { key: 'redact', label: '隐私打码' },
  { key: 'sign', label: '签名盖章' },
  { key: 'compress', label: '压缩瘦身' },
];
const tab = ref('merge');
const isAdvanced = computed(() => ['redact', 'sign', 'compress'].includes(tab.value));
function switchTab(key) {
  if (tab.value === key) return;
  const advanced = ['redact', 'sign', 'compress'];
  // 打码/签名/压缩之间切换保留已选文件，方便同一份文档连续处理
  if (!(advanced.includes(tab.value) && advanced.includes(key))) files.value = [];
  tab.value = key;
  resultBlob.value = null;
  error.value = '';
  done.value = '';
}
const files = ref([]);
const pageRange = ref('');
const rotateDeg = ref(90);
const watermarkText = ref('CONFIDENTIAL');
const busy = ref(false);
const error = ref('');
const done = ref('');

const actionLabel = computed(() => ({ merge: '开始合并', split: '开始拆分', rotate: '开始旋转', watermark: '添加水印', pagenum: '添加页码', delete: '删除页面', img2pdf: '生成 PDF' }[tab.value]));
const fmtSize = (n) => n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

function onDrop(e) { addFiles([...e.dataTransfer.files]); }
async function onFiles(e) {
  const list0 = [...e.target.files];
  e.target.value = '';
  addFiles(list0);
}
async function addFiles(listIn) {
  error.value = ''; done.value = '';
  let list = listIn;
  if (isAdvanced.value) {
    if (list.length > 1) done.value = '这个功能一次处理 1 个 PDF，已取第一个文件';
    list = list.slice(0, 1);
    files.value = [];
    resultBlob.value = null;
  }
  const { PDFDocument } = await import('pdf-lib');
  for (const f of list) {
    if (isAdvanced.value && f.size > PDF_ADVANCED_MAX_BYTES) {
      error.value = `「${f.name}」${fmtSize(f.size)} 超过 50MB 上限，浏览器本地处理容易内存不足，请先拆分或压缩后再处理`;
      continue;
    }
    const item = { name: f.name, size: f.size, file: f, pages: 0 };
    const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
    if (tab.value === 'img2pdf') {
      if (!f.type.startsWith('image/')) { error.value = `「${f.name}」不是图片，这个页签只能选图片`; continue; }
    } else if (!isPdf) {
      error.value = `「${f.name}」不是 PDF 文件`;
      continue;
    } else {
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
watch([files, pageRange, rotateDeg, watermarkText], () => {
  if (resultBlob.value) { resultBlob.value = null; done.value = ''; }
}, { deep: true });
function setResult(bytes, name, type = 'application/pdf') {
  resultBlob.value = new Blob([bytes], { type });
  resultName.value = name;
}
async function saveResult() {
  if (resultBlob.value) await saveBlob(resultBlob.value, resultName.value);
}
function parseRange(text, total) {
  const pages = new Set();
  const normalized = String(text).replace(/[–—～~]/g, '-').replace(/\s*-\s*/g, '-');
  for (const part of normalized.split(/[,，\s]+/).filter(Boolean)) {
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
    const { PDFDocument, StandardFonts, rgb, degrees } = await import('pdf-lib');
    if (['rotate', 'watermark', 'pagenum', 'delete'].includes(tab.value)) {
      if (files.value.length !== 1) throw new Error('这个功能一次处理 1 个 PDF');
      const f = files.value[0];
      const doc = await PDFDocument.load(await f.file.arrayBuffer());
      const base = f.name.replace(/\.pdf$/i, '');
      if (tab.value === 'rotate') {
        for (const page of doc.getPages()) page.setRotation(degrees((page.getRotation().angle + rotateDeg.value) % 360));
        setResult(await doc.save(), `${base}-rotated.pdf`);
        done.value = `已旋转全部 ${doc.getPageCount()} 页（${rotateDeg.value}°）`;
      } else if (tab.value === 'delete') {
        if (!pageRange.value.trim()) throw new Error('请填写要删除的页码');
        const idx = parseRange(pageRange.value, doc.getPageCount());
        if (idx.length >= doc.getPageCount()) throw new Error('不能把所有页都删掉');
        [...idx].sort((a, b) => b - a).forEach((i) => doc.removePage(i));
        setResult(await doc.save(), `${base}-trimmed.pdf`);
        done.value = `已删除 ${idx.length} 页，剩余 ${doc.getPageCount()} 页`;
      } else {
        let watermarkNotice = '';
        if (tab.value === 'watermark') {
          const rawText = watermarkText.value || 'CONFIDENTIAL';
          if (/[^\x20-\x7E]/.test(rawText)) watermarkNotice = '（水印暂不支持中文，已忽略中文字符）';
          if (!rawText.replace(/[^\x20-\x7E]/g, '').trim()) throw new Error('水印文字需包含英文或数字（内置字体不支持中文）');
        }
        const font = await doc.embedFont(StandardFonts.HelveticaBold);
        const pages = doc.getPages();
        pages.forEach((page, i) => {
          const { width, height } = page.getSize();
          if (tab.value === 'watermark') {
            const text = (watermarkText.value || 'CONFIDENTIAL').replace(/[^\x20-\x7E]/g, '');
            if (!text) throw new Error('水印文字需包含英文或数字（内置字体不支持中文）');
            let size = Math.min(width, height) / 8;
            const maxTw = (width * 0.92) / Math.cos(Math.PI / 6);
            if (font.widthOfTextAtSize(text, size) > maxTw) {
              size = size * maxTw / font.widthOfTextAtSize(text, size);
            }
            const tw = font.widthOfTextAtSize(text, size);
            page.drawText(text, {
              x: (width - tw * Math.cos(Math.PI / 6)) / 2, y: height / 2,
              size, font, color: rgb(0.6, 0.6, 0.6), opacity: 0.25, rotate: degrees(30),
            });
          } else {
            const text = `${i + 1} / ${pages.length}`;
            const size = 10;
            page.drawText(text, {
              x: (width - font.widthOfTextAtSize(text, size)) / 2, y: 24,
              size, font, color: rgb(0.4, 0.4, 0.4),
            });
          }
        });
        setResult(await doc.save(), tab.value === 'watermark' ? `${base}-watermarked.pdf` : `${base}-pagenum.pdf`);
        done.value = tab.value === 'watermark' ? `已给 ${pages.length} 页添加水印${watermarkNotice}` : `已给 ${pages.length} 页添加页码`;
      }
    } else if (tab.value === 'merge') {
      if (files.value.length < 2) throw new Error('合并至少需要 2 个 PDF');
      const out = await PDFDocument.create();
      for (const f of files.value) {
        const src = await PDFDocument.load(await f.file.arrayBuffer());
        (await out.copyPages(src, src.getPageIndices())).forEach((p) => out.addPage(p));
      }
      setResult(await out.save(), 'merged.pdf');
      done.value = `已合并 ${files.value.length} 个文件，共 ${out.getPageCount()} 页`;
    } else if (tab.value === 'split') {
      const outputs = [];
      for (const f of files.value) {
        const src = await PDFDocument.load(await f.file.arrayBuffer());
        const base = f.name.replace(/\.pdf$/i, '');
        if (pageRange.value.trim()) {
          const idx = parseRange(pageRange.value, src.getPageCount());
          const out = await PDFDocument.create();
          (await out.copyPages(src, idx)).forEach((p) => out.addPage(p));
          outputs.push({ name: `${base}-extract.pdf`, bytes: await out.save() });
        } else {
          const total = src.getPageCount();
          const padWidth = String(total).length;
          for (let i = 0; i < total; i++) {
            const out = await PDFDocument.create();
            const [pg] = await out.copyPages(src, [i]);
            out.addPage(pg);
            outputs.push({ name: `${base}-p${String(i + 1).padStart(padWidth, '0')}.pdf`, bytes: await out.save() });
          }
        }
      }
      if (outputs.length === 1) {
        setResult(outputs[0].bytes, outputs[0].name);
        done.value = '已生成 1 个 PDF 文件，点下方「保存文件」下载';
      } else {
        const JSZip = (await import('jszip')).default;
        const zip = new JSZip();
        const usedNames = new Set();
        for (const item of outputs) {
          let name = item.name;
          let suffix = 2;
          while (usedNames.has(name)) name = item.name.replace(/\.pdf$/i, `-${suffix++}.pdf`);
          usedNames.add(name);
          zip.file(name, item.bytes);
        }
        setResult(await zip.generateAsync({ type: 'uint8array' }), 'split-pdfs.zip', 'application/zip');
        done.value = `已生成 ${outputs.length} 个 PDF 文件，已打包为 ZIP，点下方「保存文件」下载`;
      }
    } else {
      const out = await PDFDocument.create();
      for (const f of files.value) {
        const buf = await f.file.arrayBuffer();
        let img;
        const jpegNeedsUpright = f.file.type === 'image/jpeg'
          && readJpegOrientation(new Uint8Array(buf)) !== 1;
        if (f.file.type === 'image/png') img = await out.embedPng(buf);
        else if (f.file.type === 'image/jpeg' && !jpegNeedsUpright) img = await out.embedJpg(buf);
        else {
          // 其他格式先经 canvas 转 PNG
          const bmp = await createImageBitmap(f.file);
          const c = document.createElement('canvas');
          c.width = bmp.width; c.height = bmp.height;
          c.getContext('2d').drawImage(bmp, 0, 0);
          const png = await new Promise((r) => c.toBlob(r, 'image/png'));
          img = await out.embedPng(await png.arrayBuffer());
        }
        const landscape = img.width > img.height;
        const pageW = landscape ? 841.89 : 595.28;
        const pageH = landscape ? 595.28 : 841.89;
        const margin = 36;
        const scale = Math.min((pageW - margin * 2) / img.width, (pageH - margin * 2) / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        const page = out.addPage([pageW, pageH]);
        page.drawImage(img, { x: (pageW - drawW) / 2, y: (pageH - drawH) / 2, width: drawW, height: drawH });
      }
      setResult(await out.save(), 'images.pdf');
      done.value = `已生成 PDF，共 ${out.getPageCount()} 页`;
    }
  } catch (e) {
    error.value = /encrypted|password/i.test(e.message || '')
      ? 'PDF 已加密（有打开密码），请先解除密码后再处理'
      : (e.message || '处理失败');
  } finally {
    busy.value = false;
  }
}
</script>
