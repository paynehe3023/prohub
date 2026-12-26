// 照片元数据无损清除：直接删文件里的元数据段/块，像素数据原样保留，不重压缩。
// JPEG: APPn 白名单——只保留 APP0(JFIF 头，JFXX 缩略图删)、APP2(仅 ICC_PROFILE，MPF 多图删)、
//   APP14(Adobe 色彩变换)；其余 APPn(EXIF/XMP/Photoshop/Ducky 等)与 COM 全删。
//   渐进式 JPEG 多次扫描之间的段同样处理；EOI 之后的附加数据截断。
//   若原图靠 EXIF Orientation 显示方向，全清后补一个只含 Orientation 的最小 EXIF 段，避免图片变歪。
// PNG: 删 eXIf / tEXt / iTXt / zTXt / tIME 块；无 IHDR/IEND 的假 PNG 报错。
// WebP: 删 EXIF / XMP 块并清 VP8X 对应标志位，修正 RIFF 总长；无图像块的假 WebP 报错。

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export function detectImageFormat(bytes) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg';
  if (bytes.length >= 8 && PNG_SIGNATURE.every((b, i) => bytes[i] === b)) return 'png';
  if (bytes.length >= 12
    && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF'
    && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return 'webp';
  // HEIC/HEIF/AVIF: ftyp box，查 major brand 与 compatible brands
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(4, 8)) === 'ftyp') {
    const boxLen = ((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0;
    const end = Math.min(bytes.length, boxLen >= 16 ? boxLen : 16);
    const brands = [];
    for (let o = 8; o + 4 <= end; o += 4) {
      if (o === 12) continue; // minor version，不是 brand
      brands.push(String.fromCharCode(...bytes.slice(o, o + 4)).toLowerCase());
    }
    if (brands.some((b) => ['heic', 'heix', 'hevc', 'mif1', 'mif2', 'heim', 'heis'].includes(b))) return 'heic';
    if (brands.some((b) => ['avif', 'avis'].includes(b))) return 'avif';
  }
  return 'unknown';
}

// 从 JPEG 的 EXIF APP1 段里读 Orientation（IFD0 tag 0x0112），读不到返回 1
export function readJpegOrientation(bytes) {
  let i = 2;
  while (i + 2 <= bytes.length) {
    if (bytes[i] !== 0xff) break;
    let j = i + 1;
    while (j < bytes.length && bytes[j] === 0xff) j++; // 填充 FF
    if (j + 2 >= bytes.length) break;
    const marker = bytes[j];
    if (marker === 0xda || marker === 0xd9) break; // SOS / EOI，后面是图像数据
    const len = (bytes[j + 1] << 8) | bytes[j + 2];
    if (len < 2 || j + 1 + len > bytes.length) break;
    const segEnd = j + 1 + len;
    if (marker === 0xe1 && len > 6
      && String.fromCharCode(...bytes.slice(j + 3, j + 9)) === 'Exif\0\0') {
      const tiff = j + 9;
      if (tiff + 8 > segEnd) return 1;
      const little = bytes[tiff] === 0x49 && bytes[tiff + 1] === 0x49;
      const big = bytes[tiff] === 0x4d && bytes[tiff + 1] === 0x4d;
      if (!little && !big) return 1;
      const u16 = (o) => little ? bytes[o] | (bytes[o + 1] << 8) : (bytes[o] << 8) | bytes[o + 1];
      const u32 = (o) => little
        ? (bytes[o] | (bytes[o + 1] << 8) | (bytes[o + 2] << 16) | (bytes[o + 3] << 24)) >>> 0
        : ((bytes[o] << 24) | (bytes[o + 1] << 16) | (bytes[o + 2] << 8) | bytes[o + 3]) >>> 0;
      const ifd0 = tiff + u32(tiff + 4);
      if (ifd0 + 2 > segEnd) return 1;
      const count = u16(ifd0);
      for (let e = 0; e < count; e++) {
        const entry = ifd0 + 2 + e * 12;
        if (entry + 12 > segEnd) break;
        if (u16(entry) === 0x0112) {
          const v = u16(entry + 8);
          return v >= 1 && v <= 8 ? v : 1;
        }
      }
      return 1;
    }
    i = segEnd;
  }
  return 1;
}

// 只含 Orientation 的最小 EXIF APP1 段
function orientationOnlySegment(orientation) {
  const tiff = new Uint8Array([
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, // II*\0, IFD0 at 8
    0x01, 0x00, // 1 entry
    0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, orientation, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00, // next IFD = none
  ]);
  const payload = new Uint8Array(6 + tiff.length);
  payload.set([0x45, 0x78, 0x69, 0x66, 0x00, 0x00], 0); // Exif\0\0
  payload.set(tiff, 6);
  const segLen = payload.length + 2;
  const seg = new Uint8Array(2 + segLen);
  seg[0] = 0xff; seg[1] = 0xe1;
  seg[2] = (segLen >> 8) & 0xff; seg[3] = segLen & 0xff;
  seg.set(payload, 4);
  return seg;
}

// keepExif=true 时保留 EXIF APP1（供「仅清定位」后续用 piexifjs 改写 GPS），
// 但其余元数据段照删（XMP 里也可能藏 GPS，JFXX/MPF 里藏缩略图）。
export function stripJpegMetadata(bytes, { keepExif = false } = {}) {
  if (detectImageFormat(bytes) !== 'jpeg') throw new Error('不是有效的 JPEG 文件');
  const orientation = readJpegOrientation(bytes);
  const parts = [bytes.slice(0, 2)]; // SOI
  const removed = [];
  let i = 2;
  let insertedOrientation = false;
  let sawScan = false;
  while (i < bytes.length) {
    if (bytes[i] !== 0xff) throw new Error('JPEG 结构损坏（段标记异常）');
    // 跳过填充的 0xFF
    let j = i + 1;
    while (j < bytes.length && bytes[j] === 0xff) j++;
    if (j >= bytes.length) break;
    const marker = bytes[j];
    if (marker === 0xd9) { parts.push(bytes.slice(i, j + 1)); i = j + 1; break; } // EOI：其后附加数据截断
    if (marker >= 0xd0 && marker <= 0xd7) { parts.push(bytes.slice(i, j + 1)); i = j + 1; continue; }
    if (j + 3 > bytes.length) throw new Error('JPEG 结构损坏（段长度缺失）');
    const len = (bytes[j + 1] << 8) | bytes[j + 2];
    if (len < 2 || j + 1 + len > bytes.length) throw new Error('JPEG 结构损坏（段长度越界）');
    const segEnd = j + 1 + len;
    if (marker === 0xda) { // SOS：段头 + 熵编码扫描数据（FF00 转义、FFD0-D7 重启标记），
      // 扫描在下一个真标记处结束——渐进式 JPEG 后面还有段要继续清洗，不能整段照抄到底
      sawScan = true;
      let k = segEnd;
      while (k < bytes.length) {
        if (bytes[k] !== 0xff) { k++; continue; }
        let m = k + 1;
        while (m < bytes.length && bytes[m] === 0xff) m++; // 填充 FF
        if (m >= bytes.length) { k = bytes.length; break; }
        const sm = bytes[m];
        if (sm === 0x00 || (sm >= 0xd0 && sm <= 0xd7)) { k = m + 1; continue; }
        break; // 真标记（EOI/下一段）：扫描数据到 k 为止
      }
      parts.push(bytes.slice(i, k));
      i = k;
      continue;
    }
    const payloadHead = String.fromCharCode(...bytes.slice(j + 3, Math.min(segEnd, j + 15)));
    const isExifApp1 = marker === 0xe1 && payloadHead.startsWith('Exif\0\0');
    // 白名单：APP0 仅 JFIF 头（JFXX 缩略图删）、APP2 仅 ICC_PROFILE（MPF 多图删）、APP14 Adobe
    const keepApp = (marker === 0xe0 && payloadHead.startsWith('JFIF\0'))
      || (marker === 0xe2 && payloadHead.startsWith('ICC_PROFILE\0'))
      || marker === 0xee
      || (isExifApp1 && keepExif);
    const isApp = marker >= 0xe0 && marker <= 0xef;
    if ((isApp && !keepApp) || marker === 0xfe) {
      removed.push(isExifApp1 ? 'EXIF'
        : marker === 0xe1 ? 'XMP'
        : marker === 0xed ? 'Photoshop'
        : marker === 0xfe ? '注释'
        : `APP${marker - 0xe0}`);
      if (isExifApp1 && !keepExif && orientation !== 1 && !insertedOrientation) {
        parts.push(orientationOnlySegment(orientation));
        insertedOrientation = true;
      }
    } else {
      parts.push(bytes.slice(i, segEnd));
    }
    i = segEnd;
  }
  if (!sawScan) throw new Error('JPEG 结构损坏（缺少图像扫描数据）');
  const total = parts.reduce((a, p) => a + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.length; }
  return { bytes: out, removed, orientation, orientationPreserved: insertedOrientation || orientation === 1 };
}

const PNG_DROP = new Set(['eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME']);
// 已知安全的块（像素/色彩/动图结构）；其余未知辅助块可能藏文本信息，一并删除
const PNG_KEEP = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'cHRM', 'gAMA', 'iCCP',
  'sBIT', 'sRGB', 'bKGD', 'hIST', 'pHYs', 'sPLT', 'acTL', 'fcTL', 'fdAT']);
