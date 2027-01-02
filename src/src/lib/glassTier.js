//液体玻璃性能自适应分档
// tier 0 省电：无 backdrop-filter，半透明实底+高光（和卡片同款）
// tier 1 标准：浮动件磨砂 blur8/saturate150，顶栏 SDF 折射（Chromium）
// tier 2 增强：顶栏+分类栏折射、blur12/saturate180、分类弹簧透镜、卡片 hover 高光
// 卡片在任何档都不加 backdrop-filter（全卡片模糊是已验证的性能病根）。
// 判定：初始按硬件参数；运行时滚动掉帧自动降一档并记住；升档只靠初始判定或手动。

export const TIER_MANUAL_KEY = 'prohub-glass-tier-manual'; // 'auto' | '0' | '1' | '2'
export const TIER_CAP_KEY = 'prohub-glass-tier-cap'; // 自动降档记住的上限

export function detectTier(env = {}) {
  const {
    cores = 4,
    memory = null, // navigator.deviceMemory，Safari 无
    saveData = false,
    reducedTransparency = false,
    dpr = 1,
    smallTouch = false,
  } = env;
  if (saveData || reducedTransparency) return 0;
  if (cores <= 2 || (memory !== null && memory <= 2)) return 0;
  let score = 0;
  if (cores >= 8) score += 2;
  else if (cores >= 6) score += 2; // iPhone 近几代 6 核，GPU 强
  else if (cores >= 4) score += 1;
  if (memory === null && cores >= 6) score += 1; // Safari 无 deviceMemory，6 核多为近几代 iPhone
  if (memory !== null) {
    if (memory >= 8) score += 2;
    else if (memory >= 4) score += 1;
    else if (memory < 4) score -= 1;
  }
  if (smallTouch && dpr >= 3 && cores < 6) score -= 1; // 高 DPR 小屏低核：像素量大
  if (score >= 3) return 2;
  if (score >= 1) return 1;
  return 0;
}

export function resolveTier({ manual = 'auto', cap = null, detected = 1 } = {}) {
  if (manual === '0' || manual === '1' || manual === '2') return Number(manual);
  const capped = cap === null || cap === undefined ? detected : Math.min(detected, Number(cap));
  return Math.max(0, Math.min(2, capped));
}

// 冷窗保护（性能审计 P1-3）：首访前约 10 秒是壁纸解码+预载解析+玻璃重绘的
// 拥塞期，此时滚动掉帧是瞬时拥塞不是设备不行。load 后 10s 内不采样降档，
// 避免把 cap 误持久化；cap 持久化本身保留（稳态真掉帧仍记住）。
export const DOWNGRADE_GRACE_MS = 10000;
export function isInDowngradeGrace(now, loadAt) {
  // loadAt 为 null 表示 load 尚未触发，同样在拥塞期；但慢网 load 可能迟迟不来，
  // 导航后 30s 封顶，避免保护期无限延长、真掉帧永远不降
  if (loadAt === null || loadAt === undefined) return now < 30000;
  return now - loadAt < DOWNGRADE_GRACE_MS;
}

// intervals: 帧间隔 ms 数组（滚动/交互期间采样）。持续掉帧才降，防误判。
export function shouldDowngrade(intervals) {
  if (!Array.isArray(intervals) || intervals.length < 30) return false;
  const total = intervals.reduce((a, b) => a + b, 0);
  if (total < 1500) return false; // 至少约 1.5 秒持续采样
  const avgFps = (intervals.length / total) * 1000;
  const longRatio = intervals.filter((v) => v > 50).length / intervals.length;
  return avgFps < 45 || longRatio > 0.2;
}

function readEnv() {
  const nav = navigator;
  return {
    cores: nav.hardwareConcurrency || 4,
    memory: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
    saveData: Boolean(nav.connection && nav.connection.saveData),
    reducedTransparency: window.matchMedia('(prefers-reduced-transparency: reduce)').matches,
    dpr: window.devicePixelRatio || 1,
    smallTouch: window.matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600,
  };
}

let state = { manual: 'auto', tier: 1, detected: 1 };

export function getGlassTierState() {
  return { ...state };
}

function applyTier(tier, manual) {
  state = { ...state, tier, manual };
  document.documentElement.dataset.glassTier = String(tier);
  window.dispatchEvent(new CustomEvent('prohub:glass-tier', { detail: { tier, manual } }));
}

