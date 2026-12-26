<template>
  <div class="theme-page max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="照片隐私清理" />
    <div class="liquid-glass p-5 sm:p-6 space-y-4">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconMapPinOff class="w-4 h-4 text-ios-blue" /> 纯前端 · 照片不上传
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">照片隐私清理</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">
          发照片前先看看它带了什么：拍摄地点 GPS、时间、手机型号都藏在 EXIF 里。
          无损清除直接删元数据段、像素不动不重压缩；导出后会自动复检，验证不过不报成功。
        </p>
      </div>

      <!-- 清除模式 -->
      <div class="grid sm:grid-cols-2 gap-3">
        <button type="button" @click="mode = 'all'"
          class="text-left rounded-[18px] p-4 transition"
          :class="mode === 'all' ? 'bg-ios-blue/20 border border-ios-blue/50' : 'liquid-glass-inset'">
          <p class="text-[0.9375rem] font-semibold text-white">全部清除（推荐）</p>
          <p class="mt-1 text-[0.8125rem] text-zinc-400 leading-relaxed">GPS、时间、设备、软件信息全删。JPG/PNG/WebP 无损删段，画质零损失；靠方向标记显示的照片会保留方向，不会变歪。</p>
        </button>
        <button type="button" @click="mode = 'gps'"
          class="text-left rounded-[18px] p-4 transition"
          :class="mode === 'gps' ? 'bg-ios-blue/20 border border-ios-blue/50' : 'liquid-glass-inset'">
          <p class="text-[0.9375rem] font-semibold text-white">仅清定位</p>
          <p class="mt-1 text-[0.8125rem] text-zinc-400 leading-relaxed">只删 GPS，保留拍摄时间、光圈快门等参数。仅 JPG 支持；PNG/WebP 做不到部分清除，会明说并让你改全清，不假装。</p>
        </button>
      </div>

      <!-- 上传区 -->
      <div
        class="rounded-[18px] border-2 border-dashed p-6 text-center cursor-pointer transition"
        :class="dragOver ? 'border-ios-blue bg-ios-blue/10' : 'border-white/15 hover:border-white/30'"
        @click="fileInput?.click()"
        @dragover.prevent="dragOver = true"
        @dragleave="dragOver = false"
        @drop.prevent="onDrop">
        <IconPhotoUp class="w-8 h-8 mx-auto text-zinc-400" />
        <p class="mt-2 text-[0.9375rem] text-zinc-200">点击选择、拖拽或粘贴照片（可多选）</p>
        <p class="mt-1 text-[0.8125rem] text-zinc-500">支持 JPG / PNG / WebP / HEIC，全部在本机处理，不上传服务器</p>
        <input ref="fileInput" type="file" accept="image/jpeg,image/png,image/webp,.heic,.heif" multiple class="hidden" @change="onPick" />
      </div>

      <p v-if="globalError" class="text-[0.875rem] text-ios-red">{{ globalError }}</p>

      <!-- 批量操作 -->
      <div v-if="items.length" class="flex flex-wrap items-center gap-2">
        <span class="text-[0.875rem] text-zinc-300">共 {{ items.length }} 张<span v-if="gpsCount" class="text-ios-red font-medium">，其中 {{ gpsCount }} 张带 GPS 定位</span></span>
        <span class="flex-1"></span>
        <button type="button" :disabled="busy" class="px-4 min-h-[40px] rounded-full bg-ios-blue text-white text-[0.875rem] font-medium active:scale-[0.97] transition disabled:opacity-50" @click="exportZip">
          {{ busy ? '处理中…' : '清除并打包 ZIP' }}
        </button>
        <button type="button" :disabled="busy" class="px-4 min-h-[40px] rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition disabled:opacity-50" @click="exportEach">逐张下载</button>
        <button type="button" :disabled="busy" class="px-4 min-h-[40px] rounded-full liquid-glass-inset text-[0.875rem] text-zinc-400 hover:text-white transition disabled:opacity-50" @click="clearAll">清空</button>
      </div>
      <p v-if="batchNote" class="text-[0.875rem]" :class="batchNoteOk ? 'text-ios-green' : 'text-ios-orange'">{{ batchNote }}</p>

      <!-- 照片列表 -->
      <ul class="space-y-3">
        <li v-for="item in items" :key="item.id" class="rounded-[18px] liquid-glass-inset p-4">
          <div class="flex gap-4">
            <img v-if="item.thumb" :src="item.thumb" alt="" class="w-20 h-20 rounded-[14px] object-cover shrink-0 bg-white/5" />
            <div v-else class="w-20 h-20 rounded-[14px] shrink-0 bg-white/5 flex items-center justify-center text-zinc-500 text-[0.75rem]">无预览</div>
            <div class="min-w-0 flex-1">
              <div class="flex items-start gap-2">
                <p class="text-[0.9375rem] font-medium text-white break-all flex-1">{{ item.name }}</p>
                <button type="button" class="shrink-0 text-zinc-500 hover:text-white text-[0.8125rem]" @click="removeItem(item)">移除</button>
              </div>
              <p class="text-[0.8125rem] text-zinc-500">{{ item.formatLabel }} · {{ formatSize(item.size) }}<span v-if="item.dims"> · {{ item.dims }}</span></p>

              <div v-if="item.gps" class="mt-2 rounded-[14px] bg-ios-red/15 border border-ios-red/30 px-3 py-2">
                <p class="text-[0.875rem] font-semibold text-ios-red">⚠ 带 GPS 定位：{{ item.gps.lat.toFixed(6) }}, {{ item.gps.lng.toFixed(6) }}</p>
                <button type="button" class="text-[0.8125rem] text-ios-blue mt-0.5 min-h-[36px]" @click="copy(item)">
                  {{ copied === item.id ? '已复制坐标' : '复制坐标（不会自动打开地图）' }}
                </button>
              </div>

              <dl v-if="item.rows.length" class="mt-2 grid sm:grid-cols-2 gap-x-4 gap-y-1">
                <div v-for="row in item.rows" :key="row[0]" class="flex items-baseline gap-2 text-[0.8125rem]">
                  <dt class="text-zinc-500 shrink-0">{{ row[0] }}</dt>
                  <dd class="text-zinc-200 break-all">{{ row[1] }}</dd>
                </div>
              </dl>
              <p v-else-if="!item.error" class="mt-2 text-[0.8125rem] text-ios-green">未发现元数据（没有 GPS / 设备 / 时间信息）</p>
              <p v-if="item.note" class="mt-1.5 text-[0.8125rem] text-zinc-500">{{ item.note }}</p>
              <p v-if="item.error" class="mt-1.5 text-[0.8125rem] text-ios-red">{{ item.error }}</p>

              <div class="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" :disabled="busy" class="px-4 min-h-[40px] rounded-full bg-ios-blue text-white text-[0.8125rem] font-medium active:scale-[0.97] transition disabled:opacity-50" @click="exportOne(item)">
                  {{ mode === 'all' ? '清除元数据并下载' : '仅清定位并下载' }}
                </button>
                <button v-if="item.needFullClean" type="button" :disabled="busy" class="px-4 min-h-[40px] rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-200 hover:text-white transition disabled:opacity-50" @click="exportOne(item, 'all')">
                  改为全部清除下载
                </button>
                <span v-if="item.verify" class="text-[0.8125rem]" :class="item.verify.ok ? 'text-ios-green' : 'text-ios-red'">{{ item.verify.text }}</span>
              </div>
            </div>
          </div>
        </li>
      </ul>

      <p class="text-[0.8125rem] text-zinc-500 leading-relaxed">
        说明：微信、微博等平台转发时通常会自动清掉 EXIF，但原图文件、邮件附件、网盘分享链接里的照片往往带着完整定位。
        HEIC 无法无损删段，导出时会转成 JPG 再清理（重新编码，页面会标注）；其余格式像素原样保留。
      </p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { IconMapPinOff, IconPhotoUp } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { saveBlob } from '../../lib/download';
