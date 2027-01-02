<template>
  <header
    class="relative sticky top-[calc(0.75rem+env(safe-area-inset-top))] z-50 mx-auto max-w-[95%] liquid-glass-strong bg-white/80 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800"
    :style="headerStyle"
  >
    <div class="px-2.5 sm:px-6">
      <div class="flex items-center justify-between h-14">
        <router-link to="/" class="flex items-center gap-2 sm:gap-2.5 group shrink-0 flex-none">
          <div class="w-8 h-8 rounded-[10px] bg-blue-600 flex items-center justify-center shadow-md">
            <svg class="h-6 w-6" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <path d="M9 4.5h8.1c5.35 0 8.9 3.35 8.9 8.45 0 5.15-3.7 8.55-9.1 8.55H14.5v6H9V4.5Zm5.5 4.8v7.4h2.2c2.45 0 3.8-1.4 3.8-3.75 0-2.3-1.35-3.65-3.8-3.65h-2.2Z" fill="white"/>
            </svg>
          </div>
          <span class="text-[0.95rem] sm:text-[1.0625rem] font-bold tracking-[-0.022em] text-slate-900 dark:text-white whitespace-nowrap">proHub</span>
        </router-link>

        <div class="flex flex-1 min-w-0 items-center justify-end gap-1.5 sm:gap-4 md:gap-6 pl-1.5 sm:pl-2 md:pl-0">
          <div class="relative hidden md:block md:ml-6" data-desktop-search>
            <IconSearch class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input ref="desktopSearchInput" v-model="searchQuery" type="search" :placeholder="t('searchPlaceholder')" @keydown.enter="goFirstResult" @keydown.down.prevent="moveActive(1)" @keydown.up.prevent="moveActive(-1)" aria-label="搜索功能" class="w-64 xl:w-72 transition-[border-color,box-shadow,background-color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] rounded-full border border-slate-200 bg-white/70 py-2 pl-10 pr-12 text-sm text-slate-800 outline-none focus:border-ios-blue focus:ring-4 focus:ring-ios-blue/20 focus:bg-white dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:focus:bg-slate-900" @focus="searchFocused = true" @blur="setTimeout(() => searchFocused = false, 150)" />
            <kbd v-if="!searchFocused" class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md border border-slate-300 bg-slate-100 px-1.5 py-0.5 text-[0.625rem] font-semibold text-slate-500 dark:border-slate-600 dark:bg-slate-800 dark:text-zinc-400">Ctrl K</kbd>
            <div v-if="searchFocused && !searchQuery" class="absolute left-0 right-0 top-[calc(100%+0.5rem)] z-50 dropdown-pop rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
              <p class="px-3 py-1.5 text-[0.6875rem] font-semibold text-slate-400">{{ t('hot') }}</p>
              <router-link v-for="tool in hotSuggestions" :key="tool.id" :to="tool.route" class="block rounded-xl px-3 py-2.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800" @click="searchQuery = ''; searchFocused = false; desktopSearchInput?.blur()">
                <span class="block text-sm font-semibold text-slate-900 dark:text-white">{{ toolTitle(tool) }}</span>
              </router-link>
            </div>
            <div v-if="searchFocused && searchQuery" class="absolute left-0 right-0 top-[calc(100%+0.5rem)] z-50 dropdown-pop max-h-72 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
              <router-link v-for="(tool, idx) in searchResults" :key="tool.id" :to="tool.route" class="block rounded-xl px-3 py-2.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800" :class="{ 'bg-ios-blue/10 ring-1 ring-ios-blue/40 dark:bg-ios-blue/20': idx === activeIndex }" @mouseenter="activeIndex = idx" @click="searchQuery = ''">
                <span class="block text-sm font-semibold text-slate-900 dark:text-white">{{ toolTitle(tool) }}</span>
                <span class="block truncate text-xs text-slate-500 dark:text-zinc-400">{{ tool.desc }}</span>
              </router-link>
              <div v-if="searchResults.length === 0" class="px-1 py-1">
                <p class="px-2 py-1.5 text-xs text-slate-500 dark:text-zinc-400">{{ t('noResults') }} · {{ lang === 'zh' ? '换个说法试试，或看看热门工具' : 'Try another keyword, or a popular tool' }}</p>
                <router-link v-for="tool in hotSuggestions" :key="tool.id" :to="tool.route" class="block rounded-xl px-3 py-2.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800" @click="searchQuery = ''; searchFocused = false; desktopSearchInput?.blur()">
                  <span class="block text-sm font-semibold text-slate-900 dark:text-white">{{ toolTitle(tool) }}</span>
                </router-link>
              </div>
            </div>
          </div>
          <Transition name="mobile-search">
            <div v-if="searchOpen" data-mobile-search class="relative flex flex-1 min-w-0 items-center gap-1.5 md:hidden">
              <div class="relative min-w-0 flex-1">
                <IconSearch class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input ref="mobileSearchInput" v-model="searchQuery" type="search" autofocus  :placeholder="t('searchMobile')" @keydown.enter="goFirstResult" aria-label="搜索功能" class="w-full rounded-full border border-slate-200 bg-white/95 py-2.5 pl-10 pr-10 text-sm text-slate-800 shadow-xl outline-none dark:border-slate-700 dark:bg-slate-900/95 dark:text-white" />
                <button v-if="searchQuery" type="button" class="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-slate-400" :aria-label="lang === 'zh' ? '清除搜索' : 'Clear search'" @click="searchQuery = ''; mobileSearchInput?.focus()">
                  <IconX class="h-4 w-4" />
                </button>
                <div v-if="searchQuery" class="absolute left-0 right-0 top-[calc(100%+0.5rem)] dropdown-pop max-h-72 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  <router-link v-for="tool in searchResults" :key="tool.id" :to="tool.route" class="block rounded-xl px-3 py-2.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800" @click="searchOpen = false; searchQuery = ''">
                    <span class="block text-sm font-semibold text-slate-900 dark:text-white">{{ toolTitle(tool) }}</span>
                    <span class="block truncate text-xs text-slate-500 dark:text-zinc-400">{{ tool.desc }}</span>
                  </router-link>
                  <div v-if="searchResults.length === 0" class="px-1 py-1">
                    <p class="px-2 py-1.5 text-xs text-slate-500 dark:text-zinc-400">{{ t('noResults') }} · {{ lang === 'zh' ? '换个说法试试，或看看热门工具' : 'Try another keyword, or a popular tool' }}</p>
                    <router-link v-for="tool in hotSuggestions" :key="tool.id" :to="tool.route" class="block rounded-xl px-3 py-2.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800" @click="searchOpen = false; searchQuery = ''">
                      <span class="block text-sm font-semibold text-slate-900 dark:text-white">{{ toolTitle(tool) }}</span>
                    </router-link>
                  </div>
                </div>
              </div>
              <button type="button" class="shrink-0 whitespace-nowrap px-1 py-2 text-sm font-semibold text-ios-blue" @click="searchOpen = false; searchQuery = ''">{{ lang === 'zh' ? '取消' : 'Cancel' }}</button>
            </div>
          </Transition>
          <button v-if="!searchOpen" type="button" data-mobile-search-trigger class="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 flex-none items-center justify-center rounded-full liquid-glass-inset hover:shadow-md active:scale-[0.95] motion-interactive md:hidden" aria-label="搜索功能" title="搜索功能" @click="toggleMobileSearch">
            <IconSearch class="h-4 w-4 text-slate-500 dark:text-zinc-300" />
          </button>
          <router-link to="/notifications" v-show="!searchOpen" class="relative flex shrink-0 flex-none h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full liquid-glass-inset hover:shadow-md active:scale-[0.95] motion-interactive" aria-label="网页通知" title="网页通知">
            <IconBell class="h-4 w-4 text-slate-500 dark:text-zinc-300" />
            <span v-if="hasUnreadNotifications" class="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white dark:ring-slate-900" aria-label="有新通知"></span>
          </router-link>
          <button @click="toggleLang" v-show="!searchOpen" class="h-9 sm:h-10 shrink-0 flex-none whitespace-nowrap overflow-hidden px-2 sm:px-3 rounded-full liquid-glass-inset flex items-center justify-center text-[0.8125rem] font-semibold text-slate-600 dark:text-zinc-200 hover:shadow-md active:scale-[0.95] motion-interactive" :title="lang === 'zh' ? 'Switch to English' : '切换中文'">{{ lang === 'zh' ? 'EN' : '中文' }}</button>
          <button @click="cycleTheme" v-show="!searchOpen" data-no-translate class="h-9 w-9 min-[420px]:w-auto sm:h-10 shrink-0 flex-none whitespace-nowrap overflow-hidden px-0 min-[420px]:px-2.5 sm:px-3 rounded-full liquid-glass-inset flex items-center gap-1.5 justify-center hover:shadow-md active:scale-[0.95] motion-interactive"
            :title="t({ system: 'themeTitleSystem', light: 'themeTitleLight', dark: 'themeTitleDark' }[themeMode])">
            <IconDeviceMobile v-if="themeMode === 'system'" :key="themeMode" class="icon-pop w-4 h-4 text-slate-500 dark:text-white/70" />
            <IconSun v-else-if="themeMode === 'light'" :key="themeMode" class="icon-pop w-4 h-4 text-yellow-500" />
            <IconMoon v-else :key="themeMode" class="icon-pop w-4 h-4 text-slate-500 dark:text-white/70" />
            <span class="hidden min-[420px]:inline text-[0.8125rem] font-semibold text-slate-600 dark:text-zinc-200">{{ t({ system: 'themeSystem', light: 'themeLight', dark: 'themeDark' }[themeMode]) }}</span>
          </button>
        </div>
      </div>
    </div>
  </header>

  <Teleport to="body">
    <Transition name="about-modal">
      <div
        v-if="aboutOpen"
        data-modal-overlay
        class="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/40 p-4 dark:bg-black/60"
        role="presentation"
        @click.self="aboutOpen = false"
      >
        <section
          class="liquid-glass about-modal-panel w-full max-w-lg max-h-[80dvh] overflow-y-auto text-slate-900 dark:text-white"
          role="dialog"
          aria-modal="true"
          aria-labelledby="about-title"
        >
          <div class="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white/90 px-6 py-5 backdrop-blur-md dark:border-white/10 dark:bg-slate-950/90">
            <div>
              <p class="text-[0.6875rem] uppercase tracking-[0.2em] text-ios-blue">About proHub</p>
              <h2 id="about-title" class="mt-1 text-xl font-semibold text-glass">让创作与效率回归纯粹</h2>
            </div>
            <button
              type="button"
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full liquid-glass-inset text-slate-500 motion-interactive hover:text-slate-950 dark:text-zinc-400 dark:hover:text-white"
              aria-label="关闭关于弹窗"
              @click="aboutOpen = false"
            >
              <IconX class="h-4 w-4" />
            </button>
          </div>

          <div class="space-y-5 px-6 py-5">
            <p class="text-sm leading-7 text-slate-600 dark:text-zinc-300">
              专注于为自媒体创作者与极客玩家打造的高效、安全、离线全能工作台，让创作与效率回归纯粹。
            </p>

            <div class="grid gap-3 sm:grid-cols-2">
              <div class="rounded-2xl liquid-glass-inset p-4">
                <IconShieldCheck class="h-5 w-5 text-ios-green" />
                <h3 class="mt-3 text-sm font-semibold text-slate-900 dark:text-white">100% 纯前端 / 本地运行</h3>
                <p class="mt-1.5 text-xs leading-5 text-slate-500 dark:text-zinc-400">数据隐私绝不出本地，安全无忧。</p>
              </div>
              <div class="rounded-2xl liquid-glass-inset p-4">
                <IconBolt class="h-5 w-5 text-ios-yellow" />
                <h3 class="mt-3 text-sm font-semibold text-slate-900 dark:text-white">极速无广告</h3>
                <p class="mt-1.5 text-xs leading-5 text-slate-500 dark:text-zinc-400">即开即用，无强制登录与复杂打扰。</p>
              </div>
            </div>

            <div class="rounded-2xl border border-ios-blue/20 bg-ios-blue/10 p-4">
              <p class="text-sm leading-6 text-slate-700 dark:text-zinc-200">
                支持定制化工具开发、品牌合作及商务对接，也欢迎请作者喝杯咖啡。
              </p>
            </div>
          </div>

          <div class="border-t border-slate-200 bg-slate-50/60 px-6 py-5 dark:border-white/10 dark:bg-black/10">
            <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div class="flex min-w-0 items-start gap-3">
                <IconMail class="mt-0.5 h-5 w-5 shrink-0 text-ios-blue" />
                <div class="min-w-0 flex-1">
                  <p class="text-sm leading-6 text-slate-700 dark:text-zinc-200">在使用过程中有任何问题、建议或商务需求，欢迎随时联系！</p>
                  <div class="mt-3 space-y-2.5">
                    <div class="flex flex-wrap items-center gap-2.5">
                      <a href="mailto:paynehe3023@gmail.com" class="inline-flex min-w-0 items-center gap-2 text-sm font-medium text-slate-900 hover:text-ios-blue dark:text-white dark:hover:text-ios-blue">
                        <img src="/Gmail.svg" alt="" class="h-5 w-5 shrink-0" aria-hidden="true" />
                        <span class="break-all">paynehe3023@gmail.com</span>
                      </a>
                      <button type="button" class="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-ios-blue px-3 py-2 text-xs font-semibold text-white shadow-md shadow-ios-blue/25 motion-interactive hover:bg-[#3385FF] active:scale-[0.98]" @click="copyContact('paynehe3023@gmail.com', 'email')">
                        <IconCheck v-if="emailCopied" class="h-3.5 w-3.5" /><IconCopy v-else class="h-3.5 w-3.5" />
                        {{ emailCopied ? '已复制' : '复制' }}
                      </button>
                    </div>
                    <div class="flex flex-wrap items-center gap-2.5">
                      <span class="inline-flex min-w-0 items-center gap-2 text-sm font-medium text-slate-900 dark:text-white">
                         <img src="/QQ.svg" alt="" class="h-5 w-5 shrink-0" aria-hidden="true" />
                         <span>947919822</span>
                       </span>
                       <button type="button" class="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-ios-blue px-3 py-2 text-xs font-semibold text-white shadow-md shadow-ios-blue/25 motion-interactive hover:bg-[#3385FF] active:scale-[0.98]" @click="copyContact('947919822', 'qq')">
                        <IconCheck v-if="qqCopied" class="h-3.5 w-3.5" /><IconCopy v-else class="h-3.5 w-3.5" />
                        {{ qqCopied ? '已复制' : '复制' }}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { copyText } from '../lib/clipboard-copy';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useTheme } from '../composables/useTheme';
