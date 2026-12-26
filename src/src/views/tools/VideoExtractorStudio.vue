<template>
  <div class="theme-page max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12">
    <BreadcrumbNav label="视频提取工作台" />

    <section class="liquid-glass p-5 sm:p-6 mb-5">
      <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
            <IconVideo class="w-4 h-4 text-ios-blue" />
            需上传服务器 · 不保留任何数据 · 实时进度
          </div>
          <h1 class="text-2xl sm:text-3xl font-bold text-white tracking-[-0.03em] text-glass">视频提取工作台</h1>
          <p class="mt-2 text-sm text-zinc-400 text-glass-sm">选择视频后可立即在本地预览，再按需提取字幕、转录文本与背景音乐。</p>
        </div>
        <button type="button" class="btn-ios btn-ios-glass" :disabled="!videoFile || processing" @click="reset()">清空工作台</button>
      </div>
    </section>

    <div class="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_380px] gap-5">
      <main class="space-y-5 min-w-0">
        <section class="liquid-glass p-4 sm:p-5">
          <div class="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-4 items-stretch">
            <div
              class="rounded-[20px] border border-dashed px-3 py-5 text-center transition-colors flex flex-col justify-center"
              :class="dragging ? 'border-ios-blue bg-ios-blue/10 text-white' : 'border-white/20 bg-black/10 text-zinc-400'"
              @dragover.prevent="dragging = true"
              @dragleave.prevent="dragging = false"
              @drop.prevent="onDrop"
            >
              <IconUpload class="w-7 h-7 mx-auto mb-2 text-ios-blue" />
              <p class="text-sm text-white text-glass">拖拽视频到这里</p>
              <p class="text-xs text-zinc-500 mt-2">支持 MP4、MOV、WEBM、MKV，单文件上限 2GB；长视频处理较久</p>
              <label class="btn-ios btn-ios-primary inline-flex self-center mt-3 cursor-pointer text-xs">
                <IconUpload class="w-4 h-4" />选择视频
                <input type="file" class="hidden" accept="video/*,.mkv" @change="onFileChange" />
              </label>
            </div>

            <div v-if="videoFile" class="rounded-[18px] liquid-glass-inset p-3 sm:p-4 min-w-0">
              <div class="flex items-center gap-3 mb-3">
                <div class="w-10 h-10 rounded-xl bg-ios-blue/20 flex items-center justify-center shrink-0"><IconVideo class="w-5 h-5 text-ios-blue" /></div>
                <div class="min-w-0 flex-1"><p class="text-sm text-white truncate">{{ videoFile.name }}</p><p class="text-xs text-zinc-500 mt-1">{{ formatBytes(videoFile.size) }} · {{ videoMeta }}</p></div>
                <button type="button" class="text-zinc-500 hover:text-white min-w-[40px] min-h-[40px] flex items-center justify-center" aria-label="移除视频" :disabled="processing" @click="reset()"><IconX class="w-5 h-5" /></button>
              </div>
              <video v-if="videoUrl" :src="videoUrl" controls preload="metadata" playsinline class="w-full h-[240px] sm:h-[300px] lg:h-[360px] rounded-[14px] bg-black object-contain" @loadedmetadata="onMetadata" @error="onPreviewError" />
              <p v-if="previewError" class="mt-2 text-xs text-ios-red">当前浏览器不支持该视频编码，但仍可上传处理。</p>
            </div>

            <div v-else class="rounded-[18px] liquid-glass-inset min-h-[240px] flex items-center justify-center text-xs text-zinc-600">
              上传视频后将在这里立即预览
            </div>
          </div>
        </section>

        <section class="liquid-glass p-4 sm:p-5 space-y-4">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div><h2 class="text-base font-semibold text-white text-glass">提取任务</h2><p class="text-xs text-zinc-500 mt-1">可同时勾选多个输出，完成后在右侧下载。</p></div>
            <button type="button" class="text-xs text-ios-blue hover:underline min-h-[40px] px-2" :disabled="processing" @click="toggleAll">{{ allSelected ? '取消全选' : '全选任务' }}</button>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label v-for="task in tasks" :key="task.id" class="rounded-[16px] p-4 cursor-pointer transition-all" :class="selectedTasks.includes(task.id) ? 'bg-ios-blue/15 ring-1 ring-ios-blue/60' : 'liquid-glass-inset hover:bg-white/10'">
              <input v-model="selectedTasks" type="checkbox" :value="task.id" class="sr-only" :disabled="processing" />
              <div class="flex items-start gap-3"><span class="w-8 h-8 rounded-lg flex items-center justify-center" :class="selectedTasks.includes(task.id) ? 'bg-ios-blue text-white' : 'bg-white/10 text-zinc-400'"><component :is="task.icon" class="w-4 h-4" /></span><span><span class="block text-sm text-white">{{ task.label }}</span><span class="block text-xs text-zinc-500 mt-1 leading-relaxed">{{ task.description }}</span></span></div>
            </label>
          </div>
          <div class="flex flex-wrap items-center gap-3">
            <button type="button" class="btn-ios btn-ios-primary" :disabled="!videoFile || !selectedTasks.length || processing" @click="startExtraction"><IconUpload v-if="!processing" class="w-4 h-4" /><IconLoader2 v-else class="w-4 h-4 animate-spin" />{{ processing ? `处理中 ${progress}%` : '开始提取' }}</button>
            <button v-if="processing" type="button" class="btn-ios btn-ios-glass" @click="cancelExtraction">取消处理</button>
            <span v-if="statusMessage" class="text-xs text-zinc-400">{{ statusMessage }}</span>
          </div>
        </section>

        <section class="liquid-glass p-4 sm:p-5">
          <div class="flex items-center justify-between mb-3"><div><h2 class="text-base font-semibold text-white text-glass">SSE 实时进度日志</h2><p class="text-xs text-zinc-500 mt-1">服务端事件连接状态：<span :class="sseState === 'connected' ? 'text-ios-green' : 'text-zinc-400'">{{ sseStateLabel }}</span></p></div><button type="button" class="text-xs text-zinc-400 hover:text-white min-h-[40px] px-2" @click="logs = []">清空日志</button></div>
          <div ref="logPanel" class="rounded-[16px] liquid-glass-inset p-3 h-48 overflow-y-auto font-mono text-[0.6875rem] space-y-1.5"><p v-if="!logs.length" class="text-zinc-600">等待任务开始…</p><p v-for="(log, index) in logs" :key="index" :class="log.type === 'error' ? 'text-ios-red' : log.type === 'success' ? 'text-ios-green' : 'text-zinc-400'"><span class="text-zinc-600 mr-2">{{ log.time }}</span>{{ log.message }}</p></div>
        </section>
      </main>

      <aside class="space-y-5">
        <section class="liquid-glass p-4 sm:p-5 space-y-3">
          <div class="flex items-center justify-between"><h2 class="text-base font-semibold text-white text-glass">提取结果</h2><span class="text-xs text-zinc-500">{{ resultCount }} 项</span></div>
          <div v-if="!resultCount" class="rounded-[16px] border border-dashed border-white/15 p-8 text-center text-xs text-zinc-500">完成任务后，结果会显示在这里</div>
          <article v-for="result in results" :key="result.id" class="rounded-[16px] liquid-glass-inset p-3 space-y-2">
            <div class="flex items-center gap-2"><span class="w-7 h-7 rounded-lg bg-ios-blue/15 text-ios-blue flex items-center justify-center"><component :is="iconFor(result.kind)" class="w-4 h-4" /></span><div class="min-w-0 flex-1"><p class="text-sm text-white">{{ result.title }}</p><p class="text-[0.6875rem] text-zinc-500">{{ result.meta }}</p></div><span class="text-[0.6875rem] text-ios-green">已完成</span></div>
            <div v-if="result.kind === 'bgm' || result.kind === 'bgm_separation'" class="rounded-xl bg-black/15 p-3 space-y-2">
              <p class="text-sm text-white truncate">{{ displayTrackTitle(result.track) }}</p>
              <p v-if="result.track?.artist || result.track?.artist_zh" class="text-xs text-zinc-400">作者：{{ result.track.artist_zh || result.track.artist }}</p>
              <p v-if="result.track?.album" class="text-xs text-zinc-500">专辑：{{ result.track.album }}</p>
              <p v-if="result.track?.status === 'matched' && !result.track?.title_zh" class="text-[0.6875rem] text-zinc-500">未获取到官方中文名称，显示原始识别名称。</p>
              <div v-if="result.segments?.length" class="space-y-1.5">
                <p class="text-[0.6875rem] text-zinc-500">分段识别（{{ result.segments.length }} 段）</p>
                <div v-for="(seg, i) in result.segments" :key="i" class="flex items-center gap-2 text-xs">
                  <span class="shrink-0 rounded bg-black/20 px-1.5 py-0.5 font-mono text-[0.625rem] text-zinc-400">{{ fmtTime(seg.start) }}–{{ fmtTime(seg.end) }}</span>
                  <a v-if="seg.status === 'matched' && seg.source_url" :href="seg.source_url" target="_blank" rel="noreferrer" class="min-w-0 truncate text-ios-blue">{{ seg.title_zh || seg.title }}<span v-if="seg.artist_zh || seg.artist" class="text-zinc-500"> · {{ seg.artist_zh || seg.artist }}</span></a>
                  <span v-else-if="seg.status === 'matched'" class="min-w-0 truncate text-zinc-200">{{ seg.title_zh || seg.title }}</span>
                  <span v-else class="text-zinc-500">未识别出音乐</span>
                  <button v-if="seg.file?.url" type="button" class="ml-auto shrink-0 rounded-lg border border-ios-blue/50 bg-ios-blue/10 px-3 min-h-[40px] text-[0.75rem] text-ios-blue" @click="downloadSegment(seg)">下载本段</button>
                </div>
              </div>
              <div class="flex flex-wrap gap-2 text-xs">
                <a v-if="result.sourceUrl" :href="result.sourceUrl" target="_blank" rel="noreferrer" class="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 min-h-[40px] text-xs transition-colors" :class="sourceButtonClass(result.track)"><span class="w-5 h-5 rounded-full flex items-center justify-center text-[0.65rem] font-bold" :class="sourceIconClass(result.track)">{{ sourceIcon(result.track) }}</span>{{ displayTrackSource(result.track) }}</a>
              </div>
            </div>
            <pre v-if="result.content" class="max-h-28 overflow-y-auto whitespace-pre-wrap break-words text-xs text-zinc-300 leading-relaxed">{{ result.content }}</pre>
            <p v-else-if="result.kind === 'transcript'" class="text-xs text-ios-orange">未识别到语音（可能是无声、纯音乐或音量过低），没有可下载的转录文本。</p>
            <p v-else-if="result.kind === 'subtitle'" class="text-xs text-ios-orange">未识别到硬字幕，没有可下载的字幕文件。</p>
            <div class="flex gap-2"><button v-if="result.url || result.content" type="button" class="inline-flex items-center gap-1.5 rounded-xl border border-ios-blue/50 bg-ios-blue/10 text-ios-blue px-3 py-2 min-h-[40px] text-xs transition-colors hover:bg-ios-blue/20" @click="downloadResult(result)"><IconDownload class="w-3.5 h-3.5 text-ios-blue" />下载</button><button v-if="result.content" type="button" class="rounded-xl liquid-glass-inset text-zinc-300 px-3 py-2 min-h-[40px] text-xs hover:text-white" @click="copyResult(result)"><IconCopy class="w-3.5 h-3.5 inline mr-1" />{{ copiedId === result.id ? '已复制' : copiedId === result.id + ':fail' ? '复制失败，请手动选中' : '复制' }}</button></div>
          </article>
        </section>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { copyText } from '../../lib/clipboard-copy';
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import { IconCopy, IconDownload, IconFileText, IconLoader2, IconUpload, IconVideo, IconX } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { saveBlob } from '../../lib/download';

