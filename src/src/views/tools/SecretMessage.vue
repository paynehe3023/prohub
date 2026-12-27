<template>
  <div class="theme-page max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="一次性加密密信" />
    <div class="liquid-glass p-5 sm:p-6 space-y-5">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconLockCheck class="w-4 h-4 text-ios-blue" /> 浏览器端加密 · 服务器只存密文 · 阅后即焚
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">一次性加密密信</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">
          把密码、密钥等秘密加密成一个链接发给对方：内容在你的浏览器里加密，解密钥匙只藏在链接的 # 后面、不经过服务器，对方点开看一次即销毁，聊天记录里不留明文。
        </p>
      </div>

      <!-- 收件模式 -->
      <template v-if="mode === 'receive'">
        <div v-if="receiveState === 'loading'" class="text-[0.875rem] text-zinc-400">正在确认密信状态…</div>

        <div v-else-if="receiveState === 'gone'" class="rounded-[16px] liquid-glass-inset p-5 space-y-3 text-center">
          <IconFlame class="w-10 h-10 mx-auto text-ios-orange" />
          <p class="text-white font-semibold">这封密信不存在、已被查看或已过期</p>
          <p class="text-[0.8125rem] text-zinc-400 leading-relaxed">一次性密信被查看后会立即从服务器删除，无法恢复。如需再看，请让发送者重新发一封。</p>
          <button type="button" class="px-5 min-h-[44px] rounded-full btn-ios btn-ios-primary font-semibold" @click="goCreate">我也要发密信</button>
        </div>

        <div v-else-if="receiveState === 'confirm'" class="rounded-[16px] liquid-glass-inset p-5 space-y-4">
          <p class="text-white font-semibold">有人给你发了一封加密密信</p>
          <ul class="text-[0.8125rem] text-zinc-400 leading-relaxed list-disc pl-5 space-y-1">
            <li v-if="meta.oneTime">这是一次性密信：<span class="text-ios-orange">点击查看后内容立即从服务器销毁</span>，刷新或关闭页面就再也看不到了，请先准备好保存位置。</li>
            <li v-else>这封密信在过期前可多次查看，过期后自动删除。</li>
            <li>过期时间：{{ formatTime(meta.expiresAt) }}</li>
            <li v-if="meta.hasPassword">这封密信设了口令，请输入发送者通过另一渠道告诉你的口令。<span v-if="meta.oneTime" class="text-ios-orange">注意：口令输错也会销毁密信，确认无误再点查看。</span></li>
          </ul>
          <input v-if="meta.hasPassword" v-model="receivePassword" type="password" autocomplete="off"
            class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none"
            placeholder="输入口令" @keydown.enter="claim" />
          <p v-if="error" class="text-[0.875rem] text-ios-red">{{ error }}</p>
          <button type="button" :disabled="busy || (meta.hasPassword && !receivePassword)" @click="claim"
            class="w-full px-6 py-3 rounded-[16px] btn-ios btn-ios-primary font-semibold disabled:opacity-40">
            {{ busy ? '解密中…' : meta.oneTime ? '点击查看（查看后即销毁）' : '点击查看' }}
          </button>
        </div>

        <div v-else-if="receiveState === 'revealed'" class="rounded-[16px] liquid-glass-inset p-5 space-y-4">
          <p class="text-white font-semibold flex items-center gap-2">
            <IconLockOpen class="w-5 h-5 text-ios-green" /> 密信内容
          </p>
          <template v-if="revealed.type === 'text'">
            <pre class="whitespace-pre-wrap break-all rounded-[14px] bg-black/30 p-4 text-[0.9375rem] text-zinc-100 font-mono">{{ revealed.text }}</pre>
            <button type="button" class="px-5 min-h-[44px] rounded-full bg-ios-blue text-white text-[0.875rem] font-medium active:scale-[0.97] transition" @click="copy(revealed.text)">
              {{ copied === 'ok' ? '已复制' : copied === 'fail' ? '复制失败，请手动选中复制' : '复制内容' }}
            </button>
          </template>
          <template v-else>
            <p class="text-[0.875rem] text-zinc-300">文件：<span class="font-mono">{{ revealed.name }}</span>（{{ formatSize(revealed.size) }}）</p>
            <button type="button" class="px-5 min-h-[44px] rounded-full bg-ios-blue text-white text-[0.875rem] font-medium active:scale-[0.97] transition" @click="downloadRevealed">
              下载文件
            </button>
            <p v-if="error" class="text-[0.875rem] text-ios-red">{{ error }}</p>
          </template>
          <p v-if="meta.oneTime" class="text-[0.8125rem] text-ios-orange">内容已从服务器删除，这个链接已失效。请立即把内容保存到安全的地方，不要刷新页面。</p>
          <p v-else class="text-[0.8125rem] text-zinc-500">过期前可通过原链接再次查看。</p>
          <button type="button" class="text-[0.875rem] text-ios-blue" @click="goCreate">我也要发密信 →</button>
        </div>
      </template>

      <!-- 创建模式 -->
      <template v-else>
        <div class="flex gap-2">
          <button type="button" class="px-4 min-h-[40px] rounded-full text-[0.875rem] font-medium transition"
            :class="tab === 'text' ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300'" @click="tab = 'text'">文本秘密</button>
          <button type="button" class="px-4 min-h-[40px] rounded-full text-[0.875rem] font-medium transition"
            :class="tab === 'file' ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300'" @click="tab = 'file'">小文件（≤2MB）</button>
        </div>

        <div v-if="tab === 'text'">
          <textarea v-model="text" rows="5" maxlength="70000"
            class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono text-[0.9375rem]"
            placeholder="输入要发送的秘密，如服务器密码、Wi-Fi 密码、密钥…（上限 64KB）"></textarea>
          <p class="mt-1 text-right text-[0.75rem] text-zinc-500">{{ textBytes }} / {{ SECRET_TEXT_LIMIT }} 字节</p>
        </div>
        <div v-else>
          <label class="flex flex-col items-center justify-center gap-2 rounded-[16px] liquid-glass-inset border border-dashed border-white/15 px-4 py-8 cursor-pointer text-center">
            <IconFileUpload class="w-8 h-8 text-zinc-400" />
            <span v-if="file" class="text-[0.875rem] text-zinc-100 font-mono break-all">{{ file.name }}（{{ formatSize(file.size) }}）</span>
            <span v-else class="text-[0.875rem] text-zinc-400">点击选择文件（上限 2MB），文件名也会加密</span>
            <input type="file" class="hidden" @change="onFile" />
          </label>
        </div>

        <div class="grid sm:grid-cols-2 gap-3">
          <label class="space-y-1.5">
            <span class="text-[0.8125rem] text-zinc-400">过期时间</span>
            <select v-model.number="expiresInSec" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white outline-none">
              <option :value="3600">1 小时后过期</option>
              <option :value="86400">1 天后过期</option>
              <option :value="604800">7 天后过期</option>
            </select>
          </label>
          <label class="space-y-1.5">
            <span class="text-[0.8125rem] text-zinc-400">口令（可选，另一渠道告诉对方）</span>
            <input v-model="password" type="password" autocomplete="new-password"
              class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none"
              placeholder="不设口令则谁有链接谁能看" />
          </label>
        </div>

        <label class="flex items-center gap-3 cursor-pointer select-none">
          <input v-model="oneTime" type="checkbox" class="w-5 h-5 accent-[#0a84ff]" />
          <span class="text-[0.875rem] text-zinc-200">一次性：对方查看后立即销毁（推荐）</span>
        </label>

        <div class="rounded-[16px] bg-ios-orange/10 border border-ios-orange/25 p-4 text-[0.8125rem] text-zinc-300 leading-relaxed space-y-1">
          <p>⚠️ 谁先点开谁看：链接在到达对方前被截获，截获者就能看（但你会发现链接已失效）。重要秘密建议设口令，并通过电话/当面等另一渠道告诉对方。</p>
          <p>服务器只存加密后的乱码，看不懂内容；但它防不了对方看完截图转发。</p>
          <p>本工具仅供合法用途，禁止传输违法违规内容。内容在浏览器端加密，运营者无法解密或审查；如收到违法举报，运营者有权删除相关密信并配合有关部门处理。</p>
        </div>

        <p v-if="error" class="text-[0.875rem] text-ios-red">{{ error }}</p>
        <button type="button" :disabled="busy || !canCreate" @click="create"
          class="w-full px-6 py-3 rounded-[16px] btn-ios btn-ios-primary font-semibold disabled:opacity-40">
          {{ busy ? '加密生成中…' : '加密并生成密信链接' }}
        </button>

        <div v-if="result" class="rounded-[16px] liquid-glass-inset p-4 space-y-4">
          <p class="text-[0.875rem] text-ios-green font-medium">密信已生成，{{ oneTimeSnapshot ? '对方查看后即销毁' : '过期前可多次查看' }}，{{ formatTime(result.expiresAt) }} 过期。</p>
          <div class="flex flex-wrap items-center gap-3">
            <span class="flex-1 min-w-0 break-all font-mono text-[0.8125rem] text-ios-blue">{{ result.link }}</span>
            <button type="button" class="px-4 py-2 min-h-[40px] rounded-full bg-ios-blue text-white text-[0.875rem] font-medium active:scale-[0.97] transition" @click="copy(result.link)">
              {{ copied === 'ok' ? '已复制' : copied === 'fail' ? '复制失败，请手动复制' : '复制链接' }}
            </button>
          </div>
          <div v-if="qrDataUrl" class="flex flex-wrap items-center gap-4">
            <img :src="qrDataUrl" alt="密信链接二维码" class="w-36 h-36 rounded-[14px] bg-white p-2" />
            <p class="flex-1 min-w-[160px] text-[0.8125rem] text-zinc-400 leading-relaxed">扫码即打开密信。注意：二维码和链接一样含解密钥匙，不要公开展示或截图外发。</p>
          </div>
          <div class="flex flex-wrap items-center gap-3">
            <button type="button" :disabled="destroying || destroyed" @click="destroy"
              class="px-4 min-h-[40px] rounded-full bg-ios-red/15 text-ios-red text-[0.875rem] font-medium disabled:opacity-40 active:scale-[0.97] transition">
              {{ destroyed ? '已销毁' : destroying ? '销毁中…' : '立即销毁这封密信' }}
            </button>
            <span class="text-[0.75rem] text-zinc-500">发错人时用它抢先销毁（仅本页面有效，关掉页面就不能远程销毁了）</span>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { IconLockCheck, IconLockOpen, IconFlame, IconFileUpload } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { apiConfig } from '../../config/api';
