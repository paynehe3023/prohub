// 表格工作台 / 数据图表共用纯逻辑（无 DOM、无 xlsx 依赖，便于单测）

export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_ROWS = 100000;
export const MAX_COLS = 200;

export function cellText(v) {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) {
    if (Number.isNaN(v.getTime())) return '';
    const p = (n) => String(n).padStart(2, '0');
    return `${v.getFullYear()}-${p(v.getMonth() + 1)}-${p(v.getDate())}`;
  }
  return String(v);
}

// 长数字串（身份证/手机号/订单号）：必须按文本保留，防科学计数与精度丢失
export function isLongDigitString(v) {
  return typeof v === 'string' && /^\d{12,}$/.test(v.trim());
}

export function trimEmptyTail(rows) {
  const out = rows.map((r) => {
    const row = [...r];
    while (row.length && cellText(row[row.length - 1]).trim() === '') row.pop();
    return row;
  });
  while (out.length && out[out.length - 1].every((c) => cellText(c).trim() === '')) out.pop();
  return out;
}

// headerRows: 0 无表头（自动列1..列N）/ 1 单行 / 2 双行拼名
export function splitHeader(rows, headerRows = 1) {
  const clean = trimEmptyTail(rows);
  if (!clean.length) return { headers: [], data: [] };
  const width = Math.max(...clean.map((r) => r.length));
  const pad = (r) => Array.from({ length: width }, (_, i) => (r[i] === undefined ? '' : r[i]));
  const all = clean.map(pad);
  if (headerRows === 0) {
    return { headers: Array.from({ length: width }, (_, i) => `列${i + 1}`), data: all };
  }
  const head = all.slice(0, headerRows);
  const headers = Array.from({ length: width }, (_, i) => {
    const parts = head.map((r) => cellText(r[i]).trim()).filter(Boolean);
    const name = [...new Set(parts)].join(' / ');
    return name || `列${i + 1}`;
  });
  // 重名表头加序号，避免按名对齐时串列
  const seen = new Map();
  const uniq = headers.map((h) => {
    const n = (seen.get(h) || 0) + 1;
    seen.set(h, n);
    return n > 1 ? `${h}(${n})` : h;
  });
  return { headers: uniq, data: all.slice(headerRows) };
}

// tables: [{headers, data}] align: 'name' 按表头名对齐 / 'pos' 按列位置
export function mergeTables(tables, align = 'name') {
  if (!tables.length) return { headers: [], data: [] };
  if (align === 'pos') {
    const width = Math.max(...tables.map((t) => t.headers.length));
    const headers = Array.from({ length: width }, (_, i) => tables[0].headers[i] || `列${i + 1}`);
    const data = [];
    for (const t of tables) for (const r of t.data) data.push(Array.from({ length: width }, (_, i) => (r[i] === undefined ? '' : r[i])));
    return { headers, data };
  }
  const headers = [];
  for (const t of tables) for (const h of t.headers) if (!headers.includes(h)) headers.push(h);
  const data = [];
  for (const t of tables) {
    const idx = headers.map((h) => t.headers.indexOf(h));
    for (const r of t.data) data.push(idx.map((i) => (i < 0 || r[i] === undefined ? '' : r[i])));
  }
  return { headers, data };
}

export function splitByColumn(headers, data, colIdx) {
  const groups = new Map();
  for (const r of data) {
    const key = cellText(r[colIdx]).trim() || '（空）';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }
  return [...groups.entries()].map(([name, rows]) => ({ name, headers, data: rows }));
}

function normKey(v, { ignoreCase = true, trim = true } = {}) {
  let s = cellText(v);
  if (trim) s = s.trim();
  if (ignoreCase) s = s.toLowerCase();
  return s;
}

// colIdx = -1 整行判重；否则按指定列。保留首条。
export function dedupeRows(data, colIdx = -1, opts = {}) {
  const seen = new Set();
  const kept = [];
  let removed = 0;
  for (const r of data) {
    const key = colIdx >= 0 ? normKey(r[colIdx], opts) : r.map((c) => normKey(c, opts)).join('\u0001');
    if (seen.has(key)) { removed += 1; continue; }
    seen.add(key);
    kept.push(r);
  }
  return { data: kept, removed };
}

