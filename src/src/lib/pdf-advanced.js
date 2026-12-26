// PDF 高级页签（隐私打码 / 签名盖章 / 压缩瘦身）的纯逻辑与导出构建。
// 全部在浏览器本地完成：pdfjs-dist 负责渲染页面，pdf-lib 负责重组 PDF。
// 坐标约定：遮罩与签名位置都用相对坐标（0~1，x 相对页宽、y 相对页高），
// 与预览缩放无关，导出时再换算到目标像素/点阵。

export const PDF_ADVANCED_MAX_BYTES = 50 * 1024 * 1024; // 50MB，浏览器内存上限内的保守值
export const PDF_COMPRESS_MAX_PAGES = 300;

export const COMPRESS_PRESETS = [
  { key: 'light', label: '轻度', dpi: 150, quality: 0.85, desc: '清晰度优先，适合扫描件轻微瘦身' },
  { key: 'balanced', label: '均衡', dpi: 120, quality: 0.75, desc: '体积与清晰度平衡，日常发送推荐' },
  { key: 'strong', label: '强力', dpi: 90, quality: 0.6, desc: '体积优先，文字会明显变糊' },
];

export const clamp01 = (v) => Math.min(1, Math.max(0, v));

/** 拖拽两点（相对坐标）→ 规范化矩形，自动处理反向拖拽并钳制到页面内。 */
export function normalizeDragRect(x0, y0, x1, y1) {
  const ax = clamp01(x0), ay = clamp01(y0), bx = clamp01(x1), by = clamp01(y1);
  return {
    x: Math.min(ax, bx),
    y: Math.min(ay, by),
    w: Math.abs(bx - ax),
    h: Math.abs(by - ay),
  };
}

/** 移动矩形（相对位移），不超出页面。 */
export function moveRect(rect, dx, dy) {
  return {
    ...rect,
    x: Math.min(Math.max(0, rect.x + dx), 1 - rect.w),
    y: Math.min(Math.max(0, rect.y + dy), 1 - rect.h),
  };
}

/** 拖角缩放矩形，corner 为 nw/ne/sw/se，对角固定，最小边长 min。 */
export function resizeRect(rect, corner, dx, dy, min = 0.01) {
  let { x, y, w, h } = rect;
  if (corner.includes('e')) w = rect.w + dx;
  if (corner.includes('w')) { x = rect.x + dx; w = rect.w - dx; }
  if (corner.includes('s')) h = rect.h + dy;
  if (corner.includes('n')) { y = rect.y + dy; h = rect.h - dy; }
  if (w < min) { if (corner.includes('w')) x -= min - w; w = min; }
  if (h < min) { if (corner.includes('n')) y -= min - h; h = min; }
  x = Math.max(0, x); y = Math.max(0, y);
  w = Math.min(w, 1 - x); h = Math.min(h, 1 - y);
  return { ...rect, x, y, w, h };
}

/**
 * 把一个遮罩烘焙到 canvas 上（像素坐标）。
 * black 纯黑块；mosaic 大块马赛克；blur 多次降采样模糊（不用 ctx.filter，
 * Safari 兼容性差）。mosaic/blur 都先把原区域拷出来再处理，避免自采样污染。
 */
export function applyMask(ctx, sourceCanvas, maskPx, style) {
  const x = Math.round(maskPx.x), y = Math.round(maskPx.y);
  const w = Math.max(1, Math.round(maskPx.w)), h = Math.max(1, Math.round(maskPx.h));
  if (style === 'black') {
    ctx.fillStyle = '#111111';
    ctx.fillRect(x, y, w, h);
    return;
  }
  const region = document.createElement('canvas');
  region.width = w; region.height = h;
  region.getContext('2d').drawImage(sourceCanvas, x, y, w, h, 0, 0, w, h);
  if (style === 'mosaic') {
    // 块越大越安全：短边约分 4~6 块，且不小于 10px
    const block = Math.max(18, Math.round(Math.min(w, h) / 3)); // 块要足够大，细长遮罩也不能留下可辨笔画
    const tw = Math.max(1, Math.ceil(w / block)), th = Math.max(1, Math.ceil(h / block));
    const tiny = document.createElement('canvas');
    tiny.width = tw; tiny.height = th;
    tiny.getContext('2d').drawImage(region, 0, 0, tw, th);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tiny, 0, 0, tw, th, x, y, w, h);
    ctx.imageSmoothingEnabled = true;
    return;
  }
  // blur：降到约 1/14 再平滑放大，两遍，细节不可恢复
  let cur = region;
  for (let i = 0; i < 2; i++) {
    const tw = Math.max(1, Math.round(w / 20)), th = Math.max(1, Math.round(h / 20));
    const tiny = document.createElement('canvas');
    tiny.width = tw; tiny.height = th;
    const tctx = tiny.getContext('2d');
    tctx.imageSmoothingEnabled = true;
    tctx.drawImage(cur, 0, 0, tw, th);
    const back = document.createElement('canvas');
    back.width = w; back.height = h;
    const bctx = back.getContext('2d');
    bctx.imageSmoothingEnabled = true;
    bctx.drawImage(tiny, 0, 0, tw, th, 0, 0, w, h);
    cur = back;
  }
  ctx.drawImage(cur, x, y);
}

