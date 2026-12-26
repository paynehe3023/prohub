<template>
  <div class="theme-page max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="截图隐私打码" />
    <div class="liquid-glass p-5 sm:p-6 space-y-4">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconShieldLock class="w-4 h-4 text-ios-green" /> {{ ocrMode === 'server' ? '已选服务器识别 · 点识别时才上传' : '本地打码 · 默认不上传图片' }}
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
              class="min-h-[40px] px-3.5 py-1.5 rounded-full text-[0.8125rem] font-medium transition-all"
              :class="tool === t.key ? 'bg-ios-blue text-white' : 'text-zinc-300 hover:text-white'">{{ t.label }}</button>
          </div>
          <div class="flex rounded-full liquid-glass-inset p-1 gap-1">
            <button v-for="s in styles" :key="s.key" type="button" @click="setStyle(s.key)"
              class="min-h-[40px] px-3.5 py-1.5 rounded-full text-[0.8125rem] font-medium transition-all"
              :class="style === s.key ? 'bg-ios-blue text-white' : 'text-zinc-300 hover:text-white'">{{ s.label }}</button>
          </div>
          <label v-if="tool === 'brush'" class="flex items-center gap-2 text-[0.8125rem] text-zinc-400">
            画笔 {{ brushSize }}px
            <input v-model.number="brushSize" type="range" min="8" max="160" class="w-28 h-[40px] accent-ios-blue" />
          </label>
          <div class="flex gap-1.5 ml-auto">
            <button type="button" :disabled="!canUndo" @click="undo" class="min-h-[40px] px-3 py-1.5 rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-200 disabled:opacity-40">撤销</button>
            <button type="button" :disabled="!canRedo" @click="redo" class="min-h-[40px] px-3 py-1.5 rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-200 disabled:opacity-40">重做</button>
            <button type="button" :disabled="!selectedId" @click="deleteSelected" class="min-h-[40px] px-3 py-1.5 rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-200 disabled:opacity-40">删除选中</button>
            <button type="button" :disabled="!masks.length" @click="clearMasks" class="min-h-[40px] px-3 py-1.5 rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-200 disabled:opacity-40">清空</button>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-3 text-[0.8125rem] text-zinc-400">
          <span>{{ toolHint }}</span>
          <span v-if="selectedInfo" class="px-2.5 py-0.5 rounded-full liquid-glass-inset text-zinc-200">已选 {{ selectedInfo }}</span>
          <span class="ml-auto flex items-center gap-2">
            <button type="button" @click="zoomPercent = 100" class="min-h-[40px] px-3 py-1 rounded-full liquid-glass-inset text-zinc-200">适应宽度</button>
            <input v-model.number="zoomPercent" type="range" min="25" max="300" class="w-28 h-[40px] accent-ios-blue" />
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
            <button type="button" :disabled="ocrBusy" @click="setOcrMode('local')"
              class="text-left rounded-[14px] p-3.5 border transition-all"
              :class="ocrMode === 'local' ? 'border-ios-blue bg-ios-blue/15' : 'border-white/10 hover:border-white/25'">
              <span class="block text-[0.875rem] font-semibold text-white">本地识别（推荐）</span>
              <span class="block mt-1 text-[0.8125rem] text-zinc-400 leading-relaxed">图片不上传，在你的浏览器里识别。首次需下载约 7MB 识别模型，之后走缓存。只认数字字母：靠「卡号」等中文标签判断的卡号、省份汉字车牌可能漏检，导出前请人工核对。</span>
            </button>
            <button type="button" :disabled="ocrBusy" @click="setOcrMode('server')"
              class="text-left rounded-[14px] p-3.5 border transition-all"
              :class="ocrMode === 'server' ? 'border-ios-blue bg-ios-blue/15' : 'border-white/10 hover:border-white/25'">
              <span class="block text-[0.875rem] font-semibold text-white">服务器识别</span>
              <span class="block mt-1 text-[0.8125rem] text-zinc-400 leading-relaxed">需上传服务器识别，服务器不保留数据。中英文都认，复杂截图更准。只有你点识别时才上传。</span>
            </button>
          </div>
          <div class="flex flex-wrap items-center gap-3">
            <button type="button" :disabled="ocrBusy" @click="runAutoDetect"
              class="min-h-[44px] px-6 py-2.5 rounded-[14px] btn-ios btn-ios-primary font-semibold disabled:opacity-40 transition-all">
              {{ ocrBusy ? (ocrStatus || '识别中…') : '开始自动识别' }}
            </button>
            <span v-if="ocrBusy && ocrProgress > 0" class="text-[0.8125rem] text-zinc-400">{{ Math.round(ocrProgress * 100) }}%</span>
            <button v-if="ocrBusy" type="button" @click="cancelAutoDetect()"
              class="min-h-[44px] px-5 py-2.5 rounded-[14px] liquid-glass-inset text-zinc-200 font-semibold active:scale-[0.97] transition-all">取消识别</button>
            <span class="text-[0.8125rem] text-ios-orange">自动识别可能漏检，地址、姓名不在自动识别范围，需手动框选；导出前请人工检查一遍，没盖住的手动补框。</span>
          </div>

          <!-- 自动遮罩清单 -->
          <div v-if="autoGroups.length" class="space-y-2.5 pt-1">
            <div v-for="group in autoGroups" :key="group.category">
              <p class="text-[0.8125rem] text-zinc-400 mb-1.5">{{ group.label }}（{{ group.items.length }}）</p>
              <div class="flex flex-wrap gap-2">
                <div v-for="m in group.items" :key="m.id"
                  class="flex items-center gap-2 min-h-[44px] rounded-full pl-3 pr-1.5 py-1.5 border cursor-pointer transition-all"
                  :class="selectedId === m.id ? 'border-ios-blue bg-ios-blue/20' : 'border-white/10 bg-white/5'"
                  @click="selectMask(m.id, true)">
                  <input type="checkbox" v-model="m.enabled" class="accent-ios-blue w-5 h-5 shrink-0" @click.stop @change="pushHistory" />
                  <span class="text-[0.8125rem]" :class="m.enabled ? 'text-zinc-100' : 'text-zinc-500 line-through'">{{ m.preview }}</span>
                  <button type="button" class="w-10 h-10 shrink-0 rounded-full text-zinc-400 hover:text-white hover:bg-white/10" title="删除这条遮罩" @click.stop="removeMask(m.id)">✕</button>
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
import {
  frameCorners,
  maskBounds,
  normalizeAngle,
  pointInRotatedRect,
  pointerAngleDeg,
  rectCorners,
  resizeRectFromCorner,
  rotateHandlePosAuto,
  rotatePoints,
  scaleStrokeFromCorner,
  selectionFrame,
  snapAngle,
} from '../../lib/privacy-mask-transform.js';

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
let transformDrag = null; // 选择工具下的移动/缩放/旋转拖拽（以开始时几何为基准）
let tessWorker = null;
let ocrSeq = 0;
let ocrController = null;
let ocrCancelReject = null;
let copyTimer = 0;
let activePointerId = null;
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
  select: '点击遮罩选中：拖动移动，拖角部方块缩放，拖顶部圆点旋转（Shift 按 15° 吸附）',
}[tool.value]));
const selectedMask = computed(() => masks.value.find((m) => m.id === selectedId.value) || null);
const selectedInfo = computed(() => {
  const m = selectedMask.value;
  if (!m) return '';
  if (m.kind === 'stroke') {
    const b = maskBounds(m);
    return `${Math.round(b.w)}×${Math.round(b.h)}`;
  }
  const angle = Math.round(normalizeAngle(m.angle || 0));
  return `${Math.round(m.w)}×${Math.round(m.h)} · ${angle}°`;
});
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
  cancelAutoDetect(true); // 在途识别作废，旧图坐标的遮罩不许落到新图上
  let bitmap;
  try {
    bitmap = await decodeImage(file);
  } catch {
    setError('图片解码失败，换一张试试（HEIC 等格式请先转成 JPG/PNG）');
    return;
  }
  const w = bitmap.width;
  const h = bitmap.height;
  if (!w || !h || w * h > 40 * 1000 * 1000) {
    if (bitmap.close) bitmap.close();
    setError(`图片尺寸 ${w}×${h} 过大（上限约 4000 万像素），请缩小或裁剪后再试`);
    return;
  }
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
  copied.value = false;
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
    const corners = rectCorners(mask);
    ctx.moveTo(corners[0].x * s, corners[0].y * s);
    for (const c of corners.slice(1)) ctx.lineTo(c.x * s, c.y * s);
    ctx.closePath();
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
  // 描边提示：选中=蓝实线（旋转框/涂抹包围盒），未启用自动遮罩=橙虚线（提醒这条不会被遮）
  ctx.lineWidth = Math.max(1.5, 2 * dpr);
  for (const m of list) {
    const isSelected = m.id === selectedId.value;
    if (!isSelected && (m.enabled || m.kind !== 'rect')) continue;
    ctx.save();
    ctx.strokeStyle = isSelected ? '#0a84ff' : 'rgba(255,159,10,0.9)';
    ctx.setLineDash(isSelected ? [] : [6 * dpr, 4 * dpr]);
    const corners = frameCorners(selectionFrame(m));
    ctx.beginPath();
    ctx.moveTo(corners[0].x * s, corners[0].y * s);
    for (const c of corners.slice(1)) ctx.lineTo(c.x * s, c.y * s);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
  // 选中手柄：只在选择工具下显示，避免框选/涂抹时误触
  const sel = list.find((m) => m.id === selectedId.value);
  if (sel && tool.value === 'select') {
    const frame = selectionFrame(sel);
    const px = s / displayScale.value; // 1 显示像素 = 多少画布像素
    const corners = frameCorners(frame);
    const { topMid, handle } = rotateHandlePosAuto(frame, 28 / displayScale.value);
    ctx.save();
    ctx.strokeStyle = '#0a84ff';
    ctx.fillStyle = '#fff';
    ctx.lineWidth = Math.max(1.5, 2 * dpr);
    // 旋转手柄连接线 + 圆点
    ctx.beginPath();
    ctx.moveTo(topMid.x * s, topMid.y * s);
    ctx.lineTo(handle.x * s, handle.y * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(handle.x * s, handle.y * s, 9 * px, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 角部缩放手柄（小方块）
    const half = 7 * px;
    for (const c of corners) {
      ctx.beginPath();
      ctx.rect(c.x * s - half, c.y * s - half, half * 2, half * 2);
      ctx.fill();
      ctx.stroke();
    }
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
watch([masks, selectedId, zoomPercent, fitScale, tool], scheduleRender, { deep: true });

// ---------- 指针绘制 ----------
function pointerToImage(e, clamp = true) {
  const rect = canvasRef.value.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * img.value.w;
  const y = ((e.clientY - rect.top) / rect.height) * img.value.h;
  if (!clamp) return { x, y };
  return {
    x: Math.min(Math.max(x, 0), img.value.w),
    y: Math.min(Math.max(y, 0), img.value.h),
  };
}

function hitTest(p) {
  for (let i = masks.value.length - 1; i >= 0; i -= 1) {
    const m = masks.value[i];
    if (m.kind === 'rect') {
      if (pointInRotatedRect(p, m)) return m;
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

/** 命中已选中遮罩的手柄：返回 { type: 'resize', corner } / { type: 'rotate' } / null */
function hitHandle(mask, p) {
  const frame = selectionFrame(mask);
  const tol = 18 / displayScale.value; // 18 显示像素命中半径，触摸友好
  const { handle } = rotateHandlePosAuto(frame, 28 / displayScale.value);
  if (Math.hypot(p.x - handle.x, p.y - handle.y) <= tol) return { type: 'rotate' };
  const corners = frameCorners(frame);
  for (let i = 0; i < corners.length; i += 1) {
    if (Math.hypot(p.x - corners[i].x, p.y - corners[i].y) <= tol) {
      return { type: 'resize', corner: i };
    }
  }
  return null;
}

function startTransform(type, mask, p, extra = {}) {
  const frame = selectionFrame(mask);
  transformDrag = {
    type,
    id: mask.id,
    orig: JSON.parse(JSON.stringify(mask)),
    startPointer: p,
    center: { x: frame.cx, y: frame.cy },
    startPointerAngle: pointerAngleDeg(p, { x: frame.cx, y: frame.cy }),
    ...extra,
  };
}

function applyTransform(e) {
  const drag = transformDrag;
  const mask = masks.value.find((m) => m.id === drag.id);
  if (!mask) return;
  const p = pointerToImage(e, false);
  const orig = drag.orig;
  if (drag.type === 'move') {
    const b = maskBounds(orig);
    const dx = Math.min(Math.max(p.x - drag.startPointer.x, -b.x - b.w + 8), img.value.w - b.x - 8);
    const dy = Math.min(Math.max(p.y - drag.startPointer.y, -b.y - b.h + 8), img.value.h - b.y - 8);
    if (mask.kind === 'stroke') {
      mask.points = orig.points.map((pt) => ({ x: pt.x + dx, y: pt.y + dy }));
    } else {
      mask.x = orig.x + dx;
      mask.y = orig.y + dy;
    }
  } else if (drag.type === 'resize') {
    if (mask.kind === 'stroke') {
      const out = scaleStrokeFromCorner(orig, drag.corner, p);
      mask.points = out.points;
      mask.brushSize = out.brushSize;
    } else {
      Object.assign(mask, resizeRectFromCorner(orig, drag.corner, p));
    }
  } else if (drag.type === 'rotate') {
    const delta = pointerAngleDeg(p, drag.center) - drag.startPointerAngle;
    if (mask.kind === 'stroke') {
      // 涂抹无基准角度：对本次旋转量吸附（Shift 15° 步进，或接近整直角）
      const snapped = snapAngle(delta, { shift: e.shiftKey });
      const applied = e.shiftKey || Math.abs(snapped - delta) <= 4 ? snapped : delta;
      mask.points = rotatePoints(orig.points, drag.center, applied);
    } else {
      mask.angle = snapAngle((orig.angle || 0) + delta, { shift: e.shiftKey });
    }
  }
  scheduleRender();
}

function onPointerDown(e) {
  if (!img.value) return;
  if (activePointerId !== null) return;
  activePointerId = e.pointerId;
  e.preventDefault();
  canvasRef.value.setPointerCapture?.(e.pointerId);
  if (tool.value === 'select') {
    const p = pointerToImage(e, false);
    const sel = selectedMask.value;
    // 优先级：已选中遮罩的手柄 > 任意遮罩本体（选中+移动）> 取消选中
    if (sel) {
      const handle = hitHandle(sel, p);
      if (handle) {
        startTransform(handle.type, sel, p, { corner: handle.corner });
        return;
      }
    }
    const hit = hitTest(p);
    selectedId.value = hit ? hit.id : null;
    if (hit) {
      style.value = hit.style;
      startTransform('move', hit, p);
    }
    scheduleRender();
    return;
  }
  const p = pointerToImage(e);
  drawing = true;
  maskSeq += 1;
  if (tool.value === 'rect') {
    draft = {
      id: `manual-${maskSeq}`, kind: 'rect', source: 'manual', style: style.value,
      enabled: true, x: p.x, y: p.y, w: 0, h: 0, angle: 0, _x0: p.x, _y0: p.y,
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
  if (e.pointerId !== activePointerId) return;
  if (transformDrag) {
    applyTransform(e);
    return;
  }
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
function onPointerUp(e) {
  if (e && e.pointerId !== activePointerId) return;
  activePointerId = null;
  const cancelled = e?.type === 'pointercancel';
  if (transformDrag) {
    const drag = transformDrag;
    transformDrag = null;
    const mask = masks.value.find((m) => m.id === drag.id);
    if (mask) {
      if (cancelled) {
        // 中途取消：恢复拖拽开始时的几何，不入历史
        const idx = masks.value.findIndex((m) => m.id === drag.id);
        masks.value.splice(idx, 1, drag.orig);
      } else if (JSON.stringify(mask) !== JSON.stringify(drag.orig)) {
        pushHistory();
      }
    }
    scheduleRender();
    return;
  }
  if (!drawing) return;
  drawing = false;
  if (draft) {
    const valid = !cancelled && (draft.kind === 'stroke' || (draft.w >= 4 && draft.h >= 4));
    if (!valid && !cancelled && draft.kind === 'rect') setNotice('框太小，未添加遮罩；按住拖拽框出要遮盖的区域。');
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
  tool.value = 'select'; // 点清单条目直接进入选择工具，方便立刻拖拽微调
  const m = masks.value.find((item) => item.id === id);
  if (m) style.value = m.style;
  if (scroll && m && containerRef.value) {
    const b = maskBounds(m);
    containerRef.value.scrollTo({
      left: (b.x + b.w / 2) * displayScale.value - containerRef.value.clientWidth / 2,
      top: (b.y + b.h / 2) * displayScale.value - containerRef.value.clientHeight / 2,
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
  // 只供本地识别用：缩放后转灰度再喂 Tesseract。彩色气泡（如微信绿泡）会让
  // Tesseract 二值化分割把整片气泡当图形丢掉，灰度化后可正常分割。
  // 服务器模式上传原图，不走这里；sourceCanvas 不被修改。
  const { w, h } = img.value;
  const maxDim = Math.max(w, h);
  let scale = 1;
  if (maxDim > 2400) scale = 2400 / maxDim;
  else if (w < 1000) scale = Math.min(2, 1000 / w);
  const c = makeCanvas(Math.round(w * scale), Math.round(h * scale));
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(sourceCanvas, 0, 0, c.width, c.height);
  const imageData = ctx.getImageData(0, 0, c.width, c.height);
  const px = imageData.data;
  for (let i = 0; i < px.length; i += 4) {
    const gray = Math.round(px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114);
    px[i] = gray;
    px[i + 1] = gray;
    px[i + 2] = gray;
  }
  ctx.putImageData(imageData, 0, 0);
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

async function detectLocal(isStale) {
  const { createWorker } = await import('tesseract.js');
  if (!tessWorker) {
    const worker = await createWorker('eng', 1, {
      workerPath: '/tesseract/worker.min.js',
      corePath: '/tesseract/core',
      langPath: '/tesseract/lang',
      logger: (m) => {
        if (isStale()) return;
        ocrStatus.value = OCR_STATUS_TEXT[m.status] || '本地识别中…';
        ocrProgress.value = m.progress || 0;
      },
    });
    // 等待建 worker 期间已被取消/超时：新 worker 没人接管，终止掉不留后台任务
    if (isStale()) { worker.terminate?.().catch(() => {}); throw new Error('已取消识别'); }
    tessWorker = worker;
  }
  const { canvas, invScale } = prepareOcrCanvas();
  const { data } = await tessWorker.recognize(canvas, {}, { blocks: true });
  return linesFromTesseract(data, invScale);
}

/**
 * 服务器模式上传「摆正方向后的副本」而不是原文件：
 * 原文件带 EXIF 方向时服务器按存储方向识别，返回坐标与画面对不上，遮罩会错位漏盖；
 * 副本同时不带 EXIF 元数据。白底打底防透明 PNG 转 JPEG 后黑底黑字。
 */
async function orientedUploadBlob() {
  try {
    const c = makeCanvas(img.value.w, img.value.h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(sourceCanvas, 0, 0);
    const blob = await new Promise((resolve) => c.toBlob(resolve, 'image/jpeg', 0.92));
    if (blob) return blob;
  } catch { /* 降级原文件 */ }
  return img.value.file;
}

async function detectServer(signal) {
  ocrStatus.value = '上传服务器识别中…';
  const fd = new FormData();
  fd.append('file', await orientedUploadBlob(), 'privacy-mask.jpg');
  const res = await fetch('/video-worker/ocr-boxes', { method: 'POST', body: fd, signal });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || data.error || `服务器识别失败（${res.status}），可切换本地识别重试`);
  const sx = data.width ? img.value.w / data.width : 1;
  const sy = data.height ? img.value.h / data.height : 1;
  return (data.lines || [])
    .filter((l) => l && typeof l.text === 'string')
    .map((l) => ({ text: l.text, x: l.x * sx, y: l.y * sy, w: l.w * sx, h: l.h * sy }));
}

function cancelAutoDetect(silent = false) {
  ocrSeq += 1;
  // 本地 recognize 在 worker 被终止后可能永不 settle，靠这个 reject 让等待方收尾（超时报错才显示得出来）
  if (ocrCancelReject) { const reject = ocrCancelReject; ocrCancelReject = null; reject(new Error('已取消识别')); }
  if (ocrController) { ocrController.abort(); ocrController = null; }
  // 只在识别中才终止 worker；空闲时保留复用（换图不该把已加载的模型扔掉）
  if (ocrBusy.value && tessWorker) { tessWorker.terminate?.().catch(() => {}); tessWorker = null; }
  if (ocrBusy.value) {
    ocrBusy.value = false;
    ocrStatus.value = '';
    ocrProgress.value = 0;
    if (!silent) setNotice('已取消识别。');
  }
}

async function runAutoDetect() {
  if (!img.value || ocrBusy.value) return;
  const seq = ++ocrSeq;
  const isStale = () => seq !== ocrSeq;
  const mode = ocrMode.value;
  ocrBusy.value = true;
  ocrProgress.value = 0;
  ocrStatus.value = mode === 'local' ? '准备本地识别…' : '上传服务器识别中…';
  error.value = '';
  // 超时兜底：服务器 60 秒、本地 180 秒（首次下载模型）；超时按取消处理并明确报错，不无限转圈
  const timeoutMs = mode === 'local' ? 180000 : 60000;
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; cancelAutoDetect(true); }, timeoutMs);
  try {
    const cancelPromise = new Promise((_, reject) => { ocrCancelReject = reject; });
    let lines;
    if (mode === 'local') {
      lines = await Promise.race([detectLocal(isStale), cancelPromise]);
    } else {
      ocrController = new AbortController();
      lines = await Promise.race([detectServer(ocrController.signal), cancelPromise]);
    }
    if (isStale()) return; // 已取消/换图/超时，旧结果丢弃
    const found = detectSensitive(lines, { imageWidth: img.value.w, imageHeight: img.value.h })
      .map((m) => ({ ...m, style: style.value, angle: 0 }));
    // 重新识别只替换自动遮罩，手动补的框保留
    masks.value = [...masks.value.filter((m) => m.source !== 'auto'), ...found];
    selectedId.value = null;
    pushHistory();
    if (found.length) {
      // 切到选择工具并选中第一条，手柄直接可见，方便立刻微调大小/旋转
      tool.value = 'select';
      selectedId.value = found[0].id;
      style.value = found[0].style;
      setNotice(`识别到 ${found.length} 处敏感信息，已自动遮盖。逐条核对下面的清单，漏掉的手动补框。`);
    } else {
      setNotice('没识别到敏感信息。自动识别可能漏检，请人工检查，必要时手动框选。');
    }
  } catch (e) {
    if (timedOut) {
      setError(`识别超时（${timeoutMs / 1000} 秒）已取消，可以重试、切换识别模式，或手动框选打码`);
    } else if (!isStale()) {
      setError(mode === 'local'
        ? '本地识别失败（模型下载或浏览器兼容问题），可切换服务器识别，或手动框选打码'
        : (e.message || '自动识别失败，可以手动框选打码'));
    }
  } finally {
    clearTimeout(timer);
    if (!isStale()) {
      ocrBusy.value = false;
      ocrStatus.value = '';
      ocrProgress.value = 0;
      ocrController = null;
      ocrCancelReject = null;
    }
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
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => { copied.value = false; }, 2500);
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
  cancelAutoDetect(true);
  window.removeEventListener('paste', onPaste);
  window.removeEventListener('keydown', onKeydown);
  resizeObserver?.disconnect();
  tessWorker?.terminate?.().catch(() => {});
  tessWorker = null;
});
</script>
