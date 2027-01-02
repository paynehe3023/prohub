<template>
  <div class="relative h-full">
  <router-link :to="tool.route" @touchstart.passive="preloadRoute(tool.route)" @mouseenter="preloadRoute(tool.route)" @focus="preloadRoute(tool.route)"
    class="tool-card-link group relative flex h-full flex-col p-4 sm:p-5 rounded-[24px] sm:rounded-[28px] motion-interactive liquid-glass hover:-translate-y-0.5 hover:shadow-[0_16px_36px_rgba(15,23,42,0.16)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ios-blue/25 dark:hover:shadow-[0_16px_36px_rgba(0,0,0,0.42)]"
    :class="{ 'opacity-50 hover:opacity-65 border-dashed': tool.status === 'coming_soon' }">
    <div class="relative w-9 h-9 sm:w-10 sm:h-10 rounded-[12px] sm:rounded-[13px] flex items-center justify-center mb-3 sm:mb-4 transition-transform duration-200 ease-out group-hover:scale-[1.02] shadow-sm"
      :class="iconBgClass">
      <component :is="iconComp" class="w-5 h-5" :class="iconColorClass" />
      <span v-if="isNewTool" class="absolute left-full top-0 ml-1.5 whitespace-nowrap rounded-full bg-ios-blue px-1.5 py-[3px] text-[0.5625rem] font-bold leading-none text-white shadow">NEW</span>
    </div>
    <h3 class="text-[0.9375rem] sm:text-base font-semibold text-slate-900 dark:text-white mb-1.5 tracking-[-0.022em] text-glass">
      {{ toolTitle(tool) }}
    </h3>
    <p class="text-[0.8125rem] sm:text-sm text-slate-700 dark:text-zinc-200 leading-relaxed tracking-[-0.01em] line-clamp-2 text-glass-sm">
      {{ tool.desc }}
    </p>
    <div class="tool-card-tags mt-auto pt-4 pr-16 sm:pr-[4.5rem] flex flex-wrap items-center gap-1.5">
      <span class="tool-tag max-w-full px-2 py-0.5 text-[0.625rem] font-medium rounded-full liquid-glass-inset text-slate-600 dark:text-zinc-300 text-glass-sm">{{ categoryName(tool.category) }}</span>
      <span v-if="tool.mode === 'server'" class="tool-tag tool-tag-server max-w-full px-2 py-0.5 text-[0.625rem] font-semibold rounded-full liquid-glass-inset text-glass-sm" :title="t('serverMode')"><span class="sm:hidden">{{ lang === 'zh' ? '需上传服务器' : 'Server-side' }}</span><span class="hidden sm:inline">{{ t('serverMode') }}</span></span>
      <span v-else-if="tool.mode === 'encrypted'" class="tool-tag tool-tag-encrypted max-w-full px-2 py-0.5 text-[0.625rem] font-semibold rounded-full liquid-glass-inset text-glass-sm" :title="t('encryptedMode')"><span class="sm:hidden">{{ lang === 'zh' ? '浏览器加密' : 'Encrypted' }}</span><span class="hidden sm:inline">{{ t('encryptedMode') }}</span></span>
      <span v-if="tool.status === 'coming_soon'" class="max-w-full truncate px-2 py-0.5 text-[0.625rem] font-semibold rounded-full bg-ios-orange text-white">{{ t('comingSoon') }}</span>
    </div>
  </router-link>
    <button type="button" @click.prevent.stop="toggleLike(tool.id)" :aria-label="lang === 'zh' ? '点赞' : 'Like'" :title="lang === 'zh' ? '点赞' : 'Like'"
      class="absolute bottom-4 right-4 sm:bottom-5 sm:right-5 z-20 flex h-6 sm:h-7 min-w-11 sm:min-w-12 items-center justify-center gap-1 rounded-full liquid-glass-inset px-2 text-[0.6875rem] sm:text-xs font-semibold active:scale-90 transition"
      :class="isLiked ? 'text-ios-red' : 'text-slate-500 dark:text-zinc-400'">
      <IconThumbUp class="w-3.5 h-3.5 sm:w-4 sm:h-4" :class="isLiked ? 'fill-current' : ''" />
      <span>{{ likeLabel }}</span>
    </button>
    <button type="button" @click.prevent.stop="toggleFav(tool.id)" :aria-label="t('fav')" :title="t('fav')"
      class="absolute top-3 right-3 z-20 flex h-8 w-8 items-center justify-center rounded-full liquid-glass-inset active:scale-90 transition">
      <IconStar class="w-4 h-4" :class="isFav ? 'text-amber-400 fill-amber-400' : 'text-slate-400'" />
    </button>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref } from 'vue';
