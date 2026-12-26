<template>
  <div class="theme-page max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="二维码识别" />
    <div class="liquid-glass p-5 sm:p-6 space-y-4">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconQrcode class="w-4 h-4 text-ios-blue" /> 纯前端 · 图片不上传
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">二维码识别</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">上传或粘贴二维码图片，解出里面的链接/文字。微信里长按识别不了的图，丢这里。</p>
      </div>
      <label class="block border-2 border-dashed border-white/15 hover:border-ios-blue/50 rounded-[20px] p-8 text-center cursor-pointer transition-colors">
        <input type="file" class="hidden" accept="image/*" @change="onFile" />
        <img v-if="preview" :src="preview" class="max-h-64 mx-auto rounded-[14px]" alt="二维码图片" />
        <template v-else>
          <IconUpload class="w-8 h-8 mx-auto text-zinc-400 mb-2" />
          <span class="text-[0.875rem] text-zinc-300 text-glass-sm">点击选择图片，或 Ctrl+V 粘贴</span>
        </template>
      </label>
      <p v-if="error" class="text-[0.875rem] text-ios-red">{{ error }}</p>
      <div v-if="result" class="space-y-3">
        <div class="rounded-[18px] liquid-glass-inset p-4 break-all text-[0.9375rem] text-zinc-100">{{ result }}</div>
        <div class="flex flex-wrap gap-2.5">
          <button type="button" @click="copy" class="px-5 py-2.5 rounded-[14px] bg-ios-green text-white font-semibold active:scale-[0.97] transition-all">{{ copied==='ok' ? '已复制' : copied==='fail' ? '复制失败，请手动复制' : '复制内容' }}</button>
          <a v-if="isUrl" :href="result" target="_blank" rel="noopener noreferrer" class="px-5 py-2.5 rounded-[14px] btn-ios btn-ios-primary font-semibold">打开链接</a>
        </div>
        <p v-if="isUrl" class="text-[0.8125rem] text-zinc-500">打开前先看清域名，陌生二维码的链接别乱点。</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { copyText } from '../../lib/clipboard-copy';
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { IconQrcode, IconUpload } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';

const preview = ref('');
const result = ref('');
const error = ref('');
const copied = ref('');
const isUrl = computed(() => /^https?:\/\//i.test(result.value));

async function decode(file) {
  error.value = ''; result.value = '';
  preview.value = URL.createObjectURL(file);
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const jsQR = (await import('jsqr')).default;
    const code = jsQR(img.data, img.width, img.height);
    if (!code) { error.value = '没识别到二维码，换张更清晰、正对的图试试'; return; }
    result.value = code.data;
  } catch {
    error.value = '图片读取失败';
  }
}
function onFile(e) { if (e.target.files[0]) decode(e.target.files[0]); e.target.value = ''; }
function onPaste(e) {
  const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'));
  if (item) decode(item.getAsFile());
}
onMounted(() => window.addEventListener('paste', onPaste));
onBeforeUnmount(() => window.removeEventListener('paste', onPaste));
async function copy() {
  copied.value = (await copyText(result.value)) ? 'ok' : 'fail';
   setTimeout(() => { copied.value = ''; }, 1500);
}
</script>
