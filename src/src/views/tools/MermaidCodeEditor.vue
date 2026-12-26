<template>
  <div class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <p class="text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">
          用 Mermaid 文本画流程图、时序图、甘特图、思维导图等，左边改代码右边实时出图，导出 PNG / SVG 或分享链接。代码只在本浏览器渲染，不上传服务器。
        </p>
        <div class="flex flex-wrap gap-2">
          <button type="button" class="px-4 py-2 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition inline-flex items-center gap-1.5" @click="copyShareLink">
            <IconLink class="w-4 h-4" /> 复制分享链接
          </button>
          <button type="button" class="px-4 py-2 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition inline-flex items-center gap-1.5" @click="fileInput?.click()">
            <IconUpload class="w-4 h-4" /> 导入文件
          </button>
          <input ref="fileInput" type="file" accept=".mmd,.txt,.md,text/plain,text/markdown" class="hidden" @change="onImportFile" />
        </div>
      </div>

      <!-- 模板 -->
      <div class="flex flex-wrap items-center gap-2">
        <span class="text-[0.8125rem] text-zinc-400 inline-flex items-center gap-1"><IconTemplate class="w-4 h-4" /> 模板</span>
        <button v-for="t in MERMAID_TEMPLATES" :key="t.key" type="button" data-template
          class="px-3.5 min-h-[40px] rounded-full text-[0.8125rem] font-medium transition-all liquid-glass-inset text-zinc-300 hover:text-white"
          @click="loadTemplate(t)">{{ t.label }}</button>
      </div>

      <!-- 主题 + 移动端页签 -->
      <div class="flex flex-wrap items-center gap-3">
        <div class="flex items-center gap-2">
          <span class="text-[0.8125rem] text-zinc-400 inline-flex items-center gap-1"><IconPalette class="w-4 h-4" /> 主题</span>
          <button v-for="t in MERMAID_THEMES" :key="t.key" type="button" @click="theme = t.key"
            class="px-3.5 min-h-[40px] rounded-full text-[0.8125rem] font-medium transition-all"
            :class="theme === t.key ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'">{{ t.label }}</button>
        </div>
        <div class="flex items-center gap-2 lg:hidden ml-auto">
          <button v-for="m in ['edit', 'preview']" :key="m" type="button" @click="mobileTab = m"
            class="px-4 min-h-[40px] rounded-full text-[0.875rem] font-medium transition"
            :class="mobileTab === m ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300'">
            {{ m === 'edit' ? '编辑' : '预览' }}
          </button>
        </div>
      </div>

      <div v-if="errorMsg" class="flex items-start gap-2 px-4 py-3 rounded-[14px] bg-red-500/15 border border-red-400/30 text-[0.875rem] text-red-200">
        <IconAlertTriangle class="w-4 h-4 mt-0.5 shrink-0" />
        <span>语法有误，预览保留上一张好图。{{ errorMsg }}</span>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <textarea v-model="code" :class="{ 'hidden lg:block': mobileTab !== 'edit' }" spellcheck="false"
          class="w-full h-[58vh] px-4 py-3.5 rounded-[18px] liquid-glass-inset text-zinc-100 placeholder:text-zinc-500 outline-none resize-none font-mono text-[0.875rem] leading-relaxed"
          placeholder="flowchart TD&#10;    A[开始] --> B[结束]"></textarea>

        <div :class="{ 'hidden lg:flex': mobileTab !== 'preview' }" class="flex flex-col gap-2">
          <div class="flex items-center gap-1.5">
            <button type="button" title="缩小" class="p-2.5 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-full liquid-glass-inset text-zinc-300 hover:text-white transition" @click="zoomBy(0.8)"><IconZoomOut class="w-4 h-4" /></button>
            <span class="text-[0.8125rem] text-zinc-400 w-12 text-center">{{ Math.round(zoom * 100) }}%</span>
            <button type="button" title="放大" class="p-2.5 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-full liquid-glass-inset text-zinc-300 hover:text-white transition" @click="zoomBy(1.25)"><IconZoomIn class="w-4 h-4" /></button>
            <button type="button" class="px-3.5 min-h-[40px] rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-300 hover:text-white transition" @click="fitZoom">适配宽度</button>
            <button type="button" title="全屏预览" class="p-2.5 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-full liquid-glass-inset text-zinc-300 hover:text-white transition ml-auto" @click="toggleFullscreen"><IconArrowsMaximize class="w-4 h-4" /></button>
          </div>
          <div ref="previewBox" id="mermaid-preview" class="relative flex-1 min-h-[40vh] lg:h-[calc(58vh-2.75rem)] overflow-auto rounded-[18px] border border-white/10"
            :style="{ background: theme === 'dark' ? '#17181c' : '#ffffff' }">
            <div v-if="!svgHtml && !errorMsg" class="absolute inset-0 flex items-center justify-center text-[0.875rem] text-zinc-500 px-6 text-center">
              {{ rendering ? '正在加载渲染引擎…' : '在左侧输入 Mermaid 代码，或点一个模板开始' }}
            </div>
            <div :style="svgSize ? { width: `${svgSize.width * zoom + 32}px`, height: `${svgSize.height * zoom + 32}px` } : {}">
              <div ref="svgWrap" class="origin-top-left p-4 w-max" :style="{ transform: `scale(${zoom})` }" v-html="svgHtml"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- 导出 -->
      <div class="flex flex-wrap items-center gap-3">
        <div class="flex items-center gap-1.5">
          <span class="text-[0.8125rem] text-zinc-400">PNG 倍率</span>
          <button v-for="s in [1, 2, 3]" :key="s" type="button" @click="pngScale = s"
            class="px-2.5 min-h-[36px] rounded-full text-[0.8125rem] font-medium transition-all"
            :class="pngScale === s ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'">{{ s }}x</button>
        </div>
        <label class="flex items-center gap-2 text-[0.8125rem] text-zinc-300 cursor-pointer select-none">
          <input type="checkbox" class="w-4 h-4 accent-[#007AFF]" v-model="transparentBg" /> 透明底
        </label>
        <button type="button" :disabled="!svgHtml" @click="exportPng"
          class="px-5 py-2.5 rounded-full bg-ios-green text-white text-[0.875rem] font-semibold disabled:opacity-40 active:scale-[0.97] transition-all inline-flex items-center gap-1.5">
          <IconPhoto class="w-4 h-4" /> 导出 PNG
        </button>
        <button type="button" :disabled="!svgHtml" @click="exportSvg"
          class="px-4 py-2.5 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition disabled:opacity-40 inline-flex items-center gap-1.5">
          <IconDownload class="w-4 h-4" /> 导出 SVG
        </button>
        <button type="button" :disabled="!svgHtml" @click="copySvg"
          class="px-4 py-2.5 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition disabled:opacity-40 inline-flex items-center gap-1.5">
          <IconCopy class="w-4 h-4" /> 复制 SVG 代码
        </button>
        <button type="button" :disabled="!code.trim()" @click="copyMarkdown"
          class="px-4 py-2.5 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition disabled:opacity-40 inline-flex items-center gap-1.5">
          <IconMarkdown class="w-4 h-4" /> 复制 Markdown 代码块
        </button>
        <button type="button" :disabled="!code.trim()" @click="exportSource"
          class="px-4 py-2.5 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition disabled:opacity-40 inline-flex items-center gap-1.5">
          <IconFileCode class="w-4 h-4" /> 导出 .mmd 源码
        </button>
      </div>
      <p v-if="status" class="text-[0.8125rem]" :class="statusError ? 'text-red-300' : 'text-zinc-400'">{{ status }}</p>
      <p class="text-[0.8125rem] text-zinc-500">草稿自动保存在本浏览器，刷新不丢；分享链接把代码编码在网址里，打开即还原。出于安全，图里的点击跳转与脚本会被禁用，标签中的 HTML 会被净化。</p>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount, nextTick } from 'vue';
