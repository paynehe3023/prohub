<template>
  <!-- 管理后台：纯后台界面，不渲染任何前台外壳（壁纸/顶栏/搜索/页脚/悬浮件） -->
  <div v-if="isAdmin" class="min-h-screen bg-slate-100 dark:bg-zinc-950">
    <router-view v-slot="{ Component }"><Transition name="page" mode="out-in"><component :is="Component" :key="route.path" /></Transition></router-view>
  </div>
  <div v-else class="app-root relative isolate">
    <!-- 壁纸层：固定视口尺寸（100vw×100vh），按手机屏幕比例 cover 居中裁剪，滚动时保持静止。 -->
    <div class="app-page-background fixed inset-0 -z-10 h-screen w-full overflow-hidden pointer-events-none select-none" aria-hidden="true">
      <div class="app-bg-canvas"></div>
      <div class="app-ambient-glow app-ambient-glow-emerald"></div>
      <div class="app-ambient-glow app-ambient-glow-cyan"></div>
      <div class="app-ambient-glow app-ambient-glow-slate"></div>
    </div>
    <div class="app-shell flex min-h-screen flex-col relative z-10">
      <AppHeader />
      <main class="flex-1 relative z-[1] min-h-0">
        <router-view v-slot="{ Component }"><Transition name="page" mode="out-in"><component :is="Component" :key="route.path" /></Transition></router-view>
      </main>
      <AppFooter />
      <FloatingToolbar />
      <BgSwitcher />
      <BackToTop />
    </div>
  </div>
  <div v-if="routeLoading" class="route-loading-bar" :style="{ width: routeLoadingWidth + '%' }"></div>
  <PwaUpdate />
</template>

<script setup>
import { computed, onMounted, onBeforeUnmount, ref } from 'vue';
import { useRoute } from 'vue-router';

const route = useRoute();
const isAdmin = computed(() => route.path === '/admin' || route.path.startsWith('/admin/'));
import AppHeader from './components/AppHeader.vue';
import AppFooter from './components/AppFooter.vue';
import FloatingToolbar from './components/FloatingToolbar.vue';
import BgSwitcher from './components/BgSwitcher.vue';
import BackToTop from './components/BackToTop.vue';
import PwaUpdate from './components/PwaUpdate.vue';

const routeLoading = ref(false);
const routeLoadingWidth = ref(0);
let routeLoadingTimer = null;
function onRouteLoading() { routeLoading.value = true; routeLoadingWidth.value = 30; clearInterval(routeLoadingTimer); routeLoadingTimer = setInterval(() => { if (routeLoadingWidth.value < 85) routeLoadingWidth.value += 8; }, 200); }
function onRouteLoaded() { routeLoadingWidth.value = 100; clearInterval(routeLoadingTimer); setTimeout(() => { routeLoading.value = false; routeLoadingWidth.value = 0; }, 220); }
let modalObserver;
let modalScrollLocked = false;
let previousBodyOverflow = '';
let previousBodyPosition = '';
let previousBodyTop = '';
let previousBodyWidth = '';
let previousBodyPaddingRight = '';
let modalScrollY = 0;

function syncModalScrollLock() {
  const hasOpenModal = Boolean(document.querySelector('[data-modal-overlay]'));
  if (hasOpenModal && !modalScrollLocked) {
    modalScrollY = window.scrollY;
    previousBodyOverflow = document.body.style.overflow;
    previousBodyPosition = document.body.style.position;
    previousBodyTop = document.body.style.top;
    previousBodyWidth = document.body.style.width;
    previousBodyPaddingRight = document.body.style.paddingRight;
    document.body.style.position = 'fixed';
    document.body.style.top = `-${modalScrollY}px`;
    document.body.style.width = '100%';
    document.body.style.overflow = 'hidden';
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    if (scrollbarWidth > 0) document.body.style.paddingRight = `${scrollbarWidth}px`;
    modalScrollLocked = true;
  } else if (!hasOpenModal && modalScrollLocked) {
    document.body.style.overflow = previousBodyOverflow;
    document.body.style.position = previousBodyPosition;
    document.body.style.top = previousBodyTop;
    document.body.style.width = previousBodyWidth;
    document.body.style.paddingRight = previousBodyPaddingRight;
    window.scrollTo(0, modalScrollY);
    modalScrollLocked = false;
  }
}

function syncPageColor() {
  const cssBg = getComputedStyle(document.documentElement).getPropertyValue('--prohub-background-color').trim();
  if (cssBg) {
    document.documentElement.style.backgroundColor = cssBg;
    document.body.style.backgroundColor = cssBg;
  }
}

onMounted(() => {
  window.addEventListener('prohub:route-loading', onRouteLoading);
  window.addEventListener('prohub:route-loaded', onRouteLoaded);
  syncPageColor();
  window.addEventListener('prohub:background-changed', syncPageColor);
  syncModalScrollLock();
  modalObserver = new MutationObserver(syncModalScrollLock);
  modalObserver.observe(document.body, { childList: true, subtree: true });
});

onBeforeUnmount(() => {
  window.removeEventListener('prohub:route-loading', onRouteLoading);
  window.removeEventListener('prohub:route-loaded', onRouteLoaded);
  window.removeEventListener('prohub:background-changed', syncPageColor);
  modalObserver?.disconnect();
  modalObserver = null;
  document.body.style.overflow = previousBodyOverflow;
});
</script>

