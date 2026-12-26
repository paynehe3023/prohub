// 拖拽图表编辑器的数据模型与纯几何逻辑（无 DOM 依赖，可单测）
// 模型：shapes[] / connectors[] 纯 JSON，可序列化存 localStorage / 导出工程文件

export const DIAGRAM_VERSION = 1;

export const SHAPE_TYPES = [
  { type: 'rect', label: '矩形', w: 150, h: 64 },
  { type: 'roundRect', label: '圆角矩形', w: 150, h: 64 },
  { type: 'diamond', label: '菱形判断', w: 160, h: 96 },
  { type: 'ellipse', label: '椭圆起止', w: 150, h: 72 },
  { type: 'parallelogram', label: '平行四边形', w: 170, h: 64 },
  { type: 'cylinder', label: '数据库', w: 130, h: 96 },
  { type: 'document', label: '文档', w: 140, h: 88 },
  { type: 'cloud', label: '云', w: 170, h: 100 },
  { type: 'text', label: '文本框', w: 160, h: 44 },
  { type: 'freehand', label: '自由画笔', w: 0, h: 0 },
];

export const ANCHORS = ['top', 'right', 'bottom', 'left'];

export const FILL_PRESETS = ['#ffffff', '#dbeafe', '#dcfce7', '#fef9c3', '#fee2e2', '#e9d5ff', '#ffedd5', '#e4e4e7', '#0a84ff', '#30d158'];
export const STROKE_PRESETS = ['#3f3f46', '#0a84ff', '#30d158', '#ff9f0a', '#ff453a', '#bf5af2', '#64d2ff', '#000000'];

let uidSeq = 0;
export function uid(prefix = 's') {
  uidSeq += 1;
  return `${prefix}${Date.now().toString(36)}${uidSeq.toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
}

export function createShape(type, cx, cy, overrides = {}) {
  const def = SHAPE_TYPES.find((s) => s.type === type) || SHAPE_TYPES[0];
  type = def.type; // 未知类型（如外部拖入的文本）归一为矩形，避免生成渲染不出的隐形形状
  const w = overrides.w ?? def.w;
  const h = overrides.h ?? def.h;
  return {
    id: uid('s'),
    type,
    x: Math.round(cx - w / 2),
    y: Math.round(cy - h / 2),
    w,
    h,
    text: overrides.text ?? (type === 'text' ? '文本' : def.label.replace(/判断|起止/, '')),
    fill: type === 'text' ? 'transparent' : '#ffffff',
    stroke: '#3f3f46',
    strokeWidth: 1.6,
    fontSize: 15,
    textColor: '#27272a',
    points: type === 'freehand' ? [] : undefined,
    ...overrides,
  };
}

export function anchorPoint(shape, anchor) {
  const { x, y, w, h } = shape;
  switch (anchor) {
    case 'top': return { x: x + w / 2, y };
    case 'bottom': return { x: x + w / 2, y: y + h };
    case 'left': return { x, y: y + h / 2 };
    case 'right': return { x: x + w, y: y + h / 2 };
    default: return { x: x + w / 2, y: y + h / 2 };
  }
}

export function nearestAnchor(shape, point) {
  let best = 'right';
  let bestDist = Infinity;
  for (const a of ANCHORS) {
    const p = anchorPoint(shape, a);
    const d = (p.x - point.x) ** 2 + (p.y - point.y) ** 2;
    if (d < bestDist) { bestDist = d; best = a; }
  }
  return best;
}

const ANCHOR_DIR = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] };

// 连线路径点：straight 直线两点；ortho 正交折线（出入方向沿锚点法线）
export function connectorPoints(fromShape, fromAnchor, toShape, toAnchor, route = 'ortho') {
  const p1 = anchorPoint(fromShape, fromAnchor);
  const p2 = anchorPoint(toShape, toAnchor);
  if (route === 'straight') return [p1, p2];
  const [dx1, dy1] = ANCHOR_DIR[fromAnchor];
  const [dx2, dy2] = ANCHOR_DIR[toAnchor];
  const stub = 24;
  const a = { x: p1.x + dx1 * stub, y: p1.y + dy1 * stub };
  const b = { x: p2.x + dx2 * stub, y: p2.y + dy2 * stub };
  const horiz1 = dx1 !== 0;
  const horiz2 = dx2 !== 0;
  let pts;
  if (horiz1 && horiz2) {
    const midX = (a.x + b.x) / 2;
    pts = [p1, a, { x: midX, y: a.y }, { x: midX, y: b.y }, b, p2];
  } else if (!horiz1 && !horiz2) {
    const midY = (a.y + b.y) / 2;
    pts = [p1, a, { x: a.x, y: midY }, { x: b.x, y: midY }, b, p2];
  } else if (horiz1 && !horiz2) {
    pts = [p1, a, { x: b.x, y: a.y }, b, p2];
  } else {
    pts = [p1, a, { x: a.x, y: b.y }, b, p2];
  }
  // 去掉相邻重复点
  return pts.filter((p, i) => i === 0 || Math.abs(p.x - pts[i - 1].x) > 0.01 || Math.abs(p.y - pts[i - 1].y) > 0.01);
}

export function pointsToPath(pts) {
  if (!pts.length) return '';
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${round2(p.x)},${round2(p.y)}`).join(' ');
}

