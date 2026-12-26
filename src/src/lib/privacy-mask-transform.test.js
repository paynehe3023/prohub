import { describe, expect, it } from 'vitest';
import {
  MIN_MASK_SIZE,
  frameCorners,
  maskBounds,
  normalizeAngle,
  pointInRotatedRect,
  rectCorners,
  resizeRectFromCorner,
  rotateHandlePos,
  rotateHandlePosAuto,
  rotatePoints,
  scaleStrokeFromCorner,
  selectionFrame,
  snapAngle,
  strokeBounds,
} from './privacy-mask-transform.js';

const close = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;
const pointClose = (p, x, y, eps = 1e-6) => close(p.x, x, eps) && close(p.y, y, eps);

describe('rectCorners', () => {
  it('无角度时就是四个原角，顺序左上/右上/右下/左下', () => {
    const corners = rectCorners({ x: 10, y: 20, w: 100, h: 40 });
    expect(corners).toEqual([
      { x: 10, y: 20 },
      { x: 110, y: 20 },
      { x: 110, y: 60 },
      { x: 10, y: 60 },
    ]);
  });

  it('旋转 90° 后宽高互换、中心不变（顺时针）', () => {
    // 中心 (60,40)，100×40 旋转 90° 后外包应为 40×100
    const corners = rectCorners({ x: 10, y: 20, w: 100, h: 40, angle: 90 });
    // 左上角 (10,20) 绕中心顺时针 90° -> (80,-10)
    expect(pointClose(corners[0], 80, -10)).toBe(true);
    expect(pointClose(corners[2], 40, 90)).toBe(true);
    const b = maskBounds({ kind: 'rect', x: 10, y: 20, w: 100, h: 40, angle: 90 });
    expect(close(b.w, 40)).toBe(true);
    expect(close(b.h, 100)).toBe(true);
    expect(close(b.x + b.w / 2, 60)).toBe(true);
    expect(close(b.y + b.h / 2, 40)).toBe(true);
  });

  it('旋转 180° 后左上与右下互换', () => {
    const corners = rectCorners({ x: 0, y: 0, w: 100, h: 40, angle: 180 });
    expect(pointClose(corners[0], 100, 40)).toBe(true);
    expect(pointClose(corners[1], 0, 40)).toBe(true);
  });
});

describe('pointInRotatedRect', () => {
  const rect = { x: 100, y: 100, w: 200, h: 40, angle: 90 };
  it('旋转后沿竖直方向的点在内、原水平方向远端在外', () => {
    // 中心 (200,120)，旋转 90° 后长轴竖直：(200,210) 在内
    expect(pointInRotatedRect({ x: 200, y: 210 }, rect)).toBe(true);
    expect(pointInRotatedRect({ x: 200, y: 30 }, rect)).toBe(true);
    // 未旋转时在内的 (290,120)，旋转后应在外
    expect(pointInRotatedRect({ x: 290, y: 120 }, rect)).toBe(false);
    expect(pointInRotatedRect({ x: 200, y: 120 }, rect)).toBe(true);
  });

  it('无 angle 字段按 0 处理', () => {
    expect(pointInRotatedRect({ x: 150, y: 120 }, { x: 100, y: 100, w: 200, h: 40 })).toBe(true);
    expect(pointInRotatedRect({ x: 50, y: 120 }, { x: 100, y: 100, w: 200, h: 40 })).toBe(false);
  });

  it('45° 旋转的角部附近判定正确', () => {
    const r = { x: 0, y: 0, w: 100, h: 100, angle: 45 };
    const corners = rectCorners(r);
    // 角内侧一点（向中心挪 5%）在内，角外侧一点在外
    const c = { x: 50, y: 50 };
    const inside = { x: corners[0].x + (c.x - corners[0].x) * 0.05, y: corners[0].y + (c.y - corners[0].y) * 0.05 };
    const outside = { x: corners[0].x - (c.x - corners[0].x) * 0.05, y: corners[0].y - (c.y - corners[0].y) * 0.05 };
    expect(pointInRotatedRect(inside, r)).toBe(true);
    expect(pointInRotatedRect(outside, r)).toBe(false);
  });
});

