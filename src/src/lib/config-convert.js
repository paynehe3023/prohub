// JSON ↔ YAML / TOML 互转（纯前端，覆盖常见配置文件结构：嵌套对象、数组、标量）
// YAML 解析为子集实现：不支持锚点/多行块标量，遇到会报错提示。

function parseScalar(s) {
  s = s.trim();
  if (s === '' || s === '~' || /^null$/i.test(s)) return null;
  if (/^true$/i.test(s)) return true;
  if (/^false$/i.test(s)) return false;
  if (/^-?\d[\d_]*$/.test(s)) return parseInt(s.replace(/_/g, ''), 10);
  if (/^-?0x[0-9a-fA-F_]+$/.test(s)) return parseInt(s.replace(/_/g, ''), 16);
  if (/^-?0o[0-7_]+$/.test(s)) return parseInt(s.replace(/_/g, '').replace('0o', ''), 8) * (s.startsWith('-') ? -1 : 1);
  if (/^-?(\d[\d_]*)?\.\d+([eE][-+]?\d+)?$/.test(s) || /^-?\d[\d_]*[eE][-+]?\d+$/.test(s)) return parseFloat(s.replace(/_/g, ''));
  if (/^&[\w-]+(\s|$)/.test(s) || /^\*[\w-]+$/.test(s)) throw new Error('暂不支持 YAML 锚点/别名（& / *），请先展开后再转换');
  if ((s.startsWith('[') && !s.endsWith(']')) || (s.startsWith('{') && !s.endsWith('}'))) throw new Error(`流式集合未闭合：${s}`);
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    try { return s.startsWith('"') ? JSON.parse(s) : s.slice(1, -1).replace(/''/g, "'"); } catch { return s.slice(1, -1); }
  }
  if (s.startsWith('[') && s.endsWith(']')) {
    const inner = s.slice(1, -1).trim();
    return inner ? splitTop(inner).map(parseScalar) : [];
  }
  if (s.startsWith('{') && s.endsWith('}')) {
    const inner = s.slice(1, -1).trim();
    const obj = {};
    if (inner) for (const part of splitTop(inner)) {
      const j = part.indexOf(':');
      const fk = unquoteKey(part.slice(0, j));
      if (fk in obj) throw new Error(`YAML 键「${fk}」重复定义，请删掉其中一个`);
      obj[fk] = parseScalar(part.slice(j + 1));
    }
    return obj;
  }
  return s;
}
function splitTop(s) {
  const parts = []; let cur = '', depth = 0, quote = null;
  for (const ch of s) {
    if (quote) { cur += ch; if (ch === quote) quote = null; }
    else if (ch === '"' || ch === "'") { quote = ch; cur += ch; }
    else if ('[{'.includes(ch)) { depth++; cur += ch; }
    else if (']}'.includes(ch)) { depth--; cur += ch; }
    else if (ch === ',' && depth === 0) { parts.push(cur); cur = ''; }
    else cur += ch;
  }
  if (cur.trim()) parts.push(cur);
  return parts;
}
function stripYamlComment(s) {
  if (s.startsWith('"') || s.startsWith("'")) return s;
  let quote = null, depth = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quote) { if (ch === quote) quote = null; }
    else if (ch === '"' || ch === "'") quote = ch;
    else if ('[{'.includes(ch)) depth++;
    else if (']}'.includes(ch)) depth--;
    else if (ch === '#' && depth === 0 && i > 0 && /\s/.test(s[i - 1])) return s.slice(0, i).trimEnd();
  }
  return s;
}
function unquoteKey(k) {
  k = k.trim();
  if ((k.startsWith('"') && k.endsWith('"')) || (k.startsWith("'") && k.endsWith("'"))) return parseScalar(k);
  return k;
}