export function pathMidpoint(pts) {
  if (!pts.length) return { x: 0, y: 0 };
  if (pts.length === 1) return pts[0];
  let total = 0;
  const segs = [];
  for (let i = 1; i < pts.length; i++) {
    const len = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    segs.push(len);
    total += len;
  }
  let remain = total / 2;
  for (let i = 0; i < segs.length; i++) {
    if (remain <= segs[i]) {
      const t = segs[i] === 0 ? 0 : remain / segs[i];
      return {
        x: pts[i].x + (pts[i + 1].x - pts[i].x) * t,
        y: pts[i].y + (pts[i + 1].y - pts[i].y) * t,
      };
    }
    remain -= segs[i];
  }
  return pts[pts.length - 1];
}

function round2(n) { return Math.round(n * 100) / 100; }

export function shapesBBox(shapes, connectors = [], shapeById = null) {
  if (!shapes.length) return null;
  let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity;
  for (const s of shapes) {
    minX = Math.min(minX, s.x); minY = Math.min(minY, s.y);
    maxX = Math.max(maxX, s.x + s.w); maxY = Math.max(maxY, s.y + s.h);
    // 自由画笔的点可能超出 x/y/w/h（导入工程时），导出裁边要把点算进去
    if (Array.isArray(s.points)) {
      for (const pt of s.points) {
        minX = Math.min(minX, pt.x); minY = Math.min(minY, pt.y);
        maxX = Math.max(maxX, pt.x); maxY = Math.max(maxY, pt.y);
      }
    }
  }
  if (shapeById) {
    for (const c of connectors) {
      const a = shapeById(c.fromId); const b = shapeById(c.toId);
      if (!a || !b) continue;
      for (const p of connectorPoints(a, c.fromAnchor, b, c.toAnchor, c.route)) {
        minX = Math.min(minX, p.x); minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y);
      }
    }
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

// 移动吸附：moving 是移动中的包围盒，others 是其它形状；返回修正量与参考线
export function computeSnap(moving, others, threshold = 6) {
  let dx = 0; let dy = 0;
  const guides = [];
  const xLines = [
    { v: moving.x, kind: 'edge' },
    { v: moving.x + moving.w / 2, kind: 'center' },
    { v: moving.x + moving.w, kind: 'edge' },
  ];
  const yLines = [
    { v: moving.y, kind: 'edge' },
    { v: moving.y + moving.h / 2, kind: 'center' },
    { v: moving.y + moving.h, kind: 'edge' },
  ];
  let bestX = threshold + 1; let guideX = null;
  let bestY = threshold + 1; let guideY = null;
  for (const o of others) {
    for (const ov of [o.x, o.x + o.w / 2, o.x + o.w]) {
      for (const ml of xLines) {
        const diff = ov - ml.v;
        if (Math.abs(diff) < bestX) { bestX = Math.abs(diff); dx = diff; guideX = ov; }
      }
    }
    for (const ov of [o.y, o.y + o.h / 2, o.y + o.h]) {
      for (const ml of yLines) {
        const diff = ov - ml.v;
        if (Math.abs(diff) < bestY) { bestY = Math.abs(diff); dy = diff; guideY = ov; }
      }
    }
  }
  if (guideX !== null && bestX <= threshold) guides.push({ axis: 'x', v: guideX });
  else dx = 0;
  if (guideY !== null && bestY <= threshold) guides.push({ axis: 'y', v: guideY });
  else dy = 0;
  return { dx, dy, guides };
}

// 文本换行：CJK 按 1em、ASCII 按 0.55em 估宽
export function charWidth(ch, fontSize) {
  return /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]/.test(ch)
    ? fontSize
    : fontSize * 0.55;
}

