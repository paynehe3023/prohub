<template>
  <div class="theme-page max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="截图隐私打码" />
    <div class="liquid-glass p-5 sm:p-6 space-y-4">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconShieldLock class="w-4 h-4 text-ios-green" /> 本地打码 · 默认不上传图片
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">截图隐私打码</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">
          截图发出去之前，先把手机号、身份证、银行卡、邮箱、车牌遮严实。手动框选涂抹全程在本地完成；
          自动识别可选本地引擎（不上传）或服务器识别（中文更准），由你决定。
        </p>
      </div>

      <!-- 选图 -->
      <label
        class="block border-2 border-dashed rounded-[20px] p-6 text-center cursor-pointer transition-colors"
        :class="dragOver ? 'border-ios-blue bg-ios-blue/10' : 'border-white/15 hover:border-ios-blue/50'"
        @dragover.prevent="dragOver = true"
        @dragleave="dragOver = false"
        @drop.prevent="onDrop"
      >
        <input type="file" class="hidden" accept="image/*" @change="onFile" />
        <IconUpload class="w-8 h-8 mx-auto text-zinc-400 mb-2" />
        <span class="text-[0.875rem] text-zinc-300 text-glass-sm">
          {{ img ? '换一张图片（点击选择 / 拖拽 / Ctrl+V 粘贴）' : '点击选择图片，或拖拽到这里，或 Ctrl+V 粘贴截图' }}
        </span>
        <span v-if="img" class="block mt-1 text-[0.75rem] text-zinc-500">{{ img.name }} · {{ img.w }}×{{ img.h }}</span>
      </label>

      <p v-if="error" class="text-[0.875rem] text-ios-red">{{ error }}</p>
      <p v-if="notice" class="text-[0.875rem] text-ios-green">{{ notice }}</p>

      <template v-if="img">
        <!-- 工具栏 -->
        <div class="flex flex-wrap items-center gap-2">
          <div class="flex rounded-full liquid-glass-inset p-1 gap-1">
            <button v-for="t in tools" :key="t.key" type="button" @click="tool = t.key"
              class="px-3.5 py-1.5 rounded-full text-[0.8125rem] font-medium transition-all"
              :class="tool === t.key ? 'bg-ios-blue text-white' : 'text-zinc-300 hover:text-white'">{{ t.label }}</button>
          </div>
          <div class="flex rounded-full liquid-glass-inset p-1 gap-1">
            <button v-for="s in styles" :key="s.key" type="button" @click="setStyle(s.key)"
              class="px-3.5 py-1.5 rounded-full text-[0.8125rem] font-medium transition-all"
              :class="style === s.key ? 'bg-ios-blue text-white' : 'text-zinc-300 hover:text-white'">{{ s.label }}</button>
          </div>
          <label v-if="tool === 'brush'" class="flex items-center gap-2 text-[0.8125rem] text-zinc-400">
            画笔 {{ brushSize }}px
            <input v-model.number="brushSize" type="range" min="8" max="160" class="w-28 accent-ios-blue" />
          </label>
          <div class="flex gap-1.5 ml-auto">
            <button type="button" :disabled="!canUndo" @click="undo" class="px-3 py-1.5 rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-200 disabled:opacity-40">撤销</button>
            <button type="button" :disabled="!canRedo" @click="redo" class="px-3 py-1.5 rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-200 disabled:opacity-40">重做</button>
            <button type="button" :disabled="!selectedId" @click="deleteSelected" class="px-3 py-1.5 rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-200 disabled:opacity-40">删除选中</button>
            <button type="button" :disabled="!masks.length" @click="clearMasks" class="px-3 py-1.5 rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-200 disabled:opacity-40">清空</button>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-3 text-[0.8125rem] text-zinc-400">
          <span>{{ toolHint }}</span>
          <span class="ml-auto flex items-center gap-2">
            <button type="button" @click="zoomPercent = 100" class="px-3 py-1 rounded-full liquid-glass-inset text-zinc-200">适应宽度</button>
            <input v-model.number="zoomPercent" type="range" min="25" max="300" class="w-28 accent-ios-blue" />
            <span class="w-12">{{ zoomPercent }}%</span>
          </span>
        </div>

        <!-- 画布 -->
        <div ref="containerRef" class="overflow-auto max-h-[70vh] rounded-[16px] bg-black/30">
          <div class="flex justify-center" :style="{ width: `max(100%, ${displayW}px)` }">
          <canvas
            ref="canvasRef"
            class="block select-none"
            :style="{ width: displayW + 'px', height: displayH + 'px', touchAction: 'none', cursor: tool === 'select' ? 'pointer' : 'crosshair' }"
            @pointerdown="onPointerDown"
            @pointermove="onPointerMove"
            @pointerup="onPointerUp"
            @pointercancel="onPointerUp"
          ></canvas>
          </div>
        </div>

        <!-- 自动识别 -->
        <div class="rounded-[18px] liquid-glass-inset p-4 space-y-3">
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-semibold text-white text-[0.9375rem]">自动识别敏感信息</span>
            <span class="text-[0.75rem] text-zinc-500">手机号 / 身份证 / 银行卡 / 邮箱 / IP / 车牌 / 座机</span>
          </div>
          <div class="grid sm:grid-cols-2 gap-2.5">
            <button type="button" @click="setOcrMode('local')"
              class="text-left rounded-[14px] p-3.5 border transition-all"
              :class="ocrMode === 'local' ? 'border-ios-blue bg-ios-blue/15' : 'border-white/10 hover:border-white/25'">
              <span class="block text-[0.875rem] font-semibold text-white">本地识别（推荐）</span>
              <span class="block mt-1 text-[0.8125rem] text-zinc-400 leading-relaxed">图片不上传，在你的浏览器里识别。首次需下载约 7MB 识别模型，之后走缓存。只认数字字母，中文标签不影响检出。</span>
            </button>
            <button type="button" @click="setOcrMode('server')"
              class="text-left rounded-[14px] p-3.5 border transition-all"
              :class="ocrMode === 'server' ? 'border-ios-blue bg-ios-blue/15' : 'border-white/10 hover:border-white/25'">
              <span class="block text-[0.875rem] font-semibold text-white">服务器识别</span>
              <span class="block mt-1 text-[0.8125rem] text-zinc-400 leading-relaxed">需上传服务器识别，服务器不保留数据。中英文都认，复杂截图更准。只有你点识别时才上传。</span>
            </button>
          </div>
          <div class="flex flex-wrap items-center gap-3">
            <button type="button" :disabled="ocrBusy" @click="runAutoDetect"
              class="px-6 py-2.5 rounded-[14px] btn-ios btn-ios-primary font-semibold disabled:opacity-40 transition-all">
              {{ ocrBusy ? (ocrStatus || '识别中…') : '开始自动识别' }}
            </button>
            <span v-if="ocrBusy && ocrProgress > 0" class="text-[0.8125rem] text-zinc-400">{{ Math.round(ocrProgress * 100) }}%</span>
            <span class="text-[0.8125rem] text-ios-orange">自动识别可能漏检，导出前请人工检查一遍，没盖住的手动补框。</span>
          </div>

          <!-- 自动遮罩清单 -->
          <div v-if="autoGroups.length" class="space-y-2.5 pt-1">
            <div v-for="group in autoGroups" :key="group.category">
              <p class="text-[0.8125rem] text-zinc-400 mb-1.5">{{ group.label }}（{{ group.items.length }}）</p>
              <div class="flex flex-wrap gap-2">
                <div v-for="m in group.items" :key="m.id"
                  class="flex items-center gap-2 rounded-full pl-3 pr-1.5 py-1.5 border cursor-pointer transition-all"
                  :class="selectedId === m.id ? 'border-ios-blue bg-ios-blue/20' : 'border-white/10 bg-white/5'"
                  @click="selectMask(m.id, true)">
                  <input type="checkbox" v-model="m.enabled" class="accent-ios-blue w-4 h-4" @click.stop @change="pushHistory" />
                  <span class="text-[0.8125rem]" :class="m.enabled ? 'text-zinc-100' : 'text-zinc-500 line-through'">{{ m.preview }}</span>
                  <button type="button" class="w-6 h-6 rounded-full text-zinc-400 hover:text-white hover:bg-white/10" title="删除这条遮罩" @click.stop="removeMask(m.id)">✕</button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 导出 -->
        <div class="flex flex-wrap items-center gap-2.5">
          <button type="button" :disabled="exporting" @click="exportPng"
            class="px-6 py-3 rounded-[16px] btn-ios btn-ios-primary font-semibold disabled:opacity-40 transition-all">
            {{ exporting ? '生成中…' : '导出打码图 PNG' }}
          </button>
          <button type="button" :disabled="exporting" @click="copyPng"
            class="px-6 py-3 rounded-[16px] bg-ios-green text-white font-semibold active:scale-[0.97] disabled:opacity-40 transition-all">
            {{ copied ? '已复制，去粘贴吧' : '复制图片' }}
          </button>
          <span class="text-[0.8125rem] text-zinc-500">共 {{ enabledCount }} 个遮罩生效 · 导出为原图分辨率 {{ img.w }}×{{ img.h }}</span>
        </div>
      </template>

      <p class="text-[0.8125rem] text-zinc-500 leading-relaxed">
        手动打码和本地识别全程不上传图片；服务器识别仅在你选中并点击识别时上传，服务器不保存。
        马赛克/模糊是不可逆遮盖，导出图无法还原原文；但自动识别可能漏检，重要截图请逐处人工确认。
      </p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { IconShieldLock, IconUpload } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { saveBlob } from '../../lib/download';
