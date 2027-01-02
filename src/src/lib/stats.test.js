import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// stats.js 有模块级缓存，每个用例重新 import 拿干净状态
describe('loadStats 共享请求', () => {
  beforeEach(() => { vi.resetModules(); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('并发调用只发一次请求（AppHeader+Home 去重）', async () => {
    const fetchMock = vi.fn(async () => ({ json: async () => ({ ok: true, tools: [] }) }));
    vi.stubGlobal('fetch', fetchMock);
    const { loadStats } = await import('./stats');
    const [a, b] = await Promise.all([loadStats(), loadStats()]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('/api/stats');
    expect(a).toBe(b);
  });

  it('TTL 内复用缓存，不再请求', async () => {
    const fetchMock = vi.fn(async () => ({ json: async () => ({ ok: true, tools: [1] }) }));
    vi.stubGlobal('fetch', fetchMock);
    const { loadStats } = await import('./stats');
    await loadStats();
    await loadStats();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('失败不缓存，可重试', async () => {
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new Error('net'))
      .mockResolvedValueOnce({ json: async () => ({ ok: true, tools: [] }) });
    vi.stubGlobal('fetch', fetchMock);
    const { loadStats } = await import('./stats');
    await expect(loadStats()).rejects.toThrow('net');
    await expect(loadStats()).resolves.toEqual({ ok: true, tools: [] });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
