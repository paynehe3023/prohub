const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const router = express.Router();

// 一次性加密密信：浏览器本地 AES-GCM 加密，服务器只存密文。
// 解密密钥只在链接 fragment（# 后）里，浏览器不会把它发给服务器，
// 因此服务器永远接触不到明文与密钥。一密信一文件落盘（与短链同一数据卷），
// 一次性领取 = 原子删除文件后返回密文，第二次领取必然不存在。
const DATA_DIR = process.env.SECRET_DATA_DIR || path.join(__dirname, '..', 'data', 'secrets');
const MAX_CIPHERTEXT_BYTES = 3 * 1024 * 1024; // 明文包上限：文本 64KB / 文件 2MB（base64 后约 2.7MB）
const MAX_ENTRIES = 5000;
const MAX_TOTAL_BYTES = 256 * 1024 * 1024;
const ALLOWED_TTL_SEC = new Set([3600, 86400, 604800]); // 1 小时 / 1 天 / 7 天
const GONE = '密信不存在、已被查看或已过期';

const store = new Map(); // id -> entry（含 ciphertext）
let totalBytes = 0;

function entryPath(id) {
  return path.join(DATA_DIR, `${id}.json`);
}

function removeEntry(id) {
  const entry = store.get(id);
  if (!entry) return false;
  store.delete(id);
  totalBytes -= entry.size || 0;
  try { fs.unlinkSync(entryPath(id)); } catch { /* 文件已不在也算删掉 */ }
  return true;
}

function purgeExpired(now = Date.now()) {
  let n = 0;
  for (const [id, entry] of store) {
    if (entry.expiresAt <= now) { removeEntry(id); n += 1; }
  }
  return n;
}

function loadStore() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    for (const name of fs.readdirSync(DATA_DIR)) {
      if (!/^[A-Za-z0-9_-]{22}\.json$/.test(name)) continue;
      try {
        const entry = JSON.parse(fs.readFileSync(path.join(DATA_DIR, name), 'utf8'));
        if (!entry || typeof entry.ciphertext !== 'string' || !Number.isFinite(entry.expiresAt)) continue;
        if (entry.expiresAt <= Date.now()) { fs.unlinkSync(path.join(DATA_DIR, name)); continue; }
        entry.size = Buffer.byteLength(entry.ciphertext);
        store.set(name.slice(0, -5), entry);
        totalBytes += entry.size;
      } catch { /* 单个坏文件不拖垮整站 */ }
    }
    console.log(`[Secret] 已加载 ${store.size} 封未过期密信`);
  } catch (err) {
    console.error('[Secret] 加载失败:', err.message);
  }
}
loadStore();
const purgeTimer = setInterval(() => purgeExpired(), 10 * 60 * 1000);
purgeTimer.unref?.();

function isBase64(value, maxLen) {
  return typeof value === 'string' && value.length > 0 && value.length <= maxLen
    && /^[A-Za-z0-9+/]+={0,2}$/.test(value);
}

function validateCreate(body) {
  const { ciphertext, iv, salt, iterations, oneTime, expiresInSec, hasPassword } = body || {};
  // base64 长度上限按解码后字节数反推
  if (!isBase64(ciphertext, Math.ceil(MAX_CIPHERTEXT_BYTES * 4 / 3) + 4)) {
    return { error: '密文无效或超过大小上限（文本 64KB / 文件 2MB）' };
  }
  if (Buffer.from(ciphertext, 'base64').length > MAX_CIPHERTEXT_BYTES) {
    return { error: '内容超过大小上限（文本 64KB / 文件 2MB）' };
  }
  if (!isBase64(iv, 64) || Buffer.from(iv, 'base64').length !== 12) return { error: '加密参数无效' };
  if (!isBase64(salt, 64) || Buffer.from(salt, 'base64').length !== 16) return { error: '加密参数无效' };
  if (typeof oneTime !== 'boolean') return { error: '参数无效' };
  if (!ALLOWED_TTL_SEC.has(expiresInSec)) return { error: '过期时间只能选 1 小时 / 1 天 / 7 天' };
  const pw = hasPassword === true;
  let iters = 0;
  if (pw) {
    iters = Number(iterations);
    if (!Number.isInteger(iters) || iters < 100000 || iters > 1000000) return { error: '加密参数无效' };
  }
  return { value: { ciphertext, iv, salt, iterations: iters, oneTime, expiresInSec, hasPassword: pw } };
}