type TaskId = 'subtitle' | 'transcript' | 'bgm' | 'bgm_separation';
type ResultKind = TaskId;
interface SegmentInfo { start: number; end: number; status?: string; title?: string; title_zh?: string; artist?: string; artist_zh?: string; source_url?: string; file?: { filename?: string; url?: string } }
interface Task { id: TaskId; label: string; description: string; icon: unknown }
interface LogEntry { time: string; message: string; type?: 'info' | 'success' | 'error' }
interface TrackInfo { title?: string; title_zh?: string; artist?: string; artist_zh?: string; album?: string; source?: 'netease' | 'qq' | 'shazam'; source_url?: string; status?: string }
interface ExtractionResult { id: string; kind: ResultKind; title: string; meta: string; content: string; url?: string; filename?: string; track?: TrackInfo; sourceUrl?: string; segments?: SegmentInfo[] }
interface WorkerResult { kind?: ResultKind; type?: ResultKind; title?: string; content?: string; text?: string; data?: string; url?: string; meta?: string; filename?: string; format?: string; audio?: { url?: string; filename?: string; format?: string }; segments?: SegmentInfo[]; srt?: string; subtitle?: WorkerResult | string; subtitles?: WorkerResult; transcript?: WorkerResult; bgm?: WorkerResult; bgm_separation?: WorkerResult; identification?: TrackInfo; track?: TrackInfo; source_url?: string }
interface WorkerEvent { type?: string; progress?: number; message?: string; task?: TaskId; done?: boolean; status?: string; result?: WorkerResult | WorkerResult[]; results?: WorkerResult[]; output?: WorkerResult | WorkerResult[]; subtitle_srt?: string; srt?: string; transcript?: string; bgm_segments?: unknown[] }

