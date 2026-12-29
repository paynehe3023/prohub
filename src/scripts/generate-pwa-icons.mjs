// 构建时生成 PWA maskable / apple-touch 图标（全幅蓝渐变 + 白 P，沿用 favicon 视觉）。
// 图标是二进制，不进 git（快照推送只支持文本），与 copy-tesseract/pdfjs 同模式：
// prebuild/predev 时生成到 public/，.gitignore 排除。
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const publicDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');

// favicon.svg 中 P 字形的轮廓（32×32 viewBox），曲线用二次贝塞尔采样近似
function quad(p0, p1, p2, steps = 24) {
  const pts = [];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    pts.push([
      mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0],
      mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1],
    ]);
  }
  return pts;
}
const OUTER = [
  [9, 4.5], [17.1, 4.5],
  ...quad([17.1, 4.5], [26, 4.5], [26, 12.95]),
  ...quad([26, 12.95], [26, 21.5], [16.9, 21.5]),
  [14.5, 21.5], [14.5, 27.5], [9, 27.5],
];
const COUNTER = [
  [14.5, 9.3], [16.7, 9.3],
  ...quad([16.7, 9.3], [20.5, 9.3], [20.5, 13.05]),
  ...quad([20.5, 13.05], [20.5, 16.7], [16.7, 16.7]),
  [14.5, 16.7],
];

function inPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function renderIcon(size, admin = false) {
  const raw = Buffer.alloc(size * (1 + size * 3));
  // 主站蓝渐变；管理后台深石板底，与主站图标一眼区分
  const a = admin ? [15, 23, 42] : [59, 130, 246];
  const b = admin ? [51, 65, 85] : [99, 102, 241];
  // 字形占 72% 居中，落在 maskable 安全区内
  const scale = (size * 0.72) / 32;
  const offset = size * 0.14;
  for (let y = 0; y < size; y++) {
    const row = y * (1 + size * 3);
    raw[row] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      const t = (x + y) / (2 * size - 2);
      let r = Math.round(a[0] + (b[0] - a[0]) * t);
      let g = Math.round(a[1] + (b[1] - a[1]) * t);
      let bl = Math.round(a[2] + (b[2] - a[2]) * t);
      const gx = (x + 0.5 - offset) / scale;
      const gy = (y + 0.5 - offset) / scale;
      if (inPolygon(gx, gy, OUTER) && !inPolygon(gx, gy, COUNTER)) {
        r = 255; g = 255; bl = 255;
      }
      if (admin) {
        // 右下角琥珀管理角标：圆环 + 中心点
        const cx = size * 0.76; const cy = size * 0.76;
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d < size * 0.155) { r = 245; g = 158; bl = 11; }
        if (d < size * 0.062) { r = 15; g = 23; bl = 42; }
      }
      const i = row + 1 + x * 3;
      raw[i] = r; raw[i + 1] = g; raw[i + 2] = bl;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync(publicDir, { recursive: true });
for (const [name, size] of [['icon-maskable-192.png', 192], ['icon-maskable-512.png', 512], ['apple-touch-icon.png', 180]]) {
  writeFileSync(join(publicDir, name), renderIcon(size));
}
for (const [name, size] of [['admin-icon-192.png', 192], ['admin-icon-512.png', 512],
  ['admin-icon-maskable-192.png', 192], ['admin-icon-maskable-512.png', 512], ['admin-apple-touch-icon.png', 180]]) {
  writeFileSync(join(publicDir, name), renderIcon(size, true));
}
console.log('[pwa-icons] generated maskable 192/512 + apple-touch 180 + admin icons');
