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

/**
 * 身份证校验位（GB 11643 加权模 11）是否正确。
 * 只作「或」条件用：校验位对了说明大概率真是身份证，哪怕出生日期段被 OCR 读错；
 * 校验位不对不排除——OCR 读错任意一位校验位就对不上，拿它当门槛会漏检真身份证。
 */
export function idChecksumValid(id) {
  const text = String(id ?? '').toUpperCase();
  if (!/^\d{17}[\dX]$/.test(text)) return false;
  const weights = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
  const codes = '10X98765432';
  let sum = 0;
  for (let i = 0; i < 17; i += 1) sum += Number(text[i]) * weights[i];
  return codes[sum % 11] === text[17];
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
    if (raw && (!validate || validate(raw, start))) {
      out.push({ start, end: start + raw.length, raw });
    }
    if (re.lastIndex === m.index) re.lastIndex += 1;
  }
  return out;
}

const BOUNDARY = '(^|[^0-9A-Za-z])';

// 标签语境：候选数字串前方近距离的标签决定认不认。
// RapidOCR 会吞掉分组空格，银行卡连写后只能靠 Luhn，OCR 读错一位就整张漏掉；
// 前面有「卡号」类标签时免 Luhn。反过来订单号/流水号等长数字恰好过 Luhn 会误报，
// 前面有这类标签时抑制银行卡/身份证候选。多个标签以离候选最近的前置标签为准。
const CARD_LABELS = ['银行卡', '储蓄卡', '信用卡', '借记卡', '卡号'];
const SUPPRESS_LABELS = ['订单号', '流水号', '快递单号', '运单号', '单号', '编号'];
const LABEL_MAX_GAP = 12; // 标签结尾到候选起点最多隔 12 个字符

