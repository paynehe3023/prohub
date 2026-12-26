<template>
  <div class="theme-page max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="表情包制作" />
    <div class="grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] gap-6">
      <section class="liquid-glass p-5 sm:p-6 space-y-4 h-fit">
        <div>
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
            <IconMoodSmile class="w-4 h-4 text-ios-blue" /> 纯前端 · 图片不上传
          </div>
          <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">表情包制作</h1>
        </div>
        <label class="block border-2 border-dashed border-white/15 hover:border-ios-blue/50 rounded-[18px] p-6 text-center cursor-pointer transition-colors"
          :class="dragging ? 'border-ios-blue bg-ios-blue/10' : ''"
          @dragover.prevent="dragging = true" @dragleave.prevent="dragging = false" @drop.prevent="onDrop">
          <input type="file" class="hidden" accept="image/*" @change="onFile" />
          <IconUpload class="w-7 h-7 mx-auto text-zinc-400 mb-1.5" />
          <span class="text-[0.875rem] text-zinc-300">{{ img ? '换一张图片' : '点击选择、拖拽或 Ctrl+V 粘贴图片' }}</span>
        </label>
        <p v-if="error" class="text-[0.875rem] text-ios-red">{{ error }}</p>
        <p v-if="notice" class="text-[0.8125rem] text-ios-orange">{{ notice }}</p>
        <div class="space-y-3">
          <div>
            <label class="block text-[0.8125rem] text-zinc-400 mb-1.5">顶部文字</label>
            <input v-model="topText" class="w-full px-4 py-2.5 rounded-[14px] liquid-glass-inset text-white outline-none" placeholder="可选" />
          </div>
          <div>
            <label class="block text-[0.8125rem] text-zinc-400 mb-1.5">底部文字</label>
            <input v-model="bottomText" class="w-full px-4 py-2.5 rounded-[14px] liquid-glass-inset text-white outline-none" placeholder="例如：就这？" />
          </div>
          <div>
            <label class="flex justify-between text-[0.8125rem] text-zinc-400 mb-1.5"><span>字号</span><span>{{ fontScale }}%</span></label>
            <input v-model.number="fontScale" type="range" min="4" max="20" class="w-full accent-ios-blue" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-[0.8125rem] text-zinc-400 mb-1.5">文字颜色</label>
              <input v-model="fill" type="color" class="w-full h-10 rounded-[12px] bg-transparent cursor-pointer" />
            </div>
            <div>
              <label class="block text-[0.8125rem] text-zinc-400 mb-1.5">描边颜色</label>
              <input v-model="stroke" type="color" class="w-full h-10 rounded-[12px] bg-transparent cursor-pointer" />
            </div>
          </div>
          <label class="flex items-center gap-2.5 min-h-[40px] text-[0.875rem] text-zinc-200 cursor-pointer">
            <input v-model="bottomBar" type="checkbox" class="accent-ios-blue w-4 h-4" />
            底部白条字幕模式（斗图经典款，白底黑字）
          </label>
        </div>
        <div class="flex items-center gap-2">
          <span class="text-[0.8125rem] text-zinc-400 shrink-0">导出格式</span>
          <button v-for="fmt in [{k:'jpeg',label:'JPG（体积小）'},{k:'png',label:'PNG（清晰）'}]" :key="fmt.k" type="button"
            class="flex-1 min-h-[40px] rounded-[14px] text-[0.8125rem] font-medium transition-all"
            :class="exportFormat === fmt.k ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'"
            @click="exportFormat = fmt.k">{{ fmt.label }}</button>
        </div>
        <button type="button" :disabled="!img" @click="download"
          class="w-full py-3 min-h-[44px] rounded-[16px] btn-ios btn-ios-primary font-semibold disabled:opacity-40 transition-all">
          下载表情包
        </button>
      </section>

      <section class="liquid-glass p-5 sm:p-6 flex items-center justify-center min-h-[320px]">
        <canvas v-show="img" ref="canvasRef" class="max-w-full max-h-[65vh] rounded-[14px]"></canvas>
        <p v-if="!img" class="text-zinc-500 text-[0.9375rem]">选择图片后在这里预览</p>
      </section>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { IconMoodSmile, IconUpload } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { saveBlob } from '../../lib/download';