import { detectSensitive, CATEGORIES } from '../../lib/privacy-mask.js';

const MAX_BYTES = 15 * 1024 * 1024;
const OCR_MODE_KEY = 'prohub-privacy-mask-ocr-mode';

const tools = [
  { key: 'rect', label: '框选' },
  { key: 'brush', label: '涂抹' },
  { key: 'select', label: '选择' },
];
const styles = [
  { key: 'mosaic', label: '马赛克' },
  { key: 'blur', label: '模糊' },
  { key: 'black', label: '纯黑' },
];

const img = ref(null); // { file, name, w, h }
const masks = ref([]);
const tool = ref('rect');
const style = ref('mosaic');
const brushSize = ref(36);
const selectedId = ref(null);
const error = ref('');
const notice = ref('');
const dragOver = ref(false);
const zoomPercent = ref(100);
const fitScale = ref(1);
const exporting = ref(false);
const copied = ref(false);
const ocrBusy = ref(false);
const ocrStatus = ref('');
const ocrProgress = ref(0);
const ocrMode = ref((() => {
  try { return localStorage.getItem(OCR_MODE_KEY) === 'server' ? 'server' : 'local'; } catch { return 'local'; }
})());

const canvasRef = ref(null);
const containerRef = ref(null);

// 非响应式画布资源：原图 / 整图马赛克版 / 整图模糊版，预览与导出共用，保证一致
let sourceCanvas = null;
let mosaicCanvas = null;
let blurCanvas = null;
let draft = null; // 正在绘制的遮罩
let drawing = false;
let tessWorker = null;
let resizeObserver = null;
let rafPending = false;
let maskSeq = 0;