describe('resizeRectFromCorner', () => {
  it('无旋转拖右下角：左上角固定，宽高随指针', () => {
    const out = resizeRectFromCorner({ x: 100, y: 100, w: 200, h: 40, angle: 0 }, 2, { x: 400, y: 200 });
    expect(out).toMatchObject({ x: 100, y: 100, w: 300, h: 100, angle: 0 });
  });

  it('无旋转拖左上角：右下角固定', () => {
    const out = resizeRectFromCorner({ x: 100, y: 100, w: 200, h: 40, angle: 0 }, 0, { x: 50, y: 60 });
    expect(out).toMatchObject({ x: 50, y: 60, w: 250, h: 80 });
  });

  it('拖过对角不翻转，宽高钳制到最小尺寸', () => {
    const out = resizeRectFromCorner({ x: 100, y: 100, w: 200, h: 40, angle: 0 }, 2, { x: 0, y: 0 });
    expect(out.w).toBe(MIN_MASK_SIZE);
    expect(out.h).toBe(MIN_MASK_SIZE);
    expect(out.x).toBe(100);
    expect(out.y).toBe(100);
  });

  it('旋转 90° 拖角：对角在图片坐标中固定，角度不变', () => {
    const orig = { x: 100, y: 100, w: 200, h: 40, angle: 90 };
    const anchorBefore = rectCorners(orig)[0]; // 拖右下(2)，锚点是左上(0)
    // 沿旋转后长轴方向把右下角再拉远 100px：右下角原位 + 本地 +x 方向(0,1)*100
    const cornerBefore = rectCorners(orig)[2];
    const pointer = { x: cornerBefore.x, y: cornerBefore.y + 100 };
    const out = resizeRectFromCorner(orig, 2, pointer);
    expect(out.angle).toBe(90);
    expect(close(out.w, 300)).toBe(true);
    expect(close(out.h, 40)).toBe(true);
    const anchorAfter = rectCorners(out)[0];
    expect(pointClose(anchorAfter, anchorBefore.x, anchorBefore.y, 1e-6)).toBe(true);
  });

  it('任意角度拖角后对角固定', () => {
    const orig = { x: 50, y: 80, w: 160, h: 60, angle: 30 };
    const anchorBefore = rectCorners(orig)[3]; // 拖右上(1)，锚点左下(3)
    const out = resizeRectFromCorner(orig, 1, { x: 400, y: 20 });
    const anchorAfter = rectCorners(out)[3];
    expect(pointClose(anchorAfter, anchorBefore.x, anchorBefore.y, 1e-6)).toBe(true);
    expect(out.w).toBeGreaterThan(0);
    expect(out.h).toBeGreaterThanOrEqual(MIN_MASK_SIZE);
  });
});

describe('snapAngle', () => {
  it('接近直角 ±4° 吸附，超出不吸附', () => {
    expect(snapAngle(3)).toBe(0);
    expect(snapAngle(-4)).toBe(0);
    expect(snapAngle(87)).toBe(90);
    expect(snapAngle(176)).toBe(180);
    expect(snapAngle(-92)).toBe(-90);
    expect(snapAngle(85)).toBe(85);
    expect(snapAngle(30)).toBe(30);
  });

  it('Shift 时 15° 步进吸附', () => {
    expect(snapAngle(22, { shift: true })).toBe(15);
    expect(snapAngle(23, { shift: true })).toBe(30);
    expect(snapAngle(-7, { shift: true })).toBe(0);
    expect(snapAngle(44, { shift: true })).toBe(45);
  });

  it('归一化到 (-180,180]', () => {
    expect(normalizeAngle(270)).toBe(-90);
    expect(normalizeAngle(-270)).toBe(90);
    expect(snapAngle(358)).toBe(0);
    expect(snapAngle(190, { shift: true })).toBe(-165);
  });
});

