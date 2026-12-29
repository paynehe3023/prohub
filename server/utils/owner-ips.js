// 站长 IP 排除：管理员登录成功时记录来源 IP，统计命中时跳过这些 IP。
// 只存站长自己的 IP（数据卷内），不记录访客 IP。
const fs = require('fs');
const path = require('path');
const FILE = process.env.OWNER_IPS_FILE || path.join(__dirname, '..', 'data', 'owner-ips.json');
let ips = new Set();
try { ips = new Set(JSON.parse(fs.readFileSync(FILE, 'utf8'))); } catch { /* 首次 */ }
function clientIp(req) {
  return String(req.headers['cf-connecting-ip'] || req.ip || '').trim();
}
function rememberOwnerIp(req) {
  const ip = clientIp(req);
  if (!ip || ip === 'unknown' || ips.has(ip)) return;
  ips.add(ip);
  // 只保留最近 20 个（家庭宽带/公司/手机流量出口会变）
  while (ips.size > 20) ips.delete(ips.values().next().value);
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify([...ips]));
  } catch { /* ignore */ }
}
function isOwnerIp(req) {
  return ips.has(clientIp(req));
}
module.exports = { rememberOwnerIp, isOwnerIp, clientIp };
