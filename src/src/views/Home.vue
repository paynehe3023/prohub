<template>
  <div class="theme-page">
  <section class="home-hero relative pt-6 pb-7 md:pt-8 md:pb-8">
    <div class="hero-copy max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-[1]">
      <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full liquid-glass-inset text-[0.8125rem] font-medium hero-text-soft mb-4 md:mb-4 tracking-[-0.01em]">
        <IconSparkles class="w-3.5 h-3.5 text-ios-blue" /> {{ t('heroBadge') }}
      </div>
      <h1 class="text-[2rem] md:text-5xl lg:text-6xl font-extrabold hero-text leading-[1.05] tracking-[-0.03em]">
        {{ t('heroTitleA') }}<span class="text-ios-blue">{{ t('heroTitleB') }}</span>
      </h1>
      <p class="mt-3 md:mt-4 text-[0.9375rem] md:text-lg font-medium hero-text-soft leading-relaxed tracking-[-0.01em] max-w-xl mx-auto">
        {{ t('heroSub') }}<br/>
        {{ t('heroSub2') }}
      </p>

      <div class="mt-5 flex items-center justify-center gap-3">
        <button
          type="button"
          @click="openAbout"
          class="glass-press inline-flex items-center gap-2 rounded-full bg-blue-600 px-5 sm:px-6 py-3 whitespace-nowrap text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition-all hover:bg-blue-500 active:scale-95"
        >
          {{ t('about') }}
        </button>
        <a href="https://github.com/paynehe3023/prohub" target="_blank" rel="noopener" class="glass-press hero-glass-btn inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/25 px-5 sm:px-6 py-3 whitespace-nowrap text-sm font-semibold hero-text backdrop-blur-md transition-colors hover:bg-black/40">
          <IconBrandGithub class="w-4 h-4" /> GitHub
        </a>
        <PwaInstall />
      </div>
      <div class="hot-row scroll-fade-x mt-5 flex flex-nowrap items-center justify-start sm:justify-center gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
        <span class="hot-label shrink-0 inline-flex items-center gap-1 text-[0.8125rem] font-semibold"><IconFlame class="w-4 h-4" />{{ t('hot') }}</span>
        <router-link v-for="tool in hotTools" :key="tool.id" :to="tool.route" @click="rememberTool(tool.id)"
          class="glass-press hot-pill shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-full bg-white/90 text-slate-900 text-[0.8125rem] font-semibold shadow-sm active:scale-[0.96] transition">
          {{ tool.short }}
        </router-link>
      </div>
    </div>
  </section>

  <section id="tools" class="home-tools max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 relative z-[1] scroll-mt-16 sm:scroll-mt-20">
    <div v-if="recentTools.length" :class="{ invisible: activeCategory !== 'all' }" class="scroll-fade-x flex flex-nowrap items-center gap-2 mb-4 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
      <span class="shrink-0 text-[0.8125rem] font-medium hero-text-soft">{{ t('recent') }}</span>
      <router-link v-for="tool in recentTools" :key="tool.id" :to="tool.route" @click="rememberTool(tool.id)"
        class="shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-full liquid-glass-inset text-[0.8125rem] font-medium text-slate-700 dark:text-zinc-200 active:scale-[0.96] transition text-glass-sm">
        {{ tool.title }}
      </router-link>
    </div>
    <div class="flex flex-wrap items-center gap-2 mb-4 text-[0.8125rem]">
      <button type="button" class="px-3.5 py-1.5 rounded-full liquid-glass-inset font-medium text-slate-700 dark:text-zinc-200" @click="showSync = !showSync">收藏/最近跨设备同步</button>
      <template v-if="showSync">
        <button type="button" class="px-3.5 py-1.5 rounded-full bg-ios-blue text-white font-semibold" @click="createSyncCode">生成同步码</button>
        <span v-if="syncCode" class="font-mono font-bold tracking-widest">{{ syncCode }}</span>
        <input v-model="syncInput" maxlength="8" placeholder="输入8位同步码" class="w-32 px-3 py-1.5 rounded-full liquid-glass-inset uppercase outline-none" />
        <button type="button" class="px-3.5 py-1.5 rounded-full liquid-glass-inset font-medium" @click="pullSync">拉取合并</button>
        <span v-if="syncMsg" class="text-slate-500 dark:text-zinc-400">{{ syncMsg }}</span>
      </template>
    </div>
    <div ref="catRow" data-glass-refract="cat" class="cat-row scroll-fade-x relative flex flex-nowrap items-center gap-2 mb-6 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0"
      @pointerdown="onCatPointerDown" @pointermove="onCatPointerMove"
      @pointerup="onCatPointerUp" @pointercancel="onCatPointerCancel">
      <div ref="catLens" class="cat-spring-lens" aria-hidden="true"></div>
      <button v-for="cat in categories" :key="cat.id" :data-cat-id="cat.id" @click="selectCategory(cat.id, $event)"
        class="glass-press relative z-[1] shrink-0 whitespace-nowrap min-h-[44px] px-5 py-2 rounded-full text-[0.875rem] font-semibold tracking-[-0.01em] motion-interactive active:scale-[0.96] text-glass-sm"
        :class="activeCategory === cat.id
          ? 'cat-lens'
          : 'liquid-glass-inset text-slate-600 dark:text-zinc-300'">
        <span class="cat-label">{{ categoryLabel(cat) }}</span>
      </button>
    </div>
    <div :key="activeCategory" class="anim-stagger grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
      <ToolCard v-for="tool in filteredTools" :key="tool.id" :tool="tool" @click="rememberTool(tool.id)" />
    </div>
    <div v-if="filteredTools.length === 0" class="text-center py-20">
      <IconMoodEmpty class="w-14 h-14 mx-auto text-slate-300 dark:text-white/20 mb-3" />
      <p class="text-sm text-slate-500 dark:text-zinc-400 text-glass-sm">{{ t('emptyCat') }}</p>
    </div>
  </section>

  <section class="liquid-glass-strong mt-2 mb-4 mx-4 sm:mx-6 lg:mx-8">
    <div class="px-6 py-8">
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div class="flex items-start gap-3.5">
          <div class="flex-shrink-0 w-10 h-10 rounded-[13px] bg-ios-green/20 flex items-center justify-center">
            <IconShieldCheck class="w-5 h-5 text-ios-green" />
          </div>
          <div>
            <h3 class="font-semibold text-[0.9375rem] text-slate-900 dark:text-white text-glass">安全可靠</h3>
            <p class="text-[0.8125rem] text-slate-500 dark:text-zinc-400 text-glass-sm">所有解析在服务端完成，保护隐私安全</p>
          </div>
        </div>
        <div class="flex items-start gap-3.5">
          <div class="flex-shrink-0 w-10 h-10 rounded-[13px] bg-ios-blue/20 flex items-center justify-center">
            <IconBolt class="w-5 h-5 text-ios-blue" />
          </div>
          <div>
            <h3 class="font-semibold text-[0.9375rem] text-slate-900 dark:text-white text-glass">极速响应</h3>
            <p class="text-[0.8125rem] text-slate-500 dark:text-zinc-400 text-glass-sm">智能 UA 池 + 并发请求</p>
          </div>
        </div>
        <div class="flex items-start gap-3.5">
          <div class="flex-shrink-0 w-10 h-10 rounded-[13px] bg-ios-purple/20 flex items-center justify-center">
            <IconDeviceMobile class="w-5 h-5 text-ios-purple" />
          </div>
          <div>
            <h3 class="font-semibold text-[0.9375rem] text-slate-900 dark:text-white text-glass">全端适配</h3>
            <p class="text-[0.8125rem] text-slate-500 dark:text-zinc-400 text-glass-sm">PC / 平板 / 手机完美体验</p>
          </div>
        </div>
      </div>
    </div>
  </section>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useHead } from '@vueuse/head';