const displayScale = computed(() => fitScale.value * (zoomPercent.value / 100));
const displayW = computed(() => (img.value ? Math.max(1, Math.round(img.value.w * displayScale.value)) : 0));
const displayH = computed(() => (img.value ? Math.max(1, Math.round(img.value.h * displayScale.value)) : 0));
const enabledCount = computed(() => masks.value.filter((m) => m.enabled).length);
const toolHint = computed(() => ({
  rect: '在图片上拖拽框出要遮盖的区域',
  brush: '按住拖动涂抹要遮盖的区域',
  select: '点击遮罩选中它，可删除或换遮盖样式',
}[tool.value]));
const autoGroups = computed(() => {
  const groups = [];
  for (const [category, meta] of Object.entries(CATEGORIES)) {
    const items = masks.value.filter((m) => m.source === 'auto' && m.category === category);
    if (items.length) groups.push({ category, label: meta.label, items });
  }
  return groups;
});

// ---------- 历史（撤销/重做） ----------
const history = ref([[]]);
const historyIndex = ref(0);
const canUndo = computed(() => historyIndex.value > 0);
const canRedo = computed(() => historyIndex.value < history.value.length - 1);
function snapshot() {
  return JSON.parse(JSON.stringify(masks.value));
}
function pushHistory() {
  history.value = history.value.slice(0, historyIndex.value + 1);
  history.value.push(snapshot());
  if (history.value.length > 60) history.value.shift();
  historyIndex.value = history.value.length - 1;
}
function undo() {
  if (!canUndo.value) return;
  historyIndex.value -= 1;
  masks.value = JSON.parse(JSON.stringify(history.value[historyIndex.value]));
  selectedId.value = null;
}
function redo() {
  if (!canRedo.value) return;
  historyIndex.value += 1;
  masks.value = JSON.parse(JSON.stringify(history.value[historyIndex.value]));
  selectedId.value = null;
}

