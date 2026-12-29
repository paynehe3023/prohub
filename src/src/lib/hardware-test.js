// 硬件检测套件纯逻辑：键盘布局数据、连击判定、刷新率统计、报告拼装。
// 全部本地运行，不涉及任何上传。

const k = (code, label, w = 1) => ({ code, label, w });
const sp = (w = 1) => ({ code: null, label: '', w });

const F_ROW_MAIN = [
  k('Escape', 'Esc'), sp(0.5),
  k('F1', 'F1'), k('F2', 'F2'), k('F3', 'F3'), k('F4', 'F4'), sp(0.5),
  k('F5', 'F5'), k('F6', 'F6'), k('F7', 'F7'), k('F8', 'F8'), sp(0.5),
  k('F9', 'F9'), k('F10', 'F10'), k('F11', 'F11'), k('F12', 'F12'),
];
const NAV_TOP = [sp(0.5), k('PrintScreen', 'PrtSc'), k('ScrollLock', 'ScrLk'), k('Pause', 'Pause')];

const NUM_ROW = [
  k('Backquote', '`'), k('Digit1', '1'), k('Digit2', '2'), k('Digit3', '3'), k('Digit4', '4'),
  k('Digit5', '5'), k('Digit6', '6'), k('Digit7', '7'), k('Digit8', '8'), k('Digit9', '9'),
  k('Digit0', '0'), k('Minus', '-'), k('Equal', '='), k('Backspace', '⌫', 2),
];
const Q_ROW = [
  k('Tab', 'Tab', 1.5),
  ...'QWERTYUIOP'.split('').map((c) => k(`Key${c}`, c)),
  k('BracketLeft', '['), k('BracketRight', ']'), k('Backslash', '\\', 1.5),
];
const A_ROW = [
  k('CapsLock', 'Caps', 1.75),
  ...'ASDFGHJKL'.split('').map((c) => k(`Key${c}`, c)),
  k('Semicolon', ';'), k('Quote', "'"), k('Enter', 'Enter', 2.25),
];
const Z_ROW = [
  k('ShiftLeft', 'Shift', 2.25),
  ...'ZXCVBNM'.split('').map((c) => k(`Key${c}`, c)),
  k('Comma', ','), k('Period', '.'), k('Slash', '/'), k('ShiftRight', 'Shift', 2.75),
];
const BOTTOM_ROW = [
  k('ControlLeft', 'Ctrl', 1.25), k('MetaLeft', 'Win', 1.25), k('AltLeft', 'Alt', 1.25),
  k('Space', '空格', 6.25),
  k('AltRight', 'Alt', 1.25), k('MetaRight', 'Win', 1.25), k('ContextMenu', 'Menu', 1.25), k('ControlRight', 'Ctrl', 1.25),
];