const tasks: Task[] = [
  { id: 'subtitle', label: '字幕提取', description: '识别并导出 SRT 字幕文件', icon: IconFileText },
  { id: 'transcript', label: '语音转录', description: '生成纯文本转录稿', icon: IconFileText },
  { id: 'bgm', label: 'BGM 提取', description: '识别背景音乐并分段下载 MP3', icon: IconVideo },
  { id: 'bgm_separation', label: '人声/BGM 分离', description: '使用 Demucs 分离人声与背景音乐', icon: IconVideo },
];
const videoFile = ref<File | null>(null);
const videoUrl = ref('');
const videoMeta = ref('等待读取时长');
const previewError = ref(false);
const dragging = ref(false);
const selectedTasks = ref<TaskId[]>([]);
const results = ref<ExtractionResult[]>([]);
const logs = ref<LogEntry[]>([]);
const processing = ref(false);
const progress = ref(0);
const statusMessage = ref('');
const workerUrl = ref('/video-worker');
const sseState = ref<'idle' | 'connected' | 'closed'>('idle');
let eventSource: EventSource | null = null;
let activeJobId = '';
let reconnectTimer: number | null = null;
let cancelRequested = false;
let uploadCtrl: AbortController | null = null;
let recoverFails = 0;
let finished = false;
const copiedId = ref('');