import { IconSparkles, IconBrandGithub, IconMoodEmpty, IconShieldCheck, IconBolt, IconDeviceMobile, IconFlame } from '@tabler/icons-vue';
import { tools, categories, getToolsByCategory } from '../config/tools';
import { normalizeToolId, normalizeToolIdList, readStoredToolIds } from '../lib/toolIds';
import ToolCard from '../components/ToolCard.vue';
import PwaInstall from '../components/PwaInstall.vue';
import { t, categoryLabel } from '../lib/i18n';
import { SPRING_STYLES, getSpringStyle } from '../lib/springStyle';
import { nearestIndex, interpWidth, clampCenter, isTap, coverRatio, resolveCatIndex } from '../lib/catLensDrag';
import { setLensRefraction } from '../lib/liquidRefraction';
import { loadStats } from '../lib/stats';
useHead({ title: 'proHub - 全能在线工具箱' });
const route = useRoute();
const router = useRouter();
const validCategoryIds = categories.map((c) => c.id);
const activeCategory = ref(validCategoryIds.includes(route.query.cat) ? route.query.cat : 'all');
watch(activeCategory, (id) => {
  const query = { ...route.query };
  if (id === 'all') delete query.cat; else query.cat = id;
  router.replace({ query }).catch(() => {});
});
watch(() => route.query.cat, (cat) => {
  const next = validCategoryIds.includes(cat) ? cat : 'all';
  if (next !== activeCategory.value) activeCategory.value = next;
});
const catRow = ref(null);
const catLens = ref(null);
// tier2 分类弹簧透镜：JS rAF 驱动（关系统动画也不失效）；五风格 A慢弹/B果冻/C液滴/D膨胀/E苹果
let lensState = null;
let lensRaf = 0;
let pendingLensStyle = null; // 拖拽吸附/点按指定弹簧（E），watch 消费一次
let suppressLensWatch = false; // 拖拽松手已手动起吸附动画，watch 不重复起
function placeCatLens(animate, replayFrom = null, opts = {}) {
  const row = catRow.value; const lens = catLens.value;
  if (!row || !lens) return;
  // 容器条 ::before 按滚动内容全宽（可视宽会让条在横滚后断截，截图 bug）
  row.style.setProperty('--cat-track-w', `${row.scrollWidth}px`);
  const btn = row.querySelector(`[data-cat-id="${activeCategory.value}"]`);
  if (!btn) return;
  const target = { x: btn.offsetLeft, y: btn.offsetTop, w: btn.offsetWidth, h: btn.offsetHeight };
  const paint = (x, w, sx = 1, sy = 1) => {
    // 静止内嵌小胶囊（Apple 视频：比容器矮、留边距）；浮起靠 scale 溢出容器
    lens.style.width = `${Math.max(24, w - 6)}px`; lens.style.height = `${target.h * 0.84}px`;
    lens.style.transform = `translate(${x + w / 2}px, ${target.y + target.h / 2}px) translate(-50%, -50%) scale(${sx}, ${sy})`;
  };
  if (replayFrom !== null) { // 切换风格重播：从左侧偏移处弹回当前分类，不改选择
    lensState = { x: target.x + replayFrom, w: target.w, vx: 0, vw: 0,
      l: target.x + replayFrom, r: target.x + replayFrom + target.w, vl: 0, vr: 0 };
  }
  if (!animate || !lensState) {
    lensState = { ...target, vx: 0, vw: 0, l: target.x, r: target.x + target.w, vl: 0, vr: 0 };
    paint(target.x, target.w);
    return;
  }
  if (lensState.l === undefined) { lensState.l = lensState.x; lensState.r = lensState.x + lensState.w; lensState.vl = 0; lensState.vr = 0; }
  const style = SPRING_STYLES[opts.styleKey || getSpringStyle()];
  let lift = opts.lift || 0; // 拖拽浮起量，吸附过程中衰减回 0（缩回原尺寸）
  let swellCur = 1; // 膨胀量平滑：涨起快、收缩慢（用户反馈收缩太快）
  cancelAnimationFrame(lensRaf);
  const step = () => {
    if (style.leadK) { // C 液滴：前缘先行、后缘滞后，宽度先冲过再收回
      const dir = (target.x + target.w / 2) >= (lensState.l + lensState.r) / 2 ? 1 : -1;
      const lead = dir > 0 ? 'r' : 'l'; const trail = dir > 0 ? 'l' : 'r';
      const leadT = dir > 0 ? target.x + target.w : target.x;
      const trailT = dir > 0 ? target.x : target.x + target.w;
      lensState['v' + lead] = (lensState['v' + lead] + (leadT - lensState[lead]) * style.leadK) * style.leadDamp;
      lensState[lead] += lensState['v' + lead];
      lensState['v' + trail] = (lensState['v' + trail] + (trailT - lensState[trail]) * style.trailK) * style.trailDamp;
      lensState[trail] += lensState['v' + trail];
      const x = Math.min(lensState.l, lensState.r); const w = Math.abs(lensState.r - lensState.l);
      const squash = Math.min(Math.abs(lensState['v' + lead]) * 0.002, 0.06); // 压扁减半，避免落点高度回弹的视觉反冲
      // E 苹果：液滴拖尾 + 整体膨胀（峰值约 1.20），高光随速度增强
      const swellTarget = style.swell ? 1 + style.swell * Math.min(1, Math.abs(lensState['v' + lead]) / 18) : 1;
      swellCur += (swellTarget - swellCur) * (swellTarget > swellCur ? 0.3 : 0.045); // 收缩衰减拉长，柔和可见
      const swellS = swellCur;
      lift *= 0.95; // 收缩回原尺寸衰减时间约翻倍（原 0.90）
      const liftS = 1 + 0.55 * lift;
      lens.style.setProperty('--lens-glow', Math.min(1, Math.abs(lensState['v' + lead]) / 26 + lift * 0.5).toFixed(2));
      paint(x, w, Math.max(swellS, liftS), Math.max(swellS, liftS) * (1 - squash));
      lensState.x = x; lensState.w = w;
      if (Math.abs(leadT - lensState[lead]) > 0.5 || Math.abs(trailT - lensState[trail]) > 0.5 ||
          Math.abs(lensState.vl) > 0.5 || Math.abs(lensState.vr) > 0.5 || lift > 0.02 || swellCur > 1.01) {
        lensRaf = requestAnimationFrame(step);
      } else {
        lensState = { ...target, vx: 0, vw: 0, l: target.x, r: target.x + target.w, vl: 0, vr: 0 };
        paint(target.x, target.w);
      }
      return;
    }
    lensState.vx = (lensState.vx + (target.x - lensState.x) * style.k) * style.damp;
    lensState.vw = (lensState.vw + (target.w - lensState.w) * style.k) * style.damp;
    lensState.x += lensState.vx; lensState.w += lensState.vw;
    lensState.l = lensState.x; lensState.r = lensState.x + lensState.w;
    const stretch = Math.min(Math.abs(lensState.vx) * style.stretchCoef, style.stretchCap);
    let sx = 1 + stretch; let sy = 1 - stretch / 2;
    if (style.swell) { // D 膨胀：速度越快整体越大，落点收缩
      const s = 1 + style.swell * Math.min(1, Math.abs(lensState.vx) / 18);
      sx *= s; sy = s * (1 - stretch / 4);
    }
    lift *= 0.95; // 收缩衰减放慢
    const liftS2 = 1 + 0.55 * lift;
    paint(lensState.x, lensState.w, Math.max(sx, liftS2), Math.max(sy, liftS2 * (1 - stretch / 4)));
    if (Math.abs(target.x - lensState.x) > 0.5 || Math.abs(target.w - lensState.w) > 0.5 || Math.abs(lensState.vx) > 0.5 || lift > 0.02) {
      lensRaf = requestAnimationFrame(step);
    } else {
      lensState = { ...target, vx: 0, vw: 0, l: target.x, r: target.x + target.w, vl: 0, vr: 0 };
      paint(target.x, target.w);
    }
  };
  lensRaf = requestAnimationFrame(step);
}
watch(activeCategory, () => {
  if (suppressLensWatch) { suppressLensWatch = false; return; }
  const styleKey = pendingLensStyle; pendingLensStyle = null;
  requestAnimationFrame(() => placeCatLens(true, null, styleKey ? { styleKey } : {}));
});
function onGlassTier() { requestAnimationFrame(() => placeCatLens(false)); }
let suppressCatClickUntil = 0; // 拖拽/点按已处理，吞掉随后冒泡的 click 防重复切换
function selectCategory(id, event) {
  if (Date.now() < suppressCatClickUntil) return;
  activeCategory.value = id;
  const row = catRow.value;
  const btn = event?.currentTarget;
  if (row && btn) {
    // 只横向滚动分类行本身，避免 scrollIntoView 把整个页面带偏
    row.scrollTo({ left: btn.offsetLeft - (row.clientWidth - btn.clientWidth) / 2, behavior: 'smooth' });
  }
}
/* ===== Apple Liquid Glass 分段拖拽（仅增强档 tier2）=====
   按下：透镜立即浮起放大~1.3、变清、高光增强，中心跟随指针连续移动；
   移动：沿方向拉伸、宽度在相邻分类间变形、最近分类文字放大加粗；
   松手：E 弹簧吸附最近分类、缩回、恢复模糊并切换；点按走 E 弹簧滑过去。 */
