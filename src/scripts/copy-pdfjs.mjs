// 构建时把 pdfjs-dist 的运行时资源从 node_modules 拷贝到 public/pdfjs/。
// cmaps（中文等 CJK 字体映射）/ standard_fonts / wasm（JBIG2、JPEG2000 解码）
// 约 4MB，不进 git（根 .gitignore 已忽略该目录），由 package.json 的
// prebuild / predev 钩子在每次构建/开发启动前自动生成。
// worker 本体走 Vite ?url 打包进 assets，不在此拷贝。
// 自托管原因同 tesseract：不走 CDN，国内访问稳，隐私工具不带用户去第三方域名。
import { cpSync, copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const srcDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkgDir = join(srcDir, 'node_modules', 'pdfjs-dist');
const outDir = join(srcDir, 'public', 'pdfjs');

if (!existsSync(pkgDir)) {
  console.error('[copy-pdfjs] 找不到 node_modules/pdfjs-dist，请先在 src/ 下运行 npm ci');
  process.exit(1);
}

for (const dir of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
  const from = join(pkgDir, dir);
  if (!existsSync(from)) {
    console.error(`[copy-pdfjs] 源目录不存在：${from}（依赖版本变化？请核对拷贝清单）`);
    process.exit(1);
  }
  cpSync(from, join(outDir, dir), { recursive: true });
}
mkdirSync(outDir, { recursive: true });
copyFileSync(join(pkgDir, 'LICENSE'), join(outDir, 'LICENSE-pdfjs'));

writeFileSync(join(outDir, 'README.md'), `# pdfjs-dist 自托管资源（PDF 打码/签名/压缩）

本目录由 \`src/scripts/copy-pdfjs.mjs\` 在构建时（prebuild/predev）从
node_modules 自动生成，不进 git，请勿手改或提交。

- \`cmaps/\`：CJK 等字体字符映射，未内嵌字体的中文 PDF 靠它渲染
- \`standard_fonts/\`：标准字体文件
- \`wasm/\`：JBIG2 / JPEG2000 等扫描件图像解码器
- \`iccs/\`：色彩配置文件

仅在打开 PDF 工具的打码/签名/压缩页签时按需加载，浏览器之后会缓存。
pdfjs-dist 为 Apache-2.0（见 \`LICENSE-pdfjs\`）。
`);

console.log('[copy-pdfjs] 已生成 public/pdfjs/（cmaps/standard_fonts/wasm/iccs + LICENSE + README.md）');