export function setManualTier(value) {
  const manual = ['0', '1', '2'].includes(String(value)) ? String(value) : 'auto';
  try { localStorage.setItem(TIER_MANUAL_KEY, manual); } catch {}
  if (manual === 'auto') {
    // 回到自动时清掉旧降档上限，重新按硬件判定（运行时再掉帧会重新降）
    try { localStorage.removeItem(TIER_CAP_KEY); } catch {}
    applyTier(state.detected, manual);
  } else {
    applyTier(Number(manual), manual);
  }
  return getGlassTierState();
}

function downgradeOnce() {
  if (state.manual !== 'auto' || state.tier <= 0) return false;
  const next = state.tier - 1;
  try { localStorage.setItem(TIER_CAP_KEY, String(next)); } catch {}
  applyTier(next, 'auto');
  return true;
}

// 滚动/交互期间采样帧间隔；空闲不跑 rAF，不耗电。手动档不自动降。
function initFrameMonitor() {
  let rafId = 0;
  let last = 0;
  let intervals = [];
  let activeUntil = 0;
  let cooldownUntil = 0;
  // 冷窗保护：load 时刻起 10s 内不采样（见 isInDowngradeGrace）
  let loadAt = document.readyState === 'complete' ? performance.now() : null;
  if (loadAt === null) {
    window.addEventListener('load', () => { loadAt = performance.now(); }, { once: true });
  }

  const loop = (now) => {
    rafId = 0;
    if (document.hidden) { intervals = []; last = 0; return; }
    if (isInDowngradeGrace(now, loadAt)) {
      // 拥塞期帧间隔不计入样本，免得保护期一过就拿旧样本误降
      intervals = [];
      last = now;
      if (now < activeUntil) rafId = requestAnimationFrame(loop);
      else last = 0;
      return;
    }
    if (last) {
      const dt = now - last;
      if (dt > 0 && dt < 250) intervals.push(dt); // >250ms 是切后台/卡死恢复，不计
      // 只看最近约 2 秒
      let sum = 0;
      let cut = intervals.length;
      while (cut > 0 && sum < 2000) { cut -= 1; sum += intervals[cut]; }
      if (cut > 0) intervals = intervals.slice(cut);
      if (now > cooldownUntil && shouldDowngrade(intervals)) {
        if (downgradeOnce()) {
          intervals = [];
          cooldownUntil = now + 8000; // 降档后冷却，避免连降到 0
        }
      }
    }
    last = now;
    if (now < activeUntil) rafId = requestAnimationFrame(loop);
    else { intervals = []; last = 0; }
  };

  const poke = () => {
    if (state.manual !== 'auto' || state.tier <= 0) return;
    activeUntil = performance.now() + 2600;
    if (!rafId) { last = 0; rafId = requestAnimationFrame(loop); }
  };
  window.addEventListener('scroll', poke, { passive: true });
  window.addEventListener('touchmove', poke, { passive: true });
  window.addEventListener('wheel', poke, { passive: true });
  window.addEventListener('pointerdown', poke, { passive: true });
}

// tier2 动态镜面高光：指针位置写 CSS 变量（只改变量，不加 backdrop-filter）；触屏按下/拖动也跟手指
function initCardHighlight() {
  let pending = null;
  let rafId = 0;
  const onPointer = (e) => {
    if (state.tier !== 2) return;
    // 只在按压/拖拽时更新高光，不常驻跟随（iPhone 滚动/滑动卡顿源之一）
    if (e.type === 'pointermove' && !(e.buttons > 0)) return;
    const card = e.target.closest && e.target.closest(
      'header.liquid-glass-strong, [data-glass-refract="cat"], .cat-spring-lens, .liquid-glass, .liquid-glass-inset, .tool-card-link');
    if (!card) return;
    pending = { card, x: e.clientX, y: e.clientY };
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      if (!pending) return;
      const r = pending.card.getBoundingClientRect();
      pending.card.style.setProperty('--glass-mx', `${(((pending.x - r.left) / r.width) * 100).toFixed(1)}%`);
      pending.card.style.setProperty('--glass-my', `${(((pending.y - r.top) / r.height) * 100).toFixed(1)}%`);
      pending = null;
    });
  };
  window.addEventListener('pointermove', onPointer, { passive: true });
  window.addEventListener('pointerdown', onPointer, { passive: true });
}

export function initGlassTier() {
  state.detected = detectTier(readEnv());
  let manual = 'auto';
  let cap = null;
  try {
    manual = localStorage.getItem(TIER_MANUAL_KEY) || 'auto';
    const rawCap = localStorage.getItem(TIER_CAP_KEY);
    cap = rawCap === null ? null : Number(rawCap);
  } catch {}
  applyTier(resolveTier({ manual, cap, detected: state.detected }), manual);
  initFrameMonitor();
  initCardHighlight();
  return getGlassTierState();
}
