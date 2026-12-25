/**
 * 截图隐私打码：遮罩变换几何纯函数。
 * 坐标系为图片像素，y 向下；angle 为度，正值在屏幕上顺时针。
 * 矩形遮罩 { x, y, w, h, angle? }，(x,y) 是未旋转时的左上角，旋转绕中心。
 * 涂抹遮罩 { points, brushSize }，旋转直接烘焙进 points，无 angle。
 */

export const MIN_MASK_SIZE = 8;

export function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

/** 角度归一化到 (-180, 180] */
export function normalizeAngle(deg) {
  let a = ((deg % 360) + 360) % 360;
  if (a > 180) a -= 360;
  return a;
}

export function rotatePoint(p, center, angleDeg) {
  const rad = degToRad(angleDeg || 0);
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = p.x - center.x;
  const dy = p.y - center.y;
  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  };
}

export function rectCenter(rect) {
  return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
}

/** 旋转矩形四角，顺序：左上、右上、右下、左下（旋转前方位） */
export function rectCorners(rect) {
  const angle = rect.angle || 0;
  const center = rectCenter(rect);
  const raw = [
    { x: rect.x, y: rect.y },
    { x: rect.x + rect.w, y: rect.y },
    { x: rect.x + rect.w, y: rect.y + rect.h },
    { x: rect.x, y: rect.y + rect.h },
  ];
  if (!angle) return raw;
  return raw.map((p) => rotatePoint(p, center, angle));
}

/** 点是否在旋转矩形内：逆旋转到矩形本地坐标再判断 */
export function pointInRotatedRect(p, rect) {
  const local = rect.angle ? rotatePoint(p, rectCenter(rect), -rect.angle) : p;
  return (
    local.x >= rect.x && local.x <= rect.x + rect.w &&
    local.y >= rect.y && local.y <= rect.y + rect.h
  );
}

/** 涂抹遮罩包围盒（含笔宽一半的外扩） */
export function strokeBounds(mask) {
  const pts = mask.points || [];
  if (!pts.length) return { x: 0, y: 0, w: 0, h: 0 };
  const pad = (mask.brushSize || 0) / 2;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  return { x: minX - pad, y: minY - pad, w: maxX - minX + pad * 2, h: maxY - minY + pad * 2 };
}

