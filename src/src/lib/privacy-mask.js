/**
 * 截图隐私打码：敏感信息检测共享逻辑。
 *
 * 输入 OCR 行（{ text, x, y, w, h }，图片像素坐标），
 * 输出遮罩矩形（图片像素坐标）+ 类别 + 脱敏预览。
 * 本地 Tesseract.js 与服务器 RapidOCR 两条识别路径共用这一份逻辑。
 */

export const CATEGORIES = {
  idcard: { label: '身份证', priority: 100 },
  bankcard: { label: '银行卡', priority: 90 },
  email: { label: '邮箱', priority: 85 },
  mobile: { label: '手机号', priority: 80 },
  plate: { label: '车牌', priority: 60 },
  landline: { label: '座机', priority: 50 },
  ipv4: { label: 'IP 地址', priority: 40 },
};

const PLATE_PROVINCES = '京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼使领';

/**
 * OCR 文本等长预处理：全角转半角、数字语境下的常见混淆替换。
 * 严格保持字符个数不变，替换后的下标与原文一一对应，坐标映射才不会错位。
 */
export function normalizeOcrText(text) {
  const chars = [...String(text ?? '')];
  const half = chars.map((c) => {
    const code = c.codePointAt(0);
    if (code >= 0xff01 && code <= 0xff5e) return String.fromCodePoint(code - 0xfee0);
    if (c === '　') return ' ';
    if (c === '·' || c === '•') return '·';
    return c;
  });
  const confusable = { O: '0', o: '0', l: '1', I: '1', '|': '1' };
  // 按「数字组序列」判断：空格/横线分隔的数字与易混淆字符组（如 4III IIII IIII IIII），
  // 整串含真数字且总长够长时，易混淆字符全部转成数字。
  // 只看相邻字符会漏掉连续误读（第二个 I 的邻居也是 I，后面整组 IIII 更是没数字）。
  return half.join('').replace(/[0-9OolI|]+(?:[ -][0-9OolI|]+)*/g, (span) => {
    const alnum = span.replace(/[ -]/g, '');
    if (!/[0-9]/.test(alnum) || alnum.length < 7) return span;
    return [...span].map((c) => confusable[c] || c).join('');
  });
}