// ---------- 图片载入 ----------
function setError(msg) {
  error.value = msg;
  notice.value = '';
}
function setNotice(msg) {
  notice.value = msg;
  error.value = '';
}

async function decodeImage(file) {
  // EXIF 方向摆正；旧浏览器不支持 imageOrientation 时逐级降级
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

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function buildStyleCanvases() {
  const { w, h } = img.value;
  // 马赛克：缩小再放大（关平滑），块大小随图尺寸走
  const block = Math.max(10, Math.round(Math.min(w, h) / 32)); // 隐私优先：块够大才不可读
  const small = makeCanvas(Math.max(1, Math.ceil(w / block)), Math.max(1, Math.ceil(h / block)));
  small.getContext('2d').drawImage(sourceCanvas, 0, 0, small.width, small.height);
  mosaicCanvas = makeCanvas(w, h);
  const mctx = mosaicCanvas.getContext('2d');
  mctx.imageSmoothingEnabled = false;
  mctx.drawImage(small, 0, 0, w, h);
  // 模糊：大幅缩小再平滑放大两遍（不用 ctx.filter，兼容 Safari）
  let cur = sourceCanvas;
  for (const ratio of [0.04, 0.25]) {
    const step = makeCanvas(Math.max(1, Math.round(w * ratio)), Math.max(1, Math.round(h * ratio)));
    const sctx = step.getContext('2d');
    sctx.imageSmoothingEnabled = true;
    sctx.drawImage(cur, 0, 0, step.width, step.height);
    cur = step;
  }
  blurCanvas = makeCanvas(w, h);
  const bctx = blurCanvas.getContext('2d');
  bctx.imageSmoothingEnabled = true;
  bctx.drawImage(cur, 0, 0, w, h);
}

async function loadFile(file) {
  if (!file) return;
  if (!file.type || !file.type.startsWith('image/')) {
    setError('这不是图片文件，请选择截图或图片（PNG / JPG / WebP 等）');
    return;
  }
  if (file.size > MAX_BYTES) {
    setError(`图片 ${(file.size / 1024 / 1024).toFixed(1)}MB，超过 15MB 上限，请压缩或裁剪后再试`);
    return;
  }
  if (img.value && masks.value.length && !window.confirm('换一张图片会清空当前所有遮罩，确定吗？')) return;
  let bitmap;
  try {
    bitmap = await decodeImage(file);
  } catch {
    setError('图片解码失败，换一张试试（HEIC 等格式请先转成 JPG/PNG）');
    return;
  }
  const w = bitmap.width;
  const h = bitmap.height;
  sourceCanvas = makeCanvas(w, h);
  sourceCanvas.getContext('2d').drawImage(bitmap, 0, 0);
  if (bitmap.close) bitmap.close();
  img.value = { file, name: file.name || '粘贴的截图', w, h };
  masks.value = [];
  selectedId.value = null;
  draft = null;
  history.value = [[]];
  historyIndex.value = 0;
  zoomPercent.value = 100;
  brushSize.value = Math.min(64, Math.max(12, Math.round(Math.min(w, h) / 20)));
  buildStyleCanvases();
  error.value = '';
  notice.value = '';
  await nextTick();
  measureFit();
  scheduleRender();
}

function onFile(e) {
  loadFile(e.target.files[0]);
  e.target.value = '';
}
function onDrop(e) {
  dragOver.value = false;
  loadFile(e.dataTransfer?.files?.[0]);
}
function onPaste(e) {
  const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'));
  if (item) loadFile(item.getAsFile());
}

function measureFit() {
  if (!img.value || !containerRef.value) return;
  const cw = containerRef.value.clientWidth || img.value.w;
  fitScale.value = Math.min(cw / img.value.w, 2);
}

// ---------- 渲染 ----------
function shapePath(ctx, mask, s) {
  ctx.beginPath();
  if (mask.kind === 'stroke' && mask.points?.length) {
    const pts = mask.points;
    ctx.moveTo(pts[0].x * s, pts[0].y * s);
    for (const p of pts.slice(1)) ctx.lineTo(p.x * s, p.y * s);
    if (pts.length === 1) ctx.lineTo(pts[0].x * s + 0.01, pts[0].y * s);
    ctx.lineWidth = mask.brushSize * s;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#fff';
    ctx.stroke();
  } else {
    ctx.rect(mask.x * s, mask.y * s, mask.w * s, mask.h * s);
    ctx.fillStyle = '#fff';
    ctx.fill();
  }
}

/**
 * 把遮罩按样式分组渲染到目标 ctx：每组先铺整图马赛克/模糊/纯黑，
 * 再用 destination-in 只保留遮罩形状，最后叠回目标。预览与导出同一条路径。
 */
function drawMasks(ctx, list, s) {
  const target = ctx.canvas;
  for (const styleKey of ['mosaic', 'blur', 'black']) {
    const group = list.filter((m) => m.enabled && m.style === styleKey);
    if (!group.length) continue;
    const layer = makeCanvas(target.width, target.height);
    const lctx = layer.getContext('2d');
    if (styleKey === 'black') {
      lctx.fillStyle = '#000';
      lctx.fillRect(0, 0, layer.width, layer.height);
    } else {
      lctx.drawImage(styleKey === 'mosaic' ? mosaicCanvas : blurCanvas, 0, 0, layer.width, layer.height);
    }
    // 先把同组所有遮罩形状画到一张 alpha 层上，再一次性 destination-in。
    // 逐个形状 destination-in 会取交集：第二个形状会把第一个保留的区域擦掉，
    // 多个同样式遮罩时最终什么都不剩（自动识别多处同为马赛克时全漏）。
    const maskLayer = makeCanvas(target.width, target.height);
    const mctx = maskLayer.getContext('2d');
    for (const m of group) shapePath(mctx, m, s);
    lctx.globalCompositeOperation = 'destination-in';
    lctx.drawImage(maskLayer, 0, 0);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(layer, 0, 0);
    ctx.restore();
  }
}

function render() {
  const canvas = canvasRef.value;
  if (!canvas || !img.value || !sourceCanvas) return;
  const dw = displayW.value;
  const dh = displayH.value;
  // 内部像素按 DPR 渲染但封顶，避免大图爆内存
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  const maxPixels = 16 * 1024 * 1024;
  if (dw * dh * dpr * dpr > maxPixels) dpr = Math.sqrt(maxPixels / (dw * dh));
  canvas.width = Math.max(1, Math.round(dw * dpr));
  canvas.height = Math.max(1, Math.round(dh * dpr));
  const s = canvas.width / img.value.w; // 画布像素 / 图片像素
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(sourceCanvas, 0, 0, canvas.width, canvas.height);
  const list = draft ? [...masks.value, draft] : masks.value;
  drawMasks(ctx, list, s);
  // 描边提示：选中=蓝实线，未启用自动遮罩=橙虚线（提醒这条不会被遮）
  ctx.lineWidth = Math.max(1.5, 2 * dpr);
  for (const m of list) {
    const isSelected = m.id === selectedId.value;
    if (!isSelected && m.enabled) continue;
    if (m.kind !== 'rect') continue;
    ctx.save();
    ctx.strokeStyle = isSelected ? '#0a84ff' : 'rgba(255,159,10,0.9)';
    ctx.setLineDash(isSelected ? [] : [6 * dpr, 4 * dpr]);
    ctx.strokeRect(m.x * s, m.y * s, m.w * s, m.h * s);
    ctx.restore();
  }
}

function scheduleRender() {
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => {
    rafPending = false;
    render();
  });
}
watch([masks, selectedId, zoomPercent, fitScale], scheduleRender, { deep: true });

