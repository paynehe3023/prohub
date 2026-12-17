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
        <label class="block border-2 border-dashed border-white/15 hover:border-ios-blue/50 rounded-[18px] p-6 text-center cursor-pointer transition-colors">
          <input type="file" class="hidden" accept="image/*" @change="onFile" />
          <IconUpload class="w-7 h-7 mx-auto text-zinc-400 mb-1.5" />
          <span class="text-[0.875rem] text-zinc-300">{{ img ? '换一张图片' : '点击选择图片' }}</span>
        </label>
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
          <label class="flex items-center gap-2.5 text-[0.875rem] text-zinc-200 cursor-pointer">
            <input v-model="bottomBar" type="checkbox" class="accent-ios-blue w-4 h-4" />
            底部白条字幕模式（斗图经典款）
          </label>
        </div>
        <button type="button" :disabled="!img" @click="download"
          class="w-full py-3 rounded-[16px] btn-ios btn-ios-primary font-semibold disabled:opacity-40 transition-all">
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
import { ref, watch, nextTick } from 'vue';
import { IconMoodSmile, IconUpload } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';

const canvasRef = ref(null);
const img = ref(null);
const topText = ref('');
const bottomText = ref('');
const fontScale = ref(10);
const fill = ref('#ffffff');
const stroke = ref('#000000');
const bottomBar = ref(false);

async function onFile(e) {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  const bmp = await createImageBitmap(f);
  img.value = bmp;
  await nextTick();
  draw();
}

function drawText(ctx, text, x, y, fontSize) {
  if (!text) return;
  ctx.font = `900 ${fontSize}px "PingFang SC","Microsoft YaHei",sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2, fontSize / 7);
  ctx.strokeStyle = stroke.value;
  ctx.fillStyle = fill.value;
  // 按宽度自动缩小
  const maxW = ctx.canvas.width * 0.94;
  const w = ctx.measureText(text).width;
  if (w > maxW) {
    const size = Math.floor(fontSize * maxW / w);
    ctx.font = `900 ${size}px "PingFang SC","Microsoft YaHei",sans-serif`;
    ctx.lineWidth = Math.max(2, size / 7);
  }
  ctx.strokeText(text, x, y);
  ctx.fillText(text, x, y);
}

function draw() {
  const canvas = canvasRef.value;
  if (!canvas || !img.value) return;
  const maxSide = 1080;
  const scale = Math.min(1, maxSide / Math.max(img.value.width, img.value.height));
  const w = Math.round(img.value.width * scale);
  const h = Math.round(img.value.height * scale);
  const fontSize = Math.round(w * fontScale.value / 100);
  const barH = bottomBar.value && bottomText.value ? Math.round(fontSize * 1.9) : 0;
  canvas.width = w;
  canvas.height = h + barH;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img.value, 0, 0, w, h);
  if (barH) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, h, w, barH);
    const oldFill = fill.value, oldStroke = stroke.value;
    ctx.font = `700 ${fontSize}px "PingFang SC","Microsoft YaHei",sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#111111';
    const maxW = w * 0.94;
    const tw = ctx.measureText(bottomText.value).width;
    if (tw > maxW) ctx.font = `700 ${Math.floor(fontSize * maxW / tw)}px "PingFang SC","Microsoft YaHei",sans-serif`;
    ctx.fillText(bottomText.value, w / 2, h + barH / 2);
    fill.value = oldFill; stroke.value = oldStroke;
  } else {
    drawText(ctx, bottomText.value, w / 2, h - fontSize * 0.85, fontSize);
  }
  drawText(ctx, topText.value, w / 2, fontSize * 0.85, fontSize);
}

watch([topText, bottomText, fontScale, fill, stroke, bottomBar], draw);

function download() {
  canvasRef.value.toBlob((blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'meme.png'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }, 'image/png');
}
</script>
