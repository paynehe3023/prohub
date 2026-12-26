<template>
  <div class="theme-page max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="音视频转换" />
    <div class="liquid-glass p-5 sm:p-6 space-y-5">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconTransform class="w-4 h-4 text-ios-blue" /> 服务器转码 · 处理完自动删除
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">音视频转换与剪辑</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">裁剪变速、倒放、画面调整加水印、视频转 GIF、抽帧拼图、压缩与音频格式互转。文件上传服务器转码，完成后自动清理。</p>
      </div>

      <div class="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 sm:flex-wrap sm:overflow-visible">
        <button v-for="t in tasks" :disabled="busy" :key="t.key" type="button" @click="selectTask(t.key)"
          class="shrink-0 min-h-[40px] px-4 py-2 rounded-full text-[0.875rem] font-medium transition-all disabled:opacity-50"
          :class="task === t.key ? 'bg-ios-blue text-white shadow-md shadow-ios-blue/20' : 'liquid-glass-inset text-zinc-300 hover:text-white'">
          {{ t.label }}
        </button>
      </div>
      <p class="text-[0.8125rem] text-zinc-500">{{ currentTask.hint }}</p>

      <label :class="busy ? 'opacity-50 pointer-events-none' : ''" class="block border-2 border-dashed border-white/15 hover:border-ios-blue/50 rounded-[20px] p-8 text-center cursor-pointer transition-colors">
        <input type="file" class="hidden" :accept="currentTask.accept" :disabled="busy" @change="onFile" />
        <IconUpload class="w-8 h-8 mx-auto text-zinc-400 mb-2" />
        <span class="text-[0.875rem] text-zinc-300">{{ file ? `${file.name}（${fmtSize(file.size)}）` : '点击选择文件' }}</span>
        <span v-if="duration" class="block mt-1 text-[0.75rem] text-zinc-500">
          时长 {{ fmtTime(duration) }}<template v-if="videoWidth"> · {{ videoWidth }}×{{ videoHeight }}</template>
        </span>
      </label>
      <p class="text-[0.75rem] text-zinc-500">单文件上限 2GB；倒放限 3 分钟以内，GIF 片段限 30 秒。文件越大上传和转码越久。</p>

      <video v-if="previewUrl && isVideoFile" ref="previewEl" :src="previewUrl" controls playsinline
        class="w-full max-h-80 rounded-[16px] bg-black" @loadedmetadata="onMeta" @timeupdate="onTimeUpdate" @error="metaFailed = true"></video>

      <!-- 片段选择：裁剪 / GIF 共用 -->
      <div v-if="file && duration && (task === 'edit' || task === 'gif')" class="space-y-3 rounded-[16px] liquid-glass-inset p-4">
        <div class="flex items-center justify-between text-[0.8125rem] text-zinc-300">
          <span>片段 {{ fmtTime(segStart) }} → {{ fmtTime(segEnd) }}（{{ (segEnd - segStart).toFixed(1) }} 秒）</span>
          <button type="button" class="underline text-ios-blue min-h-[40px] px-2" @click="playSegment">▶ 预览片段</button>
        </div>
        <label class="flex items-center gap-3 text-[0.8125rem] text-zinc-400 whitespace-nowrap">开始
          <input v-model.number="segStart" type="range" min="0" :max="duration" step="0.1" class="flex-1 accent-[#0a84ff]" />
          <input v-model.number="segStart" type="number" min="0" :max="duration" step="0.1"
            class="w-20 min-h-[40px] liquid-glass-inset rounded-lg px-2 py-1 bg-transparent text-zinc-200" />
          <button type="button" class="underline shrink-0 min-h-[40px] px-1" @click="segStart = round1(currentTime)">设为当前</button>
        </label>
        <label class="flex items-center gap-3 text-[0.8125rem] text-zinc-400 whitespace-nowrap">结束
          <input v-model.number="segEnd" type="range" min="0" :max="duration" step="0.1" class="flex-1 accent-[#0a84ff]" />
          <input v-model.number="segEnd" type="number" min="0" :max="duration" step="0.1"
            class="w-20 min-h-[40px] liquid-glass-inset rounded-lg px-2 py-1 bg-transparent text-zinc-200" />
          <button type="button" class="underline shrink-0 min-h-[40px] px-1" @click="segEnd = round1(currentTime)">设为当前</button>
        </label>
        <p v-if="(Number(segEnd) || 0) <= (Number(segStart) || 0)" class="text-[0.75rem] text-ios-red">结束时间必须大于开始时间（结束框清空也会这样），请改好再处理。</p>
        <p v-else-if="task === 'gif' && segEnd - (Number(segStart) || 0) > 30" class="text-[0.75rem] text-amber-400">GIF 片段限 30 秒，当前 {{ (segEnd - segStart).toFixed(1) }} 秒，提交后只取开始后的前 30 秒。</p>
      </div>

      <!-- 裁剪/变速参数 -->
      <div v-if="task === 'edit'" class="flex flex-wrap items-center gap-x-5 gap-y-3 text-[0.8125rem] text-zinc-300">
        <label class="flex items-center gap-2">倍率
          <select v-model.number="speed" class="liquid-glass-inset rounded-lg px-2 py-1.5 min-h-[40px] bg-transparent">
            <option :value="0.25">0.25x 慢放</option><option :value="0.5">0.5x</option>
            <option :value="1">1x 不变速</option><option :value="1.5">1.5x</option>
            <option :value="2">2x</option><option :value="4">4x</option>
          </select>
        </label>
        <label class="flex items-center gap-2">方式
          <select v-model="cutMode" class="liquid-glass-inset rounded-lg px-2 py-1.5 min-h-[40px] bg-transparent">
            <option value="precise">精确裁剪（重编码）</option>
            <option value="fast">快速裁剪（不重编码）</option>
          </select>
        </label>
        <label class="flex items-center gap-2 min-h-[40px]">
          <input v-model="keepAudio" type="checkbox" class="accent-[#0a84ff]" /> 保留音频（保音调）
        </label>
        <p v-if="cutMode === 'fast'" class="w-full text-[0.75rem] text-amber-400">快速裁剪按关键帧对齐，起止可能偏差几秒，且不能变速；要准就用精确裁剪。</p>
      </div>

      <!-- 倒放参数 -->
      <div v-if="task === 'reverse'" class="space-y-2 text-[0.8125rem] text-zinc-300">
        <label class="flex items-center gap-2 min-h-[40px]">
          <input v-model="reverseAudio" type="checkbox" class="accent-[#0a84ff]" /> 音频一起倒放（关掉则去除音频）
        </label>
        <p class="text-[0.75rem] text-zinc-500">倒放要把整段画面载入内存，限 3 分钟以内；高分辨率长视频请先裁剪或压缩。处理比普通转码慢。</p>
        <p v-if="duration > 180" class="text-[0.75rem] text-ios-red">当前视频约 {{ (duration / 60).toFixed(1) }} 分钟，超过倒放上限，请先用「裁剪/变速」截取片段。</p>
      </div>

      <!-- 画面调整参数 -->
      <div v-if="task === 'transform'" class="space-y-3 text-[0.8125rem] text-zinc-300">
        <div class="flex flex-wrap items-center gap-x-5 gap-y-3">
          <label class="flex items-center gap-2">比例裁切
            <select v-model="aspect" class="liquid-glass-inset rounded-lg px-2 py-1.5 min-h-[40px] bg-transparent">
              <option value="">不裁切</option><option value="9:16">9:16 竖屏</option>
              <option value="1:1">1:1 方形</option><option value="16:9">16:9 横屏</option>
              <option value="4:3">4:3</option>
            </select>
          </label>
          <label class="flex items-center gap-2">旋转
            <select v-model.number="rotate" class="liquid-glass-inset rounded-lg px-2 py-1.5 min-h-[40px] bg-transparent">
              <option :value="0">不旋转</option><option :value="90">90°</option>
              <option :value="180">180°</option><option :value="270">270°</option>
            </select>
          </label>
          <label class="flex items-center gap-2 min-h-[40px]">
            <input v-model="flip" type="checkbox" class="accent-[#0a84ff]" /> 水平翻转（镜像）
          </label>
        </div>
        <div class="flex flex-wrap items-center gap-x-5 gap-y-3">
          <label class="flex items-center gap-2">文字水印
            <input v-model="watermarkText" type="text" maxlength="30" placeholder="留空不加，如 @我的账号"
              class="w-44 liquid-glass-inset rounded-lg px-2 py-1.5 min-h-[40px] bg-transparent text-zinc-200" />
          </label>
          <template v-if="watermarkText.trim()">
            <label class="flex items-center gap-2">位置
              <select v-model="watermarkPos" class="liquid-glass-inset rounded-lg px-2 py-1.5 min-h-[40px] bg-transparent">
                <option value="br">右下</option><option value="bl">左下</option>
                <option value="tr">右上</option><option value="tl">左上</option>
              </select>
            </label>
            <label class="flex items-center gap-2">字号
              <select v-model="watermarkSize" class="liquid-glass-inset rounded-lg px-2 py-1.5 min-h-[40px] bg-transparent">
                <option value="s">小</option><option value="m">中</option><option value="l">大</option>
              </select>
            </label>
            <label class="flex items-center gap-2">透明度
              <input v-model.number="watermarkOpacity" type="range" min="0.2" max="1" step="0.1" class="w-24 accent-[#0a84ff]" />
              {{ Math.round(watermarkOpacity * 100) }}%
            </label>
          </template>
        </div>
      </div>

      <!-- GIF 参数 -->
      <div v-if="task === 'gif'" class="flex flex-wrap items-center gap-x-5 gap-y-3 text-[0.8125rem] text-zinc-300">
        <label class="flex items-center gap-2">宽度
          <select v-model.number="gifWidth" class="liquid-glass-inset rounded-lg px-2 py-1.5 min-h-[40px] bg-transparent">
            <option :value="320">320px（小）</option><option :value="480">480px（默认）</option><option :value="640">640px（大）</option>
          </select>
        </label>
        <label class="flex items-center gap-2">帧率
          <select v-model.number="gifFps" class="liquid-glass-inset rounded-lg px-2 py-1.5 min-h-[40px] bg-transparent">
            <option :value="8">8fps</option><option :value="12">12fps（默认）</option>
            <option :value="15">15fps</option><option :value="24">24fps（流畅）</option>
          </select>
        </label>
        <label class="flex items-center gap-2">质量
          <select v-model="gifQuality" class="liquid-glass-inset rounded-lg px-2 py-1.5 min-h-[40px] bg-transparent">
            <option value="high">高（色彩好、体积大）</option>
            <option value="medium">中（默认）</option>
            <option value="low">低（体积小）</option>
          </select>
        </label>
        <span v-if="gifEstimate" class="text-zinc-500">预计大小约 {{ gifEstimate }}（量级参考）</span>
      </div>

      <!-- 抽帧拼图参数 -->
      <div v-if="task === 'contact'" class="flex flex-wrap items-center gap-x-5 gap-y-3 text-[0.8125rem] text-zinc-300">
        <label class="flex items-center gap-2">方式
          <select v-model="contactMode" class="liquid-glass-inset rounded-lg px-2 py-1.5 min-h-[40px] bg-transparent">
            <option value="count">按张数均匀抽</option>
            <option value="interval">按间隔抽</option>
          </select>
        </label>
        <label v-if="contactMode === 'count'" class="flex items-center gap-2">张数
          <select v-model.number="contactCount" class="liquid-glass-inset rounded-lg px-2 py-1.5 min-h-[40px] bg-transparent">
            <option :value="6">6 张</option><option :value="9">9 张</option>
            <option :value="12">12 张</option><option :value="16">16 张</option>
            <option :value="24">24 张</option><option :value="36">36 张</option>
          </select>
        </label>
        <label v-else class="flex items-center gap-2">每隔
          <input v-model.number="contactInterval" type="number" min="0.5" step="0.5"
            class="w-20 min-h-[40px] liquid-glass-inset rounded-lg px-2 py-1 bg-transparent text-zinc-200" /> 秒一帧（最多 36 帧）
        </label>
        <label class="flex items-center gap-2">列数
          <select v-model.number="contactColumns" class="liquid-glass-inset rounded-lg px-2 py-1.5 min-h-[40px] bg-transparent">
            <option :value="2">2 列</option><option :value="3">3 列</option>
            <option :value="4">4 列</option><option :value="6">6 列</option>
          </select>
        </label>
        <label class="flex items-center gap-2 min-h-[40px]">
          <input v-model="contactTimestamp" type="checkbox" class="accent-[#0a84ff]" /> 时间戳角标
        </label>
        <label class="flex items-center gap-2">格式
          <select v-model="contactFormat" class="liquid-glass-inset rounded-lg px-2 py-1.5 min-h-[40px] bg-transparent">
            <option value="jpg">JPG</option><option value="png">PNG</option>
          </select>
        </label>
      </div>

      <div v-if="busy" class="space-y-2">
        <div class="h-2.5 rounded-full bg-white/10 overflow-hidden">
          <div class="h-full bg-ios-blue rounded-full transition-all" :style="{ width: progress + '%' }"></div>
        </div>
        <p class="text-[0.8125rem] text-zinc-400">{{ stageText }} {{ progress }}%</p>
      </div>
      <p v-if="error" class="text-[0.875rem] text-ios-red">{{ error }}
        <button v-if="file && !busy" type="button" class="ml-2 underline min-h-[40px] px-2" @click="run">重试</button>
      </p>

      <div v-if="result" class="rounded-[16px] liquid-glass-inset p-4 space-y-3">
        <img v-if="task === 'gif' || task === 'contact'" :src="result.url" class="max-w-full max-h-96 mx-auto rounded-[12px]" alt="结果预览" />
        <video v-else-if="isVideoTask" :src="result.url" controls playsinline class="w-full max-h-80 rounded-[12px] bg-black"></video>
        <audio v-else :src="result.url" controls class="w-full"></audio>
        <p v-if="result.note" class="text-[0.8125rem] text-amber-400">{{ result.note }}</p>
        <div class="flex items-center justify-between gap-3">
          <span class="text-[0.8125rem] text-zinc-400">{{ result.filename }} · {{ fmtSize(result.size) }}</span>
          <button type="button" @click="saveResult" :disabled="saving"
            class="px-5 py-2.5 rounded-full bg-ios-blue text-white text-[0.875rem] font-semibold active:scale-[0.97] transition disabled:opacity-50">
            {{ saving ? '保存中…' : '保存文件' }}
          </button>
        </div>
      </div>

      <button type="button" :disabled="!file || busy" @click="run"
        class="w-full sm:w-auto px-6 py-3 rounded-[16px] btn-ios btn-ios-primary font-semibold disabled:opacity-40 transition-all">
        {{ busy ? '处理中…' : '开始处理' }}
      </button>
      <button v-if="busy" type="button" @click="cancelRun"
        class="ml-2 px-6 py-3 rounded-[16px] liquid-glass-inset text-zinc-200 font-semibold active:scale-[0.97] transition-all">
        取消
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onBeforeUnmount } from 'vue';
import { IconTransform, IconUpload } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { saveBlob } from '../../lib/download';
import { fmtTime, clampSegment, validateSegment, estimateGifBytes, fmtBytes } from '../../lib/media-edit.js';