export function stripPngMetadata(bytes) {
  if (detectImageFormat(bytes) !== 'png') throw new Error('不是有效的 PNG 文件');
  const parts = [bytes.slice(0, 8)];
  const removed = [];
  let i = 8;
  let sawIhdr = false; let sawIdat = false; let sawIend = false;
  while (i + 8 <= bytes.length) {
    const len = ((bytes[i] << 24) | (bytes[i + 1] << 16) | (bytes[i + 2] << 8) | bytes[i + 3]) >>> 0;
    const type = String.fromCharCode(...bytes.slice(i + 4, i + 8));
    const end = i + 12 + len;
    if (end > bytes.length) throw new Error('PNG 结构损坏（块长度越界）');
    if (!sawIhdr && type !== 'IHDR') throw new Error('PNG 结构损坏（首块不是 IHDR）');
    if (type === 'IHDR') sawIhdr = true;
    if (type === 'IDAT') sawIdat = true;
    if (PNG_DROP.has(type) || !PNG_KEEP.has(type)) removed.push(type);
    else parts.push(bytes.slice(i, end));
    i = end;
    if (type === 'IEND') { sawIend = true; break; }
  }
  if (!sawIhdr || !sawIdat || !sawIend) throw new Error('PNG 结构损坏（缺少 IHDR/IDAT/IEND）');
  const total = parts.reduce((a, p) => a + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.length; }
  return { bytes: out, removed };
}

