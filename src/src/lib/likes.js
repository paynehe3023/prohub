// 工具卡点赞共享状态：全站只拉一次 /api/likes，所有卡片共用同一份计数。
// 本浏览器点过哪些存 localStorage，同一工具只能点一次，再点取消。
import { reactive } from 'vue';
import { normalizeToolId, readStoredToolIds } from './toolIds';

const LIKED_KEY = 'prohub-liked-tools';
export const likeCounts = reactive({});
export const likedIds = reactive(new Set(readStoredToolIds(LIKED_KEY)));
let loaded = false;
let loading = null;

export function loadLikes() {
  if (loaded) return Promise.resolve();
  if (loading) return loading;
  loading = fetch('/api/likes')
    .then((r) => r.json())
    .then((data) => {
      if (data?.ok && data.likes) {
        for (const [k, v] of Object.entries(data.likes)) likeCounts[normalizeToolId(k)] = (likeCounts[normalizeToolId(k)] || 0) + v;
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

export async function toggleLike(rawToolId) {
  const toolId = normalizeToolId(rawToolId);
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
