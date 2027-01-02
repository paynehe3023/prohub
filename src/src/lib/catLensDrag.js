// Apple Liquid Glass 分段拖拽的纯几何逻辑（Home.vue 分类透镜用，可单测）
// centers/widths 为各分类按钮在行内容坐标系中的中心与宽度，x 为指针内容坐标

export function nearestIndex(centers, x) {
  let best = 0; let bestDist = Infinity;
  centers.forEach((c, i) => {
    const d = Math.abs(c - x);
    if (d < bestDist) { bestDist = d; best = i; }
  });
  return best;
}

// 透镜宽度随位置在相邻分类间连续变形（Apple 透镜 morph），两端钳制
export function interpWidth(centers, widths, x) {
  if (!centers.length) return 0;
  if (x <= centers[0]) return widths[0];
  const last = centers.length - 1;
  if (x >= centers[last]) return widths[last];
  for (let i = 0; i < last; i++) {
    if (x >= centers[i] && x <= centers[i + 1]) {
      const span = centers[i + 1] - centers[i] || 1;
      const t = (x - centers[i]) / span;
      return widths[i] + (widths[i + 1] - widths[i]) * t;
    }
  }
  return widths[last];
}

export function clampCenter(centers, x) {
  if (!centers.length) return x;
  return Math.min(Math.max(x, centers[0]), centers[centers.length - 1]);
}

// 快速点按判定：位移小且时长短 → 走弹簧滑过去，不算拖拽
export function isTap(dx, dy, dtMs) {
  return Math.hypot(dx, dy) < 7 && dtMs < 350;
}

// 透镜对某按钮的覆盖比例 0~1：文字放大按覆盖度连续插值，相邻两项此消彼长
export function coverRatio(lensCenter, lensWidth, btnCenter, btnWidth) {
  const l = lensCenter - lensWidth / 2;
  const r = lensCenter + lensWidth / 2;
  const bl = btnCenter - btnWidth / 2;
  const br = btnCenter + btnWidth / 2;
  const overlap = Math.min(r, br) - Math.max(l, bl);
  return Math.min(1, Math.max(0, overlap / btnWidth));
}

// 松手目标分类：点按按手指落点算（透镜还在旧位置，用透镜中心会永远选回旧分类，
// 这是「点非选中按钮玻璃框移不过来」的根因）；拖拽按透镜中心吸附；取消回当前分类。
// pointerX/lensCenter 均为行内容坐标（已含 scrollLeft 补偿），横滚后同样准确。
export function resolveCatIndex({ centers, pointerX, lensCenter, isTapGesture, cancelled, currentIndex }) {
  if (cancelled) return Math.max(0, currentIndex);
  return nearestIndex(centers, isTapGesture ? pointerX : lensCenter);
}
