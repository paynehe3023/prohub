// JSON ↔ YAML / TOML 互转（纯前端，覆盖常见配置文件结构：嵌套对象、数组、标量）
// YAML 解析为子集实现：不支持锚点/多行块标量，遇到会报错提示。

function parseScalar(s) {
  s = s.trim();
  if (s === '' || s === '~' || /^null$/i.test(s)) return null;
  if (/^true$/i.test(s)) return true;
  if (/^false$/i.test(s)) return false;
  if (/^-?\d+$/.test(s)) return parseInt(s, 10);
  if (/^-?\d+\.\d+([eE][-+]?\d+)?$/.test(s)) return parseFloat(s);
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
      obj[unquoteKey(part.slice(0, j))] = parseScalar(part.slice(j + 1));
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
        const rest = lines[pos].content.slice(1).trim();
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
      const m = content.match(/^([^:]+):(\s+(.*))?$/);
      if (!m) throw new Error(`无法解析这一行：${content}`);
      const key = unquoteKey(m[1]);
      const val = (m[3] ?? '').trim();
      pos++;
      if (val === '|' || val === '>') throw new Error('暂不支持 YAML 多行块标量（| / >）');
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
  if (s === '' || /[:#\[\]{},&*!|>'"%@`]/.test(s) || /^\s|\s$/.test(s) || /^(true|false|null|~|-?\d+(\.\d+)?)$/i.test(s)) return JSON.stringify(s);
  return s;
}
export function toYaml(value, indent = 0) {
  const pad = '  '.repeat(indent);
  if (Array.isArray(value)) {
    if (!value.length) return '[]';
    return value.map((item) => {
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

function tomlScalar(v) {
  if (typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'boolean' || typeof v === 'number') return String(v);
  if (Array.isArray(v)) return `[${v.map(tomlScalar).join(', ')}]`;
  if (v && typeof v === 'object') return `{ ${Object.entries(v).map(([k, x]) => `${k} = ${tomlScalar(x)}`).join(', ')} }`;
  return '""';
}
export function toToml(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('TOML 顶层必须是对象');
  const lines = [];
  const tables = [];
  for (const [k, v] of Object.entries(obj)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) tables.push([k, v]);
    else if (Array.isArray(v) && v.length && v.every((x) => x && typeof x === 'object' && !Array.isArray(x))) {
      for (const item of v) { lines.push('', `[[${k}]]`); for (const [ik, iv] of Object.entries(item)) lines.push(`${ik} = ${tomlScalar(iv)}`); }
    } else lines.push(`${k} = ${tomlScalar(v)}`);
  }
  const emit = (path, table) => {
    lines.push('', `[${path}]`);
    const sub = [];
    for (const [k, v] of Object.entries(table)) {
      if (v && typeof v === 'object' && !Array.isArray(v)) sub.push([`${path}.${k}`, v]);
      else lines.push(`${k} = ${tomlScalar(v)}`);
    }
    for (const [p, t] of sub) emit(p, t);
  };
  for (const [k, v] of tables) emit(k, v);
  return lines.join('\n').trim() + '\n';
}

export function parseToml(text) {
  const root = {};
  let current = root;
  const setPath = (path, isArray) => {
    let node = root;
    const parts = path.split('.').map((p) => unquoteKey(p.trim()));
    for (let i = 0; i < parts.length - 1; i++) {
      node[parts[i]] = node[parts[i]] || {};
      if (Array.isArray(node[parts[i]])) node = node[parts[i]][node[parts[i]].length - 1];
      else node = node[parts[i]];
    }
    const last = parts[parts.length - 1];
    if (isArray) { (node[last] ||= []).push({}); return node[last][node[last].length - 1]; }
    node[last] = node[last] || {};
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
    const key = unquoteKey(line.slice(0, eq));
    let val = line.slice(eq + 1).trim();
    if (!val.startsWith('"') && val.includes(' #')) val = val.slice(0, val.indexOf(' #')).trim();
    current[key] = parseScalar(val.replace(/^'|'$/g, (m) => m));
  }
  return root;
}
