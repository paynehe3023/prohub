<template>
  <div class="space-y-4">
    <!-- 页签说明 -->
    <div class="p-4 rounded-[16px] liquid-glass-inset text-[0.8125rem] text-zinc-300 leading-relaxed">
      <template v-if="tab === 'redact'">
        在页面上拖框框住要遮挡的内容（身份证号、手机号、金额等），可逐页添加。导出时<b class="text-white">被打码的页会整页转成图片、遮罩烘焙进像素</b>，文字层一并消失——这是真打码，只画黑框盖住文字层是假的，复制粘贴就能还原。代价：被打码页的文字不可选中；没打码的页原样保留文字层。文件全程在浏览器本地处理，不上传。
      </template>
      <template v-else-if="tab === 'sign'">
        手写、打字或上传签名图片，拖到页面合适位置（可拖角缩放），可选只签当前页或每页都签。导出在原 PDF 上叠加签名，<b class="text-white">保留原文字层</b>。文件全程在浏览器本地处理，不上传。
      </template>
      <template v-else>
        逐页渲染成图片重建 PDF 来瘦身。代价：<b class="text-white">压缩后文字变成图片、链接和书签丢失</b>，纯文字 PDF 压缩后反而可能变大——导出后会如实对比大小。也可以只清除元数据（标题/作者等），不渲染、保留文字层。文件全程在浏览器本地处理，不上传。
      </template>
    </div>

    <div v-if="loading" class="p-4 rounded-[16px] liquid-glass-inset text-[0.875rem] text-zinc-300">正在加载 PDF 渲染引擎并打开文件…（首次打开需下载约 2MB 引擎，之后有缓存）</div>
    <div v-if="loadError" class="p-4 rounded-[16px] bg-ios-red/20 border border-ios-red/30 text-[0.875rem] text-ios-red">{{ loadError }}</div>

    <template v-if="docReady">
      <!-- 打码控制 -->
      <div v-if="tab === 'redact'" class="flex flex-wrap items-center gap-2">
        <span class="text-[0.8125rem] text-zinc-400">遮罩样式</span>
        <button v-for="s in maskStyles" :key="s.key" type="button" @click="setMaskStyle(s.key)"
          class="px-3.5 min-h-[40px] rounded-full text-[0.8125rem] font-medium transition-all"
          :class="maskStyle === s.key ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'">{{ s.label }}</button>
        <button type="button" :disabled="!selectedMask" @click="deleteSelectedMask"
          class="px-3.5 min-h-[40px] rounded-full text-[0.8125rem] font-medium liquid-glass-inset text-ios-red/90 disabled:opacity-40 inline-flex items-center gap-1">
          <IconTrash class="w-3.5 h-3.5" />删除选中遮罩</button>
        <button type="button" :disabled="!currentMasks.length" @click="clearCurrentPageMasks"
          class="px-3.5 min-h-[40px] rounded-full text-[0.8125rem] font-medium liquid-glass-inset text-zinc-300 disabled:opacity-40">清空本页</button>
        <span class="text-[0.8125rem] text-zinc-500">在页面上拖框添加，点遮罩可移动、拖角缩放。共 {{ totalMasks }} 个遮罩。身份证号等敏感信息建议用黑块，马赛克/模糊强度弱于黑块。</span>
        <span v-for="(count, pageIdx) in maskSummary" :key="pageIdx">
          <button type="button" @click="goPage(Number(pageIdx))"
            class="px-3 min-h-[36px] rounded-full text-[0.75rem] liquid-glass-inset text-zinc-300 hover:text-white">第 {{ Number(pageIdx) + 1 }} 页 · {{ count }} 个</button>
        </span>
      </div>

      <!-- 签名控制 -->
      <div v-if="tab === 'sign'" class="space-y-3">
        <div class="flex flex-wrap gap-2">
          <button v-for="s in signSources" :key="s.key" type="button" @click="signSource = s.key"
            class="px-3.5 min-h-[40px] rounded-full text-[0.8125rem] font-medium transition-all"
            :class="signSource === s.key ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'">{{ s.label }}</button>
          <span class="flex-1"></span>
          <span class="text-[0.8125rem] text-zinc-400 self-center">签到</span>
          <button v-for="s in [{ k: 'page', l: '只签当前页' }, { k: 'all', l: '每页都签' }]" :key="s.k" type="button" @click="signScope = s.k"
            class="px-3.5 min-h-[40px] rounded-full text-[0.8125rem] font-medium transition-all"
            :class="signScope === s.k ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'">{{ s.l }}</button>
        </div>

        <div v-if="signSource === 'hand'" class="space-y-2">
          <canvas ref="padRef" width="720" height="288"
            class="w-full rounded-[16px] bg-white touch-none cursor-crosshair" style="aspect-ratio: 5 / 2;"
            @pointerdown="padDown" @pointermove="padMove" @pointerup="padUp" @pointercancel="padUp"></canvas>
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-[0.8125rem] text-zinc-400">笔宽</span>
            <input v-model.number="penWidth" type="range" min="2" max="10" step="1" class="w-28 accent-[#0a84ff]" />
            <button v-for="c in penColors" :key="c.key" type="button" @click="penColor = c.key"
              class="px-3 min-h-[40px] rounded-full text-[0.8125rem] font-medium transition-all"
              :class="penColor === c.key ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'">{{ c.label }}</button>
            <button type="button" :disabled="!strokes.length" @click="undoStroke"
              class="px-3 min-h-[40px] rounded-full text-[0.8125rem] liquid-glass-inset text-zinc-300 disabled:opacity-40 inline-flex items-center gap-1">
              <IconArrowBackUp class="w-3.5 h-3.5" />撤销一笔</button>
            <button type="button" :disabled="!strokes.length" @click="clearPad"
              class="px-3 min-h-[40px] rounded-full text-[0.8125rem] liquid-glass-inset text-zinc-300 disabled:opacity-40">清除重写</button>
            <span class="text-[0.8125rem] text-zinc-500">在白板上用鼠标或手指写签名，导出为透明底</span>
          </div>
        </div>

        <div v-else-if="signSource === 'type'" class="flex flex-wrap items-center gap-2">
          <input v-model="typedName" maxlength="20" placeholder="输入姓名，如：张三"
            class="px-4 py-2.5 rounded-[14px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none w-48" />
          <button v-for="f in typedFonts" :key="f.key" type="button" @click="typedFont = f.key"
            class="px-3 min-h-[40px] rounded-full text-[0.8125rem] font-medium transition-all"
            :class="typedFont === f.key ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'">{{ f.label }}</button>
          <button v-for="c in typedColors" :key="c.key" type="button" @click="typedColor = c.key"
            class="px-3 min-h-[40px] rounded-full text-[0.8125rem] font-medium transition-all"
            :class="typedColor === c.key ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'">{{ c.label }}</button>
        </div>

        <div v-else class="flex flex-wrap items-center gap-3">
          <label class="px-4 py-2.5 rounded-[14px] liquid-glass-inset text-[0.875rem] text-zinc-200 cursor-pointer inline-flex items-center gap-2">
            <IconUpload class="w-4 h-4" />选择签名图片
            <input type="file" class="hidden" accept="image/*" @change="onSignImage" />
          </label>
          <span class="text-[0.8125rem] text-zinc-500">建议透明底 PNG；白底图片盖上去会带白框</span>
        </div>

        <p v-if="signScope === 'page' && signPage !== currentPage" class="text-[0.8125rem] text-zinc-400">
          签名放在第 {{ signPage + 1 }} 页。
          <button type="button" class="text-ios-blue hover:underline" @click="signPage = currentPage">移到当前页（第 {{ currentPage + 1 }} 页）</button>
        </p>
        <p v-else-if="sigUrl" class="text-[0.8125rem] text-zinc-500">拖动页面上的签名调整位置，拖右下角缩放。</p>
      </div>

      <!-- 压缩控制 -->
      <div v-if="tab === 'compress'" class="space-y-3">
        <div class="grid grid-cols-3 gap-2">
          <button v-for="p in COMPRESS_PRESETS" :key="p.key" type="button" @click="presetKey = p.key"
            class="p-3 rounded-[16px] text-left transition-all"
            :class="presetKey === p.key ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'">
            <span class="block text-[0.9375rem] font-semibold">{{ p.label }}</span>
            <span class="block text-[0.75rem] opacity-80 mt-0.5">{{ p.dpi }} DPI · {{ p.desc }}</span>
          </button>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          <div class="p-3 rounded-[16px] liquid-glass-inset">
            <div class="text-[0.75rem] text-zinc-500">原文件</div>
            <div class="text-[0.9375rem] font-semibold text-white mt-0.5">{{ fmtSize(fileItem.size) }}</div>
          </div>
          <div class="p-3 rounded-[16px] liquid-glass-inset">
            <div class="text-[0.75rem] text-zinc-500">页数</div>
            <div class="text-[0.9375rem] font-semibold text-white mt-0.5">{{ pageCount }} 页</div>
          </div>
          <div class="p-3 rounded-[16px] liquid-glass-inset">
            <div class="text-[0.75rem] text-zinc-500">预计压缩后</div>
            <div class="text-[0.9375rem] font-semibold text-white mt-0.5">{{ estimating ? '估算中…' : estimate ? `约 ${fmtSize(estimate)}` : '—' }}</div>
          </div>
          <div class="p-3 rounded-[16px] liquid-glass-inset">
            <div class="text-[0.75rem] text-zinc-500">实际输出</div>
            <div class="text-[0.9375rem] font-semibold text-white mt-0.5">{{ actualSize ? fmtSize(actualSize) : '—' }}</div>
          </div>
        </div>
        <p class="text-[0.75rem] text-zinc-500">预计值按第一页样本估算，各页内容差异大时以实际输出为准。</p>
        <div class="p-3.5 rounded-[16px] liquid-glass-inset text-[0.8125rem] text-zinc-300">
          <template v-if="metadata.length">
            当前元数据：<span v-for="(m, i) in metadata" :key="m.label">{{ i ? '；' : '' }}{{ m.label }}「{{ m.value }}」</span>。压缩导出会自动清除，也可单独只清除元数据（保留文字层）。
          </template>
          <template v-else>未检测到标题/作者等元数据。压缩导出仍会清除生成程序等残留信息。</template>
        </div>
      </div>

      <!-- 页面查看器 -->
      <div class="space-y-2">
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" :disabled="currentPage <= 0" @click="goPage(currentPage - 1)"
            class="p-2.5 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-full liquid-glass-inset text-zinc-200 disabled:opacity-40" aria-label="上一页"><IconChevronLeft class="w-4 h-4" /></button>
          <span class="text-[0.875rem] text-zinc-200">第
            <input :value="currentPage + 1" type="number" min="1" :max="pageCount" @change="onPageInput"
              class="w-14 px-2 py-1 rounded-[10px] liquid-glass-inset text-white text-center outline-none" />
            / {{ pageCount }} 页</span>
          <button type="button" :disabled="currentPage >= pageCount - 1" @click="goPage(currentPage + 1)"
            class="p-2.5 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-full liquid-glass-inset text-zinc-200 disabled:opacity-40" aria-label="下一页"><IconChevronRight class="w-4 h-4" /></button>
          <span class="flex-1"></span>
          <span class="text-[0.8125rem] text-zinc-400">缩放</span>
          <button v-for="z in [0.75, 1, 1.5, 2]" :key="z" type="button" @click="zoom = z"
            class="px-3 min-h-[36px] rounded-full text-[0.75rem] font-medium transition-all"
            :class="zoom === z ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'">{{ Math.round(z * 100) }}%</button>
        </div>

        <div ref="scrollRef" class="overflow-auto rounded-[16px] bg-black/30" style="max-height: 78vh;">
          <div class="flex justify-center min-w-full w-max px-3 py-3">
          <div class="relative shadow-2xl" :style="{ width: `${displayWidth}px` }">
            <canvas ref="pageCanvasRef" class="block w-full h-auto bg-white rounded-[4px]"></canvas>
            <canvas ref="maskCanvasRef" class="absolute inset-0 w-full h-full pointer-events-none rounded-[4px]"></canvas>
            <div ref="overlayRef" class="absolute inset-0 select-none"
              :class="tab === 'redact' ? 'cursor-crosshair touch-none' : tab === 'compress' ? 'pointer-events-none' : ''"
              @pointerdown="overlayDown" @pointermove="overlayMove" @pointerup="overlayUp" @pointercancel="overlayUp">
              <template v-if="tab === 'redact'">
                <div v-for="m in currentMasks" :key="m.id" :data-mask-id="m.id"
                  class="absolute cursor-move"
                  :class="m.id === selectedMaskId ? 'border-2 border-ios-blue' : 'border border-white/50'"
                  :style="rectStyle(m)">
                  <template v-if="m.id === selectedMaskId">
                    <div v-for="c in ['nw', 'ne', 'sw', 'se']" :key="c" :data-handle="c" :data-mask-id="m.id"
                      class="absolute w-7 h-7 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ios-blue border-2 border-white shadow"
                      :style="handleStyle(c)"></div>
                  </template>
                </div>
                <div v-if="tempRect" class="absolute border-2 border-dashed border-ios-blue bg-ios-blue/20" :style="rectStyle(tempRect)"></div>
              </template>
              <div v-if="tab === 'sign' && sigUrl && (signScope === 'all' || signPage === currentPage)"
                data-sign="1" class="absolute cursor-move touch-none border border-dashed border-ios-blue/70" :style="signStyle">
                <img :src="sigUrl" alt="签名" class="w-full h-full object-contain pointer-events-none" draggable="false" />
                <div data-sign-handle="1"
                  class="absolute w-7 h-7 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ios-blue border-2 border-white shadow cursor-nwse-resize"
                  style="left: 100%; top: 100%;"></div>
              </div>
            </div>
          </div>
          </div>
        </div>
        <p v-if="rendering" class="text-[0.8125rem] text-zinc-500">正在渲染第 {{ currentPage + 1 }} 页…</p>
      </div>

      <!-- 进度 / 结果 -->
      <div v-if="busy && progress.total" class="space-y-1.5">
        <div class="h-2 rounded-full bg-white/10 overflow-hidden">
          <div class="h-full bg-ios-blue transition-all" :style="{ width: `${Math.round(progress.cur / progress.total * 100)}%` }"></div>
        </div>
        <p class="text-[0.8125rem] text-zinc-400">处理中：第 {{ progress.cur }} / {{ progress.total }} 页</p>
      </div>
      <div v-if="error" class="p-4 rounded-[16px] bg-ios-red/20 border border-ios-red/30 text-[0.875rem] text-ios-red">{{ error }}</div>
      <div v-if="warn" class="p-4 rounded-[16px] bg-amber-400/15 border border-amber-400/40 text-[0.875rem] text-amber-200">{{ warn }}</div>
      <div v-if="done" class="p-4 rounded-[16px] bg-ios-green/15 border border-ios-green/30 text-[0.875rem] text-ios-green">{{ done }}</div>

      <div class="flex flex-wrap gap-2.5">
        <button v-if="tab === 'redact'" type="button" :disabled="busy" @click="exportRedacted"
          class="px-6 py-3 rounded-[16px] btn-ios btn-ios-primary font-semibold disabled:opacity-40 transition-all">
          {{ busy ? '处理中…' : '导出打码 PDF' }}</button>
        <button v-if="tab === 'sign'" type="button" :disabled="busy" @click="exportSigned"
          class="px-6 py-3 rounded-[16px] btn-ios btn-ios-primary font-semibold disabled:opacity-40 transition-all">
          {{ busy ? '处理中…' : '导出签名 PDF' }}</button>
        <template v-if="tab === 'compress'">
          <button type="button" :disabled="busy" @click="exportCompressed"
            class="px-6 py-3 rounded-[16px] btn-ios btn-ios-primary font-semibold disabled:opacity-40 transition-all">
            {{ busy ? '处理中…' : '开始压缩' }}</button>
          <button type="button" :disabled="busy" @click="exportMetadataCleared"
            class="px-6 py-3 rounded-[16px] liquid-glass-inset text-zinc-100 font-semibold disabled:opacity-40 transition-all">仅清除元数据导出</button>
        </template>
        <button v-if="busy" type="button" @click="cancelFlag = true"
          class="px-5 py-3 rounded-[16px] liquid-glass-inset text-ios-red/90 font-semibold transition-all">取消</button>
        <button v-if="resultBlob" type="button" @click="saveResult"
          class="px-6 py-3 rounded-[16px] bg-ios-green text-white font-semibold active:scale-[0.97] transition-all">
          保存文件（{{ resultName }}）</button>
      </div>
      <p v-if="resultBlob" class="text-[0.8125rem] text-zinc-500">手机上点「保存文件」后，在分享面板里选「存储到文件」即可保存。</p>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, markRaw, nextTick } from 'vue';
