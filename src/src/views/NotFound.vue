<template>
  <section class="mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-24 text-center">
    <div class="liquid-glass flex w-full flex-col items-center gap-4 px-6 py-12">
      <p class="text-6xl font-black tracking-tight text-slate-800 dark:text-slate-100">404</p>
      <h1 class="text-xl font-bold text-slate-800 dark:text-slate-100">这个页面不存在</h1>
      <p class="max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        链接可能写错了，或者这个工具已经下线。回到首页看看其他工具吧。
      </p>
      <RouterLink
        to="/"
        class="btn-ios btn-ios-primary mt-2 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold"
      >
        返回首页
      </RouterLink>
    </div>
  </section>
</template>

<script setup>
import { RouterLink } from 'vue-router';
</script>
