const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');

const parseRoute = require('./routes/parse');
const removeBgRoute = require('./routes/remove-bg');
const wallpapersRoute = require('./routes/wallpapers');
const qrShortenRoute = require('./routes/qr-shorten');
const feedbackRoute = require('./routes/feedback');
const notificationsRoute = require('./routes/notifications');
const shortLink = require('./routes/short-link');
const secretMessage = require('./routes/secret-message');
const pollRoute = require('./routes/poll');
const netToolsRoute = require('./routes/net-tools');
const statsRoute = require('./routes/stats');
const clientErrorsRoute = require('./routes/client-errors');
const syncRoute = require('./routes/sync');
const likesRoute = require('./routes/likes');
const seoPrerender = require('./seo-prerender');
const { isKnownToolRoute } = require('./utils/tool-registry');
const clipboardRealtime = require('./realtime/clipboard');
const { registerClipboardRealtime } = clipboardRealtime;
const { createAdminRouter } = require('./routes/admin');

const app = express();
const videoWorkerUrl = process.env.VIDEO_WORKER_URL || 'http://video-worker:8090';
const uploadDir = process.env.VIDEO_UPLOAD_DIR || path.join(__dirname, 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });
const uploadSessions = new Map();
const uploadChunkLimit = 512 * 1024;
const uploadSizeLimit = 2 * 1024 * 1024 * 1024;
const uploadSessionTtl = 60 * 60 * 1000;

function discardUpload(id, session) {
  uploadSessions.delete(id);
  try { fs.unlinkSync(session.filePath); } catch {}
}

app.post('/video-upload/sessions', express.json({ limit: '1mb' }), (req, res) => {
  const ip = req.headers['cf-connecting-ip'] || req.ip || 'unknown';
  const mine = [...uploadSessions.values()].filter((x) => x.ip === ip).length;
  if (mine >= 2 || uploadSessions.size >= 8) {
    return res.status(429).json({ error: '同时上传的视频过多，请等当前任务完成后再试' });
  }
  const { filename, size, type } = req.body || {};
  if (!filename || !Number.isSafeInteger(size) || size < 1 || size > uploadSizeLimit) return res.status(400).json({ error: '无效的视频文件信息' });
  const id = crypto.randomUUID();
  const filePath = path.join(uploadDir, id + path.extname(filename).toLowerCase());
  fs.closeSync(fs.openSync(filePath, 'w'));
  const chunkCount = Math.ceil(size / uploadChunkLimit);
  const session = { ip, filename, size, type: type || 'video/mp4', filePath, received: 0, chunks: new Set(), pendingChunks: new Set(), uploadedIndices: new Set(), chunkCount };
  session.expiry = setTimeout(() => discardUpload(id, session), uploadSessionTtl);
  session.expiry.unref?.();
  uploadSessions.set(id, session);
  res.status(201).json({ upload_id: id, chunk_size: uploadChunkLimit });
});

app.put('/video-upload/sessions/:id/chunks/:index', (req, res) => {
  const session = uploadSessions.get(req.params.id);
  const index = Number(req.params.index);
  if (!session || !Number.isInteger(index) || index < 0 || index >= session.chunkCount) return res.status(404).json({ error: '上传会话不存在' });
  const start = Number(req.headers['x-chunk-start']);
  const length = Number(req.headers['x-chunk-length']);
  const expectedStart = index * uploadChunkLimit;
  if (!Number.isInteger(start) || !Number.isInteger(length) || start < 0 || length < 1 || length > uploadChunkLimit
    || start !== expectedStart || start + length > session.size || session.chunks.has(index) || session.pendingChunks.has(index)) {
    return res.status(400).json({ error: '分片参数无效' });
  }
  session.pendingChunks.add(index);

  const parts = [];
  let receivedBytes = 0;
  let tooLarge = false;
  req.on('data', chunk => {
    receivedBytes += chunk.length;
    if (receivedBytes <= length) parts.push(chunk);
    else tooLarge = true;
  });
  req.on('end', () => {
    if (tooLarge || receivedBytes !== length) {
      session.pendingChunks.delete(index);
      return res.status(400).json({ error: '分片长度不匹配' });
    }
    const data = Buffer.concat(parts);
    fs.open(session.filePath, 'r+', (openError, fd) => {
      if (openError) {
        session.pendingChunks.delete(index);
        return res.status(500).json({ error: openError.message });
      }
      fs.write(fd, data, 0, data.length, start, (writeError) => {
        fs.close(fd, closeError => {
          session.pendingChunks.delete(index);
          const error = writeError || closeError;
          if (error) return res.status(500).json({ error: error.message });
          if (!session.uploadedIndices.has(index)) {
            session.uploadedIndices.add(index);
            session.chunks.add(index);
            session.received += length;
          }
          res.json({ received: session.received });
        });
      });
    });
  });
  req.on('error', error => { if (!res.headersSent) res.status(400).json({ error: error.message }); });
});

