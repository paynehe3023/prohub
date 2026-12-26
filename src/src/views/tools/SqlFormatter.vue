<template>
  <div class="theme-page max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="SQL 格式化" />
    <div class="liquid-glass p-5 sm:p-6 space-y-4">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconDatabase class="w-4 h-4 text-ios-blue" /> 纯前端 · SQL 不上传
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">SQL 格式化</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">关键字大写、子句换行、AND/OR 缩进；字符串和注释原样保留。也可压缩成一行。</p>
      </div>
      <textarea v-model="input" rows="6" spellcheck="false" placeholder="select id, name from employees where dept_id = 10 and status = '在职' order by hire_date desc limit 20"
        class="w-full px-4 py-3.5 rounded-[18px] liquid-glass-inset text-zinc-100 placeholder:text-zinc-500 outline-none resize-y font-mono text-[0.8125rem] leading-relaxed"></textarea>
      <div class="flex flex-wrap items-center gap-2">
        <button type="button" class="px-4 py-2 rounded-full text-[0.875rem] font-medium transition-all"
          :class="mode === 'format' ? 'bg-ios-blue text-white shadow-md shadow-ios-blue/20' : 'liquid-glass-inset text-zinc-300 hover:text-white'"
          @click="mode = 'format'">格式化</button>
        <button type="button" class="px-4 py-2 rounded-full text-[0.875rem] font-medium transition-all"
          :class="mode === 'minify' ? 'bg-ios-blue text-white shadow-md shadow-ios-blue/20' : 'liquid-glass-inset text-zinc-300 hover:text-white'"
          @click="mode = 'minify'">压缩成一行</button>
        <label v-if="mode === 'format'" class="flex items-center gap-2 text-[0.875rem] text-zinc-300 cursor-pointer select-none ml-1">
          <input type="checkbox" class="w-4 h-4 accent-[#007AFF]" v-model="uppercase" /> 关键字大写
        </label>
        <span class="flex-1"></span>
        <button v-if="output" type="button" class="px-4 py-2 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition" @click="copy(output)">{{ copied==='ok' ? '已复制' : copied==='fail' ? '复制失败，请手动复制' : '复制结果' }}</button>
        <button v-if="output" type="button" class="px-4 py-2 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition" @click="input = output">结果填回输入框</button>
      </div>
      <pre v-if="output" class="overflow-auto rounded-[18px] liquid-glass-inset p-4 font-mono text-[0.8125rem] leading-relaxed text-zinc-100 whitespace-pre-wrap break-words">{{ output }}</pre>
    </div>
  </div>
</template>

<script setup>
import { copyText } from '../../lib/clipboard-copy';
import { ref, computed } from 'vue';
import { IconDatabase } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { formatSql, minifySql } from '../../lib/sql-format';

const input = ref('');
const mode = ref('format');
const uppercase = ref(true);
const copied = ref('');
const output = computed(() => {
  if (!input.value.trim()) return '';
  return mode.value === 'format' ? formatSql(input.value, { uppercase: uppercase.value }) : minifySql(input.value);
});
async function copy(t) {
  copied.value = (await copyText(t)) ? 'ok' : 'fail';
   setTimeout(() => { copied.value = ''; }, 1500);
}
</script>
