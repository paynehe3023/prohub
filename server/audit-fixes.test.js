// 功能审计修复单测：工具注册表白名单 / 短链主机名校验 / 统计幽灵条目清理。
// 运行：cd server && npm test（node --test，无额外依赖）
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

// 路由模块加载时会读数据文件，指到临时目录避免碰真实 data/
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'prohub-test-'));
process.env.STATS_DATA_FILE = path.join(tmp, 'stats.json');
process.env.SHORT_DATA_FILE = path.join(tmp, 'short-links.json');
process.env.LIKES_DATA_FILE = path.join(tmp, 'likes.json');

const { TOOL_IDS, normalizeToolId, isKnownToolId, isKnownToolRoute } = require('./utils/tool-registry');
const { validateShortUrl, isValidHostname } = require('./routes/short-link')._test;
const { normalizeCounts } = require('./routes/stats')._test;

describe('tool-registry', () => {
  it('40 个工具 id，图片工作台为 image-studio', () => {
    assert.equal(TOOL_IDS.size, 40);
    assert.ok(TOOL_IDS.has('image-studio'));
    assert.ok(TOOL_IDS.has('realtime-clipboard'));
    assert.ok(!TOOL_IDS.has('image-compress'));
  });

  it('旧 id 归一，幽灵 id 不在白名单', () => {
    assert.equal(normalizeToolId('image-compress'), 'image-studio');
    assert.ok(isKnownToolId('image-compress')); // 旧前端缓存仍认，计数落新 id
    assert.ok(!isKnownToolId('this-tool-does-not-exist-xyz'));
    assert.ok(!isKnownToolId(''));
  });

  it('soft-404 路由判定：真实工具放行，不存在 slug 判 404，非工具路径放行', () => {
    assert.ok(isKnownToolRoute('/tools/image-studio'));
    assert.ok(isKnownToolRoute('/tools/chart/')); // 尾斜杠容忍
    assert.ok(!isKnownToolRoute('/tools/this-tool-does-not-exist-xyz'));
    assert.ok(!isKnownToolRoute('/tools/image-compress'));
    assert.ok(isKnownToolRoute('/'));
    assert.ok(isKnownToolRoute('/clipboard/ABC123'));
    assert.ok(isKnownToolRoute('/admin'));
  });
});

describe('stats normalizeCounts', () => {
  it('旧 id 合并、幽灵条目丢弃、非法值丢弃', () => {
    assert.deepEqual(
      normalizeCounts({ 'image-compress': 2, 'image-studio': 3, 'this-tool-does-not-exist-xyz': 1, chart: 5, lottery: -1, mermaid: 'x' }),
      { 'image-studio': 5, chart: 5 },
    );
    assert.deepEqual(normalizeCounts(null), {});
  });
});

describe('short-link 主机名校验', () => {
  it('拒绝无点号裸词与非法域名', () => {
    for (const bad of ['not-a-url', 'https://not-a-url', 'localhost', 'http://localhost:3000/x',
      'example_host.com', '-bad.com', 'bad-.com', 'example..com', 'example.c', 'example.123',
      'https://foo_bar.example.com/x']) {
      assert.ok(validateShortUrl(bad).error, `应拒绝: ${bad}`);
    }
  });

  it('合法长链不受影响（子域名/端口/路径查询/IDN/IP）', () => {
    for (const good of ['https://example.com/some/long/path?a=1&b=2#frag',
      'example.com:8080/x', 'https://sub.domain.example.co.uk/x',
      'https://中文.com/路径', 'http://192.168.1.10:5173/x', 'https://[::1]:8080/x',
      'https://example.com./x', 'www.example.com']) {
      const r = validateShortUrl(good);
      assert.ok(r.url, `应通过: ${good}，实际: ${JSON.stringify(r)}`);
    }
  });

  it('isValidHostname 边界', () => {
    assert.equal(isValidHostname('a.b'), false); // TLD 太短
    assert.equal(isValidHostname('a.bc'), true);
    assert.equal(isValidHostname(''), false);
    assert.equal(isValidHostname('xn--fiq228c.com'), true);
  });
});