function nearestPrecedingLabel(text, start) {
  let best = null; // { kind: 'card'|'suppress', gap }
  const scan = (labels, kind) => {
    for (const label of labels) {
      let idx = text.lastIndexOf(label, start - label.length);
      while (idx !== -1) {
        const before = text.slice(Math.max(0, idx - 4), idx);
        const exempt = kind === 'suppress' && /(身份证|证件|银行卡|储蓄卡|信用卡)/.test(before);
        const gap = start - (idx + label.length);
        if (!exempt && gap >= 0 && gap <= LABEL_MAX_GAP && (!best || gap < best.gap)) {
          best = { kind, gap };
        }
        if (idx === 0) break;
        idx = text.lastIndexOf(label, idx - 1);
      }
    }
  };
  scan(CARD_LABELS, 'card');
  scan(SUPPRESS_LABELS, 'suppress');
  return best?.kind || null;
}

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
  // 邮箱本地部分的点被 OCR 读成空格（tilt.test@ -> tilt test@）：整段一起盖
  add('email', findAll(
    text,
    /(^|[^A-Za-z0-9._%+-])([A-Za-z0-9._%+-]+ [A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)/,
    (raw) => /\.[A-Za-z]{2,}$/.test(raw),
  ));

  add('idcard', findAll(
    text,
    new RegExp(`${BOUNDARY}(\\d{17}[\\dXx])(?![0-9A-Za-z])`),
    (raw) => isValidIdBirthdate(raw) || idChecksumValid(raw),
  ));
  // 分组写法 6-8-4（截图里常见，OCR 也会插入空格）：不认的话会被当银行卡，
  // 虽然也盖住了，但类别/预览是错的。校验同连写（对去分隔符后的串）。
  add('idcard', findAll(
    text,
    new RegExp(`${BOUNDARY}(\\d{6}[ -]\\d{8}[ -]\\d{3}[\\dXx])(?![0-9A-Za-z])`),
    (raw) => { const id = raw.replace(/[ -]/g, ''); return isValidIdBirthdate(id) || idChecksumValid(id); },
  ));

  // 银行卡：分组写法直接认（OCR 可能把 4-4-4-4 合并成 8-4-4，总位数 16~19 即可）；
  // 连写 16~19 位必须过 Luhn 或有卡号标签语境
  add('bankcard', findAll(
    text,
    new RegExp(`${BOUNDARY}(\\d{3,8}(?:[ -]\\d{3,8}){2,4})(?![0-9])`),
    (raw) => { const n = raw.replace(/\D/g, '').length; return n >= 16 && n <= 19; },
  ));
  add('bankcard', findAll(
    text,
    new RegExp(`${BOUNDARY}(\\d{16,19})(?![0-9])`),
    (raw, start) => luhnCheck(raw) || nearestPrecedingLabel(text, start) === 'card',
  ));

  // 手机号：连写 / 3-4-4 分隔 / 带 +86、86、0086 前缀
  add('mobile', findAll(
    text,
    new RegExp(`${BOUNDARY}((?:\\+?86[ -]?|0086[ -]?)?1[3-9]\\d{9})(?![0-9])`),
  ));
  add('mobile', findAll(
    text,
    new RegExp(`${BOUNDARY}((?:\\+?86[ -]?|0086[ -]?)?1[3-9]\\d[ -]\\d{4}[ -]\\d{4})(?![0-9])`),
  ));
  // OCR 在任意位置插入一个空格/横线（1381234 5678、138 12345678）：单分隔符各位置都认，
  // 总位数仍须正好 11 位。previewRaw 取去分隔符的 11 位，预览才对得上。
  add('mobile', findAll(
    text,
    new RegExp(`${BOUNDARY}(1[3-9](?:\\d[ -]\\d{8}|\\d{2}[ -]\\d{7}|\\d{3}[ -]\\d{6}|\\d{4}[ -]\\d{5}|\\d{5}[ -]\\d{4}|\\d{6}[ -]\\d{3}|\\d{7}[ -]\\d{2}))(?![0-9])`),
  ).map((c) => ({ ...c, previewRaw: c.raw.replace(/[ -]/g, '') })));

  // 座机：区号-号码（可带分机）、400/800 电话
  add('landline', findAll(
    text,
    new RegExp(`${BOUNDARY}(0\\d{2,3}[- ]\\d{7,8}(?:[- ]\\d{1,4})?)(?![0-9])`),
  ));
  add('landline', findAll(
    text,
    new RegExp(`${BOUNDARY}([48]00[- ]?\\d{3}[- ]?\\d{4})(?![0-9])`),
  ));
  // 座机连写无分隔（01012345678、075512345678）：0 开头、第二位非 0、总长 10~12 位。
  // 与「乱码前缀手机号」重叠时手机号优先级更高，不会抢错。
  add('landline', findAll(
    text,
    new RegExp(`${BOUNDARY}(0[1-9]\\d{8,10})(?![0-9])`),
  ));

  // 放宽边界：本地 OCR 灰度后手机号/座机前面可能多读出 1~2 位乱码数字
  // （如 5213800001111、7010-12345678），整串一起盖；总长 ≤15 位挡住订单号/银行卡。
  add('mobile', findAll(
    text,
    new RegExp(`${BOUNDARY}(\\d{1,2}1[3-9]\\d{9})(?![0-9])`),
  ));
  // 同理尾部多读 1~2 位乱码数字（138123456789）整串一起盖，总长 ≤13 挡住长订单号；
  // 预览按前 11 位算（乱码在尾部，不能用 maskPreview 的取末 11 位）。
  add('mobile', findAll(
    text,
    new RegExp(`${BOUNDARY}(1[3-9]\\d{9}\\d{1,2})(?![0-9])`),
  ).map((c) => ({ ...c, previewRaw: c.raw.slice(0, 11) })));
  add('landline', findAll(
    text,
    new RegExp(`${BOUNDARY}(\\d{1,2}0\\d{2,3}[- ]\\d{7,8})(?![0-9])`),
  ));
  add('landline', findAll(
    text,
    new RegExp(`${BOUNDARY}(\\d{1,2}[48]00[- ]?\\d{3}[- ]?\\d{4})(?![0-9])`),
  ));

  add('ipv4', findAll(
    text,
    // 句末英文句号（192.168.1.1.）不挡检出；点后跟数字（1.2.3.4.5）才排除
    /(^|[^0-9.])(\d{1,3}(?:\.\d{1,3}){3})(?!\d)(?!\.\d)/,
    (raw) => raw.split('.').every((p) => Number(p) <= 255),
  ));

  // 车牌：省份汉字 + 字母 + 5~6 位（新能源 6 位），中间可带 ·/空格/横线，
  // 字母可小写（OCR 常见）；省份汉字在前信号够强，放宽不会明显误报。
  add('plate', findAll(
    text,
    new RegExp(`(^|[^0-9A-Za-z\\u4e00-\\u9fff])([${PLATE_PROVINCES}][A-Za-z][·. -]?[A-Za-z0-9]{5,6})(?![0-9A-Za-z])`),
    (raw) => /\d/.test(raw.slice(2)),
  ));
  // 新能源车牌空格落在第二位字母后（粤BD 12345）
  add('plate', findAll(
    text,
    new RegExp(`(^|[^0-9A-Za-z\\u4e00-\\u9fff])([${PLATE_PROVINCES}][A-Za-z][A-Za-z][·. -]\\d{5})(?![0-9A-Za-z])`),
  ));
  // 本地 eng OCR 认不出省份汉字：字母 + 以数字为主的 5~6 位疑似车牌尾段，
  // 坐标映射时向左多扩一个字宽，把没识别出的汉字一并盖住。
  add('plate', findAll(
    text,
    new RegExp(`${BOUNDARY}([A-Z][A-Z0-9]{5,6})(?![0-9A-Za-z])`),
    (raw) => (raw.match(/\d/g) || []).length >= 4,
  ), { expandLeftChars: 1 });
  // 省份汉字被 eng OCR 读成字母时目标字母前会多一位（如沪B67890 -> SFB67890）：
  // 整串一起盖（含多余字母），expandLeft 再盖省份字位置；边界保证不是更长词的一部分。
  add('plate', findAll(
    text,
    new RegExp(`${BOUNDARY}([A-Z][A-Z][A-Z0-9]{5,6})(?![0-9A-Za-z])`),
    (raw) => (raw.slice(2).match(/\d/g) || []).length >= 4,
  ), { expandLeftChars: 1 });

  // 订单号/流水号等标签语境：抑制银行卡与身份证候选（长数字过 Luhn 的误报防线）
  return candidates.filter((c) => !(
    (c.category === 'bankcard' || c.category === 'idcard')
    && nearestPrecedingLabel(text, c.start) === 'suppress'
  ));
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
        preview: maskPreview(cand.category, cand.previewRaw || cand.raw),
        enabled: true,
        ...box,
      });
    }
  });
  return masks.sort((a, b) => (a.y - b.y) || (a.x - b.x));
}
