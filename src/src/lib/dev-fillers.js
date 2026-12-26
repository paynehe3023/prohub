// 开发小工具补齐包纯逻辑：HMAC / XML↔JSON / JSON→TS / URL 解析 / 文本信息提取 / Git 速查

// ---------- HMAC（WebCrypto，本地计算） ----------
export async function hmacDigest(algorithm, keyText, messageText) {
  if (!keyText) throw new Error('请先填写密钥（Secret Key），空密钥无法签名');
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw', enc.encode(keyText), { name: 'HMAC', hash: algorithm }, false, ['sign'],
  );
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(messageText)));
  const hex = [...sig].map((b) => b.toString(16).padStart(2, '0')).join('');
  let bin = '';
  for (const b of sig) bin += String.fromCharCode(b);
  return { hex, base64: btoa(bin) };
}

// ---------- XML ↔ JSON ----------
// 规则：属性转 "@属性名"，混合文本转 "#text"，同名子元素合并为数组，
// CDATA 当普通文本，注释/处理指令忽略，所有值都是字符串（不做数字/布尔猜测）。
function elementToJson(el) {
  const obj = {};
  for (const attr of el.attributes || []) obj['@' + attr.name] = attr.value;
  const children = [...el.childNodes].filter((n) => n.nodeType === 1);
  const text = [...el.childNodes]
    .filter((n) => n.nodeType === 3 || n.nodeType === 4)
    .map((n) => n.nodeValue).join('').trim();
  if (!children.length) {
    if (!Object.keys(obj).length) return text;
    if (text) obj['#text'] = text;
    return obj;
  }
  for (const child of children) {
    const val = elementToJson(child);
    if (child.tagName in obj) {
      if (!Array.isArray(obj[child.tagName])) obj[child.tagName] = [obj[child.tagName]];
      obj[child.tagName].push(val);
    } else {
      obj[child.tagName] = val;
    }
  }
  if (text) obj['#text'] = text;
  return obj;
}

export function xmlToJson(xmlText) {
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  const err = doc.querySelector('parsererror');
  if (err) {
    const detail = (err.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 160);
    throw new Error(`XML 格式错误：${detail || '无法解析'}`);
  }
  if (!doc.documentElement) throw new Error('XML 里没有根元素');
  return { [doc.documentElement.tagName]: elementToJson(doc.documentElement) };
}

const escXml = (s) => {
  const str = String(s);
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/.test(str)) throw new Error('值里含 XML 不允许的控制字符，无法转换');
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
};
const escXmlAttr = (s) => escXml(s).replace(/"/g, '&quot;');
const XML_NAME_RE = /^[A-Za-z_\u4e00-\u9fff][\w.\-\u4e00-\u9fff]*(:[A-Za-z_\u4e00-\u9fff][\w.\-\u4e00-\u9fff]*)?$/;

function jsonValueToXml(name, value, indent) {
  const pad = '  '.repeat(indent);
  if (!XML_NAME_RE.test(name)) throw new Error(`「${name}」不是合法的 XML 标签名`);
  if (Array.isArray(value)) {
    if (!value.length) return `${pad}<${name} />`;
    if (value.some((v) => Array.isArray(v))) throw new Error(`「${name}」是嵌套数组，XML 无法表示数组套数组，请先拍平`);
    return value.map((v) => jsonValueToXml(name, v, indent)).join('\n');
  }
  if (value === null || value === undefined) return `${pad}<${name} />`;
  if (typeof value !== 'object') return `${pad}<${name}>${escXml(value)}</${name}>`;
  const attrs = [];
  const childLines = [];
  let text = '';
  for (const [k, v] of Object.entries(value)) {
    if (k.startsWith('@')) {
      const attrName = k.slice(1);
      if (!XML_NAME_RE.test(attrName)) throw new Error(`「${attrName}」不是合法的 XML 属性名`);
      if (v !== null && typeof v === 'object') throw new Error(`属性「${attrName}」的值是对象/数组，XML 属性只能是标量`);
      attrs.push(`${attrName}="${escXmlAttr(v ?? '')}"`);
    } else if (k === '#text') {
      if (v !== null && typeof v === 'object') throw new Error('「#text」的值是对象/数组，文本内容只能是标量');
      text = v === null ? '' : String(v);
    } else {
      childLines.push(jsonValueToXml(k, v, indent + 1));
    }
  }
  const attrStr = attrs.length ? ' ' + attrs.join(' ') : '';
  if (!childLines.length && !text) return `${pad}<${name}${attrStr} />`;
  if (!childLines.length) return `${pad}<${name}${attrStr}>${escXml(text)}</${name}>`;
  const inner = text ? `${pad}  ${escXml(text)}\n` : '';
  return `${pad}<${name}${attrStr}>\n${inner}${childLines.join('\n')}\n${pad}</${name}>`;
}

export function jsonToXml(jsonText, rootName = 'root') {
  let data;
  try { data = JSON.parse(jsonText); } catch (e) { throw new Error(`JSON 格式错误：${e.message}`); }
  // 单根对象直接用它的键作根标签，和 xmlToJson 的输出互为往返
  if (data && typeof data === 'object' && !Array.isArray(data) && Object.keys(data).length === 1) {
    const [onlyKey] = Object.keys(data);
    if (XML_NAME_RE.test(onlyKey)) return jsonValueToXml(onlyKey, data[onlyKey], 0);
  }
  return jsonValueToXml(rootName || 'root', data, 0);
}

// ---------- JSON → TypeScript 类型 ----------
function tsTypeName(key) {
  const cleaned = String(key).replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : ''));
  const name = cleaned ? cleaned[0].toUpperCase() + cleaned.slice(1) : 'Item';
  return /^[A-Za-z]/.test(name) ? name : 'T' + name;
}

