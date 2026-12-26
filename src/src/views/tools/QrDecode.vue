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
      <div class="flex flex-wrap gap-2.5">
        <button type="button" @click="openScanner" class="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-[14px] bg-emerald-600 text-white font-semibold active:scale-[0.97] transition-all">
          <IconScan class="w-5 h-5" /> 相机扫码
        </button>
        <span class="text-[0.8125rem] text-zinc-500 self-center">或上传 / 粘贴二维码图片识别</span>
      </div>
      <p v-if="error" class="text-[0.875rem] text-ios-red">{{ error }}</p>
      <p v-if="note" class="text-[0.8125rem] text-ios-orange">{{ note }}</p>
      <div v-if="result" class="space-y-3">
        <div class="rounded-[18px] liquid-glass-inset p-4 break-all text-[0.9375rem] text-zinc-100">{{ result }}</div>
        <div class="flex flex-wrap gap-2.5">
          <button type="button" @click="copy" class="px-5 py-2.5 rounded-[14px] bg-ios-green text-white font-semibold active:scale-[0.97] transition-all">{{ copied==='ok' ? '已复制' : copied==='fail' ? '复制失败，请手动复制' : '复制内容' }}</button>
          <a v-if="isUrl" :href="result" target="_blank" rel="noopener noreferrer" class="px-5 py-2.5 rounded-[14px] btn-ios btn-ios-primary font-semibold">打开链接</a>
        </div>
        <p v-if="isUrl" class="text-[0.8125rem] text-zinc-500">打开前先看清域名，陌生二维码的链接别乱点。</p>
      </div>
    </div>

    <!-- 相机扫码弹窗（与剪贴板扫码同一实现思路：BarcodeDetector 优先，jsQR 兜底，本地识别不上传） -->
    <div v-if="scannerOpen" class="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 p-4" @click.self="closeScanner">
      <div class="w-full max-w-md rounded-[20px] liquid-glass p-5 space-y-3">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h2 class="text-lg font-bold text-white text-glass">相机扫码</h2>
            <p class="text-[0.8125rem] text-zinc-400 mt-1">把二维码对准取景框，识别成功会自动显示结果。画面只在本机识别，不上传。</p>
          </div>
          <button type="button" aria-label="关闭扫码" class="shrink-0 w-10 h-10 rounded-full liquid-glass-inset text-zinc-200 flex items-center justify-center" @click="closeScanner"><IconX class="w-5 h-5" /></button>
        </div>
        <div class="relative overflow-hidden rounded-[16px] bg-black aspect-[4/3]">
          <video ref="scannerVideo" class="h-full w-full object-cover" playsinline muted autoplay></video>
          <div class="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div class="h-44 w-44 rounded-[18px] border-2 border-white/80"></div>
          </div>
        </div>
        <p v-if="scannerError" class="text-[0.875rem] text-ios-red">{{ scannerError }}</p>
        <p v-else class="text-[0.8125rem] text-zinc-500">{{ scannerReady ? '正在识别…' : '正在打开相机…' }}</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { copyText } from '../../lib/clipboard-copy';
import { ref, computed, onMounted, onBeforeUnmount, nextTick } from 'vue';
import { IconQrcode, IconUpload, IconScan, IconX } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';

const preview = ref('');
const result = ref('');
const error = ref('');
const copied = ref('');
const note = ref('');
const scannerOpen = ref(false);
const scannerReady = ref(false);
const scannerError = ref('');
const scannerVideo = ref(null);
let scannerStream = null;
let scannerTimer = 0;
let scannerDetector = null;
let scannerJsQr = null;
const isUrl = computed(() => /^https?:\/\//i.test(result.value));

function tryDecodeRegion(jsQR, bmp, sx, sy, sw, sh, maxSide) {
  const scale = Math.min(1, maxSide / Math.max(sw, sh));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(sw * scale));
  canvas.height = Math.max(1, Math.round(sh * scale));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bmp, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const code = jsQR(img.data, img.width, img.height);
  return { code, img };
}

// 遮掉已识别码的区域再识别一次，判断图里是否还有第二个码
function hasSecondCode(jsQR, img, code) {
  try {
    const loc = code.location;
    if (!loc) return false;
    const xs = [loc.topLeftCorner.x, loc.topRightCorner.x, loc.bottomRightCorner.x, loc.bottomLeftCorner.x];
    const ys = [loc.topLeftCorner.y, loc.topRightCorner.y, loc.bottomRightCorner.y, loc.bottomLeftCorner.y];
    const pad = 8;
    const x0 = Math.max(0, Math.floor(Math.min(...xs)) - pad);
    const x1 = Math.min(img.width, Math.ceil(Math.max(...xs)) + pad);
    const y0 = Math.max(0, Math.floor(Math.min(...ys)) - pad);
    const y1 = Math.min(img.height, Math.ceil(Math.max(...ys)) + pad);
    const data = new Uint8ClampedArray(img.data);
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = (y * img.width + x) * 4;
        data[i] = data[i + 1] = data[i + 2] = 255;
        data[i + 3] = 255;
      }
    }
    const second = jsQR(data, img.width, img.height);
    return Boolean(second && second.data && second.data !== code.data);
  } catch {
    return false;
  }
}

