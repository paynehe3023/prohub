// Mermaid 渲染封装：动态 import 懒加载，只在图表页 / Markdown 含 mermaid 代码块时才下载。
// securityLevel 固定 strict：禁止 click 跳转与脚本，标签里的 HTML 会被净化。

let mermaidPromise = null;
let renderQueue = Promise.resolve();
let seq = 0;

/**
 * 二次净化渲染出的 SVG：mermaid strict 模式会剥事件属性，但标签里的 <img> 等
 * 元素仍可能保留（能加载外部图片）。这里再删一遍危险元素与属性。
 */
export function sanitizeSvg(svg) {
  if (typeof DOMParser === 'undefined') return svg;
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  const root = doc.documentElement;
  if (!root || root.nodeName === 'parsererror') return svg;
  const banned = ['script', 'iframe', 'img', 'object', 'embed', 'link', 'meta', 'base', 'form'];
  root.querySelectorAll(banned.join(',')).forEach((el) => el.remove());
  root.querySelectorAll('*').forEach((el) => {
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase();
      const value = attr.value.trim().toLowerCase();
      // href/src 只保留页内锚点（#...），外部链接与脚本协议一律去掉：
      // 文案承诺「点击跳转被禁用」，https 链接也不能留
      if (
        name.startsWith('on') ||
        ((name === 'href' || name === 'xlink:href' || name === 'src') && !value.startsWith('#')) ||
        (name === 'style' && /url\s*\(|expression\s*\(/i.test(attr.value))
      ) {
        el.removeAttribute(attr.name);
      }
    }
  });
  // <style> 是 mermaid 渲染必需的，但其中的 @import / url() 能加载外部资源，剥掉
  root.querySelectorAll('style').forEach((el) => {
    el.textContent = (el.textContent || '')
      .replace(/@import[^;]+;/gi, '')
      .replace(/url\s*\([^)]*\)/gi, 'none');
  });
  return new XMLSerializer().serializeToString(root);
}

function loadMermaid() {
  if (!mermaidPromise) {
    mermaidPromise = import('mermaid').then((m) => m.default);
  }
  return mermaidPromise;
}

export const MERMAID_THEMES = [
  { key: 'default', label: '默认' },
  { key: 'dark', label: '深色' },
  { key: 'forest', label: '森林' },
  { key: 'neutral', label: '中性' },
];

/**
 * 渲染 mermaid 代码为 SVG 字符串。语法错误时抛错，调用方保留上一张好图。
 * 串行排队，避免主题切换/连续输入时 initialize 互相踩。
 */
export function renderMermaid(code, theme = 'default') {
  const task = async () => {
    const mermaid = await loadMermaid();
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme,
      fontFamily: '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
      flowchart: { htmlLabels: false },
      sequence: { useMaxWidth: false },
      gantt: { useMaxWidth: false },
      er: { useMaxWidth: false },
      class: { useMaxWidth: false },
      state: { useMaxWidth: false },
      pie: { useMaxWidth: false },
      mindmap: { useMaxWidth: false },
      gitGraph: { useMaxWidth: false },
    });
    seq += 1;
    const id = `prohub-mmd-${seq}-${Math.random().toString(36).slice(2, 8)}`;
    try {
      const { svg } = await mermaid.render(id, code);
      return sanitizeSvg(svg);
    } catch (err) {
      // mermaid 渲染失败会在 body 留临时节点，清掉避免污染页面
      document.getElementById(`d${id}`)?.remove();
      document.getElementById(id)?.remove();
      throw err;
    }
  };
  const result = renderQueue.then(task, task);
  renderQueue = result.catch(() => {});
  return result;
}

/** 分享链接编码：UTF-8 -> base64url */
export function encodeShareCode(code) {
  const bytes = new TextEncoder().encode(code);
  let bin = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeShareCode(encoded) {
  const b64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes); // 损坏的分享链接明确抛错，不静默出乱码图
}