import { copyText } from '../../lib/clipboard-copy';
import { detectImageFormat, stripAllMetadata, stripJpegMetadata, extractWebpExif } from '../../lib/exif-clean';

const mode = ref('all');
const items = ref([]);
const dragOver = ref(false);
const busy = ref(false);
const globalError = ref('');
const batchNote = ref('');
const batchNoteOk = ref(true);
const copied = ref('');
const fileInput = ref(null);
let nextId = 1;

const gpsCount = computed(() => items.value.filter((i) => i.gps).length);

function formatSize(n) {
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
  return (n / 1024 / 1024).toFixed(2) + ' MB';
}

async function copy(item) {
  const ok = await copyText(`${item.gps.lat},${item.gps.lng}`);
  copied.value = ok ? item.id : '';
  if (!ok) globalError.value = '复制失败，请手动选中坐标复制';
  setTimeout(() => { copied.value = ''; }, 1500);
}

function fmtDate(v) {
  if (!v) return '';
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString('zh-CN', { hour12: false });
}
function fmtExposure(v) {
  if (!v) return '';
  return v >= 1 ? `${v} 秒` : `1/${Math.round(1 / v)} 秒`;
}

async function parseMetadata(file) {
  const exifr = (await import('exifr')).default;
  const opts = {
    tiff: true, exif: true, gps: true, ifd1: true, interop: true, xmp: true,
    translateKeys: true, translateValues: true, reviveValues: true,
  };
  try {
    // exifr 不解析 WebP 容器，取出 EXIF 块的 TIFF 载荷单独解析
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (detectImageFormat(bytes) === 'webp') {
      const tiff = extractWebpExif(bytes);
      if (!tiff) return {};
      return await exifr.parse(tiff, opts) || {};
    }
    return await exifr.parse(file, opts) || {};
  } catch {
    return null; // 解析失败（损坏或不支持），由调用方提示
  }
}

