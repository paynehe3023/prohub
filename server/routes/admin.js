const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { verifyAdminPassword, setAdminPassword, adminConfigured, hasCustomPassword, passwordStrengthError } = require('../utils/admin-auth');
const { createResetToken, checkResetToken, consumeResetToken, boundEmail, maskEmail, mailConfigured, sendResetMail } = require('../utils/admin-reset');
const adminSession = require('../utils/admin-session');
const ownerIps = require('../utils/owner-ips');

// 管理后台 MVP：统计看板 + 内容处置 + 系统健康。
// 复用现有管理员账号（ADMIN_USERNAME / ADMIN_PASSWORD，与通知管理、
// 短链/密信/投票管理员删除通道同一套），不新设密码。
// 会话：随机令牌存服务端内存，httpOnly cookie；重启后需重新登录。
const AUDIT_FILE = process.env.ADMIN_AUDIT_FILE || path.join(__dirname, '..', 'data', 'admin-audit.jsonl');
const loginFails = new Map(); // ip -> { count, lockedUntil }

function timingEqual(given, expected) {
  const a = Buffer.from(String(given || ''));
  const b = Buffer.from(String(expected || ''));
  // 长度不同也做一次等长比较，避免时序泄露长度
  if (a.length !== b.length) {
    crypto.timingSafeEqual(b, b);
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

function clientIp(req) {
  return req.headers['cf-connecting-ip'] || req.ip || 'unknown';
}

function audit(action, target) {
  const line = JSON.stringify({ time: new Date().toISOString(), action, target: String(target || '') });
  try {
    fs.mkdirSync(path.dirname(AUDIT_FILE), { recursive: true });
    // 轮转：超 5MB 截断保留最近约一半，避免无限增长
    try {
      const st = fs.statSync(AUDIT_FILE);
      if (st.size > 5 * 1024 * 1024) {
        const lines = fs.readFileSync(AUDIT_FILE, 'utf8').split('\n').filter(Boolean);
        fs.writeFileSync(AUDIT_FILE, lines.slice(-Math.floor(lines.length / 2)).join('\n') + '\n');
      }
    } catch { /* 文件不存在等，忽略 */ }
    fs.appendFileSync(AUDIT_FILE, line + '\n');
  } catch (e) {
    console.error('[admin] audit write failed:', e.message);
  }
}

function readAudit(limit = 100) {
  try {
    const lines = fs.readFileSync(AUDIT_FILE, 'utf8').trim().split('\n').filter(Boolean);
    return lines.slice(-limit).reverse().map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  } catch { return []; }
}

function dirStats(target) {
  try {
    const st = fs.statSync(target);
    if (!st.isDirectory()) return { files: 1, bytes: st.size };
    let files = 0; let bytes = 0;
    for (const name of fs.readdirSync(target)) {
      try {
        const s = fs.statSync(path.join(target, name));
        if (s.isFile()) { files += 1; bytes += s.size; }
      } catch { /* 跳过 */ }
    }
    return { files, bytes };
  } catch { return { files: 0, bytes: 0 }; }
}

function createAdminRouter(deps) {
  const router = express.Router();

  function requireAdmin(req, res, next) {
    const session = adminSession.getSession(req);
    if (!session) {
      return res.status(401).json({ ok: false, error: '需要管理员登录' });
    }
    // CSRF 双保险：SameSite=Strict 之外，写操作必须带自定义头（跨站表单带不了）
    if (req.method !== 'GET' && req.headers['x-admin-request'] !== '1') {
      return res.status(403).json({ ok: false, error: '请求来源校验失败' });
    }
    req.admin = { username: session.username };
    return next();
  }

  router.post('/admin/login', async (req, res) => {
    const username = String(process.env.ADMIN_USERNAME || '').trim();
    if (!adminConfigured()) return res.status(503).json({ ok: false, error: '管理员账号未配置' });
    const ip = clientIp(req);
    const fail = loginFails.get(ip);
    if (fail && fail.lockedUntil > Date.now()) {
      return res.status(429).json({ ok: false, error: '登录失败次数过多，请 10 分钟后再试' });
    }
    const userOk = !username || timingEqual(String(req.body?.username || '').trim(), username);
    const passOk = verifyAdminPassword(req.body?.password);
    if (!userOk || !passOk) {
      const rec = fail && fail.lockedUntil <= Date.now() ? fail : { count: 0, lockedUntil: 0 };
      rec.count += 1;
      if (rec.count >= 5) { rec.lockedUntil = Date.now() + 10 * 60 * 1000; rec.count = 0; }
      loginFails.set(ip, rec);
      await new Promise((r) => setTimeout(r, 500)); // 失败延迟，拖慢爆破
      return res.status(401).json({ ok: false, error: '账号或密码错误' });
    }
    loginFails.delete(ip);
    const token = adminSession.createSession(username); ownerIps.rememberOwnerIp(req);
    adminSession.setSessionCookie(res, req, token);
    audit('login', ip);
    res.json({ ok: true });
  });

  router.post('/admin/logout', requireAdmin, (req, res) => {
    adminSession.destroySession(req);
    adminSession.clearSessionCookie(res);
    res.json({ ok: true });
  });

  router.get('/admin/me', requireAdmin, (_req, res) => res.json({
    ok: true,
    customPassword: hasCustomPassword(),
    boundEmail: maskEmail(boundEmail()),
    mailConfigured: mailConfigured(),
  }));

  // 忘记密码：绑定邮箱以环境变量 ADMIN_EMAIL 为准，不做在线改绑。
  // 无论邮箱对不对都回统一文案防枚举；同 IP / 同邮箱每小时各最多 3 次。
  const forgotHits = new Map(); // key -> timestamps[]
  function forgotAllowed(key) {
    const now = Date.now();
    const list = (forgotHits.get(key) || []).filter((t) => now - t < 3600000);
    if (list.length >= 3) { forgotHits.set(key, list); return false; }
    list.push(now);
    forgotHits.set(key, list);
    if (forgotHits.size > 5000) forgotHits.clear();
    return true;
  }
  let lastReset = null; // { email, token, expiresAt } 仅内存，进程重启后失效重发
  router.post('/admin/forgot-password', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const ip = clientIp(req);
    const ipOk = forgotAllowed(`ip:${ip}`);
    const emailOk = forgotAllowed(`email:${email || 'empty'}`);
    // 先回统一文案再发信，响应时间不泄露邮箱是否正确
    res.json({ ok: true, message: '如邮箱正确，重置链接已发送，请查收（30 分钟内有效）' });
    if (!ipOk || !emailOk) { audit('forgot-password-rate-limited', ip); return; }
    if (!mailConfigured() || !email || email !== boundEmail()) return;
    // 未过期令牌复用：重复点忘记密码不使已发出的旧链接立即失效
    let token;
    if (lastReset && lastReset.email === email && lastReset.expiresAt > Date.now() && checkResetToken(lastReset.token).valid) {
      token = lastReset.token;
    } else {
      token = createResetToken();
      lastReset = { email, token, expiresAt: Date.now() + 30 * 60 * 1000 };
    }
    const baseUrl = String(process.env.PUBLIC_BASE_URL || 'https://prohub.paynehe.me').replace(/\/$/, '');
    sendResetMail(token, baseUrl)
      .then(() => audit('forgot-password-sent', ip))
      .catch((e) => { console.error('[admin] reset mail failed:', e.message); audit('forgot-password-mail-failed', ip); });
  });

  router.get('/admin/reset-token', (req, res) => {
    const check = checkResetToken(String(req.query.token || ''));
    res.json({ ok: true, valid: check.valid, reason: check.reason || '' });
  });

  const resetFails = new Map();
  router.post('/admin/reset-password', async (req, res) => {
    const ip = clientIp(req);
    const fail = resetFails.get(ip);
    if (fail && fail.lockedUntil > Date.now()) {
      return res.status(429).json({ ok: false, error: '尝试次数过多，请 10 分钟后再试' });
    }
    const token = String(req.body?.token || '');
    const next = String(req.body?.newPassword ?? '');
    const strengthError = passwordStrengthError(next);
    if (strengthError) return res.status(400).json({ ok: false, error: strengthError });
    // 先原子消费令牌：消费失败绝不改密码（防并发重复重置）
    const check = consumeResetToken(token);
    if (!check.valid) {
      const rec = fail && fail.lockedUntil <= Date.now() ? fail : { count: 0, lockedUntil: 0 };
      rec.count += 1;
      if (rec.count >= 5) { rec.lockedUntil = Date.now() + 10 * 60 * 1000; rec.count = 0; }
      resetFails.set(ip, rec);
      await new Promise((r) => setTimeout(r, 500));
      const msg = check.reason === 'expired' ? '重置链接已过期，请重新发送'
        : check.reason === 'used' ? '重置链接已使用，请重新发送'
        : '重置链接无效，请重新发送';
      return res.status(400).json({ ok: false, error: msg });
    }
    try {
      setAdminPassword(next);
    } catch {
      return res.status(500).json({ ok: false, error: '保存新密码失败，请稍后再试' });
    }
    lastReset = null;
    resetFails.delete(ip);
    adminSession.destroyAllSessions(); // 全部会话失效
    audit('reset-password', ip);
    res.json({ ok: true });
  });

  // 修改密码：新密码 scrypt 哈希存数据卷，登录优先校验哈希；
  // 忘记新密码时删数据卷 admin-auth.json 重启即恢复环境变量密码。
  const changeFails = new Map();
  router.post('/admin/change-password', requireAdmin, async (req, res) => {
    const ip = clientIp(req);
    const fail = changeFails.get(ip);
    if (fail && fail.lockedUntil > Date.now()) {
      return res.status(429).json({ ok: false, error: '尝试次数过多，请 10 分钟后再试' });
    }
    const current = String(req.body?.currentPassword ?? '');
    const next = String(req.body?.newPassword ?? '');
    if (!verifyAdminPassword(current)) {
      const rec = fail && fail.lockedUntil <= Date.now() ? fail : { count: 0, lockedUntil: 0 };
      rec.count += 1;
      if (rec.count >= 5) { rec.lockedUntil = Date.now() + 10 * 60 * 1000; rec.count = 0; }
      changeFails.set(ip, rec);
      await new Promise((r) => setTimeout(r, 500));
      return res.status(401).json({ ok: false, error: '当前密码不正确' });
    }
    const strengthError = passwordStrengthError(next);
    if (strengthError) return res.status(400).json({ ok: false, error: strengthError });
    if (next === current) return res.status(400).json({ ok: false, error: '新密码不能与当前密码相同' });
    try {
      setAdminPassword(next);
    } catch {
      return res.status(500).json({ ok: false, error: '保存新密码失败，请稍后再试' });
    }
    changeFails.delete(ip);
    // 其它会话失效，当前会话保留
    adminSession.destroyOtherSessions(req);
    audit('change-password', ip);
    res.json({ ok: true });
  });

  router.get('/admin/stats', requireAdmin, (_req, res) => {
    const stats = deps.stats.getStats();
    const series = (days) => {
      const out = [];
      for (let i = days - 1; i >= 0; i--) {
        const d = new Date(Date.now() - i * 86400000);
        const key = deps.stats.dayKey(d);
        const dayMap = stats.daily[key] || {};
        out.push({ date: key, total: Object.values(dayMap).reduce((s, c) => s + c, 0) });
      }
      return out;
    };
    const todayKey = deps.stats.dayKey();
    const sumDays = (days) => series(days).reduce((s, d) => s + d.total, 0);
    res.json({
      ok: true,
      since: stats.since,
      total: stats.total,
      tools: stats.tools,
      today: Object.values(stats.daily[todayKey] || {}).reduce((s, c) => s + c, 0),
      last7: sumDays(7),
      last30: sumDays(30),
      series30: series(30),
    });
  });

  router.get('/admin/content', requireAdmin, (req, res) => {
    // 分页：page/pageSize 为三类列表的默认值（pageSize 默认 50、上限 200），
    // 也可按类覆盖，如 shortLinksPage / pollsPage / secretsPage（及对应 PageSize），
    // 前端三类列表各自翻页互不影响。
    const clampInt = (v, fallback, min, max) => {
      const n = Number.parseInt(v, 10);
      return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
    };
    const paginate = (all, pageParam, sizeParam) => {
      const pageSize = clampInt(req.query[sizeParam] ?? req.query.pageSize, 50, 1, 200);
      const total = all.length;
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const page = Math.min(clampInt(req.query[pageParam] ?? req.query.page, 1, 1, Number.MAX_SAFE_INTEGER), totalPages);
      const start = (page - 1) * pageSize;
      return { items: all.slice(start, start + pageSize), page, pageSize, total, totalPages };
    };
    const shortLinks = paginate(deps.shortLink.listEntries(), 'shortLinksPage', 'shortLinksPageSize');
    const polls = paginate(deps.poll.listEntries(), 'pollsPage', 'pollsPageSize');
    const secrets = paginate(deps.secret.listMeta(), 'secretsPage', 'secretsPageSize');
    res.json({
      ok: true,
      shortLinks: shortLinks.items,
      polls: polls.items,
      secrets: secrets.items,
      totals: { shortLinks: shortLinks.total, polls: polls.total, secrets: secrets.total },
      pagination: {
        shortLinks: { page: shortLinks.page, pageSize: shortLinks.pageSize, total: shortLinks.total, totalPages: shortLinks.totalPages },
        polls: { page: polls.page, pageSize: polls.pageSize, total: polls.total, totalPages: polls.totalPages },
        secrets: { page: secrets.page, pageSize: secrets.pageSize, total: secrets.total, totalPages: secrets.totalPages },
      },
      rooms: deps.clipboard.listRooms(),
    });
  });

  router.delete('/admin/short/:id', requireAdmin, (req, res) => {
    if (!deps.shortLink.deleteEntry(req.params.id)) {
      return res.status(404).json({ ok: false, error: '短链不存在' });
    }
    audit('delete-short', req.params.id);
    res.json({ ok: true });
  });

  router.post('/admin/poll/:id/close', requireAdmin, (req, res) => {
    if (!deps.poll.closeEntry(req.params.id)) {
      return res.status(404).json({ ok: false, error: '投票不存在' });
    }
    audit('close-poll', req.params.id);
    res.json({ ok: true });
  });

  router.delete('/admin/poll/:id', requireAdmin, (req, res) => {
    if (!deps.poll.deleteEntry(req.params.id)) {
      return res.status(404).json({ ok: false, error: '投票不存在' });
    }
    audit('delete-poll', req.params.id);
    res.json({ ok: true });
  });

  router.delete('/admin/secret/:id', requireAdmin, (req, res) => {
    if (!deps.secret.deleteEntry(req.params.id)) {
      return res.status(404).json({ ok: false, error: '密信不存在' });
    }
    audit('delete-secret', req.params.id.slice(0, 8));
    res.json({ ok: true });
  });

  router.post('/admin/room/:id/close', requireAdmin, (req, res) => {
    if (!deps.clipboard.closeRoomAdmin(req.params.id)) {
      return res.status(404).json({ ok: false, error: '房间不存在' });
    }
    audit('close-room', req.params.id);
    res.json({ ok: true });
  });

  router.get('/admin/audit', requireAdmin, (_req, res) => {
    res.json({ ok: true, records: readAudit(100) });
  });

  router.get('/admin/health', requireAdmin, async (_req, res) => {
    const workerUrl = process.env.VIDEO_WORKER_URL || 'http://video-worker:8090';
    let worker = false;
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 3000);
      const r = await fetch(`${workerUrl}/health`, { signal: ctrl.signal });
      clearTimeout(timer);
      worker = r.ok;
    } catch { worker = false; }
    const mem = process.memoryUsage();
    let version = '1.0.0';
    try { version = require('../package.json').version; } catch { /* 忽略 */ }
    res.json({
      ok: true,
      uptimeSec: Math.floor(process.uptime()),
      memoryMB: Math.round(mem.rss / 1048576),
      node: process.version,
      version,
      commit: process.env.GIT_COMMIT || process.env.APP_COMMIT || '未注入',
      worker,
      storage: {
        shortLinks: dirStats(deps.shortLink.DATA_FILE),
        secrets: dirStats(deps.secret.DATA_DIR),
        polls: dirStats(deps.poll.DATA_DIR),
      },
      counts: {
        shortLinks: deps.shortLink.listEntries().length,
        secrets: deps.secret.listMeta().length,
        polls: deps.poll.listEntries().length,
        rooms: deps.clipboard.listRooms().length,
      },
    });
  });

  return router;
}

module.exports = { createAdminRouter, _test: { timingEqual, readAudit, dirStats } };
