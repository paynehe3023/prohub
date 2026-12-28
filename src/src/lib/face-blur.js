// 人脸自动打码的纯函数：检测框扩边/裁剪、马赛克块大小、导出文件名去重。
// 检测本身在 FaceBlur.vue 里用 MediaPipe 本地跑，这里只放可单测的几何逻辑。

/** 把检测框按比例扩边（BlazeFace 框偏紧，扩边避免露出额头/下巴），并裁剪到图片内。 */
export function expandBox(box, imgW, imgH, ratio = 0.3) {
  const padX = box.width * ratio;
  const padY = box.height * ratio;
  const x = Math.max(0, box.x - padX);
  const y = Math.max(0, box.y - padY);
  const right = Math.min(imgW, box.x + box.width + padX);
  const bottom = Math.min(imgH, box.y + box.height + padY);
  return { x, y, width: Math.max(1, right - x), height: Math.max(1, bottom - y) };
}

/** 把任意框裁剪到图片范围内，宽高至少 1。 */
export function clampBox(box, imgW, imgH) {
  const x = Math.min(Math.max(0, box.x), Math.max(0, imgW - 1));
  const y = Math.min(Math.max(0, box.y), Math.max(0, imgH - 1));
  return {
    x,
    y,
    width: Math.max(1, Math.min(box.width, imgW - x)),
    height: Math.max(1, Math.min(box.height, imgH - y)),
  };
}

/**
 * 马赛克目标小图尺寸：strength 1-10 越大块越大。
 * 以框宽为基准，块数从约 24 降到约 5，保证小脸也看得出打码、大脸不留可辨细节。
 */
export function mosaicSize(boxW, boxH, strength = 10) {
  const s = Math.min(20, Math.max(1, strength));
  const cols = Math.max(3, Math.round(32 - s * 1.45)); // 1→31, 10→18, 20→3
  const w = Math.max(2, Math.min(cols, Math.round(boxW)));
  const h = Math.max(2, Math.round((w * boxH) / Math.max(1, boxW)));
  return { w, h };
}

/** 模糊半径（像素）：strength 1-10，按框宽比例，至少 4px。 */
export function blurRadius(boxW, strength = 10) {
  const s = Math.min(20, Math.max(1, strength));
  return Math.max(3, Math.round(boxW * (0.01 + s * 0.014)));
}

/** 导出文件名：原名-打码.ext；HEIC/未知格式统一 jpg，PNG 保持 png，其余 jpg。 */
export function exportName(name, format) {
  const base = String(name || 'photo').replace(/\.[^.]+$/, '') || 'photo';
  const ext = format === 'png' ? 'png' : 'jpg';
  return `${base}-打码.${ext}`;
}

/** 批量导出时同名文件加序号，避免 ZIP 内互相覆盖。 */
export function dedupeNames(names) {
  const seen = new Map();
  return names.map((n) => {
    const count = seen.get(n) || 0;
    seen.set(n, count + 1);
    if (count === 0) return n;
    const dot = n.lastIndexOf('.');
    return dot > 0 ? `${n.slice(0, dot)} (${count + 1})${n.slice(dot)}` : `${n} (${count + 1})`;
  });
}
