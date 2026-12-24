<template>
  <div class="theme-page max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="Linux 命令解释器" />
    <div class="liquid-glass p-5 sm:p-6 space-y-4">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconTerminal2 class="w-4 h-4 text-ios-blue" /> 纯前端 · 即时拆解
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">Linux 命令解释器</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">贴一条命令，逐段解释每个参数是干什么的。执行陌生命令前先看懂它。</p>
      </div>
      <textarea v-model="input" rows="3" spellcheck="false" placeholder="例如 sudo tar -xzvf app.tar.gz -C /opt && systemctl restart nginx"
        class="w-full px-4 py-3.5 rounded-[18px] liquid-glass-inset text-zinc-100 placeholder:text-zinc-500 outline-none resize-y font-mono text-[0.8125rem] leading-relaxed"></textarea>
      <div class="flex flex-wrap gap-2">
        <button v-for="ex in examples" :key="ex" type="button" @click="input = ex"
          class="px-3 py-1.5 rounded-full liquid-glass-inset text-[0.75rem] font-mono text-zinc-300 hover:text-white transition">{{ ex }}</button>
      </div>
      <div v-if="danger" class="rounded-xl border border-ios-red/40 bg-ios-red/10 px-3 py-2 text-[0.8125rem] text-ios-red">{{ danger }}</div>
      <ul v-if="parts" class="space-y-1.5">
        <li v-for="(p, i) in parts" :key="i" class="flex items-baseline gap-3 rounded-[14px] liquid-glass-inset px-4 py-2.5">
          <code class="font-mono text-[0.875rem] shrink-0 max-w-[45%] break-all" :class="kindClass(p.kind)">{{ p.token }}</code>
          <span class="text-[0.875rem] text-zinc-300">{{ p.desc }}</span>
        </li>
      </ul>
      <p class="text-[0.8125rem] text-zinc-500">内置常用命令与参数词典，冷门参数会标注未收录；解释仅供参考，执行前请结合 man 手册确认。</p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { IconTerminal2 } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { explainCommand } from '../../lib/command-explain';

const input = ref('docker run -d --name web -p 8080:80 -v /srv/html:/usr/share/nginx/html:ro --restart unless-stopped nginx');
const examples = [
  'sudo tar -xzvf app.tar.gz -C /opt',
  'ssh -i ~/.ssh/id_rsa -p 2222 user@192.168.1.1',
  'ps aux | grep nginx',
  'find /var/log -name "*.log" -mtime +7 -delete',
  'curl -X POST -H "Content-Type: application/json" -d \'{"a":1}\' https://api.example.com',
];
const parts = computed(() => explainCommand(input.value));
const danger = computed(() => {
  const s = input.value;
  if (/rm\s+(-[a-z]*r[a-z]*f|-[a-z]*f[a-z]*r)\s+(\/|~|\*)/.test(s)) return '危险：递归强制删除根目录/家目录，执行前务必确认路径';
  if (/chmod\s+(-R\s+)?777/.test(s)) return '注意：777 把权限全放开，生产环境慎用';
  if (/curl[^|]*\|\s*(sudo\s+)?(ba)?sh/.test(s)) return '注意：把远程脚本直接管道执行，先下载下来看一遍再跑';
  if (/dd\s+.*of=\/dev\//.test(s)) return '危险：dd 直接写磁盘设备，目标写错数据全没';
  return '';
});
const kindClass = (kind) => ({
  cmd: 'text-ios-blue font-bold', sub: 'text-ios-green font-semibold',
  flag: 'text-ios-orange', op: 'text-ios-purple font-bold',
  value: 'text-zinc-100', arg: 'text-zinc-200',
}[kind] || 'text-zinc-200');
</script>
