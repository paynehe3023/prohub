// /api/stats 共享请求（性能审计 P2）：首页 AppHeader（搜索热门建议）与
// Home（热门行）挂载时各拉一次，同一页面重复请求。现全站共用一份
// in-flight promise + 短 TTL 缓存，两个组件拿到同一份数据。
// 失败不缓存，下次调用可重试；TTL 内重复调用直接复用。

const TTL_MS = 60 * 1000;
let cached = null; // { at, data }
let inflight = null;

export function loadStats() {
  if (cached && Date.now() - cached.at < TTL_MS) return Promise.resolve(cached.data);
  if (inflight) return inflight;
  inflight = fetch('/api/stats')
    .then((res) => res.json())
    .then((data) => {
      cached = { at: Date.now(), data };
      return data;
    })
    .finally(() => { inflight = null; });
  return inflight;
}