// ---------- 指针绘制 ----------
function pointerToImage(e) {
  const rect = canvasRef.value.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * img.value.w;
  const y = ((e.clientY - rect.top) / rect.height) * img.value.h;
  return {
    x: Math.min(Math.max(x, 0), img.value.w),
    y: Math.min(Math.max(y, 0), img.value.h),
  };
}

function hitTest(p) {
  for (let i = masks.value.length - 1; i >= 0; i -= 1) {
    const m = masks.value[i];
    if (m.kind === 'rect') {
      if (p.x >= m.x && p.x <= m.x + m.w && p.y >= m.y && p.y <= m.y + m.h) return m;
    } else if (m.points?.length) {
      const tol = m.brushSize / 2 + 6 / displayScale.value;
      for (let j = 0; j < m.points.length; j += 1) {
        const a = m.points[j];
        const b = m.points[Math.min(j + 1, m.points.length - 1)];
        if (distToSegment(p, a, b) <= tol) return m;
      }
    }
  }
  return null;
}
function distToSegment(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function onPointerDown(e) {
  if (!img.value) return;
  e.preventDefault();
  canvasRef.value.setPointerCapture?.(e.pointerId);
  const p = pointerToImage(e);
  if (tool.value === 'select') {
    const hit = hitTest(p);
    selectedId.value = hit ? hit.id : null;
    if (hit) style.value = hit.style;
    return;
  }
  drawing = true;
  maskSeq += 1;
  if (tool.value === 'rect') {
    draft = {
      id: `manual-${maskSeq}`, kind: 'rect', source: 'manual', style: style.value,
      enabled: true, x: p.x, y: p.y, w: 0, h: 0, _x0: p.x, _y0: p.y,
    };
  } else {
    draft = {
      id: `manual-${maskSeq}`, kind: 'stroke', source: 'manual', style: style.value,
      enabled: true, brushSize: brushSize.value, points: [p],
    };
  }
  scheduleRender();
}
function onPointerMove(e) {
  if (!drawing || !draft) return;
  const p = pointerToImage(e);
  if (draft.kind === 'rect') {
    draft.x = Math.min(draft._x0, p.x);
    draft.y = Math.min(draft._y0, p.y);
    draft.w = Math.abs(p.x - draft._x0);
    draft.h = Math.abs(p.y - draft._y0);
  } else {
    const last = draft.points[draft.points.length - 1];
    if (Math.hypot(p.x - last.x, p.y - last.y) > 2) draft.points.push(p);
  }
  scheduleRender();
}
function onPointerUp() {
  if (!drawing) return;
  drawing = false;
  if (draft) {
    const valid = draft.kind === 'stroke' || (draft.w >= 4 && draft.h >= 4);
    if (valid) {
      const { _x0, _y0, ...mask } = draft;
      masks.value = [...masks.value, mask];
      selectedId.value = mask.id;
      pushHistory();
    }
    draft = null;
    scheduleRender();
  }
}

// ---------- 遮罩操作 ----------
function setStyle(key) {
  style.value = key;
  const sel = masks.value.find((m) => m.id === selectedId.value);
  if (sel && sel.style !== key) {
    sel.style = key;
    pushHistory();
    scheduleRender();
  }
}
function selectMask(id, scroll = false) {
  selectedId.value = id;
  const m = masks.value.find((item) => item.id === id);
  if (m) style.value = m.style;
  if (scroll && m && containerRef.value && m.kind === 'rect') {
    containerRef.value.scrollTo({
      left: (m.x + m.w / 2) * displayScale.value - containerRef.value.clientWidth / 2,
      top: (m.y + m.h / 2) * displayScale.value - containerRef.value.clientHeight / 2,
      behavior: 'smooth',
    });
  }
  scheduleRender();
}
function removeMask(id) {
  masks.value = masks.value.filter((m) => m.id !== id);
  if (selectedId.value === id) selectedId.value = null;
  pushHistory();
}
function deleteSelected() {
  if (selectedId.value) removeMask(selectedId.value);
}
function clearMasks() {
  if (!masks.value.length) return;
  if (!window.confirm('清空全部遮罩？可以用「撤销」恢复。')) return;
  masks.value = [];
  selectedId.value = null;
  pushHistory();
}
function onKeydown(e) {
  const tag = (e.target?.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea') return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    if (e.shiftKey) redo(); else undo();
  } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
    e.preventDefault();
    redo();
  } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId.value) {
    e.preventDefault();
    deleteSelected();
  }
}