import { t, lang, toolTitle, categoryName } from '../lib/i18n';
import { preloadRoute } from '../router/index.js';
import { likeCounts, likedIds, loadLikes, toggleLike } from '../lib/likes';
import { IconDownload, IconFileText, IconPhoto, IconPalette, IconArrowsExchange, IconCamera, IconNetwork, IconClipboardText, IconVideo, IconSparkles, IconFileTypePdf, IconClock, IconKey, IconLink, IconMarkdown, IconTable, IconWorld, IconGitCompare, IconUsers, IconHome, IconMoodSmile, IconTransform, IconBrandDocker, IconLock, IconDatabase, IconTerminal2, IconCertificate, IconCode, IconTextScan2, IconQrcode, IconPhotoCode, IconShieldLock, IconSitemap, IconMapPinOff, IconLockCheck, IconKeyboard, IconGift, IconStar, IconFaceMask, IconThumbUp, IconFileSpreadsheet, IconChartBar } from '@tabler/icons-vue';
const props = defineProps({ tool: { type: Object, required: true } });
const FAV_KEY = 'prohub-favorite-tools';
const favIds = ref((() => { try { return JSON.parse(localStorage.getItem(FAV_KEY) || '[]'); } catch { return []; } })());
const isFav = computed(() => favIds.value.includes(props.tool.id));
function toggleFav(id) {
  favIds.value = favIds.value.includes(id) ? favIds.value.filter((x) => x !== id) : [...favIds.value, id];
  try { localStorage.setItem(FAV_KEY, JSON.stringify(favIds.value)); } catch {}
  window.dispatchEvent(new Event('prohub-favorites-changed'));
}
function syncFavIds() {
  try { favIds.value = JSON.parse(localStorage.getItem(FAV_KEY) || '[]'); } catch {}
}
window.addEventListener('prohub-favorites-changed', syncFavIds);
onBeforeUnmount(() => window.removeEventListener('prohub-favorites-changed', syncFavIds));
loadLikes();
const isLiked = computed(() => likedIds.has(props.tool.id));
const likeLabel = computed(() => { const n = likeCounts[props.tool.id] || 0; return n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(n); });
const iconMap = { IconDownload, IconFileText, IconPhoto, IconPalette, IconArrowsExchange, IconCamera, IconNetwork, IconClipboardText, IconVideo, IconSparkles, IconFileTypePdf, IconClock, IconKey, IconLink, IconMarkdown, IconTable, IconWorld, IconGitCompare, IconUsers, IconHome, IconMoodSmile, IconTransform, IconBrandDocker, IconLock, IconDatabase, IconTerminal2, IconCertificate, IconCode, IconTextScan2, IconQrcode, IconPhotoCode, IconShieldLock, IconSitemap, IconMapPinOff, IconLockCheck, IconKeyboard, IconGift, IconStar, IconFaceMask, IconThumbUp, IconFileSpreadsheet, IconChartBar };
const isNewTool = computed(() => { const d = props.tool.addedAt ? Date.parse(props.tool.addedAt) : NaN; return Number.isFinite(d) && (Date.now() - d) < 14 * 864e5 && (Date.now() - d) >= 0; });
const iconComp = computed(() => iconMap[props.tool.icon] || IconDownload);
const iconBgClass = computed(() => ({ '协作同步':'bg-ios-blue/20', '图片':'bg-ios-blue/20', '视频音频':'bg-ios-red/20', '开发工具':'bg-ios-orange/20', '网络运维':'bg-ios-orange/20', '文本处理':'bg-ios-green/20', '实用计算':'bg-ios-purple/20' }[props.tool.category] || 'bg-white/10'));
const iconColorClass = computed(() => ({ '协作同步':'text-ios-blue', '图片':'text-ios-blue', '视频音频':'text-ios-red', '开发工具':'text-ios-orange', '网络运维':'text-ios-orange', '文本处理':'text-ios-green', '实用计算':'text-ios-purple' }[props.tool.category] || 'text-slate-500 dark:text-white/70'));
</script>