export function parseYaml(text) {
  const rawLines = text.split(/\r?\n/);
  const lines = [];
  for (const raw of rawLines) {
    if (/^\s*(#.*)?$/.test(raw) || raw.trim() === '---') continue;
    const indent = raw.match(/^\s*/)[0].replace(/\t/g, '  ').length;
    lines.push({ indent, content: raw.trim() });
  }
  if (!lines.length) throw new Error('内容为空');
  let pos = 0;
  function parseBlock(indent) {
    if (pos >= lines.length) return null;
    if (lines[pos].content.startsWith('- ') || lines[pos].content === '-') {
      const arr = [];
      while (pos < lines.length && lines[pos].indent === indent && (lines[pos].content.startsWith('- ') || lines[pos].content === '-')) {
        const rest = stripYamlComment(lines[pos].content.slice(1).trim());
        if (!rest) { pos++; arr.push(parseBlock(lines[pos]?.indent ?? indent + 2)); }
        else if (/^[^:\[\]{},]+:\s/.test(rest) || /^[^:\[\]{},]+:$/.test(rest)) {
          // 列表项是对象：把 "- key: v" 改写成同级键行后按对象解析
          lines[pos] = { indent: indent + 2, content: rest };
          arr.push(parseBlock(indent + 2));
        } else { arr.push(parseScalar(rest)); pos++; }
      }
      return arr;
    }
    const obj = {};
    while (pos < lines.length && lines[pos].indent === indent && !lines[pos].content.startsWith('- ')) {
      const { content } = lines[pos];
      const m = content.match(/^("(?:[^"\\]|\\.)*"|'[^']*'|[^:]+):(\s+(.*))?$/);
      if (!m) throw new Error(`无法解析这一行：${content}`);
      const key = unquoteKey(m[1]);
      const val = stripYamlComment((m[3] ?? '').trim());
      pos++;
      if (val === '|' || val === '>') throw new Error('暂不支持 YAML 多行块标量（| / >）');
      if (/^&[\w-]+(\s|$)/.test(val) || /^\*[\w-]+$/.test(val)) throw new Error('暂不支持 YAML 锚点/别名（& / *），请先展开后再转换');
      if (key in obj) throw new Error(`YAML 键「${key}」重复定义，请删掉其中一个`);
      if (val) obj[key] = parseScalar(val);
      else if (pos < lines.length && lines[pos].indent > indent) obj[key] = parseBlock(lines[pos].indent);
      else if (pos < lines.length && lines[pos].indent === indent && lines[pos].content.startsWith('- ')) obj[key] = parseBlock(indent);
      else obj[key] = null;
    }
    return obj;
  }
  const result = parseBlock(lines[0].indent);
  if (pos < lines.length) throw new Error(`第 ${pos + 1} 处缩进不一致，无法解析`);
  return result;
}

function yamlScalar(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'boolean' || typeof v === 'number') return String(v);
  const s = String(v);
  if (s === '' || /[:#\[\]{},&*!|>'"%@`]/.test(s) || /^\s|\s$/.test(s)
    || /[\n\r\t]/.test(s)
    || /^(true|false|null|~|yes|no|on|off|y|n)$/i.test(s)
    || /^-?(\d[\d_]*)?(\.\d+)?([eE][-+]?\d+)?$/.test(s)
    || /^-?0[xo][0-9a-fA-F_]+$/i.test(s)
    || /^\d{4}-\d{2}-\d{2}([T ].*)?$/.test(s)
    || /^[-?:,\[\]{}#&*!|>'"%@`]/.test(s)) return JSON.stringify(s);
  return s;
}
export function toYaml(value, indent = 0) {
  const pad = '  '.repeat(indent);
  if (Array.isArray(value)) {
    if (!value.length) return '[]';
    return value.map((item) => {
      if (Array.isArray(item)) return `${pad}- [${item.map((x) => (x && typeof x === 'object' ? JSON.stringify(x) : yamlScalar(x))).join(', ')}]`;
      if (item && typeof item === 'object') {
        const body = toYaml(item, indent + 1);
        return `${pad}- ${body.trimStart()}`;
      }
      return `${pad}- ${yamlScalar(item)}`;
    }).join('\n');
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value);
    if (!entries.length) return '{}';
    return entries.map(([k, v]) => {
      if (v && typeof v === 'object' && Object.keys(v).length) return `${pad}${yamlScalar(k)}:\n${toYaml(v, indent + 1)}`;
      if (Array.isArray(v) && !v.length) return `${pad}${yamlScalar(k)}: []`;
      if (v && typeof v === 'object') return `${pad}${yamlScalar(k)}: {}`;
      return `${pad}${yamlScalar(k)}: ${yamlScalar(v)}`;
    }).join('\n');
  }
  return yamlScalar(value);
}

function tomlKey(k) {
  return /^[A-Za-z0-9_-]+$/.test(k) ? k : JSON.stringify(k);
}
function tomlScalar(v) {
  if (v === null || v === undefined) throw new Error('TOML 不支持 null，请先删除或改为空字符串再转换');
  if (typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'boolean' || typeof v === 'number') return String(v);
  if (Array.isArray(v)) return `[${v.map(tomlScalar).join(', ')}]`;
  if (v && typeof v === 'object') return `{ ${Object.entries(v).map(([k, x]) => `${tomlKey(k)} = ${tomlScalar(x)}`).join(', ')} }`;
  return '""';
}
const isTable = (v) => v && typeof v === 'object' && !Array.isArray(v);
const isArrayTable = (v) => Array.isArray(v) && v.length && v.every(isTable);
export function toToml(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('TOML 顶层必须是对象');
  const lines = [];
  // 关键顺序：标量必须在任何 [表]/[[数组表]] 之前输出，否则会被吞进表内
  const emitBody = (table, path) => {
    for (const [k, v] of Object.entries(table)) {
      if (!isTable(v) && !isArrayTable(v)) lines.push(`${tomlKey(k)} = ${tomlScalar(v)}`);
    }
    for (const [k, v] of Object.entries(table)) {
      if (isArrayTable(v)) {
        for (const item of v) {
          lines.push('', `[[${path ? path + '.' : ''}${tomlKey(k)}]]`);
          emitBody(item, `${path ? path + '.' : ''}${tomlKey(k)}`);
        }
      }
    }
    for (const [k, v] of Object.entries(table)) {
      if (isTable(v)) {
        const p = `${path ? path + '.' : ''}${tomlKey(k)}`;
        lines.push('', `[${p}]`);
        emitBody(v, p);
      }
    }
  };
  emitBody(obj, '');
  return lines.join('\n').trim() + '\n';
}

function tomlValue(s) {
  s = s.trim();
  if (!s) throw new Error('TOML 值为空，请检查等号后是否缺少值');
  if (s.startsWith('{')) {
    if (!s.endsWith('}')) throw new Error(`TOML 内联表未闭合：${s}`);
    const inner = s.slice(1, -1).trim();
    const obj = {};
    if (inner) for (const part of splitTop(inner)) {
      const eq = part.indexOf('=');
      if (eq < 0) throw new Error(`TOML 内联表无法解析：${part.trim()}`);
      obj[unquoteKey(part.slice(0, eq))] = tomlValue(part.slice(eq + 1));
    }
    return obj;
  }
  if (s.startsWith('[')) {
    if (!s.endsWith(']')) throw new Error(`TOML 数组未闭合（暂不支持跨行数组）：${s}`);
    const inner = s.slice(1, -1).trim();
    return inner ? splitTop(inner).map(tomlValue) : [];
  }
  if (/^-?0b[01_]+$/.test(s)) return parseInt(s.replace(/_/g, '').replace('0b', ''), 2) * (s.startsWith('-') ? -1 : 1);
  if (/^-?(inf|nan)$/i.test(s)) throw new Error(`TOML 值 ${s} 无法用 JSON 表示（JSON 没有无穷/NaN），请先改成字符串或数字`);
  return parseScalar(s);
}
function splitDotted(path) {
  const parts = []; let cur = '', quote = null;
  for (const ch of path) {
    if (quote) { cur += ch; if (ch === quote) quote = null; }
    else if (ch === '"' || ch === "'") { quote = ch; cur += ch; }
    else if (ch === '.') { parts.push(cur); cur = ''; }
    else cur += ch;
  }
  if (cur.trim()) parts.push(cur);
  return parts.map((x) => unquoteKey(x.trim()));
}

function stripTomlComment(s) {
  let quote = null;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quote) { if (ch === quote && s[i - 1] !== '\\') quote = null; }
    else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '#' && i > 0 && /\s/.test(s[i - 1])) return s.slice(0, i).trimEnd();
  }
  return s;
}
export function parseToml(text) {
  const root = {};
  let current = root;
  const setPath = (path, isArray) => {
    let node = root;
    const parts = splitDotted(path);
    for (let i = 0; i < parts.length - 1; i++) {
      node[parts[i]] = node[parts[i]] || {};
      if (Array.isArray(node[parts[i]])) node = node[parts[i]][node[parts[i]].length - 1];
      else node = node[parts[i]];
    }
    const last = parts[parts.length - 1];
    if (isArray) { (node[last] ||= []).push({}); return node[last][node[last].length - 1]; }
    if (node[last] && node[last].__defined) throw new Error(`TOML 表 [${path}] 重复定义，请合并成一个`);
    node[last] = node[last] || {};
    Object.defineProperty(node[last], '__defined', { value: true, enumerable: false });
    return node[last];
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const arrTable = line.match(/^\[\[(.+)\]\]$/);
    const table = line.match(/^\[(.+)\]$/);
    if (arrTable) { current = setPath(arrTable[1], true); continue; }
    if (table) { current = setPath(table[1], false); continue; }
    const eq = line.indexOf('=');
    if (eq < 0) throw new Error(`无法解析这一行：${line}`);
    const keyParts = splitDotted(line.slice(0, eq));
    let val = line.slice(eq + 1).trim();
    if (!val) throw new Error(`「${keyParts.join('.')}」的值为空，请检查等号后是否缺少值`);
    if (val.startsWith('\"\"\"') || val.startsWith("'''")) throw new Error('暂不支持 TOML 多行字符串（\"\"\" / \'\'\'），请先改成单行字符串');
    val = stripTomlComment(val);
    let target = current;
    for (let i = 0; i < keyParts.length - 1; i++) target = target[keyParts[i]] ||= {};
    const lastKey = keyParts[keyParts.length - 1];
    if (lastKey in target) throw new Error(`TOML 键「${keyParts.join('.')}」重复定义，请删掉其中一个`);
    target[lastKey] = tomlValue(val);
  }
  return root;
}
