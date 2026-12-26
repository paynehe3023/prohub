<template>
  <div class="theme-page max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="音视频转换" />
    <div class="liquid-glass p-5 sm:p-6 space-y-5">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconTransform class="w-4 h-4 text-ios-blue" /> 服务器转码 · 处理完自动删除
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">音视频转换</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">视频转 GIF、视频压缩、音频格式互转。文件上传服务器转码，完成后自动清理。</p>
      </div>

      <div class="flex flex-wrap gap-2">
        <button v-for="t in tasks" :key="t.key" type="button" @click="selectTask(t.key)"
          class="px-4 py-2 rounded-full text-[0.875rem] font-medium transition-all"
          :class="task === t.key ? 'bg-ios-blue text-white shadow-md shadow-ios-blue/20' : 'liquid-glass-inset text-zinc-300 hover:text-white'">
          {{ t.label }}
        </button>
      </div>
      <p class="text-[0.8125rem] text-zinc-500">{{ currentTask.hint }}</p>
      <div v-if="task === 'gif'" class="flex flex-wrap items-center gap-3 text-[0.8125rem] text-zinc-300">
        <label class="flex items-center gap-2">宽度
          <select v-model.number="gifWidth" class="liquid-glass-inset rounded-lg px-2 py-1.5 bg-transparent">
            <option :value="320">320px（小）</option><option :value="480">480px（默认）</option><option :value="640">640px（大）</option>
          </select>
        </label>
        <label class="flex items-center gap-2">帧率
          <select v-model.number="gifFps" class="liquid-glass-inset rounded-lg px-2 py-1.5 bg-transparent">
            <option :value="8">8fps</option><option :value="12">12fps（默认）</option><option :value="15">15fps</option>
          </select>
        </label>
      </div>
      <p class="text-[0.75rem] text-zinc-500">单文件上限 2GB；GIF 只取前 30 秒。文件越大上传和转码越久。</p>

      <label class="block border-2 border-dashed border-white/15 hover:border-ios-blue/50 rounded-[20px] p-8 text-center cursor-pointer transition-colors">
        <input type="file" class="hidden" :accept="currentTask.accept" @change="onFile" />
        <IconUpload class="w-8 h-8 mx-auto text-zinc-400 mb-2" />
        <span class="text-[0.875rem] text-zinc-300">{{ file ? `${file.name}（${fmtSize(file.size)}）` : '点击选择文件' }}</span>
      </label>

      <div v-if="busy" class="space-y-2">
        <div class="h-2.5 rounded-full bg-white/10 overflow-hidden">
          <div class="h-full bg-ios-blue rounded-full transition-all" :style="{ width: progress + '%' }"></div>
        </div>
        <p class="text-[0.8125rem] text-zinc-400">{{ stageText }} {{ progress }}%</p>
      </div>
      <p v-if="error" class="text-[0.875rem] text-ios-red">{{ error }}
        <button v-if="file && !busy" type="button" class="ml-2 underline" @click="run">重试</button>
      </p>

      <div v-if="result" class="rounded-[16px] liquid-glass-inset p-4 space-y-3">
        <img v-if="task === 'gif'" :src="result.url" class="max-w-full max-h-72 mx-auto rounded-[12px]" alt="GIF 预览" />
        <video v-else-if="task === 'compress'" :src="result.url" controls class="w-full max-h-72 rounded-[12px] bg-black"></video>
        <audio v-else :src="result.url" controls class="w-full"></audio>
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
        {{ busy ? '处理中…' : '开始转换' }}
      </button>
      <button v-if="busy" type="button" @click="cancelRun"
        class="ml-2 px-6 py-3 rounded-[16px] liquid-glass-inset text-zinc-200 font-semibold active:scale-[0.97] transition-all">
        取消
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { IconTransform, IconUpload } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { saveBlob } from '../../lib/download';

