// SQL 格式化（纯前端）：关键字大写、子句换行、AND/OR 缩进；字符串与注释原样保留
const KEYWORDS = new Set(('select from where and or not null as on join inner left right full outer cross group by order having limit offset union all distinct insert into values update set delete create table primary key foreign references index view drop alter add column if exists case when then else end between like in is asc desc count sum avg max min now current_timestamp default auto_increment comment engine charset collate primary unique check constraint begin commit rollback transaction truncate replace show describe explain use database schema grant revoke int integer bigint smallint tinyint varchar char text datetime timestamp date time decimal float double boolean bool json blob enum').split(' '));
const CLAUSE = [
  ['group', 'by'], ['order', 'by'], ['insert', 'into'], ['delete', 'from'],
];
const CLAUSE1 = new Set(['select', 'from', 'where', 'having', 'limit', 'offset', 'union', 'values', 'set']);
const JOIN_STARTERS = new Set(['join', 'inner', 'left', 'right', 'full', 'cross']);

function tokenize(sql) {
  const tokens = [];
  const re = /(--[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/)|(\$([A-Za-z_]\w*)?\$[\s\S]*?\$\3\$|'(?:[^'\\]|\\.|'')*'|\"(?:[^\"\\]|\\.|\"\")*\"|`[^`]*`)|([A-Za-z_][A-Za-z0-9_$]*)|(\d+(?:\.\d+)?)|(\s+)|(->>|->|::|>=|<=|<>|!=|\|\||:=)|(.)/g;
  let m;
  while ((m = re.exec(sql))) {
    if (m[1]) tokens.push({ t: 'comment', v: m[1] });
    else if (m[2]) tokens.push({ t: 'string', v: m[2] });
    else if (m[4]) tokens.push({ t: 'word', v: m[4] });
    else if (m[5]) tokens.push({ t: 'num', v: m[5] });
    else if (m[6]) continue;
    else if (m[7]) tokens.push({ t: 'op', v: m[7] });
    else tokens.push({ t: 'sym', v: m[8] });
  }
  return tokens;
}

export function formatSql(sql, { uppercase = true } = {}) {
  const tokens = tokenize(sql.trim().replace(/;+\s*$/, ''));
  if (!tokens.length) return '';
  const lines = [];
  let cur = '', paren = 0, betweenPending = 0;
  const flush = () => { if (cur.trim()) lines.push(cur); cur = ''; };
  const kw = (w) => (uppercase ? w.toUpperCase() : w.toLowerCase());
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const lower = tok.t === 'word' ? tok.v.toLowerCase() : '';
    const next = tokens[i + 1]?.t === 'word' ? tokens[i + 1].v.toLowerCase() : '';
    const prev = tokens[i - 1]?.t === 'word' ? tokens[i - 1].v.toLowerCase() : '';
    const isClause2 = CLAUSE.some(([a, b]) => lower === a && next === b);
    const isClause2Second = CLAUSE.some(([a, b]) => prev === a && lower === b);
    const next2 = tokens[i + 2]?.t === 'word' ? tokens[i + 2].v.toLowerCase() : '';
    const isJoinPhrase = JOIN_STARTERS.has(lower) && (lower === 'join' || next === 'join' || (next === 'outer' && next2 === 'join'));
    const isJoinContinuation = JOIN_STARTERS.has(prev) || (prev === 'outer' && JOIN_STARTERS.has(tokens[i - 2]?.v?.toLowerCase() || ''));
    if (paren === 0 && !isClause2Second && !isJoinContinuation && (isClause2 || isJoinPhrase || CLAUSE1.has(lower)) && cur.trim()) flush();
    if (lower === 'between') betweenPending++;
    if (paren === 0 && (lower === 'and' || lower === 'or') && cur.trim()) {
      if (lower === 'and' && betweenPending > 0) betweenPending--;
      else { flush(); cur = ' '; }
    }
    let piece = tok.v;
    if (tok.t === 'word' && KEYWORDS.has(lower)) piece = kw(lower);
    if (tok.v === '(') paren++;
    if (tok.v === ')') paren = Math.max(0, paren - 1);
    if (!cur) cur = piece;
    else if (tok.v === ',' || tok.v === ')' || tok.v === ';') cur += piece;
    else if (cur.endsWith('(')) cur += piece;
    else if (tok.v === '(' && tokens[i - 1]?.t === 'word' && !['in', 'values', 'exists', 'select'].includes(tokens[i - 1].v.toLowerCase()) && !CLAUSE1.has(tokens[i - 1].v.toLowerCase())) cur += piece;
    else if (tok.v === '.') cur += piece;
    else if (cur.endsWith('.')) cur += piece;
    else if (tok.v === '::') cur += piece;
    else if (cur.endsWith('::')) cur += piece;
    else cur += ' ' + piece;
    if (tok.t === 'comment') flush();
  }
  flush();
  return lines.join('\n') + ';';
}

export function minifySql(sql) {
  const tokens = tokenize(sql.trim())
    .filter((t) => !(t.t === 'comment' && (t.v.startsWith('--') || t.v.startsWith('#'))));
  let out = '';
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const prev = tokens[i - 1];
    if (!out) { out = tok.v; continue; }
    if (tok.v === ',' || tok.v === ')' || tok.v === ';' || tok.v === '.' || tok.v === '::') out += tok.v;
    else if (prev.v === '(' || prev.v === '.' || prev.v === '::') out += tok.v;
    else if (tok.v === '(' && prev.t === 'word' && !['in', 'values', 'exists', 'select'].includes(prev.v.toLowerCase())) out += tok.v;
    else out += ' ' + tok.v;
  }
  return out;
}
