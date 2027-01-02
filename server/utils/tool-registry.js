// 服务端工具注册表：以 seo-tools.json 的路由为单一事实源。
// 约定：工具 id == 路由 slug（/tools/<id>），剪贴板例外（路由 /clipboard，id realtime-clipboard）。
// 新增工具时在 seo-tools.json 加一条即可，统计/点赞白名单与软 404 判定自动跟随。
const seoTools = require('../seo-tools.json');

const TOOL_ROUTES = new Set(seoTools.map((t) => t.route));
const TOOL_IDS = new Set(seoTools.map((t) => (
  t.route.startsWith('/tools/') ? t.route.slice('/tools/'.length) : 'realtime-clipboard'
)));

// 历史 id 别名：图片工作台 id 曾为 image-compress（与 slug image-studio 不一致，
// 导致使用次数进不了热门排名），2027-01 对齐为 image-studio。
// 旧前端缓存/旧数据里的 image-compress 一律归一到新 id，不丢收藏/点赞/计数。
const LEGACY_TOOL_ID_ALIASES = { 'image-compress': 'image-studio' };

function normalizeToolId(id) {
  const raw = String(id || '');
  return LEGACY_TOOL_ID_ALIASES[raw] || raw;
}

function isKnownToolId(id) {
  return TOOL_IDS.has(normalizeToolId(id));
}

// /tools/<slug> 是否为真实工具路由（容忍尾斜杠）；其余路径不归这里管，返回 true 放行 SPA。
function isKnownToolRoute(pathname) {
  const path = String(pathname || '');
  if (!path.startsWith('/tools/')) return true;
  const normalized = path.length > 1 ? path.replace(/\/+$/, '') : path;
  return TOOL_ROUTES.has(normalized);
}

module.exports = { TOOL_IDS, TOOL_ROUTES, LEGACY_TOOL_ID_ALIASES, normalizeToolId, isKnownToolId, isKnownToolRoute };