const VIDEO_ACCEPT = 'video/*,.mkv,.avi,.mov,.m4v,.webm';
const AUDIO_ACCEPT = 'audio/*,video/*,.mkv,.avi,.mov,.m4v,.webm,.mp3,.wav,.m4a,.ogg,.flac';
const tasks = [
  { key: 'edit', label: '裁剪 / 变速', accept: VIDEO_ACCEPT, hint: '选片段裁剪，可叠加 0.25–4 倍变速（音频保音调）。' },
  { key: 'gif', label: '视频转 GIF', accept: VIDEO_ACCEPT, hint: '选片段转 GIF，帧率/宽度/质量可调，片段限 30 秒。' },
  { key: 'reverse', label: '倒放', accept: VIDEO_ACCEPT, hint: '整段倒着播，限 3 分钟以内，音频可一起倒。' },
  { key: 'transform', label: '画面调整', accept: VIDEO_ACCEPT, hint: '比例裁切（竖屏/方形）、旋转、镜像、加文字水印。' },
  { key: 'contact', label: '抽帧拼图', accept: VIDEO_ACCEPT, hint: '均匀抽帧拼成一张联系表，带时间戳，适合快速看全片内容。' },
  { key: 'compress', label: '视频压缩', accept: VIDEO_ACCEPT, hint: 'H.264 压缩至最高 720p，体积优先，适合微信发送。' },
  { key: 'audio_mp3', label: '转 MP3', accept: AUDIO_ACCEPT, hint: '从音频或视频中提取/转换为 MP3。' },
  { key: 'audio_wav', label: '转 WAV', accept: AUDIO_ACCEPT, hint: '无损 WAV，体积较大。' },
  { key: 'audio_m4a', label: '转 M4A', accept: AUDIO_ACCEPT, hint: 'AAC 编码，苹果设备友好。' },
  { key: 'audio_ogg', label: '转 OGG', accept: AUDIO_ACCEPT, hint: 'Vorbis 编码。' },
  { key: 'audio_flac', label: '转 FLAC', accept: AUDIO_ACCEPT, hint: '无损 FLAC。' },
];
const VIDEO_TASKS = new Set(['edit', 'reverse', 'transform', 'compress']);
const task = ref('edit');
const currentTask = computed(() => tasks.find((t) => t.key === task.value));
const isVideoTask = computed(() => VIDEO_TASKS.has(task.value));
const file = ref(null);
const previewUrl = ref('');
const previewEl = ref(null);
const duration = ref(0);
const videoWidth = ref(0);
const videoHeight = ref(0);
const currentTime = ref(0);
const metaFailed = ref(false);
const busy = ref(false);
const progress = ref(0);
const stageText = ref('');
const error = ref('');
const result = ref(null);
const saving = ref(false);
// 片段与各任务参数
const segStart = ref(0);
const segEnd = ref(0);
const speed = ref(1);
const cutMode = ref('precise');
const keepAudio = ref(true);
const reverseAudio = ref(true);
const aspect = ref('');
const rotate = ref(0);
const flip = ref(false);
const watermarkText = ref('');
const watermarkPos = ref('br');
const watermarkSize = ref('m');
const watermarkOpacity = ref(0.8);
const gifWidth = ref(480);
const gifFps = ref(12);
const gifQuality = ref('medium');
const contactMode = ref('count');
const contactCount = ref(12);
const contactInterval = ref(5);
const contactColumns = ref(4);
const contactTimestamp = ref(true);
const contactFormat = ref('jpg');