// ---------- 自动识别 ----------
function setOcrMode(mode) {
  ocrMode.value = mode;
  try { localStorage.setItem(OCR_MODE_KEY, mode); } catch { /* 隐私模式下忽略 */ }
}

function prepareOcrCanvas() {
  const { w, h } = img.value;
  const maxDim = Math.max(w, h);
  let scale = 1;
  if (maxDim > 2400) scale = 2400 / maxDim;
  else if (w < 1000) scale = Math.min(2, 1000 / w);
  if (scale === 1) return { canvas: sourceCanvas, invScale: 1 };
  const c = makeCanvas(Math.round(w * scale), Math.round(h * scale));
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(sourceCanvas, 0, 0, c.width, c.height);
  return { canvas: c, invScale: 1 / scale };
}

function linesFromTesseract(data, invScale) {
  const rawLines = [];
  if (Array.isArray(data?.blocks)) {
    for (const block of data.blocks) {
      for (const para of block.paragraphs || []) {
        for (const line of para.lines || []) rawLines.push(line);
      }
    }
  }
  if (!rawLines.length && Array.isArray(data?.lines)) rawLines.push(...data.lines);
  return rawLines
    .filter((l) => l?.text?.trim() && l.bbox)
    .map((l) => ({
      text: l.text.trim(),
      x: l.bbox.x0 * invScale,
      y: l.bbox.y0 * invScale,
      w: (l.bbox.x1 - l.bbox.x0) * invScale,
      h: (l.bbox.y1 - l.bbox.y0) * invScale,
    }));
}