function buildRows(meta) {
  if (!meta) return [];
  const rows = [];
  const push = (label, value) => { if (value !== undefined && value !== null && value !== '') rows.push([label, String(value)]); };
  push('拍摄时间', fmtDate(meta.DateTimeOriginal || meta.CreateDate || meta.ModifyDate));
  push('设备', [meta.Make, meta.Model].filter(Boolean).join(' '));
  push('镜头', meta.LensModel);
  push('光圈', meta.FNumber ? `f/${meta.FNumber}` : '');
  push('快门', fmtExposure(meta.ExposureTime));
  push('ISO', meta.ISO);
  push('焦距', meta.FocalLength ? `${meta.FocalLength}mm` : '');
  push('方向标记', meta.Orientation && meta.Orientation !== 1 ? `Orientation ${meta.Orientation}` : '');
  push('软件', meta.Software);
  push('作者', meta.Artist);
  push('版权', meta.Copyright);
  push('图片说明', meta.ImageDescription);
  return rows;
}

async function addFiles(fileList) {
  globalError.value = '';
  batchNote.value = '';
  const files = [...fileList].filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name));
  if (!files.length) { globalError.value = '没有可处理的图片文件（支持 JPG / PNG / WebP / HEIC）'; return; }
  for (const file of files) {
    if (file.size > 100 * 1024 * 1024) {
      globalError.value = `「${file.name}」超过 100MB，浏览器本地处理容易内存不足，已跳过`;
      continue;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const format = detectImageFormat(bytes);
    const item = {
      id: nextId++, file, bytes, format,
      name: file.name, size: file.size,
      formatLabel: { jpeg: 'JPG', png: 'PNG', webp: 'WebP', heic: 'HEIC', avif: 'AVIF' }[format] || '未知格式',
      thumb: '', dims: '', rows: [], gps: null, note: '', error: '', verify: null, needFullClean: false,
    };
    if (format === 'unknown') {
      item.error = '无法识别的图片格式（支持 JPG / PNG / WebP / HEIC）';
      items.value.push(item);
      continue;
    }
    if (format !== 'heic') item.thumb = URL.createObjectURL(file);
    if (format === 'avif') item.note = 'AVIF 导出将转成 JPG 再清理（重新编码）';
    // 尺寸（HEIC 浏览器多半解不了，跳过）
    if (format !== 'heic') {
      item.dims = await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(`${img.naturalWidth}×${img.naturalHeight}`);
        img.onerror = () => resolve('');
        img.src = item.thumb;
      });
    }
    const meta = await parseMetadata(file);
    if (meta === null) {
      item.note = format === 'heic'
        ? 'HEIC 元数据读取失败（浏览器解析受限），导出时转 JPG 清理并复检'
        : '元数据解析失败，文件可能已损坏；仍可尝试清除导出';
    } else {
      item.rows = buildRows(meta);
      if (typeof meta.latitude === 'number' && typeof meta.longitude === 'number') {
        item.gps = { lat: meta.latitude, lng: meta.longitude };
      }
      if (format === 'heic') item.note = 'HEIC 导出将转成 JPG 再清理（重新编码）';
    }
    items.value.push(item);
  }
}

