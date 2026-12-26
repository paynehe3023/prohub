const axios = require('axios');
const dns = require('dns').promises;
const net = require('net');
const cheerio = require('cheerio');
const { parseDouyin } = require('../parsers/douyin');
const watermarkUtils = require('../utils/watermark');
const {
  isWatermarkedImageUrl,
  isWatermarkedVideoUrl,
  pickNoWatermark,
  allNoWatermark,
} = watermarkUtils;
const sharp = require('sharp');



// ==================== 浏览器 UA 池 ====================
const UA_POOL = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
];
const MOBILE_UA = UA_POOL[2];
const DESKTOP_UA = UA_POOL[0]; // 小红书用桌面 UA 以获取原始无水印图（nd_dft），移动 UA 会返回 h5_1080 缩略图

function randomUA() { return UA_POOL[Math.floor(Math.random() * UA_POOL.length)]; }

// ==================== 平台识别（含短链） ====================
function detectPlatform(url) {
  if (/xhslink\.(com|cn)|xiaohongshu\.com|www\.xhs\.link/i.test(url)) return 'xiaohongshu';

  if (/weibo\.com|weibo\.cn|t\.cn/i.test(url)) return 'weibo';

  if (/douyin\.com|iesdouyin\.com|v\.douyin\.com/i.test(url)) return 'douyin';
  return 'unknown';
}

// ==================== HTTP 请求 ====================
const PLATFORM_COOKIES = {
  weibo: 'SUB=_2AkMR; SUBP=0033WrSXqPxfM;',
  xiaohongshu: 'xsecappid=xhs-pc-web; webId=abc123;',
  douyin: 'msToken=; ttwid=;',
};


// ==================== SSRF 防护 ====================
// 解析接口会抓取用户提交的任意 URL，必须拒绝内网/本机地址（含 DNS 解析结果与重定向目标），
// 否则可被用来探测服务器所在内网。isPrivateIp 定义在下方，函数声明提升可直接调用。
function isBlockedHostname(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/\.$/, '');
  return !host || host === 'localhost' || host.endsWith('.localhost')
    || host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.home.arpa');
}
async function assertPublicUrl(value) {
  let parsed;
  try { parsed = new URL(value); } catch { throw new Error('INVALID_URL'); }
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('INVALID_URL');
  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, '');
  if (isBlockedHostname(hostname)) throw new Error('URL_NOT_ALLOWED');
  const addresses = net.isIP(hostname)
    ? [hostname]
    : await dns.lookup(hostname, { all: true }).then(items => items.map(item => item.address)).catch(() => []);
  if (!addresses.length || addresses.some(isPrivateIp)) throw new Error('URL_NOT_ALLOWED');
  return parsed.toString();
}
// axios 重定向回调是同步的，只能校验字面主机名/IP；初始 URL 已做完整 DNS 校验
function assertPublicRedirect(options) {
  const hostname = String(options.hostname || '').toLowerCase().replace(/\.$/, '');
  if (isBlockedHostname(hostname) || (net.isIP(hostname) && isPrivateIp(hostname))) {
    throw new Error('URL_NOT_ALLOWED');
  }
}

async function fetchPage(url, opts = {}) {
  const platform = detectPlatform(url);
  // 小红书桌面 UA 现会被重定向到登录墙拿不到笔记数据，改用移动 UA；
  // 移动端返回的 h5_1080 图由 parseXiaohongshu 转 nd_dft 无水印原图
  const ua = opts.ua || (platform === 'xiaohongshu' || opts.mobile ? MOBILE_UA : randomUA());
  const cookie = PLATFORM_COOKIES[platform] || '';
  const referer = opts.referer || {
    xiaohongshu: 'https://www.xiaohongshu.com/',
    weibo: 'https://weibo.com/',
  }[platform] || 'https://www.google.com/';

  await assertPublicUrl(url);
  console.log(`[Fetch] ${url.slice(0, 80)} | Platform: ${platform}`);

  const res = await axios.get(url, {
    beforeRedirect: assertPublicRedirect,
    headers: {
      'User-Agent': ua,
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'Accept-Encoding': 'gzip, deflate, br',
      'Referer': referer,
      'Cookie': cookie,
      'Cache-Control': 'no-cache',
      'Sec-Fetch-Dest': 'document',
      'Sec-Fetch-Mode': 'navigate',
      'Sec-Fetch-Site': 'cross-site',
    },
    timeout: 15000,
    maxRedirects: 8,
    responseType: 'text',
    validateStatus: s => s < 500,
  });

  const finalUrl = res.request?.res?.responseUrl || res.request?.path || url;
  return { html: res.data, url: finalUrl };
}

// ==================== 辅助: meta 标签取值 ====================
function metaContent($, selector) {
  return $(selector).attr('content')?.trim() || '';
}

// ==================== 小红书解析 ====================
// 小红书图片 URL 带签名哈希，改后缀（如 !h5_1080jpg -> !nd_dftjpg）会 403，
// 必须保留原始签名链接；h5_1080 本身无可见水印（水印是独立 scene）
function xhsToNdDft(url) {
  return String(url || '');
}