export function canvasToBytes(canvas, type = 'image/jpeg', quality = 0.9) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(async (blob) => {
      if (!blob) { reject(new Error('页面渲染导出失败')); return; }
      resolve(new Uint8Array(await blob.arrayBuffer()));
    }, type, quality);
  });
}

function withTimeout(promise, ms, message) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(message)), ms)),
  ]);
}

const nextFrame = () => new Promise((r) => setTimeout(r, 0));

/** 用 pdfjs 渲染一页到 canvas（白底），scale 为相对 PDF 点阵的倍率。 */
export async function renderPageCanvas(pdfjsDoc, pageIndex, scale) {
  const page = await pdfjsDoc.getPage(pageIndex + 1);
  const base = page.getViewport({ scale: 1 });
  const capped = Math.min(scale, 4000 / Math.max(base.width, base.height));
  const viewport = page.getViewport({ scale: capped });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const task = page.render({ canvas, canvasContext: ctx, viewport, background: 'rgb(255,255,255)' });
  await withTimeout(task.promise, 60000, `第 ${pageIndex + 1} 页渲染超时，文件可能过于复杂`);
  return { canvas, widthPt: base.width, heightPt: base.height, scale: capped };
}

/** 清除文档元数据（标题/作者/主题/关键词/创建工具 + XMP 元数据流）。 */
export async function clearPdfMetadata(doc) {
  const { PDFName } = await import('pdf-lib');
  doc.setTitle('');
  doc.setAuthor('');
  doc.setSubject('');
  doc.setKeywords([]);
  doc.setCreator('');
  doc.setProducer('');
  // 日期也清掉；注意调用方 load/create 时要传 updateMetadata:false，
  // 否则 pdf-lib 会在打开时把 Producer/修改日期写回去
  try { doc.setCreationDate(new Date(0)); } catch { /* ignore */ }
  try { doc.setModificationDate(new Date(0)); } catch { /* ignore */ }
  // Info 字典里的自定义键一并删
  try {
    const info = doc.context.lookup(doc.context.trailerInfo.Info);
    if (info?.keys) for (const k of [...info.keys()]) info.delete(k);
  } catch { /* ignore */ }
  try { doc.catalog.delete(PDFName.of('Metadata')); } catch { /* 无 XMP 时忽略 */ }
}

/** 读取现有元数据（只返回非空项），供页面展示将要清除的内容。 */
export function readPdfMetadata(doc) {
  const items = [
    ['标题', doc.getTitle()],
    ['作者', doc.getAuthor()],
    ['主题', doc.getSubject()],
    ['关键词', doc.getKeywords()],
    ['创建工具', doc.getCreator()],
    ['生成程序', doc.getProducer()],
  ];
  return items.filter(([, v]) => v && String(v).trim()).map(([label, value]) => ({ label, value: String(value) }));
}

/**
 * 真打码导出：有遮罩的页渲染成图片并烘焙遮罩后替换原页（文字层随之消失，
 * 敏感内容在文件里不复存在）；无遮罩页原样复制，保留文字层。
 */