app.post('/video-upload/sessions/:id/complete', express.json({ limit: '1mb' }), async (req, res) => {
  const session = uploadSessions.get(req.params.id);
  if (!session || session.received !== session.size || session.pendingChunks.size > 0 || session.uploadedIndices.size !== session.chunkCount) {
    return res.status(400).json({ error: '视频分片尚未上传完整' });
  }
  const stat = fs.statSync(session.filePath);
  if (stat.size !== session.size) {
    return res.status(400).json({ error: '视频文件大小不一致' });
  }
  const body = JSON.stringify({ filename: session.filename, file_path: session.filePath, tasks: req.body?.tasks || [], options: req.body?.options || {}, whisper_model: req.body?.whisper_model || 'small' });
  const target = new URL(`${videoWorkerUrl}/uploads/complete`);
  const proxyRequest = http.request(target, { method: 'POST', headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } }, workerResponse => {
    res.status(workerResponse.statusCode || 502);
    workerResponse.pipe(res);
    workerResponse.on('end', () => {
        if ((workerResponse.statusCode || 500) < 300) {
          clearTimeout(session.expiry);
          try { fs.unlinkSync(session.filePath); } catch {}
          uploadSessions.delete(req.params.id);
        }
      });
  });
  proxyRequest.on('error', error => res.status(502).json({ error: '视频 Worker 不可用', message: error.message }));
  proxyRequest.write(body);
  proxyRequest.end();
});

app.use('/video-worker/ocr', rateLimit({ windowMs: 60 * 1000, max: 20 }));
app.use('/video-worker/ocr-boxes', rateLimit({ windowMs: 60 * 1000, max: 20 }));
app.use('/video-worker/face-detect', rateLimit({ windowMs: 60 * 1000, max: 30 }));
// Keep multipart uploads and SSE streaming untouched while forwarding them to the local Python worker.
app.use('/video-worker', (req, res) => {
  const target = new URL(`${videoWorkerUrl}${req.originalUrl.replace(/^\/video-worker/, '')}`);
  const transport = target.protocol === 'https:' ? require('https') : http;
  const headers = { ...req.headers, host: target.host };
  const proxyRequest = transport.request(target, {
    method: req.method,
    headers,
  }, proxyResponse => {
    res.status(proxyResponse.statusCode || 502);
    for (const [key, value] of Object.entries(proxyResponse.headers)) {
      if (value !== undefined) res.setHeader(key, value);
    }
    proxyResponse.pipe(res);
  });

  proxyRequest.on('error', error => {
    console.error('[Video Worker Proxy]', error.message);
    if (!res.headersSent) {
      res.status(502).json({ error: '视频 Worker 不可用', message: error.message });
    } else {
      res.destroy(error);
    }
  });

  req.on('aborted', () => proxyRequest.destroy());
  res.on('close', () => {
    if (!res.writableEnded) proxyRequest.destroy();
  });
  req.pipe(proxyRequest);
});
const server = http.createServer(app);
const PORT = process.env.PORT || 3000;
const trustProxy = /^(1|true|yes)$/i.test(String(process.env.TRUST_PROXY || ''));
app.set('trust proxy', trustProxy);

// ---- Security & logging middleware ----
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: false,
}));
app.use(morgan('combined'));

// ---- CORS ----
const TRUSTED_CORS_ORIGINS = new Set(
  String(process.env.TRUSTED_CORS_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
);

app.use(cors({
  origin: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
}));

// 仅当 Origin 精确匹配白名单时才注入 Access-Control-Allow-Credentials
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && TRUSTED_CORS_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  }
  next();
});

