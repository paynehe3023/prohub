import { describe, it, expect } from 'vitest';
import {
  hmacDigest, xmlToJson, jsonToXml, jsonToTypescript,
  parseUrl, rebuildUrl, extractInfo, GIT_CHEATSHEET,
} from './dev-fillers.js';

describe('hmac', () => {
  it('SHA-256 已知向量', async () => {
    const { hex, base64 } = await hmacDigest('SHA-256', 'key', 'The quick brown fox jumps over the lazy dog');
    expect(hex).toBe('f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8');
    expect(base64).toBe('97yD9DBThCSxMpjmqm+xQ+9NWaFJRhdZl0edvC0aPNg=');
  });
  it('SHA-1 已知向量', async () => {
    const { hex } = await hmacDigest('SHA-1', 'key', 'The quick brown fox jumps over the lazy dog');
    expect(hex).toBe('de7c9b85b8b78aa6bc8a7a36f70a90701c9db4d9');
  });
});

describe('xml/json', () => {
  const xml = '<user id="7" vip="true"><name>张三</name><tag>a</tag><tag>b</tag><addr><city>上海</city></addr></user>';
  it('XML 转 JSON：属性 @、同名数组、嵌套', () => {
    expect(xmlToJson(xml)).toEqual({
      user: { '@id': '7', '@vip': 'true', name: '张三', tag: ['a', 'b'], addr: { city: '上海' } },
    });
  });
  it('JSON 转 XML 往返一致', () => {
    const json = xmlToJson(xml);
    const back = jsonToXml(JSON.stringify(json));
    expect(xmlToJson(back)).toEqual(json);
  });
  it('坏 XML 中文报错', () => {
    expect(() => xmlToJson('<a><b></a>')).toThrow('XML 格式错误');
  });
  it('数组根用 root 包裹、特殊字符转义', () => {
    const out = jsonToXml('[1,"a<b"]');
    expect(out).toContain('<root>1</root>');
    expect(out).toContain('a&lt;b');
  });
});

describe('json to typescript', () => {
  it('嵌套对象与数组', () => {
    const out = jsonToTypescript(JSON.stringify({
      id: 1, name: 'x', tags: ['a'], addr: { city: '上海', zip: '200000' },
    }));
    expect(out).toContain('interface Root');
    expect(out).toContain('id: number;');
    expect(out).toContain('tags: string[];');
    expect(out).toContain('addr: Addr;');
    expect(out).toContain('interface Addr');
    expect(out).toContain('city: string;');
  });
  it('数组对象合并、缺席字段可选、混合类型联合', () => {
    const out = jsonToTypescript(JSON.stringify([
      { id: 1, nick: 'a', score: 9 },
      { id: 2, score: 'A' },
    ]), 'Users');
    expect(out).toContain('nick?: string;');
    expect(out).toContain('score: number | string;');
    expect(out).toContain('type Users = User[];');
  });
  it('坏 JSON 中文报错', () => {
    expect(() => jsonToTypescript('{oops')).toThrow('JSON 格式错误');
  });
});

describe('url parse', () => {
  it('拆解与参数重组', () => {
    const p = parseUrl('https://example.com:8080/path/page?a=1&b=%E4%B8%AD%E6%96%87#sec');
    expect(p.protocol).toBe('https');
    expect(p.hostname).toBe('example.com');
    expect(p.port).toBe('8080');
    expect(p.pathname).toBe('/path/page');
    expect(p.hash).toBe('sec');
    expect(p.params).toEqual([{ key: 'a', value: '1' }, { key: 'b', value: '中文' }]);
    p.params[0].value = '2';
    p.params.push({ key: 'c', value: '3' });
    expect(rebuildUrl(p)).toBe('https://example.com:8080/path/page?a=2&b=%E4%B8%AD%E6%96%87&c=3#sec');
  });
  it('中文域名显示 punycode', () => {
    const p = parseUrl('https://中文域名.example/path');
    expect(p.hostname).toContain('xn--');
  });
  it('无协议头报错', () => {
    expect(() => parseUrl('example.com')).toThrow('协议头');
  });
});

describe('extract info', () => {
  it('提取去重计数、IP 校验、URL 去尾标点', () => {
    const text = [
      '2026-12-26 INFO from 192.168.1.10 user a@test.com phone 13812345678',
      'retry 192.168.1.10 again, bad ip 999.1.1.1, mail b@test.com',
      'see https://example.com/x?y=1, and https://example.com/x?y=1.',
      'call 13812345678 or 19987654321, not 12345678901',
    ].join('\n');
    const r = extractInfo(text);
    expect(r.ip.items).toEqual([{ value: '192.168.1.10', count: 2 }]);
    expect(r.email.total).toBe(2);
    expect(r.url.items).toEqual([{ value: 'https://example.com/x?y=1', count: 2 }]);
    expect(r.mobile.items).toEqual([
      { value: '13812345678', count: 2 },
      { value: '19987654321', count: 1 },
    ]);
  });
});

describe('git cheatsheet', () => {
  it('分组与危险标记存在', () => {
    expect(GIT_CHEATSHEET.length).toBeGreaterThanOrEqual(5);
    const danger = GIT_CHEATSHEET.flatMap((g) => g.items).filter((i) => i.danger);
    expect(danger.length).toBeGreaterThanOrEqual(3);
    expect(danger.some((i) => i.cmd.includes('reset --hard'))).toBe(true);
  });
});

describe('遍历修复回归（2026-12-26 C 组）', () => {
  it('HMAC 空密钥明确报错', async () => {
    await expect(hmacDigest('SHA-256', '', 'msg')).rejects.toThrow('空密钥');
  });
  it('JSON→XML：命名空间标签、属性对象报错、嵌套数组报错', () => {
    expect(jsonToXml('{"soap:Envelope":{"soap:Body":"x"}}')).toContain('<soap:Body>x</soap:Body>');
    expect(() => jsonToXml('{"a":{"@id":{"x":1}}}')).toThrow('只能是标量');
    expect(() => jsonToXml('{"a":[[1]]}')).toThrow('嵌套数组');
    expect(jsonToXml('{"a":[]}')).toBe('<a />');
  });
  it('JSON→TS 顶层数组默认名不重名、嵌套对象合并可选', () => {
    const out = jsonToTypescript('[{"addr":{"city":"a"}},{"addr":{"zip":"1"}}]');
    expect(out).toContain('type Root = RootItem[];');
    expect(out).toContain('city?: string;');
    expect(out).toContain('zip?: string;');
    expect(out.match(/interface Root\b/g)).toBeNull();
  });
  it('URL 密码保留、mailto 明确报错', () => {
    const p = parseUrl('https://user:secret@example.com/p?a=1');
    expect(rebuildUrl(p)).toBe('https://user:secret@example.com/p?a=1');
    expect(() => parseUrl('mailto:a@b.com')).toThrow('带域名');
  });
  it('提取：+86 手机号、维基式 URL 括号保留', () => {
    const r = extractInfo('+86 13812345678 see https://en.wikipedia.org/wiki/A_(b) end');
    expect(r.mobile.items).toEqual([{ value: '13812345678', count: 1 }]);
    expect(r.url.items).toEqual([{ value: 'https://en.wikipedia.org/wiki/A_(b)', count: 1 }]);
  });
});
