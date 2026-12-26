// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import {
  encodeShareCode,
  decodeShareCode,
  extractMermaidBlocks,
  sanitizeSvg,
  MERMAID_TEMPLATES,
  MERMAID_THEMES,
} from './mermaid-render';

describe('SVG 净化', () => {
  it('删除 img/script 与事件属性、javascript 链接，保留文本', () => {
    const dirty = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script>'
      + '<foreignObject><div xmlns="http://www.w3.org/1999/xhtml"><img src="https://evil.example/x.png" onerror="alert(1)"/>点我</div></foreignObject>'
      + '<a href="javascript:alert(1)"><text>节点</text></a>'
      + '<g onclick="alert(1)"><text>正常标签</text></g></svg>';
    const clean = sanitizeSvg(dirty);
    expect(clean).not.toContain('<img');
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('onerror');
    expect(clean).not.toContain('onclick');
    expect(clean).not.toContain('javascript:');
    expect(clean).not.toContain('evil.example');
    expect(clean).toContain('正常标签');
    expect(clean).toContain('点我');
  });
});

describe('分享链接编解码', () => {
  it('中文代码往返一致', () => {
    const code = 'flowchart TD\n    A[开始] --> B{判断}';
    expect(decodeShareCode(encodeShareCode(code))).toBe(code);
  });

  it('编码结果是 URL 安全字符', () => {
    const encoded = encodeShareCode('sequenceDiagram\n  用户->>系统: 登录+/=?&#');
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('长代码往返一致', () => {
    const code = 'flowchart TD\n' + '    A[节点] --> B[节点]\n'.repeat(500);
    expect(decodeShareCode(encodeShareCode(code))).toBe(code);
  });
});

describe('Markdown mermaid 代码块提取', () => {
  it('提取单个代码块', () => {
    const md = '# 标题\n\n```mermaid\nflowchart TD\n    A --> B\n```\n\n正文';
    expect(extractMermaidBlocks(md)).toEqual(['flowchart TD\n    A --> B']);
  });

  it('提取多个代码块，忽略其他语言', () => {
    const md = '```js\nconsole.log(1)\n```\n```mermaid\npie\n    "甲" : 1\n```\n```mermaid\ngantt\n    title 排期\n```';
    const blocks = extractMermaidBlocks(md);
    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toContain('pie');
    expect(blocks[1]).toContain('gantt');
  });

  it('无代码块返回空数组', () => {
    expect(extractMermaidBlocks('# 纯文本\n没有图')).toEqual([]);
  });
});

describe('模板库', () => {
  it('9 个模板齐全且都含中文', () => {
    expect(MERMAID_TEMPLATES).toHaveLength(9);
    const keys = MERMAID_TEMPLATES.map((t) => t.key);
    expect(new Set(keys).size).toBe(9);
    for (const t of MERMAID_TEMPLATES) {
      expect(t.code.trim().length).toBeGreaterThan(10);
      expect(t.code).toMatch(/[\u4e00-\u9fff]/);
    }
  });

  it('四种主题齐全', () => {
    expect(MERMAID_THEMES.map((t) => t.key)).toEqual(['default', 'dark', 'forest', 'neutral']);
  });
});

describe('遍历修复回归', () => {
  it('提取代码块兼容大小写与波浪围栏', () => {
    expect(extractMermaidBlocks('```Mermaid\nflowchart TD\n```')).toHaveLength(1);
    expect(extractMermaidBlocks('~~~mermaid\nflowchart TD\n~~~')).toHaveLength(1);
  });
  it('损坏的分享编码明确抛错', () => {
    expect(() => decodeShareCode('_w')).toThrow();
  });
});