// 合并多个样本值的类型（数组元素、不同对象里同名字段）
function mergeTypes(types) {
  const flat = [];
  for (const t of types) {
    if (t.kind === 'union') flat.push(...t.members);
    else flat.push(t);
  }
  const seen = new Map();
  for (const t of flat) {
    const key = t.kind === 'object' ? 'object:' + t.name
      : t.kind === 'array' ? 'array:' + JSON.stringify(t.elem)
      : t.kind;
    if (!seen.has(key)) seen.set(key, t);
  }
  let members = [...seen.values()];
  if (members.length > 1) members = members.filter((t) => !(t.kind === 'array' && t.elem.kind === 'unknown'));
  if (members.length === 1) return members[0];
  return { kind: 'union', members };
}

export function jsonToTypescript(jsonText, rootName = 'Root') {
  let data;
  try { data = JSON.parse(jsonText); } catch (e) { throw new Error(`JSON 格式错误：${e.message}`); }
  const interfaces = new Map(); // name -> Map(field -> {type, optional})
  const usedNames = new Set();

  function uniqueName(base) {
    let name = base;
    let n = 2;
    while (usedNames.has(name)) name = base + n++;
    usedNames.add(name);
    return name;
  }

  function infer(value, nameHint) {
    if (value === null) return { kind: 'null' };
    if (Array.isArray(value)) {
      if (!value.length) return { kind: 'array', elem: { kind: 'unknown' } };
      // 元素含对象时合并推断共用一个 interface，缺席字段标可选
      const elem = value.some((v) => v && typeof v === 'object' && !Array.isArray(v))
        ? inferMerged(value, nameHint)
        : mergeTypes(value.map((v) => infer(v, nameHint)));
      return { kind: 'array', elem };
    }
    if (typeof value === 'object') {
      const name = uniqueName(tsTypeName(nameHint || 'Root'));
      const fields = new Map();
      interfaces.set(name, fields);
      for (const [k, v] of Object.entries(value)) {
        fields.set(k, { type: infer(v, k), optional: false });
      }
      return { kind: 'object', name };
    }
    return { kind: typeof value }; // string / number / boolean
  }

  // 数组里多个对象：合并成一个 interface，缺席字段标可选
  function inferMerged(values, nameHint) {
    const objects = values.filter((v) => v && typeof v === 'object' && !Array.isArray(v));
    const others = values.filter((v) => !(v && typeof v === 'object' && !Array.isArray(v)));
    const parts = [];
    if (objects.length) {
      const name = uniqueName(tsTypeName(nameHint || 'Root'));
      const fields = new Map();
      interfaces.set(name, fields);
      const allKeys = [...new Set(objects.flatMap((o) => Object.keys(o)))];
      for (const k of allKeys) {
        const present = objects.filter((o) => k in o);
        const vals = present.map((o) => o[k]);
        const fieldType = vals.every((v) => v && typeof v === 'object' && !Array.isArray(v))
          ? inferMerged(vals, k)
          : mergeTypes(vals.map((v) => infer(v, k)));
        fields.set(k, { type: fieldType, optional: present.length < objects.length });
      }
      parts.push({ kind: 'object', name });
    }
    for (const v of others) parts.push(infer(v, nameHint));
    return mergeTypes(parts);
  }

  // 顶层数组走合并推断，元素对象共用一个 interface
  let rootType;
  if (Array.isArray(data) && data.length && data.some((v) => v && typeof v === 'object')) {
    let elemHint = rootName.replace(/s$/, '') || 'Item';
    if (tsTypeName(elemHint) === tsTypeName(rootName)) elemHint += 'Item';
    rootType = { kind: 'array', elem: inferMerged(data, elemHint) };
  } else {
    rootType = infer(data, rootName);
  }

  function renderType(t) {
    if (t.kind === 'array') {
      const inner = renderType(t.elem);
      return (t.elem.kind === 'union' ? `(${inner})` : inner) + '[]';
    }
    if (t.kind === 'union') return t.members.map(renderType).join(' | ');
    if (t.kind === 'object') return t.name;
    return t.kind;
  }

  const blocks = [];
  for (const [name, fields] of interfaces) {
    const lines = [...fields.entries()].map(([k, f]) => {
      const key = /^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k);
      return `  ${key}${f.optional ? '?' : ''}: ${renderType(f.type)};`;
    });
    blocks.push(`interface ${name} {\n${lines.join('\n')}\n}`);
  }
  if (rootType.kind !== 'object') {
    blocks.push(`type ${tsTypeName(rootName)} = ${renderType(rootType)};`);
  }
  return blocks.join('\n\n');
}

