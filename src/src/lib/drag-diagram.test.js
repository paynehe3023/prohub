import { describe, it, expect } from 'vitest';
import {
  createShape, anchorPoint, nearestAnchor, connectorPoints, pathMidpoint,
  shapesBBox, computeSnap, wrapText, serializeDiagram, parseDiagram, DRAG_TEMPLATES,
} from './drag-diagram';

describe('anchorPoint / nearestAnchor', () => {
  const s = { x: 100, y: 50, w: 200, h: 80 };
  it('四边中点', () => {
    expect(anchorPoint(s, 'top')).toEqual({ x: 200, y: 50 });
    expect(anchorPoint(s, 'bottom')).toEqual({ x: 200, y: 130 });
    expect(anchorPoint(s, 'left')).toEqual({ x: 100, y: 90 });
    expect(anchorPoint(s, 'right')).toEqual({ x: 300, y: 90 });
  });
  it('最近锚点', () => {
    expect(nearestAnchor(s, { x: 310, y: 95 })).toBe('right');
    expect(nearestAnchor(s, { x: 190, y: 10 })).toBe('top');
  });
});

describe('connectorPoints', () => {
  const a = { x: 0, y: 0, w: 100, h: 60 };
  const b = { x: 300, y: 200, w: 100, h: 60 };
  it('直线只有两端点', () => {
    const pts = connectorPoints(a, 'right', b, 'left', 'straight');
    expect(pts).toEqual([{ x: 100, y: 30 }, { x: 300, y: 230 }]);
  });
  it('正交折线每段水平或垂直', () => {
    const pts = connectorPoints(a, 'right', b, 'left', 'ortho');
    expect(pts[0]).toEqual({ x: 100, y: 30 });
    expect(pts[pts.length - 1]).toEqual({ x: 300, y: 230 });
    for (let i = 1; i < pts.length; i++) {
      const dx = Math.abs(pts[i].x - pts[i - 1].x);
      const dy = Math.abs(pts[i].y - pts[i - 1].y);
      expect(dx < 0.01 || dy < 0.01).toBe(true);
    }
  });
  it('上下锚点正交', () => {
    const pts = connectorPoints(a, 'bottom', b, 'top', 'ortho');
    expect(pts[0]).toEqual({ x: 50, y: 60 });
    expect(pts[pts.length - 1]).toEqual({ x: 350, y: 200 });
  });
  it('混合方向 L 形', () => {
    const pts = connectorPoints(a, 'right', b, 'top', 'ortho');
    for (let i = 1; i < pts.length; i++) {
      const dx = Math.abs(pts[i].x - pts[i - 1].x);
      const dy = Math.abs(pts[i].y - pts[i - 1].y);
      expect(dx < 0.01 || dy < 0.01).toBe(true);
    }
  });
});

describe('pathMidpoint', () => {
  it('直线中点', () => {
    expect(pathMidpoint([{ x: 0, y: 0 }, { x: 100, y: 0 }])).toEqual({ x: 50, y: 0 });
  });
  it('折线按长度取中', () => {
    const mid = pathMidpoint([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }]);
    expect(mid).toEqual({ x: 100, y: 0 });
  });
});

describe('shapesBBox', () => {
  it('空返回 null', () => {
    expect(shapesBBox([])).toBeNull();
  });
  it('包围所有形状', () => {
    const bbox = shapesBBox([
      { x: 10, y: 20, w: 100, h: 50 },
      { x: 200, y: 5, w: 80, h: 40 },
    ]);
    expect(bbox).toEqual({ x: 10, y: 5, w: 270, h: 65 });
  });
});

describe('computeSnap', () => {
  const other = { x: 200, y: 100, w: 100, h: 60 };
  it('左边缘靠近时吸附并给参考线', () => {
    const { dx, guides } = computeSnap({ x: 196, y: 300, w: 80, h: 40 }, [other], 6);
    expect(dx).toBe(4);
    expect(guides).toContainEqual({ axis: 'x', v: 200 });
  });
  it('中心对齐吸附', () => {
    const { dy, guides } = computeSnap({ x: 500, y: 112, w: 80, h: 40 }, [other], 6);
    // moving 中心 y=132，other 中心 y=130
    expect(dy).toBe(-2);
    expect(guides).toContainEqual({ axis: 'y', v: 130 });
  });
  it('距离远不吸附', () => {
    const { dx, dy, guides } = computeSnap({ x: 0, y: 0, w: 50, h: 50 }, [other], 6);
    expect(dx).toBe(0);
    expect(dy).toBe(0);
    expect(guides).toEqual([]);
  });
});

