// 收藏/最近跨设备同步：同步码方案，不做账号。码即凭证，8位字母数字。
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const FILE = process.env.SYNC_DATA_FILE || path.join(__dirname, '..', 'data', 'sync.json');
const ID_RE = /^[a-z0-9-]{1,64}$/;
const { normalizeToolId } = require('../utils/tool-registry');
let store = {};
try { store = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { /* 首次 */ }
function save() {
  try { fs.mkdirSync(path.dirname(FILE), { recursive: true }); const t = FILE + '.tmp'; fs.writeFileSync(t, JSON.stringify(store)); fs.renameSync(t, FILE); } catch {}
}
function clean(arr, max) {
  if (!Array.isArray(arr)) return [];
  return [...new Set(arr.filter((x) => typeof x === 'string' && ID_RE.test(x)).map(normalizeToolId))].slice(0, max);
}
const router = express.Router();
router.post('/sync', (req, res) => {
  if (Object.keys(store).length > 10000) return res.status(429).json({ ok: false, error: '同步码数量已达上限' });
  let code;
  do { code = crypto.randomBytes(6).toString('base64url').replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 8).padEnd(8, 'X'); } while (store[code]);
  store[code] = { favorites: clean(req.body?.favorites, 100), recent: clean(req.body?.recent, 20), updatedAt: Date.now() };
  save();
  res.json({ ok: true, code });
});
router.get('/sync/:code', (req, res) => {
  const item = store[String(req.params.code).toUpperCase()];
  if (!item) return res.status(404).json({ ok: false, error: '同步码不存在' });
  res.json({ ok: true, favorites: item.favorites, recent: item.recent });
});
router.put('/sync/:code', (req, res) => {
  const code = String(req.params.code).toUpperCase();
  if (!store[code]) return res.status(404).json({ ok: false, error: '同步码不存在' });
  store[code] = { favorites: clean(req.body?.favorites, 100), recent: clean(req.body?.recent, 20), updatedAt: Date.now() };
  save();
  res.json({ ok: true });
});
module.exports = router;
