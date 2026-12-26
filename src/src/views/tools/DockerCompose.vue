<template>
  <div class="theme-page max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="Docker run 转 Compose" />
    <div class="liquid-glass p-5 sm:p-6 space-y-4">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconBrandDocker class="w-4 h-4 text-ios-blue" /> 纯前端 · 命令不上传
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">Docker run 转 Compose</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">把项目文档里的 docker run 命令贴进来，生成 docker-compose.yml。支持端口、卷、环境变量、重启策略、网络、权限等常用参数。</p>
      </div>
      <textarea v-model="input" rows="4" spellcheck="false" placeholder="docker run -d --name myapp -p 8080:80 -v /data:/data -e TZ=Asia/Shanghai --restart unless-stopped nginx:latest"
        class="w-full px-4 py-3.5 rounded-[18px] liquid-glass-inset text-zinc-100 placeholder:text-zinc-500 outline-none resize-y font-mono text-[0.8125rem] leading-relaxed"></textarea>
      <div class="flex flex-wrap gap-2">
        <button v-for="ex in examples" :key="ex.label" type="button" @click="input = ex.cmd"
          class="px-3 py-1.5 rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-300 hover:text-white transition">{{ ex.label }}</button>
      </div>
      <p v-if="error" class="text-[0.875rem] text-ios-red">{{ error }}</p>
      <template v-if="result">
        <div v-for="w in result.warnings" :key="w" class="rounded-xl border border-ios-orange/40 bg-ios-orange/10 px-3 py-2 text-[0.8125rem] text-ios-orange">{{ w }}</div>
        <div class="flex items-center gap-2">
          <span class="text-[0.8125rem] text-zinc-400">docker-compose.yml</span><span class="flex-1"></span>
          <button type="button" class="px-4 py-2 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition" @click="copy(result.yaml)">{{ copied==='ok' ? '已复制' : copied==='fail' ? '复制失败，请手动复制' : '复制' }}</button>
          <button type="button" class="px-4 py-2 rounded-full bg-ios-blue text-white text-[0.875rem] font-medium active:scale-[0.97] transition" @click="download">下载 .yml</button>
        </div>
        <pre class="overflow-auto rounded-[18px] liquid-glass-inset p-4 font-mono text-[0.8125rem] leading-relaxed text-zinc-100">{{ result.yaml }}</pre>
        <p class="text-[0.8125rem] text-zinc-500">启动：<span class="font-mono text-zinc-300">docker compose up -d</span>。未识别的参数会在上方黄字提示，部署前请核对。</p>
      </template>
    </div>
  </div>
</template>

<script setup>
import { copyText } from '../../lib/clipboard-copy';
import { ref, computed } from 'vue';
import { IconBrandDocker } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { dockerRunToCompose } from '../../lib/docker-compose';
import { saveBlob } from '../../lib/download';

const input = ref('');
const copied = ref('');
const examples = [
  { label: 'Nginx 示例', cmd: 'docker run -d --name web -p 8080:80 -v /srv/html:/usr/share/nginx/html:ro --restart unless-stopped nginx:latest' },
  { label: '带环境变量', cmd: 'docker run -d --name db -e POSTGRES_PASSWORD=secret -e TZ=Asia/Shanghai -v pgdata:/var/lib/postgresql/data -p 5432:5432 postgres:16' },
];
const parsed = computed(() => {
  if (!input.value.trim()) return { result: null, error: '' };
  try { return { result: dockerRunToCompose(input.value), error: '' }; }
  catch (e) { return { result: null, error: e.message }; }
});
const result = computed(() => parsed.value.result);
const error = computed(() => parsed.value.error);
async function copy(t) {
  copied.value = (await copyText(t)) ? 'ok' : 'fail';
   setTimeout(() => { copied.value = ''; }, 1500);
}
async function download() {
  await saveBlob(new Blob([result.value.yaml], { type: 'text/yaml' }), 'docker-compose.yml');
}
</script>
