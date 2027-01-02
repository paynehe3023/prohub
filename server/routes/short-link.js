const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { verifyAdminPassword, adminConfigured } = require('../utils/admin-auth');

const router = express.Router();

// 通用短链接：POST /api/short { url } -> { id, path }；GET /s/:id 302 跳转
// 记录落盘持久化（与收款码短链同一数据卷），不设过期。
const store = new Map();
const MAX_ENTRIES = 100_000;
const DATA_FILE = process.env.SHORT_DATA_FILE || path.join(__dirname, '..', 'data', 'short-links.json');

function loadStore() {
  try {
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    for (const [id, entry] of Object.entries(parsed)) {
      if (entry && typeof entry.url === 'string') store.set(id, entry);
    }
    console.log(`[Short link] 已加载 ${store.size} 条短链`);
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('[Short link] 加载失败:', err.message);
  }
}
let saveTimer = null;
function persistStore() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
      const tmp = `${DATA_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(Object.fromEntries(store)));
      fs.renameSync(tmp, DATA_FILE);
    } catch (err) {
      console.error('[Short link] 落盘失败:', err.message);
    }
  }, 500);
  saveTimer.unref?.();
}
loadStore();

function createId() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let id = '';
  for (let i = 0; i < 7; i++) id += chars[crypto.randomInt(chars.length)];
  return id;
}

// 主机名有效性：拒绝无点号的裸词（not-a-url 会被补成 https://not-a-url 指向不存在主机）、
// 下划线/连字符开头结尾等非法域名、纯数字 TLD。合法长链（含子域名、端口、IDN/punycode、
// IPv4/IPv6 字面量）不受影响。URL 解析器已做 punycode 与 IP 归一，这里只验形态。
function isValidHostname(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/\.$/, '');
  if (!host || host.length > 253) return false;
  if (host.includes(':')) return true; // IPv6 字面量，URL 解析器已校验
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return true; // IPv4，URL 解析器已校验每段范围
  const labels = host.split('.');
  if (labels.length < 2) return false; // 无点号：裸词/localhost/内网单标签名
  for (const label of labels) {
    if (!label || label.length > 63) return false;
    if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(label)) return false;
  }
  const tld = labels[labels.length - 1];
  return /^[a-z]{2,}$/.test(tld) || tld.startsWith('xn--');
}

// 校验并归一化待缩短链接，返回 { url } 或 { error }
function validateShortUrl(input) {
  let raw = String(input || '').trim();
  if (!raw) return { error: '请先粘贴要缩短的链接' };
  if (raw.length > 4096) return { error: '链接太长' };
  // 无协议补 https。注意 example.com:8080 / example.com:abc 里的冒号是端口分隔符，
  // 不是协议（旧逻辑把 example.com: 当协议，报「只支持 http/https」误导用户）：
  // 冒号前含点（域名）或冒号后是数字（端口）时按 host[:port] 处理。
  const schemeMatch = raw.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/);
  const looksLikeHostPort = schemeMatch && (schemeMatch[1].includes('.') || /^\d/.test(raw.slice(schemeMatch[0].length)));
  if (!schemeMatch || looksLikeHostPort) raw = 'https://' + raw;
  let url;
  try {
    url = new URL(raw);
  } catch {
    // 多半是端口写错，如 example.com:abc
    if (/^[a-zA-Z0-9.-]+:[^/\d]/.test(raw.replace(/^https?:\/\//, ''))) {
      return { error: '链接里的端口不正确，端口只能是数字，如 example.com:8080' };
    }
    return { error: '链接格式不正确，请粘贴完整的 http(s) 链接' };
  }
  if (!/^https?:$/.test(url.protocol)) {
    return { error: '只支持 http/https 链接' };
  }
  if (!isValidHostname(url.hostname)) {
    return { error: '链接的域名不正确，请粘贴完整的链接，如 https://example.com/xxx' };
  }
  // 防自引用死循环：只拦本站域名本身的短链路径。
  // 子域名（如 x.prohub.paynehe.me、evilprohub.paynehe.me）并不由本站短链服务应答，
  // 旧后缀正则会误伤，故改精确匹配 hostname。
  if (url.hostname.toLowerCase() === 'prohub.paynehe.me' && /^\/s\/[A-Za-z0-9]+\/?$/.test(url.pathname)) {
    return { error: '不能对本站短链再次缩短' };
  }
  // 防钓鱼仿冒：域名含支付/银行/平台品牌词但不是其官方域名，一律拒绝
  const host = url.hostname.toLowerCase();
  const brands = [
    ['alipay', ['alipay.com', 'alipay.cn']], ['taobao', ['taobao.com']],
    ['tmall', ['tmall.com']], ['wechat', ['wechat.com', 'weixin.qq.com']],
    ['icbc', ['icbc.com.cn']], ['ccb', ['ccb.com']], ['abchina', ['abchina.com']],
    ['bankcomm', ['bankcomm.com']], ['cmbchina', ['cmbchina.com']],
    ['paypal', ['paypal.com']], ['appleid', ['apple.com']],
  ];
  for (const [kw, officials] of brands) {
    if (host.includes(kw) && !officials.some((d) => host === d || host.endsWith('.' + d))) {
      return { error: '该链接域名疑似仿冒官方品牌，为防钓鱼已拒绝缩短' };
    }
  }
  return { url };
}

router.post('/short', (req, res) => {
  const { url, error } = validateShortUrl(req.body?.url);
  if (error) return res.status(400).json({ ok: false, error });
  let id;
  do { id = createId(); } while (store.has(id));
  store.set(id, { url: url.href, createdAt: Date.now(), clicks: 0 });
  if (store.size > MAX_ENTRIES) {
    const evict = Math.floor(MAX_ENTRIES * 0.1);
    let n = 0;
    for (const key of store.keys()) { store.delete(key); if (++n >= evict) break; }
  }
  persistStore();
  res.json({ ok: true, id, path: `/s/${id}` });
});

router.get('/short/:id/stats', (req, res) => {
  const entry = store.get(req.params.id);
  if (!entry) return res.status(404).json({ ok: false, error: '短链不存在或已失效' });
  res.json({ ok: true, id: req.params.id, clicks: entry.clicks || 0, createdAt: entry.createdAt });
});

// 删除自己的短链：id 即凭证（7 位随机，知道完整短链的人才能删，风险自担）
router.delete('/short/:id', (req, res) => {
  if (!store.delete(req.params.id)) return res.status(404).json({ ok: false, error: '短链不存在或已失效' });
  persistStore();
  res.json({ ok: true });
});

// 跳转（在 index.js 中挂到 SPA fallback 之前）
function redirectHandler(req, res) {
  const entry = store.get(req.params.id);
  if (!entry) return res.status(404).send('短链不存在或已失效');
  entry.clicks = (entry.clicks || 0) + 1;
  persistStore();
  res.redirect(302, entry.url);
}

// 运营者处置通道：接到举报时凭管理员密码删除指定短链
router.delete('/short/:id/admin', (req, res) => {
  if (!adminConfigured()) return res.status(503).json({ ok: false, error: '管理员账号未配置' });
  if (!verifyAdminPassword(req.headers['x-admin-password'])) {
    return res.status(403).json({ ok: false, error: '管理员密码不正确' });
  }
  if (!store.delete(req.params.id)) return res.status(404).json({ ok: false, error: '短链不存在或已失效' });
  persistStore();
  res.json({ ok: true });
});

function listEntries() {
  return [...store.entries()].map(([id, e]) => ({
    id, url: e.url, host: (() => { try { return new URL(e.url).hostname; } catch { return ''; } })(),
    createdAt: e.createdAt || null, clicks: e.clicks || 0,
  })).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}
function deleteEntry(id) { const ok = store.delete(id); if (ok) persistStore(); return ok; }

module.exports = { router, redirectHandler, listEntries, deleteEntry, DATA_FILE, _test: { validateShortUrl, isValidHostname } };