export function wrapText(text, maxWidth, fontSize) {
  const lines = [];
  for (const rawLine of String(text ?? '').split('\n')) {
    if (!rawLine) { lines.push(''); continue; }
    let cur = '';
    let curW = 0;
    for (const ch of rawLine) {
      const w = charWidth(ch, fontSize);
      if (cur && curW + w > maxWidth) {
        lines.push(cur);
        cur = ch;
        curW = w;
      } else {
        cur += ch;
        curW += w;
      }
    }
    lines.push(cur);
  }
  return lines.length ? lines : [''];
}

// 形状内文字可用宽度（菱形/椭圆/云等收窄）
export function textMaxWidth(shape) {
  const factor = { diamond: 0.52, ellipse: 0.68, cloud: 0.62, cylinder: 0.8, parallelogram: 0.78 }[shape.type] ?? 0.88;
  return Math.max(24, shape.w * factor);
}

export function cloneModel(model) {
  return JSON.parse(JSON.stringify(model));
}

export function serializeDiagram(model) {
  return JSON.stringify({ app: 'prohub-diagram', version: DIAGRAM_VERSION, shapes: model.shapes, connectors: model.connectors }, null, 2);
}

const VALID_TYPES = new Set(SHAPE_TYPES.map((s) => s.type));

function num(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export function parseDiagram(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('文件不是有效的 JSON，无法导入');
  }
  if (!data || !Array.isArray(data.shapes) || !Array.isArray(data.connectors)) {
    throw new Error('文件格式不对：缺少 shapes/connectors，这不是 proHub 图表工程文件');
  }
  if (data.version !== undefined && Number(data.version) > DIAGRAM_VERSION) {
    throw new Error(`工程文件版本 ${data.version} 比当前工具支持的 ${DIAGRAM_VERSION} 新，请更新后再导入`);
  }
  if (data.shapes.length > 2000 || data.connectors.length > 4000) {
    throw new Error('工程文件内容过多（形状超过 2000 个），已拒绝导入');
  }
  const clampCoord = (v, fb) => Math.min(20000, Math.max(-20000, num(v, fb)));
  const safeColor = (v, fb) => (typeof v === 'string' && (/^#[0-9a-fA-F]{3,8}$/.test(v) || v === 'transparent') ? v : fb);
  const shapes = [];
  const ids = new Set();
  for (const raw of data.shapes) {
    if (!raw || !VALID_TYPES.has(raw.type)) continue;
    const shape = {
      id: typeof raw.id === 'string' && raw.id ? raw.id : uid('s'),
      type: raw.type,
      x: clampCoord(raw.x, 0), y: clampCoord(raw.y, 0),
      w: Math.min(4000, Math.max(8, num(raw.w, 120))), h: Math.min(4000, Math.max(8, num(raw.h, 56))),
      text: typeof raw.text === 'string' ? raw.text.slice(0, 500) : '',
      fill: safeColor(raw.fill, '#ffffff'),
      stroke: safeColor(raw.stroke, '#3f3f46'),
      strokeWidth: Math.min(12, Math.max(0.5, num(raw.strokeWidth, 1.6))),
      fontSize: Math.min(64, Math.max(9, num(raw.fontSize, 15))),
      textColor: safeColor(raw.textColor, '#27272a'),
    };
    if (raw.type === 'freehand' && Array.isArray(raw.points)) {
      shape.points = raw.points
        .filter((p) => p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y)))
        .slice(0, 5000)
        .map((p) => ({ x: Number(p.x), y: Number(p.y) }));
    }
    if (ids.has(shape.id)) shape.id = uid('s');
    ids.add(shape.id);
    shapes.push(shape);
  }
  const connectors = [];
  for (const raw of data.connectors) {
    if (!raw || !ids.has(raw.fromId) || !ids.has(raw.toId) || raw.fromId === raw.toId) continue;
    connectors.push({
      id: typeof raw.id === 'string' && raw.id ? raw.id : uid('c'),
      fromId: raw.fromId,
      toId: raw.toId,
      fromAnchor: ANCHORS.includes(raw.fromAnchor) ? raw.fromAnchor : 'right',
      toAnchor: ANCHORS.includes(raw.toAnchor) ? raw.toAnchor : 'left',
      label: typeof raw.label === 'string' ? raw.label.slice(0, 100) : '',
      arrow: ['end', 'both', 'none'].includes(raw.arrow) ? raw.arrow : 'end',
      route: raw.route === 'straight' ? 'straight' : 'ortho',
      color: safeColor(raw.color, '#52525b'),
      width: Math.min(10, Math.max(0.5, num(raw.width, 1.8))),
      dash: raw.dash === 'dashed' ? 'dashed' : 'solid',
    });
  }
  return { shapes, connectors };
}

