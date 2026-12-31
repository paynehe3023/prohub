// 工具卡点赞：全站累计数存 data/likes.json（prohub-data 卷），原子写。
// 同一浏览器同一工具只能点一次由前端 localStorage 约束，服务端只做白名单+限流+防负数。
const express = require('express');
const fs = require('fs');
const path = require('path');
const FILE = process.env.LIKES_DATA_FILE || path.join(__dirname, '..', 'data', 'likes.json');
// 工具 id 白名单（与 src/src/config/tools.js 的 40 个工具保持一致，新增工具时同步加一行）
const TOOL_IDS = new Set([
  'realtime-clipboard', 'secret-message', 'media-downloader', 'photo-bg-changer',
  'cidr-calculator', 'text-formatter', 'video-extractor-studio', 'image-compress',
  'color-palette', 'unit-converter', 'pdf-studio', 'time-tools', 'password-tools',
  'short-link', 'markdown-studio', 'data-studio', 'net-tools', 'diff-tools',
  'kinship', 'finance-tools', 'meme-maker', 'media-convert', 'docker-compose',
  'chmod-calc', 'sql-formatter', 'net-toolbox', 'command-explain', 'cert-parser',
  'dev-toolbox', 'ocr-tool', 'qr-decode', 'code-shot', 'privacy-mask',
  'photo-privacy', 'face-blur', 'mermaid', 'hardware-test', 'lottery', 'spreadsheet', 'chart',
]);
let store = {};
try {
  const raw = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  if (raw && typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw)) {
      if (TOOL_IDS.has(k) && Number.isFinite(v) && v > 0) store[k] = Math.floor(v);
    }
  }
} catch { /* 首次运行无文件 */ }
function save() {
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    const tmp = `${FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store));
    fs.renameSync(tmp, FILE);
  } catch { /* 写失败不影响服务 */ }
}
const router = express.Router();
router.get('/likes', (req, res) => {
  res.json({ ok: true, likes: store });
});
router.post('/likes/:toolId', (req, res) => {
  const toolId = String(req.params.toolId || '');
  if (!TOOL_IDS.has(toolId)) return res.status(404).json({ ok: false, error: '工具不存在' });
  const delta = req.body?.delta === -1 ? -1 : req.body?.delta === 1 ? 1 : 0;
  if (!delta) return res.status(422).json({ ok: false, error: 'delta 只能是 1 或 -1' });
  store[toolId] = Math.max(0, (store[toolId] || 0) + delta);
  if (store[toolId] === 0) delete store[toolId];
  save();
  res.json({ ok: true, toolId, count: store[toolId] || 0 });
});
module.exports = router;