import { copyText } from '../../lib/clipboard-copy';
import { saveBlob } from '../../lib/download';
import QRCode from 'qrcode/lib/browser.js'; // 密信链接超 shim 容量，用真包
import {
  encryptSecretPackage,
  decryptSecretPackage,
  bytesToBase64,
  base64ToBytes,
  SECRET_TEXT_LIMIT,
  SECRET_FILE_LIMIT,
} from '../../lib/secret-message';

const params = new URLSearchParams(location.search);
const secretId = params.get('id') || '';
const linkKey = location.hash ? location.hash.slice(1) : '';
const mode = ref(secretId ? 'receive' : 'create');

// 创建
const tab = ref('text');
const text = ref('');
const file = ref(null);
const expiresInSec = ref(86400);
const password = ref('');
const oneTime = ref(true);
const oneTimeSnapshot = ref(true);
const result = ref(null);
const qrDataUrl = ref('');
const destroying = ref(false);
const destroyed = ref(false);

// 收件
const receiveState = ref('loading');
const meta = ref({ oneTime: true, hasPassword: false, expiresAt: 0 });
const receivePassword = ref('');
const revealed = ref(null);

const busy = ref(false);
const error = ref('');
const copied = ref('');
let copyTimer = null;
async function copy(t) {
  copied.value = (await copyText(t)) ? 'ok' : 'fail';
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => { copied.value = ''; }, 2000);
}

