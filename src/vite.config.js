import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [vue()],
    resolve: {
      alias: [
        { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
        {
          find: '@tabler/icons-vue',
          replacement: fileURLToPath(
            new URL('./node_modules/@tabler/icons-vue/dist/cjs/tabler-icons-vue.cjs', import.meta.url),
          ),
        },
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
