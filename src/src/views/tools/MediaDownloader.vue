<template>
  <div class="theme-page max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="社交平台无水印解析" />

    <!-- 输入区 -->
    <div class="liquid-glass p-5 mb-6">
      <div class="mb-4">
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconLink class="w-4 h-4 text-ios-blue" /> 小红书 / 抖音 / 微博 · 无水印原图与视频
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">社交平台无水印解析</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">粘贴小红书、抖音、微博分享链接，提取无水印原图、视频与文案。</p>
      </div>
      <label class="block text-[0.8125rem] font-medium text-zinc-200 mb-2.5 tracking-[-0.01em] text-glass">粘贴分享链接</label>
      <div class="flex flex-col sm:flex-row gap-2.5">
        <input ref="inputRef" v-model="inputUrl" @keyup.enter="handleParse"
          placeholder="粘贴小红书/抖音/微博分享链接..."
          class="flex-1 px-4 py-3 liquid-glass-inset text-white placeholder:text-zinc-500 text-[0.9375rem] tracking-[-0.01em] focus:ring-2 focus:ring-ios-blue/30 outline-none transition-all" />
        <button type="button" @click="pasteFromClipboard"
          class="shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 rounded-[16px] liquid-glass-inset text-zinc-200 text-[0.875rem] font-medium hover:text-white active:scale-[0.97] transition-all">
          <IconClipboardText class="w-4 h-4" /> 粘贴
        </button>
        <button v-if="inputUrl" type="button" @click="clearInput" aria-label="清空输入"
          class="shrink-0 inline-flex items-center justify-center min-w-[40px] min-h-[40px] px-3 rounded-[16px] liquid-glass-inset text-zinc-300 hover:text-white active:scale-[0.97] transition-all">
          <IconX class="w-4 h-4" /> 清空
        </button>
        <button @click="handleParse" :disabled="loading || !inputUrl.trim()"
          class="shrink-0 btn-ios btn-ios-primary min-h-[40px] disabled:opacity-30 disabled:cursor-not-allowed disabled:scale-100">
          <IconLoader2 v-if="loading" class="w-4 h-4 animate-spin" />
          <IconSearch v-else class="w-4 h-4" /> {{ loading ? '解析中' : '解析' }}
        </button>
      </div>
      <p v-if="downloadError && !result" class="mt-3 text-[0.8125rem] text-ios-red">{{ downloadError }}</p>
      <div class="flex items-center gap-2 mt-3">
        <span class="text-[0.6875rem] text-zinc-500 text-glass-sm">支持：</span>
        <span class="text-[0.6875rem] px-2 py-0.5 rounded-full bg-ios-red/20 text-ios-red font-medium">小红书</span>
        <span class="text-[0.6875rem] px-2 py-0.5 rounded-full bg-ios-blue/20 text-ios-blue font-medium">抖音</span>
        <span class="text-[0.6875rem] px-2 py-0.5 rounded-full bg-ios-orange/20 text-ios-orange font-medium">微博</span>
      </div>
      <p class="mt-3 text-[0.75rem] text-zinc-500 leading-relaxed">仅供个人学习与备份自己发布的内容，请勿用于商业用途或转载他人作品；解析结果的版权归原作者与平台所有。如涉及侵权，请通过页脚联系方式通知站长，将及时处理。</p>
    </div>

    <div v-if="error" class="mb-6 p-4 rounded-[20px] bg-ios-red/20 border border-ios-red/30 text-[0.875rem] text-ios-red text-glass-sm">
      <p>{{ error }}</p>
      <p class="mt-1 text-[0.8125rem] opacity-80">平台规则可能已变更。把这条链接反馈给站长，有助于尽快修复。</p>
      <button @click="reportFailure" :disabled="reported || reporting"
        class="mt-2.5 min-h-[40px] px-3.5 py-1.5 rounded-full bg-ios-red/25 hover:bg-ios-red/35 text-[0.8125rem] font-medium transition disabled:opacity-60">
        {{ reported ? '已反馈，感谢' : reporting ? '反馈中…' : '反馈这条链接' }}
      </button>
      <p v-if="reportError" class="mt-2 text-[0.8125rem]">{{ reportError }}</p>
    </div>

    <div v-if="result" class="space-y-4">

      <!-- 无水印状态徽章（醒目，便于用户/测试一眼确认） -->
      <div
        class="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[0.75rem] font-semibold shadow-sm backdrop-blur-md"
        :class="result.noWatermark
          ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
          : 'border-ios-orange/50 bg-ios-orange/15 text-ios-orange'"
      >
        <IconShieldCheck v-if="result.noWatermark" class="w-4 h-4" />
        <IconAlertTriangle v-else class="w-4 h-4" />
        {{ result.noWatermark ? '已检测：无水印版本' : '提示：当前返回仍含水印痕迹，建议在 App 内手动保存' }}
      </div>

      <!-- 一键下载全部（右上角醒目按钮） -->
      <div class="flex justify-end">
        <button v-if="allDownloads.length > 0" @click="downloadAll" :disabled="downloading"
          class="inline-flex items-center gap-2 px-4 py-2.5 rounded-[16px] btn-ios btn-ios-primary shadow-lg shadow-ios-blue/25 disabled:opacity-40 disabled:scale-100 transition-all">
          <IconLoader2 v-if="downloading" class="w-4 h-4 animate-spin" />
          <IconDownload v-else class="w-4 h-4" />
          {{ downloading ? '下载中...' : '一键下载全部 (' + allDownloads.length + ')' }}
        </button>
        <!-- Toast -->
        <span v-if="toast" class="ml-3 px-3 py-1.5 rounded-full liquid-glass-inset text-[0.75rem] text-ios-green text-glass-sm self-center">{{ toast }}</span>
        <span v-if="downloadError" class="ml-3 px-3 py-1.5 rounded-full bg-ios-red/15 border border-ios-red/30 text-[0.75rem] text-ios-red self-center">{{ downloadError }}</span>
      </div>

      <!-- 视频卡片 -->
      <div v-if="result.type === 'video' && (result.cover || result.video)" class="liquid-glass overflow-hidden">
        <div class="relative bg-black/20">
          <video v-if="result.video && !videoFailed" :src="proxyVideo(result.video)" :poster="result.cover ? proxyImage(result.cover) : ''"
            controls preload="metadata" playsinline class="w-full max-h-[420px] object-contain mx-auto bg-black" @error="videoFailed = true">
            您的浏览器不支持视频播放
          </video>
          <img v-else-if="result.cover && !failedImages.has(result.cover)" :src="proxyImage(result.cover)" referrerpolicy="no-referrer"
            class="w-full max-h-72 object-contain mx-auto" @error="onImgError(result.cover)" />
          <div v-else-if="result.cover" class="flex items-center justify-center h-40 text-zinc-500 text-sm px-4 text-center">封面加载失败，可直接点下载按钮保存视频</div>
          <div v-else class="flex items-center justify-center h-40 text-zinc-500 text-sm">封面加载中...</div>
          <button v-if="result.video" @click="downloadSingle(result.video, 'video')"
            class="absolute bottom-3 right-3 min-h-[40px] px-4 rounded-[16px] bg-ios-blue text-white text-[0.875rem] font-semibold hover:bg-ios-blue/90 shadow-lg shadow-ios-blue/25 transition-all active:scale-[0.97] flex items-center gap-1.5 text-glass-sm">
            <IconDownload class="w-4 h-4" /> 下载无水印视频
          </button>
        </div>
        <div class="flex items-center gap-2 px-4 py-3">
          <IconVideo class="w-4 h-4 text-ios-blue" />
          <span class="text-[0.8125rem] text-zinc-400 text-glass-sm">视频作品</span>
        </div>
      </div>

      <!-- 图片卡片 -->
      <div v-if="result.images?.length" class="liquid-glass overflow-hidden">
        <div class="grid gap-0.5" :class="result.images.length > 1 ? 'grid-cols-2' : 'grid-cols-1'">
          <div v-for="(imgUrl, idx) in result.images" :key="idx" class="relative bg-black/20">
            <img v-if="!failedImages.has(imgUrl)" :src="proxyImage(imgUrl)" referrerpolicy="no-referrer"
              class="w-full max-h-56 object-contain mx-auto" loading="lazy" @error="onImgError(imgUrl)" />
            <div v-else class="flex items-center justify-center min-h-[160px] text-zinc-500 text-sm px-4 text-center">图片加载失败<br />可点「原图」重试下载</div>
            <button @click="downloadSingle(imgUrl, 'image')"
              class="absolute top-2 right-2 min-h-[40px] px-3.5 rounded-[12px] bg-black/50 text-white text-[0.8125rem] font-medium hover:bg-black/70 backdrop-blur-md transition active:scale-[0.96] flex items-center gap-1 text-glass-sm">
              <IconDownload class="w-4 h-4" /> 原图
            </button>
          </div>
        </div>
      </div>

      <!-- 文案卡片 -->
      <div class="liquid-glass p-5">
        <div class="flex items-start justify-between gap-3">
          <div class="flex-1 min-w-0">
            <p v-if="result.author" class="text-[0.8125rem] text-ios-blue font-medium mb-1 text-glass-sm">@{{ result.author }}</p>
            <h3 v-if="cleanDisplayText(result.title) && !(result.platform === 'douyin' && result.hasSharedCaption)" class="text-lg font-bold text-white leading-snug tracking-[-0.022em] text-glass">{{ cleanDisplayText(result.title) }}</h3>
            <p v-if="cleanDisplayText(result.description) && cleanDisplayText(result.description) !== cleanDisplayText(result.title)"
              class="mt-2 break-words text-[0.875rem] text-zinc-300 leading-relaxed whitespace-pre-wrap tracking-[-0.01em] text-glass-sm">{{ cleanDisplayText(result.description) }}</p>
          </div>
          <button @click="copyText(buildCopyText())"
            class="shrink-0 flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-[14px] liquid-glass-inset text-zinc-400 text-[0.75rem] hover:text-white active:scale-[0.96] transition-all text-glass-sm"
            :class="{ 'text-ios-green border-ios-green/30 bg-ios-green/10': copied==='ok' }">
            <IconCheck v-if="copied==='ok'" class="w-3.5 h-3.5" />
            <IconCopy v-else class="w-3.5 h-3.5" /> {{ copied==='ok' ? '已复制' : copied==='fail' ? '复制失败，请手动复制' : '复制文案' }}
          </button>
        </div>
        <div v-if="allDownloads.length > 1" class="mt-4 flex flex-wrap gap-2">
          <button v-for="(d, idx) in allDownloads" :key="idx" @click="downloadSingle(d.url, d.type)"
            class="inline-flex items-center gap-1 min-h-[40px] px-3.5 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 hover:text-white hover:border-white/30 transition-all active:scale-[0.97] text-glass-sm">
            <IconPhoto v-if="d.type === 'image'" class="w-3 h-3" />
            <IconVideo v-else class="w-3 h-3" /> {{ d.label }}
          </button>
        </div>
      </div>

      <p class="text-center text-[0.75rem] text-zinc-500 tracking-[-0.01em] text-glass-sm">
        来自{{ platformLabel }} · 数据由 proHub 解析提供 · 仅供学习交流使用
      </p>
    </div>

    <div v-if="!result && !error && !loading" class="text-center py-16">
      <div class="w-14 h-14 mx-auto mb-3 rounded-[18px] liquid-glass flex items-center justify-center">
        <IconLink class="w-7 h-7 text-white/20" />
      </div>
      <p class="text-[0.875rem] text-zinc-500 text-glass-sm">粘贴小红书、抖音、微博分享链接，开始解析</p>
    </div>
  </div>
