<template>
  <div class="theme-page">
  <section class="relative pt-6 pb-7 md:pt-8 md:pb-8">
    <div class="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-[1]">
      <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full liquid-glass-inset text-[0.8125rem] font-medium hero-text-soft mb-4 md:mb-4 tracking-[-0.01em]">
        <IconSparkles class="w-3.5 h-3.5 text-ios-blue" /> {{ t('heroBadge') }}
      </div>
      <h1 class="text-[2rem] md:text-5xl lg:text-6xl font-extrabold hero-text leading-[1.05] tracking-[-0.03em]">
        {{ t('heroTitleA') }}<span class="text-ios-blue">{{ t('heroTitleB') }}</span>
      </h1>
      <p class="mt-3 md:mt-4 text-[0.9375rem] md:text-lg font-medium hero-text-soft leading-relaxed tracking-[-0.01em] max-w-xl mx-auto">
        {{ t('heroSub') }}<br/>
        {{ t('heroSub2') }}
      </p>

      <div class="mt-5 flex items-center justify-center gap-3">
        <button
          type="button"
          @click="openAbout"
          class="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition-all hover:bg-blue-500 active:scale-95"
        >
          {{ t('about') }}
        </button>
        <a href="https://github.com/paynehe3023/prohub" target="_blank" rel="noopener" class="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-black/25 px-5 py-3 text-sm font-semibold hero-text backdrop-blur-md transition-colors hover:bg-black/40">
          <IconBrandGithub class="w-4 h-4" /> GitHub
        </a>
        <PwaInstall />
      </div>
      <div class="mt-5 flex flex-nowrap items-center justify-start sm:justify-center gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
        <span class="shrink-0 inline-flex items-center gap-1 text-[0.8125rem] font-semibold text-amber-400"><IconFlame class="w-4 h-4" />{{ t('hot') }}</span>
        <router-link v-for="tool in hotTools" :key="tool.id" :to="tool.route" @click="rememberTool(tool.id)"
          class="shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-full bg-white/90 text-slate-900 text-[0.8125rem] font-semibold shadow-sm active:scale-[0.96] transition">
          {{ tool.short }}
        </router-link>
      </div>
    </div>
  </section>

  <section id="tools" class="home-tools max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 relative z-[1] scroll-mt-16 sm:scroll-mt-20">
    <div v-if="recentTools.length" :class="{ invisible: activeCategory !== 'all' }" class="flex flex-nowrap items-center gap-2 mb-4 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
      <span class="shrink-0 text-[0.8125rem] font-medium hero-text-soft">{{ t('recent') }}</span>
      <router-link v-for="tool in recentTools" :key="tool.id" :to="tool.route" @click="rememberTool(tool.id)"
        class="shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-full liquid-glass-inset text-[0.8125rem] font-medium text-slate-700 dark:text-zinc-200 active:scale-[0.96] transition text-glass-sm">
        {{ tool.title }}
      </router-link>
    </div>
    <div class="flex flex-wrap items-center gap-2 mb-4 text-[0.8125rem]">
      <button type="button" class="px-3.5 py-1.5 rounded-full liquid-glass-inset font-medium text-slate-700 dark:text-zinc-200" @click="showSync = !showSync">收藏/最近跨设备同步</button>
      <template v-if="showSync">
        <button type="button" class="px-3.5 py-1.5 rounded-full bg-ios-blue text-white font-semibold" @click="createSyncCode">生成同步码</button>
        <span v-if="syncCode" class="font-mono font-bold tracking-widest">{{ syncCode }}</span>
        <input v-model="syncInput" maxlength="8" placeholder="输入8位同步码" class="w-32 px-3 py-1.5 rounded-full liquid-glass-inset uppercase outline-none" />
        <button type="button" class="px-3.5 py-1.5 rounded-full liquid-glass-inset font-medium" @click="pullSync">拉取合并</button>
        <span v-if="syncMsg" class="text-slate-500 dark:text-zinc-400">{{ syncMsg }}</span>
      </template>
    </div>
    <div ref="catRow" class="flex flex-nowrap items-center gap-2 mb-6 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
      <button v-for="cat in categories" :key="cat.id" @click="selectCategory(cat.id, $event)"
        class="shrink-0 whitespace-nowrap min-h-[44px] px-5 py-2 rounded-full text-[0.875rem] font-semibold tracking-[-0.01em] motion-interactive active:scale-[0.96] text-glass-sm"
        :class="activeCategory === cat.id
          ? 'bg-ios-blue text-white shadow-md shadow-ios-blue/20'
          : 'liquid-glass-inset text-slate-600 dark:text-zinc-300'">
        {{ categoryLabel(cat) }}
      </button>
    </div>
    <div :key="activeCategory" class="anim-stagger grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
      <ToolCard v-for="tool in filteredTools" :key="tool.id" :tool="tool" @click="rememberTool(tool.id)" />
    </div>
    <div v-if="filteredTools.length === 0" class="text-center py-20">
      <IconMoodEmpty class="w-14 h-14 mx-auto text-slate-300 dark:text-white/20 mb-3" />
      <p class="text-sm text-slate-500 dark:text-zinc-400 text-glass-sm">{{ t('emptyCat') }}</p>
    </div>
  </section>

  <section class="liquid-glass-strong mt-2 mb-4 mx-4 sm:mx-6 lg:mx-8">
    <div class="px-6 py-8">
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div class="flex items-start gap-3.5">
          <div class="flex-shrink-0 w-10 h-10 rounded-[13px] bg-ios-green/20 flex items-center justify-center">
            <IconShieldCheck class="w-5 h-5 text-ios-green" />
          </div>
          <div>
            <h3 class="font-semibold text-[0.9375rem] text-slate-900 dark:text-white text-glass">安全可靠</h3>
            <p class="text-[0.8125rem] text-slate-500 dark:text-zinc-400 text-glass-sm">所有解析在服务端完成，保护隐私安全</p>
          </div>
        </div>
        <div class="flex items-start gap-3.5">
          <div class="flex-shrink-0 w-10 h-10 rounded-[13px] bg-ios-blue/20 flex items-center justify-center">
            <IconBolt class="w-5 h-5 text-ios-blue" />
          </div>
          <div>
            <h3 class="font-semibold text-[0.9375rem] text-slate-900 dark:text-white text-glass">极速响应</h3>
            <p class="text-[0.8125rem] text-slate-500 dark:text-zinc-400 text-glass-sm">智能 UA 池 + 并发请求</p>
          </div>
        </div>
        <div class="flex items-start gap-3.5">
          <div class="flex-shrink-0 w-10 h-10 rounded-[13px] bg-ios-purple/20 flex items-center justify-center">
            <IconDeviceMobile class="w-5 h-5 text-ios-purple" />
          </div>
          <div>
            <h3 class="font-semibold text-[0.9375rem] text-slate-900 dark:text-white text-glass">全端适配</h3>
            <p class="text-[0.8125rem] text-slate-500 dark:text-zinc-400 text-glass-sm">PC / 平板 / 手机完美体验</p>
          </div>
        </div>
      </div>
    </div>
  </section>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useHead } from '@vueuse/head';