import { useHideOnScroll } from '../composables/useHideOnScroll';
import { tools } from '../config/tools';
import { apiConfig, apiFetch } from '../config/api';
import { IconSun, IconMoon, IconDeviceMobile, IconX, IconShieldCheck, IconBolt, IconMail, IconCopy, IconCheck, IconSearch, IconBell } from '@tabler/icons-vue';
import { lang, toggleLang, t, toolTitle } from '../lib/i18n';
import { loadStats } from '../lib/stats';
import { afterLoadIdle } from '../lib/idle';
import { normalizeToolId } from '../lib/toolIds';
import { useRouter } from 'vue-router';

const { isDark, themeMode, cycleTheme } = useTheme();
const searchQuery = ref('');
const searchOpen = ref(false);
const searchFocused = ref(false);
const hotFallback = ['media-downloader','photo-bg-changer','privacy-mask','realtime-clipboard','secret-message'];
const hotIds = ref(hotFallback);
async function loadHotSuggestions() {
  try {
    // 与 Home 热门行共用同一份 /api/stats 请求（去重，性能审计 P2）
    const data = await loadStats();
    if (data?.ok && Array.isArray(data.tools)) {
      const ranked = data.tools.filter((t) => (t.count || 0) > 0).sort((a, b) => b.count - a.count).map((t) => t.id);
      hotIds.value = [...ranked, ...hotFallback.filter((id) => !ranked.includes(id))].slice(0, 5);
    }
  } catch {}
}
const hotSuggestions = computed(() => hotIds.value.map((id) => tools.find((x) => x.id === normalizeToolId(id))).filter(Boolean));
const SYNONYMS = {
  '去水印': 'media-downloader', '下载视频': 'media-downloader', '抖音下载': 'media-downloader', '小红书下载': 'media-downloader',
  '换底': 'photo-bg-changer', '证件照换底': 'photo-bg-changer', '打码': 'privacy-mask', '遮脸': 'face-blur', '人脸': 'face-blur',
  '互传': 'realtime-clipboard', '传文件': 'realtime-clipboard', '传密码': 'secret-message', '阅后即焚': 'secret-message',
  '缩短链接': 'short-link', '房贷': 'finance-tools', '个税': 'finance-tools', '工资': 'finance-tools',
  '子网': 'net-toolbox', '网段': 'cidr-calculator', '抽奖': 'lottery', '分组': 'lottery', '投票': 'lottery', 'excel': 'spreadsheet', '表格': 'spreadsheet', '合并表格': 'spreadsheet', '去重': 'spreadsheet', '图表': 'chart', '柱状图': 'chart', '饼图': 'chart', '做图': 'chart',
  '键盘测试': 'hardware-test', '坏点': 'hardware-test', '流程图': 'mermaid', '画图': 'mermaid',
  '识别文字': 'ocr-tool', '提取文字': 'ocr-tool', '扫码': 'qr-decode', '表情包': 'meme-maker',
  '压缩图片': 'image-studio', '图片压缩': 'image-studio', '转格式': 'media-convert', '提取音频': 'video-extractor-studio',
};
const searchResults = computed(() => {
  const query = searchQuery.value.trim().toLocaleLowerCase();
  if (!query) return [];
  const synonymId = SYNONYMS[query];
  const matched = tools.filter((tool) => [tool.title, tool.desc, tool.category, toolTitle(tool), ...(tool.keywords || [])].join(' ').toLocaleLowerCase().includes(query));
  if (synonymId && !matched.some((x) => x.id === synonymId)) {
    const t0 = tools.find((x) => x.id === synonymId);
    if (t0) matched.unshift(t0);
  }
  return matched;
});
const router = useRouter();
const desktopSearchInput = ref(null);
const mobileSearchInput = ref(null);
const activeIndex = ref(0);
watch(searchQuery, () => { activeIndex.value = 0; });
function moveActive(d) { activeIndex.value = Math.max(0, Math.min(searchResults.value.length - 1, activeIndex.value + d)); }
function goFirstResult() {
  const target = searchResults.value[activeIndex.value] || searchResults.value[0];
  if (target) { router.push(target.route); searchQuery.value = ''; searchOpen.value = false; }
}

