<template>
  <div class="theme-page max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="人脸自动打码" />
    <div class="liquid-glass p-5 sm:p-6 space-y-4">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconFaceMask class="w-4 h-4 text-ios-blue" /> 双模式 · 本地不上传 / 精准上传不保留
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">人脸自动打码</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">
          合影发朋友圈、活动照片发群之前，一键把所有人脸打码。本地检测在你的浏览器运行、照片不上传
          （首次需下载约 9MB 引擎，之后缓存）；精准模式把照片上传服务器检测、更准，服务器只在内存处理、不保留任何数据。
        </p>
      </div>

      <!-- 打码样式 -->
      <div class="flex flex-wrap items-center gap-2">
        <span class="text-[0.875rem] text-zinc-300">打码样式</span>
        <button v-for="s in styles" :key="s.id" type="button"
          class="px-3.5 min-h-[40px] rounded-full text-[0.875rem] transition active:scale-[0.97]"
          :class="style === s.id ? 'bg-ios-blue text-white font-medium' : 'liquid-glass-inset text-zinc-200 hover:text-white'"
          @click="style = s.id">{{ s.label }}</button>
        <template v-if="style === 'emoji'">
          <button v-for="e in emojis" :key="e" type="button"
            class="w-10 h-10 rounded-full text-lg transition active:scale-[0.95]"
            :class="emoji === e ? 'bg-ios-blue/30 border border-ios-blue/60' : 'liquid-glass-inset'"
            @click="emoji = e">{{ e }}</button>
        </template>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <span class="text-[0.875rem] text-zinc-300">检测模式</span>
        <button type="button" class="px-3.5 min-h-[40px] rounded-full text-[0.875rem] transition active:scale-[0.97]"
          :class="mode === 'local' ? 'bg-ios-blue text-white font-medium' : 'liquid-glass-inset text-zinc-200 hover:text-white'"
          @click="mode = 'local'">本地检测 · 不上传</button>
        <button type="button" class="px-3.5 min-h-[40px] rounded-full text-[0.875rem] transition active:scale-[0.97]"
          :class="mode === 'server' ? 'bg-ios-blue text-white font-medium' : 'liquid-glass-inset text-zinc-200 hover:text-white'"
          @click="mode = 'server'">精准模式 · 上传检测</button>
        <span class="text-[0.8125rem] text-zinc-500">{{ mode === 'server' ? '照片上传服务器检测小脸/大合影更准，服务器不保留任何数据' : '照片不离开你的设备，大合影小脸可能漏检' }}</span>
        <button v-if="items.length" type="button" :disabled="redetecting" class="liquid-glass-inset px-3.5 min-h-[40px] rounded-full text-[0.875rem] text-zinc-200 hover:text-white disabled:opacity-50" @click="redetectAll">{{ redetecting ? '重新检测中…' : '按当前模式重新检测已有照片' }}</button>
        <span v-if="modeNotice" class="text-[0.8125rem] text-ios-orange">{{ modeNotice }}</span>
      </div>
      <div class="relative z-20 flex flex-wrap items-center gap-x-6 gap-y-2">
        <div v-if="style === 'mosaic' || style === 'blur'" class="flex items-center gap-2 text-[0.875rem] text-zinc-300">
          强度
          <span class="relative z-20 inline-block h-6 w-36 cursor-pointer touch-none select-none align-middle" role="slider" tabindex="0"
            :aria-valuemin="1" :aria-valuemax="20" :aria-valuenow="strength" aria-label="打码强度"
            @pointerdown="startSlider($event, 'strength', 1, 20, 1)"
            @keydown.left.prevent="nudgeSlider('strength', -1, 1, 20)" @keydown.right.prevent="nudgeSlider('strength', 1, 1, 20)" @keydown.home.prevent="strength = 1" @keydown.end.prevent="strength = 20">
            <span class="absolute left-0 right-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-white/20"></span>
            <span class="absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-[#007AFF]" :style="{ width: ((strength - 1) / (20 - 1) * 100) + '%' }"></span>
            <span class="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-md border border-slate-300" :style="{ left: ((strength - 1) / (20 - 1) * 100) + '%' }"></span>
          </span>
          <button type="button" class="liquid-glass-inset h-7 w-7 rounded-full text-zinc-200" @click="nudgeSlider('strength', -1, 1, 20)">−</button><span class="w-6 text-center text-zinc-200">{{ strength }}</span><button type="button" class="liquid-glass-inset h-7 w-7 rounded-full text-zinc-200" @click="nudgeSlider('strength', 1, 1, 20)">+</button>
        </div>
        <div class="flex items-center gap-2 text-[0.875rem] text-zinc-300">
          检测灵敏度
          <span class="relative z-20 inline-block h-6 w-36 cursor-pointer touch-none select-none align-middle" role="slider" tabindex="0"
            :aria-valuemin="0.1" :aria-valuemax="0.9" :aria-valuenow="threshold" aria-label="检测灵敏度"
            @pointerdown="startSlider($event, 'threshold', 0.1, 0.9, 0.05)"
            @keydown.left.prevent="nudgeSlider('threshold', -0.05, 0.1, 0.9)" @keydown.right.prevent="nudgeSlider('threshold', 0.05, 0.1, 0.9)" @keydown.home.prevent="threshold = 0.1" @keydown.end.prevent="threshold = 0.9">
            <span class="absolute left-0 right-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-white/20"></span>
            <span class="absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-[#007AFF]" :style="{ width: ((threshold - 0.1) / (0.9 - 0.1) * 100) + '%' }"></span>
            <span class="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-md border border-slate-300" :style="{ left: ((threshold - 0.1) / (0.9 - 0.1) * 100) + '%' }"></span>
          </span>
          <button type="button" class="liquid-glass-inset h-7 w-7 rounded-full text-zinc-200" @click="nudgeSlider('threshold', -0.05, 0.1, 0.9)">−</button><span class="w-10 text-center text-zinc-200">{{ threshold.toFixed(2) }}</span><button type="button" class="liquid-glass-inset h-7 w-7 rounded-full text-zinc-200" @click="nudgeSlider('threshold', 0.05, 0.1, 0.9)">+</button>
        </div>
        <span class="text-[0.8125rem] text-zinc-500">灵敏度越低检出越多、误检也越多；调低可找回小脸/侧脸</span>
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
        <p class="mt-2 text-[0.9375rem] text-zinc-200">点击选择、拖拽或粘贴照片（可多选，自动批量检测）</p>
        <p class="mt-1 text-[0.8125rem] text-zinc-500">支持 JPG / PNG / WebP / HEIC，最多 20 张、单张 30MB；本地模式在本机处理，精准模式上传服务器检测不保留</p>
        <input ref="fileInput" type="file" accept="image/jpeg,image/png,image/webp,.heic,.heif" multiple class="hidden" @change="onPick" />
      </div>

      <p v-if="engineState === 'loading'" class="text-[0.875rem] text-zinc-300">正在加载人脸检测引擎（首次约 9MB）…</p>
      <p v-if="progressText" class="text-[0.875rem] text-zinc-300">{{ progressText }}</p>
      <p v-if="globalError" class="text-[0.875rem] text-ios-red">{{ globalError }}</p>

      <!-- 批量操作 -->
      <div v-if="items.length" class="flex flex-wrap items-center gap-2">
        <span class="text-[0.875rem] text-zinc-300">共 {{ items.length }} 张 · 已打码人脸 {{ totalMasked }} 个</span>
        <span class="flex-1"></span>
        <button type="button" :disabled="busy || !readyItems.length" class="px-4 min-h-[40px] rounded-full bg-ios-blue text-white text-[0.875rem] font-medium active:scale-[0.97] transition disabled:opacity-50" @click="exportZip">
          {{ busy ? '处理中…' : '全部导出 ZIP' }}
        </button>
        <button type="button" :disabled="busy" class="px-4 min-h-[40px] rounded-full liquid-glass-inset text-[0.875rem] text-zinc-400 hover:text-white transition disabled:opacity-50" @click="clearAll">清空</button>
      </div>
      <p v-if="batchNote" class="text-[0.875rem]" :class="batchNoteOk ? 'text-ios-green' : 'text-ios-orange'">{{ batchNote }}</p>

      <!-- 缩略图条 -->
      <div v-if="items.length" class="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        <button v-for="item in items" :key="item.id" type="button"
          class="relative shrink-0 w-16 h-16 rounded-[14px] overflow-hidden transition"
          :class="current?.id === item.id ? 'ring-2 ring-ios-blue' : 'ring-1 ring-white/10 opacity-80 hover:opacity-100'"
          @click="selectItem(item)">
          <img v-if="item.thumb" :src="item.thumb" alt="" class="w-full h-full object-cover" />
          <span v-else class="w-full h-full flex items-center justify-center bg-white/5 text-zinc-500 text-[0.6875rem] px-1 text-center">{{ item.error ? '失败' : '处理中' }}</span>
          <span v-if="item.status === 'done'" class="absolute bottom-0.5 right-0.5 px-1.5 py-px rounded-full bg-black/65 text-white text-[0.625rem]">{{ maskedCount(item) }} 脸</span>
        </button>
      </div>

      <!-- 当前照片编辑区 -->
      <div v-if="current" class="space-y-3">
        <div class="flex flex-wrap items-center gap-2">
          <p class="text-[0.9375rem] font-medium text-white break-all">{{ current.name }}</p>
          <span class="text-[0.8125rem] text-zinc-500">{{ current.dimsLabel }}</span>
          <span class="flex-1"></span>
          <button type="button" :disabled="busy || current.status !== 'done'" class="px-4 min-h-[40px] rounded-full bg-ios-blue text-white text-[0.8125rem] font-medium active:scale-[0.97] transition disabled:opacity-50" @click="exportOne(current)">导出这张</button>
          <button type="button" class="px-3 min-h-[40px] rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-400 hover:text-white transition" @click="removeItem(current)">移除</button>
        </div>
        <p v-if="current.error" class="text-[0.875rem] text-ios-red">{{ current.error }}</p>
        <p v-else-if="current.status === 'detecting'" class="text-[0.875rem] text-zinc-300">正在检测人脸…</p>
        <p v-else-if="current.status === 'done' && !current.faces.length" class="text-[0.875rem] text-ios-orange">
          没检测到人脸。侧脸、小脸、被遮挡的脸可能漏检——可以在照片上拖拽手动框选补打码，或调低灵敏度后重新添加照片。
        </p>

        <div v-if="current.canvas" ref="stageRef" class="relative mx-auto select-none rounded-[14px] overflow-hidden bg-black/30"
          :style="{ maxWidth: stageMaxWidth + 'px' }">
          <canvas ref="previewRef" class="block w-full h-auto"></canvas>
          <div class="absolute inset-0 touch-none cursor-crosshair"
            @pointerdown="onStagePointerDown" @pointermove="onStagePointerMove" @pointerup="onStagePointerUp" @pointercancel="onStagePointerUp"></div>
        </div>
        <p v-if="current.status === 'done'" class="text-[0.8125rem] text-zinc-500">
          点选人脸框可拖动位置、拖右下角缩放；在空白处拖拽可手动补框（漏检时用）。
        </p>

        <!-- 人脸列表 -->
        <ul v-if="current.faces.length" class="space-y-2">
          <li v-for="(face, i) in current.faces" :key="face.id"
            class="flex items-center gap-3 rounded-[14px] px-3 py-2 cursor-pointer transition"
            :class="selectedFaceId === face.id ? 'bg-ios-blue/15 border border-ios-blue/40' : 'liquid-glass-inset'"
            @click="selectedFaceId = face.id">
            <span class="text-[0.875rem] text-zinc-200 flex-1">
              {{ face.manual ? '手动框' : `人脸 ${i + 1}` }}
              <span v-if="!face.manual" class="text-zinc-500">· 置信度 {{ Math.round(face.score * 100) }}%</span>
              <span v-if="!face.manual && face.score < threshold" class="text-ios-orange">· 低于灵敏度，未打码</span>
            </span>
            <button type="button" class="px-3 min-h-[36px] rounded-full text-[0.8125rem] transition"
              :class="face.enabled ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-400'"
              @click.stop="face.enabled = !face.enabled">{{ face.enabled ? '已打码' : '不打码' }}</button>
            <button type="button" class="text-zinc-500 hover:text-white text-[0.8125rem] min-h-[36px] px-1" @click.stop="deleteFace(face)">删除</button>
          </li>
        </ul>
      </div>

      <p class="text-[0.8125rem] text-zinc-500 leading-relaxed">
        说明：侧脸、低头、墨镜口罩遮挡、画面里很小的人脸可能漏检，导出前请逐张检查，漏掉的拖拽手动补框。
        导出按原图分辨率重新编码，GPS/拍摄时间等 EXIF 元数据不会带出去；HEIC 导出转 JPG 并标注。
        人脸检测模型为 Google MediaPipe BlazeFace（Apache-2.0），全程在浏览器本地运行。
      </p>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, markRaw, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { IconFaceMask, IconPhotoUp } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { saveBlob } from '../../lib/download';