import {
  IconLink, IconUpload, IconTemplate, IconPalette, IconAlertTriangle,
  IconZoomIn, IconZoomOut, IconArrowsMaximize, IconPhoto, IconDownload, IconCopy,
  IconMarkdown, IconFileCode,
} from '@tabler/icons-vue';
import { saveBlob } from '../../lib/download';
import { copyText, COPY_FAIL_HINT } from '../../lib/clipboard-copy';
import {
  renderMermaid, encodeShareCode, decodeShareCode, extractMermaidBlocks,
  MERMAID_TEMPLATES, MERMAID_THEMES,
} from '../../lib/mermaid-render';

const DRAFT_KEY = 'prohub-mermaid-draft';
const THEME_KEY = 'prohub-mermaid-theme';
const SHARE_LIMIT = 2000;

const code = ref('');
const theme = ref(MERMAID_THEMES.some((t) => t.key === localStorage.getItem(THEME_KEY))
  ? localStorage.getItem(THEME_KEY) : 'default');
const mobileTab = ref('edit');
const svgHtml = ref('');
const errorMsg = ref('');
const rendering = ref(false);
const zoom = ref(1);
const pngScale = ref(2);
const transparentBg = ref(false);
const status = ref('');
const statusError = ref(false);
const fileInput = ref(null);
const previewBox = ref(null);
const svgWrap = ref(null);
const svgSize = ref(null);

