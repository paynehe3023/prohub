<template>
  <div class="theme-page max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="数据工坊" />
    <div class="liquid-glass p-5 sm:p-6 space-y-4">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconTable class="w-4 h-4 text-ios-blue" /> 纯前端 · 数据不上传
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">JSON / CSV / YAML / TOML 数据工坊</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">JSON 数组转表格与 CSV、CSV 转 JSON，JSON 与 YAML/TOML 配置文件互转，粘贴即转换。</p>
      </div>

      <div class="flex flex-wrap gap-2">
        <button v-for="t in tabs" :key="t.key" type="button" @click="tab = t.key"
          class="px-4 py-2 rounded-full text-[0.875rem] font-medium transition-all"
          :class="tab === t.key ? 'bg-ios-blue text-white shadow-md shadow-ios-blue/20' : 'liquid-glass-inset text-zinc-300 hover:text-white'">
          {{ t.label }}
        </button>
        <label class="px-4 py-2 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition cursor-pointer">
          导入文件
          <input type="file" class="hidden" accept=".json,.csv,.txt,.yml,.yaml,.toml" @change="onFile" />
        </label>
      </div>

      <textarea v-model="input" rows="8" spellcheck="false"
        class="w-full px-4 py-3.5 rounded-[18px] liquid-glass-inset text-zinc-100 placeholder:text-zinc-500 outline-none resize-y font-mono text-[0.8125rem] leading-relaxed"
        :placeholder="placeholderText"></textarea>

      <p v-if="error" class="text-[0.875rem] text-ios-red">{{ error }}</p>
      <p v-if="notice" class="text-[0.875rem] text-ios-orange">{{ notice }}</p>

      <template v-if="configOutput">
        <div class="flex items-center gap-2">
          <span class="text-[0.8125rem] text-zinc-400">转换结果</span><span class="flex-1"></span>
          <button type="button" class="px-4 py-2 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition" @click="copy(configOutput)">{{ copied==='ok' ? '已复制' : copied==='fail' ? '复制失败，请手动复制' : '复制' }}</button>
          <button type="button" class="px-4 py-2 rounded-full bg-ios-blue text-white text-[0.875rem] font-medium active:scale-[0.97] transition" @click="downloadConfig">下载</button>
        </div>
        <pre class="overflow-auto max-h-[50vh] rounded-[18px] liquid-glass-inset p-4 font-mono text-[0.8125rem] leading-relaxed text-zinc-100">{{ configOutput }}</pre>
      </template>

      <template v-if="table">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-[0.8125rem] text-zinc-400">{{ table.rows.length }} 行 · {{ table.cols.length }} 列</span>
          <span class="flex-1"></span>
          <button type="button" class="px-4 py-2 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition" @click="copy(output)">
            {{ copied==='ok' ? '已复制' : copied==='fail' ? '复制失败，请手动复制' : (tab === 'json2csv' ? '复制 CSV' : '复制 JSON') }}
          </button>
          <button type="button" class="px-4 py-2 rounded-full bg-ios-blue text-white text-[0.875rem] font-medium active:scale-[0.97] transition" @click="download">
            下载 {{ tab === 'json2csv' ? '.csv' : '.json' }}
          </button>
        </div>
        <div class="overflow-auto max-h-[50vh] rounded-[18px] liquid-glass-inset">
          <table class="w-full text-[0.8125rem]">
            <thead class="sticky top-0 bg-black/40 backdrop-blur">
              <tr><th v-for="c in table.cols" :key="c" class="px-3.5 py-2.5 text-left font-semibold text-zinc-200 whitespace-nowrap">{{ c }}</th></tr>
            </thead>
            <tbody>
              <tr v-for="(row, i) in table.rows.slice(0, 200)" :key="i" class="border-t border-white/5">
                <td v-for="c in table.cols" :key="c" class="px-3.5 py-2 text-zinc-300 whitespace-nowrap">{{ row[c] ?? '' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-if="table.rows.length > 200" class="text-[0.8125rem] text-zinc-500">预览只显示前 200 行，导出包含全部 {{ table.rows.length }} 行。</p>
      </template>
    </div>
  </div>
</template>

<script setup>
import { copyText } from '../../lib/clipboard-copy';
import { ref, computed } from 'vue';
import { IconTable } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { saveBlob } from '../../lib/download';
import { parseYaml, toYaml, parseToml, toToml } from '../../lib/config-convert';

const tabs = [
  { key: 'json2csv', label: 'JSON → 表格 / CSV' },
  { key: 'csv2json', label: 'CSV → JSON' },
  { key: 'json2yaml', label: 'JSON → YAML' },
  { key: 'yaml2json', label: 'YAML → JSON' },
  { key: 'json2toml', label: 'JSON → TOML' },
  { key: 'toml2json', label: 'TOML → JSON' },
];
const CONFIG_TABS = new Set(['json2yaml', 'yaml2json', 'json2toml', 'toml2json']);
const tab = ref('json2csv');
const input = ref('');
const copied = ref('');
const placeholderText = computed(() => ({
  json2csv: '[{"name":"张三","age":28},{"name":"李四","age":31}]',
  csv2json: 'name,age\n张三,28\n李四,31',
  json2yaml: '{"name":"myapp","port":8080,"db":{"host":"localhost"}}',
  yaml2json: 'name: myapp\nport: 8080\ndb:\n  host: localhost',
  json2toml: '{"name":"myapp","port":8080,"db":{"host":"localhost"}}',
  toml2json: 'name = "myapp"\nport = 8080\n\n[db]\nhost = "localhost"',
}[tab.value]));

const fileError = ref('');
async function onFile(e) {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  fileError.value = '';
  if (f.size > 10 * 1024 * 1024) { fileError.value = `文件 ${(f.size / 1048576).toFixed(1)}MB 超过 10MB 上限，浏览器处理会卡死，请拆分后再导入`; return; }
  try {
    const buf = await f.arrayBuffer();
    let text = new TextDecoder('utf-8').decode(buf);
    // Excel 导出的 CSV 常是 GBK：UTF-8 解出大量替换符时按 GBK 重解
    if ((text.match(/\uFFFD/g) || []).length > 3) {
      try { text = new TextDecoder('gbk').decode(buf); } catch { /* 保持 UTF-8 结果 */ }
    }
    input.value = text.replace(/^\uFEFF/, '');
  } catch { fileError.value = '文件读取失败，请确认文件未损坏'; return; }
  if (/\.csv$/i.test(f.name)) tab.value = 'csv2json';
  else if (/\.ya?ml$/i.test(f.name)) tab.value = 'yaml2json';
  else if (/\.toml$/i.test(f.name)) tab.value = 'toml2json';
  else if (/\.json$/i.test(f.name)) tab.value = 'json2csv';
}

function flatten(obj, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      if (!Object.keys(v).length) out[key] = '';
      else flatten(v, key, out);
    } else if (key in out) {
      // {"a.b":1,"a":{"b":2}} 拍平后同名，后者加后缀避免静默覆盖
      let alt = key + ' (2)';
      let n = 3;
      while (alt in out) alt = `${key} (${n++})`;
      out[alt] = Array.isArray(v) ? JSON.stringify(v) : v;
    } else out[key] = Array.isArray(v) ? JSON.stringify(v) : v;
  }
  return out;
}

