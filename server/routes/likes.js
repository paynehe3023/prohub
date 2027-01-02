// 工具卡点赞：全站累计数存 data/likes.json（prohub-data 卷），原子写。
// 同一浏览器同一工具只能点一次由前端 localStorage 约束，服务端只做白名单+限流+防负数。
const express = require('express');
const fs = require('fs');
const path = require('path');
const FILE = process.env.LIKES_DATA_FILE || path.join(__dirname, '..', 'data', 'likes.json');
// 工具 id 白名单来自注册表（seo-tools.json 路由派生，与前端 registry 的 id==slug 约定一致）
const { TOOL_IDS, normalizeToolId } = require('../utils/tool-registry');
let store = {};
try {
  const raw = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  if (raw && typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw)) {
      const id = normalizeToolId(k); // 旧 id image-compress 的点赞合并到 image-studio
      if (TOOL_IDS.has(id) && Number.isFinite(v) && v > 0) store[id] = (store[id] || 0) + Math.floor(v);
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
  const toolId = normalizeToolId(String(req.params.toolId || '')); // 旧前端缓存发旧 id 也认，计数落新 id
  if (!TOOL_IDS.has(toolId)) return res.status(404).json({ ok: false, error: '工具不存在' });
  const delta = req.body?.delta === -1 ? -1 : req.body?.delta === 1 ? 1 : 0;
  if (!delta) return res.status(422).json({ ok: false, error: 'delta 只能是 1 或 -1' });
  store[toolId] = Math.max(0, (store[toolId] || 0) + delta);
  if (store[toolId] === 0) delete store[toolId];
  save();
  res.json({ ok: true, toolId, count: store[toolId] || 0 });
});
module.exports = router;