let abortCtrl = null;
let activeJobId = '';
let cancelled = false;
let playUntil = 0;
const MAX_FILE_BYTES = 2 * 1024 * 1024 * 1024;
const isVideoFile = computed(() => !!file.value && !file.value.type.startsWith('audio/'));
const round1 = (n) => Math.round(n * 10) / 10;
const gifEstimate = computed(() => {
  if (!duration.value) return '';
  const bytes = estimateGifBytes({
    width: gifWidth.value, videoWidth: videoWidth.value, videoHeight: videoHeight.value,
    fps: gifFps.value, seconds: Math.max(0, segEnd.value - segStart.value), quality: gifQuality.value,
  });
  return bytes ? fmtBytes(bytes) : '';
});

function selectTask(key) {
  if (busy.value || task.value === key) return;
  task.value = key;
  // 切到 GIF 时把超 30 秒的片段收回上限内，避免界面显示 60 秒实际只做 30 秒
  if (key === 'gif' && segEnd.value - segStart.value > 30) segEnd.value = round1(segStart.value + 30);
  result.value = null;
  error.value = '';
}
function cancelRun() {
  cancelled = true;
  abortCtrl?.abort();
  if (activeJobId) fetch(`/video-worker/jobs/${encodeURIComponent(activeJobId)}`, { method: 'DELETE' }).catch(() => {});
  busy.value = false;
  stageText.value = '';
  error.value = '已取消，已请求服务端停止转码。';
}
async function saveResult() {
  if (!result.value || saving.value) return;
  saving.value = true;
  try {
    const resp = await fetch(result.value.url);
    if (!resp.ok) throw new Error(`文件已过期或不存在（${resp.status}），请重新处理`);
    const blob = await resp.blob();
    if (!blob.size) throw new Error('保存到的文件是空的，请重新处理后再保存');
    await saveBlob(blob, result.value.filename);
  } catch (e) {
    error.value = e.message || '保存失败，请重试';
  } finally {
    saving.value = false;
  }
}
const fmtSize = (n) => !Number.isFinite(n) || n <= 0 ? '0 B' : n >= 1073741824 ? `${(n / 1073741824).toFixed(2)} GB` : n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : n >= 1024 ? `${(n / 1024).toFixed(1)} KB` : `${n} B`;