function onPick(e) {
  addFiles(e.target.files);
  e.target.value = '';
}
function onDrop(e) {
  dragOver.value = false;
  addFiles(e.dataTransfer.files);
}
function onPaste(e) {
  const files = [...(e.clipboardData?.files || [])];
  if (files.length) addFiles(files);
}
onMounted(() => window.addEventListener('paste', onPaste));
onBeforeUnmount(() => {
  window.removeEventListener('paste', onPaste);
  for (const i of items.value) if (i.thumb) URL.revokeObjectURL(i.thumb);
});

function removeItem(item) {
  if (item.thumb) URL.revokeObjectURL(item.thumb);
  items.value = items.value.filter((i) => i.id !== item.id);
}
function clearAll() {
  for (const i of items.value) if (i.thumb) URL.revokeObjectURL(i.thumb);
  items.value = [];
  batchNote.value = '';
}

// 仅清定位（JPG）：先删 XMP/Photoshop/注释保留 EXIF，再用 piexifjs 把 GPS IFD 清空重写
async function stripGpsOnlyJpeg(bytes) {
  const { bytes: noXmp } = stripJpegMetadata(bytes, { keepExif: true });
  const piexif = (await import('piexifjs')).default;
  let dataUrl = 'data:image/jpeg;base64,';
  let bin = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < noXmp.length; i += CHUNK) bin += String.fromCharCode(...noXmp.subarray(i, i + CHUNK));
  dataUrl += btoa(bin);
  let exifObj;
  try {
    exifObj = piexif.load(dataUrl);
  } catch {
    // 没有可改写的 EXIF 段：等同无 GPS，直接返回删 XMP 后的结果
    return noXmp;
  }
  exifObj.GPS = {};
  const outDataUrl = piexif.insert(piexif.dump(exifObj), dataUrl);
  const b64 = outDataUrl.split(',')[1];
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function cleanItem(item, useMode) {
  let bytes = item.bytes;
  let format = item.format;
  let transcoded = false;
  if (format === 'avif') {
    const bmp = await createImageBitmap(item.file);
    const canvas = document.createElement('canvas');
    canvas.width = bmp.width; canvas.height = bmp.height;
    canvas.getContext('2d').drawImage(bmp, 0, 0);
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.92));
    if (!blob) throw new Error('AVIF 转 JPG 失败，浏览器可能不支持解码');
    bytes = new Uint8Array(await blob.arrayBuffer());
    format = 'jpeg';
    transcoded = true;
  }
  if (format === 'heic') {
    const heic2any = (await import('heic2any')).default;
    const converted = await heic2any({ blob: item.file, toType: 'image/jpeg', quality: 0.92 });
    const blob = Array.isArray(converted) ? converted[0] : converted;
    bytes = new Uint8Array(await blob.arrayBuffer());
    format = 'jpeg';
    transcoded = true;
  }
  if (format === 'unknown') throw new Error('无法识别的图片格式');
  let outBytes;
  if (useMode === 'gps') {
    if (format !== 'jpeg') {
      const err = new Error(`${item.formatLabel} 无法只删定位（元数据整块存储），请改用全部清除`);
      err.needFullClean = true;
      throw err;
    }
    outBytes = await stripGpsOnlyJpeg(bytes);
  } else {
    outBytes = stripAllMetadata(bytes).bytes;
  }
  const ext = { jpeg: 'jpg', png: 'png', webp: 'webp' }[format];
  const mime = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[format];
  const base = item.name.replace(/\.[^.]+$/, '');
  const outName = `${base}_${useMode === 'gps' ? 'nogps' : 'clean'}.${ext}`;
  const blob = new Blob([outBytes], { type: mime });
  // 导出后自检：重新解析，残留什么说什么
  const meta = await parseMetadata(blob);
  if (meta === null) {
    return { blob, outName, verify: { ok: false, text: '⚠ 复检解析失败，无法确认是否清干净，未导出' } };
  }
  const residues = [];
  if (typeof meta.latitude === 'number' || typeof meta.longitude === 'number') residues.push('GPS 定位');
  if (useMode === 'all') {
    if (meta.Make || meta.Model || meta.LensModel) residues.push('设备信息');
    if (meta.DateTimeOriginal || meta.CreateDate || meta.ModifyDate) residues.push('拍摄时间');
    if (meta.Software || meta.Artist || meta.Copyright || meta.ImageDescription) residues.push('软件/作者/说明');
  }
  const verify = residues.length
    ? { ok: false, text: `⚠ 复检发现残留：${residues.join('、')}，请勿直接分享` }
    : {
        ok: true,
        text: useMode === 'all'
          ? `✓ 已验证：无 GPS / 无设备信息${transcoded ? '（HEIC 已转 JPG）' : ''}`
          : '✓ 已验证：无 GPS，拍摄参数已保留',
      };
  return { blob, outName, verify };
}

