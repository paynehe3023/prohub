const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// 管理员密码校验统一入口。
// 优先校验数据卷里的 scrypt 哈希（后台「修改密码」写入，admin-auth.json）；
// 哈希文件不存在时回退环境变量 ADMIN_PASSWORD。
// 兜底重置：删除数据卷里的 admin-auth.json 后重启，即恢复环境变量密码。
const AUTH_FILE = process.env.ADMIN_AUTH_FILE || path.join(__dirname, '..', 'data', 'admin-auth.json');
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

function timingEqual(given, expected) {
  const a = Buffer.from(String(given ?? ''));
  const b = Buffer.from(String(expected ?? ''));
  if (a.length !== b.length) {
    crypto.timingSafeEqual(b, b);
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

function readAuthFile() {
  try {
    const data = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf8'));
    if (data && data.algo === 'scrypt' && data.salt && data.hash) return data;
  } catch { /* 不存在或损坏则回退环境变量 */ }
  return null;
}

function hasCustomPassword() {
  return Boolean(readAuthFile());
}

// 管理员密码是否已配置（哈希文件或环境变量任一）
function adminConfigured() {
  return hasCustomPassword() || Boolean(String(process.env.ADMIN_PASSWORD || ''));
}

function verifyAdminPassword(given) {
  const stored = readAuthFile();
  if (stored) {
    try {
      const derived = crypto.scryptSync(String(given ?? ''), Buffer.from(stored.salt, 'base64'), SCRYPT.keylen, {
        N: stored.N || SCRYPT.N, r: stored.r || SCRYPT.r, p: stored.p || SCRYPT.p,
      });
      const expected = Buffer.from(stored.hash, 'base64');
      return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
    } catch { return false; }
  }
  const envPassword = String(process.env.ADMIN_PASSWORD || '');
  if (!envPassword) return false;
  return timingEqual(given, envPassword);
}

function setAdminPassword(newPassword) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(newPassword), salt, SCRYPT.keylen, SCRYPT);
  const record = {
    algo: 'scrypt', N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p,
    salt: salt.toString('base64'), hash: hash.toString('base64'),
    updatedAt: new Date().toISOString(),
  };
  fs.mkdirSync(path.dirname(AUTH_FILE), { recursive: true });
  const tmp = `${AUTH_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(record), { mode: 0o600 });
  fs.renameSync(tmp, AUTH_FILE);
  try { fs.chmodSync(AUTH_FILE, 0o600); } catch { /* 尽力收紧权限 */ }
}

function passwordStrengthError(pw) {
  const s = String(pw ?? '');
  if (s.length < 10) return '新密码至少 10 位';
  if (s.length > 128) return '新密码过长（最多 128 位）';
  if (!/[A-Za-z]/.test(s) || !/[0-9]/.test(s)) return '新密码需同时包含字母和数字';
  return '';
}

module.exports = {
  AUTH_FILE, timingEqual, hasCustomPassword, adminConfigured,
  verifyAdminPassword, setAdminPassword, passwordStrengthError,
};
