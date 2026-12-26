const express = require('express');
const dns = require('dns').promises;
const net = require('net');

const router = express.Router();

// DNS 查询 + IP 归属（服务器代查，带限流在 index.js 配置）
const resolver = new dns.Resolver();
resolver.setServers(['223.5.5.5', '119.29.29.29', '8.8.8.8']);

const RECORD_TYPES = new Set(['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'CAA', 'SRV']);

// DNS 名称校验：放行下划线标签（_dmarc、_sip._tcp 等服务发现/策略记录），
// 但仍防注入与畸形：总长 ≤253、单标签 1–63、标签不以连字符开头/结尾、
// 不能是纯下划线/连字符、至少两段。中文域名已在 normalizeHost 转 punycode。
function isValidDnsName(name) {
  if (!name || name.length > 253) return false;
  const labels = name.split('.');
  if (labels.length < 2) return false;
  return labels.every((label) =>
    label.length >= 1 && label.length <= 63 &&
    /^[a-z0-9_\u4e00-\u9fff-]+$/.test(label) &&
    !label.startsWith('-') && !label.endsWith('-') &&
    /[a-z0-9\u4e00-\u9fff]/.test(label));
}

// 各记录类型统一格式化为字符串数组给前端展示
function formatRecords(type, raw) {
  if (type === 'MX') return raw.map((r) => `${r.exchange}（优先级 ${r.priority}）`);
  if (type === 'TXT') return raw.map((r) => r.join(''));
  if (type === 'SOA') {
    const r = raw;
    return [`${r.nsname} ${r.hostmaster}（serial ${r.serial}，refresh ${r.refresh}，retry ${r.retry}，expire ${r.expire}，min TTL ${r.minttl}）`];
  }
  if (type === 'CAA') return raw.map((r) => {
    const tag = r.issue !== undefined ? 'issue' : r.issuewild !== undefined ? 'issuewild' : 'iodef';
    return `${r.critical} ${tag} "${r[tag]}"`;
  });
  if (type === 'SRV') return raw.map((r) => `${r.name}:${r.port}（优先级 ${r.priority}，权重 ${r.weight}）`);
  return raw;
}

// 输入归一化：容忍完整 URL / 带端口 / 带路径 / 尾点 / 前后空格，中文域名转 punycode
function normalizeHost(input) {
  let v = String(input || '').trim().replace(/\s+/g, '');
  if (!v) return '';
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(v)) {
    try { return new URL(v).hostname.replace(/\.$/, '').toLowerCase(); } catch { return ''; }
  }
  v = v.split(/[/?#]/)[0];
  if (v.includes('@')) v = v.split('@').pop();
  if (v.startsWith('[')) { const end = v.indexOf(']'); if (end > 0) v = v.slice(1, end); }
  else if ((v.match(/:/g) || []).length === 1) v = v.split(':')[0]; // host:port（IPv6 多冒号不动）
  v = v.replace(/\.$/, '').toLowerCase();
  try { return new URL('http://' + v).hostname.replace(/\.$/, ''); } catch { return v; }
}

router.get('/dns', async (req, res) => {
  const name = normalizeHost(req.query.name);
  const type = String(req.query.type || 'A').toUpperCase();
  if (!isValidDnsName(name)) {
    return res.status(400).json({ ok: false, error: '域名格式不正确' });
  }
  if (!RECORD_TYPES.has(type)) return res.status(400).json({ ok: false, error: '不支持的记录类型' });
  try {
    let raw;
    if (type === 'MX') raw = await resolver.resolveMx(name);
    else if (type === 'TXT') raw = await resolver.resolveTxt(name);
    else if (type === 'SOA') raw = await resolver.resolveSoa(name);
    else if (type === 'CAA') raw = await resolver.resolveCaa(name);
    else if (type === 'SRV') raw = await resolver.resolveSrv(name);
    else raw = await resolver.resolve(name, type);
    const records = formatRecords(type, raw);
    res.json({ ok: true, name, type, records });
  } catch (err) {
    const msg = err.code === 'ENOTFOUND' || err.code === 'ENODATA'
      ? `没有查到 ${type} 记录` : `查询失败：${err.code || err.message}`;
    res.json({ ok: true, name, type, records: [], note: msg });
  }
});

router.get('/my-ip', (req, res) => {
  const ip = req.headers['cf-connecting-ip'] || req.ip || '';
  res.json({ ok: true, ip: String(ip).replace(/^::ffff:/, '') });
});

// 特殊地址段本地判定：内网/回环/链路本地/CGNAT/保留等不查归属库，直接给中文说明
function classifySpecialIp(ip) {
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === '::1') return { type: '回环地址', range: '::1/128', note: '本机回环，指向设备自己' };
    if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb'))
      return { type: '链路本地地址', range: 'fe80::/10', note: '仅同一链路内有效，常见于网卡自动配置' };
    if (lower.startsWith('fc') || lower.startsWith('fd'))
      return { type: '唯一本地地址（内网）', range: 'fc00::/7', note: 'IPv6 内网地址，不在公网路由' };
    if (lower.startsWith('ff')) return { type: '组播地址', range: 'ff00::/8', note: '一对多组播通信' };
    if (lower === '::') return { type: '未指定地址', range: '::/128', note: '表示任意/未分配地址' };
    return null;
  }
  const [a, b] = ip.split('.').map(Number);
  if (a === 10) return { type: '私有地址（内网）', range: '10.0.0.0/8', note: 'A 类私有网段，企业内网、云服务器 VPC 常用，不在公网路由，没有归属地' };
  if (a === 172 && b >= 16 && b <= 31) return { type: '私有地址（内网）', range: '172.16.0.0/12', note: 'B 类私有网段，Docker 默认网桥（172.17.x.x）就在这一段，不在公网路由，没有归属地' };
  if (a === 192 && b === 168) return { type: '私有地址（内网）', range: '192.168.0.0/16', note: 'C 类私有网段，家用路由器默认网段，不在公网路由，没有归属地' };
  if (a === 127) return { type: '回环地址', range: '127.0.0.0/8', note: '指向本机自己（localhost），不出网卡' };
  if (a === 169 && b === 254) return { type: '链路本地地址', range: '169.254.0.0/16', note: 'DHCP 拿不到地址时设备自分配的临时地址，看到它多半是网络配置出了问题' };
  if (a === 100 && b >= 64 && b <= 127) return { type: '运营商级 NAT（CGNAT）', range: '100.64.0.0/10', note: '运营商大内网地址，你的宽带/手机流量出口经运营商 NAT 转发，公网看到的不是这个地址' };
  if (a >= 224 && a <= 239) return { type: '组播地址', range: '224.0.0.0/4', note: '一对多组播通信，如 IPTV、路由协议' };
  if (a >= 240) return { type: '保留地址', range: '240.0.0.0/4', note: 'IETF 保留段，实际网络中不应出现' };
  if (a === 0) return { type: '未指定/软件范围', range: '0.0.0.0/8', note: '0.0.0.0 表示任意地址，监听所有网卡时常见' };
  if ((a === 192 && b === 0) || (a === 198 && b === 51) || (a === 203 && b === 0))
    return { type: '文档示例地址', range: '192.0.2.0/24 等 TEST-NET', note: '专供文档和示例使用，不会出现在真实网络' };
  if (a === 198 && (b === 18 || b === 19)) return { type: '基准测试地址', range: '198.18.0.0/15', note: '网络设备性能测试专用段' };
  return null;
}

router.get('/ip-info', async (req, res) => {
  let ip = normalizeHost(req.query.ip);
  let resolvedFrom = '';
  if (!net.isIP(ip)) {
    // 输的是域名/URL：先解析 A 记录再查归属
    if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(ip)) {
      return res.status(400).json({ ok: false, error: '请输入 IP 地址或域名，如 8.8.8.8 或 example.com' });
    }
    try {
      const addrs = await resolver.resolve4(ip);
      if (!addrs.length) throw new Error('empty');
      resolvedFrom = ip;
      ip = addrs[0];
    } catch {
      return res.status(400).json({ ok: false, error: `域名 ${ip} 解析不到 A 记录，无法查归属` });
    }
  }
  const special = classifySpecialIp(ip);
  if (special) return res.json({ ok: true, ip, resolvedFrom, special: true, ...special });
  try {
    const r = await fetch(`http://ip-api.com/json/${encodeURIComponent(ip)}?lang=zh-CN`, {
      signal: AbortSignal.timeout(8000),
    });
    const d = await r.json();
    if (d.status !== 'success') return res.json({ ok: false, error: '没有查到这个 IP 的归属信息' });
    res.json({
      ok: true, ip, resolvedFrom,
      country: d.country, region: d.regionName, city: d.city,
      isp: d.isp, org: d.org, as: d.as, timezone: d.timezone,
      lat: d.lat, lon: d.lon,
    });
  } catch {
    res.status(502).json({ ok: false, error: 'IP 归属查询服务暂时不可用' });
  }
});

module.exports = router;
module.exports._test = { isValidDnsName, normalizeHost, formatRecords, RECORD_TYPES };
