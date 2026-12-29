/* proHub Service Worker — 由 vite 构建注入版本号与预缓存清单（见 vite.config.js pwaPlugin）。
   策略：
   - 页面导航 network-first：在线永远拿最新 index（no-cache），离线回退缓存外壳；
   - /assets/ 带哈希资源 cache-first：新部署是新哈希，不会串旧 chunk；
   - API / 后台 / 剪贴板 / 短链跳转一律直连不缓存，敏感与实时数据不进 SW 缓存；
   - 新 SW 不自动接管，等用户点「刷新」发 SKIP_WAITING，避免使用中途换版。 */
const VERSION = '__BUILD_VERSION__';
const CACHE = `prohub-${VERSION}`;
const PRECACHE = __PRECACHE_URLS__;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .catch(() => {}) // 预缓存失败不阻断安装，运行时缓存兜底
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

function isBypassPath(pathname) {
  return pathname.startsWith('/api/')
    || pathname.startsWith('/video-worker/')
    || pathname.startsWith('/socket.io/')
    || pathname.startsWith('/s/')
    || pathname === '/admin'
    || pathname.startsWith('/admin/');
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // 后台页面导航：直连不缓存；离线时给明确的需联网提示页，不显示假数据
  if (request.mode === 'navigate' && (url.pathname === '/admin' || url.pathname.startsWith('/admin/'))) {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(CACHE);
        return (await cache.match('/admin-offline.html')) || Response.error();
      })
    );
    return;
  }
  if (isBypassPath(url.pathname)) return; // 直连网络，不缓存

  // 页面导航：network-first，成功则更新外壳缓存，离线回退缓存
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put('/', copy)).catch(() => {});
          }
          return res;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE);
          return (await cache.match(request, { ignoreSearch: true }))
            || (await cache.match('/'))
            || Response.error();
        })
    );
    return;
  }

  // 带哈希的构建资源：cache-first（文件名即版本）
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const hit = await cache.match(request);
        if (hit) return hit;
        const res = await fetch(request);
        if (res.ok) cache.put(request, res.clone()).catch(() => {});
        return res;
      })
    );
    return;
  }

  // 其余同源静态（图标/manifest/图片/json）：stale-while-revalidate
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(request);
      const network = fetch(request)
        .then((res) => {
          if (res.ok) cache.put(request, res.clone()).catch(() => {});
          return res;
        })
        .catch(() => hit || Response.error());
      return hit || network;
    })
  );
});