import { expandBox, clampBox, mosaicSize, blurRadius, exportName, dedupeNames } from '../../lib/face-blur';

const styles = [
  { id: 'mosaic', label: '马赛克' },
  { id: 'blur', label: '模糊' },
  { id: 'black', label: '黑块' },
  { id: 'emoji', label: '表情贴纸' },
];
const emojis = ['🙈', '😎', '🤖', '🐱', '🌸'];
const style = ref('mosaic');
const mode = ref(localStorage.getItem('prohub-face-mode') || 'local');
const modeNotice = ref('');
const redetecting = ref(false);
watch(mode, (v) => {
  localStorage.setItem('prohub-face-mode', v);
  if (items.value.length) modeNotice.value = '已切换模式，已有照片仍是旧模式的检测结果，点「重新检测」按新模式重跑';
});
const emoji = ref('🙈');
const strength = ref(10);
const threshold = ref(0.18);
// 自定义滑杆：原生 range 在部分环境鼠标拖拽失效，改 pointer 事件自绘
const sliderRefs = { strength, threshold };
function setSlider(name, value, min, max, step) {
  const snapped = Math.round((value - min) / step) * step + min;
  sliderRefs[name].value = Math.min(max, Math.max(min, Math.round(snapped * 100) / 100));
}
function startSlider(event, name, min, max, step) {
  const el = event.currentTarget;
  el.setPointerCapture?.(event.pointerId);
  const update = (e) => {
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    setSlider(name, min + ratio * (max - min), min, max, step);
  };
  update(event);
  const move = (e) => update(e);
  const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
}
function nudgeSlider(name, delta, min, max) {
  sliderRefs[name].value = Math.min(max, Math.max(min, Math.round((sliderRefs[name].value + delta) * 100) / 100));
}