function parseXiaohongshu(html) {
  const $ = cheerio.load(html);
  const media = [];
  let title = '', description = '', author = '';

  // 策略1: __INITIAL_STATE__
  const initState = extractScriptJSON(html, 'window.__INITIAL_STATE__');
  if (initState) {
    try {
      // 注意：|| 优先级高于 ? :，必须显式分组，否则会触发 "Cannot read properties of undefined (reading 'noteDetailMap')"
      let noteDetail;
      if (initState?.noteData?.data?.noteData) {
        noteDetail = initState.noteData.data.noteData;
      } else if (initState.note?.noteDetailMap) {
        const mapValues = Object.values(initState.note.noteDetailMap);
        noteDetail = mapValues[0]?.note;
      } else if (initState.noteData?.noteData) {
        // 另一种常见结构：noteData.noteData
        noteDetail = initState.noteData.noteData;
      } else if (initState.note?.noteDetail) {
        // 直接 noteDetail 对象
        noteDetail = initState.note.noteDetail;
      } else if (initState.currentNoteId && initState.note?.noteDetailMap?.[initState.currentNoteId]) {
        // 通过 currentNoteId 索引
        noteDetail = initState.note.noteDetailMap[initState.currentNoteId].note;
      }

      // 递归兜底
      if (!noteDetail) {
        function find(obj) {
          if (!obj || typeof obj !== 'object') return null;
          if (obj.imageList || obj.image_list) return obj;
          for (const [k, v] of Object.entries(obj)) {
            if (typeof v === 'object' && v !== null) {
              const r = find(v);
              if (r) return r;
            }
          }
          return null;
        }
        noteDetail = find(initState);
      }

      if (noteDetail) {
        title = noteDetail.title || noteDetail.displayTitle || '';
        description = noteDetail.desc || noteDetail.description || '';
        author = noteDetail.user?.nickname || noteDetail.user?.nickName || '';

        const imageList = noteDetail.imageList || noteDetail.image_list || [];
        for (const img of imageList) {
          const rawCandidates = [
            img.urlDefault,
            img.url_default,
            img.noWatermarkDefault,
            img.no_watermark_default,
            img.url,
            img.noWatermarkUrl,
            img.no_watermark_url,
            img.urlPre,
            img.url_pre,
            // infoList 包含不同画质版本，优先取 imageScene 含 DFT 且不含 WM 的
            ...(img.infoList?.filter((i) => /DFT/i.test(i.imageScene || '') && !/WM/i.test(i.imageScene || '')).map((i) => i.url) || []),
            ...(img.infoList?.filter((i) => /nd_dft/i.test(i.url || '')).map((i) => i.url) || []),
            ...(img.infoList?.map((i) => i.url) || []),
            ...(img.info_list?.map((i) => i.url) || []),
          ].filter(Boolean);

          // h5_1080 签名图带「小红书」居中水印；真正的无水印图在 sns-img CDN：
          // https://sns-img-qc.xhscdn.com/{fileId}!nd_dft_wlteh_webp_3（fileId 为路径末段）
          const noWatermarkCandidates = rawCandidates
            .map((u) => {
              try {
                const parts = new URL(String(u).startsWith('http') ? String(u) : `https:${u}`).pathname.split('/').filter(Boolean);
                // 去掉签名段：/{yyyymmddHHMM}/{hash}/[notes_pre_post/]{fileId}!h5_1080jpg
                const rest = /^\d{12}$/.test(parts[0] || '') && /^[0-9a-f]{32}$/i.test(parts[1] || '')
                  ? parts.slice(2) : parts;
                if (!rest.length) return '';
                const key = rest.join('/').split('!')[0];
                return /^[0-9a-zA-Z/_-]{20,}$/.test(key)
                  ? `https://sns-img-qc.xhscdn.com/${key}!nd_dft_wlteh_webp_3` : '';
              } catch { return ''; }
            })
            .filter(Boolean);
          const strippedCandidates = [
            ...noWatermarkCandidates,
            ...rawCandidates.map((u) => String(u).replace(/\?.*$/, '')),
          ];

          // 优先取显式无水印/原始版本（nd_dft、WB_DFT、noWatermark 关键词），再退回 pickNoWatermark
          const preferred = strippedCandidates.find((u) =>
            /nd_dft|WB_DFT|no_?watermark/i.test(u) && !isWatermarkedImageUrl(u)
          );
          const imgUrl = preferred || pickNoWatermark(strippedCandidates, 'image');
          if (imgUrl && !imgUrl.includes('avatar')) {
            media.push({ type: 'image', url: imgUrl, thumb: rawCandidates[0] ? `${rawCandidates[0].split('?')[0]}?imageView2/1/w/400` : `${imgUrl}?imageView2/1/w/400` });
          }
        }

        const video = noteDetail.video;
        if (video) {
          const videoCandidates = [
            video.originVideoUrl,
            video.origin_video_url,
            video.media?.stream?.h264?.[0]?.masterUrl,
            video.media?.stream?.h265?.[0]?.masterUrl,
            video.media?.stream?.h264?.map?.((s) => s?.masterUrl),
            video.media?.stream?.h265?.map?.((s) => s?.masterUrl),
            video.media?.video?.url,
            video.media?.video?.url_list?.[0],
            video.video_url,
            video.videoUrl,
            video.consumer?.originVideoKey,
            video.consumer?.origin_video_key,
            video.m3u8_url,
            video.url,
          ].flat(2).filter(Boolean);
          const vUrl = pickNoWatermark(videoCandidates, 'video');
          if (vUrl) {
            media.push({ type: 'video', url: vUrl, thumb: video.image?.firstFrameFileid || video.cover?.urlDefault || video.cover?.url || video.firstFrameFileid || '' });
          }
        }
      }
    } catch (e) { console.log('[XHS] INIT_STATE error:', e.message); }
  }

  // 策略2: OG 标签
  if (!title) title = metaContent($, 'meta[property="og:title"]');
  if (!description) description = metaContent($, 'meta[property="og:description"]') || metaContent($, 'meta[name="description"]');

  // 策略 2.5: 从 meta[property="og:image"] 提取封面图
  if (media.length === 0) {
    const ogImg = metaContent($, 'meta[property="og:image"]');
    // picasso-static/fe-platform 是站点占位图（登录墙/通用封面），不是笔记图片
    if (ogImg && !/picasso-static|fe-platform/.test(ogImg)) {
      const clean = xhsToNdDft(ogImg.replace(/\?.*$/, ''));
      if (!isWatermarkedImageUrl(clean)) {
        media.push({ type: 'image', url: clean, thumb: ogImg });
      }
    }
  }

  // 策略 2.6: 从 link[rel="preload"][as="image"] 提取图片
  if (media.length === 0) {
    $('link[rel="preload"][as="image"]').each((_, el) => {
      const href = $(el).attr('href') || '';
      if (href && (href.includes('xhscdn') || href.includes('sns-img') || href.includes('sns-webpic'))) {
        const clean = xhsToNdDft(href.replace(/\?.*$/, ''));
        if (!isWatermarkedImageUrl(clean)) {
          media.push({ type: 'image', url: clean, thumb: href });
        }
      }
    });
  }

  // 策略3: 从 img 找 xhscdn/sns 图片（仅当策略1失败时）
  // 过滤掉头像：排除 /avatar/、尺寸 < 100px 的图片
  if (media.length === 0) {
    // 策略3.1: 从 picture > source 标签的 srcset 提取
    $('picture source[srcset]').each((_, el) => {
      const srcset = $(el).attr('srcset') || '';
      if (srcset && (srcset.includes('xhscdn') || srcset.includes('sns-img') || srcset.includes('sns-webpic'))) {
        const firstUrl = srcset.split(',')[0]?.trim().split(' ')[0] || '';
        if (firstUrl) {
          const clean = xhsToNdDft(firstUrl.replace(/\?.*$/, ''));
          if (!isWatermarkedImageUrl(clean)) {
            media.push({ type: 'image', url: clean, thumb: firstUrl });
          }
        }
      }
    });
  }
  if (media.length === 0) {
    // 策略3.2: 从 img 标签提取（扩展 ci.xiaohongshu.com 域名）
    $('img').each((_, el) => {
      const src = $(el).attr('src') || $(el).attr('data-src') || '';
      if (src && (src.includes('xhscdn') || src.includes('sns-img') || src.includes('sns-webpic') || src.includes('ci.xiaohongshu.com'))) {
        // 排除头像
        if (src.includes('avatar') || src.includes('/avatar/')) return;
        const clean = xhsToNdDft(src.replace(/\?.*$/, ''));
        if (!isWatermarkedImageUrl(clean)) {
          media.push({ type: 'image', url: clean, thumb: src });
        }
      }
    });
  }

  // 构建 images 数组（前端需要此字段渲染预览）
  const images = media.filter(m => m.type === 'image').map(m => m.url);
  const videoUrls = media.filter(m => m.type === 'video').map(m => m.url);
  const cover = media.find(m => m.type === 'video')?.thumb || images[0] || '';
  const type = videoUrls.length > 0 ? 'video' : (images.length > 0 ? 'image' : 'text');
  // 空数组视为 true，避免"只有图片没有视频"时被 allNoWatermark([], 'video')=false 误判
  const noWatermark =
    (images.length > 0 ? allNoWatermark(images, 'image') : true) &&
    (videoUrls.length > 0 ? allNoWatermark(videoUrls, 'video') : true);

  return { title, description, author, media, images, cover, video: videoUrls[0] || '', type, noWatermark };
}

