// 空闲预载分级策略（性能审计 P0-2）。
// 旧逻辑：首帧后立刻拉热门批 + 几乎全部轻量 chunk，LCP 前已启动 32–44 个资源，
// 慢网下队列塞满、load >6s。现策略：调用方先等 load 后空闲再启动（见 router），
// 这里只按网络条件决定拉多少、并发多少：
// - saveData / 2G（含 slow-2g）：不预载，触摸/悬停意图预载仍保留（用户真要点了再拉）
// - 3G：只拉热门批，串行限并发，不拉其余轻量
// - 4G / 未知（Safari 无 Network Information API）：热门 + 轻量，限并发分批
// 重型工具（大库 chunk）任何档都不空闲预载，由 router 的 HEAVY_PATHS 排除。

export function planPreload(connection) {
  const effectiveType = (connection && connection.effectiveType) || '';
  if ((connection && connection.saveData) || /2g/.test(effectiveType)) {
    return { hot: false, rest: false, concurrency: 0 };
  }
  if (effectiveType === '3g') {
    return { hot: true, rest: false, concurrency: 1 };
  }
  return { hot: true, rest: true, concurrency: 2 };
}