const items = ref([]);
const currentId = ref(null);
const selectedFaceId = ref(null);
const dragOver = ref(false);
const busy = ref(false);
const globalError = ref('');
const batchNote = ref('');
const batchNoteOk = ref(true);
const progressText = ref('');
const engineState = ref('idle'); // idle | loading | ready | error
const fileInput = ref(null);
const previewRef = ref(null);
const stageRef = ref(null);
let nextId = 1;
let detector = null;
let detectorPromise = null;

const current = computed(() => items.value.find((i) => i.id === currentId.value) || null);
const readyItems = computed(() => items.value.filter((i) => i.status === 'done' && i.canvas));
const stageMaxWidth = computed(() => {
  const c = current.value?.canvas;
  if (!c) return 720;
  return Math.min(720, c.width);
});

function isMasked(face) {
  return face.enabled && (face.manual || face.score >= threshold.value);
}
function maskedCount(item) {
  return item.faces.filter(isMasked).length;
}
const totalMasked = computed(() => items.value.reduce((n, i) => n + maskedCount(i), 0));

async function ensureDetector() {
  if (detector) return detector;
  if (!detectorPromise) {
    engineState.value = 'loading';
    detectorPromise = (async () => {
      const vision = await import('@mediapipe/tasks-vision');
      const fileset = await vision.FilesetResolver.forVisionTasks('/mediapipe/wasm');
      const opts = (delegate) => ({
        baseOptions: { modelAssetPath: '/mediapipe/blaze_face_short_range.tflite', delegate },
        runningMode: 'IMAGE',
        minDetectionConfidence: 0.1,
      });
      try {
        detector = await vision.FaceDetector.createFromOptions(fileset, opts('GPU'));
      } catch {
        detector = await vision.FaceDetector.createFromOptions(fileset, opts('CPU'));
      }
      engineState.value = 'ready';
      return detector;
    })().catch((e) => {
      engineState.value = 'error';
      detectorPromise = null;
      throw e;
    });
  }
  return detectorPromise;
}

