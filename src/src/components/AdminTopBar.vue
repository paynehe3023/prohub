<template>
  <div class="mb-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <!-- 点图标/名称回管理后台首页，后台就是后台，不跳前台 -->
      <router-link to="/admin" class="flex items-center gap-2.5 shrink-0" title="管理后台首页">
        <div class="flex h-8 w-8 items-center justify-center rounded-[10px] bg-blue-600 shadow-md">
          <svg class="h-6 w-6" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M9 4.5h8.1c5.35 0 8.9 3.35 8.9 8.45 0 5.15-3.7 8.55-9.1 8.55H14.5v6H9V4.5Zm5.5 4.8v7.4h2.2c2.45 0 3.8-1.4 3.8-3.75 0-2.3-1.35-3.65-3.8-3.65h-2.2Z" fill="white" />
          </svg>
        </div>
        <span class="text-[1.0625rem] font-bold tracking-[-0.022em] text-slate-900 dark:text-white">proHub</span>
        <span class="rounded-full bg-ios-blue/10 px-2 py-0.5 text-[0.6875rem] font-semibold text-ios-blue">管理后台</span>
      </router-link>
      <div class="flex items-center gap-2">
        <AdminPwaInstall />
        <button v-if="authed" type="button" class="btn-ios btn-ios-glass" @click="$emit('logout')">退出登录</button>
      </div>
    </div>
    <!-- 面包屑：管理后台 / 当前分区，一键回后台首页 -->
    <nav class="mt-4 flex items-center gap-1.5 text-[0.8125rem] text-slate-500 dark:text-zinc-400" aria-label="面包屑">
      <router-link to="/admin" class="font-medium text-ios-blue hover:underline">管理后台</router-link>
      <template v-if="current">
        <span aria-hidden="true">/</span>
        <span class="text-slate-700 dark:text-zinc-200">{{ current }}</span>
      </template>
    </nav>
    <h1 class="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{{ current || '管理后台' }}</h1>
    <p v-if="subtitle" class="mt-1 text-sm text-slate-500 dark:text-zinc-400">{{ subtitle }}</p>
  </div>
</template>

<script setup>
import AdminPwaInstall from './AdminPwaInstall.vue';
defineProps({
  current: { type: String, default: '' },
  subtitle: { type: String, default: '' },
  authed: { type: Boolean, default: false },
});
defineEmits(['logout']);
</script>
