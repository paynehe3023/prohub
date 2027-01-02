//液体玻璃真折射（Chromium 内核：Chrome/Edge/360/QQ/Brave/Opera 等）
// 数学同 Kyant0/AndroidLiquidGlass 的 RoundedRectRefractionShader：
// sdRoundedRect 算距边距离，只在 refractionHeight 带内折射，circleMap 衰减。
// 网页版：JS 生成位移图喂 SVG feDisplacementMap；Safari/Firefox 不渲染
// backdrop-filter:url()，直接跳过、保持 style.css 的磨砂兜底。
// 性能：位移图最大边 150px，只生成一次，窗口 resize 后防抖重生成。

const HEIGHT = 24; // refractionHeight
const AMOUNT = 18; // refractionAmount

// 引擎判定：真折射 backdrop-filter:url(SVG) 只 Chromium 内核渲染。
// 不能用 @supports——Firefox/Safari 会误报支持 url() 却不渲染。
// 优先 userAgentData.brands 里的 Chromium 品牌（Brave/Edge/Opera 等），
// 无 brands 时退回 UA 内核字样（360/QQ 等国产 Chromium 壳带 Chrome/ 字样）。
// iOS 上所有浏览器都是 WebKit（CriOS/FxiOS/EdgiOS/OPiOS），一律模拟；
// iPad 桌面 UA 伪装 Macintosh，靠触点数识别。Firefox/Mac Safari 走模拟厚玻璃。
export function supportsRefraction(nav = {}) {
  const ua = nav.userAgent || '';
  if (/iPhone|iPad|iPod|CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua)) return false;
  if (/Macintosh/i.test(ua) && (nav.maxTouchPoints || 0) > 1) return false; // iPad 桌面 UA
  if (/Firefox\//i.test(ua)) return false;
  const brands = (nav.userAgentData && nav.userAgentData.brands) || [];
  if (brands.some((b) => /chromium/i.test(b.brand || ''))) return true;
  return /(Chrome|Chromium|Edg|OPR|QQBrowser|360SE|360EE|UBrowser|YaBrowser|Vivaldi|SamsungBrowser)\//i.test(ua);
}

export function detectGlassEngine(nav = {}) {
  return supportsRefraction(nav) ? 'refraction' : 'simulated';
}

function currentEngine() {
  const engine = detectGlassEngine(navigator);
  document.documentElement.dataset.glassEngine = engine;
  return engine === 'refraction';
}

// CSS 兜底带 !important，内联折射必须同级才能覆盖；标准+前缀一起写/清
function setBackdrop(el, value) {
  el.style.setProperty('backdrop-filter', value, 'important');
  el.style.setProperty('-webkit-backdrop-filter', value, 'important');
}
function clearBackdrop(el) {
  el.style.removeProperty('backdrop-filter');
  el.style.removeProperty('-webkit-backdrop-filter');
}


function sdRoundedRect(x, y, hw, hh, r) {
  const cx = Math.abs(x) - (hw - r);
  const cy = Math.abs(y) - (hh - r);
  const ox = Math.max(cx, 0);
  const oy = Math.max(cy, 0);
  return Math.hypot(ox, oy) - r + Math.min(Math.max(cx, cy), 0);
}

function gradSd(x, y, hw, hh, r) {
  const cx = Math.abs(x) - (hw - r);
  const cy = Math.abs(y) - (hh - r);
  if (cx >= 0 || cy >= 0) {
    const gx = Math.max(cx, 0);
    const gy = Math.max(cy, 0);
    const l = Math.hypot(gx, gy) || 1;
    return [(Math.sign(x) * gx) / l, (Math.sign(y) * gy) / l];
  }
  const gx = cy < cx ? 1 : 0;
  return [Math.sign(x) * gx, Math.sign(y) * (1 - gx)];
}