function detectFormat(file) {
  if (/heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name)) return 'heic';
  if (file.type === 'image/png') return 'png';
  if (file.type === 'image/webp') return 'webp';
  return 'jpeg';
}

async function decodeToCanvas(file, format) {
  let blob = file;
  if (format === 'heic') {
    const heic2any = (await import('heic2any')).default;
    const converted = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.95 });
    blob = Array.isArray(converted) ? converted[0] : converted;
  }
  let bitmap;
  try {
    bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch {
    bitmap = await new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(blob);
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('图片解码失败')); };
      img.src = url;
    });
  }
  const w = bitmap.width;
  const h = bitmap.height;
  if (!w || !h) throw new Error('图片尺寸异常');
  if (Math.max(w, h) > 12000) throw new Error('图片尺寸过大（单边超过 12000px），请先缩小再试');
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').drawImage(bitmap, 0, 0);
  if (bitmap.close) bitmap.close();
  return canvas;
}

function makeThumb(canvas) {
  const scale = Math.min(1, 160 / Math.max(canvas.width, canvas.height));
  const t = document.createElement('canvas');
  t.width = Math.max(1, Math.round(canvas.width * scale));
  t.height = Math.max(1, Math.round(canvas.height * scale));
  t.getContext('2d').drawImage(canvas, 0, 0, t.width, t.height);
  return t.toDataURL('image/jpeg', 0.7);
}