async function exportOne(item, forceMode) {
  busy.value = true;
  item.error = '';
  item.needFullClean = false;
  try {
    const { blob, outName, verify } = await cleanItem(item, forceMode || mode.value);
    item.verify = verify;
    if (verify.ok) await saveBlob(blob, outName);
  } catch (e) {
    item.error = e.message || '处理失败';
    if (e.needFullClean) item.needFullClean = true;
  } finally {
    busy.value = false;
  }
}

async function exportEach() {
  busy.value = true;
  batchNote.value = '';
  let ok = 0;
  const failures = [];
  for (const item of items.value) {
    try {
      const { blob, outName, verify } = await cleanItem(item, mode.value);
      item.verify = verify;
      if (!verify.ok) { failures.push(`${item.name}（复检残留）`); continue; }
      await saveBlob(blob, outName);
      ok++;
    } catch (e) {
      item.error = e.message || '处理失败';
      if (e.needFullClean) item.needFullClean = true;
      failures.push(item.name);
    }
  }
  batchNoteOk.value = failures.length === 0;
  batchNote.value = failures.length
    ? `已导出 ${ok} 张，失败 ${failures.length} 张：${failures.join('、')}`
    : `✓ ${ok} 张全部清除并通过复检`;
  busy.value = false;
}

async function exportZip() {
  busy.value = true;
  batchNote.value = '';
  try {
    const JSZip = (await import('jszip')).default;
    const zip = new JSZip();
    let ok = 0;
    const failures = [];
    const usedNames = new Set();
    for (const item of items.value) {
      try {
        const { blob, outName, verify } = await cleanItem(item, mode.value);
        item.verify = verify;
        if (!verify.ok) { failures.push(`${item.name}（复检残留）`); continue; }
        let name = outName;
        let n = 2;
        while (usedNames.has(name)) name = outName.replace(/(\.[^.]+)$/, `-${n++}$1`);
        usedNames.add(name);
        zip.file(name, blob);
        ok++;
      } catch (e) {
        item.error = e.message || '处理失败';
        if (e.needFullClean) item.needFullClean = true;
        failures.push(item.name);
      }
    }
    if (!ok) {
      batchNoteOk.value = false;
      batchNote.value = `没有可导出的照片，失败：${failures.join('、')}`;
      return;
    }
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    await saveBlob(zipBlob, '照片隐私清理.zip');
    batchNoteOk.value = failures.length === 0;
    batchNote.value = failures.length
      ? `ZIP 已导出 ${ok} 张，失败 ${failures.length} 张：${failures.join('、')}`
      : `✓ ${ok} 张全部清除、复检通过，已打包 ZIP`;
  } finally {
    busy.value = false;
  }
}
</script>