function makeDisplacementMap(w, h, radius, opts = {}) {
  const height = opts.height ?? HEIGHT;
  const amount = opts.amount ?? AMOUNT;
  const scaleRes = Math.min(1, 150 / Math.max(w, h));
  const mw = Math.max(8, Math.round(w * scaleRes));
  const mh = Math.max(8, Math.round(h * scaleRes));
  const cv = document.createElement('canvas');
  cv.width = mw;
  cv.height = mh;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(mw, mh);
  const hw = w / 2;
  const hh = h / 2;
  const r = Math.min(radius, hw, hh);
  const gradR = Math.min(r * 1.5, Math.min(hw, hh));
  for (let j = 0; j < mh; j++) {
    for (let i = 0; i < mw; i++) {
      const x = (i + 0.5) / scaleRes - hw;
      const y = (j + 0.5) / scaleRes - hh;
      const sd = sdRoundedRect(x, y, hw, hh, r);
      let dx = 0;
      let dy = 0;
      if (-sd < height) {
        const t = 1 - Math.max(-sd, 0) / height;
        const d = (1 - Math.sqrt(Math.max(0, 1 - t * t))) * amount; // circleMap
        const [gx, gy] = gradSd(x, y, hw, hh, gradR);
        const depth = 0.35; // depthEffect
        const cl = Math.hypot(x, y) || 1;
        let vx = gx + (depth * x) / cl;
        let vy = gy + (depth * y) / cl;
        const vl = Math.hypot(vx, vy) || 1;
        dx = (-d * vx) / vl; // 网页只能向内采样
        dy = (-d * vy) / vl;
      }
      const o = (j * mw + i) * 4;
      const S = amount * 2;
      img.data[o] = 128 + (dx / S) * 255;
      img.data[o + 1] = 128 + (dy / S) * 255;
      img.data[o + 2] = 128;
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return cv.toDataURL();
}

export function initLiquidRefraction() {
  if (!currentEngine()) return;

  const apply = () => {
    const el = document.querySelector('header.liquid-glass-strong');
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 4) return;
    const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 28;
    const map = makeDisplacementMap(rect.width, rect.height, radius);
    let svg = document.getElementById('liquid-refraction-defs');
    if (!svg) {
      svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.id = 'liquid-refraction-defs';
      svg.setAttribute('width', '0');
      svg.setAttribute('height', '0');
      svg.style.position = 'absolute';
      document.body.appendChild(svg);
    }
    svg.innerHTML =
      `<defs><filter id="liquid-header" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">` +
      `<feImage href="${map}" x="0" y="0" width="${rect.width}" height="${rect.height}" preserveAspectRatio="none" result="map"/>` +
      `<feDisplacementMap in="SourceGraphic" in2="map" scale="${AMOUNT * 2}" xChannelSelector="R" yChannelSelector="G"/>` +
      `</filter></defs>`;
    setBackdrop(el, 'blur(8px) saturate(150%) url(#liquid-header)');
  };

  // 等首帧布局稳定后生成；resize 防抖重生成（位移图与元素尺寸绑定）
  requestAnimationFrame(() => requestAnimationFrame(apply));
  let timer;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(apply, 250);
  });
}

// ---- 分档扩展：tier>=1 顶栏折射，tier2 顶栏强形变+右下浮动组折射；tier0 全部清除 ----
// 形变加强（2027-01-02，对照 Apple 滚动视频）：玻璃下画面边缘弯曲、内部非纯透明。
// tier2 折射带 24->34、位移 18->26，blur 7->3（先模糊饱和再位移，弯曲不被 blur 抹平，
// 内部仍有轻微模糊+饱和不是纯透）；色散保持 .98/.96 只剩边缘一线防彩虹团。
// tier1 弱一档：带 20、位移 14、blur5。分类容器 strip 只做 CSS blur+饱和（全宽位移图会拉伸糊掉）。
export function applyRefractionForTier(tier) {
  const isChromium = currentEngine();
  const targets = [];
  const header = document.querySelector('header.liquid-glass-strong');
  if (header) targets.push({ el: header, id: 'liquid-header', kind: 'header' });
  // 右下浮动组：小面积（3 颗约 90x36），tier2 真折射；tier<2 清除走 CSS
  document.querySelectorAll('.float-glass-btn').forEach((el, i) => {
    targets.push({ el, id: `liquid-float-${i}`, kind: 'float' });
  });

  if (!isChromium || tier <= 0) {
    targets.forEach(({ el }) => clearBackdrop(el));
    return;
  }
  const P = tier >= 2
    ? { height: 34, amount: 26, blur: 3, sat: 175 }
    : { height: 20, amount: 14, blur: 5, sat: 160 };
  const active = tier >= 2 ? targets : targets.filter((t) => t.kind === 'header');
  targets.forEach(({ el }) => clearBackdrop(el));

  let svg = document.getElementById('liquid-refraction-defs');
  if (!svg) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'liquid-refraction-defs';
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.style.position = 'absolute';
    document.body.appendChild(svg);
  }
  let defs = '';
  active.forEach(({ el, id, kind }) => {
    const rect = el.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) return;
    const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 28;
    // 浮动小钮带宽/位移按自身高度收：带 12、位移 10，边缘弯、内部清
    const p = kind === 'float' ? { height: 12, amount: 10, blur: 2, sat: 170 } : P;
    const map = makeDisplacementMap(rect.width, rect.height, radius, { height: p.height, amount: p.amount });
    const S = p.amount * 2;
    const img = `<feImage href="${map}" x="0" y="0" width="${rect.width}" height="${rect.height}" preserveAspectRatio="none" result="map"/>`;
    const disp = (scale, result) =>
      `<feDisplacementMap in="SourceGraphic" in2="map" scale="${scale}" xChannelSelector="R" yChannelSelector="G"${result ? ` result="${result}"` : ''}/>`;
    // tier2 色散：RGB 三通道不同位移量分离，边缘彩虹边（真物理近似）；tier1 不加，保标准档不加重
    const inner = tier >= 2
      ? img + disp(S, 'dR') +
        `<feColorMatrix in="dR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="cR"/>` +
        disp(S * 0.98, 'dG') +
        `<feColorMatrix in="dG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="cG"/>` +
        disp(S * 0.96, 'dB') +
        `<feColorMatrix in="dB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="cB"/>` +
        `<feBlend in="cR" in2="cG" mode="screen" result="cRG"/><feBlend in="cRG" in2="cB" mode="screen"/>`
      : img + disp(S);
    defs += `<filter id="${id}" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">${inner}</filter>`;
    // 先 blur+saturate 再位移：内部非纯透明，边缘弯曲保持锐利（旧顺序 url 在前 blur 在后，弯被抹平）
    setBackdrop(el, `blur(${p.blur}px) saturate(${p.sat}%) url(#${id})`);
  });
  svg.innerHTML = `<defs>${defs}</defs>`;
}