import { IconChevronLeft, IconChevronRight, IconTrash, IconArrowBackUp, IconUpload } from '@tabler/icons-vue';
import { saveBlob } from '../lib/download';
import {
  COMPRESS_PRESETS, PDF_ADVANCED_MAX_BYTES, PDF_COMPRESS_MAX_PAGES,
  normalizeDragRect, moveRect, resizeRect, applyMask,
  buildRedactedPdf, buildSignedPdf, buildCompressedPdf,
  estimateCompressedSize, buildMetadataClearedPdf, readPdfMetadata,
} from '../lib/pdf-advanced';

const props = defineProps({
  tab: { type: String, required: true },
  fileItem: { type: Object, required: true },
});

const fmtSize = (n) => n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

const loading = ref(true);
const loadError = ref('');
const docReady = ref(false);
const rendering = ref(false);
const pageCount = ref(0);
const currentPage = ref(0);
const zoom = ref(1);
const fitWidth = ref(760);
const pageSizes = ref([]);
const error = ref('');
const warn = ref('');
const done = ref('');
const busy = ref(false);
const cancelFlag = ref(false);
const progress = ref({ cur: 0, total: 0 });
const resultBlob = ref(null);
const resultName = ref('');

let pdfjsDoc = null;
let pdfBytes = null;
let renderTask = null;
let renderToken = 0;
const scrollRef = ref(null);
const pageCanvasRef = ref(null);
const maskCanvasRef = ref(null);
const overlayRef = ref(null);