// 两表对比：按主键列。返回 added（B有A无）/ deleted（A有B无）/ modified（同主键内容不同，附变化列）
export function compareTables(a, b, keyIdxA, keyIdxB) {
  const mapA = new Map(); const mapB = new Map();
  const dupA = []; const dupB = [];
  a.data.forEach((r) => { const k = normKey(r[keyIdxA]); if (mapA.has(k)) dupA.push(cellText(r[keyIdxA])); else mapA.set(k, r); });
  b.data.forEach((r) => { const k = normKey(r[keyIdxB]); if (mapB.has(k)) dupB.push(cellText(r[keyIdxB])); else mapB.set(k, r); });
  const added = []; const deleted = []; const modified = [];
  for (const [k, rb] of mapB) if (!mapA.has(k)) added.push(rb);
  for (const [k, ra] of mapA) {
    if (!mapB.has(k)) { deleted.push(ra); continue; }
    const rb = mapB.get(k);
    const changes = [];
    const width = Math.max(a.headers.length, b.headers.length);
    for (let i = 0; i < width; i += 1) {
      const va = cellText(ra[i]); const vb = cellText(rb[i]);
      if (va !== vb) changes.push({ col: b.headers[i] || a.headers[i] || `列${i + 1}`, from: va, to: vb });
    }
    if (changes.length) modified.push({ key: cellText(rb[keyIdxB]), row: rb, changes });
  }
  return { added, deleted, modified, dupA, dupB };
}

// CSV/TSV 文本解析（引号、转义、自动分隔符）
export function parseDelimited(text) {
  const src = String(text || '').replace(/^\uFEFF/, '');
  if (!src.trim()) return [];
  const firstLine = src.split(/\r?\n/)[0];
  const delim = (firstLine.match(/\t/g) || []).length >= (firstLine.match(/,/g) || []).length && firstLine.includes('\t') ? '\t' : ',';
  const rows = [];
  let row = []; let cell = ''; let inQ = false;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQ) {
      if (ch === '"') {
        if (src[i + 1] === '"') { cell += '"'; i += 1; } else inQ = false;
      } else cell += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === delim) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(cell); cell = '';
      rows.push(row); row = [];
    } else cell += ch;
  }
  row.push(cell);
  rows.push(row);
  return trimEmptyTail(rows);
}