export const KEYBOARD_LAYOUTS = {
  full: {
    label: '全键盘（104 键）',
    rows: [
      [...F_ROW_MAIN, ...NAV_TOP],
      [...NUM_ROW, sp(0.5), k('Insert', 'Ins'), k('Home', 'Home'), k('PageUp', 'PgUp'), sp(0.5), k('NumLock', 'Num'), k('NumpadDivide', '/'), k('NumpadMultiply', '*'), k('NumpadSubtract', '-')],
      [...Q_ROW, sp(0.5), k('Delete', 'Del'), k('End', 'End'), k('PageDown', 'PgDn'), sp(0.5), k('Numpad7', '7'), k('Numpad8', '8'), k('Numpad9', '9'), k('NumpadAdd', '+')],
      [...A_ROW, sp(3.5), k('Numpad4', '4'), k('Numpad5', '5'), k('Numpad6', '6'), sp(1)],
      [...Z_ROW, sp(0.5), sp(1), k('ArrowUp', '↑'), sp(1), sp(0.5), k('Numpad1', '1'), k('Numpad2', '2'), k('Numpad3', '3'), k('NumpadEnter', '↵')],
      [...BOTTOM_ROW, sp(0.5), k('ArrowLeft', '←'), k('ArrowDown', '↓'), k('ArrowRight', '→'), sp(0.5), k('Numpad0', '0', 2), k('NumpadDecimal', '.')],
    ],
  },
  tkl: {
    label: 'TKL（87 键）',
    rows: [
      [...F_ROW_MAIN, ...NAV_TOP],
      [...NUM_ROW, sp(0.5), k('Insert', 'Ins'), k('Home', 'Home'), k('PageUp', 'PgUp')],
      [...Q_ROW, sp(0.5), k('Delete', 'Del'), k('End', 'End'), k('PageDown', 'PgDn')],
      [...A_ROW, sp(3.5)],
      [...Z_ROW, sp(0.5), sp(1), k('ArrowUp', '↑'), sp(1)],
      [...BOTTOM_ROW, sp(0.5), k('ArrowLeft', '←'), k('ArrowDown', '↓'), k('ArrowRight', '→')],
    ],
  },
  compact75: {
    label: '75%（紧凑）',
    rows: [
      [k('Escape', 'Esc'), k('F1', 'F1'), k('F2', 'F2'), k('F3', 'F3'), k('F4', 'F4'), k('F5', 'F5'), k('F6', 'F6'), k('F7', 'F7'), k('F8', 'F8'), k('F9', 'F9'), k('F10', 'F10'), k('F11', 'F11'), k('F12', 'F12'), k('Delete', 'Del')],
      [...NUM_ROW.map((x) => (x.code === 'Backspace' ? k('Backspace', '⌫', 1.5) : x)), k('Home', 'Home')],
      [...Q_ROW.map((x) => (x.code === 'Backslash' ? k('Backslash', '\\', 1.25) : x)), k('PageUp', 'PgUp')],
      [...A_ROW.map((x) => (x.code === 'Enter' ? k('Enter', 'Enter', 1.75) : x)), k('PageDown', 'PgDn')],
      [k('ShiftLeft', 'Shift', 1.75), ...'ZXCVBNM'.split('').map((c) => k(`Key${c}`, c)), k('Comma', ','), k('Period', '.'), k('Slash', '/'), k('ShiftRight', 'Shift', 1.25), k('ArrowUp', '↑'), k('End', 'End')],
      [k('ControlLeft', 'Ctrl', 1.25), k('MetaLeft', 'Win'), k('AltLeft', 'Alt'), k('Space', '空格', 5.5), k('AltRight', 'Alt'), k('ControlRight', 'Ctrl'), k('ArrowLeft', '←'), k('ArrowDown', '↓'), k('ArrowRight', '→')],
    ],
  },
  compact61: {
    label: '61 键（60%）',
    rows: [
      [k('Escape', 'Esc'), ...'1234567890'.split('').map((c) => k(`Digit${c}`, c)), k('Minus', '-'), k('Equal', '='), k('Backspace', '⌫', 2)],
      Q_ROW,
      A_ROW,
      Z_ROW,
      [k('ControlLeft', 'Ctrl', 1.25), k('MetaLeft', 'Win', 1.25), k('AltLeft', 'Alt', 1.25), k('Space', '空格', 6.25), k('AltRight', 'Alt', 1.25), k('MetaRight', 'Win', 1.25), k('ContextMenu', 'Menu', 1.25), k('ControlRight', 'Ctrl', 1.25)],
    ],
  },
};

export function layoutKeyCodes(layoutId) {
  const layout = KEYBOARD_LAYOUTS[layoutId] || KEYBOARD_LAYOUTS.full;
  return layout.rows.flat().filter((x) => x.code).map((x) => x.code);
}

// 连击（chatter）：松开后极短间隔内再次触发，人手正常连按很难快于阈值。
export const CHATTER_THRESHOLD_MS = 25; // 真连击回弹多在1-20ms，人手连按很难<25ms
export function isChatter(lastReleaseAt, pressAt, threshold = CHATTER_THRESHOLD_MS) {
  if (!lastReleaseAt || !pressAt) return false;
  const gap = pressAt - lastReleaseAt;
  return gap >= 0 && gap < threshold;
}