const hasUnreadNotifications = ref(false);
const notificationItems = ref([]);
const NOTIFICATIONS_READ_KEY = 'prohub-notifications-read';

function normalizeNotificationId(id) { return String(id ?? ''); }
function getReadNotificationIds() {
  try { return new Set(JSON.parse(window.localStorage.getItem(NOTIFICATIONS_READ_KEY) || '[]').map(normalizeNotificationId)); } catch { return new Set(); }
}
function saveReadNotificationIds(ids) { window.localStorage.setItem(NOTIFICATIONS_READ_KEY, JSON.stringify([...ids].map(normalizeNotificationId))); }

async function loadNotificationStatus() {
  try {
    notificationItems.value = (await apiFetch(apiConfig.endpoints.notifications)).notifications || [];
    const ids = new Set(notificationItems.value.map((item) => normalizeNotificationId(item.id)));
    const readIds = getReadNotificationIds();
    const activeReadIds = new Set([...readIds].filter((id) => ids.has(id)));
    saveReadNotificationIds(activeReadIds);
    hasUnreadNotifications.value = notificationItems.value.some((item) => !activeReadIds.has(normalizeNotificationId(item.id)));
  } catch {
    hasUnreadNotifications.value = false;
  }
}

function markNotificationsRead() {
  const readIds = getReadNotificationIds();
  notificationItems.value.forEach((item) => readIds.add(normalizeNotificationId(item.id)));
  saveReadNotificationIds(readIds);
  hasUnreadNotifications.value = false;
}