// ==================== 微博解析 ====================

/**
 * 从微博 URL 中提取微博 ID (mid)
 * 支持格式:
 *   https://weibo.com/5230190006/5325419545888627  → uid=5230190006, mid=5325419545888627
 *   https://m.weibo.cn/detail/5325419545888627       → mid=5325419545888627
 *   https://weibo.com/5230190006/OxAbCdEfG          → 需要解码短码
 *   https://m.weibo.cn/status/5325419545888627       → mid=5325419545888627
 */
function extractWeiboId(url) {
  // 数字 mid（最常见格式）
  const numMatch = url.match(/weibo\.(?:com|cn)\/\d+\/(\d{10,20})/i)
    || url.match(/m\.weibo\.cn\/(?:detail|status)\/(\d{10,20})/i)
    || url.match(/weibo\.com\/\d+\/(\d{10,20})/i);
  if (numMatch) return { mid: numMatch[1] };

  // 短码 (如 OxAbCdEfG) — 需要 base62 解码
  const shortMatch = url.match(/weibo\.com\/\d+\/([A-Za-z0-9]{6,10})(?:\?|$|\/)/i);
  if (shortMatch) {
    const mid = base62Decode(shortMatch[1]);
    if (mid) return { mid };
  }

  return null;
}

/** 微博短码 base62 → 数字 mid */
function base62Decode(str) {
  const table = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let result = BigInt(0);
  for (let i = 0; i < str.length; i++) {
    const idx = table.indexOf(str[i]);
    if (idx === -1) return null;
    result = result * BigInt(62) + BigInt(idx);
  }
  return result.toString();
}

/**
 * 调用微博移动端 API 获取微博详情
 * API: GET https://m.weibo.cn/statuses/show?id={mid}
 * 返回 JSON，无需cookie
 */
async function fetchWeiboItemInfo(mid) {
  const apiUrl = `https://m.weibo.cn/statuses/show?id=${mid}`;

  console.log(`[WB] Calling API: mid=${mid}`);

  const res = await axios.get(apiUrl, {
    headers: {
      'User-Agent': MOBILE_UA,
      'Accept': 'application/json, text/plain, */*',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'Referer': 'https://m.weibo.cn/',
      'Origin': 'https://m.weibo.cn',
      'X-Requested-With': 'XMLHttpRequest',
      'Sec-Fetch-Dest': 'empty',
      'Sec-Fetch-Mode': 'cors',
      'Sec-Fetch-Site': 'same-origin',
    },
    timeout: 15000,
    responseType: 'json',
  });

  return res.data;
}

/**
 * 解析微博 API 返回的 JSON
 */
function parseWeiboItemInfo(data) {
  // m.weibo.cn API 返回 data.data
  const status = data?.data || data;
  const hasMediaPayload = status && (
    status.pics
    || status.pic_ids
    || status.pic_infos
    || status.picInfo
    || status.original_pic
    || status.page_info
    || status.retweeted_status
  );
  if (!status || (!status.text && !status.text_raw && !hasMediaPayload)) return null;

  // 纯文本：去除 HTML 标签
  const rawText = status.text_raw || status.text || '';
  const title = rawText.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
  const author = status.user?.screen_name || '';

  const media = [];
  let cover = '';
  let videoUrl = '';
  const pageInfo = status.page_info || status.pageInfo || {};
  const images = collectWeiboImageUrls(status, pageInfo.type !== 'video');
  for (const imageUrl of images) {
    media.push({ type: 'image', url: imageUrl, thumb: imageUrl });
  }

  // --- 视频 ---
  if (pageInfo && pageInfo.type === 'video') {
    const mediaInfo = pageInfo.media_info || pageInfo.mediaInfo || {};
    // 优先无水印码流：swift_mp4_url / video_sources 中无 wm 标记的地址 / mp4_720p_mp4
    const videoSources = collectWeiboVideoUrls(mediaInfo.video_sources);
    const sourceCandidates = [
      mediaInfo.swift_mp4_url,
      ...videoSources,
      mediaInfo.mp4_720p_mp4,
      mediaInfo.mp4_hd_url,
      mediaInfo.stream_url_hd,
      mediaInfo.stream_url,
      mediaInfo.mp4_sd_url,
      mediaInfo.url,
    ].filter(Boolean).map((u) => normalizeWeiboVideoUrl(u));
    const uniqueUrls = Array.from(new Set(sourceCandidates));
    // 无水印优先：URL 含 /wm/ 或 watermark 的排后
    videoUrl = uniqueUrls.find((u) => !isWatermarkedWeiboUrl(u)) || uniqueUrls[0] || '';
    cover = pageInfo.page_pic?.url || pageInfo.page_pic || status.original_pic || '';
    if (videoUrl) {
      media.push({ type: 'video', url: videoUrl, thumb: cover });
    }
  }
  // --- 转发的微博 ---
  let retweetedTitle = '';
  const retweeted = status.retweeted_status;
  if (retweeted) {
    retweetedTitle = (retweeted.text_raw || retweeted.text || '')
      .replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
    const retweetedImages = collectWeiboImageUrls(retweeted, true);
    for (const imageUrl of retweetedImages) {
      if (!images.includes(imageUrl)) {
        images.push(imageUrl);
        media.push({ type: 'image', url: imageUrl, thumb: imageUrl });
      }
    }
  }

  const description = retweetedTitle
    ? `${title}\n\n//@${retweeted.user?.screen_name || ''}: ${retweetedTitle}`
    : title;

  const noWatermark =
    allNoWatermark(images, 'image') &&
    (videoUrl ? !isWatermarkedVideoUrl(videoUrl) : true);

  return {
    title,
    description,
    author,
    cover,
    video: videoUrl,
    images,
    type: videoUrl ? 'video' : (images.length > 0 ? 'image' : 'text'),
    media,
    noWatermark,
  };
}

