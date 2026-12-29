import { createApp, watch, nextTick } from 'vue';
import { createHead } from '@vueuse/head';
import App from './App.vue';
import router from './router';
import './style.css';
import { initializeTheme } from './composables/useTheme';
import { initPwa } from './lib/pwa';

initializeTheme();
initPwa();
if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
if (window.performance?.getEntriesByType('navigation')?.[0]?.type === 'reload') {
  window.addEventListener('load', () => window.scrollTo(0, 0), { once: true });
  window.setTimeout(() => window.scrollTo(0, 0), 0);
}
const app = createApp(App);
const head = createHead();

app.use(router);
app.use(head);
app.mount('#app');
import { lang, localizedTitle } from './lib/i18n';
document.documentElement.lang = lang.value === 'zh' ? 'zh-CN' : 'en';
const syncTranslation = () => import('./lib/dom-translate').then((m) => m.syncDomTranslation());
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