// ---------- 模板 ----------
function S(type, x, y, text, extra = {}) {
  const def = SHAPE_TYPES.find((s) => s.type === type);
  return {
    id: uid('s'), type, x, y,
    w: extra.w ?? def.w, h: extra.h ?? def.h,
    text, fill: extra.fill ?? '#ffffff', stroke: extra.stroke ?? '#3f3f46',
    strokeWidth: 1.6, fontSize: extra.fontSize ?? 15, textColor: '#27272a',
  };
}
function C(from, fromAnchor, to, toAnchor, label = '', extra = {}) {
  return {
    id: uid('c'), fromId: from.id, toId: to.id, fromAnchor, toAnchor, label,
    arrow: 'end', route: extra.route ?? 'ortho', color: '#52525b', width: 1.8, dash: 'solid',
  };
}

export const DRAG_TEMPLATES = [
  {
    key: 'incident',
    label: '故障处理流程',
    build() {
      const start = S('ellipse', 320, 20, '收到告警', { fill: '#fee2e2' });
      const check = S('rect', 320, 130, '确认影响范围');
      const judge = S('diamond', 320, 235, '核心业务受影响？');
      const escalate = S('rect', 560, 250, '升级值班经理\n拉应急群', { fill: '#fef9c3' });
      const fix = S('rect', 320, 385, '定位根因并修复');
      const verify = S('diamond', 320, 490, '验证恢复？');
      const record = S('document', 90, 505, '记录复盘');
      const end = S('ellipse', 320, 630, '关闭工单', { fill: '#dcfce7' });
      return {
        shapes: [start, check, judge, escalate, fix, verify, record, end],
        connectors: [
          C(start, 'bottom', check, 'top'),
          C(check, 'bottom', judge, 'top'),
          C(judge, 'right', escalate, 'left', '是'),
          C(escalate, 'bottom', fix, 'right'),
          C(judge, 'bottom', fix, 'top', '否'),
          C(fix, 'bottom', verify, 'top'),
          C(verify, 'left', record, 'right', '否，继续排查'),
          C(record, 'bottom', fix, 'left'),
          C(verify, 'bottom', end, 'top', '是'),
        ],
      };
    },
  },
  {
    key: 'arch',
    label: '系统架构图',
    build() {
      const user = S('ellipse', 60, 170, '用户', { fill: '#dbeafe' });
      const cdn = S('cloud', 260, 55, 'CDN');
      const nginx = S('rect', 275, 185, 'Nginx 反向代理');
      const app = S('roundRect', 500, 185, '应用服务', { fill: '#dcfce7' });
      const db = S('cylinder', 740, 90, 'MySQL');
      const cache = S('cylinder', 740, 250, 'Redis 缓存', { fill: '#fee2e2' });
      const mq = S('parallelogram', 500, 340, '消息队列');
      const worker = S('roundRect', 740, 410, '异步 Worker');
      return {
        shapes: [user, cdn, nginx, app, db, cache, mq, worker],
        connectors: [
          C(user, 'right', nginx, 'left', 'HTTPS'),
          C(user, 'top', cdn, 'left', '静态资源'),
          C(cdn, 'bottom', nginx, 'top'),
          C(nginx, 'right', app, 'left'),
          C(app, 'right', db, 'left', '读写'),
          C(app, 'bottom', cache, 'top', '缓存'),
          C(app, 'bottom', mq, 'top', '投递任务'),
          C(mq, 'right', worker, 'left'),
          C(worker, 'top', db, 'bottom'),
        ],
      };
    },
  },
  {
    key: 'approval',
    label: '审批流程',
    build() {
      const start = S('ellipse', 110, 20, '提交申请', { fill: '#dbeafe' });
      const manager = S('rect', 110, 125, '直属主管审批');
      const judge = S('diamond', 95, 230, '金额 > 1 万？');
      const director = S('rect', 350, 245, '部门总监审批');
      const finance = S('rect', 350, 385, '财务复核');
      const pay = S('rect', 110, 400, '出纳付款', { fill: '#dcfce7' });
      const end = S('ellipse', 110, 525, '流程结束');
      const reject = S('document', 590, 245, '退回修改', { fill: '#fee2e2' });
      return {
        shapes: [start, manager, judge, director, finance, pay, end, reject],
        connectors: [
          C(start, 'bottom', manager, 'top'),
          C(manager, 'bottom', judge, 'top'),
          C(judge, 'right', director, 'left', '是'),
          C(director, 'bottom', finance, 'top'),
          C(finance, 'left', pay, 'right'),
          C(judge, 'bottom', pay, 'top', '否'),
          C(pay, 'bottom', end, 'top'),
          C(director, 'right', reject, 'left', '驳回'),
        ],
      };
    },
  },
  {
    key: 'org',
    label: '组织架构',
    build() {
      const ceo = S('roundRect', 370, 20, '总经理', { fill: '#dbeafe' });
      const tech = S('rect', 80, 150, '技术部');
      const product = S('rect', 320, 150, '产品部');
      const ops = S('rect', 560, 150, '运维部');
      const fe = S('rect', 20, 280, '前端组', { w: 120 });
      const be = S('rect', 170, 280, '后端组', { w: 120 });
      const pm = S('rect', 340, 280, '产品经理', { w: 120 });
      const sre = S('rect', 520, 280, 'SRE', { w: 120 });
      const support = S('rect', 670, 280, 'IT 支持', { w: 120 });
      return {
        shapes: [ceo, tech, product, ops, fe, be, pm, sre, support],
        connectors: [
          C(ceo, 'bottom', tech, 'top', '', { route: 'ortho' }),
          C(ceo, 'bottom', product, 'top'),
          C(ceo, 'bottom', ops, 'top'),
          C(tech, 'bottom', fe, 'top'),
          C(tech, 'bottom', be, 'top'),
          C(product, 'bottom', pm, 'top'),
          C(ops, 'bottom', sre, 'top'),
          C(ops, 'bottom', support, 'top'),
        ],
      };
    },
  },
];