/** 从 Markdown 文本里提取所有 ```mermaid 代码块 */
export function extractMermaidBlocks(markdown) {
  const blocks = [];
  const re = /(?:```|~~~)mermaid[^\S\n]*\r?\n([\s\S]*?)(?:```|~~~)/gi;
  let m;
  while ((m = re.exec(markdown)) !== null) {
    blocks.push(m[1].replace(/\r?\n$/, '').replace(/\r\n/g, '\n'));
  }
  return blocks;
}

export const MERMAID_TEMPLATES = [
  {
    key: 'flowchart',
    label: '流程图',
    code: `flowchart TD
    A[收到告警] --> B{服务是否存活}
    B -->|是| C[查看日志定位问题]
    B -->|否| D[重启服务]
    C --> E{是否已恢复}
    D --> E
    E -->|是| F[记录故障复盘]
    E -->|否| G[扩容或升级处理]
    G --> C`,
  },
  {
    key: 'sequence',
    label: '时序图',
    code: `sequenceDiagram
    participant U as 用户
    participant W as 网页前端
    participant A as 鉴权服务
    participant D as 数据库
    U->>W: 输入账号密码
    W->>A: 提交登录请求
    A->>D: 校验账号凭证
    D-->>A: 校验通过
    A-->>W: 返回访问令牌
    W-->>U: 登录成功，进入首页
    Note over W,A: 令牌有效期 2 小时`,
  },
  {
    key: 'gantt',
    label: '甘特图',
    code: `gantt
    title 新功能上线排期
    dateFormat YYYY-MM-DD
    axisFormat %m-%d
    section 需求阶段
    需求评审           :a1, 2026-01-05, 3d
    方案设计           :a2, after a1, 4d
    section 开发阶段
    后端开发           :b1, after a2, 7d
    前端开发           :b2, after a2, 6d
    section 上线阶段
    联调测试           :c1, after b1, 3d
    灰度发布           :c2, after c1, 2d
    全量上线           :milestone, after c2, 0d`,
  },
  {
    key: 'er',
    label: 'ER 图',
    code: `erDiagram
    USER ||--o{ ORDER : 下单
    ORDER ||--|{ ORDER_ITEM : 包含
    PRODUCT ||--o{ ORDER_ITEM : 被购买
    USER {
        int id PK
        string name
        string phone
    }
    ORDER {
        int id PK
        int user_id FK
        string status
        datetime created_at
    }
    PRODUCT {
        int id PK
        string title
        decimal price
    }`,
  },
  {
    key: 'mindmap',
    label: '思维导图',
    code: `mindmap
  root((运维知识体系))
    监控告警
      指标采集
      日志分析
      链路追踪
    部署发布
      容器编排
      灰度发布
      回滚预案
    故障处理
      应急响应
      根因分析
      复盘改进
    安全合规
      权限管理
      漏洞修复
      备份恢复`,
  },
  {
    key: 'pie',
    label: '饼图',
    code: `pie showData
    title 服务器月度成本占比
    "云服务器" : 45
    "对象存储" : 18
    "带宽流量" : 22
    "数据库" : 10
    "其他" : 5`,
  },
  {
    key: 'class',
    label: '类图',
    code: `classDiagram
    class User {
        +String name
        +String phone
        +login()
        +logout()
    }
    class Order {
        +String orderNo
        +Decimal amount
        +pay()
        +cancel()
    }
    class Product {
        +String title
        +Decimal price
    }
    User --> Order : 下单
    Order --> Product : 包含商品
    note for User "系统用户"`,
  },
  {
    key: 'state',
    label: '状态图',
    code: `stateDiagram-v2
    [*] --> pending
    pending: 待处理
    processing: 处理中
    done: 已完成
    cancelled: 已取消
    pending --> processing: 开始处理
    pending --> cancelled: 用户取消
    processing --> done: 处理完成
    processing --> pending: 退回重排
    done --> [*]
    cancelled --> [*]`,
  },
  {
    key: 'git',
    label: 'Git 分支图',
    code: `gitGraph
    commit id: "项目初始化"
    branch develop
    checkout develop
    commit id: "开发新功能"
    commit id: "修复缺陷"
    checkout main
    merge develop id: "合并发布"
    commit id: "正式版" tag: "v1.0"`,
  },
];