describe('wrapText', () => {
  it('中文按字宽换行', () => {
    const lines = wrapText('故障处理流程图绘制', 60, 15);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join('')).toBe('故障处理流程图绘制');
  });
  it('显式换行保留', () => {
    expect(wrapText('第一行\n第二行', 500, 15)).toEqual(['第一行', '第二行']);
  });
  it('空文本一行', () => {
    expect(wrapText('', 100, 15)).toEqual(['']);
  });
});

describe('serialize / parse', () => {
  it('往返一致，含连线与自由画笔点', () => {
    const a = createShape('rect', 100, 100, { text: '开始' });
    const b = createShape('diamond', 300, 100, { text: '判断？' });
    const model = {
      shapes: [a, b],
      connectors: [{
        id: 'c1', fromId: a.id, toId: b.id, fromAnchor: 'right', toAnchor: 'left',
        label: '是', arrow: 'both', route: 'straight', color: '#ff0000', width: 2, dash: 'dashed',
      }],
    };
    const parsed = parseDiagram(serializeDiagram(model));
    expect(parsed.shapes).toHaveLength(2);
    expect(parsed.shapes[0].text).toBe('开始');
    expect(parsed.connectors[0]).toMatchObject({ label: '是', arrow: 'both', route: 'straight', dash: 'dashed' });
  });
  it('坏 JSON 抛中文错误', () => {
    expect(() => parseDiagram('{oops')).toThrow('不是有效的 JSON');
  });
  it('缺字段抛中文错误', () => {
    expect(() => parseDiagram('{"a":1}')).toThrow('格式不对');
  });
  it('丢弃指向不存在形状的连线与非法形状', () => {
    const parsed = parseDiagram(JSON.stringify({
      version: 1,
      shapes: [{ id: 'a', type: 'rect', x: 0, y: 0, w: 100, h: 50 }, { id: 'x', type: 'nope' }],
      connectors: [{ fromId: 'a', toId: 'ghost' }],
    }));
    expect(parsed.shapes).toHaveLength(1);
    expect(parsed.connectors).toHaveLength(0);
  });
  it('未来版本拒绝', () => {
    expect(() => parseDiagram(JSON.stringify({ version: 99, shapes: [], connectors: [] }))).toThrow('版本');
  });
});

describe('模板', () => {
  it('至少 4 个且连线引用有效', () => {
    expect(DRAG_TEMPLATES.length).toBeGreaterThanOrEqual(4);
    for (const t of DRAG_TEMPLATES) {
      const model = t.build();
      const ids = new Set(model.shapes.map((s) => s.id));
      expect(model.shapes.length).toBeGreaterThan(3);
      for (const c of model.connectors) {
        expect(ids.has(c.fromId)).toBe(true);
        expect(ids.has(c.toId)).toBe(true);
      }
      // 模板能过序列化往返
      expect(parseDiagram(serializeDiagram(model)).shapes).toHaveLength(model.shapes.length);
    }
  });
});

describe('遍历修复回归', () => {
  it('未知形状类型归一为矩形，不生成隐形形状', () => {
    expect(createShape('evil', 0, 0).type).toBe('rect');
  });
  it('导入工程钳制尺寸/坐标并拒绝任意 fill', () => {
    const m = parseDiagram(JSON.stringify({ version: 1, connectors: [], shapes: [
      { type: 'rect', x: 1e9, y: -1e9, w: 1e9, h: 50, fill: 'url(http://evil)' }] }));
    expect(m.shapes[0].x).toBe(20000);
    expect(m.shapes[0].w).toBe(4000);
    expect(m.shapes[0].fill).toBe('#ffffff');
  });
  it('自由画笔点超出包围盒时 bbox 包含点', () => {
    const bb = shapesBBox([{ x: 0, y: 0, w: 8, h: 8, points: [{ x: 0, y: 0 }, { x: 500, y: 300 }] }]);
    expect(bb.w).toBe(500); expect(bb.h).toBe(300);
  });
});
