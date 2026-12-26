// 音视频剪辑页的纯函数：时间格式化、片段校验、GIF 体积估算

export function fmtTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00.0';
  // 先按十分之一秒取整再拆分，避免 59.96 显示成 0:60.0
  const totalTenths = Math.round(sec * 10);
  const m = Math.floor(totalTenths / 600);
  const s = (totalTenths - m * 600) / 10;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function clampSegment(start, end, duration) {
  const d = Number.isFinite(duration) && duration > 0 ? duration : 0;
  let s = Number(start);
  if (!Number.isFinite(s) || s < 0) s = 0;
  // 结束时间为空/0/负数/非数字时保留为 0 交给 validateSegment 明确报错，
  // 不能静默钳成整段时长（用户清空输入框却提交了全片）。
  let e = Number(end);
  if (!Number.isFinite(e) || e < 0) e = 0;
  if (d && s > d) s = d;
  if (d && e > d) e = d;
  return { start: Math.round(s * 10) / 10, end: Math.round(e * 10) / 10 };
}

export function validateSegment(start, end, duration, maxSeconds = 0) {
  if (!Number.isFinite(duration) || duration <= 0) return '还没读到视频时长，请等预览加载完再试';
  if (!Number.isFinite(start) || !Number.isFinite(end)) return '开始和结束时间都要填数字';
  if (start < 0) return '开始时间不能小于 0';
  if (end > duration + 0.05) return '结束时间不能超过视频时长';
  if (end <= start) return '结束时间必须大于开始时间';
  if (maxSeconds && end - start > maxSeconds) {
    return `片段超过 ${maxSeconds} 秒上限，将只取前 ${maxSeconds} 秒`;
  }
  return '';
}

// GIF 体积粗估（量级参考）：像素数 × 帧数 × 每像素字节经验值
export function estimateGifBytes({ width, videoWidth, videoHeight, fps, seconds, quality }) {
  if (![width, videoWidth, videoHeight, fps, seconds].every((n) => Number.isFinite(n) && n > 0)) return 0;
  const height = Math.max(1, Math.round((width * videoHeight) / videoWidth));
  const perPixel = { high: 0.32, medium: 0.2, low: 0.11 }[quality] || 0.2;
  return Math.round(width * height * fps * Math.min(seconds, 30) * perPixel);
}

export function fmtBytes(n) {
  if (!Number.isFinite(n) || n <= 0) return '';
  if (n > 1048576) return `${(n / 1048576).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(n / 1024))} KB`;
}
