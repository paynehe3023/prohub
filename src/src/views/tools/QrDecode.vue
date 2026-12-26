<template>
  <div class="theme-page max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="二维码识别" />
    <div class="liquid-glass p-5 sm:p-6 space-y-4">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconQrcode class="w-4 h-4 text-ios-blue" /> 纯前端 · 图片不上传
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">二维码识别</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">上传、拖拽或粘贴二维码图片，解出里面的链接/文字。微信里长按识别不了的图，丢这里。</p>
      </div>
      <label class="block border-2 border-dashed rounded-[20px] p-8 text-center cursor-pointer transition-colors"
        :class="dragging ? 'border-ios-blue bg-ios-blue/10' : 'border-white/15 hover:border-ios-blue/50'"
        @dragover.prevent="dragging = true" @dragleave.prevent="dragging = false" @drop.prevent="onDrop">
        <input type="file" class="hidden" accept="image/*" @change="onFile" />
        <img v-if="preview" :src="preview" class="max-h-64 mx-auto rounded-[14px]" alt="二维码图片" />
        <template v-else>
          <IconUpload class="w-8 h-8 mx-auto text-zinc-400 mb-2" />
          <span class="text-[0.875rem] text-zinc-300 text-glass-sm">点击选择图片、拖拽到此处，或 Ctrl+V 粘贴</span>
        </template>
      </label>
      <p v-if="busy" class="text-[0.875rem] text-zinc-400">识别中…</p>
      <div class="flex flex-wrap gap-2.5">
        <button type="button" @click="openScanner" class="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-[14px] bg-emerald-600 text-white font-semibold active:scale-[0.97] transition-all">
          <IconScan class="w-5 h-5" /> 相机扫码
        </button>
        <span class="text-[0.8125rem] text-zinc-500 self-center">或上传 / 拖拽 / 粘贴二维码图片识别</span>
      </div>
      <p v-if="error" class="text-[0.875rem] text-ios-red">{{ error }}</p>
      <p v-if="note" class="text-[0.8125rem] text-ios-orange">{{ note }}</p>
      <div v-if="result" class="space-y-3">
        <div class="rounded-[18px] liquid-glass-inset p-4 break-all text-[0.9375rem] text-zinc-100">{{ result }}</div>
        <div class="flex flex-wrap gap-2.5">
          <button type="button" @click="copy" class="inline-flex items-center min-h-[44px] px-5 py-2.5 rounded-[14px] bg-ios-green text-white font-semibold active:scale-[0.97] transition-all">{{ copied==='ok' ? '已复制' : copied==='fail' ? '复制失败，请手动复制' : '复制内容' }}</button>
          <a v-if="isUrl" :href="result.trim()" target="_blank" rel="noopener noreferrer" class="inline-flex items-center min-h-[44px] px-5 py-2.5 rounded-[14px] btn-ios btn-ios-primary font-semibold">打开链接</a>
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
const busy = ref(false);
const dragging = ref(false);
let decodeSeq = 0;
let copyTimer = 0;
const scannerOpen = ref(false);
const scannerReady = ref(false);
const scannerError = ref('');
const scannerVideo = ref(null);
let scannerStream = null;
let scannerTimer = 0;
let scannerDetector = null;
let scannerJsQr = null;
let scannerSeq = 0;
const isUrl = computed(() => /^https?:\/\/\S+$/i.test(result.value.trim()));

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
  if (!file) return;
  if (file.type && !file.type.startsWith('image/')) {
    error.value = '这不是图片文件，请选择二维码图片（PNG / JPG / WebP 等）';
    return;
  }
  if (file.size > 20 * 1024 * 1024) {
    error.value = `图片 ${(file.size / 1024 / 1024).toFixed(1)}MB，超过 20MB 上限，请压缩或裁剪后再试`;
    return;
  }
  const seq = ++decodeSeq;
  busy.value = true;
  error.value = ''; result.value = ''; note.value = ''; copied.value = '';
  if (preview.value) URL.revokeObjectURL(preview.value);
  preview.value = URL.createObjectURL(file);
  let bmp = null;
  try {
    bmp = await createImageBitmap(file);
    const jsQR = (await import('jsqr')).default;
    if (seq !== decodeSeq) return; // 已换了新图，旧结果不许覆盖
    // 三级重试：缩到 1600（快）→ 大图（高密度码不糊，封顶 4096 防超大图卡死/爆内存）
    // → 中心裁剪放大（码在画面中央时）
    const attempts = [
      () => tryDecodeRegion(jsQR, bmp, 0, 0, bmp.width, bmp.height, 1600),
      () => tryDecodeRegion(jsQR, bmp, 0, 0, bmp.width, bmp.height, Math.min(4096, Math.max(bmp.width, bmp.height))),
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
    if (seq !== decodeSeq) return;
    if (!found) { error.value = '没识别到二维码（已用大图和中心裁剪重试），换张更清晰、正对的图试试'; return; }
    result.value = found.code.data;
    if (hasSecondCode(jsQR, found.img, found.code)) {
      note.value = '这张图里不止一个二维码，只识别了第一个；如需识别其他码，请裁剪后单独上传。';
    }
  } catch {
    if (seq === decodeSeq) error.value = '图片读取失败，可能已损坏或格式不受支持（HEIC 请先转 JPG）';
  } finally {
    bmp?.close?.();
    if (seq === decodeSeq) busy.value = false;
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
  scannerSeq += 1; // 作废在途的 getUserMedia / detect，关了就不许再写结果或留轨道
  scannerOpen.value = false;
  stopScannerStream();
  if (scannerVideo.value) scannerVideo.value.srcObject = null;
}
async function openScanner() {
  if (scannerOpen.value) return;
  const seq = ++scannerSeq;
  scannerOpen.value = true;
  scannerReady.value = false;
  scannerError.value = '';
  await nextTick();
  if (seq !== scannerSeq) return;
  if (!navigator.mediaDevices?.getUserMedia) {
    scannerError.value = '当前浏览器不支持调用相机，请改用上传图片识别。';
    return;
  }
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } },
      audio: false,
    });
  } catch (e) {
    if (seq !== scannerSeq) return;
    scannerError.value = e?.name === 'NotAllowedError'
      ? '相机权限被拒绝，请在浏览器设置里允许相机后重试，或改用上传图片。'
      : '打不开相机（可能被占用或无摄像头），请改用上传图片识别。';
    return;
  }
  // 等待期间用户已关闭/重开：这条流没人接管，必须当场停掉轨道，不能赋给 scannerStream 覆盖新流
  if (seq !== scannerSeq || !scannerOpen.value) {
    stream.getTracks().forEach((t) => t.stop());
    return;
  }
  scannerStream = stream;
  const video = scannerVideo.value;
  if (!video) { stopScannerStream(); return; }
  video.srcObject = scannerStream;
  try { await video.play(); } catch {}
  if (seq !== scannerSeq) return;
  scannerReady.value = true;
  if ('BarcodeDetector' in window && !scannerDetector) {
    try { scannerDetector = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch { scannerDetector = null; }
  }
  if (!scannerDetector && !scannerJsQr) {
    try { scannerJsQr = (await import('jsqr')).default; } catch { scannerJsQr = null; }
    if (seq !== scannerSeq) return; // 关闭时 stopScannerStream 已停轨道，这里不再启动 tick
  }
  if (!scannerDetector && !scannerJsQr) {
    scannerError.value = '当前浏览器不支持扫码识别，请改用上传图片识别。';
    stopScannerStream();
    return;
  }
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const tick = async () => {
    if (!scannerOpen.value || seq !== scannerSeq) return;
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
      if (text && seq === scannerSeq && scannerOpen.value) {
        decodeSeq += 1; busy.value = false; // 扫码结果优先，作废在途的图片识别
        result.value = text;
        copied.value = '';
        error.value = '';
        note.value = '';
        closeScanner();
        return;
      }
    } catch {}
    if (scannerOpen.value && seq === scannerSeq) scannerTimer = window.setTimeout(tick, 160);
  };
  void tick();
}
function onFile(e) { if (e.target.files[0]) decode(e.target.files[0]); e.target.value = ''; }
async function onDrop(e) {
  dragging.value = false;
  const files = [...(e.dataTransfer?.files || [])];
  const f = files.find((x) => x.type.startsWith('image/'));
  if (!f) { error.value = '拖入的不是图片文件，请拖入二维码图片'; return; }
  await decode(f);
  if (files.length > 1 && !error.value) {
    note.value = `${note.value ? `${note.value} ` : ''}一次只识别一张，已识别第一张图片。`;
  }
}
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
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => { copied.value = ''; }, 1500);
}
</script>