// 多尺度分块检测：整图 + 2x2 重叠分块（大图再加 3x3），小脸/远景脸检出率大幅提升，IoU 去重
function detectFacesTiled(det, canvas) {
  const W = canvas.width, H = canvas.height;
  const regions = [{ x: 0, y: 0, w: W, h: H }];
  const grids = Math.max(W, H) > 1600 ? [2, 3, 4] : [2, 3];
  for (const g of grids) {
    const tw = W / g, th = H / g, ox = tw * 0.25, oy = th * 0.25;
    for (let i = 0; i < g; i++) for (let j = 0; j < g; j++) {
      const x = Math.max(0, i * tw - ox), y = Math.max(0, j * th - oy);
      regions.push({ x, y, w: Math.min(W - x, tw + ox * 2), h: Math.min(H - y, th + oy * 2) });
    }
  }
  const found = [];
  for (const r of regions) {
    let src = canvas;
    if (r.w !== W || r.h !== H) {
      src = document.createElement('canvas');
      src.width = Math.round(r.w); src.height = Math.round(r.h);
      src.getContext('2d').drawImage(canvas, r.x, r.y, r.w, r.h, 0, 0, src.width, src.height);
    }
    const result = det.detect(src);
    for (const d of result.detections || []) {
      const bb = d.boundingBox;
      found.push({
        x: bb.originX + r.x, y: bb.originY + r.y, width: bb.width, height: bb.height,
        score: d.categories?.[0]?.score ?? 0,
      });
    }
  }
  found.sort((a, b) => b.score - a.score);
  const kept = [];
  for (const f of found) {
    const dup = kept.some((k) => {
      const ix = Math.max(0, Math.min(k.x + k.width, f.x + f.width) - Math.max(k.x, f.x));
      const iy = Math.max(0, Math.min(k.y + k.height, f.y + f.height) - Math.max(k.y, f.y));
      const inter = ix * iy;
      const union = k.width * k.height + f.width * f.height - inter;
      return union > 0 && inter / union > 0.4;
    });
    if (!dup) kept.push(f);
  }
  return kept.map((f) => ({
    id: nextId++,
    ...expandBox(f, W, H),
    score: f.score,
    enabled: true,
    manual: false,
  }));
}

async function detectFacesServer(canvas) {
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.92));
  const form = new FormData();
  form.append('file', blob, 'photo.jpg');
  let res;
  try {
    res = await fetch('/video-worker/face-detect', { method: 'POST', body: form, signal: AbortSignal.timeout(30000) });
  } catch {
    throw new Error('精准检测超时或网络异常，可切换到本地检测重试');
  }
  if (!res.ok) throw new Error('精准检测服务暂时不可用，可切换本地检测重试');
  const data = await res.json();
  return (data.faces || []).map((f) => ({
    id: nextId++,
    ...expandBox(f, canvas.width, canvas.height),
    score: f.score,
    enabled: true,
    manual: false,
  })).sort((a, b) => b.score - a.score);
}

async function redetectAll() {
  if (redetecting.value || !items.value.length) return;
  redetecting.value = true;
  modeNotice.value = '';
  try {
    let det = null;
    if (mode.value === 'local') det = await ensureDetector();
    let faces = 0; let failed = 0;
    for (const item of items.value) {
      if (!item.canvas) continue;
      progressText.value = `正在重新检测：${item.name}`;
      try {
        const manual = item.faces.filter((f) => f.manual);
        const found = mode.value === 'server' ? await detectFacesServer(item.canvas) : detectFacesTiled(det, item.canvas);
        item.faces = [...found, ...manual];
        item.status = 'done'; item.error = '';
        faces += found.length;
      } catch (e) { failed++; item.error = `重新检测失败：${e?.message || '未知错误'}`; }
    }
    batchNoteOk.value = failed === 0;
    batchNote.value = `已按${mode.value === 'server' ? '精准' : '本地'}模式重新检测，共检出 ${faces} 张人脸${failed ? `，${failed} 张失败` : ''}（手动框已保留）。`;
    renderPreview();
  } catch {
    globalError.value = '人脸检测引擎加载失败，请检查网络后重试。';
  } finally { redetecting.value = false; progressText.value = ''; }
}