import { IconSparkles, IconBrandGithub, IconMoodEmpty, IconShieldCheck, IconBolt, IconDeviceMobile, IconFlame } from '@tabler/icons-vue';
import { tools, categories, getToolsByCategory } from '../config/tools';
import ToolCard from '../components/ToolCard.vue';
import PwaInstall from '../components/PwaInstall.vue';
import { t, categoryLabel } from '../lib/i18n';
useHead({ title: 'proHub - 全能在线工具箱' });
const route = useRoute();
const router = useRouter();
const validCategoryIds = categories.map((c) => c.id);
const activeCategory = ref(validCategoryIds.includes(route.query.cat) ? route.query.cat : 'all');
watch(activeCategory, (id) => {
  const query = { ...route.query };
  if (id === 'all') delete query.cat; else query.cat = id;
  router.replace({ query }).catch(() => {});
});
watch(() => route.query.cat, (cat) => {
  const next = validCategoryIds.includes(cat) ? cat : 'all';
  if (next !== activeCategory.value) activeCategory.value = next;
});
const catRow = ref(null);
function selectCategory(id, event) {
  activeCategory.value = id;
  const row = catRow.value;
  const btn = event?.currentTarget;
  if (row && btn) {
    // 只横向滚动分类行本身，避免 scrollIntoView 把整个页面带偏
    row.scrollTo({ left: btn.offsetLeft - (row.clientWidth - btn.clientWidth) / 2, behavior: 'smooth' });
  }
}
// 热门行按使用次数取前四（/api/stats）；无数据时用默认招牌工具兜底
const HOT_FALLBACK = ['media-downloader', 'photo-bg-changer', 'privacy-mask', 'realtime-clipboard'];
const HOT_SHORT = {
  'media-downloader': '无水印解析', 'photo-bg-changer': '证件照', 'privacy-mask': '截图打码',
  'realtime-clipboard': '极速剪贴板', 'secret-message': '加密密信', 'short-link': '短链接',
  'finance-tools': '房贷个税', 'pdf-studio': 'PDF 工具', 'hardware-test': '硬件检测', 'lottery': '抽奖转盘',
  'face-blur': '人脸打码', 'photo-privacy': '照片隐私', 'mermaid': '图表绘制', 'ocr-tool': '图片识字',
  'image-studio': '图片工坊', 'media-convert': '格式转换', 'video-extractor-studio': '视频提取', 'qr-decode': '二维码识别',
};
const usageCounts = ref((() => { try { return JSON.parse(sessionStorage.getItem('prohub-usage-counts') || '{}'); } catch { return {}; } })());
onMounted(async () => {
  try {
    const res = await fetch('/api/stats');
    const data = await res.json();
    if (data?.ok && Array.isArray(data.tools)) {
      const counts = Object.fromEntries(data.tools.map((t) => [t.id, t.count || 0]));
      usageCounts.value = counts;
      try { sessionStorage.setItem('prohub-usage-counts', JSON.stringify(counts)); } catch {}
    }
  } catch {}
});
const hotTools = computed(() => {
  const counts = usageCounts.value;
  const ranked = tools.filter((t) => (counts[t.id] || 0) > 0)
    .sort((a, b) => (counts[b.id] || 0) - (counts[a.id] || 0)).map((t) => t.id);
  const ids = [...ranked, ...HOT_FALLBACK.filter((id) => !ranked.includes(id))].slice(0, 4);
  return ids.map((id) => { const t = tools.find((x) => x.id === id); return t && { ...t, short: HOT_SHORT[id] || t.title }; }).filter(Boolean);
});
// 工具墙固定配置顺序，不随使用量变化
const favIds = ref((() => { try { return JSON.parse(localStorage.getItem('prohub-favorite-tools') || '[]'); } catch { return []; } })());
window.addEventListener('prohub-favorites-changed', () => {
  try { favIds.value = JSON.parse(localStorage.getItem('prohub-favorite-tools') || '[]'); } catch {}
});
const filteredTools = computed(() => {
  const list = getToolsByCategory(activeCategory.value);
  if (activeCategory.value !== 'all' || !favIds.value.length) return list;
  return [...list].sort((a, b) => (favIds.value.includes(b.id) ? 1 : 0) - (favIds.value.includes(a.id) ? 1 : 0));
});
const RECENT_KEY = 'prohub-recent-tools';
const recentIds = ref((() => { try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); } catch { return []; } })());
const recentTools = computed(() => recentIds.value.map((id) => tools.find((t) => t.id === id)).filter(Boolean).slice(0, 5));
function rememberTool(id) {
  recentIds.value = [id, ...recentIds.value.filter((x) => x !== id)].slice(0, 5);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(recentIds.value)); } catch {}
}
const showSync = ref(false); const syncCode = ref(''); const syncInput = ref(''); const syncMsg = ref('');
async function createSyncCode() {
  try {
    const r = await fetch('/api/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ favorites: favIds.value, recent: recentIds.value }) });
    const d = await r.json(); if (!d.ok) throw new Error(d.error || '失败');
    syncCode.value = d.code; syncMsg.value = '在另一台设备输入此码拉取';
    try { localStorage.setItem('prohub-sync-code', d.code); } catch {}
  } catch (e) { syncMsg.value = '生成失败：' + e.message; }
}
async function pullSync() {
  const code = syncInput.value.trim().toUpperCase(); if (code.length !== 8) { syncMsg.value = '请输入8位同步码'; return; }
  try {
    const r = await fetch('/api/sync/' + code); const d = await r.json();
    if (!d.ok) throw new Error(d.error || '同步码不存在');
    favIds.value = [...new Set([...favIds.value, ...(d.favorites || [])])];
    recentIds.value = [...new Set([...(d.recent || []), ...recentIds.value])].slice(0, 5);
    localStorage.setItem('prohub-favorite-tools', JSON.stringify(favIds.value));
    localStorage.setItem(RECENT_KEY, JSON.stringify(recentIds.value));
    window.dispatchEvent(new Event('prohub-favorites-changed'));
    syncMsg.value = '已合并收藏与最近使用';
  } catch (e) { syncMsg.value = '拉取失败：' + e.message; }
}
function openAbout() {
  window.dispatchEvent(new Event('prohub-open-about'));
}
</script>

<style scoped>
/* 只留一点高度防筛选时页面跳动，不再用固定大高度撑出空白 */
.home-tools {
  min-height: 320px;
}
</style>