// ---- Body parsing ----
app.use(express.json({ limit: '30mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));

// ---- 对外防护：客户端 IP / 重任务并发 / 健康检查 ----
function clientIp(req) {
  return req.headers['cf-connecting-ip'] || req.ip || 'unknown';
}
// 全局 + 单 IP 并发上限，超限返回 429，避免重任务（抠图/视频）拖垮整机
function concurrencyLimit({ global: globalMax, perIp }) {
  let active = 0;
  const byIp = new Map();
  return (req, res, next) => {
    const ip = clientIp(req);
    if (active >= globalMax || (byIp.get(ip) || 0) >= perIp) {
      return res.status(429).json({ ok: false, error: '当前处理任务较多，请稍后再试' });
    }
    active += 1;
    byIp.set(ip, (byIp.get(ip) || 0) + 1);
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      active -= 1;
      byIp.set(ip, Math.max(0, (byIp.get(ip) || 1) - 1));
    };
    res.on('finish', release);
    res.on('close', release);
    return next();
  };
}
async function probe(url, timeoutMs = 3000) {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const r = await fetch(url, { signal: ctrl.signal });
    clearTimeout(timer);
    return r.ok || r.status < 500;
  } catch { return false; }
}
app.get('/api/health', async (req, res) => {
  const rembgUrl = process.env.REMBG_URL || 'http://rembg:7000';
  const [rembg, worker] = await Promise.all([
    probe(`${rembgUrl}/`),
    probe(`${videoWorkerUrl}/health`),
  ]);
  res.json({
    ok: rembg && worker,
    services: { prohub: true, rembg, videoWorker: worker },
    uptimeSec: Math.floor(process.uptime()),
    time: new Date().toISOString(),
  });
});

// ---- API 限流（内存滑动窗口，按客户端 IP）----
// 站点在 Cloudflare Tunnel 后，优先取 CF-Connecting-IP；直连时回退 req.ip
function rateLimit({ windowMs, max }) {
  const hits = new Map();
  return (req, res, next) => {
    const ip = clientIp(req);
    const now = Date.now();
    const list = (hits.get(ip) || []).filter((t) => now - t < windowMs);
    if (list.length >= max) {
      return res.status(429).json({ ok: false, error: '请求太频繁，请稍后再试' });
    }
    list.push(now);
    hits.set(ip, list);
    if (hits.size > 10000) hits.clear();
    return next();
  };
}
app.use('/api/parse', rateLimit({ windowMs: 60 * 1000, max: 30 }));
app.use('/api/feedback', rateLimit({ windowMs: 10 * 60 * 1000, max: 5 }));
app.use('/api/short', rateLimit({ windowMs: 60 * 1000, max: 20 }));
app.use('/api/secret', rateLimit({ windowMs: 60 * 1000, max: 30 }));
app.use('/api/secret/:id/admin', rateLimit({ windowMs: 10 * 60 * 1000, max: 10 }));
app.use('/api/poll', rateLimit({ windowMs: 60 * 1000, max: 120 }));
app.use('/api/poll/:id/admin', rateLimit({ windowMs: 10 * 60 * 1000, max: 10 }));
app.use('/api/short/:id/admin', rateLimit({ windowMs: 10 * 60 * 1000, max: 10 }));
app.use('/api/dns', rateLimit({ windowMs: 60 * 1000, max: 30 }));
app.use('/api/ip-info', rateLimit({ windowMs: 60 * 1000, max: 30 }));
app.use('/api/admin/notifications/login', rateLimit({ windowMs: 10 * 60 * 1000, max: 10 }));
app.use('/api/remove-bg', rateLimit({ windowMs: 60 * 1000, max: 20 }));
app.use('/api/replace-bg', rateLimit({ windowMs: 60 * 1000, max: 20 }));
// 抠图吃 CPU：全局同时最多 2 个、单 IP 1 个
app.use('/api/remove-bg', concurrencyLimit({ global: 2, perIp: 1 }));
app.use('/api/replace-bg', concurrencyLimit({ global: 2, perIp: 1 }));

// ---- API routes ----
app.use('/api', parseRoute);
app.use('/api', removeBgRoute);
app.use('/api', wallpapersRoute);
app.use('/api', qrShortenRoute);
app.use('/api', feedbackRoute);
app.use('/api', notificationsRoute);
app.use('/api', shortLink.router);
app.use('/api', secretMessage.router);
app.use('/api', pollRoute.router);
app.use('/api/stats/hit', rateLimit({ windowMs: 60 * 1000, max: 60 }));
app.use('/api', statsRoute.router);
app.use('/api/client-errors', rateLimit({ windowMs: 60 * 1000, max: 30 }));
app.use('/api', clientErrorsRoute.router);
app.use('/api/sync', rateLimit({ windowMs: 60 * 1000, max: 30 }));
app.use('/api', syncRoute);
app.use('/api/likes', rateLimit({ windowMs: 60 * 1000, max: 30 }));
app.use('/api', likesRoute);
app.use('/api/admin/login', rateLimit({ windowMs: 10 * 60 * 1000, max: 20 }));
app.use('/api', createAdminRouter({ stats: statsRoute, shortLink, secret: secretMessage, poll: pollRoute, clipboard: clipboardRealtime }));
app.use('/api', netToolsRoute);
app.get('/s/:id', shortLink.redirectHandler);
app.use('/api/clipboard/room/session', rateLimit({ windowMs: 60 * 1000, max: 30 }));
app.use('/api/clipboard/event', rateLimit({ windowMs: 60 * 1000, max: 180 }));
app.use('/api/clipboard/upload', rateLimit({ windowMs: 60 * 1000, max: 30 }));
registerClipboardRealtime(app, server);

// ---- Static files (production frontend build) ----
const publicDir = path.join(__dirname, 'public');
app.use(seoPrerender);
app.use(express.static(publicDir, {
  setHeaders(res, filePath) {
    // index.html 不缓存：部署后旧 index 指向已删除的 chunk 会白屏
    if (filePath.endsWith('index.html')) res.setHeader('Cache-Control', 'no-cache');
    // Service Worker 必须每次校验，否则新版提示永远触发不了
    else if (filePath.endsWith('sw.js')) res.setHeader('Cache-Control', 'no-cache');
    // manifest 变化极少：短缓存 1 小时 + 过期后可用旧值后台刷新，
    // 免得每访都验证（性能审计 P2）；真改了 manifest 最迟 1 小时生效
    else if (filePath.endsWith('.webmanifest')) res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
    // 带哈希的 assets 可长缓存
    else if (filePath.includes('/assets/')) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    // 版本化壁纸变体（wallpaper-v2-1920.webp 等）：文件名即版本，换图升版本号，
    // immutable 长缓存，免得 4 小时后回访重新下载（性能审计 P0-1）
    else if (/wallpaper-v\d+-\d+\.(webp|jpg)$/.test(filePath)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  },
}));

// ---- SPA fallback ----
app.get(/^(?!\/api).*/, (req, res) => {
  // 静态资源缺失必须真 404，返回 index.html 冒充 JS 会让浏览器解析失败白屏
  if (req.path.startsWith('/assets/') || /\.[a-z0-9]+$/i.test(req.path)) {
    return res.status(404).send('Not Found');
  }
  res.setHeader('Cache-Control', 'no-cache');
  // /admin 独立轻应用：下发后台 manifest/图标/标题，添加到主屏幕得到管理后台图标直达后台，
  // 与主站 manifest 互不串。只改页面头引用，不缓存后台数据。
  if (req.path === '/admin' || req.path.startsWith('/admin/')) {
    try {
      const html = fs.readFileSync(path.join(publicDir, 'index.html'), 'utf8')
        .replace('/manifest.webmanifest', '/admin-manifest.webmanifest')
        .replace('/apple-touch-icon.png', '/admin-apple-touch-icon.png')
        .replace('content="proHub"', 'content="proHub管理"')
        .replace('<meta name="theme-color" content="#007aff" />', '<meta name="theme-color" content="#0f172a" />')
        .replace('<title>proHub - 全能在线工具箱</title>', '<title>proHub 管理后台</title>');
      return res.type('html').send(html);
    } catch { /* 读不到就回退普通 index */ }
  }
  // 不存在的 /tools/<slug> 返回真 404 状态码但仍下发 SPA 壳：站内 404 页照常渲染，
  // 搜索引擎不再把空壳当软 404 收录（爬虫另有 seo-prerender 的真 404 页）。
  if (!isKnownToolRoute(req.path)) res.status(404);
  res.sendFile(path.join(publicDir, 'index.html'));
});

// ---- Global error handler ----
app.use((err, req, res, _next) => {
  console.error('[Server Error]', err.message);
  res.status(500).json({ error: '服务器内部错误', message: err.message });
});

server.listen(PORT, () => {
  console.log(`🚀 proHub server running on http://localhost:${PORT}`);
});
