const crypto = require('crypto');

// 管理后台与通知管理共用同一套登录会话：/admin 登录一次，
// 通知管理、内容处置等所有管理接口直接可用，不再重复登录。
const SESSION_COOKIE = 'prohub_admin_session';
const SESSION_TTL = 8 * 60 * 60 * 1000; // 空闲超时：8 小时无活动失效
const SESSION_ABSOLUTE_TTL = 24 * 60 * 60 * 1000; // 绝对上限：登录后最长 24 小时，活动续期不得突破
const sessions = new Map(); // token -> { username, createdAt, expiresAt, absoluteExpiresAt }

function parseCookies(req) {
  return Object.fromEntries(String(req.headers.cookie || '').split(';').filter(Boolean).map((part) => {
    const i = part.indexOf('=');
    if (i < 0) return [part.trim(), ''];
    const key = part.slice(0, i).trim();
    const raw = part.slice(i + 1).trim();
    try { return [key, decodeURIComponent(raw)]; } catch { return [key, raw]; }
  }));
}

function createSession(username) {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  sessions.set(token, {
    username: username || '',
    createdAt: now,
    expiresAt: now + SESSION_TTL,
    absoluteExpiresAt: now + SESSION_ABSOLUTE_TTL,
  });
  return token;
}

function getSession(req) {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (!token) return null;
  const session = sessions.get(token);
  const now = Date.now();
  // 兼容旧结构（无 absoluteExpiresAt 时按 expiresAt 处理）；空闲或绝对任一到期即失效
  const absoluteExpiresAt = session?.absoluteExpiresAt || session?.expiresAt || 0;
  if (!session || session.expiresAt <= now || absoluteExpiresAt <= now) {
    sessions.delete(token);
    return null;
  }
  session.expiresAt = Math.min(now + SESSION_TTL, absoluteExpiresAt); // 活动续期不超绝对上限
  return { token, username: session.username, expiresAt: session.expiresAt, absoluteExpiresAt };
}

function destroySession(req) {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (token) sessions.delete(token);
}

function destroyAllSessions() {
  sessions.clear();
}

function destroyOtherSessions(req) {
  const keep = parseCookies(req)[SESSION_COOKIE];
  for (const token of [...sessions.keys()]) if (token !== keep) sessions.delete(token);
}

function isSecure(req) {
  return process.env.NODE_ENV === 'production' || req.headers['x-forwarded-proto'] === 'https';
}

// Path=/api：/api/admin/* 与 /api/notifications 写接口都能带上同一会话。
function setSessionCookie(res, req, token) {
  res.setHeader('Set-Cookie', [
    `${SESSION_COOKIE}=${token}`, 'HttpOnly', 'SameSite=Strict', 'Path=/api',
    `Max-Age=${Math.floor(SESSION_ABSOLUTE_TTL / 1000)}`, ...(isSecure(req) ? ['Secure'] : []),
  ].join('; '));
}

function clearSessionCookie(res) {
  // 同时清掉旧版 Path=/api/admin 的 cookie，避免新旧并存
  res.setHeader('Set-Cookie', [
    `${SESSION_COOKIE}=; HttpOnly; SameSite=Strict; Path=/api; Max-Age=0`,
    `${SESSION_COOKIE}=; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=0`,
    'notify_admin_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0',
  ]);
}

module.exports = {
  SESSION_COOKIE, SESSION_TTL, SESSION_ABSOLUTE_TTL, parseCookies,
  createSession, getSession, destroySession, destroyOtherSessions, destroyAllSessions,
  setSessionCookie, clearSessionCookie,
};