function onFile(e) {
  const f = e.target.files[0] || null;
  e.target.value = '';
  if (busy.value) return; // 处理中换文件会让上传分片混入两个文件
  result.value = null;
  error.value = '';
  duration.value = 0; videoWidth.value = 0; videoHeight.value = 0; metaFailed.value = false;
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value);
  previewUrl.value = '';
  if (f && f.size === 0) {
    file.value = null;
    error.value = '这个文件是空的（0 字节），请确认选对了文件';
    return;
  }
  if (f && f.size > MAX_FILE_BYTES) {
    file.value = null;
    error.value = `文件 ${fmtSize(f.size)} 超过 2GB 上限，请先压缩或截取片段再处理`;
    return;
  }
  file.value = f;
  if (f && !f.type.startsWith('audio/')) previewUrl.value = URL.createObjectURL(f);
  else if (f) probeAudio(f);
}
function probeAudio(f) {
  const url = URL.createObjectURL(f);
  const el = document.createElement('audio');
  el.preload = 'metadata';
  el.onloadedmetadata = () => { duration.value = Number.isFinite(el.duration) ? el.duration : 0; URL.revokeObjectURL(url); };
  el.onerror = () => URL.revokeObjectURL(url);
  el.src = url;
}
function onMeta() {
  const el = previewEl.value;
  if (!el) return;
  duration.value = Number.isFinite(el.duration) ? el.duration : 0;
  if (!duration.value) metaFailed.value = true; // 时长读不到（如部分 MKV/WebM）按预览失败处理
  videoWidth.value = el.videoWidth || 0;
  videoHeight.value = el.videoHeight || 0;
  segStart.value = 0;
  segEnd.value = round1(Math.min(duration.value, task.value === 'gif' ? 30 : duration.value));
}
function onTimeUpdate() {
  const el = previewEl.value;
  if (!el) return;
  currentTime.value = el.currentTime;
  if (playUntil && el.currentTime >= playUntil) {
    el.pause();
    playUntil = 0;
  }
}
function playSegment() {
  const el = previewEl.value;
  if (!el) return;
  if (segEnd.value <= segStart.value) { error.value = '结束时间必须大于开始时间，改好片段再预览'; return; }
  error.value = '';
  el.currentTime = segStart.value;
  playUntil = segEnd.value;
  el.play().catch(() => {});
}
onBeforeUnmount(() => { if (previewUrl.value) URL.revokeObjectURL(previewUrl.value); });