async function addFiles(fileList) {
  const files = [...fileList].filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name));
  if (!files.length) {
    globalError.value = '没有识别到图片文件，请选择 JPG / PNG / WebP / HEIC 照片。';
    return;
  }
  globalError.value = '';
  batchNote.value = '';
  const room = 20 - items.value.length;
  const accepted = files.slice(0, Math.max(0, room));
  if (files.length > accepted.length) {
    globalError.value = `一次最多处理 20 张，已忽略多出的 ${files.length - accepted.length} 张。`;
  }
  const newItems = accepted.map((file) => reactive({
    id: nextId++,
    name: file.name,
    file,
    format: detectFormat(file),
    status: 'waiting',
    error: '',
    canvas: null,
    thumb: '',
    dimsLabel: '',
    faces: [],
  }));
  items.value.push(...newItems);
  if (!currentId.value && newItems.length) currentId.value = newItems[0].id;

  let det = null;
  try {
    if (mode.value === 'local') det = await ensureDetector();
  } catch {
    globalError.value = '人脸检测引擎加载失败，请检查网络后重新添加照片（首次需下载约 9MB 引擎）。';
    for (const item of newItems) { item.status = 'error'; item.error = '检测引擎未加载'; }
    return;
  }

  let done = 0;
  for (const item of newItems) {
    progressText.value = `正在检测 ${done + 1} / ${newItems.length}：${item.name}`;
    try {
      if (item.file.size > 30 * 1024 * 1024) throw new Error('单张超过 30MB，请先压缩再试');
      item.status = 'detecting';
      const canvas = await decodeToCanvas(item.file, item.format);
      item.canvas = markRaw(canvas);
      item.thumb = makeThumb(canvas);
      item.dimsLabel = `${canvas.width}×${canvas.height}${item.format === 'heic' ? ' · HEIC 导出转 JPG' : ''}`;
      item.faces = mode.value === 'server' ? await detectFacesServer(canvas) : detectFacesTiled(det, canvas);
      item.status = 'done';
    } catch (e) {
      item.status = 'error';
      item.error = `这张处理失败：${e?.message || '未知错误'}（不影响其它照片）`;
    }
    done++;
    if (current.value?.id === item.id) renderPreview();
  }
  progressText.value = '';
  const failed = newItems.filter((i) => i.status === 'error').length;
  const faces = newItems.reduce((n, i) => n + i.faces.length, 0);
  batchNoteOk.value = failed === 0;
  batchNote.value = `检测完成：${newItems.length} 张中共检出 ${faces} 张人脸${failed ? `，${failed} 张失败` : ''}。导出前请逐张检查有无漏检。`;
  renderPreview();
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
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
  const files = [...(e.clipboardData?.files || [])];
  if (files.length) addFiles(files);
}
onMounted(() => window.addEventListener('paste', onPaste));
onBeforeUnmount(() => window.removeEventListener('paste', onPaste));

function selectItem(item) {
  currentId.value = item.id;
  selectedFaceId.value = null;
  nextTick(renderPreview);
}
function removeItem(item) {
  items.value = items.value.filter((i) => i.id !== item.id);
  if (currentId.value === item.id) {
    currentId.value = items.value[0]?.id ?? null;
    selectedFaceId.value = null;
    nextTick(renderPreview);
  }
}
function clearAll() {
  items.value = [];
  currentId.value = null;
  selectedFaceId.value = null;
  batchNote.value = '';
}
function deleteFace(face) {
  if (!current.value) return;
  current.value.faces = current.value.faces.filter((f) => f.id !== face.id);
  if (selectedFaceId.value === face.id) selectedFaceId.value = null;
}

