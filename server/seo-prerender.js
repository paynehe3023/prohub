// 搜索引擎爬虫预渲染：SPA 对爬虫是空壳，这里给爬虫返回带标题/描述/正文/内链的静态 HTML。
// 普通用户不受影响，仍走前端应用。
// 注意：每个工具页必须有足够独特的正文（简介+功能要点+使用说明），
// 否则 36 个页面只有标题不同、正文全是同一份工具列表，搜索引擎会判为重复薄页只收首页。
const tools = require('./seo-tools.json');
const SITE = 'https://prohub.paynehe.me';
const BOT_RE = /bot|crawler|spider|slurp|bingpreview|baiduspider|yandex|sogou|360spider|bytespider|facebookexternalhit|twitterbot|linkedinbot|whatsapp|telegram|discordbot|applebot|duckduckbot|petalbot/i;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const toolLink = (t) => `<li><a href="${SITE}${t.route}">${esc(t.title)}</a> - ${esc(t.desc)}</li>`;

function head({ title, desc, keywords, path, jsonLd, ogImage }) {
  return `<!DOCTYPE html>
<html lang="zh-CN"><head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="keywords" content="${esc(keywords)}">
<meta name="robots" content="index, follow">
<link rel="canonical" href="${SITE}${path}">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="96x96" href="/favicon-96.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="proHub">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${SITE}${ogImage || '/favicon-512.png'}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${SITE}${ogImage || '/favicon-512.png'}">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>`;
}

function homePage() {
  const title = 'proHub - 全能在线工具箱 | 无水印解析、证件照、PDF、运维工具';
  const desc = `proHub 免费在线工具箱：抖音/小红书/微博无水印解析、网页剪贴板、证件照换底、PDF 工具、Docker run 转 Compose、子网计算、MAC 查询、SQL 格式化等 ${tools.length} 个工具，打开就能用，多数纯前端处理不上传。`;
  const links = tools.map(toolLink).join('');
  return head({
    title, desc, path: '/',
    keywords: '在线工具箱,无水印下载,抖音解析,小红书解析,证件照换底,PDF工具,docker compose转换,子网计算器,mac地址查询,sql格式化,chmod计算器,二维码生成,短链接',
    jsonLd: {
      '@context': 'https://schema.org', '@type': 'WebSite', name: 'proHub', url: SITE + '/',
      description: `免费在线工具箱：无水印解析、证件照、PDF、Docker、子网计算等 ${tools.length} 个工具`,
    },
  }) + `<body>
<h1>proHub - 全能在线工具箱</h1>
<p>${esc(desc)}</p>
<p>proHub 是一个免费、无广告的在线工具箱，面向日常办公与 IT 运维场景：社交媒体无水印解析、证件照换底、截图隐私打码、PDF 编辑与签名、图片与视频处理、子网与 MAC 查询、Docker 与 Linux 运维小工具、开发调试工具等。多数工具在浏览器本地完成处理，文件不上传服务器；需要上传的工具也明确标注且不保留数据。无需注册登录，打开网页即可使用，支持手机与电脑，并已开源可自托管。</p>
<nav><h2>全部 ${tools.length} 个工具</h2><ul>${links}</ul></nav>
</body></html>`;
}

function toolPage(tool, index) {
  const title = `${tool.title} - proHub 在线工具`;
  const desc = `${tool.desc}。免费在线使用，无需安装、无需注册，proHub 全能工具箱。`;
  const kw = tool.keywords || [];
  // 相关工具：取相邻 6 个（循环），避免每页挂同一份全站列表稀释独特性
  const related = Array.from({ length: 6 }, (_, i) => tools[(index + 1 + i) % tools.length]);
  const features = kw.map((k) => `<li>${esc(k)}</li>`).join('');
  return head({
    title, desc, path: tool.route, ogImage: `/og/${tool.route.split('/').pop()}.png`,
    keywords: [...kw, tool.title, '在线工具', 'proHub'].join(','),
    jsonLd: [
      {
        '@context': 'https://schema.org', '@type': 'WebApplication',
        name: tool.title, url: SITE + tool.route, description: tool.desc,
        applicationCategory: 'UtilitiesApplication', operatingSystem: 'Web',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'CNY' },
        isPartOf: { '@type': 'WebSite', name: 'proHub', url: SITE + '/' },
      },
      {
        '@context': 'https://schema.org', '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'proHub 全能在线工具箱', item: SITE + '/' },
          { '@type': 'ListItem', position: 2, name: tool.title, item: SITE + tool.route },
        ],
      },
    ],
  }) + `<body>
<nav><a href="${SITE}/">proHub 全能在线工具箱</a> &gt; ${esc(tool.title)}</nav>
<h1>${esc(tool.title)}</h1>
<p>${esc(tool.desc)}。</p>
<p>「${esc(tool.title)}」是 proHub 免费在线工具箱中的一个工具，打开网页即可使用，无需安装软件、无需注册登录，手机和电脑浏览器都能用。${kw.length ? `常用于${kw.slice(0, 4).map(esc).join('、')}等场景。` : ''}proHub 多数工具在浏览器本地完成处理、不上传文件；需要上传服务器的工具会在页面上明确标注且不保留任何数据。</p>
<h2>${esc(tool.title)}功能要点</h2>
<ul>${features}</ul>
<h2>使用方法</h2>
<ol>
<li>打开本页（${SITE}${tool.route}），进入「${esc(tool.title)}」工具界面。</li>
<li>按页面提示输入或上传需要处理的内容：${esc(tool.desc)}。</li>
<li>查看处理结果，按需复制、下载或保存到手机/电脑。</li>
</ol>
<nav><h2>相关工具</h2><ul>${related.map(toolLink).join('')}</ul>
<p><a href="${SITE}/">查看 proHub 全部 ${tools.length} 个免费在线工具</a></p></nav>
</body></html>`;
}

function notFoundPage() {
  const links = tools.slice(0, 8).map(toolLink).join('');
  return `<!DOCTYPE html>
<html lang="zh-CN"><head>
<meta charset="UTF-8">
<title>页面不存在 - proHub</title>
<meta name="robots" content="noindex, follow">
</head><body>
<h1>页面不存在</h1>
<p>你访问的工具页面不存在，可能已改名或下线。回到 <a href="${SITE}/">proHub 全能在线工具箱</a> 查看全部工具。</p>
<ul>${links}</ul>
</body></html>`;
}

module.exports = function seoPrerender(req, res, next) {
  const ua = req.headers['user-agent'] || '';
  if (!BOT_RE.test(ua) || req.method !== 'GET') return next();
  res.set('Vary', 'User-Agent');
  const path = req.path.length > 1 ? req.path.replace(/\/+$/, '') : req.path;
  if (path === '/admin' || path.startsWith('/admin/')) {
    res.set('X-Robots-Tag', 'noindex, nofollow');
    return res.status(404).type('html').send('<!DOCTYPE html><html><head><meta name="robots" content="noindex, nofollow"><title>Not Found</title></head><body>Not Found</body></html>');
  }
  if (path === '/' || path === '') {
    return res.type('html').send(homePage());
  }
  const index = tools.findIndex((t) => t.route === path);
  if (index >= 0) {
    return res.type('html').send(toolPage(tools[index], index));
  }
  // 不存在的工具路由对爬虫返回真 404，避免 SPA 壳 200 造成软 404、稀释抓取配额
  if (path.startsWith('/tools/')) {
    return res.status(404).type('html').send(notFoundPage());
  }
  return next();
};