let lastLoadedCode = '';
let renderTimer = null;
let renderSeq = 0;
let statusTimer = null;

function setStatus(msg, isError = false) {
  status.value = msg;
  statusError.value = isError;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { status.value = ''; }, 4000);
}

function svgNaturalSize() {
  const svg = svgWrap.value?.querySelector('svg');
  if (!svg) return null;
  const vb = svg.viewBox?.baseVal;
  if (vb && vb.width > 0) return { width: vb.width, height: vb.height };
  const w = parseFloat(svg.getAttribute('width')) || svg.getBoundingClientRect().width;
  const h = parseFloat(svg.getAttribute('height')) || svg.getBoundingClientRect().height;
  return w > 0 && h > 0 ? { width: w, height: h } : null;
}

async function fitZoom() {
  await nextTick();
  const box = previewBox.value;
  const size = svgNaturalSize();
  if (!box || !size) return;
  const avail = box.clientWidth - 32;
  if (avail > 0) zoom.value = Math.min(1, Math.max(0.1, avail / size.width));
}

function zoomBy(factor) {
  zoom.value = Math.min(4, Math.max(0.1, zoom.value * factor));
}

async function doRender() {
  const seq = ++renderSeq;
  const text = code.value.trim();
  if (!text) {
    svgHtml.value = '';
    svgSize.value = null;
    errorMsg.value = '';
    return;
  }
  rendering.value = true;
  try {
    const svg = await renderMermaid(text, theme.value);
    if (seq !== renderSeq) return;
    const firstRender = !svgHtml.value;
    svgHtml.value = svg;
    errorMsg.value = '';
    await nextTick();
    svgSize.value = svgNaturalSize();
    if (firstRender) fitZoom();
  } catch (err) {
    if (seq !== renderSeq) return;
    const raw = String(err?.message || err || '').replace(/\s+/g, ' ').trim();
    errorMsg.value = raw ? `（${raw.slice(0, 160)}）` : '';
  } finally {
    if (seq === renderSeq) rendering.value = false;
  }
}

function scheduleRender() {
  clearTimeout(renderTimer);
  renderTimer = setTimeout(doRender, 350);
}

let suppressDraftSave = false;
watch(code, (v) => {
  if (suppressDraftSave) suppressDraftSave = false;
  else { try { localStorage.setItem(DRAFT_KEY, v); } catch {} }
  scheduleRender();
});
watch(theme, (v) => {
  try { localStorage.setItem(THEME_KEY, v); } catch {}
  doRender();
});