/** 遮罩的轴对齐包围盒（旋转矩形取四角外包） */
export function maskBounds(mask) {
  if (mask.kind === 'stroke') return strokeBounds(mask);
  const corners = rectCorners(mask);
  const xs = corners.map((p) => p.x);
  const ys = corners.map((p) => p.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  return { x: minX, y: minY, w: Math.max(...xs) - minX, h: Math.max(...ys) - minY };
}

/**
 * 选中框（frame）：矩形用自身几何；涂抹用包围盒、角度 0。
 * 返回 { cx, cy, w, h, angle }，手柄位置由此推导。
 */
export function selectionFrame(mask) {
  if (mask.kind === 'stroke') {
    const b = strokeBounds(mask);
    return { cx: b.x + b.w / 2, cy: b.y + b.h / 2, w: b.w, h: b.h, angle: 0 };
  }
  const c = rectCenter(mask);
  return { cx: c.x, cy: c.y, w: mask.w, h: mask.h, angle: mask.angle || 0 };
}

export function frameCorners(frame) {
  return rectCorners({
    x: frame.cx - frame.w / 2,
    y: frame.cy - frame.h / 2,
    w: frame.w,
    h: frame.h,
    angle: frame.angle,
  });
}

/** 旋转手柄位置：顶部边中点沿法线向外 offset（图片像素） */
export function rotateHandlePos(frame, offset) {
  const topMid = { x: frame.cx, y: frame.cy - frame.h / 2 };
  const handle = { x: frame.cx, y: frame.cy - frame.h / 2 - offset };
  if (!frame.angle) return { topMid, handle };
  const center = { x: frame.cx, y: frame.cy };
  return {
    topMid: rotatePoint(topMid, center, frame.angle),
    handle: rotatePoint(handle, center, frame.angle),
  };
}

/**
 * 旋转手柄位置（自动翻转）：手柄探出图片顶部（y<0，画布会裁掉点不到）时，
 * 翻到框的下方。返回的 topMid 是连接线起点的边中点（翻转时为下边中点）。
 */
export function rotateHandlePosAuto(frame, offset) {
  const pos = rotateHandlePos(frame, offset);
  if (pos.handle.y >= 0) return pos;
  const center = { x: frame.cx, y: frame.cy };
  const bottomMid = { x: frame.cx, y: frame.cy + frame.h / 2 };
  const handle = { x: frame.cx, y: frame.cy + frame.h / 2 + offset };
  if (!frame.angle) return { topMid: bottomMid, handle };
  return {
    topMid: rotatePoint(bottomMid, center, frame.angle),
    handle: rotatePoint(handle, center, frame.angle),
  };
}

// 四角相对中心的符号：左上(-,-) 右上(+,-) 右下(+,+) 左下(-,+)
const CORNER_SIGNS = [
  { sx: -1, sy: -1 },
  { sx: 1, sy: -1 },
  { sx: 1, sy: 1 },
  { sx: -1, sy: 1 },
];

/**
 * 拖角缩放旋转矩形：对角（锚点）在图片坐标中固定，角度不变，
 * 宽高不小于 MIN_MASK_SIZE，拖过锚点不翻转。
 * cornerIndex 与 rectCorners 顺序一致。
 */
export function resizeRectFromCorner(orig, cornerIndex, pointer) {
  const angle = orig.angle || 0;
  const corners = rectCorners(orig);
  const anchor = corners[(cornerIndex + 2) % 4];
  const { sx, sy } = CORNER_SIGNS[cornerIndex];
  const rad = degToRad(angle);
  const u = { x: Math.cos(rad), y: Math.sin(rad) }; // 本地 +x 轴
  const v = { x: -Math.sin(rad), y: Math.cos(rad) }; // 本地 +y 轴
  const d = { x: pointer.x - anchor.x, y: pointer.y - anchor.y };
  const projU = d.x * u.x + d.y * u.y;
  const projV = d.x * v.x + d.y * v.y;
  const w = Math.max(MIN_MASK_SIZE, sx * projU);
  const h = Math.max(MIN_MASK_SIZE, sy * projV);
  const cx = anchor.x + (sx * w / 2) * u.x + (sy * h / 2) * v.x;
  const cy = anchor.y + (sx * w / 2) * u.y + (sy * h / 2) * v.y;
  return { x: cx - w / 2, y: cy - h / 2, w, h, angle };
}

/**
 * 拖角缩放涂抹遮罩：以包围盒对角为锚缩放 points，
 * 包围盒宽高不小于 MIN_MASK_SIZE，brushSize 按平均缩放比调整。
 */
export function scaleStrokeFromCorner(orig, cornerIndex, pointer) {
  const bounds = strokeBounds(orig);
  const corners = rectCorners(bounds);
  const anchor = corners[(cornerIndex + 2) % 4];
  const corner = corners[cornerIndex];
  const rawSx = corner.x !== anchor.x ? (pointer.x - anchor.x) / (corner.x - anchor.x) : 1;
  const rawSy = corner.y !== anchor.y ? (pointer.y - anchor.y) / (corner.y - anchor.y) : 1;
  const scaleX = Math.max(rawSx, bounds.w > 0 ? MIN_MASK_SIZE / bounds.w : 1);
  const scaleY = Math.max(rawSy, bounds.h > 0 ? MIN_MASK_SIZE / bounds.h : 1);
  const points = (orig.points || []).map((p) => ({
    x: anchor.x + (p.x - anchor.x) * scaleX,
    y: anchor.y + (p.y - anchor.y) * scaleY,
  }));
  const brushSize = Math.max(2, (orig.brushSize || 0) * ((scaleX + scaleY) / 2));
  return { points, brushSize };
}

/** 绕中心旋转一组点 */
export function rotatePoints(points, center, angleDeg) {
  return (points || []).map((p) => rotatePoint(p, center, angleDeg));
}

/**
 * 角度吸附：按住 Shift 时 15° 步进；否则接近 0/90/180/270（±4°）吸附到整直角。
 * 返回归一化到 (-180, 180] 的角度。
 */
export function snapAngle(angle, { shift = false } = {}) {
  if (shift) return normalizeAngle(Math.round(angle / 15) * 15);
  const nearestQuarter = Math.round(angle / 90) * 90;
  if (Math.abs(normalizeAngle(angle - nearestQuarter)) <= 4) {
    return normalizeAngle(nearestQuarter);
  }
  return normalizeAngle(angle);
}

/** 指针相对中心的角度（度，屏幕顺时针为正） */
export function pointerAngleDeg(pointer, center) {
  return (Math.atan2(pointer.y - center.y, pointer.x - center.x) * 180) / Math.PI;
}
