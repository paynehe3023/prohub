<template>
  <router-link :to="tool.route"
    class="tool-card-link group relative flex h-full flex-col p-4 sm:p-5 rounded-[24px] sm:rounded-[28px] motion-interactive liquid-glass hover:-translate-y-0.5 hover:shadow-[0_16px_36px_rgba(15,23,42,0.16)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ios-blue/25 dark:hover:shadow-[0_16px_36px_rgba(0,0,0,0.42)]"
    :class="{ 'opacity-50 hover:opacity-65 border-dashed': tool.status === 'coming_soon' }">
    <span v-if="tool.isNew"
      class="absolute top-3 right-3 px-2.5 py-0.5 text-[0.625rem] font-semibold tracking-wider rounded-full bg-ios-blue/20 text-ios-blue border border-ios-blue/30">
      新工具
    </span>
    <span v-if="tool.status === 'coming_soon'"
      class="absolute top-3 right-3 px-2.5 py-0.5 text-[0.625rem] font-semibold uppercase tracking-wider rounded-full bg-ios-orange/20 text-ios-orange border border-ios-orange/30">
      即将上线
    </span>
    <div class="w-9 h-9 sm:w-10 sm:h-10 rounded-[12px] sm:rounded-[13px] flex items-center justify-center mb-3 sm:mb-4 transition-transform duration-200 ease-out group-hover:scale-[1.02] shadow-sm"
      :class="iconBgClass">
      <component :is="iconComp" class="w-5 h-5" :class="iconColorClass" />
    </div>
    <h3 class="text-[0.9375rem] sm:text-base font-semibold text-slate-900 dark:text-white mb-1.5 tracking-[-0.022em] text-glass">
      {{ tool.title }}
    </h3>
    <p class="text-[0.8125rem] sm:text-sm text-slate-700 dark:text-zinc-200 leading-relaxed tracking-[-0.01em] line-clamp-2 text-glass-sm">
      {{ tool.desc }}
    </p>
    <div class="mt-auto pt-4 flex flex-wrap gap-1.5">
      <span class="px-2.5 py-0.5 text-[0.6875rem] rounded-full liquid-glass-inset text-slate-500 dark:text-zinc-400 text-glass-sm">
        {{ tool.category }}
      </span>
      <span v-if="tool.mode === 'server'" class="px-2.5 py-0.5 text-[0.6875rem] rounded-full liquid-glass-inset text-glass-sm text-ios-orange">
        需上传服务器 · 不保留任何数据
      </span>
      <span v-else-if="tool.mode === 'encrypted'" class="px-2.5 py-0.5 text-[0.6875rem] rounded-full liquid-glass-inset text-glass-sm text-ios-green">
        浏览器加密 · 服务器只存密文
      </span>
    </div>
  </router-link>
</template>

<script setup>
import { computed } from 'vue';
import { IconDownload, IconFileText, IconPhoto, IconPalette, IconArrowsExchange, IconCamera, IconNetwork, IconClipboardText, IconVideo, IconSparkles, IconFileTypePdf, IconClock, IconKey, IconLink, IconMarkdown, IconTable, IconWorld, IconGitCompare, IconUsers, IconHome, IconMoodSmile, IconTransform, IconBrandDocker, IconLock, IconDatabase, IconTerminal2, IconCertificate, IconCode, IconTextScan2, IconQrcode, IconPhotoCode, IconShieldLock, IconSitemap, IconMapPinOff, IconLockCheck, IconKeyboard, IconGift, IconFaceMask } from '@tabler/icons-vue';
const props = defineProps({ tool: { type: Object, required: true } });
const iconMap = { IconDownload, IconFileText, IconPhoto, IconPalette, IconArrowsExchange, IconCamera, IconNetwork, IconClipboardText, IconVideo, IconSparkles, IconFileTypePdf, IconClock, IconKey, IconLink, IconMarkdown, IconTable, IconWorld, IconGitCompare, IconUsers, IconHome, IconMoodSmile, IconTransform, IconBrandDocker, IconLock, IconDatabase, IconTerminal2, IconCertificate, IconCode, IconTextScan2, IconQrcode, IconPhotoCode, IconShieldLock, IconSitemap, IconMapPinOff, IconLockCheck, IconKeyboard, IconGift, IconFaceMask };
const iconComp = computed(() => iconMap[props.tool.icon] || IconDownload);
const iconBgClass = computed(() => ({ '协作同步':'bg-ios-blue/20', '媒体/去水印':'bg-ios-blue/20', '开发运维':'bg-ios-orange/20', '文本处理':'bg-ios-green/20', '实用计算':'bg-ios-purple/20' }[props.tool.category] || 'bg-white/10'));
const iconColorClass = computed(() => ({ '协作同步':'text-ios-blue', '媒体/去水印':'text-ios-blue', '开发运维':'text-ios-orange', '文本处理':'text-ios-green', '实用计算':'text-ios-purple' }[props.tool.category] || 'text-slate-500 dark:text-white/70'));
</script>