function refreshNotificationReadState() {
  const readIds = getReadNotificationIds();
  hasUnreadNotifications.value = notificationItems.value.some((item) => !readIds.has(normalizeNotificationId(item.id)));
}

const aboutOpen = ref(false);
const emailCopied = ref(false);
const qqCopied = ref(false);
let emailCopiedTimer = null;
let qqCopiedTimer = null;

async function copyContact(value, type) {
  const ok = await copyText(value);
  const copiedState = type === 'qq' ? qqCopied : emailCopied;
  const timerKey = type === 'qq' ? 'qq' : 'email';
  copiedState.value = ok;
  if (timerKey === 'qq') {
    if (qqCopiedTimer) window.clearTimeout(qqCopiedTimer);
    qqCopiedTimer = window.setTimeout(() => { qqCopied.value = false; qqCopiedTimer = null; }, 1800);
  } else {
    if (emailCopiedTimer) window.clearTimeout(emailCopiedTimer);
    emailCopiedTimer = window.setTimeout(() => { emailCopied.value = false; emailCopiedTimer = null; }, 1800);
  }
}

async function toggleMobileSearch() {
  searchOpen.value = !searchOpen.value;
  if (searchOpen.value) {
    await nextTick();
    mobileSearchInput.value?.focus();
  }
}