const tasks = [
  { key: 'gif', label: '视频转 GIF', accept: 'video/*,.mkv,.avi,.mov,.m4v,.webm', hint: '取前 30 秒，宽度/帧率可调，适合做表情动图。' },
  { key: 'compress', label: '视频压缩', accept: 'video/*,.mkv,.avi,.mov,.m4v,.webm', hint: 'H.264 压缩至最高 720p，体积优先，适合微信发送。' },
  { key: 'audio_mp3', label: '转 MP3', accept: 'audio/*,video/*,.mkv,.avi,.mov,.m4v,.webm,.mp3,.wav,.m4a,.ogg,.flac', hint: '从音频或视频中提取/转换为 MP3。' },
  { key: 'audio_wav', label: '转 WAV', accept: 'audio/*,video/*,.mkv,.avi,.mov,.m4v,.webm,.mp3,.wav,.m4a,.ogg,.flac', hint: '无损 WAV，体积较大。' },
  { key: 'audio_m4a', label: '转 M4A', accept: 'audio/*,video/*,.mkv,.avi,.mov,.m4v,.webm,.mp3,.wav,.m4a,.ogg,.flac', hint: 'AAC 编码，苹果设备友好。' },
  { key: 'audio_ogg', label: '转 OGG', accept: 'audio/*,video/*,.mkv,.avi,.mov,.m4v,.webm,.mp3,.wav,.m4a,.ogg,.flac', hint: 'Vorbis 编码。' },
  { key: 'audio_flac', label: '转 FLAC', accept: 'audio/*,video/*,.mkv,.avi,.mov,.m4v,.webm,.mp3,.wav,.m4a,.ogg,.flac', hint: '无损 FLAC。' },
];
const task = ref('gif');
const currentTask = computed(() => tasks.find((t) => t.key === task.value));
const file = ref(null);
const busy = ref(false);
const progress = ref(0);
const stageText = ref('');
const error = ref('');
const result = ref(null);
const saving = ref(false);
const gifWidth = ref(480);
const gifFps = ref(12);
let abortCtrl = null;
let activeJobId = '';
let cancelled = false;
const MAX_FILE_BYTES = 2 * 1024 * 1024 * 1024;
function selectTask(key) {
  if (task.value === key) return;
  task.value = key;
  result.value = null;
  error.value = '';
}
function cancelRun() {
  cancelled = true;
  abortCtrl?.abort();
  if (activeJobId) fetch(`/video-worker/jobs/${encodeURIComponent(activeJobId)}`, { method: 'DELETE' }).catch(() => {});
  busy.value = false;
  stageText.value = '';
  error.value = '已取消。服务端任务可能仍会跑完并自动清理，不影响再次转换。';
}
async function saveResult() {
  if (!result.value || saving.value) return;
  saving.value = true;
  try {
    const resp = await fetch(result.value.url);
    if (!resp.ok) throw new Error(`文件已过期或不存在（${resp.status}），请重新转换`);
    const blob = await resp.blob();
    await saveBlob(blob, result.value.filename);
  } catch (e) {
    error.value = e.message || '保存失败，请重试';
  } finally {
    saving.value = false;
  }
}
const fmtSize = (n) => n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

function onFile(e) {
  const f = e.target.files[0] || null;
  e.target.value = '';
  result.value = null;
  error.value = '';
  if (f && f.size > MAX_FILE_BYTES) {
    file.value = null;
    error.value = `文件 ${fmtSize(f.size)} 超过 2GB 上限，请先压缩或截取片段再转换`;
    return;
  }
  file.value = f;
  if (f) probeDuration(f);
}
function probeDuration(f) {
  const url = URL.createObjectURL(f);
  const el = document.createElement(f.type.startsWith('audio/') ? 'audio' : 'video');
  el.preload = 'metadata';
  el.onloadedmetadata = () => {
    URL.revokeObjectURL(url);
    const d = el.duration;
    if (!Number.isFinite(d)) return;
    const mins = Math.round(d / 60);
    if (task.value === 'gif' && d > 30) error.value = `视频时长约 ${mins} 分钟，GIF 只取前 30 秒`;
    else if (d > 1800) error.value = `时长约 ${mins} 分钟，上传和转码会比较久，请保持页面打开`;
  };
  el.onerror = () => URL.revokeObjectURL(url);
  el.src = url;
}

async function run() {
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
    const session = await sessionRes.json();
    if (!sessionRes.ok) throw new Error(session.error || '创建上传会话失败');
    const chunkSize = session.chunk_size;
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
      body: JSON.stringify({ tasks: [task.value], options: task.value === 'gif' ? { gif_width: gifWidth.value, gif_fps: gifFps.value } : {} }), signal,
    });
    const job = await completeRes.json();
    if (!completeRes.ok) throw new Error(job.error || '任务提交失败');
    activeJobId = job.id;
    // 轮询任务：10 分钟超时，连续查询失败 5 次判定任务丢失
    const deadline = Date.now() + 10 * 60 * 1000;
    let pollFails = 0;
    for (;;) {
      if (cancelled) return;
      if (Date.now() > deadline) throw new Error('转码超过 10 分钟仍未完成，可能文件过大或服务繁忙，请稍后重试或换小文件');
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
      if (j.status === 'completed') {
        const out = j.result?.[task.value]?.audio;
        if (!out?.url) throw new Error('转码完成但没有输出文件');
        result.value = { ...out, url: `/video-worker${out.url}` };
        progress.value = 100;
        stageText.value = '完成';
        break;
      }
      if (j.status === 'failed') throw new Error(j.error || '转码失败');
    }
  } catch (e) {
    if (!cancelled && e.name !== 'AbortError') error.value = e.message || '转换失败';
  } finally {
    if (!cancelled) busy.value = false;
    activeJobId = '';
  }
}
</script>