// ---------- URL 解析 ----------
export function parseUrl(raw) {
  const text = String(raw || '').trim();
  if (!text) throw new Error('请先粘贴 URL');
  let url;
  try { url = new URL(text); } catch { throw new Error('URL 格式不对（记得带 https:// 等协议头）'); }
  if (!url.hostname) throw new Error('只支持带域名的 URL（如 https://example.com/path），mailto: 这类无域名链接无法拆解参数');
  const params = [...url.searchParams.entries()].map(([key, value]) => ({ key, value }));
  return {
    protocol: url.protocol.replace(/:$/, ''),
    hostname: url.hostname, // 中文域名在这里已是 xn-- punycode 形式
    port: url.port,
    pathname: url.pathname,
    hash: url.hash.replace(/^#/, ''),
    username: url.username,
    password: url.password,
    params,
  };
}

export function rebuildUrl(parts) {
  const url = new URL(`${parts.protocol}://${parts.hostname}${parts.port ? ':' + parts.port : ''}${parts.pathname || '/'}`);
  if (parts.username) url.username = parts.username;
  if (parts.password) url.password = parts.password;
  for (const p of parts.params) {
    if (p.key) url.searchParams.append(p.key, p.value);
  }
  if (parts.hash) url.hash = parts.hash;
  return url.toString();
}

// ---------- 文本信息提取 ----------
const EXTRACTORS = {
  ip: {
    label: 'IP 地址',
    re: /(?<![\d.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\d.])/g,
  },
  email: {
    label: '邮箱',
    re: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,
  },
  url: {
    label: 'URL',
    re: /https?:\/\/[^\s<>"'）】，。；、]+/g,
    clean: (s) => {
      let out = s.replace(/[.,;:!?\]]+$/, '');
      // 尾部 ) 只在括号不配平时才算标点（维基百科式 URL 里的 (b) 要保留）
      while (out.endsWith(')') && (out.split(')').length - 1) > (out.split('(').length - 1)) out = out.slice(0, -1);
      return out.replace(/[.,;:!?]+$/, '');
    },
  },
  mobile: {
    label: '手机号',
    re: /(?<!\d)(?:\+?86[- ]?)?(1[3-9]\d{9})(?!\d)/g,
    group: 1,
  },
};

export function extractInfo(text) {
  const src = String(text || '');
  const result = {};
  for (const [key, { label, re, clean, group }] of Object.entries(EXTRACTORS)) {
    const counts = new Map();
    for (const m of src.matchAll(re)) {
      const raw = group ? m[group] : m[0];
      const value = clean ? clean(raw) : raw;
      if (value) counts.set(value, (counts.get(value) || 0) + 1);
    }
    result[key] = {
      label,
      total: [...counts.values()].reduce((a, b) => a + b, 0),
      items: [...counts.entries()]
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value)),
    };
  }
  return result;
}

