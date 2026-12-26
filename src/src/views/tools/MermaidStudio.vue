<template>
  <div class="theme-page max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-3 sm:pt-6 pb-6 sm:pb-10">
    <BreadcrumbNav label="图表绘制" />
    <div class="liquid-glass p-3 sm:p-6 space-y-2.5 sm:space-y-4">
      <div class="hidden sm:block">
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconSitemap class="w-4 h-4 text-ios-blue" /> 纯前端 · 本地绘制不上传
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">图表绘制</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">
          拖拽绘制流程图、架构图、组织架构，形状连线随手拖；也可以切到代码模式用 Mermaid 文本画图。两种模式草稿分开保存，导出 PNG / SVG，全部在本浏览器完成，不上传服务器。
        </p>
      </div>

      <!-- 双模式页签：拖拽为首选默认 -->
      <div class="flex items-center gap-2" role="tablist" aria-label="绘图模式">
        <button type="button" role="tab" data-mode="drag" :aria-selected="mode === 'drag'" @click="mode = 'drag'"
          class="flex-1 sm:flex-none justify-center whitespace-nowrap px-2 sm:px-5 py-2.5 rounded-full text-[0.875rem] sm:text-[0.9375rem] font-semibold transition-all inline-flex items-center gap-1.5"
          :class="mode === 'drag' ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'">
          <IconDragDrop class="w-4.5 h-4.5 w-[18px] h-[18px]" /> 拖拽绘制
        </button>
        <button type="button" role="tab" data-mode="code" :aria-selected="mode === 'code'" @click="mode = 'code'"
          class="flex-1 sm:flex-none justify-center whitespace-nowrap px-2 sm:px-5 py-2.5 rounded-full text-[0.875rem] sm:text-[0.9375rem] font-semibold transition-all inline-flex items-center gap-1.5"
          :class="mode === 'code' ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'">
          <IconCode class="w-[18px] h-[18px]" /> 代码绘制<span class="hidden sm:inline">（Mermaid）</span>
        </button>
      </div>

      <DragDiagram v-show="mode === 'drag'" :active="mode === 'drag'" />
      <MermaidCodeEditor v-if="codeActivated" v-show="mode === 'code'" />
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue';
import { IconSitemap, IconDragDrop, IconCode } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import DragDiagram from './DragDiagram.vue';
import MermaidCodeEditor from './MermaidCodeEditor.vue';

// 分享链接（#code=）打开时直达代码模式；其余默认拖拽（首选）
const mode = ref(/#code=/.test(location.hash) ? 'code' : 'drag');
const codeActivated = ref(mode.value === 'code');
watch(mode, (m) => {
  if (m === 'code') codeActivated.value = true;
});
</script>