function isDirty() {
  return code.value.trim() && code.value !== lastLoadedCode;
}

function loadTemplate(t) {
  if (code.value === t.code) return;
  if (isDirty() && !window.confirm('当前内容还没导出，载入模板会覆盖它，确定吗？')) return;
  lastLoadedCode = t.code;
  code.value = t.code;
  mobileTab.value = 'preview';
  setStatus(`已载入「${t.label}」模板，改代码即可实时预览`);
}

async function onImportFile(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  if (file.size > 1024 * 1024) {
    setStatus('文件超过 1MB，图表源码不该这么大，已拒绝导入', true);
    return;
  }
  let text;
  try {
    text = await file.text();
  } catch {
    setStatus('读取文件失败，请重试', true);
    return;
  }
  const blocks = extractMermaidBlocks(text);
  if (!blocks.length && /\.(md|markdown)$/i.test(file.name)) {
    setStatus('这个 Markdown 文件里没有 ```mermaid 代码块', true);
    return;
  }
  const imported = blocks.length ? blocks[0] : text.trim();
  if (!imported) {
    setStatus('文件里没找到 Mermaid 代码', true);
    return;
  }
  if (isDirty() && !window.confirm('当前内容还没导出，导入会覆盖它，确定吗？')) return;
  lastLoadedCode = imported;
  code.value = imported;
  mobileTab.value = 'preview';
  setStatus(blocks.length ? `已从 Markdown 中提取第 1 个 mermaid 代码块（共 ${blocks.length} 个）` : `已导入 ${file.name}`);
}

function toggleFullscreen() {
  const box = previewBox.value;
  if (!box) return;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else if (box.requestFullscreen) box.requestFullscreen().catch(() => setStatus('当前浏览器不支持全屏预览', true));
  else setStatus('当前浏览器不支持全屏预览（iOS Safari 需添加到主屏幕后才支持）', true);
}

function standaloneSvg(forPng = false) {
  const svg = svgWrap.value?.querySelector('svg');
  if (!svg) return null;
  const clone = svg.cloneNode(true);
  const size = svgNaturalSize();
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  if (size) {
    clone.setAttribute('width', String(Math.round(size.width)));
    clone.setAttribute('height', String(Math.round(size.height)));
  }
  clone.removeAttribute('style');
  if (forPng) {
    // foreignObject（如思维导图标签）画进 canvas 会污染画布导致导出失败，
    // PNG 导出前把它们换成等价的 SVG text
    const liveFos = svg.querySelectorAll('foreignObject');
    clone.querySelectorAll('foreignObject').forEach((fo, idx) => {
      const w = parseFloat(fo.getAttribute('width')) || 0;
      const h = parseFloat(fo.getAttribute('height')) || 0;
      const x = parseFloat(fo.getAttribute('x')) || 0;
      const y = parseFloat(fo.getAttribute('y')) || 0;
      const label = (fo.textContent || '').trim();
      const liveInner = liveFos[idx]?.querySelector('div, span, p');
      const cs = liveInner ? getComputedStyle(liveInner) : null;
      const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      text.setAttribute('x', String(x + w / 2));
      text.setAttribute('y', String(y + h / 2));
      text.setAttribute('text-anchor', 'middle');
      text.setAttribute('dominant-baseline', 'central');
      text.setAttribute('font-size', cs?.fontSize || '14px');
      text.setAttribute('font-family', cs?.fontFamily || 'sans-serif');
      text.setAttribute('fill', cs?.color || '#333');
      const lines = label.split('\n').map((s) => s.trim()).filter(Boolean);
      if (lines.length <= 1) {
        text.textContent = label;
      } else {
        lines.forEach((line, i) => {
          const tspan = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
          tspan.setAttribute('x', String(x + w / 2));
          tspan.setAttribute('dy', i === 0 ? `${-(lines.length - 1) * 0.6}em` : '1.2em');
          tspan.textContent = line;
          text.appendChild(tspan);
        });
      }
      fo.replaceWith(text);
    });
  }
  return { text: new XMLSerializer().serializeToString(clone), size };
}