function collectWeiboImageUrls(status, includeOriginalPic) {
  const imageUrls = [];
  const seen = new Set();
  const sources = [status, status?.mblog, status?.status].filter((value) => value && typeof value === 'object');

  for (const source of sources) {
    const infoMap = {};
    for (const key of ['pic_infos', 'picInfos', 'pic_info', 'picInfo']) {
      if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
        Object.assign(infoMap, source[key]);
      }
    }

    const entries = [];
    for (const key of ['pics', 'pic_ids', 'picIds']) {
      const value = source[key];
      if (Array.isArray(value)) {
        value.forEach((pic, index) => entries.push({ key: String(index), pic }));
      } else if (value && typeof value === 'object') {
        Object.entries(value).forEach(([entryKey, pic]) => entries.push({ key: entryKey, pic }));
      }
    }
    Object.entries(infoMap).forEach(([key, pic]) => entries.push({ key, pic }));

    const handled = new Set();
    for (const entry of entries) {
      const pid = getWeiboPicId(entry.pic, entry.key);
      const info = (pid && infoMap[pid]) || {};
      const candidates = [
        getWeiboMediaUrl(info.original),
        getWeiboMediaUrl(info.largest),
        getWeiboMediaUrl(info.large),
        getWeiboMediaUrl(info.mw2000),
        getWeiboMediaUrl(entry.pic?.original),
        getWeiboMediaUrl(entry.pic?.largest),
        getWeiboMediaUrl(entry.pic?.large),
        getWeiboMediaUrl(entry.pic?.mw2000),
        getWeiboMediaUrl(entry.pic),
        getWeiboMediaUrl(entry.pic?.thumbnail_pic),
        getWeiboMediaUrl(entry.pic?.bmiddle),
        getWeiboMediaUrl(entry.pic?.thumbnail),
        typeof entry.pic === 'string' ? entry.pic : '',
      ];
      const referenceUrl = candidates.find((candidate) => /^https?:\/\//i.test(String(candidate || '')));
      if (pid && !referenceUrl && /^[\w-]+(?:\.[a-z0-9]+)?$/i.test(pid)) {
        candidates.push(`https://wx1.sinaimg.cn/large/${pid}${/\.[a-z0-9]+$/i.test(pid) ? '' : '.jpg'}`);
      }

      const normalizedCandidates = candidates.map(normalizeWeiboImageUrl).filter(Boolean);
      const imageUrl = normalizedCandidates.find((candidate) => !isWatermarkedWeiboImageUrl(candidate))
        || normalizedCandidates.find((candidate) => !isWatermarkedWeiboUrl(candidate))
        || normalizedCandidates[0]
        || '';
      if (imageUrl && !handled.has(pid || imageUrl)) {
        handled.add(pid || imageUrl);
        if (!seen.has(imageUrl)) {
          seen.add(imageUrl);
          imageUrls.push(imageUrl);
        }
      }
    }

    if (includeOriginalPic) {
      const originalPic = normalizeWeiboImageUrl(source.original_pic || source.originalPic || '');
      if (originalPic && !seen.has(originalPic)) {
        seen.add(originalPic);
        imageUrls.push(originalPic);
      }
    }
  }

  return imageUrls;
}

function getWeiboPicId(pic, fallback) {
  if (typeof pic === 'string') return pic;
  return String(pic?.pid || pic?.pic_id || pic?.picId || pic?.id || fallback || '');
}

function getWeiboMediaUrl(value) {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object') return '';
  return value.url || value.src || value.uri || value.contentUrl || '';
}

