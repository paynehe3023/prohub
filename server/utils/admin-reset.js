const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// 管理员邮箱重置密码：随机令牌只存 SHA-256 哈希到数据卷，30 分钟过期、单次使用。
// 绑定邮箱与 SMTP 凭据只读环境变量（ADMIN_EMAIL / SMTP_*），不做在线改绑，防盗号改绑。
const TOKEN_FILE = process.env.ADMIN_RESET_FILE || path.join(__dirname, '..', 'data', 'admin-reset.json');
const TOKEN_TTL = 30 * 60 * 1000;

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function readToken() {
  try {
    const data = JSON.parse(fs.readFileSync(TOKEN_FILE, 'utf8'));
    if (data && data.hash && data.expiresAt) return data;
  } catch { /* 不存在或损坏 */ }
  return null;
}

function writeToken(record) {
  fs.mkdirSync(path.dirname(TOKEN_FILE), { recursive: true });
  const tmp = `${TOKEN_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(record), { mode: 0o600 });
  fs.renameSync(tmp, TOKEN_FILE);
  try { fs.chmodSync(TOKEN_FILE, 0o600); } catch { /* 尽力收紧 */ }
}

// 生成新令牌（旧令牌同时作废），返回明文令牌供拼进邮件链接
function createResetToken(now = Date.now()) {
  const token = crypto.randomBytes(32).toString('base64url');
  writeToken({ hash: hashToken(token), createdAt: now, expiresAt: now + TOKEN_TTL, usedAt: 0 });
  return token;
}

function checkResetToken(token, now = Date.now()) {
  const rec = readToken();
  if (!rec || !token) return { valid: false, reason: 'invalid' };
  const given = Buffer.from(hashToken(token));
  const expected = Buffer.from(rec.hash);
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    return { valid: false, reason: 'invalid' };
  }
  if (rec.usedAt) return { valid: false, reason: 'used' };
  if (rec.expiresAt <= now) return { valid: false, reason: 'expired' };
  return { valid: true, expiresAt: rec.expiresAt };
}

// 消费令牌：校验通过即标记已用，返回是否成功
function consumeResetToken(token, now = Date.now()) {
  const check = checkResetToken(token, now);
  if (!check.valid) return check;
  const rec = readToken();
  rec.usedAt = now;
  writeToken(rec);
  return { valid: true };
}

function boundEmail() {
  return String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
}

function maskEmail(email) {
  const s = String(email || '');
  const at = s.indexOf('@');
  if (at <= 0) return s ? '***' : '';
  const name = s.slice(0, at);
  const shown = name.length <= 2 ? name[0] : `${name.slice(0, 2)}***${name.slice(-1)}`;
  return `${shown}${s.slice(at)}`;
}

function mailConfigured() {
  return Boolean(boundEmail() && process.env.SMTP_USER && process.env.SMTP_PASS);
}

async function sendResetMail(token, baseUrl) {
  const nodemailer = require('nodemailer');
  const port = Number(process.env.SMTP_PORT || 465);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.qq.com',
    port,
    secure: String(process.env.SMTP_SECURE || (port === 465)).toLowerCase() === 'true',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  const link = `${baseUrl}/admin/reset?token=${encodeURIComponent(token)}`;
  const text = [
    '你正在重置 proHub 管理后台密码。',
    '',
    `点击链接设置新密码（30 分钟内有效，只能使用一次）：`,
    link,
    '',
    '如果不是你本人操作，请忽略这封邮件，你的密码不会被修改。',
    '重置成功后，所有已登录的管理后台会话都会失效。',
  ].join('\n');
  await transporter.sendMail({
    from: process.env.FEEDBACK_FROM || process.env.SMTP_USER,
    to: boundEmail(),
    subject: 'proHub 管理后台密码重置',
    text,
    html: `<div style="font-family:Arial,'Microsoft YaHei',sans-serif;line-height:1.7;color:#1e293b">
      <h2 style="margin:0 0 12px;color:#0f172a">proHub 管理后台密码重置</h2>
      <p>点击下面的链接设置新密码（<strong>30 分钟内有效，只能使用一次</strong>）：</p>
      <p><a href="${link}" style="color:#007aff">${link}</a></p>
      <p>如果不是你本人操作，请忽略这封邮件，你的密码不会被修改。</p>
      <p>重置成功后，所有已登录的管理后台会话都会失效。</p>
    </div>`,
  });
}

module.exports = {
  TOKEN_FILE, TOKEN_TTL, hashToken, createResetToken, checkResetToken,
  consumeResetToken, boundEmail, maskEmail, mailConfigured, sendResetMail,
};