export function stripWebpMetadata(bytes) {
  if (detectImageFormat(bytes) !== 'webp') throw new Error('不是有效的 WebP 文件');
  const parts = [];
  const removed = [];
  let i = 12;
  let sawImage = false;
  while (i + 8 <= bytes.length) {
    const type = String.fromCharCode(...bytes.slice(i, i + 4));
    const len = (bytes[i + 4] | (bytes[i + 5] << 8) | (bytes[i + 6] << 16) | (bytes[i + 7] << 24)) >>> 0;
    const end = i + 8 + len + (len % 2);
    if (end > bytes.length) throw new Error('WebP 结构损坏（块长度越界）');
    if (type === 'VP8 ' || type === 'VP8L' || type === 'ANMF') sawImage = true;
    if (type === 'EXIF' || type === 'XMP ') {
      removed.push(type.trim());
    } else {
      const chunk = bytes.slice(i, end);
      if (type === 'VP8X' && chunk.length >= 9) {
        chunk[8] &= ~0x08; // EXIF flag
        chunk[8] &= ~0x04; // XMP flag
      }
      parts.push(chunk);
    }
    i = end;
  }
  if (!sawImage) throw new Error('WebP 结构损坏（缺少图像数据块）');
  const bodyLen = parts.reduce((a, p) => a + p.length, 0);
  const out = new Uint8Array(12 + bodyLen);
  out.set(bytes.slice(0, 12), 0);
  const riffSize = 4 + bodyLen;
  out[4] = riffSize & 0xff; out[5] = (riffSize >> 8) & 0xff;
  out[6] = (riffSize >> 16) & 0xff; out[7] = (riffSize >> 24) & 0xff;
  let off = 12;
  for (const p of parts) { out.set(p, off); off += p.length; }
  return { bytes: out, removed };
}

// exifr 不直接解析 WebP 容器，取出 EXIF 块的 TIFF 载荷交给它解析
export function extractWebpExif(bytes) {
  if (detectImageFormat(bytes) !== 'webp') return null;
  let i = 12;
  while (i + 8 <= bytes.length) {
    const type = String.fromCharCode(...bytes.slice(i, i + 4));
    const len = (bytes[i + 4] | (bytes[i + 5] << 8) | (bytes[i + 6] << 16) | (bytes[i + 7] << 24)) >>> 0;
    if (i + 8 + len > bytes.length) return null;
    if (type === 'EXIF') return bytes.slice(i + 8, i + 8 + len);
    i += 8 + len + (len % 2);
  }
  return null;
}

// 全清入口：按格式分发。HEIC 无法无损删段，抛错由 UI 走转码路径。
export function stripAllMetadata(bytes) {
  const fmt = detectImageFormat(bytes);
  if (fmt === 'jpeg') return { ...stripJpegMetadata(bytes), format: fmt };
  if (fmt === 'png') return { ...stripPngMetadata(bytes), format: fmt };
  if (fmt === 'webp') return { ...stripWebpMetadata(bytes), format: fmt };
  if (fmt === 'heic') throw new Error('HEIC 无法无损删除元数据段，需要转成 JPG 再清理（会重新编码）');
  if (fmt === 'avif') throw new Error('AVIF 无法无损删除元数据段，需要转成 JPG 再清理（会重新编码）');
  throw new Error('不支持的图片格式（支持 JPG / PNG / WebP / HEIC）');
}