function normalizeWeiboImageUrl(value) {
  let imageUrl = String(value || '').trim();
  if (!imageUrl) return '';
  if (imageUrl.startsWith('//')) imageUrl = `https:${imageUrl}`;
  if (!/^https?:\/\//i.test(imageUrl)) return '';
  try {
    const parsed = new URL(imageUrl);
    parsed.hash = '';
    if (/sinaimg\.cn$/i.test(parsed.hostname)) parsed.search = '';
    return parsed.toString();
  } catch {
    return imageUrl;
  }
}

/**
 * 微博主解析入口
 */
function collectWeiboVideoUrls(value) {
  if (!value) return [];
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap((item) => collectWeiboVideoUrls(item));
  if (typeof value !== 'object') return [];

  const urls = [
    value.url,
    value.url_1080p,
    value.url_720p,
    value.quality_url,
    value.mp4_url,
    value.mp4_hd_url,
    value.mp4_720p_mp4,
    value.swift_mp4_url,
  ].filter(Boolean);

  for (const [key, nested] of Object.entries(value)) {
    if (!urls.includes(nested) && (Array.isArray(nested) || (nested && typeof nested === 'object'))) {
      urls.push(...collectWeiboVideoUrls(nested));
    }
  }
  return urls;
}

/**
 * 微博视频 URL 归一化：确保 https、补齐域名、清理空白与非法字符
 */
function normalizeWeiboVideoUrl(value) {
  let url = String(value || '').trim();
  if (!url) return '';
  if (url.startsWith('//')) url = 'https:' + url;
  if (!/^https?:\/\//i.test(url)) return '';
  try {
    const parsed = new URL(url);
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return url;
  }
}

/**
 * 判断是否是水印版本微博视频 URL
 * 现直接委托给统一的视频水印判断（utils/watermark.js）。
 */
function isWatermarkedWeiboUrl(url) { return isWatermarkedVideoUrl(url); }

async function parseWeibo(url) {
  console.log(`[WB] Parsing: ${url.slice(0, 80)}`);

  // 1. 提取 ID
  const idInfo = extractWeiboId(url);
  if (!idInfo) {
    console.log('[WB] Could not extract Weibo ID from URL');
    return { title: '微博', description: '无法从链接中提取微博ID', author: '', cover: '', video: '', images: [], type: 'unknown', media: [], noWatermark: false };
  }

  console.log(`[WB] Extracted mid: ${idInfo.mid}`);

  // 2. 调用移动端 API
  try {
    const apiData = await fetchWeiboItemInfo(idInfo.mid);
    const result = parseWeiboItemInfo(apiData);
    if (result) return result;
  } catch (e) {
    console.log('[WB] API call failed:', e.message);
  }

  // 3. fallback: 尝试 PC 端 Ajax API
  try {
    const pcUrl = `https://weibo.com/ajax/statuses/show?id=${idInfo.mid}`;
    console.log(`[WB] Trying PC API: ${pcUrl.slice(0, 60)}...`);
    const res = await axios.get(pcUrl, {
      headers: {
        'User-Agent': MOBILE_UA,
        'Accept': 'application/json, text/plain, */*',
        'Referer': 'https://weibo.com/',
        'Cookie': 'SUB=_2AkMR; SUBP=0033WrSXqPxfM;',
      },
      timeout: 10000,
      responseType: 'json',
    });
    const result = parseWeiboItemInfo(res.data);
    if (result) return result;
  } catch (e) {
    console.log('[WB] PC API also failed:', e.message);
  }

  return {
    title: '微博',
    description: '获取内容失败，微博可能限制了访问。请确认链接无误后重试。',
    author: '',
    cover: '',
    video: '',
    images: [],
    type: 'unknown',
    media: [],
  };
}

// ==================== 通用解析 ====================
function parseGeneric(html) {
  const $ = cheerio.load(html);
  const media = [];
  let title = '', description = '', author = '';

  // JSON-LD
  const jsonLd = extractScriptJSON(html, 'application/ld+json', 'type');
  if (jsonLd) {
    title = jsonLd.headline || jsonLd.name || '';
    description = jsonLd.description || '';
    author = jsonLd.author?.name || '';
    if (jsonLd.image) {
      const imgs = Array.isArray(jsonLd.image) ? jsonLd.image : [jsonLd.image];
      for (const img of imgs) {
        const u = typeof img === 'string' ? img : img.url || img.contentUrl || '';
        if (u && !isWatermarkedImageUrl(u)) media.push({ type: 'image', url: u, thumb: u });
      }
    }
  }

  // OG
  if (!title) title = metaContent($, 'meta[property="og:title"]') || $('title').text().trim();
  if (!description) description = metaContent($, 'meta[property="og:description"]') || metaContent($, 'meta[name="description"]');

  // OG image
  if (media.length === 0) {
    const ogImg = metaContent($, 'meta[property="og:image"]');
    if (ogImg && !isWatermarkedImageUrl(ogImg)) media.push({ type: 'image', url: ogImg, thumb: ogImg });
  }

  // OG video
  const ogVideo = metaContent($, 'meta[property="og:video"]') || metaContent($, 'meta[property="og:video:url"]');
  if (ogVideo && !isWatermarkedVideoUrl(ogVideo)) media.push({ type: 'video', url: ogVideo, thumb: '' });

  // video 标签
  if (media.length === 0) {
    const v = $('video').first();
    if (v.length) {
      const src = v.attr('src') || v.find('source').attr('src') || '';
      if (src && !isWatermarkedVideoUrl(src)) media.push({ type: 'video', url: src, thumb: v.attr('poster') || '' });
    }
  }

  // fallback 图片
  if (media.length === 0) {
    $('img[src]').each((_, el) => {
      if (media.length >= 5) return false;
      const src = $(el).attr('src');
      if (src && !src.includes('data:') && !src.includes('icon') && !src.includes('logo')
        && !src.includes('avatar') && !src.includes('pixel') && !isWatermarkedImageUrl(src)) {
        media.push({ type: 'image', url: src, thumb: src });
      }
    });
  }

  const images = media.filter((m) => m.type === 'image').map((m) => m.url);
  const videoUrls = media.filter((m) => m.type === 'video').map((m) => m.url);
  const cover = media.find((m) => m.type === 'image')?.url || '';
  const type = videoUrls.length ? 'video' : (images.length ? 'image' : 'text');
  const noWatermark = allNoWatermark(images, 'image') && allNoWatermark(videoUrls, 'video');
  return {
    title,
    description,
    author,
    cover,
    video: videoUrls[0] || '',
    images,
    type,
    media,
    noWatermark,
  };
}

// ==================== 辅助函数 ====================

// 无水印 URL 检测/择优：定义集中在 ../utils/watermark.js，此处再保留一层兼容别名：
//   isWatermarkedWeiboUrl        -> 微博视频 URL 去水印筛选（兼容旧命名）
//   isWatermarkedWeiboImageUrl   -> 微博图片 URL 去水印筛选
function isWatermarkedWeiboUrl(url) { return isWatermarkedVideoUrl(url); }
function isWatermarkedWeiboImageUrl(url) { return isWatermarkedImageUrl(url); }

function findDeep(obj, key) {
  if (!obj || typeof obj !== 'object') return null;
  if (obj[key]) return obj[key];
  for (const k of Object.keys(obj)) {
    const found = findDeep(obj[k], key);
    if (found) return found;
  }
  return null;
}

function extractScriptJSON(html, key, matchBy = 'content') {
  if (matchBy === 'type') {
    const regex = new RegExp(`<script[^>]+type=["']${key.replace(/[+/]/g, '\\$&')}["'][^>]*>([\\s\\S]*?)</script>`, 'i');
    const match = html.match(regex);
    if (match) { try { return JSON.parse(match[1]); } catch {} }
    return null;
  }

  // 定位 key 的起始位置（优先精确匹配 `key = {` 模式）
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // 查找最后一次出现的 key（通常最后一个是真实赋值）
  const keyRegex = new RegExp(`${escapedKey}\\s*=\\s*`, 'gi');
  let keyMatch, lastMatch;
  while ((keyMatch = keyRegex.exec(html)) !== null) { lastMatch = keyMatch; }
  if (!lastMatch) return null;

  const startIdx = lastMatch.index + lastMatch[0].length;
  const char = html[startIdx];
  if (char !== '{' && char !== '[') return null;

  // 括号计数法提取完整嵌套 JSON
  const openChar = char;
  const closeChar = openChar === '{' ? '}' : ']';
  let depth = 0, inString = false, escape = false;
  for (let i = startIdx; i < html.length; i++) {
    const c = html[i];
    if (escape) { escape = false; continue; }
    if (c === '\\') { escape = true; continue; }
    if (c === '"' || c === "'") { inString = !inString; continue; }
    if (inString) continue;
    if (c === openChar) depth++;
    else if (c === closeChar) {
      depth--;
      if (depth === 0) {
        const jsonStr = html.slice(startIdx, i + 1);
        // 清理 JS 字面量（undefined → null）
        const clean = jsonStr.replace(/\bundefined\b/g, 'null');
        try { return JSON.parse(clean); } catch { return null; }
      }
    }
  }
  return null;
}

// ==================== URL 提取 ====================
function extractUrls(text) {
  if (!text) return [];

  // 去掉常见前缀标记
  text = text.replace(/@(?:url|link|href)\s*[:：]\s*/gi, '');
  // 去掉反引号包裹
  text = text.replace(/`([^`]*https?:\/\/[^`]*)`/g, '$1');

  // 核心正则：匹配 http(s):// 开头，遇到空白或中文字符时停止
  const re = /https?:\/\/[^\s\u4e00-\u9fa5]+/gi;
  const matches = text.match(re);
  if (!matches) return [];

  // 清理尾部标点/括号/引号（JSON 结尾、Markdown 链接等）
  // 多轮清理，直到没有可去掉的尾部字符为止
  const dirtyChars = /[.,;!?)\]}>"'\uFF0C\u3001\u3002\uFF1B\uFF01\uFF1F\uFF09\u3009\u300B\u300D\u3011\uFF3D\uFF5D]+$/;
  return matches.map(u => {
    let prev;
    do {
      prev = u;
      u = u.replace(dirtyChars, '');
    } while (u !== prev);
    return u;
  });
}