const textBytes = computed(() => new TextEncoder().encode(text.value).length);
const canCreate = computed(() => (tab.value === 'text'
  ? text.value.length > 0 && textBytes.value <= SECRET_TEXT_LIMIT
  : Boolean(file.value) && file.value.size <= SECRET_FILE_LIMIT));

function formatSize(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}
function formatTime(ts) {
  return new Date(ts).toLocaleString('zh-CN', { hour12: false });
}
function timeoutSignal(ms) {
  if (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) return AbortSignal.timeout(ms);
  const ctrl = new AbortController();
  setTimeout(() => ctrl.abort(), ms);
  return ctrl.signal;
}
async function api(path, options = {}) {
  const r = await fetch(`${apiConfig.baseURL}${path}`, { ...options, signal: timeoutSignal(20000) });
  const d = await r.json().catch(() => null);
  if (!d) throw new Error('服务器响应异常，请稍后重试');
  return { r, d };
}

function onFile(e) {
  error.value = '';
  const f = e.target.files?.[0] || null;
  if (f && f.size > SECRET_FILE_LIMIT) {
    file.value = null;
    error.value = `文件 ${formatSize(f.size)} 超过 2MB 上限，请压缩或拆分后再发`;
    e.target.value = '';
    return;
  }
  file.value = f;
}