const canvasRef = ref(null);
const img = ref(null);
const topText = ref('');
const bottomText = ref('');
const fontScale = ref(10);
const fill = ref('#ffffff');
const stroke = ref('#000000');
const bottomBar = ref(false);
const exportFormat = ref('jpeg');
const error = ref('');
const notice = ref('');
const dragging = ref(false);

async function loadFile(f) {
  if (!f) return;
  error.value = ''; notice.value = '';
  if (!f.type.startsWith('image/') && !/\.(jpe?g|png|webp|gif|avif|hei[cf]|bmp)$/i.test(f.name || '')) {
    error.value = '这不是图片文件，请选择 JPG/PNG/WebP/GIF 图片';
    return;
  }
  if (!f.size) {
    error.value = '这个文件是空的（0 字节），请换一张图片';
    return;
  }
  const animated = /image\/(gif|webp|avif)/i.test(f.type) || /\.(gif|webp|avif)$/i.test(f.name || '');
  try {
    const bmp = await createImageBitmap(f);
    img.value?.close?.();
    img.value = bmp;
    if (animated) notice.value = 'GIF/WebP/AVIF 若为动图，将只取第一帧制作表情包，导出为静态图';
    await nextTick();
    draw();
  } catch {
    error.value = /hei[cf]/i.test(f.type + ' ' + (f.name || ''))
      ? '这张 HEIC 照片当前浏览器解不开，请先在相册里转成 JPG 再导入，或换 Chrome/Safari 新版试试'
      : '图片读取失败，可能已损坏或格式不受支持，请换一张 JPG/PNG 图片';
  }
}
function onFile(e) {
  const f = e.target.files[0];
  e.target.value = '';
  void loadFile(f);
}
function onDrop(e) {
  dragging.value = false;
  void loadFile(e.dataTransfer?.files?.[0]);
}
function onPaste(e) {
  const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'));
  if (item) void loadFile(item.getAsFile());
}
onMounted(() => window.addEventListener('paste', onPaste));
onBeforeUnmount(() => window.removeEventListener('paste', onPaste));

// 按宽度自动换行：逐字测量分行（中文无空格也能断），单行仍超宽时再缩字号兜底。
// 返回实际行数。anchor=top 时第一行在 y、后续向下；anchor=bottom 时最后一行在 y、前面行向上排，避免顶/底字互相重叠。
function wrapLines(ctx, text, maxW) {
  const lines = [];
  for (const paragraph of String(text).split('\n')) {
    if (!paragraph) { lines.push(''); continue; }
    let current = '';
    for (const ch of paragraph) {
      if (current && ctx.measureText(current + ch).width > maxW) {
        // 英文优先在最后一个空格处断行，避免把单词劈开；中文无空格则逐字断
        const lastSpace = current.lastIndexOf(' ');
        if (lastSpace > 0 && ch !== ' ') {
          lines.push(current.slice(0, lastSpace));
          current = current.slice(lastSpace + 1) + ch;
        } else {
          lines.push(current.trimEnd());
          current = ch.trimStart() ? ch : '';
        }
      } else {
        current += ch;
      }
    }
    if (current.trim()) lines.push(current.trimEnd());
  }
  return lines.length ? lines : [''];
}

function drawText(ctx, text, x, y, fontSize, anchor = 'top') {
  if (!text) return 0;
  const font = (size) => `900 ${size}px "PingFang SC","Microsoft YaHei",sans-serif`;
  ctx.font = font(fontSize);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = stroke.value;
  ctx.fillStyle = fill.value;
  const maxW = ctx.canvas.width * 0.94;
  let size = fontSize;
  let lines = wrapLines(ctx, text, maxW);
  // 行数过多（>4）时适当缩字号，避免文字盖满整图
  while (lines.length > 4 && size > 12) {
    size = Math.floor(size * 0.85);
    ctx.font = font(size);
    lines = wrapLines(ctx, text, maxW);
  }
  const lineHeight = size * 1.18;
  ctx.lineWidth = Math.max(2, size / 7);
  lines.forEach((line, i) => {
    const ly = anchor === 'bottom' ? y - (lines.length - 1 - i) * lineHeight : y + i * lineHeight;
    ctx.strokeText(line, x, ly);
    ctx.fillText(line, x, ly);
  });
  return lines.length;
}

