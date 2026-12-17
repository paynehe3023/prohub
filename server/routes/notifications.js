const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const router = express.Router();
const DATA_DIR = path.join(__dirname, '..', 'data');
const DATA_FILE = process.env.NOTIFICATIONS_FILE || path.join(DATA_DIR, 'notifications.json');
let writeLock = Promise.resolve();
const LEVELS = new Set(['info', 'success', 'warning', 'danger']);
const MAX_TITLE_LENGTH = 120;
const MAX_CONTENT_LENGTH = 2000;

function cleanText(value, maxLength) {
  return String(value || '').replace(/\u0000/g, '').trim().slice(0, maxLength);
}

function readNotifications() {
  try {
    const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    return Array.isArray(data) ? data : [];
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('[notifications] Read failed:', error.message);
    return [];
  }
}

function writeNotificationsAtomic(notifications) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  const tempFile = `${DATA_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(notifications, null, 2), 'utf8');
  fs.renameSync(tempFile, DATA_FILE);
}

function acquireLock() {
  const next = writeLock.then(() => undefined, () => undefined);
  writeLock = next;
  return next;
}

function removeExpired(notifications) {
  const now = Date.now();
  return notifications.filter((item) => {
    if (!item.expiresAt) return true;
    const expiresAt = new Date(item.expiresAt).getTime();
    return Number.isFinite(expiresAt) && expiresAt > now;
  });
}

function getPublicNotifications() {
  const notifications = readNotifications();
  const activeNotifications = removeExpired(notifications);
  if (activeNotifications.length !== notifications.length) writeNotificationsAtomic(activeNotifications);
  return activeNotifications;
}

const sessions = new Map();
const SESSION_COOKIE = 'notify_admin_session';
const SESSION_TTL = 8 * 60 * 60 * 1000;

function parseCookies(req) {
  return Object.fromEntries(String(req.headers.cookie || '').split(';').filter(Boolean).map((part) => {
    const index = part.indexOf('=');
    const key = part.slice(0, index).trim();
    const rawValue = part.slice(index + 1).trim();
    try {
      return [key, decodeURIComponent(rawValue)];
    } catch {
      return [key, rawValue];
    }
  }));
}

function requireMaintainer(req, res, next) {
  const token = parseCookies(req)[SESSION_COOKIE];
  const session = token && sessions.get(token);
  if (!session || session.expiresAt <= Date.now()) {
    if (token) sessions.delete(token);
    return res.status(401).json({ ok: false, error: '需要管理员登录' });
  }
  session.expiresAt = Date.now() + SESSION_TTL;
  req.admin = { username: session.username };
  return next();
}

router.post('/admin/notifications/login', (req, res) => {
  const username = String(process.env.ADMIN_USERNAME || '').trim();
  const password = String(process.env.ADMIN_PASSWORD || '');
  if (!username || !password) return res.status(503).json({ ok: false, error: '管理员账号未配置' });
  const givenUser = Buffer.from(String(req.body?.username || ''));
  const givenPass = Buffer.from(String(req.body?.password || ''));
  const userBuf = Buffer.from(username);
  const passBuf = Buffer.from(password);
  const userOk = givenUser.length === userBuf.length && crypto.timingSafeEqual(givenUser, userBuf);
  const passOk = givenPass.length === passBuf.length && crypto.timingSafeEqual(givenPass, passBuf);
  if (!userOk || !passOk) {
    return res.status(401).json({ ok: false, error: '账号或密码错误' });
  }
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { username, expiresAt: Date.now() + SESSION_TTL });
  const cookieParts = [`${SESSION_COOKIE}=${encodeURIComponent(token)}`, 'HttpOnly', 'SameSite=Lax', 'Path=/', `Max-Age=${Math.floor(SESSION_TTL / 1000)}`];
  if (process.env.NODE_ENV === 'production') cookieParts.push('Secure');
  res.setHeader('Set-Cookie', cookieParts.join('; '));
  return res.json({ ok: true, username });
});

router.post('/admin/notifications/logout', (req, res) => {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (token) sessions.delete(token);
  const cookieParts = [`${SESSION_COOKIE}=`, 'HttpOnly', 'SameSite=Lax', 'Path=/', 'Max-Age=0'];
  if (process.env.NODE_ENV === 'production') cookieParts.push('Secure');
  res.setHeader('Set-Cookie', cookieParts.join('; '));
  return res.json({ ok: true });
});

router.get('/admin/notifications/me', requireMaintainer, (req, res) => res.json({ ok: true, username: req.admin.username }));

router.get('/admin/notifications', requireMaintainer, (req, res) => {
  return res.json({ ok: true, notifications: readNotifications() });
});

router.get('/notifications', (req, res) => {
  return res.json({ ok: true, notifications: getPublicNotifications() });
});

router.get('/notifications/:id', (req, res) => {
  const notification = getPublicNotifications().find((item) => item.id === req.params.id);
  if (!notification) return res.status(404).json({ ok: false, error: '通知不存在' });
  return res.json({ ok: true, notification });
});

router.post('/notifications', requireMaintainer, async (req, res) => {
  const body = req.body || {};
  const title = cleanText(body.title, MAX_TITLE_LENGTH);
  const content = cleanText(body.content, MAX_CONTENT_LENGTH);
  const level = LEVELS.has(body.level) ? body.level : 'info';
  if (!title || !content) return res.status(400).json({ ok: false, error: '标题和内容不能为空' });

  let expiresAt = null;
  if (body.expiresAt) {
    const date = new Date(body.expiresAt);
    if (Number.isNaN(date.getTime()) || date.getTime() <= Date.now()) {
      return res.status(400).json({ ok: false, error: '过期时间必须是未来的有效时间' });
    }
    expiresAt = date.toISOString();
  }

  const notification = {
    id: crypto.randomUUID(),
    title,
    content,
    level,
    expiresAt,
    createdAt: new Date().toISOString(),
  };
  await acquireLock();
  const notifications = removeExpired(readNotifications());
  notifications.unshift(notification);
  writeNotificationsAtomic(notifications);
  return res.status(201).json({ ok: true, notification });
});

router.delete('/notifications/:id', requireMaintainer, async (req, res) => {
  await acquireLock();
  const notifications = getPublicNotifications();
  const next = notifications.filter((item) => item.id !== req.params.id);
  if (next.length === notifications.length) return res.status(404).json({ ok: false, error: '通知不存在' });
  writeNotificationsAtomic(next);
  return res.json({ ok: true });
});

module.exports = router;