function handleKeydown(event) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    if (window.innerWidth >= 768) desktopSearchInput.value?.focus();
    else if (!searchOpen.value) toggleMobileSearch();
    return;
  }
  if (event.key !== 'Escape') return;
  aboutOpen.value = false;
  searchOpen.value = false;
  searchFocused.value = false;
  desktopSearchInput.value?.blur();
}

function handleDocumentPointerdown(event) {
  if (searchFocused.value && !event.target.closest('[data-desktop-search]')) {
    searchFocused.value = false;
    desktopSearchInput.value?.blur();
  }
  if (!searchOpen.value || event.target.closest('[data-mobile-search], [data-mobile-search-trigger]')) return;
  searchOpen.value = false;
  searchQuery.value = '';
}

function handleAboutRequest() {
  aboutOpen.value = true;
}

defineExpose({ refreshNotificationReadState });

const { progress: headerProgress } = useHideOnScroll({ idleTimeout: 0 });
const headerStyle = computed(() => ({
  opacity: 1 - headerProgress.value,
  transform: `translateY(${-headerProgress.value * 130}%)`,
  pointerEvents: headerProgress.value > 0.5 ? 'none' : 'auto',
  transition: 'opacity 120ms cubic-bezier(0.16,1,0.3,1), transform 120ms cubic-bezier(0.16,1,0.3,1)',
}));

