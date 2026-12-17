const express = require('express');
const dns = require('dns').promises;
const net = require('net');

const router = express.Router();

// DNS 查询 + IP 归属（服务器代查，带限流在 index.js 配置）
const resolver = new dns.Resolver();
resolver.setServers(['223.5.5.5', '119.29.29.29', '8.8.8.8']);

const RECORD_TYPES = new Set(['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS']);

router.get('/dns', async (req, res) => {
  const name = String(req.query.name || '').trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
  const type = String(req.query.type || 'A').toUpperCase();
  if (!/^[a-z0-9\u4e00-\u9fff]([a-z0-9\u4e00-\u9fff-]*[a-z0-9\u4e00-\u9fff])?(\.[a-z0-9\u4e00-\u9fff]([a-z0-9\u4e00-\u9fff-]*[a-z0-9\u4e00-\u9fff])?)+$/.test(name)) {
    return res.status(400).json({ ok: false, error: '域名格式不正确' });
  }
  if (!RECORD_TYPES.has(type)) return res.status(400).json({ ok: false, error: '不支持的记录类型' });
  try {
    let records;
    if (type === 'MX') records = (await resolver.resolveMx(name)).map((r) => `${r.exchange}（优先级 ${r.priority}）`);
    else if (type === 'TXT') records = (await resolver.resolveTxt(name)).map((r) => r.join(''));
    else records = await resolver.resolve(name, type);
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

router.get('/ip-info', async (req, res) => {
  const ip = String(req.query.ip || '').trim();
  if (!net.isIP(ip)) return res.status(400).json({ ok: false, error: 'IP 地址格式不正确' });
  try {
    const r = await fetch(`http://ip-api.com/json/${encodeURIComponent(ip)}?lang=zh-CN`, {
      signal: AbortSignal.timeout(8000),
    });
    const d = await r.json();
    if (d.status !== 'success') return res.json({ ok: false, error: d.message || '查询失败' });
    res.json({
      ok: true, ip,
      country: d.country, region: d.regionName, city: d.city,
      isp: d.isp, org: d.org, as: d.as, timezone: d.timezone,
      lat: d.lat, lon: d.lon,
    });
  } catch {
    res.status(502).json({ ok: false, error: 'IP 归属查询服务暂时不可用' });
  }
});

module.exports = router;