export function luhnCheck(digits) {
  if (!/^\d{12,19}$/.test(digits)) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let d = digits.charCodeAt(i) - 48;
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

/** 身份证出生日期段（第 7~14 位）合理性校验，挡掉一串普通数字误报。 */
export function isValidIdBirthdate(id) {
  const seg = String(id).slice(6, 14);
  if (!/^\d{8}$/.test(seg)) return false;
  const year = Number(seg.slice(0, 4));
  const month = Number(seg.slice(4, 6));
  const day = Number(seg.slice(6, 8));
  const nowYear = new Date().getFullYear();
  if (year < 1900 || year > nowYear) return false;
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** 脱敏预览：列表里能认出是哪一条，又不把原文再展示一遍。 */
export function maskPreview(category, raw) {
  const text = String(raw || '');
  const digits = text.replace(/\D/g, '');
  switch (category) {
    case 'mobile':
      return digits.length >= 11 ? `${digits.slice(-11).slice(0, 3)}****${digits.slice(-4)}` : '手机号';
    case 'idcard':
      return text.length >= 8 ? `${text.slice(0, 4)}**********${text.slice(-4)}` : '身份证';
    case 'bankcard':
      return digits.length >= 4 ? `**** **** **** ${digits.slice(-4)}` : '银行卡';
    case 'email': {
      const at = text.indexOf('@');
      if (at < 1) return '邮箱';
      return `${text[0]}***${text.slice(at)}`;
    }
    case 'ipv4': {
      const parts = text.split('.');
      return parts.length === 4 ? `${parts[0]}.${parts[1]}.*.*` : 'IP 地址';
    }
    case 'plate':
      return text.length >= 4 ? `${text.slice(0, 2)}***${text.slice(-2)}` : '车牌';
    case 'landline':
      return digits.length >= 4 ? `****${digits.slice(-4)}` : '座机';
    default:
      return CATEGORIES[category]?.label || '敏感信息';
  }
}

// 带边界捕获的查找：不用 lookbehind（旧 Safari 不支持），
// 用 (^|[^...]) 前缀组占位，再把 start 修正到真正的匹配起点。
function findAll(text, regex, validate) {
  const out = [];
  let m;
  const re = new RegExp(regex.source, 'g');
  while ((m = re.exec(text)) !== null) {
    const prefix = m[1] || '';
    const start = m.index + prefix.length;
    const raw = m[0].slice(prefix.length);
    if (raw && (!validate || validate(raw))) {
      out.push({ start, end: start + raw.length, raw });
    }
    if (re.lastIndex === m.index) re.lastIndex += 1;
  }
  return out;
}

const BOUNDARY = '(^|[^0-9A-Za-z])';

function collectCandidates(text) {
  const candidates = [];
  const add = (category, list, extra = {}) => {
    for (const item of list) candidates.push({ category, ...item, ...extra });
  };

  add('email', findAll(
    text,
    /(^|[^A-Za-z0-9._%+-])([A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)/,
    (raw) => /\.[A-Za-z]{2,}$/.test(raw),
  ).map((c) => ({ ...c, start: c.start, raw: c.raw })));

  add('idcard', findAll(
    text,
    new RegExp(`${BOUNDARY}(\\d{17}[\\dXx])(?![0-9A-Za-z])`),
    (raw) => isValidIdBirthdate(raw),
  ));

  // 银行卡：4-4-4-4 分组写法直接认；连写 16~19 位必须过 Luhn
  add('bankcard', findAll(
    text,
    new RegExp(`${BOUNDARY}(\\d{4}[ -]\\d{4}[ -]\\d{4}[ -]\\d{4}(?:[ -]\\d{1,3})?)(?![0-9])`),
  ));
  add('bankcard', findAll(
    text,
    new RegExp(`${BOUNDARY}(\\d{16,19})(?![0-9])`),
    (raw) => luhnCheck(raw),
  ));

  // 手机号：连写 / 3-4-4 分隔 / 带 +86
  add('mobile', findAll(
    text,
    new RegExp(`${BOUNDARY}((?:\\+?86[ -]?)?1[3-9]\\d{9})(?![0-9])`),
  ));
  add('mobile', findAll(
    text,
    new RegExp(`${BOUNDARY}((?:\\+?86[ -]?)?1[3-9]\\d[ -]\\d{4}[ -]\\d{4})(?![0-9])`),
  ));

  // 座机：区号-号码（可带分机）、400/800 电话
  add('landline', findAll(
    text,
    new RegExp(`${BOUNDARY}(0\\d{2,3}[- ]\\d{7,8}(?:[- ]\\d{1,4})?)(?![0-9])`),
  ));
  add('landline', findAll(
    text,
    new RegExp(`${BOUNDARY}([48]00[- ]?\\d{3}[- ]?\\d{4})(?![0-9])`),
  ));

  add('ipv4', findAll(
    text,
    /(^|[^0-9.])(\d{1,3}(?:\.\d{1,3}){3})(?![0-9.])/,
    (raw) => raw.split('.').every((p) => Number(p) <= 255),
  ));

  // 车牌：省份汉字 + 字母 + 5~6 位（新能源 6 位），中间可带 · 或空格
  add('plate', findAll(
    text,
    new RegExp(`(^|[^0-9A-Za-z\\u4e00-\\u9fff])([${PLATE_PROVINCES}][A-Z][·. ]?[A-Z0-9]{5,6})(?![0-9A-Za-z])`),
    (raw) => /\d/.test(raw.slice(2)),
  ));
  // 本地 eng OCR 认不出省份汉字：字母 + 以数字为主的 5~6 位疑似车牌尾段，
  // 坐标映射时向左多扩一个字宽，把没识别出的汉字一并盖住。
  add('plate', findAll(
    text,
    new RegExp(`${BOUNDARY}([A-Z][A-Z0-9]{5,6})(?![0-9A-Za-z])`),
    (raw) => (raw.match(/\d/g) || []).length >= 4,
  ), { expandLeftChars: 1 });

  return candidates;
}

/** 字符宽度权重：比例字体下汉字约 1em、数字字母约 0.55em，按权重映射比按个数准。 */
function charWeight(c) {
  if (/[\u4e00-\u9fff\u3400-\u4dbf\uff00-\uffef]/.test(c)) return 1;
  if (c === ' ') return 0.3;
  if (c === '@') return 0.9;
  if ('.,:;·-+/\\()[]'.includes(c)) return 0.35;
  return 0.55;
}

/**
 * 把行内字符区间 [start, end) 映射成图片坐标矩形，并加安全 padding：
 * 横向至少扩 6% 行宽或 8px（取大），纵向扩 15% 行高。宁可多盖，不可漏边。
 */
export function mapRangeToBox(line, start, end, opts = {}) {
  const text = String(line.text ?? '');
  const weights = [...text].map(charWeight);
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  const before = weights.slice(0, start).reduce((a, b) => a + b, 0);
  const span = weights.slice(start, end).reduce((a, b) => a + b, 0);
  const rawX = line.x + (before / total) * line.w;
  const rawW = (span / total) * line.w;
  const expandLeft = (opts.expandLeftChars || 0) * (line.w / total) * 1;
  const padX = Math.max(line.w * 0.06, 8);
  const padY = line.h * 0.15;
  let x = rawX - padX - expandLeft;
  let y = line.y - padY;
  let w = rawW + padX * 2 + expandLeft;
  let h = line.h + padY * 2;
  if (x < 0) { w += x; x = 0; }
  if (y < 0) { h += y; y = 0; }
  if (opts.imageWidth) w = Math.min(w, opts.imageWidth - x);
  if (opts.imageHeight) h = Math.min(h, opts.imageHeight - y);
  return { x, y, w: Math.max(w, 1), h: Math.max(h, 1) };
}

/**
 * 主入口：OCR 行数组 -> 遮罩数组。
 * 重叠候选按类别优先级裁决（身份证 > 银行卡 > 邮箱 > 手机号 > 车牌 > 座机 > IP），
 * 同优先级取更长的。
 */
export function detectSensitive(lines, opts = {}) {
  const masks = [];
  (lines || []).forEach((line, lineIndex) => {
    if (!line || !line.text || !(line.w > 0) || !(line.h > 0)) return;
    const normalized = normalizeOcrText(line.text);
    const candidates = collectCandidates(normalized)
      .sort((a, b) => (CATEGORIES[b.category].priority - CATEGORIES[a.category].priority)
        || ((b.end - b.start) - (a.end - a.start)));
    const accepted = [];
    for (const cand of candidates) {
      const overlaps = accepted.some((a) => cand.start < a.end && a.start < cand.end);
      if (!overlaps) accepted.push(cand);
    }
    for (const cand of accepted) {
      const box = mapRangeToBox(
        { ...line, text: normalized },
        cand.start,
        cand.end,
        { ...opts, expandLeftChars: cand.expandLeftChars || 0 },
      );
      masks.push({
        id: `auto-${lineIndex}-${cand.start}-${cand.category}`,
        kind: 'rect',
        source: 'auto',
        category: cand.category,
        label: CATEGORIES[cand.category].label,
        preview: maskPreview(cand.category, cand.raw),
        enabled: true,
        ...box,
      });
    }
  });
  return masks.sort((a, b) => (a.y - b.y) || (a.x - b.x));
}