export async function buildRedactedPdf({ bytes, pdfjsDoc, masksByPage, onProgress, shouldCancel }) {
  const { PDFDocument } = await import('pdf-lib');
  const src = await PDFDocument.load(bytes, { updateMetadata: false });
  const out = await PDFDocument.create({ updateMetadata: false });
  const total = src.getPageCount();
  let redactedPages = 0;
  for (let i = 0; i < total; i++) {
    if (shouldCancel?.()) throw new Error('已取消');
    onProgress?.(i + 1, total);
    const masks = masksByPage[i] || [];
    if (!masks.length) {
      const [copied] = await out.copyPages(src, [i]);
      out.addPage(copied);
    } else {
      redactedPages++;
      const { canvas, widthPt, heightPt } = await renderPageCanvas(pdfjsDoc, i, 2);
      const ctx = canvas.getContext('2d');
      for (const m of masks) {
        applyMask(ctx, canvas, {
          x: m.x * canvas.width, y: m.y * canvas.height,
          w: m.w * canvas.width, h: m.h * canvas.height,
        }, m.style);
      }
      const jpg = await canvasToBytes(canvas, 'image/jpeg', 0.92);
      const img = await out.embedJpg(jpg);
      const page = out.addPage([widthPt, heightPt]);
      page.drawImage(img, { x: 0, y: 0, width: widthPt, height: heightPt });
    }
    await nextFrame();
  }
  await clearPdfMetadata(out);
  return { bytes: await out.save(), redactedPages, totalPages: total };
}

/** 签名落点换算：placement 是预览（已按页面旋转显示）里的相对坐标，
 * 换算成 pdf-lib drawImage 的未旋转页坐标 + 旋转角。rotation 为页面 /Rotate 值。 */
export function signedDrawParams(pageW, pageH, rotation, placement) {
  const rot = ((rotation % 360) + 360) % 360;
  const dispW = rot === 90 || rot === 270 ? pageH : pageW;
  const dispH = rot === 90 || rot === 270 ? pageW : pageH;
  const L = placement.x * dispW;
  const T = placement.y * dispH;
  const w = placement.w * dispW;
  const h = w * placement.aspect;
  if (rot === 90) return { x: T + h, y: L, width: w, height: h, rotate: 90 };
  if (rot === 180) return { x: pageW - L, y: T + h, width: w, height: h, rotate: 180 };
  if (rot === 270) return { x: pageW - T - h, y: pageH - L, width: w, height: h, rotate: 270 };
  return { x: L, y: pageH - T - h, width: w, height: h, rotate: 0 };
}

/** 签名导出：在原 PDF 上叠加透明底签名 PNG，保留文字层。 */
export async function buildSignedPdf({ bytes, signaturePngBytes, placement, scope, signPageIndex }) {
  const { PDFDocument, degrees } = await import('pdf-lib');
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const img = await doc.embedPng(signaturePngBytes);
  const pages = doc.getPages();
  const targets = scope === 'all' ? pages.map((_, i) => i) : [signPageIndex];
  for (const i of targets) {
    const page = pages[i];
    const { width, height } = page.getSize();
    // 高度按签名图片宽高比逐页计算；旋转过的页面按 /Rotate 换算落点，
    // 否则签名会落到错误位置且方向不对
    const params = signedDrawParams(width, height, page.getRotation().angle, placement);
    page.drawImage(img, { ...params, rotate: degrees(params.rotate) });
  }
  return { bytes: await doc.save(), signedPages: targets.length, totalPages: pages.length };
}

/** 压缩导出：逐页渲染成 JPEG 重建 PDF（文字变图片，链接/书签丢失）。 */
export async function buildCompressedPdf({ pdfjsDoc, preset, onProgress, shouldCancel }) {
  const { PDFDocument } = await import('pdf-lib');
  const out = await PDFDocument.create({ updateMetadata: false });
  const total = pdfjsDoc.numPages;
  const scale = preset.dpi / 72;
  for (let i = 0; i < total; i++) {
    if (shouldCancel?.()) throw new Error('已取消');
    onProgress?.(i + 1, total);
    const { canvas, widthPt, heightPt } = await renderPageCanvas(pdfjsDoc, i, scale);
    const jpg = await canvasToBytes(canvas, 'image/jpeg', preset.quality);
    const img = await out.embedJpg(jpg);
    const page = out.addPage([widthPt, heightPt]);
    page.drawImage(img, { x: 0, y: 0, width: widthPt, height: heightPt });
    await nextFrame();
  }
  await clearPdfMetadata(out);
  return { bytes: await out.save(), totalPages: total };
}

/** 按第一页样本估算压缩后体积（各页内容差异大时仅供参考）。 */
export async function estimateCompressedSize(pdfjsDoc, preset) {
  const { canvas } = await renderPageCanvas(pdfjsDoc, 0, preset.dpi / 72);
  const jpg = await canvasToBytes(canvas, 'image/jpeg', preset.quality);
  return jpg.length * pdfjsDoc.numPages + 2048;
}

/** 仅清除元数据导出（不渲染，文字层/链接保留）。 */
export async function buildMetadataClearedPdf({ bytes }) {
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  await clearPdfMetadata(doc);
  return { bytes: await doc.save(), totalPages: doc.getPageCount() };
}
