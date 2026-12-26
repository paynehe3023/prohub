// 搜索引擎爬虫预渲染：SPA 对爬虫是空壳，这里给爬虫返回带标题/描述/内链的静态 HTML。
// 普通用户不受影响，仍走前端应用。
const tools = require('./seo-tools.json');
const SITE = 'https://prohub.paynehe.me';
const BOT_RE = /bot|crawler|spider|slurp|bingpreview|baiduspider|yandex|sogou|360spider|bytespider|facebookexternalhit|twitterbot|linkedinbot|whatsapp|telegram|discordbot|applebot|duckduckbot|petalbot/i;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function page({ title, desc, keywords, path, heading }) {
  const links = tools.map((t) => `<li><a href="${SITE}${t.route}">${esc(t.title)}</a> - ${esc(t.desc)}</li>`).join('');
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'proHub',
    url: SITE + '/',
    description: '免费在线工具箱：无水印解析、证件照、PDF、Docker、子网计算等 35 个工具',
  });
  return `<!DOCTYPE html>
<html lang="zh-CN"><head>
<meta charset="UTF-8">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="keywords" content="${esc(keywords)}">
<link rel="canonical" href="${SITE}${path}">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="96x96" href="/favicon-96.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="proHub">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${SITE}/favicon-512.png">
<script type="application/ld+json">${jsonLd}</script>
</head><body>
<h1>${esc(heading)}</h1>
<p>${esc(desc)}</p>
<nav><h2>全部工具</h2><ul>${links}</ul></nav>
</body></html>`;
}

module.exports = function seoPrerender(req, res, next) {
  const ua = req.headers['user-agent'] || '';
  if (!BOT_RE.test(ua) || req.method !== 'GET') return next();
  if (req.path === '/' || req.path === '') {
    return res.type('html').send(page({
      title: 'proHub - 全能在线工具箱 | 无水印解析、证件照、PDF、运维工具',
      desc: 'proHub 免费在线工具箱：抖音/小红书/微博无水印解析、网页剪贴板、证件照换底、PDF 工具、Docker run 转 Compose、子网计算、MAC 查询、SQL 格式化等 35 个工具，打开就能用，多数纯前端处理不上传。',
      keywords: '在线工具箱,无水印下载,抖音解析,小红书解析,证件照换底,PDF工具,docker compose转换,子网计算器,mac地址查询,sql格式化,chmod计算器,二维码生成,短链接',
      path: '/',
      heading: 'proHub - 全能在线工具箱',
    }));
  }
  const tool = tools.find((t) => t.route === req.path);
  if (tool) {
    return res.type('html').send(page({
      title: `${tool.title} - proHub 在线工具`,
      desc: `${tool.desc}。免费在线使用，proHub 全能工具箱。`,
      keywords: [...tool.keywords, tool.title, '在线工具', 'proHub'].join(','),
      path: tool.route,
      heading: tool.title,
    }));
  }
  return next();
};