async function exportSvg() {
  const out = standaloneSvg();
  if (!out) return;
  await saveBlob(new Blob([out.text], { type: 'image/svg+xml' }), 'prohub-diagram.svg');
  setStatus(errorMsg.value ? 'SVG 已导出（注意：当前代码有语法错误，导出的是上一张好图）' : 'SVG 已导出', !!errorMsg.value);
}

async function exportPng() {
  const out = standaloneSvg(true);
  if (!out?.size) return;
  const { width, height } = out.size;
  let scale = pngScale.value;
  if (Math.max(width, height) * scale > 12000) scale = Math.max(0.5, 12000 / Math.max(width, height));
  const url = URL.createObjectURL(new Blob([out.text], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error('svg load failed'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!transparentBg.value) {
      ctx.fillStyle = theme.value === 'dark' ? '#17181c' : '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('png encode failed');
    await saveBlob(blob, 'prohub-diagram.png');
    setStatus(`PNG 已导出（${canvas.width}×${canvas.height}${scale !== pngScale.value ? '，图太大已自动降低倍率' : `，${scale}x`}${transparentBg.value ? '，透明底' : ''}）${errorMsg.value ? '；注意当前代码有语法错误，导出的是上一张好图' : ''}`, !!errorMsg.value);
  } catch {
    setStatus('PNG 导出失败，可改用导出 SVG', true);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function copySvg() {
  const out = standaloneSvg();
  if (!out) return;
  const ok = await copyText(out.text);
  setStatus(ok ? 'SVG 代码已复制' : COPY_FAIL_HINT, !ok);
}

async function copyMarkdown() {
  const md = '```mermaid\n' + code.value.trim() + '\n```';
  const ok = await copyText(md);
  setStatus(ok ? 'Markdown 代码块已复制，贴到 Markdown 编辑器或 GitHub 即可渲染' : COPY_FAIL_HINT, !ok);
}

async function exportSource() {
  await saveBlob(new Blob([code.value], { type: 'text/plain;charset=utf-8' }), 'prohub-diagram.mmd');
  setStatus('.mmd 源码已导出');
}

async function copyShareLink() {
  if (!code.value.trim()) {
    setStatus('先写点图表代码再分享', true);
    return;
  }
  const url = `${location.origin}${location.pathname}#code=${encodeShareCode(code.value)}`;
  if (url.length > SHARE_LIMIT) {
    setStatus(`代码太长，分享链接会超过 ${SHARE_LIMIT} 字符，容易被截断。建议改用「导出 .mmd 源码」或「复制 Markdown 代码块」分享`, true);
    return;
  }
  history.replaceState(null, '', url);
  const ok = await copyText(url);
  setStatus(ok ? '分享链接已复制，打开即可还原这张图' : COPY_FAIL_HINT, !ok);
}

onMounted(() => {
  const hashMatch = location.hash.match(/#code=([A-Za-z0-9_-]+)/);
  if (hashMatch) {
    try {
      const shared = decodeShareCode(hashMatch[1]);
      lastLoadedCode = shared;
      suppressDraftSave = true; // 打开分享链接不冲掉自己原来的草稿，改动后才保存
      code.value = shared;
      mobileTab.value = 'preview';
      return;
    } catch {
      setStatus('分享链接里的代码解码失败，已载入本地草稿', true);
    }
  }
  const draft = localStorage.getItem(DRAFT_KEY);
  if (draft && draft.trim()) {
    lastLoadedCode = draft;
    code.value = draft;
  } else {
    lastLoadedCode = MERMAID_TEMPLATES[0].code;
    code.value = MERMAID_TEMPLATES[0].code;
  }
});

onBeforeUnmount(() => {
  clearTimeout(renderTimer);
  clearTimeout(statusTimer);
});
</script>

<style scoped>
:deep(svg) { max-width: none; height: auto; }
</style>