let catDrag = null;
function isTier2() { return document.documentElement.dataset.glassTier === '2'; }
function catButtons() { return [...(catRow.value?.querySelectorAll('[data-cat-id]') || [])]; }
function pointerContentX(e) {
  const row = catRow.value;
  return e.clientX - row.getBoundingClientRect().left + row.scrollLeft;
}
function setLabelCover(center, width) {
  // 文字放大随透镜覆盖度连续插值，相邻两项此消彼长；只写 transform、
  // 值没变不写，避免每帧全行样式写入（卡顿源之一）
  catButtons().forEach((b) => {
    const cover = coverRatio(center, width, b.offsetLeft + b.offsetWidth / 2, b.offsetWidth);
    const label = b.querySelector('.cat-label');
    if (!label) return;
    const next = cover > 0.01 ? `scale(${(1 + 0.08 * cover).toFixed(3)})` : '';
    if (label.style.transform !== next) label.style.transform = next;
  });
}
function clearLabelCover() {
  catButtons().forEach((b) => { const l = b.querySelector('.cat-label'); if (l) l.style.transform = ''; });
}
function onCatPointerDown(e) {
  if (!isTier2() || catDrag) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  const row = catRow.value; const lens = catLens.value;
  if (!row || !lens) return;
  e.preventDefault(); // 防选字/防图片拖拽/防长按菜单
  try { row.setPointerCapture(e.pointerId); } catch {}
  cancelAnimationFrame(lensRaf);
  const btns = catButtons();
  const centers = btns.map((b) => b.offsetLeft + b.offsetWidth / 2);
  const widths = btns.map((b) => b.offsetWidth);
  const px = clampCenter(centers, pointerContentX(e));
  const cur = lensState || { x: centers[0] - widths[0] / 2, w: widths[0] };
  catDrag = {
    pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, startT: performance.now(),
    centers, widths, btns,
    pointerX: px, clientX: e.clientX,
    center: cur.x + cur.w / 2, width: cur.w, vel: 0, lift: 0,
    y: btns[0].offsetTop, h: btns[0].offsetHeight, moved: false, raf: 0,
  };
  row.classList.add('cat-dragging');
  lens.classList.add('cat-lens-dragging');
  // 点按不挂真折射（旅行途中彩虹团，PC 录屏实测）；确认拖动后才挂弱色散，与 iPhone 观感一致
  const step = () => {
    if (!catDrag) return;
    const d = catDrag;
    // 边缘自动滚动：指针贴近行两端时滚动分类行，透镜继续跟随
    const rect = row.getBoundingClientRect();
    if (d.clientX < rect.left + 44) row.scrollLeft -= 9;
    else if (d.clientX > rect.right - 44) row.scrollLeft += 9;
    d.pointerX = clampCenter(d.centers, d.clientX - rect.left + row.scrollLeft);
    // 刚性弹簧跟随：有滞后才有拉伸感，不是硬贴指针
    d.vel = (d.vel + (d.pointerX - d.center) * 0.28) * 0.6; // 模拟：300px 跳转过冲~13%、~0.33s 贴住
    d.center += d.vel;
    const targetW = interpWidth(d.centers, d.widths, d.center);
    d.width += (targetW - d.width) * 0.35;
    d.lift += (1 - d.lift) * 0.28; // 浮起放大动画
    const stretch = Math.min(Math.abs(d.vel) * 0.007, 0.26);
    const s = 1 + 0.55 * d.lift; // 0.84h 内嵌 -> 拖时约 1.3h 溢出容器（Apple 视频）
    lens.style.width = `${Math.max(24, d.width - 6)}px`; lens.style.height = `${d.h * 0.84}px`;
    lens.style.transform = `translate(${d.center}px, ${d.y + d.h / 2}px) translate(-50%, -50%) scale(${s * (1 + stretch)}, ${s * (1 - stretch * 0.35)})`;
    lens.style.setProperty('--lens-glow', Math.min(1, 0.45 + Math.abs(d.vel) / 22).toFixed(2));
    setLabelCover(d.center, d.width * (1 + 0.55 * d.lift));
    d.raf = requestAnimationFrame(step);
  };
  catDrag.raf = requestAnimationFrame(step);
}
function onCatPointerMove(e) {
  if (!catDrag || e.pointerId !== catDrag.pointerId) return;
  e.preventDefault();
  catDrag.clientX = e.clientX;
  if (Math.hypot(e.clientX - catDrag.startX, e.clientY - catDrag.startY) > 7) {
    catDrag.moved = true;
    if (!catDrag.refractOn) { catDrag.refractOn = true; if (catLens.value) setLensRefraction(catLens.value, true); }
  }
}
function endCatDrag(e, cancelled) {
  if (!catDrag || e.pointerId !== catDrag.pointerId) return;
  const d = catDrag; catDrag = null;
  cancelAnimationFrame(d.raf);
  const row = catRow.value; const lens = catLens.value;
  row?.classList.remove('cat-dragging');
  lens?.classList.remove('cat-lens-dragging');
  if (lens) setLensRefraction(lens, false);
  clearLabelCover();
  suppressCatClickUntil = Date.now() + 400;
  const tap = !cancelled && !d.moved && isTap(e.clientX - d.startX, e.clientY - d.startY, performance.now() - d.startT);
  // 点按按手指落点选分类（透镜还在旧位置）；拖拽按透镜中心吸附；取消回当前
  const idx = resolveCatIndex({
    centers: d.centers,
    pointerX: pointerContentX(e),
    lensCenter: d.center,
    isTapGesture: tap,
    cancelled,
    currentIndex: d.btns.findIndex((b) => b.dataset.catId === activeCategory.value),
  });
  const btn = d.btns[Math.max(0, idx)];
  if (!btn) return;
  // 透镜当前几何 + 拖拽速度作为 E 弹簧初值，吸附不跳变
  lensState = {
    x: d.center - d.width / 2, w: d.width, vx: d.vel, vw: 0,
    l: d.center - d.width / 2, r: d.center + d.width / 2, vl: d.vel, vr: d.vel,
  };
  if (tap) {
    // 点按：透镜从当前位置 E 弹簧滑到点中分类（watch 消费 pendingLensStyle）
    pendingLensStyle = 'E';
    if (btn.dataset.catId !== activeCategory.value) {
      activeCategory.value = btn.dataset.catId;
    } else {
      pendingLensStyle = null;
      placeCatLens(true, null, { styleKey: 'E', lift: d.lift });
    }
    if (row) row.scrollTo({ left: btn.offsetLeft - (row.clientWidth - btn.clientWidth) / 2, behavior: 'smooth' });
  } else {
    // 拖拽松手/取消：先起吸附动画再切分类，watch 不重复起
    suppressLensWatch = true;
    const prev = activeCategory.value;
    activeCategory.value = btn.dataset.catId;
    if (prev === btn.dataset.catId) suppressLensWatch = false;
    placeCatLens(true, null, { styleKey: 'E', lift: d.lift });
    if (!cancelled && row) {
      row.scrollTo({ left: btn.offsetLeft - (row.clientWidth - btn.clientWidth) / 2, behavior: 'smooth' });
    }
  }
}
function onCatPointerUp(e) { endCatDrag(e, false); }
function onCatPointerCancel(e) { endCatDrag(e, true); }
// 热门行按使用次数取前四（/api/stats）；无数据时用默认招牌工具兜底
const HOT_FALLBACK = ['media-downloader', 'photo-bg-changer', 'privacy-mask', 'realtime-clipboard'];
const HOT_SHORT = {
  'media-downloader': '无水印解析', 'photo-bg-changer': '证件照', 'privacy-mask': '截图打码',
  'realtime-clipboard': '极速剪贴板', 'secret-message': '加密密信', 'short-link': '短链接',
  'finance-tools': '房贷个税', 'pdf-studio': 'PDF 工具', 'hardware-test': '硬件检测', 'lottery': '抽奖转盘',
  'face-blur': '人脸打码', 'photo-privacy': '照片隐私', 'mermaid': '图表绘制', 'ocr-tool': '图片识字',
  'image-studio': '图片工坊', 'media-convert': '格式转换', 'video-extractor-studio': '视频提取', 'qr-decode': '二维码识别',
};
const usageCounts = ref((() => { try { return JSON.parse(sessionStorage.getItem('prohub-usage-counts') || '{}'); } catch { return {}; } })());
onMounted(async () => {
  requestAnimationFrame(() => placeCatLens(false));
  document.fonts?.ready.then(() => placeCatLens(false)); // 字体到位后分类宽变化，容器条全宽同步
  window.addEventListener('prohub:glass-tier', onGlassTier);
  window.addEventListener('resize', onGlassTier);
  try {
    // 与 AppHeader 共用同一份 /api/stats 请求（去重，性能审计 P2）
    const data = await loadStats();
    if (data?.ok && Array.isArray(data.tools)) {
      const counts = {};
      for (const t of data.tools) counts[normalizeToolId(t.id)] = (counts[normalizeToolId(t.id)] || 0) + (t.count || 0);
      usageCounts.value = counts;
      try { sessionStorage.setItem('prohub-usage-counts', JSON.stringify(counts)); } catch {}
    }
  } catch {}
});
const hotTools = computed(() => {
  const counts = usageCounts.value;
  const ranked = tools.filter((t) => (counts[t.id] || 0) > 0)
    .sort((a, b) => (counts[b.id] || 0) - (counts[a.id] || 0)).map((t) => t.id);
  const ids = [...ranked, ...HOT_FALLBACK.filter((id) => !ranked.includes(id))].slice(0, 4);
  return ids.map((id) => { const t = tools.find((x) => x.id === id); return t && { ...t, short: HOT_SHORT[id] || t.title }; }).filter(Boolean);
});
// 工具墙固定配置顺序，不随使用量变化
const favIds = ref(readStoredToolIds('prohub-favorite-tools'));
window.addEventListener('prohub-favorites-changed', () => {
  favIds.value = readStoredToolIds('prohub-favorite-tools');
});
const filteredTools = computed(() => {
  const list = getToolsByCategory(activeCategory.value);
  if (activeCategory.value !== 'all' || !favIds.value.length) return list;
  return [...list].sort((a, b) => (favIds.value.includes(b.id) ? 1 : 0) - (favIds.value.includes(a.id) ? 1 : 0));
});
const RECENT_KEY = 'prohub-recent-tools';
const recentIds = ref(readStoredToolIds(RECENT_KEY));
const recentTools = computed(() => recentIds.value.map((id) => tools.find((t) => t.id === id)).filter(Boolean).slice(0, 5));
function rememberTool(id) {
  recentIds.value = [id, ...recentIds.value.filter((x) => x !== id)].slice(0, 5);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(recentIds.value)); } catch {}
}
const showSync = ref(false); const syncCode = ref(''); const syncInput = ref(''); const syncMsg = ref('');
async function createSyncCode() {
  try {
    const r = await fetch('/api/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ favorites: favIds.value, recent: recentIds.value }) });
    const d = await r.json(); if (!d.ok) throw new Error(d.error || '失败');
    syncCode.value = d.code; syncMsg.value = '在另一台设备输入此码拉取';
    try { localStorage.setItem('prohub-sync-code', d.code); } catch {}
  } catch (e) { syncMsg.value = '生成失败：' + e.message; }
}
async function pullSync() {
  const code = syncInput.value.trim().toUpperCase(); if (code.length !== 8) { syncMsg.value = '请输入8位同步码'; return; }
  try {
    const r = await fetch('/api/sync/' + code); const d = await r.json();
    if (!d.ok) throw new Error(d.error || '同步码不存在');
    favIds.value = normalizeToolIdList([...favIds.value, ...(d.favorites || [])]);
    recentIds.value = normalizeToolIdList([...(d.recent || []), ...recentIds.value]).slice(0, 5);
    localStorage.setItem('prohub-favorite-tools', JSON.stringify(favIds.value));
    localStorage.setItem(RECENT_KEY, JSON.stringify(recentIds.value));
    window.dispatchEvent(new Event('prohub-favorites-changed'));
    syncMsg.value = '已合并收藏与最近使用';
  } catch (e) { syncMsg.value = '拉取失败：' + e.message; }
}
onBeforeUnmount(() => {
  cancelAnimationFrame(lensRaf);
  if (catDrag) { cancelAnimationFrame(catDrag.raf); catDrag = null; }
  window.removeEventListener('prohub:glass-tier', onGlassTier);
  window.removeEventListener('resize', onGlassTier);
});
function openAbout() {
  window.dispatchEvent(new Event('prohub-open-about'));
}
</script>

<style scoped>
/* 只留一点高度防筛选时页面跳动，不再用固定大高度撑出空白 */
.home-tools {
  min-height: 320px;
}
</style>