export function toCsv(headers, data) {
  const esc = (v) => {
    const s = cellText(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '\uFEFF' + [headers, ...data].map((r) => r.map(esc).join(',')).join('\r\n');
}

export function safeFileName(name) {
  return String(name || '未命名').replace(/[\\/:*?"<>|]/g, '_').slice(0, 60) || '未命名';
}

// ---- 图表数据 ----
export function toNumber(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = cellText(v).trim().replace(/,/g, '').replace(/%$/, '');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

// rows 含表头行 -> {categories, series:[{name,data}], skipped}
export function chartDataFromRows(rows) {
  const { headers, data } = splitHeader(rows, 1);
  if (!headers.length) return { categories: [], series: [], skipped: 0, headers: [] };
  const categories = data.map((r) => cellText(r[0]));
  const series = [];
  let skipped = 0;
  for (let c = 1; c < headers.length; c += 1) {
    const vals = data.map((r) => toNumber(r[c]));
    if (vals.some((v) => v !== null)) {
      skipped += data.filter((r, i) => vals[i] === null && cellText(r[c]).trim() !== '').length;
      series.push({ name: headers[c], data: vals });
    }
  }
  return { categories, series, skipped, headers };
}

export const CHART_THEMES = {
  prohub: ['#007aff', '#34c759', '#ff9500', '#af52de', '#ff3b30', '#5ac8fa', '#ffcc00', '#8e8e93'],
  vivid: ['#5470c6', '#91cc75', '#fac858', '#ee6666', '#73c0de', '#3ba272', '#fc8452', '#9a60b4'],
  warm: ['#e76f51', '#f4a261', '#e9c46a', '#2a9d8f', '#264653', '#e63946', '#a8dadc', '#457b9d'],
  mono: ['#0f172a', '#334155', '#64748b', '#94a3b8', '#cbd5e1', '#007aff', '#38bdf8', '#bae6fd'],
};

export function buildChartOption({ type = 'bar', categories = [], series = [], title = '', subtitle = '', theme = 'prohub', legend = true, labels = false, horizontal = false, stack = false, smooth = false }) {
  const color = CHART_THEMES[theme] || CHART_THEMES.prohub;
  const base = {
    color,
    backgroundColor: '#ffffff',
    title: { text: title, subtext: subtitle, left: 'center', textStyle: { fontSize: 16, color: '#0f172a' }, subtextStyle: { color: '#64748b' } },
    tooltip: { trigger: type === 'pie' || type === 'funnel' ? 'item' : 'axis' },
    legend: legend ? { bottom: 0, type: 'scroll' } : { show: false },
    toolbox: { show: false },
  };
  const label = labels ? { show: true, position: horizontal ? 'right' : 'top', fontSize: 11 } : { show: false };
  if (type === 'pie') {
    const s = series[0] || { name: '', data: [] };
    return { ...base, series: [{ name: s.name, type: 'pie', radius: ['35%', '65%'], center: ['50%', '52%'], label: labels ? { show: true, formatter: '{b}: {d}%' } : { show: true, formatter: '{b}' }, data: categories.map((c, i) => ({ name: c, value: s.data[i] ?? 0 })) }] };
  }
  if (type === 'funnel') {
    const s = series[0] || { name: '', data: [] };
    return { ...base, series: [{ name: s.name, type: 'funnel', left: '10%', width: '80%', label: { show: true, position: 'inside', formatter: '{b}: {c}' }, data: categories.map((c, i) => ({ name: c, value: s.data[i] ?? 0 })) }] };
  }
  if (type === 'radar') {
    const max = Math.max(1, ...series.flatMap((s) => s.data.map((v) => v ?? 0)));
    return { ...base, radar: { indicator: categories.map((c) => ({ name: c, max })), center: ['50%', '54%'], radius: '62%' }, series: [{ type: 'radar', data: series.map((s) => ({ name: s.name, value: s.data.map((v) => v ?? 0), areaStyle: { opacity: 0.15 } })) }] };
  }
  if (type === 'scatter') {
    return {
      ...base,
      xAxis: { type: 'value', name: categories.length ? '' : '' },
      yAxis: { type: 'value' },
      grid: { left: 48, right: 24, top: title ? 64 : 32, bottom: legend ? 44 : 32 },
      series: series.map((s) => ({ name: s.name, type: 'scatter', symbolSize: 10, data: s.data.map((v, i) => [toNumber(categories[i]) ?? i + 1, v]) })),
    };
  }
  const catAxis = { type: 'category', data: categories, axisLabel: { interval: 0, rotate: categories.some((c) => String(c).length > 6) ? 30 : 0 } };
  const valAxis = { type: 'value' };
  return {
    ...base,
    grid: { left: horizontal ? 88 : 48, right: 24, top: title ? 64 : 32, bottom: legend ? 52 : 36, containLabel: false },
    xAxis: horizontal ? valAxis : catAxis,
    yAxis: horizontal ? { ...catAxis, inverse: true } : valAxis,
    series: series.map((s) => ({
      name: s.name,
      type: type === 'line' || type === 'area' ? 'line' : 'bar',
      data: s.data,
      stack: stack ? 'total' : undefined,
      smooth: type === 'line' || type === 'area' ? smooth : undefined,
      areaStyle: type === 'area' ? { opacity: 0.25 } : undefined,
      label,
      barMaxWidth: 42,
    })),
  };
}