async function decode(file) {
  error.value = ''; result.value = ''; note.value = '';
  if (preview.value) URL.revokeObjectURL(preview.value);
  preview.value = URL.createObjectURL(file);
  try {
    const bmp = await createImageBitmap(file);
    const jsQR = (await import('jsqr')).default;
    // 三级重试：缩到 1600（快）→ 原尺寸（高密度码不糊）→ 中心裁剪放大（码在画面中央时）
    const attempts = [
      () => tryDecodeRegion(jsQR, bmp, 0, 0, bmp.width, bmp.height, 1600),
      () => tryDecodeRegion(jsQR, bmp, 0, 0, bmp.width, bmp.height, Math.max(bmp.width, bmp.height)),
      () => {
        const side = Math.floor(Math.min(bmp.width, bmp.height) * 0.7);
        return tryDecodeRegion(jsQR, bmp, Math.floor((bmp.width - side) / 2), Math.floor((bmp.height - side) / 2), side, side, 1600);
      },
    ];
    let found = null;
    for (const attempt of attempts) {
      const { code, img } = attempt();
      if (code && code.data) { found = { code, img }; break; }
    }
    if (!found) { error.value = '没识别到二维码（已用原图和中心裁剪重试），换张更清晰、正对的图试试'; return; }
    result.value = found.code.data;
    if (hasSecondCode(jsQR, found.img, found.code)) {
      note.value = '这张图里不止一个二维码，只识别了第一个；如需识别其他码，请裁剪后单独上传。';
    }
  } catch {
    error.value = '图片读取失败，可能已损坏或格式不受支持（HEIC 请先转 JPG）';
  }
}

// ---------- 相机扫码 ----------
function stopScannerStream() {
  if (scannerTimer) { clearTimeout(scannerTimer); scannerTimer = 0; }
  if (scannerStream) {
    scannerStream.getTracks().forEach((t) => t.stop());
    scannerStream = null;
  }
  scannerReady.value = false;
}
function closeScanner() {
  scannerOpen.value = false;
  stopScannerStream();
}
async function openScanner() {
  scannerOpen.value = true;
  scannerReady.value = false;
  scannerError.value = '';
  await nextTick();
  if (!navigator.mediaDevices?.getUserMedia) {
    scannerError.value = '当前浏览器不支持调用相机，请改用上传图片识别。';
    return;
  }
  try {
    scannerStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } },
      audio: false,
    });
  } catch (e) {
    scannerError.value = e?.name === 'NotAllowedError'
      ? '相机权限被拒绝，请在浏览器设置里允许相机后重试，或改用上传图片。'
      : '打不开相机（可能被占用或无摄像头），请改用上传图片识别。';
    return;
  }
  const video = scannerVideo.value;
  if (!video || !scannerOpen.value) { stopScannerStream(); return; }
  video.srcObject = scannerStream;
  try { await video.play(); } catch {}
  scannerReady.value = true;
  if ('BarcodeDetector' in window && !scannerDetector) {
    try { scannerDetector = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch { scannerDetector = null; }
  }
  if (!scannerDetector && !scannerJsQr) {
    try { scannerJsQr = (await import('jsqr')).default; } catch { scannerJsQr = null; }
  }
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const tick = async () => {
    if (!scannerOpen.value) return;
    try {
      let text = '';
      if (scannerDetector) {
        const codes = await scannerDetector.detect(video);
        text = codes?.[0]?.rawValue || '';
      } else if (scannerJsQr && video.videoWidth) {
        const scale = Math.min(1, 720 / video.videoWidth);
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        text = scannerJsQr(img.data, img.width, img.height)?.data || '';
      }
      if (text) {
        result.value = text;
        error.value = '';
        note.value = '';
        closeScanner();
        return;
      }
    } catch {}
    scannerTimer = window.setTimeout(tick, 160);
  };
  void tick();
}
function onFile(e) { if (e.target.files[0]) decode(e.target.files[0]); e.target.value = ''; }
function onPaste(e) {
  const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'));
  if (item) decode(item.getAsFile());
}
onMounted(() => window.addEventListener('paste', onPaste));
onBeforeUnmount(() => {
  window.removeEventListener('paste', onPaste);
  closeScanner();
  if (preview.value) URL.revokeObjectURL(preview.value);
});
async function copy() {
  copied.value = (await copyText(result.value)) ? 'ok' : 'fail';
   setTimeout(() => { copied.value = ''; }, 1500);
}
</script>
