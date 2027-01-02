import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';
import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';

// PWA Service Worker：构建时注入版本号与外壳预缓存清单，输出 dist/sw.js。
// 版本号每次构建都变，新部署能触发浏览器更新检查 → 页面提示刷新，不静默卡旧版。
function pwaPlugin() {
  return {
    name: 'prohub-pwa-sw',
    apply: 'build',
    generateBundle(_options, bundle) {
      // 预缓存只放首屏外壳（性能审计 P2）：入口 JS/CSS + vendor。
      // 工具页 CSS 不预缓存——用到时运行时 cache-first 兜底，首访不白下；
      // 512 大图标同理（安装时浏览器自取），只留 192 保安装提示。
      const shellAssets = Object.values(bundle)
        .filter((item) => /^assets\/index-[^/]+\.css$/.test(item.fileName)
          || (item.type === 'chunk' && (item.isEntry || item.name === 'vendor')))
        .map((item) => `/${item.fileName}`);
      const precache = ['/', '/manifest.webmanifest', '/favicon-192.png',
        '/icon-maskable-192.png', '/admin-offline.html', ...shellAssets];
      const template = readFileSync(fileURLToPath(new URL('./pwa-sw.js', import.meta.url)), 'utf8');
      const source = template
        .replace('__BUILD_VERSION__', Date.now().toString(36))
        .replace('__PRECACHE_URLS__', JSON.stringify([...new Set(precache)]));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [vue(), pwaPlugin()],
    resolve: {
      alias: [
        { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
        { find: 'socket.io-client', replacement: fileURLToPath(new URL('./src/lib/clipboard-socket.js', import.meta.url)) },
        // 只拦裸 qrcode（轻量 shim，容量约 78 字节）；长链接二维码用 qrcode/lib/browser 真包
        { find: /^qrcode$/, replacement: fileURLToPath(new URL('./src/lib/qrcode-shim.js', import.meta.url)) },
      ],
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            'heic2any': ['heic2any'],
            'piexif': ['piexifjs'],
            'vendor': ['vue', 'vue-router'],
          },
        },
      },
      chunkSizeWarningLimit: 1500,
    },
    server: {
      host: '0.0.0.0',
      port: 5173,
      proxy: {
        '/api': {
          target: env.VITE_API_PROXY_TARGET || 'http://localhost:3000',
          changeOrigin: true,
        },
        '/video-worker': {
          target: env.VITE_VIDEO_WORKER_PROXY_TARGET || 'http://localhost:8090',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/video-worker/, ''),
        },
      },
    },
  };
});