// 刷新率：rAF 时间戳数组 -> Hz（中位帧间隔）与帧时间稳定性。
export function refreshStats(timestamps) {
  if (!Array.isArray(timestamps) || timestamps.length < 10) return null;
  const intervals = [];
  for (let i = 1; i < timestamps.length; i++) {
    const d = timestamps[i] - timestamps[i - 1];
    if (d > 0 && d < 100) intervals.push(d);
  }
  if (intervals.length < 9) return null;
  const sorted = [...intervals].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const mean = intervals.reduce((s, v) => s + v, 0) / intervals.length;
  const variance = intervals.reduce((s, v) => s + (v - mean) ** 2, 0) / intervals.length;
  const std = Math.sqrt(variance);
  return {
    hz: Math.round(1000 / median),
    medianFrameMs: Number(median.toFixed(2)),
    jitterMs: Number(std.toFixed(2)),
    samples: intervals.length,
  };
}

export function cpsResult(clicks, seconds) {
  if (!seconds || seconds <= 0) return 0;
  return Number((clicks / seconds).toFixed(1));
}

// 系统报告文本：只拼调用方实际取到的字段，取不到的明说「浏览器未提供」。
export function buildSystemReport(info, date = new Date()) {
  const line = (label, value) => `${label}：${value === null || value === undefined || value === '' ? '浏览器未提供' : value}`;
  const lines = [
    '【proHub 硬件检测报告】',
    line('生成时间', date.toLocaleString('zh-CN', { hour12: false })),
    line('操作系统/平台', info.platform),
    line('浏览器', info.userAgent),
    line('语言', info.language),
    line('屏幕分辨率', info.screen),
    line('可用区域', info.availScreen),
    line('窗口大小', info.viewport),
    line('设备像素比 DPR', info.dpr),
    line('色深', info.colorDepth ? `${info.colorDepth} 位` : null),
    line('触控点数', info.maxTouchPoints),
    line('CPU 逻辑核心', info.hardwareConcurrency),
    line('设备内存', info.deviceMemory ? `约 ${info.deviceMemory} GB（浏览器粗略值）` : null),
    line('网络类型', info.networkType),
    line('网络下行估算', info.downlink ? `${info.downlink} Mbps（浏览器估算）` : null),
    line('在线状态', info.online === null || info.online === undefined ? null : info.online ? '在线' : '离线'),
  ];
  if (info.keyboard) lines.push(line('键盘测试', info.keyboard));
  if (info.refreshHz) lines.push(line('屏幕刷新率实测', `约 ${info.refreshHz} Hz（浏览器测量近似）`));
  return lines.join('\n');
}

export const SCREEN_COLORS = [
  { id: 'black', label: '黑（查亮点/漏光）', css: '#000000', hint: '关灯看：有发亮的点是亮点，四角/边缘发白是漏光（IPS 辉光换角度会变，漏光不变）' },
  { id: 'white', label: '白（查暗点/均匀性）', css: '#ffffff', hint: '找发黑/发灰的点；整屏颜色是否均匀，有没有明显色块' },
  { id: 'red', label: '红', css: '#ff0000', hint: '找不亮或颜色异常的像素点' },
  { id: 'green', label: '绿', css: '#00ff00', hint: '找不亮或颜色异常的像素点' },
  { id: 'blue', label: '蓝', css: '#0000ff', hint: '找不亮或颜色异常的像素点' },
  { id: 'gray', label: '灰（查均匀性）', css: '#808080', hint: '看四角与中心亮度是否一致，有没有脏屏/云纹' },
  { id: 'gradient', label: '渐变（查色带）', css: 'linear-gradient(90deg,#000,#fff)', hint: '渐变应平滑过渡，出现明显阶梯条纹说明色深/色带表现一般' },
];