async function create() {
  if (busy.value || !canCreate.value) return;
  busy.value = true; error.value = ''; result.value = null; qrDataUrl.value = ''; destroyed.value = false;
  try {
    let pkg;
    if (tab.value === 'text') {
      pkg = { type: 'text', text: text.value };
    } else {
      const buf = new Uint8Array(await file.value.arrayBuffer());
      pkg = { type: 'file', name: file.value.name, mime: file.value.type || 'application/octet-stream', data: bytesToBase64(buf) };
    }
    const enc = await encryptSecretPackage(pkg, password.value);
    const { r, d } = await api('/secret', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ciphertext: enc.ciphertext,
        iv: enc.iv,
        salt: enc.salt,
        iterations: enc.iterations,
        hasPassword: enc.hasPassword,
        oneTime: oneTime.value,
        expiresInSec: expiresInSec.value,
      }),
    });
    if (!r.ok || !d.ok) throw new Error(d.error || '生成失败，请稍后重试');
    oneTimeSnapshot.value = oneTime.value;
    const link = `${location.origin}/tools/secret-message?id=${d.id}#${enc.linkKey}`;
    result.value = { id: d.id, deleteToken: d.deleteToken, link, expiresAt: d.expiresAt };
    try {
      qrDataUrl.value = await QRCode.toDataURL(link, { width: 512, margin: 2, errorCorrectionLevel: 'M' });
    } catch (e) { qrDataUrl.value = ''; error.value = `密信已生成，但二维码生成失败（${e?.message || '未知错误'}），可直接复制链接使用`; }
    // 明文不留在输入框里
    text.value = '';
    password.value = '';
    file.value = null;
  } catch (e) {
    error.value = e?.name === 'TimeoutError' || e?.name === 'AbortError'
      ? '请求超时，密信可能未生成，请重试'
      : e.message || '生成失败，请稍后重试';
  } finally {
    busy.value = false;
  }
}

async function destroy() {
  if (!result.value || destroying.value || destroyed.value) return;
  if (!window.confirm('销毁后对方将无法查看，确定销毁？')) return;
  destroying.value = true; error.value = '';
  try {
    const { r, d } = await api(`/secret/${result.value.id}`, {
      method: 'DELETE',
      headers: { 'x-delete-token': result.value.deleteToken },
    });
    if (!r.ok || !d.ok) throw new Error(d.error || '销毁失败');
    destroyed.value = true;
  } catch (e) {
    error.value = e.message || '销毁失败，请重试';
  } finally {
    destroying.value = false;
  }
}

async function loadMeta() {
  try {
    const { r, d } = await api(`/secret/${encodeURIComponent(secretId)}/meta`);
    if (!r.ok || !d.ok) { receiveState.value = 'gone'; return; }
    meta.value = d;
    receiveState.value = 'confirm';
  } catch {
    error.value = '网络请求失败，请检查网络后刷新重试';
    receiveState.value = 'gone';
  }
}

async function claim() {
  if (busy.value) return;
  busy.value = true; error.value = '';
  try {
    const { r, d } = await api(`/secret/${encodeURIComponent(secretId)}/claim`, { method: 'POST' });
    if (!r.ok || !d.ok) { receiveState.value = 'gone'; return; }
    let pkg;
    try {
      pkg = await decryptSecretPackage(d, linkKey, receivePassword.value);
    } catch {
      if (d.oneTime) {
        // 一次性已领取即销毁，解密失败也无法恢复
        receiveState.value = 'gone';
        error.value = '';
        window.alert('解密失败（口令错误或链接不完整），这封一次性密信已被销毁，请让发送者重新发一封。');
      } else {
        error.value = '解密失败：口令错误或链接不完整，请确认后重试（非一次性密信未销毁）';
      }
      return;
    }
    if (pkg.type === 'file') pkg.size = base64ToBytes(pkg.data).length;
    revealed.value = pkg;
    receiveState.value = 'revealed';
  } catch (e) {
    error.value = e?.name === 'TimeoutError' || e?.name === 'AbortError'
      ? '请求超时，请检查网络后重试'
      : '网络请求失败，请检查网络后重试';
  } finally {
    busy.value = false;
  }
}

async function downloadRevealed() {
  error.value = '';
  try {
    const bytes = base64ToBytes(revealed.value.data);
    await saveBlob(new Blob([bytes], { type: revealed.value.mime || 'application/octet-stream' }), revealed.value.name || 'secret-file');
  } catch {
    error.value = '下载失败，请重试';
  }
}

function goCreate() {
  location.href = '/tools/secret-message';
}

onMounted(() => {
  if (mode.value === 'receive') {
    if (!linkKey) { receiveState.value = 'gone'; return; }
    loadMeta();
  }
});
</script>
