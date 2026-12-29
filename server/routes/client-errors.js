const express = require('express');
const fs = require('fs');
const path = require('path');
const adminSession = require('../utils/admin-session');

// 前端错误上报：限长截断存 jsonl，5MB 轮转保留最近一半；读取需后台会话。
const DATA_FILE = process.env.CLIENT_ERRORS_FILE || path.join(__dirname, '..', 'data', 'client-errors.jsonl');
const MAX_BYTES = 5 * 1024 * 1024;
const router = express.Router();
const clip = (v, n) => String(v ?? '').slice(0, n);

router.post('/client-errors', (req, res) => {
  const message = clip(req.body?.message, 500).trim();
  if (!message) return res.status(400).json({ ok: false });
  const record = {
    time: new Date().toISOString(),
    message,
    stack: clip(req.body?.stack, 3000),
    url: clip(req.body?.url, 500),
    ua: clip(req.body?.ua || req.headers['user-agent'], 300),
  };
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    try {
      if (fs.statSync(DATA_FILE).size > MAX_BYTES) {
        const lines = fs.readFileSync(DATA_FILE, 'utf8').split('\n').filter(Boolean);
        fs.writeFileSync(DATA_FILE, lines.slice(-Math.floor(lines.length / 2)).join('\n') + '\n');
      }
    } catch { /* 文件不存在 */ }
    fs.appendFileSync(DATA_FILE, JSON.stringify(record) + '\n');
  } catch (e) {
    console.error('[client-errors] write failed:', e.message);
    return res.status(500).json({ ok: false });
  }
  res.json({ ok: true });
});

router.get('/client-errors', (req, res) => {
  let session = null;
  try { session = adminSession.getSession(req); } catch { /* ignore */ }
  if (!session) return res.status(401).json({ ok: false, error: '未登录' });
  let records = [];
  try {
    records = fs.readFileSync(DATA_FILE, 'utf8').split('\n').filter(Boolean)
      .slice(-100).map((line) => { try { return JSON.parse(line); } catch { return null; } })
      .filter(Boolean).reverse();
  } catch { /* 无文件 */ }
  res.json({ ok: true, records });
});

module.exports = { router };