function extractRequestText(body) {
  if (typeof body === 'string') return body;
  if (body && typeof body.url === 'string') return body.url;
  return JSON.stringify(body || '');
}

function extractDouyinSharedCaption(text) {
  if (!text) return '';

  const source = String(text).replace(/\r\n?/g, '\n').trim();
  const urlMatch = source.match(/https?:\/\/[^\s\u4e00-\u9fa5]+/i);
  const beforeUrl = urlMatch ? source.slice(0, urlMatch.index) : source;
  const captionParts = beforeUrl
    .split(/\n\s*\n+/)
    .map((part) => part.trim())
    .filter(Boolean);
  let caption = captionParts[captionParts.length - 1] || '';

  // 抖音分享文本通常在链接后附带“复制此链接...”和设备分享信息，
  // 这些内容不是作品文案，不能混入前端展示。
  caption = caption
    .split(/复制此链接[，,]?\s*打开抖音搜索/i)[0]
    .replace(/^\s*["'“”‘’\[\(【「『]+|[\s\[\(【「『]+$/g, '')
    .trim();

  return caption.slice(0, 200000);
}

// ==================== 解析结果完整性校验 ====================
// 各平台解析器在失败时常返回兜底文案 + 空媒体（如小红书登录墙时
// title="来自小红书的内容", images=[], video=""），绝不能当成功返回：
// 用户看到空卡片还以为解析成功，也不会触发失败反馈。
const FALLBACK_TITLES = new Set(['', '抖音', '抖音视频', '微博', '小红书', '网页']);
function isFallbackTitle(title) {
  const t = String(title || '').trim();
  return FALLBACK_TITLES.has(t) || /^来自.+的内容$/.test(t);
}
function extractDouyinTargetId(...urls) {
  for (const u of urls) {
    const m = String(u || '').match(/\/(?:video|share\/video|note)\/(\d+)/)
      || String(u || '').match(/[?&](?:item_id|aweme_id)=(\d+)/);
    if (m) return m[1];
  }
  return '';
}
// 返回错误文案字符串表示校验不通过，null 表示通过
function validateParseResult(platform, result, finalImages, finalVideo, finalMedia, url, finalUrl) {
  const hasMedia = (finalImages || []).some(Boolean)
    || Boolean(finalVideo)
    || (finalMedia || []).some((m) => m && m.url);
  if (!hasMedia) {
    return '未能解析到媒体内容，链接可能已失效或需要登录，可点下方反馈告诉我们';
  }
  // 有媒体但标题是兜底文案且无作者：大概率抓到的是推荐流/兜底页而非目标作品
  if (isFallbackTitle(result.title) && !String(result.author || '').trim()) {
    return '未能解析到媒体内容，链接可能已失效或需要登录，可点下方反馈告诉我们';
  }
  // 抖音串内容防护：目标 ID（短链重定向 URL）与结果 ID 不一致时宁可报错。
  // 当前 parseDouyin 结果不带 ID 字段，此校验在结果带 id/aweme_id 时生效；
  // 根源修复在 parsers/douyin.js 的 lastApiData 兜底（见审查报告）。
  if (platform === 'douyin') {
    const targetId = extractDouyinTargetId(finalUrl, url);
    const resultId = String(result.aweme_id || result.awemeId || result.item_id || result.id || '');
    if (targetId && resultId && targetId !== resultId) {
      return '解析到的内容与链接不一致，已拦截，请重试或点下方反馈告诉我们';
    }
  }
  return null;
}

// ==================== Express Router ====================
const router = require('express').Router();

router.post('/parse', async (req, res) => {
  try {
    // 核心修复：不管前端传的是什么（纯 URL 还是带文字），统一从这里提取纯链接
    const bodyStr = extractRequestText(req.body);
    const extracted = extractUrls(bodyStr);
    if (!extracted.length) {
      return res.status(400).json({
        code: 400,
        success: false,
        error: '未检测到有效网址，请粘贴包含 http:// 或 https:// 的链接',
      });
    }
    // 取最长的 URL（避免截断片段）
    let url = extracted.reduce((a, b) => b.length > a.length ? b : a, extracted[0]);

    url = url.replace(/[.,;!?)〉》】〉》'"\uFF0C\u3001\u3002\uFF1B\uFF01\uFF1F\uFF09]+$/, '').trim();
    try {
      await assertPublicUrl(url);
    } catch {
      return res.status(400).json({
        code: 400,
        success: false,
        error: '该链接指向内网或本机地址，已拒绝解析',
      });
    }
    const platform = detectPlatform(url);
    if (platform === 'unknown') {
      return res.status(400).json({
        code: 400,
        success: false,
        error: '暂不支持该平台，目前支持抖音/小红书/微博',
      });
    }
    const sharedCaption = platform === 'douyin' ? extractDouyinSharedCaption(bodyStr) : '';
    console.log(`[Parse] ${url.slice(0, 100)} | Platform: ${platform}`);

    const { html, url: finalUrl } = await fetchPage(url, {
      mobile: ['xiaohongshu', 'douyin'].includes(platform),
    });

    let result;
    switch (platform) {
      case 'xiaohongshu': result = parseXiaohongshu(html); break;
      case 'weibo':
        // 微博走独立异步流程（移动端 API 调用）
        result = await parseWeibo(url);
        break;
      case 'douyin':
        // 抖音 Playwright 解析（绕过 WAF）
        result = await parseDouyin(url, sharedCaption);
        break;
      
            default:           result = { title: '', description: '', author: '', cover: '', video: '', images: [], type: 'unknown', media: [], noWatermark: false };
    }

    // 兼容旧格式：确保 media 存在
    if (!result.media) result.media = [];

    if (!result.title) result.title = `来自${platformLabel(platform)}的内容`;
    if (!result.description) result.description = result.title;

    // 最终兜底：对返回的 images/video 再做一次无水印优拣 + 确定性 noWatermark 标记
    const finalImages = (result.images || []).map((u) => pickNoWatermark([u], 'image'));
    const finalVideo = (() => {
      if (!result.video) return '';
      return pickNoWatermark([result.video], 'video');
    })();
    const finalMedia = (result.media || []).map((m) => {
      if (!m || !m.url) return m;
      return { ...m, url: pickNoWatermark([m.url], m.type === 'video' ? 'video' : 'image') };
    });
    const noWatermark = (finalImages.length > 0 ? allNoWatermark(finalImages, 'image') : true)
      && (finalVideo ? !isWatermarkedVideoUrl(finalVideo) : true)
      && (finalMedia.length > 0 ? finalMedia.every((m) => {
        if (!m?.url) return true;
        return m.type === 'video' ? !isWatermarkedVideoUrl(m.url) : !isWatermarkedImageUrl(m.url);
      }) : (finalImages.length > 0 || finalVideo))
      && Boolean(result.noWatermark !== false);

    const invalidReason = validateParseResult(platform, result, finalImages, finalVideo, finalMedia, url, finalUrl);
    if (invalidReason) {
      console.log(`[Parse] 结果校验不通过 platform=${platform} title=${JSON.stringify(result.title)} images=${finalImages.length} video=${Boolean(finalVideo)}`);
      return res.status(502).json({
        code: 502,
        success: false,
        platform,
        url,
        error: invalidReason,
      });
    }

    // 构建响应：包含平台专用字段 (cover, video, images, type)
    res.json({
      code: 200,
      success: true,
      platform,
      url,
      title: result.title,
      description: result.description,
      author: result.author || '',
      // 新增：抖音/图文专用字段
      type: result.type || 'unknown',
      cover: result.cover || '',
      video: finalVideo,
      images: finalImages,
      noWatermark,
      hasSharedCaption: Boolean(result.hasSharedCaption),
      // 保持向后兼容
      media: finalMedia.slice(0, 20),
    });
  } catch (err) {
    console.error('[Parse Error]', err.message);
    res.status(502).json({
      code: 400,
      success: false,
      error: '请求目标网址失败，请确认链接有效且可公开访问',
      message: err.message,
    });
  }
});

function platformLabel(p) {
  const map = { xiaohongshu: '小红书', weibo: '微博', douyin: '抖音', unknown: '网页' };
  return map[p] || '网页';
}

router.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

/**
 * 微博图片原创水印擦除（右下角 @作者名 烧入像素的水印）
 * 两步法：①取上方 3 倍高度区域 resize 覆盖（提供无水印背景）②对水印区域强力模糊（消除残留文字）
 */
async function removeWeiboWatermark(buffer) {
  try {
    const meta = await sharp(buffer).metadata();
    const w = meta.width || 0;
    const h = meta.height || 0;
    if (!w || !h || w < 600) return buffer; // 小图（缩略图）不处理

    // 水印区域：右下角 24%×7%（实测微博 @作者名 水印约占 15%×3%，留余量）
    const mw = Math.ceil(w * 0.24);
    const mh = Math.ceil(h * 0.07);
    const x = w - mw;
    const y = h - mh;

    // 第一步：取上方 3 倍高度区域，resize 到水印大小，模糊覆盖（提供干净背景）
    const sampleH = Math.min(mh * 3, y);
    const sampleTop = y - sampleH;
    let stage = buffer;
    if (sampleH > 0) {
      const patch = await sharp(buffer)
        .extract({ left: x, top: sampleTop, width: mw, height: sampleH })
        .resize(mw, mh)
        .blur(20)
        .toBuffer();
      stage = await sharp(buffer)
        .composite([{ input: patch, left: x, top: y, blend: 'over' }])
        .toBuffer();
    }

    // 第二步：对水印区域再做强力高斯模糊，彻底消除残留水印文字
    const blurredWatermark = await sharp(stage)
      .extract({ left: x, top: y, width: mw, height: mh })
      .blur(30)
      .toBuffer();

    const result = await sharp(stage)
      .composite([{ input: blurredWatermark, left: x, top: y, blend: 'over' }])
      .jpeg({ quality: 92 })
      .toBuffer();

    console.log(`[WatermarkRemoval] ${w}x${h} watermark ${mw}x${mh} -> ${result.length} bytes`);
    return result;
  } catch (e) {
    console.error('[WatermarkRemoval] Error:', e.message);
    return buffer; // 失败返回原图
  }
}

// ==================== 图片代理（解决微博等图床防盗链 403 + 微博原创水印擦除） ====================
const IMAGE_PROXY_ALLOWED_HOSTS = new Set([
  'sinaimg.cn', 'weibocdn.com', 'xhscdn.com', 'douyinpic.com', 'douyincdn.com', 'douyinvod.com', 'pstatp.com', 'bytedance.com', 'zjcdn.com', 'bytecdn.com', 'douyinstatic.com', 'ixigua.com', 'bytednsdoc.com', 'ibyteimg.com'
]);
const IMAGE_PROXY_MAX_BYTES = 20 * 1024 * 1024;
function isPrivateImageHost(host) {
  if (net.isIP(host)) return true;
  return host === 'cloud.sandbox.v1.trae.cn' || host.endsWith('.local') || host.endsWith('.internal');
}
router.get('/proxy-image', async (req, res) => {
  try {
    const imageUrl = req.query.url;
    if (!imageUrl || !imageUrl.startsWith('http')) {
      return res.status(400).json({ error: '缺少 url 参数' });
    }

    const parsedUrl = new URL(imageUrl);
    const host = parsedUrl.hostname.toLowerCase();
    if (isPrivateImageHost(host)) {
      return res.status(403).json({ error: '不支持的图片域名' });
    }
    if (![...IMAGE_PROXY_ALLOWED_HOSTS].some((domain) => host === domain || host.endsWith(`.${domain}`))) {
      return res.status(403).json({ error: '不支持的图片域名' });
    }

    const domainKey = host.split('.').slice(-2).join('.');
    console.log(`[ProxyImg] ${imageUrl.slice(0, 80)}`);

    const imgRes = await axios.get(imageUrl, {
      headers: {
        'User-Agent': MOBILE_UA,
        'Referer': { 'sinaimg.cn': 'https://weibo.com/', 'xhscdn.com': 'https://www.xiaohongshu.com/' }[domainKey] || '',
      },
      responseType: 'arraybuffer',
      timeout: 20000,
      maxContentLength: IMAGE_PROXY_MAX_BYTES,
      maxRedirects: 5,
      validateStatus: s => s < 500,
    });

    let imgBuffer = Buffer.from(imgRes.data);
    if (imgBuffer.length > IMAGE_PROXY_MAX_BYTES) {
      return res.status(413).json({ error: '图片过大' });
    }

    // 微博图片：擦除右下角原创水印（@作者名，烧入像素）
    if (domainKey === 'sinaimg.cn') {
      imgBuffer = await removeWeiboWatermark(imgBuffer);
    }

    const ct = imgRes.headers['content-type'] || 'image/jpeg';
    res.setHeader('Content-Type', ct);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.send(imgBuffer);
  } catch (e) {
    console.error('[ProxyImg Error]', e.message);
    res.status(502).json({ error: '图片代理失败' });
  }
});

const VIDEO_PROXY_HOSTS = new Set([
  'weibo.com', 'weibo.cn', 'weibocdn.com', 'sinaimg.cn',
  'douyin.com', 'iesdouyin.com', 'pstatp.com', 'ixigua.com', 'bytecdn.com',
  'douyinvod.com', 'douyinpic.com', 'douyincdn.com', 'douyinstatic.com',
  'zjcdn.com', 'bytedance.com', 'snssdk.com',
  'xiaohongshu.com', 'xhscdn.com',
]);
function isPrivateIp(address) {
  if (net.isIPv4(address)) {
    const [a, b] = address.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
      || (a === 100 && b >= 64 && b <= 127) || (a === 198 && (b === 18 || b === 19))
      || a >= 224;
  }
  return net.isIPv6(address) && (address === '::1' || address === '::' || address.toLowerCase().startsWith('fc') || address.toLowerCase().startsWith('fd') || address.toLowerCase().startsWith('fe8') || address.toLowerCase().startsWith('fe9') || address.toLowerCase().startsWith('fea') || address.toLowerCase().startsWith('feb'));
}
async function assertSafeVideoUrl(value) {
  const parsed = new URL(value);
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('INVALID_VIDEO_URL');
  const hostname = parsed.hostname.toLowerCase().replace(/\\.$/, '');
  if (![...VIDEO_PROXY_HOSTS].some(host => hostname === host || hostname.endsWith(`.${host}`))) throw new Error('VIDEO_HOST_NOT_ALLOWED');
  const addresses = net.isIP(hostname) ? [hostname] : await dns.lookup(hostname, { all: true }).then(items => items.map(item => item.address));
  if (!addresses.length || addresses.some(isPrivateIp)) throw new Error('VIDEO_HOST_NOT_ALLOWED');
  return parsed.toString();
}

// ==================== 视频代理（解决微博视频防盗链 403） ====================
// 关键技术点：
// 1. 转发客户端 Range 头并透传 206/Content-Range/Accept-Ranges，否则 <video> 无法 seek/播放
// 2. 关闭 axios 自动解压（视频流不应被 gzip 二次包装，否则播放器解码失败）
// 3. 透传 Content-Type / Content-Length 等关键响应头
router.get('/proxy-video', async (req, res) => {
  try {
    const videoUrl = req.query.url;
    if (!videoUrl || typeof videoUrl !== 'string') {
      return res.status(400).json({ error: '缺少 url 参数' });
    }
    const safeVideoUrl = await assertSafeVideoUrl(videoUrl);

    const range = req.headers.range;
    console.log(`[ProxyVideo] ${videoUrl.slice(0, 80)} | Range: ${range || 'none'}`);

    const upstreamHeaders = {
      'User-Agent': MOBILE_UA,
      // 按域名设置正确 Referer，避免抖音等 CDN 因防盗链 403
      'Referer': (() => {
        const videoHost = (() => { try { return new URL(safeVideoUrl).hostname; } catch { return ''; } })();
        if (videoHost.includes('douyin') || videoHost.includes('bytedance') || videoHost.includes('pstatp') || videoHost.includes('ixigua') || videoHost.includes('bytecdn')) return 'https://www.douyin.com/';
        if (videoHost.includes('xhscdn') || videoHost.includes('xiaohongshu')) return 'https://www.xiaohongshu.com/';
        return 'https://weibo.com/';
      })(),
      'Accept': 'video/mp4,video/*;q=0.9,*/*;q=0.8',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'Accept-Encoding': 'identity',
    };
    if (range) upstreamHeaders['Range'] = range;

    const upRes = await axios.get(safeVideoUrl, {
      headers: upstreamHeaders,
      responseType: 'stream',
      timeout: 120000,
      maxRedirects: 0,
      validateStatus: s => s < 400,
      decompress: false,
    });

    const upstream = upRes.data;
    if (!upstream) {
      return res.status(502).json({ error: '上游无数据' });
    }

    const ct = upRes.headers['content-type'] || 'video/mp4';
    const cl = upRes.headers['content-length'];
    const cr = upRes.headers['content-range'];
    const ar = upRes.headers['accept-ranges'];
    const status = upRes.status || 200;

    res.status(status);
    res.setHeader('Content-Type', ct);
    res.setHeader('Accept-Ranges', ar || 'bytes');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges');
    if (cl) res.setHeader('Content-Length', cl);
    if (cr) res.setHeader('Content-Range', cr);
    if (status === 200) res.setHeader('Content-Disposition', 'inline; filename="video.mp4"');

    upstream.on('error', (err) => {
      console.error('[ProxyVideo Stream Error]', err.message);
      if (!res.headersSent) res.status(502).json({ error: '视频流传输中断' });
      else res.end();
    });
    res.on('close', () => {
      if (!res.writableEnded && typeof upstream.destroy === 'function') upstream.destroy();
    });
    upstream.pipe(res);
  } catch (e) {
    console.error('[ProxyVideo Error]', e.message);
    if (!res.headersSent) res.status(502).json({ error: '视频代理失败' });
    else res.end();
  }
});
// ==================== AI 抠图（已迁移至 remove-bg.js 独立模块） ====================

module.exports = router;
module.exports.watermarkUtils = {
  isWatermarkedImageUrl,
  isWatermarkedVideoUrl,
  pickNoWatermark,
  allNoWatermark,
};


