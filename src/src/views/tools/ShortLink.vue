<template>
  <div class="theme-page max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="短链接生成" />
    <div class="liquid-glass p-5 sm:p-6 space-y-5">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconLink class="w-4 h-4 text-ios-blue" /> 永久有效 · 不过期
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">短链接生成</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">把长链接缩成 prohub.paynehe.me/s/xxxxxxx，适合分享、印刷和发朋友圈。</p>
      </div>

      <div class="flex flex-col sm:flex-row gap-2.5">
        <input v-model="input" class="flex-1 px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none"
          placeholder="粘贴要缩短的链接 https://…" @keydown.enter="create" />
        <button type="button" :disabled="busy || !input.trim()" @click="create"
          class="px-6 py-3 rounded-[16px] btn-ios btn-ios-primary font-semibold disabled:opacity-40 transition-all shrink-0">
          {{ busy ? '生成中…' : '生成短链' }}
        </button>
      </div>
      <p v-if="error" class="text-[0.875rem] text-ios-red">{{ error }}</p>

      <div v-if="result" class="rounded-[16px] liquid-glass-inset p-4 flex flex-wrap items-center gap-3">
        <a :href="result" target="_blank" rel="noopener" class="flex-1 min-w-0 break-all font-mono text-ios-blue">{{ result }}</a>
        <button type="button" class="px-4 py-2 rounded-full bg-ios-blue text-white text-[0.875rem] font-medium active:scale-[0.97] transition" @click="copy(result)">
          {{ copied ? '已复制' : '复制' }}
        </button>
      </div>

      <div v-if="history.length" class="space-y-2">
        <p class="text-[0.8125rem] font-medium text-zinc-300">我生成的（保存在本浏览器）</p>
        <ul class="space-y-1.5">
          <li v-for="h in history" :key="h.short" class="flex items-center gap-3 px-4 py-2.5 rounded-[14px] liquid-glass-inset">
            <a :href="h.short" target="_blank" rel="noopener" class="font-mono text-[0.875rem] text-ios-blue shrink-0">{{ h.short.replace(/^https?:\/\//, '') }}</a>
            <span class="flex-1 min-w-0 truncate text-[0.8125rem] text-zinc-500">{{ h.long }}</span>
            <button type="button" class="text-zinc-400 hover:text-white shrink-0" @click="copy(h.short)" aria-label="复制"><IconCopy class="w-4 h-4" /></button>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { IconLink, IconCopy } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { apiConfig } from '../../config/api';

const input = ref('');
const busy = ref(false);
const error = ref('');
const result = ref('');
const copied = ref(false);
const KEY = 'prohub-short-history';
const history = ref((() => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } })());

async function copy(t) {
  try { await navigator.clipboard.writeText(t); } catch {}
  copied.value = true;
  setTimeout(() => { copied.value = false; }, 1500);
}

async function create() {
  busy.value = true; error.value = ''; result.value = '';
  try {
    const r = await fetch(`${apiConfig.baseURL}/short`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: input.value.trim() }),
    });
    const d = await r.json();
    if (!r.ok || !d.ok) throw new Error(d.error || '生成失败');
    result.value = `${location.origin}${d.path}`;
    history.value = [{ short: result.value, long: input.value.trim() }, ...history.value].slice(0, 20);
    try { localStorage.setItem(KEY, JSON.stringify(history.value)); } catch {}
  } catch (e) {
    error.value = e.message || '网络请求失败';
  } finally {
    busy.value = false;
  }
}
</script>