const OCR_STATUS_TEXT = {
  'loading tesseract core': '加载识别引擎…',
  'initializing tesseract': '初始化识别引擎…',
  'loading language traineddata': '下载语言模型（首次）…',
  'initializing api': '初始化识别引擎…',
  'recognizing text': '本地识别中…',
};

async function detectLocal() {
  const { createWorker } = await import('tesseract.js');
  if (!tessWorker) {
    tessWorker = await createWorker('eng', 1, {
      workerPath: '/tesseract/worker.min.js',
      corePath: '/tesseract/core',
      langPath: '/tesseract/lang',
      logger: (m) => {
        ocrStatus.value = OCR_STATUS_TEXT[m.status] || '本地识别中…';
        ocrProgress.value = m.progress || 0;
      },
    });
  }
  const { canvas, invScale } = prepareOcrCanvas();
  const { data } = await tessWorker.recognize(canvas, {}, { blocks: true });
  return linesFromTesseract(data, invScale);
}

async function detectServer() {
  ocrStatus.value = '上传服务器识别中…';
  const fd = new FormData();
  fd.append('file', img.value.file);
  const res = await fetch('/video-worker/ocr-boxes', { method: 'POST', body: fd });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || data.error || `服务器识别失败（${res.status}），可切换本地识别重试`);
  const sx = data.width ? img.value.w / data.width : 1;
  const sy = data.height ? img.value.h / data.height : 1;
  return (data.lines || []).map((l) => ({
    text: l.text, x: l.x * sx, y: l.y * sy, w: l.w * sx, h: l.h * sy,
  }));
}

