// 音视频剪辑页的纯函数：时间格式化、片段校验、GIF 体积估算

export function fmtTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00.0';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function clampSegment(start, end, duration) {
  const d = Number.isFinite(duration) && duration > 0 ? duration : 0;
  let s = Math.max(0, Number(start) || 0);
  let e = Number(end);
  if (!Number.isFinite(e) || e <= 0 || (d && e > d)) e = d;
  if (d && s > d) s = d;
  return { start: Math.round(s * 10) / 10, end: Math.round(e * 10) / 10 };
}

export function validateSegment(start, end, duration, maxSeconds = 0) {
  if (!duration) return '还没读到视频时长，请等预览加载完再试';
  if (end <= start) return '结束时间必须大于开始时间';
  if (maxSeconds && end - start > maxSeconds) {
    return `片段超过 ${maxSeconds} 秒上限，将只取前 ${maxSeconds} 秒`;
  }
  return '';
}

// GIF 体积粗估（量级参考）：像素数 × 帧数 × 每像素字节经验值
export function estimateGifBytes({ width, videoWidth, videoHeight, fps, seconds, quality }) {
  if (!videoWidth || !videoHeight || !seconds) return 0;
  const height = Math.round((width * videoHeight) / videoWidth);
  const perPixel = { high: 0.32, medium: 0.2, low: 0.11 }[quality] || 0.2;
  return Math.round(width * height * fps * Math.min(seconds, 30) * perPixel);
}

export function fmtBytes(n) {
  if (!n) return '';
  if (n > 1048576) return `${(n / 1048576).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(n / 1024))} KB`;
}