export function initTieredRefraction(getTier) {
  let timer;
  const refresh = () => requestAnimationFrame(() => applyRefractionForTier(getTier()));
  refresh();
  window.addEventListener('prohub:glass-tier', refresh);
  window.addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(refresh, 250); });
  // 路由切换后分类栏/浮动组会重挂：只在目标元素身份变化时补挂，避免频繁重生成位移图。
  // 性能审计 P2-9：观察范围收窄到 #app（目标都在里面，排除 body 上 Teleport
  // 弹窗/SVG defs 的变更），且签名检查节流到最多 2 次/秒——DOM 密集工具页
  // 每次变更都跑 querySelectorAll 是纯浪费，目标重挂晚 500ms 补上无感知。
  const sig = () => {
    const cat = document.querySelector('[data-glass-refract="cat"]');
    const floats = document.querySelectorAll('.float-glass-btn');
    return [cat, floats.length, floats[0] || null];
  };
  let last = sig();
  let checkTimer = 0;
  const check = () => {
    checkTimer = 0;
    const now = sig();
    if (now[0] !== last[0] || now[1] !== last[1] || now[2] !== last[2]) {
      last = now; clearTimeout(timer); timer = setTimeout(refresh, 60);
    }
  };
  const observer = new MutationObserver(() => {
    if (!checkTimer) checkTimer = setTimeout(check, 500);
  });
  observer.observe(document.getElementById('app') || document.body, { childList: true, subtree: true });
}

// 拖拽透镜真折射+色散（Chromium）：位移图按名义尺寸生成一次，透镜形变时拉伸复用；
// 内部几乎无模糊（Apple 视频：透镜中心清、边缘强折射彩虹边）。iPhone 跳过，靠 CSS 清晰+高光仿。
let lensFilterReady = false;
export function setLensRefraction(el, on) {
  if (!el) return;
  if (!on) { clearBackdrop(el); return; }
  if (!currentEngine()) return;
  if (!lensFilterReady) {
    const W = 180; const H = 72;
    const map = makeDisplacementMap(W, H, H / 2, { height: 14, amount: 12 }); // 形变加强一档：带 10->14、位移 9->12，色散仍只剩边缘一线
    let svg = document.getElementById('liquid-lens-defs');
    if (!svg) {
      svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.id = 'liquid-lens-defs';
      svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
      svg.style.position = 'absolute';
      document.body.appendChild(svg);
    }
    const S = 24; // 位移 18->24（原 43.2 整颗彩虹团，PC 录屏实测；点按旅行仍不挂滤镜）
    const img = `<feImage href="${map}" x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="map"/>`;
    const disp = (scale, result) =>
      `<feDisplacementMap in="SourceGraphic" in2="map" scale="${scale}" xChannelSelector="R" yChannelSelector="G" result="${result}"/>`;
    const chan = (src, row, result) =>
      `<feColorMatrix in="${src}" type="matrix" values="${row}" result="${result}"/>`;
    svg.innerHTML = `<defs><filter id="liquid-lens" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">` +
      img + disp(S, 'dR') + chan('dR', '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0', 'cR') +
      disp(S * 0.98, 'dG') + chan('dG', '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0', 'cG') +
      disp(S * 0.96, 'dB') + chan('dB', '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0', 'cB') +
      `<feBlend in="cR" in2="cG" mode="screen" result="cRG"/><feBlend in="cRG" in2="cB" mode="screen"/>` +
      `</filter></defs>`;
    lensFilterReady = true;
  }
  setBackdrop(el, 'blur(0.5px) saturate(185%) url(#liquid-lens)');
}