// ---------- Git 命令速查 ----------
export const GIT_CHEATSHEET = [
  {
    group: '撤销与回退',
    items: [
      { cmd: 'git restore <文件>', desc: '丢弃工作区未暂存的修改', danger: true },
      { cmd: 'git restore --staged <文件>', desc: '取消暂存，修改保留在工作区' },
      { cmd: 'git reset --soft HEAD~1', desc: '撤销最近一次提交，改动留在暂存区' },
      { cmd: 'git reset --hard HEAD~1', desc: '撤销最近一次提交并丢弃全部改动', danger: true },
      { cmd: 'git revert <commit>', desc: '生成反向提交来撤销，适合已推送的提交' },
      { cmd: 'git commit --amend', desc: '修改最近一次提交（信息或补文件）' },
      { cmd: 'git stash', desc: '临时存起未提交改动，工作区变干净' },
      { cmd: 'git stash pop', desc: '恢复最近一次 stash 的改动' },
    ],
  },
  {
    group: '分支',
    items: [
      { cmd: 'git switch -c <新分支>', desc: '新建并切换分支' },
      { cmd: 'git switch <分支>', desc: '切换分支' },
      { cmd: 'git branch -a', desc: '查看本地与远程全部分支' },
      { cmd: 'git merge <分支>', desc: '把目标分支合并进当前分支' },
      { cmd: 'git rebase <分支>', desc: '把当前分支提交嫁接到目标分支之上' },
      { cmd: 'git branch -d <分支>', desc: '删除已合并的本地分支' },
      { cmd: 'git branch -D <分支>', desc: '强制删除本地分支（未合并也会删）', danger: true },
    ],
  },
  {
    group: '远程',
    items: [
      { cmd: 'git pull --rebase', desc: '拉取远程并以变基方式合并，历史更干净' },
      { cmd: 'git push -u origin <分支>', desc: '首次推送并建立跟踪关系' },
      { cmd: 'git push --force-with-lease', desc: '强推但远程有新提交时拒绝，比 --force 安全', danger: true },
      { cmd: 'git fetch --prune', desc: '同步远程并清理已删除的远程分支引用' },
      { cmd: 'git remote -v', desc: '查看远程仓库地址' },
    ],
  },
  {
    group: '日志与排查',
    items: [
      { cmd: 'git log --oneline --graph --all -20', desc: '图形化看最近 20 条提交' },
      { cmd: 'git diff', desc: '看工作区未暂存的改动' },
      { cmd: 'git diff --staged', desc: '看暂存区即将提交的改动' },
      { cmd: 'git blame <文件>', desc: '逐行看是谁在哪次提交改的' },
      { cmd: 'git bisect start', desc: '二分定位引入 bug 的提交' },
      { cmd: 'git show <commit>', desc: '看某次提交的完整改动' },
    ],
  },
  {
    group: '救命命令',
    items: [
      { cmd: 'git reflog', desc: '找回误删分支/被 reset 掉的提交，先看这里' },
      { cmd: 'git checkout <reflog里的hash> -- <文件>', desc: '从历史版本里捞回单个文件' },
      { cmd: 'git cherry-pick <commit>', desc: '把别的分支的某次提交摘过来' },
      { cmd: 'git clean -fd', desc: '删除未跟踪的文件和目录', danger: true },
      { cmd: 'git rm --cached <文件>', desc: '从仓库移除但保留本地文件（误提交配置时用）' },
    ],
  },
];