const allSelected = computed(() => selectedTasks.value.length === tasks.length);
const resultCount = computed(() => results.value.length);
const sseStateLabel = computed(() => ({ idle: '未连接', connected: '已连接', closed: '已断开' }[sseState.value]));

function formatBytes(bytes: number) { if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'; if (bytes < 1024) return `${bytes} B`; if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`; if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`; return `${(bytes / 1024 ** 3).toFixed(2)} GB`; }
function stamp() { return new Date().toLocaleTimeString('zh-CN', { hour12: false }); }
function addLog(message: string, type: LogEntry['type'] = 'info') { logs.value.push({ time: stamp(), message, type }); if (logs.value.length > 200) logs.value.splice(0, logs.value.length - 200); nextTick(() => { const panel = document.querySelector('.font-mono'); if (panel) panel.scrollTop = panel.scrollHeight; }); }
function acceptFile(file?: File) { if (processing.value) { statusMessage.value = '处理中不能换文件，请先取消处理'; return; } if (file && file.size === 0) { statusMessage.value = '这个文件是空的（0 字节），请确认选对了文件'; return; } if (!file || (!file.type.startsWith('video/') && !/\.(mkv|mov|mp4|webm)$/i.test(file.name))) { statusMessage.value = '请选择有效的视频文件'; return; } if (file.size > 2 * 1024 * 1024 * 1024) { statusMessage.value = `文件 ${(file.size / 1024 ** 3).toFixed(1)}GB 超过 2GB 上限，请先压缩或截取片段`; return; } if (videoUrl.value) URL.revokeObjectURL(videoUrl.value); videoFile.value = file; videoUrl.value = URL.createObjectURL(file); previewError.value = false; videoMeta.value = '正在读取元数据'; results.value = []; logs.value = []; statusMessage.value = ''; }
function onFileChange(event: Event) { acceptFile((event.target as HTMLInputElement).files?.[0]); }
function onDrop(event: DragEvent) { dragging.value = false; acceptFile(event.dataTransfer?.files?.[0]); }
function onMetadata(event: Event) { const video = event.target as HTMLVideoElement; if (!Number.isFinite(video.duration)) { videoMeta.value = '无法读取时长，但仍可上传处理'; return; } if (video.duration > 7200) statusMessage.value = '视频超过 2 小时，处理会很久，建议截取片段后再提取'; videoMeta.value = `${Math.floor(video.duration / 60)}:${String(Math.floor(video.duration % 60)).padStart(2, '0')} · ${video.videoWidth} × ${video.videoHeight}`; }
function onPreviewError() { previewError.value = true; videoMeta.value = '无法预览当前视频编码'; }
function toggleAll() { if (processing.value) return; selectedTasks.value = allSelected.value ? [] : tasks.map(task => task.id); }
async function downloadSegment(seg: SegmentInfo) {
  if (!seg.file?.url) return;
  try {
    const resp = await fetch(resolveWorkerUrl(seg.file.url));
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const blob = await resp.blob();
    if (!blob.size) throw new Error('empty');
    await saveBlob(blob, seg.file.filename || 'segment.mp3');
  } catch { statusMessage.value = '本段下载失败，请重试'; }
}
function fmtTime(sec: number) { if (!Number.isFinite(sec) || sec < 0) return '0:00'; const m = Math.floor(sec / 60); const s = Math.floor(sec % 60); return `${m}:${String(s).padStart(2, '0')}`; }
function iconFor(kind: ResultKind) { return kind === 'bgm' || kind === 'bgm_separation' ? IconVideo : IconFileText; }
function displayTrackTitle(track?: TrackInfo) { return track?.title_zh || track?.title || '暂未识别歌曲名称'; }
function displayTrackSource(track?: TrackInfo) { return track?.source === 'netease' ? '网易云音乐' : track?.source === 'qq' ? 'QQ音乐' : track?.source === 'shazam' ? 'Shazam' : '歌曲源'; }
function sourceIcon(track?: TrackInfo) { return track?.source === 'netease' ? '网' : track?.source === 'qq' ? 'Q' : 'S'; }
function sourceIconClass(track?: TrackInfo) { return track?.source === 'netease' ? 'bg-red-500 text-white' : track?.source === 'qq' ? 'bg-green-500 text-white' : 'bg-ios-blue text-white'; }
function sourceButtonClass(track?: TrackInfo) { return track?.source === 'netease' ? 'border-red-500/50 bg-red-500/10 text-red-200 hover:bg-red-500/20' : track?.source === 'qq' ? 'border-green-500/50 bg-green-500/10 text-green-200 hover:bg-green-500/20' : 'border-ios-blue/50 bg-ios-blue/10 text-ios-blue hover:bg-ios-blue/20'; }

function startExtraction() { if (!videoFile.value || !selectedTasks.value.length || processing.value) return; cancelRequested = false; finished = false; recoverFails = 0; copiedId.value = ''; processing.value = true; progress.value = 0; results.value = []; addLog(`已载入「${videoFile.value.name}」，准备处理 ${selectedTasks.value.length} 项任务`); void createJob(); }
async function createJob() {
  try {
    const file = videoFile.value as File;
    uploadCtrl = new AbortController();
    const signal = uploadCtrl.signal;
    const sessionResponse = await fetch('/video-upload/sessions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ filename: file.name, size: file.size, type: file.type }), signal });
    const session = await sessionResponse.json().catch(() => ({})) as { upload_id?: string; chunk_size?: number; error?: string };
    if (!sessionResponse.ok) throw new Error(session.error || `上传会话 HTTP ${sessionResponse.status}`);
    if (!session.upload_id || !session.chunk_size || session.chunk_size <= 0) throw new Error('服务端返回的上传会话异常，请重试');
    const chunkSize = session.chunk_size;
    const total = Math.ceil(file.size / chunkSize);
    for (let index = 0; index < total; index += 1) {
      const start = index * chunkSize;
      const chunk = file.slice(start, Math.min(file.size, start + chunkSize));
      addLog(`正在上传分片 ${index + 1}/${total}…`);
      const response = await fetch(`/video-upload/sessions/${encodeURIComponent(session.upload_id)}/chunks/${index}`, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream', 'X-Chunk-Start': String(start), 'X-Chunk-Length': String(chunk.size) }, body: chunk, signal });
      if (cancelRequested) return;
      if (!response.ok) throw new Error(`分片 ${index + 1} HTTP ${response.status}`);
      progress.value = Math.floor(((index + 1) / total) * 45);
    }
    addLog('视频上传完成，正在创建处理任务…');
    const completeResponse = await fetch(`/video-upload/sessions/${encodeURIComponent(session.upload_id)}/complete`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tasks: selectedTasks.value }), signal });
    const job = await completeResponse.json().catch(() => ({})) as { id?: string; job_id?: string; jobId?: string; error?: string };
    if (!completeResponse.ok) throw new Error(job.error || `任务创建 HTTP ${completeResponse.status}`);
    activeJobId = job.id || job.job_id || job.jobId || '';
    if (!activeJobId) throw new Error('服务端未返回任务 ID');
    if (cancelRequested) { void fetch(`${workerUrl.value.replace(/\/$/, '')}/jobs/${encodeURIComponent(activeJobId)}`, { method: 'DELETE' }).catch(() => {}); return; }
    connectSse(`${workerUrl.value.replace(/\/$/, '')}/jobs/${encodeURIComponent(activeJobId)}/events`);
  } catch (error) { if (cancelRequested) return; processing.value = false; statusMessage.value = '任务提交失败'; addLog(`任务提交失败：${error instanceof Error ? error.message : '未知错误'}`, 'error'); }
}
function connectSse(endpoint: string) {
  sseState.value = 'connected'; addLog('正在连接 SSE 进度流…'); eventSource?.close(); eventSource = new EventSource(endpoint);
  const handleSseMessage = (event: MessageEvent) => { try { handleWorkerEvent(JSON.parse(event.data) as WorkerEvent); } catch { addLog(event.data); } };
  eventSource.addEventListener('progress', handleSseMessage);
  eventSource.onerror = () => { if (!processing.value || !activeJobId) return; eventSource?.close(); eventSource = null; sseState.value = 'closed'; addLog('SSE 暂时断开，正在查询任务状态…'); void recoverJob(endpoint); };
}
async function recoverJob(endpoint: string) {
  try {
    const response = await fetch(`${workerUrl.value.replace(/\/$/, '')}/jobs/${encodeURIComponent(activeJobId)}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    recoverFails = 0;
    const job = await response.json() as { status?: string; progress?: number; result?: WorkerResult | WorkerResult[]; error?: string };
    handleWorkerEvent({ progress: job.progress, result: job.result, status: job.status, message: job.status === 'processing' ? '任务仍在后台处理中…' : undefined });
    if (job.status === 'failed') { processing.value = false; statusMessage.value = job.error || 'Worker 处理失败'; addLog(`Worker 处理失败：${job.error || '未知错误'}`, 'error'); return; }
    if (job.status === 'completed') { finishExtraction(); return; }
    reconnectTimer = window.setTimeout(() => connectSse(endpoint), 1000);
  } catch (error) { addLog(`任务状态查询失败：${error instanceof Error ? error.message : '未知错误'}`, 'error'); if (++recoverFails >= 30) { processing.value = false; sseState.value = 'closed'; statusMessage.value = '多次查询任务状态失败，任务可能已丢失，请重新提取'; return; } reconnectTimer = window.setTimeout(() => recoverJob(endpoint), 2000); }
}
function handleWorkerEvent(data: WorkerEvent) { if (data.type === 'heartbeat') return; progress.value = Math.min(100, Math.max(progress.value, data.progress ?? progress.value)); if (data.message) addLog(data.message); const incoming = data.results || data.result || data.output; if (incoming) applyWorkerResults(incoming); if (data.subtitle_srt || data.srt) applyWorkerResults({ kind: 'subtitle', content: data.subtitle_srt || data.srt }); if (data.transcript) applyWorkerResults({ kind: 'transcript', content: data.transcript }); if (data.bgm_segments) applyWorkerResults({ kind: 'bgm', title: '背景音乐', meta: '音频片段', segments: data.bgm_segments as SegmentInfo[] }); if (data.done || ['completed', 'complete', 'finished', 'success'].includes((data.status || '').toLowerCase())) finishExtraction(); }
function formatWorkerContent(kind: ResultKind, item: WorkerResult) { if (kind === 'subtitle') return item.srt || item.content || item.text || ''; if (kind === 'transcript') return item.text || item.content || ''; return item.content || item.text || ''; }
function applyWorkerResults(incoming: WorkerResult | WorkerResult[]) {
  const source = Array.isArray(incoming) ? incoming : [incoming];
  const asResult = (value: WorkerResult | string | undefined, kind: ResultKind): WorkerResult | null => !value ? null : typeof value === 'string' ? { kind, content: value, text: value, srt: kind === 'subtitle' ? value : undefined } : { ...value, kind };
  const items = source.flatMap(item => {
    const keyed = item && typeof item === 'object' && ('subtitle' in item || 'subtitles' in item || 'transcript' in item || 'bgm' in item || 'bgm_separation' in item);
    if (!keyed) return [item];
    const kinds = selectedTasks.value.length ? selectedTasks.value : (['subtitle', 'transcript', 'bgm', 'bgm_separation'] as TaskId[]).filter(k => (k === 'subtitle' ? item.subtitle || item.subtitles : item[k]));
    return kinds.map(kind => asResult((kind === 'subtitle' ? item.subtitle || item.subtitles : item[kind]) ?? { content: '' }, kind)).filter(Boolean) as WorkerResult[];
  });
  const mapped = items.map((item, index) => { const kind = item.kind || item.type || selectedTasks.value[index] || 'transcript'; const audio = item.audio; const identification = item.identification || item.track; return { id: `${kind}-${Date.now()}-${index}`, kind, title: item.title || ({ subtitle: '字幕文件', transcript: '转录文本', bgm: '背景音乐', bgm_separation: '人声/BGM 分离' }[kind]), meta: item.meta || (kind === 'bgm' || kind === 'bgm_separation' ? `${audio?.format?.toUpperCase() || 'MP3'} · 音频与识别结果` : kind === 'subtitle' ? 'SRT · UTF-8' : 'TXT · UTF-8'), content: formatWorkerContent(kind, item), url: audio?.url || item.url, filename: audio?.filename || item.filename, track: identification, segments: item.segments, sourceUrl: item.source_url || identification?.source_url }; });
  results.value = [...results.value.filter(result => !mapped.some(item => item.kind === result.kind)), ...mapped];
}
function cancelExtraction() {
  cancelRequested = true;
  uploadCtrl?.abort();
  eventSource?.close(); eventSource = null;
  if (reconnectTimer) window.clearTimeout(reconnectTimer);
  reconnectTimer = null;
  if (activeJobId) void fetch(`${workerUrl.value.replace(/\/$/, '')}/jobs/${encodeURIComponent(activeJobId)}`, { method: 'DELETE' }).catch(() => {});
  activeJobId = '';
  processing.value = false;
  sseState.value = 'closed';
  statusMessage.value = '已取消。已请求服务端删除任务；若服务端仍在处理，会自动清理，不影响再次提取。';
  addLog('用户已取消处理', 'error');
}
function finishExtraction() { if (finished) return; finished = true; eventSource?.close(); eventSource = null; activeJobId = ''; sseState.value = 'closed'; processing.value = false; progress.value = 100; const emptyText = results.value.find(r => (r.kind === 'transcript' || r.kind === 'subtitle') && !r.content);
  statusMessage.value = !results.value.length ? '任务结束但没有返回任何结果，请重试' : emptyText ? (emptyText.kind === 'transcript' ? '已完成，但未识别到语音' : '已完成，但未识别到硬字幕') : `已完成 ${results.value.length} 项提取`; addLog('全部任务完成，可下载或复制结果', 'success'); }
function resolveWorkerUrl(url: string) { return url.startsWith('http') ? url : `${workerUrl.value.replace(/\/$/, '')}/${url.replace(/^\//, '')}`; }
function safeFilename(value: string) { return value.replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, ' ').trim() || '未命名'; }
async function downloadResult(result: ExtractionResult) { const extension = result.kind === 'subtitle' ? 'srt' : result.kind === 'bgm' || result.kind === 'bgm_separation' ? 'mp3' : 'txt'; if (result.url) { const name = result.kind === 'bgm' || result.kind === 'bgm_separation' ? `${safeFilename(displayTrackTitle(result.track))}_${safeFilename(result.track?.artist || '未知作者')}.${extension}` : result.filename || `${result.kind}.${extension}`; try { const resp = await fetch(resolveWorkerUrl(result.url)); if (!resp.ok) throw new Error(`HTTP ${resp.status}`); const blob = await resp.blob(); if (!blob.size) throw new Error('empty'); await saveBlob(blob, name); } catch { statusMessage.value = '下载失败，请重试'; } return; } if (result.kind === 'bgm' || result.kind === 'bgm_separation') { statusMessage.value = 'BGM 音频地址不可用，请检查 Worker 输出'; return; } const blob = new Blob([result.content], { type: 'text/plain;charset=utf-8' }); try { await saveBlob(blob, `${videoFile.value?.name.replace(/\.[^.]+$/, '') || 'video'}-${result.kind}.${extension}`); } catch { statusMessage.value = '下载失败，请重试'; } }
async function copyResult(result: ExtractionResult) { const ok = await copyText(result.content); copiedId.value = ok ? result.id : `${result.id}:fail`; statusMessage.value = ok ? '结果已复制到剪贴板' : '复制失败，请手动选中复制'; }
function reset(force = false) { if (processing.value && !force) { statusMessage.value = '处理中不能清空，请先取消处理'; return; } eventSource?.close(); eventSource = null; if (reconnectTimer) window.clearTimeout(reconnectTimer); reconnectTimer = null; activeJobId = ''; if (videoUrl.value) URL.revokeObjectURL(videoUrl.value); videoFile.value = null; videoUrl.value = ''; videoMeta.value = '等待读取时长'; previewError.value = false; results.value = []; logs.value = []; progress.value = 0; processing.value = false; statusMessage.value = ''; sseState.value = 'idle'; }
onBeforeUnmount(() => { if (processing.value) cancelExtraction(); reset(true); });
</script>
