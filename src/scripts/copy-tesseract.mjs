// 构建时把 Tesseract.js 自托管资源从 node_modules 拷贝到 public/tesseract/。
// 这些文件约 15MB（含二进制模型），不进 git（根 .gitignore 已忽略该目录），
// 由 package.json 的 prebuild / predev 钩子在每次构建/开发启动前自动生成。
// 来源：
//   worker.min.js                     ← tesseract.js/dist/worker.min.js
//   core/tesseract-core*-lstm.wasm.js ← tesseract.js-core/（只拷 LSTM 三件套：
//                                        页面以 OEM=1 创建 worker，运行时按
//                                        设备 SIMD 支持三选一，用户只下载一个）
//   lang/eng.traineddata.gz           ← @tesseract.js-data/eng/4.0.0_best_int/
//                                        （量化模型，只认数字字母，够检手机号/
//                                        身份证/银行卡/邮箱/IP/车牌尾段；
//                                        中文识别走服务器模式）
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const srcDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(srcDir, 'public', 'tesseract');

// tesseract.js-core 是 tesseract.js 的传递依赖，可能被提升到顶层，
// 也可能嵌套在 tesseract.js/node_modules 下，两种布局都找。
function findPackage(name) {
  const candidates = [
    join(srcDir, 'node_modules', name),
    join(srcDir, 'node_modules', 'tesseract.js', 'node_modules', name),
  ];
  const found = candidates.find((p) => existsSync(p));
  if (!found) {
    console.error(`[copy-tesseract] 找不到 node_modules/${name}，请先在 src/ 下运行 npm ci`);
    process.exit(1);
  }
  return found;
}

const tesseractJs = findPackage('tesseract.js');
const tesseractCore = findPackage('tesseract.js-core');
const engData = findPackage(join('@tesseract.js-data', 'eng'));

const files = [
  [join(tesseractJs, 'dist', 'worker.min.js'), 'worker.min.js'],
  [join(tesseractCore, 'tesseract-core-lstm.wasm.js'), join('core', 'tesseract-core-lstm.wasm.js')],
  [join(tesseractCore, 'tesseract-core-simd-lstm.wasm.js'), join('core', 'tesseract-core-simd-lstm.wasm.js')],
  [join(tesseractCore, 'tesseract-core-relaxedsimd-lstm.wasm.js'), join('core', 'tesseract-core-relaxedsimd-lstm.wasm.js')],
  [join(engData, '4.0.0_best_int', 'eng.traineddata.gz'), join('lang', 'eng.traineddata.gz')],
  [join(tesseractJs, 'LICENSE.md'), 'LICENSE-tesseract-js.md'],
  [join(tesseractCore, 'LICENSE'), 'LICENSE-tesseract-core'],
];

for (const [from, rel] of files) {
  if (!existsSync(from)) {
    console.error(`[copy-tesseract] 源文件不存在：${from}（依赖版本变化？请核对拷贝清单）`);
    process.exit(1);
  }
  const to = join(outDir, rel);
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
}

writeFileSync(join(outDir, 'README.md'), `# Tesseract.js 自托管资源（截图隐私打码 · 本地识别）

本目录由 \`src/scripts/copy-tesseract.mjs\` 在构建时（prebuild/predev）从
node_modules 自动生成，不进 git，请勿手改或提交。

为避免 CDN（国内访问慢、且隐私工具不该把用户带去第三方域名），
本地 OCR 的 worker / core / 语言模型全部自托管在本目录，
仅在用户点击「本地识别」时按需下载，浏览器之后会缓存。

来源（npm 包）：

- \`worker.min.js\` ← \`tesseract.js/dist/worker.min.js\`
- \`core/tesseract-core{,-simd,-relaxedsimd}-lstm.wasm.js\` ← \`tesseract.js-core/\`
  （只拷 LSTM 三件套，运行时按设备 SIMD 支持三选一）
- \`lang/eng.traineddata.gz\` ← \`@tesseract.js-data/eng/4.0.0_best_int/\`（量化模型）

许可证：tesseract.js 与 tesseract.js-core 为 Apache-2.0
（见 \`LICENSE-tesseract-js.md\`、\`LICENSE-tesseract-core\`）；
@tesseract.js-data/eng 为 MIT（见其 package.json）。
`);

console.log(`[copy-tesseract] 已生成 public/tesseract/（${files.length} 个文件 + README.md）`);
