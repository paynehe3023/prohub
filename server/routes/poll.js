const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const router = express.Router();

// 投票：与密信同一数据卷，一投票一文件落盘，过期清理。
// 防重复靠浏览器本地投票令牌（服务器只存令牌哈希）；无账号体系，
// 清缓存/换浏览器可再投，页面明说，不夸大防刷能力。
const DATA_DIR = process.env.POLL_DATA_DIR || path.join(__dirname, '..', 'data', 'polls');
const MAX_ENTRIES = 5000;
const MAX_VOTERS = 100000;
const ALLOWED_TTL_SEC = new Set([3600, 86400, 604800]); // 1 小时 / 1 天 / 7 天
const GONE = '投票不存在或已过期';

const store = new Map();

function entryPath(id) { return path.join(DATA_DIR, `${id}.json`); }

function save(entry) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(entryPath(entry.id), JSON.stringify(entry));
}

function removeEntry(id) {
  if (!store.delete(id)) return false;
  try { fs.unlinkSync(entryPath(id)); } catch { /* 已不在也算删掉 */ }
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
        if (!entry || !Array.isArray(entry.options) || !Number.isFinite(entry.expiresAt)) continue;
        if (entry.expiresAt <= Date.now()) { fs.unlinkSync(path.join(DATA_DIR, name)); continue; }
        entry.voters = new Set(entry.voters || []);
        store.set(entry.id, entry);
      } catch { /* 单个坏文件不拖垮整站 */ }
    }
    console.log(`[Poll] 已加载 ${store.size} 个未过期投票`);
  } catch (err) {
    console.error('[Poll] 加载失败:', err.message);
  }
}
loadStore();
const purgeTimer = setInterval(() => purgeExpired(), 10 * 60 * 1000);
purgeTimer.unref?.();

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function tokenMatches(token, hash) {
  const a = Buffer.from(hashToken(token));
  const b = Buffer.from(hash || '');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function validateCreate(body) {
  const { title, options, multi, expiresInSec } = body || {};
  const t = String(title || '').trim();
  if (!t || t.length > 100) return { error: '标题不能为空且不超过 100 字' };
  if (!Array.isArray(options) || options.length < 2 || options.length > 20) {
    return { error: '选项需要 2-20 个' };
  }
  const opts = options.map((o) => String(o || '').trim());
  if (opts.some((o) => !o || o.length > 50)) return { error: '每个选项不能为空且不超过 50 字' };
  if (new Set(opts).size !== opts.length) return { error: '选项不能重复' };
  if (!ALLOWED_TTL_SEC.has(expiresInSec)) return { error: '截止时间只能选 1 小时 / 1 天 / 7 天' };
  return { value: { title: t, options: opts, multi: multi === true, expiresInSec } };
}

function publicView(entry) {
  const total = entry.counts.reduce((s, c) => s + c, 0);
  return {
    id: entry.id,
    title: entry.title,
    options: entry.options,
    multi: entry.multi,
    counts: entry.counts,
    totalVotes: entry.voters.size,
    totalChoices: total,
    closed: entry.closed || entry.expiresAt <= Date.now(),
    expiresAt: entry.expiresAt,
    createdAt: entry.createdAt,
  };
}

function getLive(id, res) {
  const entry = store.get(id);
  if (!entry || entry.expiresAt <= Date.now()) {
    if (entry) removeEntry(id);
    res.status(404).json({ ok: false, error: GONE });
    return null;
  }
  return entry;
}

router.post('/poll', (req, res) => {
  const { value, error } = validateCreate(req.body);
  if (error) return res.status(400).json({ ok: false, error });
  purgeExpired();
  if (store.size >= MAX_ENTRIES) {
    return res.status(429).json({ ok: false, error: '当前投票数量已满，请稍后再试' });
  }
  let id;
  do { id = crypto.randomBytes(16).toString('base64url'); } while (store.has(id));
  const ownerToken = crypto.randomBytes(24).toString('base64url');
  const entry = {
    id,
    title: value.title,
    options: value.options,
    multi: value.multi,
    counts: value.options.map(() => 0),
    voters: new Set(),
    closed: false,
    createdAt: Date.now(),
    expiresAt: Date.now() + value.expiresInSec * 1000,
    ownerTokenHash: hashToken(ownerToken),
  };
  try {
    save({ ...entry, voters: [] });
  } catch (err) {
    console.error('[Poll] 落盘失败:', err.message);
    return res.status(500).json({ ok: false, error: '创建失败，请稍后重试' });
  }
  store.set(id, entry);
  res.json({ ok: true, id, ownerToken, expiresAt: entry.expiresAt });
});

router.get('/poll/:id', (req, res) => {
  const entry = getLive(req.params.id, res);
  if (!entry) return;
  res.json({ ok: true, poll: publicView(entry) });
});

router.post('/poll/:id/vote', (req, res) => {
  const entry = getLive(req.params.id, res);
  if (!entry) return;
  if (entry.closed) return res.status(409).json({ ok: false, error: '投票已关闭' });
  const { choices, voterToken } = req.body || {};
  if (typeof voterToken !== 'string' || voterToken.length < 16 || voterToken.length > 128) {
    return res.status(400).json({ ok: false, error: '投票令牌无效，请刷新页面重试' });
  }
  if (!Array.isArray(choices) || choices.length === 0) {
    return res.status(400).json({ ok: false, error: '请至少选择一个选项' });
  }
  const uniq = [...new Set(choices)];
  if (uniq.some((c) => !Number.isInteger(c) || c < 0 || c >= entry.options.length)) {
    return res.status(400).json({ ok: false, error: '选项无效' });
  }
  if (!entry.multi && uniq.length !== 1) {
    return res.status(400).json({ ok: false, error: '这是单选投票，只能选一个' });
  }
  const voterHash = hashToken(voterToken);
  if (entry.voters.has(voterHash)) {
    return res.status(409).json({ ok: false, error: '你已经投过票了', poll: publicView(entry) });
  }
  if (entry.voters.size >= MAX_VOTERS) {
    return res.status(429).json({ ok: false, error: '该投票参与人数已达上限' });
  }
  entry.voters.add(voterHash);
  uniq.forEach((c) => { entry.counts[c] += 1; });
  try {
    save({ ...entry, voters: [...entry.voters] });
  } catch (err) {
    entry.voters.delete(voterHash);
    uniq.forEach((c) => { entry.counts[c] -= 1; });
    console.error('[Poll] 落盘失败:', err.message);
    return res.status(500).json({ ok: false, error: '投票失败，请稍后重试' });
  }
  res.json({ ok: true, poll: publicView(entry) });
});

// 创建者提前关闭：凭令牌（服务器只存哈希）
router.post('/poll/:id/close', (req, res) => {
  const entry = getLive(req.params.id, res);
  if (!entry) return;
  const token = String(req.headers['x-owner-token'] || req.body?.token || '');
  if (!tokenMatches(token, entry.ownerTokenHash)) {
    return res.status(403).json({ ok: false, error: '创建者令牌不正确' });
  }
  entry.closed = true;
  try { save({ ...entry, voters: [...entry.voters] }); } catch { /* 内存已关闭 */ }
  res.json({ ok: true, poll: publicView(entry) });
});

// 运营者处置通道：接到举报凭管理员密码删除（与密信/短链一致）
router.delete('/poll/:id/admin', (req, res) => {
  const password = String(process.env.ADMIN_PASSWORD || '');
  if (!password) return res.status(503).json({ ok: false, error: '管理员账号未配置' });
  const given = Buffer.from(String(req.headers['x-admin-password'] || ''));
  const expected = Buffer.from(password);
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    return res.status(403).json({ ok: false, error: '管理员密码不正确' });
  }
  if (!removeEntry(req.params.id)) return res.status(404).json({ ok: false, error: GONE });
  res.json({ ok: true });
});

function listEntries() {
  purgeExpired();
  return [...store.values()].map((e) => ({
    id: e.id, title: e.title, optionCount: e.options.length,
    totalVotes: e.voters.size, createdAt: e.createdAt, expiresAt: e.expiresAt,
    closed: e.closed || e.expiresAt <= Date.now(),
  })).sort((a, b) => b.createdAt - a.createdAt);
}
function closeEntry(id) {
  const e = store.get(id); if (!e) return false;
  e.closed = true;
  try { save({ ...e, voters: [...e.voters] }); } catch { /* 内存已关闭 */ }
  return true;
}

module.exports = { router, listEntries, closeEntry, deleteEntry: removeEntry, DATA_DIR, _test: { validateCreate, purgeExpired, store, DATA_DIR } };
