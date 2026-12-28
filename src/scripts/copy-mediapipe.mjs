// 构建时把 MediaPipe Face Detector 运行时资源准备到 public/mediapipe/：
// - wasm/ 从 node_modules/@mediapipe/tasks-vision 拷贝（约 18MB，浏览器只下载
//   SIMD / 非 SIMD 其中一份约 9MB）
// - blaze_face_short_range.tflite 人脸检测模型（约 230KB）从 Google 官方
//   存储下载并校验 sha256，已存在且校验通过则跳过（本地开发只下一次）
// 整个目录不进 git（根 .gitignore 已忽略），由 package.json 的
// prebuild / predev 钩子在每次构建/开发启动前自动生成。
// 自托管原因同 tesseract/pdfjs：运行时不走 CDN，国内访问稳，
// 隐私工具不带用户去第三方域名；照片本身永远不离开浏览器。
import { cpSync, copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const srcDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkgDir = join(srcDir, 'node_modules', '@mediapipe', 'tasks-vision');
const outDir = join(srcDir, 'public', 'mediapipe');

const MODEL_NAME = 'blaze_face_short_range.tflite';
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';
const MODEL_SHA256 = 'b4578f35940bf5a1a655214a1cce5cab13eba73c1297cd78e1a04c2380b0152f';

if (!existsSync(pkgDir)) {
  console.error('[copy-mediapipe] 找不到 node_modules/@mediapipe/tasks-vision，请先在 src/ 下运行 npm ci');
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
cpSync(join(pkgDir, 'wasm'), join(outDir, 'wasm'), { recursive: true });
if (existsSync(join(pkgDir, 'LICENSE'))) {
  copyFileSync(join(pkgDir, 'LICENSE'), join(outDir, 'LICENSE-mediapipe'));
}

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const modelPath = join(outDir, MODEL_NAME);
let modelOk = existsSync(modelPath) && sha256(readFileSync(modelPath)) === MODEL_SHA256;

if (!modelOk) {
  let lastErr;
  for (let attempt = 1; attempt <= 3 && !modelOk; attempt++) {
    try {
      const res = await fetch(MODEL_URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (sha256(buf) !== MODEL_SHA256) throw new Error('模型 sha256 校验不通过');
      writeFileSync(modelPath, buf);
      modelOk = true;
    } catch (e) {
      lastErr = e;
      console.error(`[copy-mediapipe] 模型下载第 ${attempt} 次失败：${e.message}`);
    }
  }
  if (!modelOk) {
    console.error(`[copy-mediapipe] 人脸检测模型下载失败（${lastErr?.message}）。请检查构建环境能否访问 storage.googleapis.com，或手动把 ${MODEL_NAME} 放到 src/public/mediapipe/ 后重试。`);
    process.exit(1);
  }
}

writeFileSync(join(outDir, 'README.md'), `# MediaPipe 自托管资源（人脸自动打码）

本目录由 \`src/scripts/copy-mediapipe.mjs\` 在构建时（prebuild/predev）自动生成，
不进 git，请勿手改或提交。

- \`wasm/\`：@mediapipe/tasks-vision 运行时（浏览器按 SIMD 支持二选一下载，约 9MB）
- \`${MODEL_NAME}\`：BlazeFace 人脸检测模型（约 230KB，构建时从 Google 官方存储
  下载并校验 sha256）

仅在打开人脸打码工具并添加照片时按需加载，浏览器之后会缓存。
MediaPipe 为 Apache-2.0（见 \`LICENSE-mediapipe\`）。照片只在浏览器本地处理，不上传。
`);

console.log('[copy-mediapipe] 已生成 public/mediapipe/（wasm + 人脸模型 + LICENSE + README.md）');