router.post('/secret', (req, res) => {
  const { value, error } = validateCreate(req.body);
  if (error) return res.status(400).json({ ok: false, error });
  purgeExpired();
  const size = Buffer.byteLength(value.ciphertext);
  if (store.size >= MAX_ENTRIES || totalBytes + size > MAX_TOTAL_BYTES) {
    return res.status(429).json({ ok: false, error: '当前密信存储已满，请稍后再试' });
  }
  let id;
  do { id = crypto.randomBytes(16).toString('base64url'); } while (store.has(id));
  const deleteToken = crypto.randomBytes(24).toString('base64url');
  const entry = {
    ciphertext: value.ciphertext,
    iv: value.iv,
    salt: value.salt,
    iterations: value.iterations,
    hasPassword: value.hasPassword,
    oneTime: value.oneTime,
    createdAt: Date.now(),
    expiresAt: Date.now() + value.expiresInSec * 1000,
    deleteTokenHash: crypto.createHash('sha256').update(deleteToken).digest('hex'),
    size,
  };
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(entryPath(id), JSON.stringify(entry), { flag: 'wx' });
  } catch (err) {
    console.error('[Secret] 落盘失败:', err.message);
    return res.status(500).json({ ok: false, error: '创建失败，请稍后重试' });
  }
  store.set(id, entry);
  totalBytes += size;
  res.json({ ok: true, id, deleteToken, expiresAt: entry.expiresAt });
});

// 元信息：只告诉收件页是否一次性/是否要口令/何时过期，不返回密文，不销毁。
// 不存在、已销毁、已过期统一 404 同一文案，不泄露区别。
router.get('/secret/:id/meta', (req, res) => {
  const entry = store.get(req.params.id);
  if (!entry || entry.expiresAt <= Date.now()) {
    if (entry) removeEntry(req.params.id);
    return res.status(404).json({ ok: false, error: GONE });
  }
  res.json({
    ok: true,
    oneTime: entry.oneTime,
    hasPassword: entry.hasPassword,
    expiresAt: entry.expiresAt,
  });
});

// 领取：一次性密信先删文件再返回密文（原子销毁），第二次领取必然 404。
router.post('/secret/:id/claim', (req, res) => {
  const entry = store.get(req.params.id);
  if (!entry || entry.expiresAt <= Date.now()) {
    if (entry) removeEntry(req.params.id);
    return res.status(404).json({ ok: false, error: GONE });
  }
  const payload = {
    ciphertext: entry.ciphertext,
    iv: entry.iv,
    salt: entry.salt,
    iterations: entry.iterations,
    hasPassword: entry.hasPassword,
    oneTime: entry.oneTime,
  };
  if (entry.oneTime) removeEntry(req.params.id);
  res.json({ ok: true, ...payload });
});

// 创建者手动销毁：凭删除令牌（服务器只存令牌哈希）
router.delete('/secret/:id', (req, res) => {
  const entry = store.get(req.params.id);
  const token = String(req.headers['x-delete-token'] || req.body?.token || '');
  if (!entry || entry.expiresAt <= Date.now()) {
    if (entry) removeEntry(req.params.id);
    return res.status(404).json({ ok: false, error: GONE });
  }
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  const a = Buffer.from(hash);
  const b = Buffer.from(entry.deleteTokenHash || '');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(403).json({ ok: false, error: '删除令牌不正确' });
  }
  removeEntry(req.params.id);
  res.json({ ok: true });
});

// 运营者处置通道：接到举报时凭管理员密码删除指定密信（不接触内容）
router.delete('/secret/:id/admin', (req, res) => {
  const password = String(process.env.ADMIN_PASSWORD || '');
  if (!password) return res.status(503).json({ ok: false, error: '管理员账号未配置' });
  const given = Buffer.from(String(req.headers['x-admin-password'] || ''));
  const expected = Buffer.from(password);
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    return res.status(403).json({ ok: false, error: '管理员密码不正确' });
  }
  if (!removeEntry(req.params.id)) {
    return res.status(404).json({ ok: false, error: GONE });
  }
  res.json({ ok: true });
});

function listMeta() {
  purgeExpired();
  return [...store.entries()].map(([id, e]) => ({
    idPrefix: id.slice(0, 8), id, createdAt: e.createdAt, expiresAt: e.expiresAt,
    size: e.size || 0, oneTime: e.oneTime, hasPassword: e.hasPassword,
  })).sort((a, b) => b.createdAt - a.createdAt);
}

module.exports = { router, listMeta, deleteEntry: removeEntry, DATA_DIR, _test: { validateCreate, purgeExpired, store, DATA_DIR } };