function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; }
        else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"' && cell === '') inQuotes = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (inQuotes) throw new Error('CSV 有未闭合的引号，检查带引号的单元格是否完整');
  row.push(cell);
  if (row.length > 1 || row[0] !== '') rows.push(row);
  return rows;
}

const parsed = computed(() => {
  const text = input.value.trim();
  if (!text) return { table: null, error: '' };
  if (CONFIG_TABS.has(tab.value)) return { table: null, error: '' };
  try {
    if (tab.value === 'json2csv') {
      const data = JSON.parse(text);
      const arr = Array.isArray(data) ? data : [data];
      if (!arr.length || arr.some((x) => !x || typeof x !== 'object' || Array.isArray(x))) {
        throw new Error('需要 JSON 对象数组，例如 [{"name":"张三"}]');
      }
      const rows = arr.map((x) => flatten(x));
      const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
      return { table: { cols, rows }, error: '' };
    }
    const raw = parseCsv(text);
    if (raw.length < 2) throw new Error('CSV 至少需要表头和一行数据');
    const notes = [];
    const seen = new Map();
    const cols = raw[0].map((c) => {
      let name = c.trim() || '列';
      if (seen.has(name)) { const n = seen.get(name) + 1; seen.set(name, n); notes.push(`表头「${name}」重复，已改名为「${name} (${n})」避免数据被覆盖`); name = `${name} (${n})`; }
      else seen.set(name, 1);
      return name;
    });
    const maxCols = Math.max(...raw.map((r) => r.length));
    while (cols.length < maxCols) { cols.push(`列${cols.length + 1}`); notes.push('有数据行比表头多出单元格，已自动补列，未丢数据'); }
    const rows = raw.slice(1).map((r) => Object.fromEntries(cols.map((c, i) => [c, r[i] ?? ''])));
    return { table: { cols, rows }, error: '', notice: [...new Set(notes)].join('；') };
  } catch (e) {
    return { table: null, error: e.message };
  }
});
const table = computed(() => parsed.value.table);
const error = computed(() => fileError.value || parsed.value.error || configParsed.value.error);
const notice = computed(() => parsed.value.notice || '');

const output = computed(() => {
  if (!table.value) return '';
  const { cols, rows } = table.value;
  if (tab.value === 'csv2json') return JSON.stringify(rows, null, 2);
  const escCell = (v) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.map(escCell).join(','), ...rows.map((r) => cols.map((c) => escCell(r[c])).join(','))].join('\n');
});

const configParsed = computed(() => {
  const text = input.value.trim();
  if (!text || !CONFIG_TABS.has(tab.value)) return { out: '', error: '' };
  try {
    if (tab.value === 'json2yaml') return { out: toYaml(JSON.parse(text)) + '\n', error: '' };
    if (tab.value === 'yaml2json') return { out: JSON.stringify(parseYaml(text), null, 2), error: '' };
    if (tab.value === 'json2toml') return { out: toToml(JSON.parse(text)), error: '' };
    return { out: JSON.stringify(parseToml(text), null, 2), error: '' };
  } catch (e) { return { out: '', error: e.message }; }
});
const configOutput = computed(() => configParsed.value.out);
async function downloadConfig() {
  const ext = { json2yaml: 'yml', yaml2json: 'json', json2toml: 'toml', toml2json: 'json' }[tab.value];
  await saveBlob(new Blob([configOutput.value], { type: 'text/plain' }), `config.${ext}`);
}
async function copy(t) {
  copied.value = (await copyText(t)) ? 'ok' : 'fail';
  
  setTimeout(() => { copied.value = ''; }, 1500);
}
async function download() {
  const isCsv = tab.value === 'json2csv';
  const blob = new Blob([(isCsv ? '\ufeff' : '') + output.value], { type: isCsv ? 'text/csv' : 'application/json' });
  await saveBlob(blob, isCsv ? 'data.csv' : 'data.json');
}
</script>