// ---------- 打码渲染 ----------
function applyMask(ctx, source, face) {
  const { x, y, width: w, height: h } = face;
  if (style.value === 'black') {
    ctx.fillStyle = '#000';
    ctx.fillRect(x, y, w, h);
  } else if (style.value === 'emoji') {
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(x, y, w, h);
    ctx.save();
    ctx.font = `${Math.round(h * 1.05)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji.value, x + w / 2, y + h / 2 + h * 0.04);
    ctx.restore();
  } else if (style.value === 'blur' && 'filter' in ctx) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.filter = `blur(${blurRadius(w, strength.value)}px)`;
    const pad = blurRadius(w, strength.value) * 2;
    ctx.drawImage(source, x - pad, y - pad, w + pad * 2, h + pad * 2, x - pad, y - pad, w + pad * 2, h + pad * 2);
    ctx.restore();
  } else {
    // 马赛克（模糊不支持时也走这里兜底）
    const { w: sw, h: sh } = mosaicSize(w, h, strength.value);
    const tmp = document.createElement('canvas');
    tmp.width = sw;
    tmp.height = sh;
    tmp.getContext('2d').drawImage(source, x, y, w, h, 0, 0, sw, sh);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tmp, 0, 0, sw, sh, x, y, w, h);
    ctx.restore();
  }
}

function renderMasked(item) {
  const out = document.createElement('canvas');
  out.width = item.canvas.width;
  out.height = item.canvas.height;
  const ctx = out.getContext('2d');
  ctx.drawImage(item.canvas, 0, 0);
  for (const face of item.faces) {
    if (isMasked(face)) applyMask(ctx, item.canvas, face);
  }
  return out;
}

function renderPreview() {
  const item = current.value;
  const preview = previewRef.value;
  if (!item?.canvas || !preview) return;
  const maxW = 1080;
  const scale = Math.min(1, maxW / item.canvas.width);
  preview.width = Math.round(item.canvas.width * scale);
  preview.height = Math.round(item.canvas.height * scale);
  const ctx = preview.getContext('2d');
  ctx.drawImage(renderMasked(item), 0, 0, preview.width, preview.height);
  // 人脸框轮廓（仅预览，导出不带）
  for (const face of item.faces) {
    const masked = isMasked(face);
    const selected = face.id === selectedFaceId.value;
    ctx.save();
    ctx.lineWidth = selected ? 3 : 2;
    ctx.strokeStyle = selected ? '#007AFF' : masked ? 'rgba(52,199,89,0.9)' : 'rgba(255,149,0,0.9)';
    ctx.setLineDash(masked ? [] : [6, 4]);
    ctx.strokeRect(face.x * scale, face.y * scale, face.width * scale, face.height * scale);
    if (selected) {
      ctx.setLineDash([]);
      ctx.fillStyle = '#007AFF';
      const hx = (face.x + face.width) * scale;
      const hy = (face.y + face.height) * scale;
      ctx.beginPath();
      ctx.arc(hx, hy, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('↘', hx, hy);
    }
    ctx.restore();
  }
  if (draftBox.value) {
    ctx.save();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#007AFF';
    ctx.setLineDash([6, 4]);
    const b = draftBox.value;
    ctx.strokeRect(b.x * scale, b.y * scale, b.width * scale, b.height * scale);
    ctx.restore();
  }
}

watch([style, emoji, strength, threshold, selectedFaceId], () => renderPreview());
watch(() => current.value?.faces.map((f) => [f.x, f.y, f.width, f.height, f.enabled].join(',')).join('|'), () => renderPreview());

// ---------- 预览区指针交互：点选/拖动/缩放/手动补框 ----------
const draftBox = ref(null);
let drag = null;

function stagePoint(e) {
  const item = current.value;
  const rect = stageRef.value.getBoundingClientRect();
  const sx = item.canvas.width / rect.width;
  const sy = item.canvas.height / rect.height;
  return {
    x: (e.clientX - rect.left) * sx,
    y: (e.clientY - rect.top) * sy,
    scale: sx,
  };
}

function onStagePointerDown(e) {
  const item = current.value;
  if (!item?.canvas || item.status !== 'done') return;
  e.currentTarget.setPointerCapture(e.pointerId);
  const p = stagePoint(e);
  const handleTol = 22 * p.scale;
  // 先判选中框的缩放手柄
  const sel = item.faces.find((f) => f.id === selectedFaceId.value);
  if (sel && Math.abs(p.x - (sel.x + sel.width)) < handleTol && Math.abs(p.y - (sel.y + sel.height)) < handleTol) {
    drag = { type: 'resize', face: sel, startX: p.x, startY: p.y, orig: { ...sel } };
    return;
  }
  // 再判点中某个人脸框（后画的在上层，倒序找）
  for (let i = item.faces.length - 1; i >= 0; i--) {
    const f = item.faces[i];
    if (p.x >= f.x && p.x <= f.x + f.width && p.y >= f.y && p.y <= f.y + f.height) {
      selectedFaceId.value = f.id;
      drag = { type: 'move', face: f, startX: p.x, startY: p.y, orig: { ...f } };
      return;
    }
  }
  selectedFaceId.value = null;
  drag = { type: 'new', startX: p.x, startY: p.y };
  draftBox.value = { x: p.x, y: p.y, width: 0, height: 0 };
}

function onStagePointerMove(e) {
  if (!drag || !current.value?.canvas) return;
  const item = current.value;
  const p = stagePoint(e);
  if (drag.type === 'move') {
    const moved = clampBox({
      ...drag.face,
      x: drag.orig.x + (p.x - drag.startX),
      y: drag.orig.y + (p.y - drag.startY),
    }, item.canvas.width, item.canvas.height);
    drag.face.x = moved.x;
    drag.face.y = moved.y;
  } else if (drag.type === 'resize') {
    const resized = clampBox({
      ...drag.face,
      width: Math.max(16, drag.orig.width + (p.x - drag.startX)),
      height: Math.max(16, drag.orig.height + (p.y - drag.startY)),
    }, item.canvas.width, item.canvas.height);
    drag.face.width = resized.width;
    drag.face.height = resized.height;
  } else if (drag.type === 'new') {
    draftBox.value = {
      x: Math.min(drag.startX, p.x),
      y: Math.min(drag.startY, p.y),
      width: Math.abs(p.x - drag.startX),
      height: Math.abs(p.y - drag.startY),
    };
    renderPreview();
  }
}

function onStagePointerUp() {
  if (!drag) return;
  if (drag.type === 'new' && draftBox.value && current.value) {
    const b = draftBox.value;
    if (b.width >= 16 && b.height >= 16) {
      const face = {
        id: nextId++,
        ...clampBox(b, current.value.canvas.width, current.value.canvas.height),
        score: 1,
        enabled: true,
        manual: true,
      };
      current.value.faces.push(face);
      selectedFaceId.value = face.id;
    }
    draftBox.value = null;
    renderPreview();
  }
  drag = null;
}

// ---------- 导出 ----------
function canvasToBlob(canvas, format) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('导出编码失败'))),
      format === 'png' ? 'image/png' : 'image/jpeg',
      0.92,
    );
  });
}

async function exportOne(item) {
  if (!item?.canvas) return;
  busy.value = true;
  try {
    const blob = await canvasToBlob(renderMasked(item), item.format);
    await saveBlob(blob, exportName(item.name, item.format));
    batchNoteOk.value = true;
    batchNote.value = `已导出 ${exportName(item.name, item.format)}（原图分辨率 ${item.canvas.width}×${item.canvas.height}，不带 EXIF 元数据）。`;
  } catch (e) {
    batchNoteOk.value = false;
    batchNote.value = `导出失败：${e?.message || '未知错误'}`;
  } finally {
    busy.value = false;
  }
}

async function exportZip() {
  if (!readyItems.value.length) return;
  busy.value = true;
  try {
    const JSZip = (await import('jszip')).default;
    const zip = new JSZip();
    const names = dedupeNames(readyItems.value.map((i) => exportName(i.name, i.format)));
    for (let idx = 0; idx < readyItems.value.length; idx++) {
      const item = readyItems.value[idx];
      progressText.value = `正在打包 ${idx + 1} / ${readyItems.value.length}：${item.name}`;
      zip.file(names[idx], await canvasToBlob(renderMasked(item), item.format));
    }
    const blob = await zip.generateAsync({ type: 'blob' });
    await saveBlob(blob, '人脸打码照片.zip');
    const skipped = items.value.length - readyItems.value.length;
    batchNoteOk.value = skipped === 0;
    batchNote.value = `已打包 ${readyItems.value.length} 张${skipped ? `，${skipped} 张处理失败未包含` : ''}。`;
  } catch (e) {
    batchNoteOk.value = false;
    batchNote.value = `打包失败：${e?.message || '未知错误'}`;
  } finally {
    busy.value = false;
    progressText.value = '';
  }
}
</script>