</template>

<script setup>
import { copyText as copyTextShared } from '../../lib/clipboard-copy';
import { ref, computed, nextTick } from 'vue';
import { useHead } from '@vueuse/head';
import { IconChevronRight, IconSearch, IconLoader2, IconDownload, IconPhoto, IconVideo, IconCopy, IconCheck, IconLink, IconShieldCheck, IconAlertTriangle, IconClipboardText, IconX } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { apiConfig } from '../../config/api';
import { saveBlob } from '../../lib/download';

useHead({ title: '社交平台无水印解析下载 - proHub' });
const inputRef = ref(null), inputUrl = ref(''), loading = ref(false), error = ref(''), result = ref(null), copied = ref(''), downloading = ref(false), toast = ref(''), downloadError = ref('');
const failedImages = ref(new Set());
const platformLabel = computed(() => ({ xiaohongshu:'小红书', douyin:'抖音', weibo:'微博', unknown:'网页' }[result.value?.platform] || '网页'));
const VERSION_NOTICE_PATTERN = /版本过低[，,]\s*升级后可展示全部信息/g;
function cleanDisplayText(value) {
  return String(value || '').replace(VERSION_NOTICE_PATTERN, '').replace(/\n{3,}/g, '\n\n').trim();
}
const allDownloads = computed(() => {
  const r = result.value; if (!r) return [];
  const l = [];
  if (r.video) l.push({ type:'video', url:r.video, label:'无水印视频' });
  (r.images||[]).forEach((u,i) => l.push({ type:'image', url:u, label:`图片${i+1}` }));
  (r.media||[]).forEach((m,i) => { if(!l.find(x=>x.url===m.url)) l.push({ type:m.type, url:m.url, label:`${m.type==='image'?'图片':m.type==='audio'?'音频':'视频'}${i+1}` }); });
  return l;
});
const PROXY_DOMAINS = ['sinaimg.cn','weibocdn.com','weibo.com','xhscdn.com','pstatp.com','douyinpic.com','douyincdn.com','douyinvod.com','ixigua.com','bytedance.com','zjcdn.com','bytecdn.com','douyinstatic.com'];
function proxyImage(url) { if(!url) return ''; if(PROXY_DOMAINS.some(d=>url.includes(d))) return `${apiConfig.baseURL}/proxy-image?url=${encodeURIComponent(url)}`; return url; }
function proxyVideo(url) {
  if (!url) return '';
  if (url.startsWith(`${apiConfig.baseURL}/proxy-video`)) return url;
  if (/^https?:\/\//i.test(url)) return `${apiConfig.baseURL}/proxy-video?url=${encodeURIComponent(url)}`;
  return url;
}
function buildCopyText() { if(!result.value) return ''; const title=cleanDisplayText(result.value.title), description=cleanDisplayText(result.value.description); const p=[]; if(title) p.push(title); if(description&&description!==title) p.push(description); return p.join('\n\n'); }
async function reportFailure() {
  if (reported.value || reporting.value) return;
  reporting.value = true;
  reportError.value = '';
  try {
    const resp = await fetch(`${apiConfig.baseURL}/feedback`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'Bug 提交', content: `去水印解析失败：${inputUrl.value.trim()}（错误：${error.value}）`.slice(0, 500) }),
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    reported.value = true;
  } catch {
    reportError.value = '反馈没发出去，请检查网络后重试';
  } finally {
    reporting.value = false;
  }
}
async function copyText(t) { copied.value = (await copyTextShared(t)) ? 'ok' : 'fail'; clearTimeout(copyTimer); copyTimer = setTimeout(()=>{copied.value='';},2000); }
function onImgError(url) { failedImages.value = new Set(failedImages.value).add(url); }
async function pasteFromClipboard() {
  downloadError.value = '';
  try {
    const text = await navigator.clipboard.readText();
    if (!text.trim()) { downloadError.value = '剪贴板是空的，请手动粘贴链接'; return; }
    inputUrl.value = text.trim();
    inputRef.value?.focus();
  } catch {
    downloadError.value = '浏览器不允许读取剪贴板，请长按输入框手动粘贴';
    inputRef.value?.focus();
  }
}
function clearInput() {
  parseCtrl?.abort(); // 清空时取消在途解析，避免结果在清空后又冒出来
  inputUrl.value = ''; result.value = null; error.value = ''; toast.value = ''; downloadError.value = '';
  copied.value = ''; reported.value = false; reportError.value = ''; videoFailed.value = false;
  failedImages.value = new Set();
  inputRef.value?.focus();
}
const videoFailed = ref(false);
const reported = ref(false);
const reporting = ref(false);
const reportError = ref('');
let parseCtrl = null;
let parseTimedOut = false;
let copyTimer = null;

