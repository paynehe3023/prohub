import { createApp, watch, nextTick } from 'vue';
import { createHead } from '@vueuse/head';
import App from './App.vue';
import router from './router';
import './style.css';
import { initializeTheme } from './composables/useTheme';
import { initPwa } from './lib/pwa';
import { initTieredRefraction } from './lib/liquidRefraction';
import { initGlassTier, getGlassTierState } from './lib/glassTier';

initializeTheme();
initGlassTier(); // 挂载前定档，避免先闪高档材质再降
initPwa();
if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
if (window.performance?.getEntriesByType('navigation')?.[0]?.type === 'reload') {
  window.addEventListener('load', () => window.scrollTo(0, 0), { once: true });
  window.setTimeout(() => window.scrollTo(0, 0), 0);
}
// 全局错误上报：同错误60秒去重、每页最多5条，站长notrack不上报
const __errSeen = new Map();
let __errCount = 0;
function reportClientError(message, stack) {
  try {
    if (localStorage.getItem('prohub-notrack') === '1') return;
    const msg = String(message || 'unknown').slice(0, 500);
    const now = Date.now();
    if (__errCount >= 5 || now - (__errSeen.get(msg) || 0) < 60000) return;
    __errSeen.set(msg, now); __errCount += 1;
    const body = JSON.stringify({ message: msg, stack: String(stack || '').slice(0, 2000), url: window.location.href });
    if (navigator.sendBeacon) navigator.sendBeacon('/api/client-errors', new Blob([body], { type: 'application/json' }));
    else fetch('/api/client-errors', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
  } catch { /* 上报失败不影响使用 */ }
}
window.addEventListener('error', (e) => reportClientError(e.message, e.error?.stack));
window.addEventListener('unhandledrejection', (e) => reportClientError(e.reason?.message || String(e.reason), e.reason?.stack));

const app = createApp(App);
app.config.errorHandler = (err) => { reportClientError(err?.message || String(err), err?.stack); };
const head = createHead();

app.use(router);
app.use(head);
app.mount('#app');
initTieredRefraction(() => getGlassTierState().tier);
import { lang, localizedTitle } from './lib/i18n';
document.documentElement.lang = lang.value === 'zh' ? 'zh-CN' : 'en';
// 中文用户不下载 dom-translate chunk（性能审计 P2）；切到 EN 才加载，
// 加载过后切回中文仍需它恢复原文，故用标记记住
let domTranslateLoaded = false;
const syncTranslation = () => {
  if (lang.value === 'zh' && !domTranslateLoaded) return;
  domTranslateLoaded = true;
  import('./lib/dom-translate').then((m) => m.syncDomTranslation());
};
syncTranslation();
// 语言响应式切换：等 Vue 用新语言重渲染框架文案后，再启停 DOM 翻译，不刷新页面
watch(lang, () => nextTick(() => {
  setTimeout(syncTranslation, 0);
  // 语言切换同步更新浏览器标签标题
  const route = router.currentRoute.value;
  const m = route.path.match(/^\/tools\/([a-z0-9-]+)$/) || (route.path === '/clipboard' ? [null, 'realtime-clipboard'] : null);
  if (route.meta?.title) document.title = localizedTitle(route.meta.title, m ? m[1] : null);
}));
router.afterEach(() => { setTimeout(syncTranslation, 50); });