const displayWidth = computed(() => Math.round(fitWidth.value * zoom.value));
const currentPageSize = computed(() => pageSizes.value[currentPage.value] || { w: 595, h: 842 });

function rectStyle(r) {
  return { left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.w * 100}%`, height: `${r.h * 100}%` };
}
function handleStyle(c) {
  return { left: c.includes('e') ? '100%' : '0%', top: c.includes('s') ? '100%' : '0%' };
}

// ---------- 文档加载与渲染 ----------
let loadToken = 0;
async function loadDocument() {
  const token = ++loadToken;
  loading.value = true; loadError.value = ''; docReady.value = false;
  error.value = ''; warn.value = ''; done.value = ''; resultBlob.value = null;
  masksByPage.value = {}; selectedMaskId.value = null;
  try {
    if (props.fileItem.size > PDF_ADVANCED_MAX_BYTES) {
      throw new Error(`文件 ${fmtSize(props.fileItem.size)} 超过 50MB 上限，浏览器本地处理容易内存不足，请先拆分或压缩后再处理`);
    }
    pdfBytes = new Uint8Array(await props.fileItem.file.arrayBuffer());
    const pdfjs = await import('pdfjs-dist');
    const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
    const task = pdfjs.getDocument({
      data: pdfBytes.slice(),
      cMapUrl: '/pdfjs/cmaps/',
      cMapPacked: true,
      standardFontDataUrl: '/pdfjs/standard_fonts/',
      wasmUrl: '/pdfjs/wasm/',
      iccUrl: '/pdfjs/iccs/',
    });
    const loaded = markRaw(await task.promise);
    if (token !== loadToken) { loaded.destroy?.(); return; }
    pdfjsDoc?.destroy?.();
    pdfjsDoc = loaded;
    pageCount.value = pdfjsDoc.numPages;
    currentPage.value = 0;
    signPage.value = 0;
    pageSizes.value = [];
    for (let i = 1; i <= pageCount.value; i++) {
      const page = await pdfjsDoc.getPage(i);
      const vp = page.getViewport({ scale: 1 });
      pageSizes.value.push({ w: vp.width, h: vp.height });
    }
    // 元数据（压缩页签展示；读不到不阻塞）
    try {
      const { PDFDocument } = await import('pdf-lib');
      metadata.value = readPdfMetadata(await PDFDocument.load(pdfBytes.slice()));
    } catch { metadata.value = []; }
    docReady.value = true;
    await nextTick();
    measureFitWidth();
    await renderCurrentPage();
    if (props.tab === 'compress') refreshEstimate();
  } catch (e) {
    if (token !== loadToken) return;
    if (e?.name === 'PasswordException' || /password/i.test(e?.message || '')) {
      loadError.value = '这个 PDF 已加密（有打开密码），请先解除密码后再处理';
    } else if (e?.name === 'InvalidPDFException' || /invalid pdf/i.test(e?.message || '')) {
      loadError.value = '文件已损坏或不是有效的 PDF，无法打开';
    } else {
      loadError.value = e?.message || '打开 PDF 失败';
    }
  } finally {
    if (token === loadToken) loading.value = false;
  }
}

function measureFitWidth() {
  const w = scrollRef.value?.clientWidth || 760;
  fitWidth.value = Math.max(280, Math.min(860, w - 24));
}

async function renderCurrentPage() {
  if (!pdfjsDoc || !pageCanvasRef.value) return;
  const token = ++renderToken;
  rendering.value = true;
  try {
    renderTask?.cancel();
    const page = await pdfjsDoc.getPage(currentPage.value + 1);
    if (token !== renderToken) return;
    const { w: pageW } = currentPageSize.value;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = (displayWidth.value * dpr) / pageW;
    const viewport = page.getViewport({ scale });
    const canvas = pageCanvasRef.value;
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    renderTask = page.render({ canvas, canvasContext: ctx, viewport, background: 'rgb(255,255,255)' });
    await renderTask.promise;
    if (token !== renderToken) return;
    drawMaskOverlay();
  } catch (e) {
    if (e?.name !== 'RenderingCancelledException' && token === renderToken) {
      error.value = `第 ${currentPage.value + 1} 页渲染失败：${e?.message || e}`;
    }
  } finally {
    if (token === renderToken) rendering.value = false;
  }
}

function goPage(idx) {
  const next = Math.min(pageCount.value - 1, Math.max(0, idx));
  if (next === currentPage.value) return;
  currentPage.value = next;
  selectedMaskId.value = null;
  renderCurrentPage();
}
function onPageInput(e) {
  const n = Number(e.target.value);
  if (Number.isFinite(n)) goPage(n - 1);
  e.target.value = currentPage.value + 1;
}

// ---------- 打码 ----------
const maskStyles = [
  { key: 'black', label: '黑块' },
  { key: 'mosaic', label: '马赛克' },
  { key: 'blur', label: '模糊' },
];
const maskStyle = ref('black');
const masksByPage = ref({});
const selectedMaskId = ref(null);
const tempRect = ref(null);
let maskSeq = 0;

const currentMasks = computed(() => masksByPage.value[currentPage.value] || []);
const totalMasks = computed(() => Object.values(masksByPage.value).reduce((s, arr) => s + arr.length, 0));
const maskSummary = computed(() => {
  const out = {};
  for (const [idx, arr] of Object.entries(masksByPage.value)) if (arr.length) out[idx] = arr.length;
  return out;
});
const selectedMask = computed(() => currentMasks.value.find((m) => m.id === selectedMaskId.value) || null);

function setMaskStyle(key) {
  maskStyle.value = key;
  if (selectedMask.value) selectedMask.value.style = key;
}
function deleteSelectedMask() {
  if (!selectedMask.value) return;
  masksByPage.value[currentPage.value] = currentMasks.value.filter((m) => m.id !== selectedMaskId.value);
  selectedMaskId.value = null;
}
function clearCurrentPageMasks() {
  masksByPage.value[currentPage.value] = [];
  selectedMaskId.value = null;
}

function drawMaskOverlay() {
  const maskCanvas = maskCanvasRef.value;
  const pageCanvas = pageCanvasRef.value;
  if (!maskCanvas || !pageCanvas || !pageCanvas.width) return;
  maskCanvas.width = pageCanvas.width;
  maskCanvas.height = pageCanvas.height;
  const ctx = maskCanvas.getContext('2d');
  ctx.clearRect(0, 0, maskCanvas.width, maskCanvas.height);
  if (props.tab !== 'redact') return;
  for (const m of currentMasks.value) {
    applyMask(ctx, pageCanvas, {
      x: m.x * maskCanvas.width, y: m.y * maskCanvas.height,
      w: m.w * maskCanvas.width, h: m.h * maskCanvas.height,
    }, m.style);
  }
}
watch(currentMasks, () => drawMaskOverlay(), { deep: true });
let zoomTimer = null;
watch(zoom, () => {
  clearTimeout(zoomTimer);
  zoomTimer = setTimeout(() => { if (docReady.value) renderCurrentPage(); }, 180);
});

// ---------- 签名 ----------
const signSources = [
  { key: 'hand', label: '手写签名' },
  { key: 'type', label: '打字签名' },
  { key: 'upload', label: '上传签名图' },
];
const signSource = ref('hand');
const signScope = ref('page');
const signPage = ref(0);
const sigBytes = ref(null);
const sigUrl = ref('');
const sigAspect = ref(0.4);
const placement = ref({ x: 0.62, y: 0.76, w: 0.3 });
const signStyle = computed(() => {
  const { w: pageW, h: pageH } = currentPageSize.value;
  const hRel = placement.value.w * sigAspect.value * (pageW / pageH);
  return rectStyle({ x: placement.value.x, y: placement.value.y, w: placement.value.w, h: hRel });
});

const padRef = ref(null);
const strokes = ref([]);
const penWidth = ref(4);
const penColors = [
  { key: 'black', label: '黑色', value: '#111111' },
  { key: 'blue', label: '蓝色', value: '#1a3fae' },
];
const penColor = ref('black');
let drawingStroke = null;

function padPos(e) {
  const rect = padRef.value.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) / rect.width * padRef.value.width,
    y: (e.clientY - rect.top) / rect.height * padRef.value.height,
  };
}
function drawStrokeSegment(ctx, stroke, from, to) {
  ctx.strokeStyle = stroke.color;
  ctx.lineWidth = stroke.width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
}
function redrawPad() {
  const canvas = padRef.value;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (const stroke of strokes.value) {
    for (let i = 1; i < stroke.points.length; i++) drawStrokeSegment(ctx, stroke, stroke.points[i - 1], stroke.points[i]);
    if (stroke.points.length === 1) drawStrokeSegment(ctx, stroke, stroke.points[0], { x: stroke.points[0].x + 0.1, y: stroke.points[0].y });
  }
}
function padDown(e) {
  padRef.value.setPointerCapture(e.pointerId);
  const color = penColors.find((c) => c.key === penColor.value).value;
  drawingStroke = { color, width: penWidth.value * 2, points: [padPos(e)] };
  strokes.value.push(drawingStroke);
}
function padMove(e) {
  if (!drawingStroke) return;
  const pos = padPos(e);
  const prev = drawingStroke.points[drawingStroke.points.length - 1];
  drawingStroke.points.push(pos);
  drawStrokeSegment(padRef.value.getContext('2d'), drawingStroke, prev, pos);
}
async function padUp() {
  if (!drawingStroke) return;
  drawingStroke = null;
  await refreshHandSignature();
}
async function refreshHandSignature() {
  if (!strokes.value.length) { sigBytes.value = null; sigUrl.value = ''; return; }
  await setSignatureFromCanvas(padRef.value);
}
async function undoStroke() {
  strokes.value.pop();
  redrawPad();
  await refreshHandSignature();
}
async function clearPad() {
  strokes.value = [];
  redrawPad();
  sigBytes.value = null; sigUrl.value = '';
}

const typedName = ref('');
const typedFonts = [
  { key: 'kai', label: '楷体', family: '"KaiTi","STKaiti","Kaiti SC",serif' },
  { key: 'song', label: '宋体', family: '"SimSun","Songti SC",serif' },
  { key: 'hand', label: '手写体', family: '"Segoe Script","Comic Sans MS",cursive' },
];
const typedFont = ref('kai');
const typedColors = [
  { key: 'black', label: '黑色', value: '#111111' },
  { key: 'blue', label: '蓝色', value: '#1a3fae' },
  { key: 'red', label: '红色', value: '#c0272d' },
];
const typedColor = ref('black');

async function refreshTypedSignature() {
  const name = typedName.value.trim();
  if (!name) { sigBytes.value = null; sigUrl.value = ''; return; }
  const canvas = document.createElement('canvas');
  canvas.width = 720; canvas.height = 288;
  const ctx = canvas.getContext('2d');
  const family = typedFonts.find((f) => f.key === typedFont.value).family;
  let size = 150;
  ctx.font = `${size}px ${family}`;
  while (ctx.measureText(name).width > 640 && size > 30) {
    size -= 10;
    ctx.font = `${size}px ${family}`;
  }
  ctx.fillStyle = typedColors.find((c) => c.key === typedColor.value).value;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 360, 150);
  await setSignatureFromCanvas(canvas);
}
watch([typedName, typedFont, typedColor], () => { if (signSource.value === 'type') refreshTypedSignature(); });
watch(signSource, async (src) => {
  if (src === 'hand') { await nextTick(); redrawPad(); refreshHandSignature(); }
  else if (src === 'type') refreshTypedSignature();
  else { sigBytes.value = null; sigUrl.value = ''; }
});

async function onSignImage(e) {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bmp.width * scale));
    canvas.height = Math.max(1, Math.round(bmp.height * scale));
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
    await setSignatureFromCanvas(canvas);
    done.value = '签名图片已载入，拖到页面合适位置后导出';
  } catch {
    error.value = '签名图片无法读取，请换一张 PNG/JPG 图片';
  }
}

/** 把画布裁到非透明区域，生成透明底签名 PNG。 */
async function setSignatureFromCanvas(canvas) {
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 10) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) { sigBytes.value = null; sigUrl.value = ''; return; }
  const pad = 8;
  minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
  maxX = Math.min(width - 1, maxX + pad); maxY = Math.min(height - 1, maxY + pad);
  const out = document.createElement('canvas');
  out.width = maxX - minX + 1;
  out.height = maxY - minY + 1;
  out.getContext('2d').drawImage(canvas, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
  const blob = await new Promise((r) => out.toBlob(r, 'image/png'));
  sigBytes.value = new Uint8Array(await blob.arrayBuffer());
  if (sigUrl.value) URL.revokeObjectURL(sigUrl.value);
  sigUrl.value = URL.createObjectURL(blob);
  sigAspect.value = out.height / out.width;
}

// ---------- 覆盖层指针交互 ----------
let drag = null;
function overlayPos(e) {
  const rect = overlayRef.value.getBoundingClientRect();
  return { x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height };
}
function overlayDown(e) {
  if (busy.value) return;
  const pos = overlayPos(e);
  overlayRef.value.setPointerCapture(e.pointerId);
  if (props.tab === 'redact') {
    const handleEl = e.target.closest?.('[data-handle]');
    const maskEl = e.target.closest?.('[data-mask-id]');
    if (handleEl) {
      const m = currentMasks.value.find((x) => x.id === Number(handleEl.dataset.maskId));
      if (m) drag = { kind: 'mask-resize', corner: handleEl.dataset.handle, mask: m, start: pos, orig: { ...m } };
    } else if (maskEl) {
      const m = currentMasks.value.find((x) => x.id === Number(maskEl.dataset.maskId));
      if (m) {
        selectedMaskId.value = m.id;
        maskStyle.value = m.style;
        drag = { kind: 'mask-move', mask: m, start: pos, orig: { ...m } };
      }
    } else {
      selectedMaskId.value = null;
      drag = { kind: 'mask-draw', start: pos };
      tempRect.value = { x: pos.x, y: pos.y, w: 0, h: 0 };
    }
  } else if (props.tab === 'sign' && sigUrl.value) {
    if (e.target.closest?.('[data-sign-handle]')) {
      drag = { kind: 'sign-resize', start: pos, orig: { ...placement.value } };
    } else if (e.target.closest?.('[data-sign]')) {
      drag = { kind: 'sign-move', start: pos, orig: { ...placement.value } };
    }
  }
}
function overlayMove(e) {
  if (!drag) return;
  const pos = overlayPos(e);
  const dx = pos.x - drag.start.x, dy = pos.y - drag.start.y;
  if (drag.kind === 'mask-draw') {
    tempRect.value = normalizeDragRect(drag.start.x, drag.start.y, pos.x, pos.y);
  } else if (drag.kind === 'mask-move') {
    Object.assign(drag.mask, moveRect(drag.orig, dx, dy));
  } else if (drag.kind === 'mask-resize') {
    Object.assign(drag.mask, resizeRect(drag.orig, drag.corner, dx, dy));
  } else if (drag.kind === 'sign-move') {
    const { w: pageW, h: pageH } = currentPageSize.value;
    const hRel = drag.orig.w * sigAspect.value * (pageW / pageH);
    placement.value = {
      ...drag.orig,
      x: Math.min(Math.max(0, drag.orig.x + dx), 1 - drag.orig.w),
      y: Math.min(Math.max(0, drag.orig.y + dy), Math.max(0, 1 - hRel)),
    };
  } else if (drag.kind === 'sign-resize') {
    const w = Math.min(Math.max(0.05, drag.orig.w + dx), 1 - drag.orig.x);
    placement.value = { ...drag.orig, w };
  }
}
function overlayUp() {
  if (!drag) return;
  if (drag.kind === 'mask-draw' && tempRect.value) {
    const r = tempRect.value;
    if (r.w >= 0.008 && r.h >= 0.008) {
      const mask = { id: ++maskSeq, ...r, style: maskStyle.value };
      if (!masksByPage.value[currentPage.value]) masksByPage.value[currentPage.value] = [];
      masksByPage.value[currentPage.value].push(mask);
      selectedMaskId.value = mask.id;
    }
    tempRect.value = null;
  }
  drag = null;
}

// ---------- 压缩 ----------
const presetKey = ref('balanced');
const estimate = ref(0);
const estimating = ref(false);
const actualSize = ref(0);
const metadata = ref([]);
let estimateToken = 0;
const currentPreset = computed(() => COMPRESS_PRESETS.find((p) => p.key === presetKey.value));

async function refreshEstimate() {
  if (!pdfjsDoc) return;
  const token = ++estimateToken;
  estimating.value = true;
  try {
    const size = await estimateCompressedSize(pdfjsDoc, currentPreset.value);
    if (token === estimateToken) estimate.value = size;
  } catch { if (token === estimateToken) estimate.value = 0; }
  finally { if (token === estimateToken) estimating.value = false; }
}
watch(presetKey, () => { if (props.tab === 'compress') refreshEstimate(); });

// ---------- 导出 ----------
function baseName() { return props.fileItem.name.replace(/\.pdf$/i, ''); }
function setResult(bytes, name) {
  resultBlob.value = new Blob([bytes], { type: 'application/pdf' });
  resultName.value = name;
}
async function saveResult() {
  if (resultBlob.value) await saveBlob(resultBlob.value, resultName.value);
}
function beginExport() {
  busy.value = true; cancelFlag.value = false;
  error.value = ''; warn.value = ''; done.value = ''; resultBlob.value = null;
  progress.value = { cur: 0, total: pageCount.value };
}
function endExport() { busy.value = false; progress.value = { cur: 0, total: 0 }; }
const onProgress = (cur, total) => { progress.value = { cur, total }; };
const shouldCancel = () => cancelFlag.value;

async function exportRedacted() {
  if (!totalMasks.value) { error.value = '请先在页面上拖框添加遮罩，再导出'; return; }
  beginExport();
  try {
    const { bytes, redactedPages, totalPages } = await buildRedactedPdf({
      bytes: pdfBytes.slice(), pdfjsDoc, masksByPage: masksByPage.value, onProgress, shouldCancel,
    });
    setResult(bytes, `${baseName()}-redacted.pdf`);
    done.value = `已真打码 ${redactedPages} 页（共 ${totalPages} 页），被打码页已转图片、文字层已消失，其余页保留文字层。输出 ${fmtSize(bytes.length)}，点「保存文件」下载。`;
  } catch (e) {
    error.value = e.message === '已取消' ? '已取消导出' : `打码导出失败：${e.message || e}`;
  } finally { endExport(); }
}

async function exportSigned() {
  if (!sigBytes.value) { error.value = '请先写签名、输入姓名或上传签名图片'; return; }
  beginExport();
  try {
    const { bytes, signedPages } = await buildSignedPdf({
      bytes: pdfBytes.slice(),
      signaturePngBytes: sigBytes.value,
      placement: { ...placement.value, aspect: sigAspect.value },
      scope: signScope.value,
      signPageIndex: signPage.value,
    });
    setResult(bytes, `${baseName()}-signed.pdf`);
    done.value = `已在 ${signedPages} 页上签名，保留原文字层。输出 ${fmtSize(bytes.length)}，点「保存文件」下载。`;
  } catch (e) {
    error.value = `签名导出失败：${e.message || e}`;
  } finally { endExport(); }
}

async function exportCompressed() {
  if (pageCount.value > PDF_COMPRESS_MAX_PAGES) {
    error.value = `共 ${pageCount.value} 页，超过 ${PDF_COMPRESS_MAX_PAGES} 页上限，请先用拆分功能分段处理`;
    return;
  }
  beginExport();
  actualSize.value = 0;
  try {
    const { bytes, totalPages } = await buildCompressedPdf({
      pdfjsDoc, preset: currentPreset.value, onProgress, shouldCancel,
    });
    setResult(bytes, `${baseName()}-compressed.pdf`);
    actualSize.value = bytes.length;
    if (bytes.length >= props.fileItem.size) {
      warn.value = `压缩后 ${fmtSize(bytes.length)}，比原文件 ${fmtSize(props.fileItem.size)} 还大——这个文件多半是纯文字 PDF，转图片反而占地方。建议保留原文件，不要用压缩版${presetKey.value !== 'strong' ? '；或换「强力」档再试' : ''}。`;
    } else {
      const pct = Math.round((1 - bytes.length / props.fileItem.size) * 100);
      done.value = `压缩完成：${fmtSize(props.fileItem.size)} → ${fmtSize(bytes.length)}（小了 ${pct}%），共 ${totalPages} 页。文字已转图片、链接书签已丢失。点「保存文件」下载。`;
    }
  } catch (e) {
    error.value = e.message === '已取消' ? '已取消压缩' : `压缩失败：${e.message || e}`;
  } finally { endExport(); }
}

async function exportMetadataCleared() {
  beginExport();
  try {
    const { bytes } = await buildMetadataClearedPdf({ bytes: pdfBytes.slice() });
    setResult(bytes, `${baseName()}-clean.pdf`);
    metadata.value = [];
    done.value = `元数据已清除，文字层和链接保留。输出 ${fmtSize(bytes.length)}，点「保存文件」下载。`;
  } catch (e) {
    error.value = `清除元数据失败：${e.message || e}`;
  } finally { endExport(); }
}

// ---------- 生命周期 ----------
let resizeTimer = null;
function onResize() {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const before = fitWidth.value;
    measureFitWidth();
    if (Math.abs(before - fitWidth.value) > 8 && docReady.value) renderCurrentPage();
  }, 200);
}
watch(() => props.fileItem, () => loadDocument(), { immediate: true });
watch(() => props.tab, () => { error.value = ''; warn.value = ''; done.value = ''; resultBlob.value = null; drawMaskOverlay(); if (props.tab === 'compress') refreshEstimate(); });
// 导出后改了遮罩/签名/档位，旧结果作废，避免保存到旧文件还以为是新的
watch([masksByPage, placement, sigBytes, signScope, signPage, presetKey], () => {
  if (resultBlob.value && !busy.value) { resultBlob.value = null; done.value = ''; warn.value = ''; actualSize.value = 0; }
}, { deep: true });
onMounted(() => window.addEventListener('resize', onResize));
onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize);
  renderTask?.cancel();
  pdfjsDoc?.destroy?.();
  if (sigUrl.value) URL.revokeObjectURL(sigUrl.value);
});
</script>