function inferMediaType(rawUrl) {
  return /\.(mp4|m4v|mov|webm|m3u8)(?:$|[?#])/i.test(rawUrl || '') ? 'video' : 'image';
}

function extensionFromResponse(response, blob, rawUrl, type) {
  const contentType = (response.headers.get('content-type') || blob.type || '').toLowerCase();
  if (contentType.includes('audio/mpeg')) return '.mp3';
  if (contentType.includes('audio/mp4') || contentType.includes('m4a')) return '.m4a';
  if (contentType.includes('audio/ogg')) return '.ogg';
  if (contentType.includes('audio/wav') || contentType.includes('audio/x-wav')) return '.wav';
  if (contentType.includes('webm')) return '.webm';
  if (contentType.includes('quicktime') || contentType.includes('x-m4v')) return '.mov';
  if (contentType.includes('video') || contentType.includes('mp4')) return '.mp4';
  if (contentType.includes('png')) return '.png';
  if (contentType.includes('webp')) return '.webp';
  if (contentType.includes('gif')) return '.gif';
  if (contentType.includes('avif')) return '.avif';
  if (type === 'video') return '.mp4';
  const urlExtension = (rawUrl || '').match(/\.(png|jpe?g|webp|gif|avif)(?:$|[?#])/i);
  return urlExtension ? `.${urlExtension[1].toLowerCase().replace('jpeg', 'jpg')}` : '.jpg';
}

function triggerBlobDownload(blob, filename) {
  // 统一保存逻辑：移动端优先系统分享面板（图片/视频可"保存到相册"），桌面直接下载
  void saveBlob(blob, filename);
}

function assertMediaBlob(resp, blob) {
  const ct = (resp.headers.get('content-type') || blob.type || '').toLowerCase();
  if (!blob.size) throw new Error('下载到的文件是空的');
  if (ct.includes('text/html') || ct.includes('application/json')) throw new Error('服务器返回的不是媒体文件（链接可能已过期）');
}
// 统一下载逻辑：按媒体类型选择代理 → fetch blob → 触发浏览器下载
async function downloadSingle(rawUrl, type = inferMediaType(rawUrl)) {
  if (downloading.value) return;
  downloading.value = true;
  const url = type === 'video' ? proxyVideo(rawUrl) : proxyImage(rawUrl);
  try {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`下载失败（HTTP ${resp.status}）`);
    const blob = await resp.blob();
    assertMediaBlob(resp, blob);
    const ext = extensionFromResponse(resp, blob, rawUrl, type);
    triggerBlobDownload(blob, `prohub_download_${Date.now()}${ext}`);
  } catch (e) {
    // 不打开原始链接冒充成功：明确报错，用户可重试
    downloadError.value = `下载失败：${e.message || '网络错误'}，请重试`;
    setTimeout(() => { downloadError.value = ''; }, 5000);
  } finally {
    downloading.value = false;
  }
}
async function handleParse() {
  const u = inputUrl.value.trim(); if(!u || loading.value) return;
  error.value=''; result.value=null; loading.value=true; reported.value=false; reportError.value=''; downloadError.value=''; failedImages.value = new Set();
  parseCtrl = new AbortController();
  parseTimedOut = false;
  const timer = setTimeout(() => { parseTimedOut = true; parseCtrl.abort(); }, 60000);
  try {
    const r = await fetch(`${apiConfig.baseURL}${apiConfig.endpoints.parse}`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({url:u}), signal: parseCtrl.signal });
    const d = await r.json().catch(() => null);
    if(!d) throw new Error(`解析服务返回异常（HTTP ${r.status}），请稍后重试`);
    if(!r.ok || !d.success) throw new Error(d.error||`解析失败（HTTP ${r.status}）`);
    const hasMedia = Boolean(d.video) || (d.images||[]).some(Boolean) || (d.media||[]).some((m) => m && m.url);
    if(!hasMedia) throw new Error('解析到了页面但没拿到图片/视频，平台可能改了规则，请反馈这条链接');
    videoFailed.value = false;
    result.value = d;
    await nextTick(); window.scrollTo({ top:300, behavior:'smooth' });
  } catch(e) {
    if (e.name === 'AbortError') { if (parseTimedOut) error.value = '解析超过 60 秒没返回，平台可能限流，请稍后重试'; }
    else error.value = e.message||'网络请求失败';
  }
  finally { clearTimeout(timer); loading.value=false; }
}
async function downloadAll() {
  if (downloading.value) return;
  const items = allDownloads.value;
  if (!items.length) return;
  if (items.length === 1) { await downloadSingle(items[0].url, items[0].type); return; }
  downloading.value = true;
  toast.value = '';
  downloadError.value = '';
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  const usedNames = new Set();
  let done = 0, failed = 0;
  try {
    for (const item of items) {
      const url = item.type === 'video' ? proxyVideo(item.url) : proxyImage(item.url);
      try {
        const resp = await fetch(url);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const blob = await resp.blob();
        assertMediaBlob(resp, blob);
        const ext = extensionFromResponse(resp, blob, item.url, item.type);
        let name = `${item.label || 'download'}${ext}`;
        let n = 2;
        while (usedNames.has(name)) name = `${item.label || 'download'}-${n++}${ext}`;
        usedNames.add(name);
        zip.file(name, blob);
        done++;
      } catch {
        failed++;
      }
    }
    if (!done) {
      downloadError.value = '全部下载失败，请检查网络后重试，或逐个下载';
      return;
    }
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    await saveBlob(zipBlob, `prohub_download_${Date.now()}.zip`);
    toast.value = failed ? `已打包 ${done} 个文件，${failed} 个失败未包含` : `已打包 ${done} 个文件为 ZIP`;
    setTimeout(() => { toast.value = ''; }, 4000);
  } catch (e) {
    downloadError.value = '打包下载失败，请重试';
  } finally {
    downloading.value = false;
  }
}
</script>