// 热门建议只在打开搜索时用得上：idle 预热 + 打开搜索时兜底触发（共享请求去重）
watch([searchOpen, searchFocused], ([open, focused]) => {
  if (open || focused) loadHotSuggestions();
});

onMounted(() => {
  // 次要 API 延迟到 load 后空闲，不占首访连接（性能审计 P2）；
  // 未读红点晚几百毫秒出现可接受，通知更新事件仍即时刷新
  afterLoadIdle(() => {
    loadHotSuggestions();
    loadNotificationStatus();
  });
  window.addEventListener('keydown', handleKeydown);
  document.addEventListener('pointerdown', handleDocumentPointerdown);
  window.addEventListener('prohub-open-about', handleAboutRequest);
  window.addEventListener('prohub-notifications-updated', loadNotificationStatus);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown);
  document.removeEventListener('pointerdown', handleDocumentPointerdown);
  window.removeEventListener('prohub-open-about', handleAboutRequest);
  window.removeEventListener('prohub-notifications-updated', loadNotificationStatus);
  window.removeEventListener('prohub:glass-tier', syncGlassTier);
  if (emailCopiedTimer) window.clearTimeout(emailCopiedTimer);
  if (qqCopiedTimer) window.clearTimeout(qqCopiedTimer);
});
</script>
<style scoped>

@media (max-width: 767px) {
}
.mobile-search-enter-active { transition: opacity 0.3s ease, transform 0.4s cubic-bezier(0.34, 1.3, 0.64, 1); }
.mobile-search-leave-active { transition: opacity 0.25s ease, transform 0.3s cubic-bezier(0.4, 0, 0.2, 1); }
.mobile-search-enter-from { opacity: 0; transform: translateX(16px) scale(0.96); transform-origin: right center; }
.mobile-search-leave-to { opacity: 0; transform: translateX(12px) scale(0.97); transform-origin: right center; }
.about-modal-enter-active { transition: opacity 240ms cubic-bezier(0.16,1,0.3,1); }
.about-modal-leave-active { transition: opacity 180ms cubic-bezier(0.4,0,0.2,1); }
.about-modal-enter-from, .about-modal-leave-to { opacity: 0; }
</style>