// 中文水印在浏览器用系统字体画成透明 PNG，服务器只做叠加，不会豆腐块
function renderWatermarkPng() {
  const text = watermarkText.value.trim();
  if (!text) return '';
  const baseWidth = videoWidth.value || 1280;
  const ratio = { s: 0.03, m: 0.045, l: 0.065 }[watermarkSize.value] || 0.045;
  const fontSize = Math.max(16, Math.round(baseWidth * ratio));
  const font = `600 ${fontSize}px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif`;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('浏览器无法生成水印图，请换个浏览器或去掉水印再试');
  ctx.font = font;
  const pad = Math.round(fontSize * 0.35);
  canvas.width = Math.ceil(ctx.measureText(text).width) + pad * 2;
  canvas.height = Math.ceil(fontSize * 1.5);
  const c2 = canvas.getContext('2d');
  c2.font = font;
  c2.textBaseline = 'middle';
  c2.globalAlpha = watermarkOpacity.value;
  c2.lineWidth = Math.max(2, fontSize / 12);
  c2.strokeStyle = 'rgba(0,0,0,0.65)';
  c2.fillStyle = '#ffffff';
  c2.strokeText(text, pad, canvas.height / 2);
  c2.fillText(text, pad, canvas.height / 2);
  const png = canvas.toDataURL('image/png').split(',')[1] || '';
  if (!png) throw new Error('水印图生成失败，请去掉水印或换个浏览器再试');
  return png;
}

