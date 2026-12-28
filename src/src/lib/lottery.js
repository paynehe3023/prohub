// 抽奖转盘 / 随机分组纯逻辑：crypto 随机、权重抽取、名单解析、均匀分组、分享编码。

export function cryptoUnit() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] / 4294967296; // [0,1)
}

// 按权重选下标；rand 可注入便于测试
export function weightedPickIndex(options, rand = cryptoUnit) {
  const total = options.reduce((s, o) => s + Math.max(0, Number(o.weight) || 0), 0);
  if (total <= 0) return -1;
  let r = rand() * total;
  for (let i = 0; i < options.length; i += 1) {
    r -= Math.max(0, Number(options[i].weight) || 0);
    if (r < 0) return i;
  }
  return options.length - 1;
}

// 每个选项在转盘上的角度区间（度，从 0 起顺时针，0 在正上方）
export function segmentAngles(options) {
  const total = options.reduce((s, o) => s + Math.max(0, Number(o.weight) || 0), 0) || 1;
  let acc = 0;
  return options.map((o) => {
    const span = (Math.max(0, Number(o.weight) || 0) / total) * 360;
    const seg = { start: acc, end: acc + span, center: acc + span / 2, span };
    acc += span;
    return seg;
  });
}

// 给定转盘旋转角 rotation（顺时针为正），指针（正上方）指向的选项下标
export function landedIndex(options, rotation) {
  const segs = segmentAngles(options);
  const pointer = ((-(rotation % 360)) % 360 + 360) % 360;
  for (let i = 0; i < segs.length; i += 1) {
    if (pointer >= segs[i].start && pointer < segs[i].end) return i;
  }
  return segs.length - 1;
}

// 计算让指针停在目标选项中心附近（留边距防压线）的最终旋转角
export function targetRotation(options, targetIdx, currentRotation, rand = cryptoUnit) {
  const seg = segmentAngles(options)[targetIdx];
  const margin = Math.min(seg.span * 0.3, 8);
  const offset = seg.span > margin * 2 ? (rand() * 2 - 1) * (seg.span / 2 - margin) : 0;
  const wantPointer = seg.center + offset; // 指针在转盘坐标中的角度
  const wantRotationMod = ((360 - wantPointer) % 360 + 360) % 360;
  const currentMod = ((currentRotation % 360) + 360) % 360;
  let delta = wantRotationMod - currentMod;
  if (delta < 0) delta += 360;
  return currentRotation + 360 * 5 + delta;
}

// 转盘动画进度（JS 逐帧驱动，不依赖 CSS transition——
// 全局 prefers-reduced-motion 会把 transition 压到 0.01ms，导致转盘看起来不动）
export function spinRotationAt(start, end, progress) {
  const t = Math.min(1, Math.max(0, progress));
  const eased = 1 - Math.pow(1 - t, 4); // easeOutQuart：先快后慢停稳
  return start + (end - start) * eased;
}

// 名单解析：仅换行/逗号/顿号分隔（空格不切，英文名不被拆），去空、去重并报告重复数
export function parseNames(text) {
  const raw = String(text || '').split(/[\n,，、]+/).map((s) => s.trim()).filter(Boolean);
  const seen = new Set();
  const names = [];
  let dup = 0;
  for (const n of raw) {
    if (seen.has(n)) { dup += 1; continue; }
    seen.add(n);
    names.push(n);
  }
  return { names, dup, total: raw.length };
}

export function shuffle(arr, rand = cryptoUnit) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 均匀分组：人数除不尽时前面的组多 1 人，组间人数差 ≤1
export function groupNames(names, groupCount, rand = cryptoUnit) {
  const shuffled = shuffle(names, rand);
  const groups = Array.from({ length: groupCount }, () => []);
  shuffled.forEach((n, i) => groups[i % groupCount].push(n));
  return groups;
}

export function encodeShare(options) {
  const json = JSON.stringify(options.map((o) => [o.label, o.weight]));
  const b64 = btoa(String.fromCharCode(...new TextEncoder().encode(json)));
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeShare(str) {
  try {
    const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const arr = JSON.parse(new TextDecoder().decode(bytes));
    if (!Array.isArray(arr)) return null;
    const options = arr
      .filter((x) => Array.isArray(x) && typeof x[0] === 'string' && x[0].trim())
      .slice(0, 100)
      .map((x) => ({ label: String(x[0]).slice(0, 50), weight: Math.min(1000, Math.max(1, Math.round(Number(x[1]) || 1))) }));
    return options.length >= 2 ? options : null;
  } catch {
    return null;
  }
}
