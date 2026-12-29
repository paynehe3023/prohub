const express = require('express');
const fs = require('fs');
const path = require('path');

// 轻量使用统计：只记每个工具页的打开次数 + 按天汇总，不记 IP/UA/任何个人信息。
// 数据存 server/data/stats.json（prohub-data 卷，重启不丢）。
const DATA_FILE = process.env.STATS_DATA_FILE || path.join(__dirname, '..', 'data', 'stats.json');
const TOOL_ID_RE = /^[a-z0-9-]{1,64}$/;

const dayKey = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(d);
let store = { tools: {}, daily: {}, uv: {}, sources: {}, since: dayKey() };
const crypto = require('crypto');
try {
  const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  if (raw && typeof raw === 'object') store = { tools: {}, daily: {}, uv: {}, sources: {}, ...raw };
} catch { /* 首次运行无文件 */ }

let saveTimer = null;
function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
      const tmp = `${DATA_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(store));
      fs.renameSync(tmp, DATA_FILE);
    } catch { /* 写失败不影响服务 */ }
  }, 1000);
}

const adminSession = require('../utils/admin-session');
const ownerIps = require('../utils/owner-ips');
const BOT_UA_RE = /bot|crawler|spider|headless|lighthouse|pingdom|uptimerobot/i;
const router = express.Router();

// 来源归类：只存类别/域名，不存完整 referrer URL
function classifySource(referrer) {
  const raw = String(referrer || '').trim().slice(0, 500);
  if (!raw) return '直接访问';
  let host = '';
  try { host = new URL(raw).hostname.toLowerCase(); } catch { return '其它'; }
  if (!host || host.endsWith('paynehe.me')) return '站内跳转';
  if (host.includes('zhihu.com')) return '知乎';
  if (host.includes('juejin.cn')) return '掘金';
  if (host.includes('bing.com')) return 'Bing';
  if (host.includes('baidu.com')) return '百度';
  if (host.includes('google.')) return 'Google';
  if (host.includes('github.com')) return 'GitHub';
  if (host.includes('v2ex.com')) return 'V2EX';
  if (host.includes('xiaohongshu.com')) return '小红书';
  if (host.includes('weixin') || host.includes('wechat')) return '微信';
  return host.replace(/^www\./, '').slice(0, 64);
}

router.post('/stats/hit', (req, res) => {
  // 站长排除（服务端层）：带有效后台会话 cookie 的请求不计数，换浏览器清缓存也不怕（只要登过后台且会话未过期）
  try { if (adminSession.getSession(req)) return res.json({ ok: true, skipped: 'admin' }); } catch { /* ignore */ }
  if (ownerIps.isOwnerIp(req)) return res.json({ ok: true, skipped: 'owner-ip' });
  if (BOT_UA_RE.test(String(req.headers['user-agent'] || ''))) return res.json({ ok: true, skipped: 'bot' });
  const tool = String(req.body?.tool || '');
  if (!TOOL_ID_RE.test(tool) || Object.keys(store.tools).length > 200) {
    return res.status(400).json({ ok: false });
  }
  const today = dayKey();
  store.tools[tool] = (store.tools[tool] || 0) + 1;
  store.daily[today] = store.daily[today] || {};
  store.daily[today][tool] = (store.daily[today][tool] || 0) + 1;
  // 独立访客：IP+UA+日期加盐哈希，只存哈希不存原文，同一人同一天只算1个UV
  const uvHash = crypto.createHash('sha256').update(`${today}|${req.headers['cf-connecting-ip'] || req.ip || ''}|${req.headers['user-agent'] || ''}|prohub-uv`).digest('hex').slice(0, 16);
  store.uv[today] = store.uv[today] || [];
  if (!store.uv[today].includes(uvHash)) store.uv[today].push(uvHash);
  const source = classifySource(req.body?.referrer || req.headers.referer);
  store.sources[today] = store.sources[today] || {};
  if (Object.keys(store.sources[today]).length < 100 || store.sources[today][source]) {
    store.sources[today][source] = (store.sources[today][source] || 0) + 1;
  }
  const srcDays = Object.keys(store.sources).sort();
  while (srcDays.length > 90) delete store.sources[srcDays.shift()];
  const uvDays = Object.keys(store.uv).sort();
  while (uvDays.length > 90) delete store.uv[uvDays.shift()];
  // 只保留最近 90 天日数据
  const days = Object.keys(store.daily).sort();
  while (days.length > 90) delete store.daily[days.shift()];
  scheduleSave();
  res.json({ ok: true });
});

function getStats() {
  const tools = Object.entries(store.tools)
    .map(([id, count]) => ({ id, count }))
    .sort((a, b) => b.count - a.count);
  return {
    since: store.since,
    total: tools.reduce((sum, t) => sum + t.count, 0),
    tools,
    daily: store.daily,
    uvDaily: Object.fromEntries(Object.entries(store.uv || {}).map(([d, arr]) => [d, arr.length])),
    uvToday: (store.uv?.[dayKey()] || []).length,
    sources: (() => {
      const agg = {};
      for (const day of Object.values(store.sources || {})) {
        for (const [name, count] of Object.entries(day)) agg[name] = (agg[name] || 0) + count;
      }
      return Object.entries(agg).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
    })(),
    sourcesDaily: store.sources || {},
  };
}

router.get('/stats', (_req, res) => res.json({ ok: true, ...getStats() }));

module.exports = { router, getStats, dayKey };