function buildOptions() {
  const seg = clampSegment(segStart.value, segEnd.value, duration.value);
  switch (task.value) {
    case 'edit':
      return { start: seg.start, end: seg.end, speed: speed.value, mode: cutMode.value, keep_audio: keepAudio.value };
    case 'gif':
      return { start: seg.start, end: Math.min(seg.end, seg.start + 30), gif_width: gifWidth.value, gif_fps: gifFps.value, gif_quality: gifQuality.value };
    case 'reverse':
      return { reverse_audio: reverseAudio.value };
    case 'transform':
      return {
        aspect: aspect.value, rotate: rotate.value, flip: flip.value,
        watermark_png: renderWatermarkPng(), watermark_pos: watermarkPos.value,
      };
    case 'contact':
      return {
        mode: contactMode.value, count: contactCount.value, interval: contactInterval.value,
        columns: contactColumns.value, timestamp: contactTimestamp.value, format: contactFormat.value,
      };
    default:
      return {};
  }
}

function validate() {
  if (!file.value) return '请先选择文件';
  const ext = (file.value.name.split('.').pop() || '').trim().toLowerCase();
  const isAudioFile = file.value.type.startsWith('audio/') || ['mp3', 'wav', 'm4a', 'ogg', 'flac'].includes(ext);
  const isVideoLike = file.value.type.startsWith('video/') || ['mp4', 'm4v', 'mov', 'webm', 'mkv', 'avi'].includes(ext);
  if (task.value.startsWith('audio_')) {
    if (!isAudioFile && !isVideoLike) return '这个文件不是受支持的音频/视频格式，请换 MP3/WAV/M4A/OGG/FLAC 或视频文件';
  } else if (isAudioFile && !isVideoLike) {
    return '当前任务需要视频文件，你选的是音频，请切换到「转 MP3」等音频任务或换视频文件';
  } else if (!isVideoLike) {
    return '这个文件不是受支持的视频格式，请换 MP4/MOV/WEBM/MKV/AVI 文件';
  }
  // 浏览器预览不了（如 MKV 编码）不等于服务器处理不了：只有需要选片段的任务才拦
  if (metaFailed.value && (task.value === 'edit' || task.value === 'gif')) {
    return '浏览器读不到这个视频的时长，没法选片段裁剪/GIF。可以先用「视频压缩」转成 MP4，再回来裁剪';
  }
  if (task.value === 'edit' || task.value === 'gif') {
    const seg = clampSegment(segStart.value, segEnd.value, duration.value);
    const err = validateSegment(seg.start, seg.end, duration.value, task.value === 'gif' ? 30 : 0);
    if (err && !err.includes('上限')) return err;
    if (task.value === 'edit' && cutMode.value === 'fast' && speed.value !== 1) {
      return '快速裁剪不能变速，请改用精确裁剪或把倍率设回 1x';
    }
  }
  if (task.value === 'reverse' && duration.value > 180) {
    return '视频超过 3 分钟，倒放会耗尽服务器内存，请先裁剪片段再倒放';
  }
  if (task.value === 'transform' && !aspect.value && !rotate.value && !flip.value && !watermarkText.value.trim()) {
    return '还没选任何调整：比例、旋转、翻转、水印至少选一项';
  }
  if (task.value === 'contact' && contactMode.value === 'interval' && (!Number.isFinite(contactInterval.value) || contactInterval.value < 0.5)) {
    return '抽帧间隔至少 0.5 秒';
  }
  return '';
}