async function runAutoDetect() {
  if (!img.value || ocrBusy.value) return;
  ocrBusy.value = true;
  ocrProgress.value = 0;
  ocrStatus.value = ocrMode.value === 'local' ? '准备本地识别…' : '上传服务器识别中…';
  error.value = '';
  try {
    const lines = ocrMode.value === 'local' ? await detectLocal() : await detectServer();
    const found = detectSensitive(lines, { imageWidth: img.value.w, imageHeight: img.value.h })
      .map((m) => ({ ...m, style: style.value }));
    // 重新识别只替换自动遮罩，手动补的框保留
    masks.value = [...masks.value.filter((m) => m.source !== 'auto'), ...found];
    selectedId.value = null;
    pushHistory();
    if (found.length) {
      setNotice(`识别到 ${found.length} 处敏感信息，已自动遮盖。逐条核对下面的清单，漏掉的手动补框。`);
    } else {
      setNotice('没识别到敏感信息。自动识别可能漏检，请人工检查，必要时手动框选。');
    }
  } catch (e) {
    setError(e.message || '自动识别失败，可以手动框选打码');
  } finally {
    ocrBusy.value = false;
    ocrStatus.value = '';
    ocrProgress.value = 0;
    scheduleRender();
  }
}

// ---------- 导出 ----------
function renderExportCanvas() {
  const canvas = makeCanvas(img.value.w, img.value.h);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(sourceCanvas, 0, 0);
  drawMasks(ctx, masks.value, 1);
  return canvas;
}
function exportBlob() {
  return new Promise((resolve, reject) => {
    renderExportCanvas().toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('生成图片失败'))),
      'image/png',
    );
  });
}
function confirmIfNoMask(action) {
  if (enabledCount.value > 0) return true;
  return window.confirm(`还没有任何生效的遮罩，${action}的将是原图。确定继续吗？`);
}
async function exportPng() {
  if (!confirmIfNoMask('导出')) return;
  exporting.value = true;
  try {
    await saveBlob(await exportBlob(), 'prohub-privacy-mask.png');
    setNotice('已导出打码图。');
  } catch (e) {
    setError(e.message || '导出失败，请重试');
  } finally {
    exporting.value = false;
  }
}
async function copyPng() {
  if (!confirmIfNoMask('复制')) return;
  if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
    setError('当前浏览器不支持复制图片，请用「导出打码图」保存');
    return;
  }
  exporting.value = true;
  try {
    try {
      // Safari 需要把 Promise 直接交给 ClipboardItem 以保住用户手势
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': exportBlob() })]);
    } catch {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': await exportBlob() })]);
    }
    copied.value = true;
    setNotice('打码图已复制，去微信/钉钉里粘贴吧。');
    setTimeout(() => { copied.value = false; }, 2500);
  } catch {
    setError('复制失败，请用「导出打码图」保存');
  } finally {
    exporting.value = false;
  }
}

onMounted(() => {
  window.addEventListener('paste', onPaste);
  window.addEventListener('keydown', onKeydown);
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => { measureFit(); scheduleRender(); });
    // 容器在选图后才出现，靠 watch 挂载
    watch(containerRef, (el) => { if (el) resizeObserver.observe(el); }, { immediate: true });
  }
});
onBeforeUnmount(() => {
  window.removeEventListener('paste', onPaste);
  window.removeEventListener('keydown', onKeydown);
  resizeObserver?.disconnect();
  tessWorker?.terminate?.().catch(() => {});
  tessWorker = null;
});
</script>
