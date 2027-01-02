// 工具 id 归一与本地存储迁移。
// 图片工作台 id 曾为 image-compress，与路由 slug image-studio 不一致，
// 导致 /api/stats 按 slug 计数、首页热门按 id 查不到（永远按 0 次排名）。
// 2027-01 id 对齐为 image-studio；用户 localStorage（收藏/最近/点赞）与
// 跨设备同步码里存的旧 id 在读取时迁移，不丢数据。
export const LEGACY_TOOL_ID_ALIASES = { 'image-compress': 'image-studio' };

export function normalizeToolId(id) {
  return LEGACY_TOOL_ID_ALIASES[id] || id;
}

// 归一 + 去重（保序）；非字符串/空值丢弃
export function normalizeToolIdList(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const item of list) {
    if (typeof item !== 'string' || !item) continue;
    const id = normalizeToolId(item);
    if (!out.includes(id)) out.push(id);
  }
  return out;
}

// 读 localStorage 里的 id 数组并迁移旧 id；发生迁移时写回，下次直接是新 id
export function readStoredToolIds(key) {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || '[]');
    const ids = normalizeToolIdList(raw);
    if (JSON.stringify(ids) !== JSON.stringify(raw)) {
      try { localStorage.setItem(key, JSON.stringify(ids)); } catch { /* ignore */ }
    }
    return ids;
  } catch {
    return [];
  }
}

// 路由路径 -> 应计数的工具 id；不存在的工具 slug 返回 null（前端不发 hit，
// 避免幽灵条目污染统计；服务端另有白名单兜底）
export function trackedToolIdForPath(path, tools) {
  if (path === '/clipboard') return 'realtime-clipboard';
  const match = String(path || '').match(/^\/tools\/([a-z0-9-]+)$/);
  if (!match) return null;
  const slug = match[1];
  return tools.some((t) => t.id === slug && t.route === path) ? slug : null;
}
