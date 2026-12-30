<template>
  <div class="breadcrumb-bar sticky top-[4.25rem] z-40 -mx-1 mb-3 flex flex-nowrap items-center gap-1 rounded-full px-1.5 py-1.5 liquid-glass sm:gap-3 sm:px-2" :style="barStyle">
    <div class="shrink-0"><BackButton /></div>
    <nav class="flex min-w-0 flex-1 items-center justify-center gap-1 sm:gap-1.5 text-[0.8125rem] tracking-[-0.01em] text-slate-700 dark:text-zinc-200 text-glass-sm">
      <router-link to="/" class="shrink-0 transition-colors hover:text-slate-950 dark:hover:text-white">首页</router-link>
      <IconChevronRight class="h-3.5 w-3.5 shrink-0" />
      <span class="min-w-0 truncate font-medium text-slate-900 dark:text-white">{{ label }}</span>
    </nav>
    <div class="flex shrink-0 items-center">
      <button type="button" class="flex items-center gap-1 rounded-full px-2 py-1 text-[0.8125rem] text-slate-700 transition hover:text-slate-950 dark:text-zinc-200 dark:hover:text-white sm:px-2.5" aria-label="反馈" title="反馈" @click="fbOpen = true">
        <IconMessageReport class="h-4 w-4 shrink-0" /><span class="hidden min-[400px]:inline">反馈</span>
      </button>
      <button type="button" class="flex items-center gap-1 rounded-full px-2 py-1 text-[0.8125rem] text-slate-700 transition hover:text-slate-950 dark:text-zinc-200 dark:hover:text-white sm:px-2.5" aria-label="分享" title="分享" @click="share">
        <IconShare2 class="h-4 w-4 shrink-0" /><span :class="shareTip ? 'whitespace-nowrap' : 'hidden min-[400px]:inline'">{{ shareTip || '分享' }}</span>
      </button>
    </div>
  </div>
  <Teleport to="body">
    <div v-if="fbOpen" class="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/30 p-4" @click.self="fbOpen = false">
      <div class="liquid-glass w-full max-w-md p-5 text-slate-900 dark:text-white">
        <h3 class="font-semibold">反馈「{{ label }}」</h3>
        <p class="mt-1 text-[0.8125rem] text-zinc-500">不好用、出错了、想要新功能，都可以写在这里。</p>
        <textarea v-model="fbMessage" rows="4" maxlength="1000" placeholder="具体说说…" class="mt-3 w-full rounded-xl border border-slate-200 bg-white/80 p-3 text-sm outline-none focus:border-ios-blue dark:border-slate-700 dark:bg-slate-900/80"></textarea>
        <input v-model="fbContact" maxlength="100" placeholder="联系方式（选填，方便回复你）" class="mt-2 w-full rounded-xl border border-slate-200 bg-white/80 p-3 text-sm outline-none focus:border-ios-blue dark:border-slate-700 dark:bg-slate-900/80" />
        <p v-if="fbTip" class="mt-2 text-[0.8125rem]" :class="fbOk ? 'text-ios-green' : 'text-red-500'">{{ fbTip }}</p>
        <div class="mt-4 flex justify-end gap-2">
          <button type="button" class="rounded-full px-4 py-2 text-sm text-zinc-500" @click="fbOpen = false">取消</button>
          <button type="button" :disabled="fbBusy || fbMessage.trim().length < 2" class="rounded-full bg-ios-blue px-5 py-2 text-sm font-semibold text-white disabled:opacity-40" @click="submitFeedback">{{ fbBusy ? '提交中…' : '提交' }}</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { IconChevronRight, IconShare2, IconMessageReport } from '@tabler/icons-vue';
import { ref } from 'vue';
import { copyText } from '../lib/clipboard-copy';
import BackButton from './BackButton.vue';
import { useHideOnScroll } from '../composables/useHideOnScroll';
const { progress } = useHideOnScroll({ idleTimeout: 0 });
import { computed } from 'vue';
const barStyle = computed(() => ({
  opacity: 1 - progress.value,
  transform: `translateY(${-progress.value * 160}%)`,
  pointerEvents: progress.value > 0.5 ? 'none' : 'auto',
}));
const props = defineProps<{ label: string }>();
const shareTip = ref('');
const fbOpen = ref(false); const fbMessage = ref(''); const fbContact = ref('');
const fbBusy = ref(false); const fbTip = ref(''); const fbOk = ref(false);
async function submitFeedback() {
  fbBusy.value = true; fbTip.value = '';
  try {
    const res = await fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: props.label, message: fbMessage.value.trim(), contact: fbContact.value.trim() }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) throw new Error(data.error || '提交失败，请稍后再试');
    fbOk.value = true; fbTip.value = '已收到，谢谢反馈！'; fbMessage.value = ''; fbContact.value = '';
    setTimeout(() => { fbOpen.value = false; fbTip.value = ''; }, 1200);
  } catch (e) { fbOk.value = false; fbTip.value = e.message; }
  finally { fbBusy.value = false; }
}
async function share() {
  const url = window.location.href;
  if (navigator.share) {
    try { await navigator.share({ title: document.title, text: props.label, url }); return; }
    catch (e) { if (e?.name === 'AbortError') return; }
  }
  shareTip.value = (await copyText(url)) ? '已复制链接' : '复制失败';
  setTimeout(() => { shareTip.value = ''; }, 2000);
}
</script>