const STAGE_TEXT = {
  edit: '裁剪/变速中', reverse: '倒放中（较慢）', transform: '画面调整中',
  gif: '生成 GIF 中', contact: '抽帧拼图中', compress: '压缩中', 'audio-convert': '音频转换中',
};

async function run() {
  if (busy.value) return;
  const invalid = validate();
  if (invalid) { error.value = invalid; return; }
  busy.value = true; error.value = ''; result.value = null; progress.value = 0;
  cancelled = false; activeJobId = '';
  abortCtrl = new AbortController();
  const signal = abortCtrl.signal;
  try {
    stageText.value = '上传中';
    const sessionRes = await fetch('/video-upload/sessions', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename: file.value.name, size: file.value.size, type: file.value.type }), signal,
    });
    const session = await sessionRes.json().catch(() => ({}));
    if (!sessionRes.ok) throw new Error(session.error || '创建上传会话失败');
    const chunkSize = session.chunk_size;
    if (!session.upload_id || !Number.isFinite(chunkSize) || chunkSize <= 0) throw new Error('创建上传会话失败，服务端返回异常，请重试');
    const count = Math.ceil(file.value.size / chunkSize);
    for (let i = 0; i < count; i++) {
      const start = i * chunkSize;
      const chunk = file.value.slice(start, start + chunkSize);
      const r = await fetch(`/video-upload/sessions/${encodeURIComponent(session.upload_id)}/chunks/${i}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/octet-stream', 'X-Chunk-Start': String(start), 'X-Chunk-Length': String(chunk.size) },
        body: chunk, signal,
      });
      if (!r.ok) throw new Error('上传分片失败，请重试');
      progress.value = Math.round(((i + 1) / count) * 40);
    }
    stageText.value = '转码中';
    const completeRes = await fetch(`/video-upload/sessions/${encodeURIComponent(session.upload_id)}/complete`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tasks: [task.value], options: buildOptions() }), signal,
    });
    const job = await completeRes.json().catch(() => ({}));
    if (!completeRes.ok) throw new Error(job.error || '任务提交失败');
    activeJobId = job.id;
    const deadline = Date.now() + 10 * 60 * 1000;
    let pollFails = 0;
    for (;;) {
      if (cancelled) return;
      if (Date.now() > deadline) throw new Error('处理超过 10 分钟仍未完成，可能文件过大或服务繁忙，请稍后重试或换小文件');
      await new Promise((r) => setTimeout(r, 1500));
      if (cancelled) return;
      let j;
      try {
        const r = await fetch(`/video-worker/jobs/${encodeURIComponent(job.id)}`, { signal });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        j = await r.json();
        pollFails = 0;
      } catch (e) {
        if (cancelled || e.name === 'AbortError') return;
        if (++pollFails >= 5) throw new Error('多次查询任务状态失败，任务可能已丢失，请重试');
        continue;
      }
      progress.value = 40 + Math.round((j.progress || 0) * 0.6);
      if (j.stage && STAGE_TEXT[j.stage]) stageText.value = STAGE_TEXT[j.stage];
      if (j.status === 'completed') {
        const out = j.result?.[task.value]?.audio;
        if (!out?.url) throw new Error('处理完成但没有输出文件');
        result.value = { ...out, filename: out.filename || 'prohub-output', size: out.size || 0, url: `/video-worker${out.url}` };
        progress.value = 100;
        stageText.value = '完成';
        break;
      }
      if (j.status === 'failed') throw new Error(j.error || '处理失败');
    }
  } catch (e) {
    if (!cancelled && e.name !== 'AbortError') error.value = e.message || '处理失败';
  } finally {
    if (!cancelled) busy.value = false;
    activeJobId = '';
  }
}
</script>
