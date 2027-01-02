import { describe, it, expect, beforeEach } from 'vitest';
import { normalizeToolId, normalizeToolIdList, readStoredToolIds, trackedToolIdForPath } from './toolIds';
import { tools } from '../config/tools';

describe('tool id 对齐与旧 id 迁移', () => {
  beforeEach(() => localStorage.clear());

  it('registry 里每个工具 id 与路由 slug 一致（剪贴板除外）', () => {
    for (const tool of tools) {
      if (tool.route.startsWith('/tools/')) expect(tool.id).toBe(tool.route.slice('/tools/'.length));
    }
    expect(tools.find((t) => t.route === '/tools/image-studio')?.id).toBe('image-studio');
  });

  it('旧 id image-compress 归一到 image-studio，其余不变', () => {
    expect(normalizeToolId('image-compress')).toBe('image-studio');
    expect(normalizeToolId('chart')).toBe('chart');
  });

  it('收藏/最近/点赞列表迁移：归一、去重、保序', () => {
    expect(normalizeToolIdList(['image-compress', 'chart', 'image-studio', '', 42, null]))
      .toEqual(['image-studio', 'chart']);
    expect(normalizeToolIdList('nope')).toEqual([]);
  });

  it('readStoredToolIds 读旧存储并写回新 id', () => {
    localStorage.setItem('prohub-favorite-tools', JSON.stringify(['image-compress', 'lottery']));
    expect(readStoredToolIds('prohub-favorite-tools')).toEqual(['image-studio', 'lottery']);
    expect(JSON.parse(localStorage.getItem('prohub-favorite-tools'))).toEqual(['image-studio', 'lottery']);
  });

  it('readStoredToolIds 坏数据返回空数组', () => {
    localStorage.setItem('k', '{bad json');
    expect(readStoredToolIds('k')).toEqual([]);
    expect(readStoredToolIds('missing')).toEqual([]);
  });
});

describe('统计 hit 路径判定（不存在路由不发）', () => {
  it('真实工具页与剪贴板计数', () => {
    expect(trackedToolIdForPath('/tools/image-studio', tools)).toBe('image-studio');
    expect(trackedToolIdForPath('/tools/chart', tools)).toBe('chart');
    expect(trackedToolIdForPath('/clipboard', tools)).toBe('realtime-clipboard');
  });

  it('不存在的 slug / 旧 slug / 非工具页不计数', () => {
    expect(trackedToolIdForPath('/tools/this-tool-does-not-exist-xyz', tools)).toBeNull();
    expect(trackedToolIdForPath('/tools/image-compress', tools)).toBeNull();
    expect(trackedToolIdForPath('/', tools)).toBeNull();
    expect(trackedToolIdForPath('/admin', tools)).toBeNull();
    expect(trackedToolIdForPath('/tools/chart/extra', tools)).toBeNull();
  });
});