function draw() {
  const canvas = canvasRef.value;
  if (!canvas || !img.value) return;
  const maxSide = 1080;
  const scale = Math.min(1, maxSide / Math.max(img.value.width, img.value.height));
  const w = Math.max(1, Math.round(img.value.width * scale));
  const h = Math.max(1, Math.round(img.value.height * scale));
  const fontSize = Math.round(w * fontScale.value / 100);
  // 白条高度按换行行数算
  let barLines = [];
  let barFontSize = fontSize;
  if (bottomBar.value && bottomText.value) {
    const measureCtx = document.createElement('canvas').getContext('2d');
    const measure = (size) => {
      measureCtx.font = `700 ${size}px "PingFang SC","Microsoft YaHei",sans-serif`;
      return wrapLines(measureCtx, bottomText.value, w * 0.94);
    };
    barLines = measure(barFontSize);
    while (barLines.length > 4 && barFontSize > 12) {
      barFontSize = Math.floor(barFontSize * 0.85);
      barLines = measure(barFontSize);
    }
  }
  const barH = barLines.length ? Math.round(barFontSize * 1.18 * barLines.length + barFontSize * 0.7) : 0;
  canvas.width = w;
  canvas.height = h + barH;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img.value, 0, 0, w, h);
  if (barH) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, h, w, barH);
    const oldFill = fill.value, oldStroke = stroke.value;
    ctx.font = `700 ${barFontSize}px "PingFang SC","Microsoft YaHei",sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#111111';
    const lineHeight = barFontSize * 1.18;
    barLines.forEach((line, i) => {
      ctx.fillText(line, w / 2, h + barH / 2 + (i - (barLines.length - 1) / 2) * lineHeight);
    });
    fill.value = oldFill; stroke.value = oldStroke;
  } else {
    drawText(ctx, bottomText.value, w / 2, h - fontSize * 0.85, fontSize, 'bottom');
  }
  drawText(ctx, topText.value, w / 2, fontSize * 0.85, fontSize, 'top');
}

watch([topText, bottomText, fontScale, fill, stroke, bottomBar], draw);

function download() {
  if (!canvasRef.value || !img.value) { error.value = '请先选择图片再下载'; return; }
  error.value = '';
  const isJpeg = exportFormat.value === 'jpeg';
  // JPG 无透明通道：先填白底再导出，避免透明区域变黑
  let source = canvasRef.value;
  if (isJpeg) {
    const flat = document.createElement('canvas');
    flat.width = source.width; flat.height = source.height;
    const fctx = flat.getContext('2d');
    fctx.fillStyle = '#ffffff';
    fctx.fillRect(0, 0, flat.width, flat.height);
    fctx.drawImage(source, 0, 0);
    source = flat;
  }
  source.toBlob(async (blob) => {
    if (!blob) { error.value = '导出失败，请重试'; return; }
    // 浏览器不支持所选格式时会回退 PNG，必须明说不能假装是 JPG
    const want = isJpeg ? 'image/jpeg' : 'image/png';
    if (blob.type && blob.type !== want) {
      notice.value = `当前浏览器不支持导出 ${isJpeg ? 'JPG' : 'PNG'}，已改用 ${blob.type.replace('image/', '').toUpperCase()} 格式保存`;
    }
    try {
      await saveBlob(blob, blob.type === 'image/png' ? 'meme.png' : 'meme.jpg');
    } catch {
      error.value = '保存失败，请重试（移动端可在分享面板里选「存储到相册」）';
    }
  }, isJpeg ? 'image/jpeg' : 'image/png', 0.92);
}
</script>
