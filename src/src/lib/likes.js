// 工具卡点赞共享状态：全站只拉一次 /api/likes，所有卡片共用同一份计数。
// 本浏览器点过哪些存 localStorage，同一工具只能点一次，再点取消。
// 拉取延迟到 load 后空闲（性能审计 P2），不占首访连接；计数晚到先显示 0。
import { reactive } from 'vue';
import { afterLoadIdle } from './idle';

const LIKED_KEY = 'prohub-liked-tools';
export const likeCounts = reactive({});
export const likedIds = reactive(new Set((() => {
  try { return JSON.parse(localStorage.getItem(LIKED_KEY) || '[]'); } catch { return []; }
})()));
let loaded = false;
let loading = null;
// 延迟拉取期间用户已点过的工具：计数以点赞接口返回为准，批量数据不覆盖
const locallyToggled = new Set();

export function loadLikes() {
  if (loaded) return Promise.resolve();
  if (loading) return loading;
  loading = new Promise((resolve) => afterLoadIdle(resolve))
    .then(() => fetch('/api/likes'))
    .then((r) => r.json())
    .then((data) => {
      if (data?.ok && data.likes) {
        for (const [k, v] of Object.entries(data.likes)) {
          if (!locallyToggled.has(k)) likeCounts[k] = v;
        }
      }
      loaded = true;
    })
    .catch(() => { /* 拉不到就显示 0，不挡页面 */ })
    .finally(() => { loading = null; });
  return loading;
}

function persistLiked() {
  try { localStorage.setItem(LIKED_KEY, JSON.stringify([...likedIds])); } catch {}
}

export async function toggleLike(toolId) {
  locallyToggled.add(toolId);
  const liked = likedIds.has(toolId);
  const delta = liked ? -1 : 1;
  // 乐观更新，失败回滚
  if (liked) likedIds.delete(toolId); else likedIds.add(toolId);
  likeCounts[toolId] = Math.max(0, (likeCounts[toolId] || 0) + delta);
  persistLiked();
  try {
    const r = await fetch(`/api/likes/${encodeURIComponent(toolId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ delta }),
    });
    const data = await r.json();
    if (!data?.ok) throw new Error(data?.error || 'like failed');
    likeCounts[toolId] = data.count;
  } catch {
    if (liked) likedIds.add(toolId); else likedIds.delete(toolId);
    likeCounts[toolId] = Math.max(0, (likeCounts[toolId] || 0) - delta);
    persistLiked();
  }
}