describe('涂抹遮罩变换', () => {
  const stroke = {
    kind: 'stroke',
    brushSize: 20,
    points: [{ x: 100, y: 100 }, { x: 200, y: 100 }, { x: 200, y: 160 }],
  };

  it('strokeBounds 含笔宽外扩', () => {
    expect(strokeBounds(stroke)).toEqual({ x: 90, y: 90, w: 120, h: 80 });
  });

  it('拖右下角等比放大两倍：锚点左上包围盒角固定，brushSize 同步', () => {
    const b = strokeBounds(stroke);
    const out = scaleStrokeFromCorner(stroke, 2, { x: b.x + b.w * 2, y: b.y + b.h * 2 });
    expect(out.brushSize).toBeCloseTo(40);
    expect(pointClose(out.points[0], 110, 110)).toBe(true); // 90+(100-90)*2
    const nb = strokeBounds({ ...stroke, ...out });
    expect(close(nb.x, b.x)).toBe(true);
    expect(close(nb.y, b.y)).toBe(true);
    expect(close(nb.w, b.w * 2)).toBe(true);
    expect(close(nb.h, b.h * 2)).toBe(true);
  });

  it('缩放钳制最小包围盒尺寸，不翻转', () => {
    const out = scaleStrokeFromCorner(stroke, 2, { x: 0, y: 0 });
    const nb = strokeBounds({ ...stroke, ...out });
    expect(nb.w).toBeGreaterThanOrEqual(MIN_MASK_SIZE - 1e-6);
    expect(nb.h).toBeGreaterThanOrEqual(MIN_MASK_SIZE - 1e-6);
  });

  it('rotatePoints 绕中心旋转 180°', () => {
    const out = rotatePoints([{ x: 110, y: 50 }], { x: 50, y: 50 }, 180);
    expect(pointClose(out[0], -10, 50)).toBe(true);
  });

  it('selectionFrame：涂抹用包围盒，矩形用自身几何', () => {
    expect(selectionFrame(stroke)).toMatchObject({ cx: 150, cy: 130, w: 120, h: 80, angle: 0 });
    expect(selectionFrame({ kind: 'rect', x: 0, y: 0, w: 100, h: 40, angle: 30 }))
      .toMatchObject({ cx: 50, cy: 20, w: 100, h: 40, angle: 30 });
  });

  it('rotateHandlePos 在顶部中点外侧，旋转后随框转', () => {
    const frame = { cx: 100, cy: 100, w: 200, h: 40, angle: 0 };
    const { topMid, handle } = rotateHandlePos(frame, 28);
    expect(topMid).toEqual({ x: 100, y: 80 });
    expect(handle).toEqual({ x: 100, y: 52 });
    const rotated = rotateHandlePos({ ...frame, angle: 90 }, 28);
    // 顺时针 90° 后顶部朝右：手柄在中心右侧 w? 顶部中点转到 (120,100)，手柄 (148,100)
    expect(pointClose(rotated.topMid, 120, 100)).toBe(true);
    expect(pointClose(rotated.handle, 148, 100)).toBe(true);
    expect(frameCorners(frame)).toHaveLength(4);
  });

  it('rotateHandlePosAuto：贴近图片顶部时手柄翻到框下方', () => {
    const frame = { cx: 100, cy: 30, w: 200, h: 40, angle: 0 };
    // 正常位置 y = 30-20-28 = -18 <0，应翻转到 y = 30+20+28 = 78
    const { topMid, handle } = rotateHandlePosAuto(frame, 28);
    expect(topMid).toEqual({ x: 100, y: 50 });
    expect(handle).toEqual({ x: 100, y: 78 });
    // 不贴顶时保持上方
    const normal = rotateHandlePosAuto({ ...frame, cy: 200 }, 28);
    expect(normal.handle).toEqual({ x: 100, y: 152 });
  });
});

describe('B3 边界', () => {
  it('normalizeAngle 归一化到 (-180,180]：-180 变 180，整圈变 0', () => {
    expect(normalizeAngle(-180)).toBe(180);
    expect(normalizeAngle(180)).toBe(180);
    expect(normalizeAngle(360)).toBe(0);
    expect(normalizeAngle(-360)).toBe(0);
    expect(snapAngle(182)).toBe(180);
    expect(snapAngle(-182)).toBe(180);
  });

  it('拖右上/左下角时对角锚点固定', () => {
    const orig = { x: 50, y: 80, w: 160, h: 60, angle: -25 };
    for (const corner of [1, 3]) {
      const anchor = rectCorners(orig)[(corner + 2) % 4];
      const out = resizeRectFromCorner(orig, corner, { x: 500, y: 500 });
      const after = rectCorners(out)[(corner + 2) % 4];
      expect(pointClose(after, anchor.x, anchor.y, 1e-6)).toBe(true);
      expect(out.w).toBeGreaterThanOrEqual(MIN_MASK_SIZE);
      expect(out.h).toBeGreaterThanOrEqual(MIN_MASK_SIZE);
    }
  });

  it('单点涂抹缩放：包围盒锚点固定、笔宽同步放大', () => {
    const dot = { kind: 'stroke', brushSize: 20, points: [{ x: 100, y: 100 }] };
    const out = scaleStrokeFromCorner(dot, 2, { x: 200, y: 200 });
    const nb = strokeBounds({ ...dot, ...out });
    expect(close(nb.x, 90)).toBe(true);
    expect(close(nb.y, 90)).toBe(true);
    expect(close(nb.w, 110)).toBe(true);
    expect(out.brushSize).toBeCloseTo(110);
  });

  it('空涂抹包围盒为零不报错', () => {
    expect(strokeBounds({ kind: 'stroke', points: [], brushSize: 20 }))
      .toEqual({ x: 0, y: 0, w: 0, h: 0 });
  });
});
