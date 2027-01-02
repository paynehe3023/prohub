<template>
  <div class="theme-page max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="表格工作台" />
    <div class="liquid-glass p-5 sm:p-6 space-y-5">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconTable class="w-4 h-4 text-ios-blue" /> 纯前端本地处理 · 文件不上传服务器
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">表格工作台</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">
          Excel / CSV 多表合并、按列拆分、去重、互转、两表对比找差异。工资表、客户名单这类敏感表全程只在你的浏览器里处理，断网也能用。
        </p>
      </div>

      <div class="scroll-fade-x no-scrollbar flex gap-2 overflow-x-auto pb-1 -mx-1 px-1" role="tablist">
        <button v-for="t in tabs" :key="t.id" type="button" role="tab" :aria-selected="tab === t.id"
          class="shrink-0 px-4 min-h-[40px] rounded-full text-[0.875rem] font-medium transition"
          :class="tab === t.id ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300'"
          @click="tab = t.id">{{ t.label }}</button>
      </div>

      <div class="flex flex-wrap items-center gap-3 text-[0.8125rem] text-zinc-300">
        <span>表头行数</span>
        <div class="flex gap-1">
          <button v-for="n in [0, 1, 2]" :key="n" type="button" class="px-3 min-h-[32px] rounded-full"
            :class="headerRows === n ? 'bg-ios-blue text-white' : 'liquid-glass-inset'" @click="headerRows = n">{{ n === 0 ? '无表头' : n + ' 行' }}</button>
        </div>
        <span class="text-zinc-500">报表第一行是大标题时选 2 行</span>
      </div>

      <!-- 合并 -->
      <section v-if="tab === 'merge'" class="space-y-4">
        <DropZone :multiple="true" hint="拖入多个 .xlsx / .csv（可多选），12 个月月报合成一张年报" @files="addFiles" />
        <FileList :files="files" @remove="removeFile" />
        <div class="flex flex-wrap gap-2 items-center text-[0.8125rem]">
          <span class="text-zinc-300">对齐方式</span>
          <button type="button" class="px-3 min-h-[32px] rounded-full" :class="align === 'name' ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300'" @click="align = 'name'">按表头名对齐（推荐）</button>
          <button type="button" class="px-3 min-h-[32px] rounded-full" :class="align === 'pos' ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300'" @click="align = 'pos'">按列位置</button>
        </div>
        <p class="text-[0.75rem] text-zinc-500">每个文件取第一张工作表合并；多 sheet 文件请先拆开或用「转换」逐个导出。列序不同用按表头名对齐不会错位，某表缺的列自动留空。</p>
        <ResultBlock v-if="mergeResult" :result="mergeResult" :note="`共 ${mergeResult.data.length} 行 × ${mergeResult.headers.length} 列`" @export="(fmt) => doExport(mergeResult, '合并结果', fmt)" />
      </section>

      <!-- 拆分 -->
      <section v-else-if="tab === 'split'" class="space-y-4">
        <DropZone :multiple="false" hint="拖入一张总表 .xlsx / .csv，按某一列的值拆成多个文件打包 ZIP" @files="(f) => setSingle(f)" />
        <FileList :files="files.slice(0, 1)" @remove="removeFile" />
        <div v-if="singleTable" class="flex flex-wrap gap-2 items-center text-[0.8125rem]">
          <span class="text-zinc-300">按哪一列拆</span>
          <select v-model.number="splitCol" class="liquid-glass-inset rounded-full px-3 min-h-[36px] text-zinc-100 bg-transparent">
            <option v-for="(h, i) in singleTable.headers" :key="i" :value="i">{{ h }}</option>
          </select>
          <span class="text-zinc-400">将拆成 {{ splitGroups.length }} 个文件</span>
          <button type="button" class="px-4 min-h-[36px] rounded-full bg-ios-blue text-white font-medium disabled:opacity-40" :disabled="!splitGroups.length || busy" @click="exportSplit">导出 ZIP</button>
        </div>
        <PreviewTable v-if="singleTable" :headers="singleTable.headers" :data="singleTable.data" />
      </section>

      <!-- 去重 -->
      <section v-else-if="tab === 'dedupe'" class="space-y-4">
        <DropZone :multiple="true" hint="拖入一个或多个 .xlsx / .csv（多个先按表头合并再去重）" @files="addFiles" />
        <FileList :files="files" @remove="removeFile" />
        <div v-if="mergedForDedupe" class="flex flex-wrap gap-3 items-center text-[0.8125rem] text-zinc-300">
          <span>判重依据</span>
          <select v-model.number="dedupeCol" class="liquid-glass-inset rounded-full px-3 min-h-[36px] text-zinc-100 bg-transparent">
            <option :value="-1">整行完全相同</option>
            <option v-for="(h, i) in mergedForDedupe.headers" :key="i" :value="i">按「{{ h }}」列</option>
          </select>
          <label class="flex items-center gap-1.5 cursor-pointer"><input v-model="ignoreCase" type="checkbox" class="w-4 h-4 accent-[#0a84ff]" /> 忽略大小写与首尾空格</label>
        </div>
        <ResultBlock v-if="dedupeResult" :result="dedupeResult" :note="`原 ${mergedForDedupe.data.length} 行，去掉重复 ${dedupeRemoved} 行，剩 ${dedupeResult.data.length} 行（保留先出现的一条）`" @export="(fmt) => doExport(dedupeResult, '去重结果', fmt)" />
      </section>

      <!-- 转换 -->
      <section v-else-if="tab === 'convert'" class="space-y-4">
        <DropZone :multiple="true" hint="拖入 .xlsx 转 CSV，或 .csv 转 xlsx（多文件打包 ZIP）" @files="addFiles" />
        <FileList :files="files" @remove="removeFile" />
        <div v-if="files.length" class="flex flex-wrap gap-2">
          <button type="button" class="px-4 min-h-[40px] rounded-full bg-ios-blue text-white font-medium disabled:opacity-40" :disabled="busy" @click="convertAll('csv')">全部转 CSV</button>
          <button type="button" class="px-4 min-h-[40px] rounded-full liquid-glass-inset text-zinc-100 font-medium disabled:opacity-40" :disabled="busy" @click="convertAll('xlsx')">全部转 xlsx</button>
        </div>
        <p class="text-[0.75rem] text-zinc-500">转换取每个文件的第一张工作表。CSV 带 BOM，Excel 打开中文不乱码。</p>
      </section>

      <!-- 对比 -->
      <section v-else-if="tab === 'compare'" class="space-y-4">
        <div class="grid sm:grid-cols-2 gap-3">
          <div>
            <p class="text-[0.8125rem] text-zinc-300 mb-2">旧表（A）{{ compareA ? '：' + compareA.name : '' }}</p>
            <DropZone :multiple="false" hint="拖入旧表" @files="(f) => setCompare('A', f)" />
          </div>
          <div>
            <p class="text-[0.8125rem] text-zinc-300 mb-2">新表（B）{{ compareB ? '：' + compareB.name : '' }}</p>
            <DropZone :multiple="false" hint="拖入新表" @files="(f) => setCompare('B', f)" />
          </div>
        </div>
        <div v-if="compareTablesData" class="flex flex-wrap gap-3 items-center text-[0.8125rem] text-zinc-300">
          <span>主键列（工号/手机号等唯一标识）</span>
          <select v-model.number="keyCol" class="liquid-glass-inset rounded-full px-3 min-h-[36px] text-zinc-100 bg-transparent">
            <option v-for="(h, i) in compareTablesData.a.headers" :key="i" :value="i">{{ h }}</option>
          </select>
        </div>
        <div v-if="compareResult" class="space-y-3">
          <div class="flex flex-wrap gap-2 text-[0.8125rem]">
            <span class="px-3 py-1.5 rounded-full bg-emerald-500/20 text-emerald-300">新增 {{ compareResult.added.length }} 行</span>
            <span class="px-3 py-1.5 rounded-full bg-red-500/20 text-red-300">删除 {{ compareResult.deleted.length }} 行</span>
            <span class="px-3 py-1.5 rounded-full bg-amber-500/20 text-amber-300">修改 {{ compareResult.modified.length }} 行</span>
            <button type="button" class="px-4 min-h-[36px] rounded-full bg-ios-blue text-white font-medium" @click="exportCompare">导出对比结果 xlsx</button>
          </div>
          <p v-if="compareResult.dupA.length || compareResult.dupB.length" class="text-[0.75rem] text-amber-300">注意：主键有重复（旧表 {{ compareResult.dupA.length }} 个、新表 {{ compareResult.dupB.length }} 个），重复行只按第一条对比。</p>
          <div v-if="compareResult.modified.length" class="liquid-glass-inset rounded-2xl p-3 max-h-64 overflow-auto text-[0.8125rem] text-zinc-300 space-y-1">
            <p v-for="m in compareResult.modified.slice(0, 50)" :key="m.key">
              <b class="text-zinc-100">{{ m.key }}</b>：{{ m.changes.map((c) => `${c.col} ${c.from || '（空）'} → ${c.to || '（空）'}`).join('；') }}
            </p>
          </div>
        </div>
      </section>

      <p v-if="error" class="text-[0.875rem] text-red-400" role="alert">{{ error }}</p>
      <p v-if="notice" class="text-[0.875rem] text-emerald-400">{{ notice }}</p>

      <div class="liquid-glass-inset rounded-2xl p-4 text-[0.75rem] text-zinc-500 leading-relaxed space-y-1">
        <p>边界如实说：公式只取 Excel 上次保存的计算值，不重新计算；单元格样式、合并单元格、图表、宏不保留，导出的是干净数据表。身份证/手机号等长数字按文本保留，不会变科学计数。</p>
        <p>单文件上限 20MB、10 万行、200 列；旧版 .xls 请先在 Excel/WPS 里另存为 .xlsx。处理前建议留一份原文件副本。</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, defineComponent, h } from 'vue';
import { IconTable } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { saveBlob } from '../../lib/download';
import {
  splitHeader, mergeTables, splitByColumn, dedupeRows, compareTables as compareLib,
  parseDelimited, toCsv, safeFileName, cellText, isLongDigitString, MAX_FILE_BYTES, MAX_ROWS, MAX_COLS,
} from '../../lib/spreadsheet.js';

const tabs = [
  { id: 'merge', label: '多表合并' }, { id: 'split', label: '按列拆分' }, { id: 'dedupe', label: '去重' },
  { id: 'convert', label: 'xlsx ↔ CSV' }, { id: 'compare', label: '两表对比' },
];
const tab = ref('merge');
const headerRows = ref(1);
const align = ref('name');
const files = ref([]); // {name, rows}
const error = ref(''); const notice = ref(''); const busy = ref(false);
const splitCol = ref(0); const dedupeCol = ref(-1); const ignoreCase = ref(true); const keyCol = ref(0);
const compareA = ref(null); const compareB = ref(null);

const DropZone = defineComponent({
  props: { multiple: Boolean, hint: String },
  emits: ['files'],
  setup(props, { emit }) {
    const over = ref(false);
    const pick = () => {
      const input = document.createElement('input');
      input.type = 'file'; input.multiple = props.multiple; input.accept = '.xlsx,.csv,.tsv,.txt';
      input.onchange = () => emit('files', [...input.files]);
      input.click();
    };
    return () => h('div', {
      class: `rounded-2xl border-2 border-dashed p-6 text-center cursor-pointer transition ${over.value ? 'border-ios-blue bg-ios-blue/10' : 'border-zinc-600/50'}`,
      onClick: pick,
      onDragover: (e) => { e.preventDefault(); over.value = true; },
      onDragleave: () => { over.value = false; },
      onDrop: (e) => { e.preventDefault(); over.value = false; emit('files', [...e.dataTransfer.files]); },
    }, [h('p', { class: 'text-[0.875rem] text-zinc-300' }, props.hint), h('p', { class: 'text-[0.75rem] text-zinc-500 mt-1' }, '文件只在浏览器本地解析，不上传')]);
  },
});

const FileList = defineComponent({
  props: { files: Array },
  emits: ['remove'],
  setup(props, { emit }) {
    return () => props.files.length ? h('ul', { class: 'space-y-1.5' }, props.files.map((f, i) => h('li', { key: i, class: 'flex items-center gap-2 text-[0.8125rem] text-zinc-300 liquid-glass-inset rounded-xl px-3 py-2' }, [
      h('span', { class: 'flex-1 truncate' }, f.name),
      h('span', { class: 'text-zinc-500' }, `${Math.max(0, f.rows.length - 1)} 行数据`),
      h('button', { type: 'button', class: 'text-red-400 px-2 min-h-[32px]', onClick: () => emit('remove', i) }, '移除'),
    ]))) : null;
  },
});

const PreviewTable = defineComponent({
  props: { headers: Array, data: Array },
  setup(props) {
    return () => h('div', { class: 'overflow-auto max-h-72 rounded-2xl liquid-glass-inset' }, [
      h('table', { class: 'min-w-full text-[0.75rem] text-zinc-300' }, [
        h('thead', [h('tr', props.headers.map((hd, i) => h('th', { key: i, class: 'px-3 py-2 text-left font-semibold text-zinc-100 whitespace-nowrap sticky top-0 bg-zinc-800/80' }, hd)))]),
        h('tbody', props.data.slice(0, 20).map((r, ri) => h('tr', { key: ri, class: 'border-t border-zinc-700/40' },
          props.headers.map((_, ci) => h('td', { key: ci, class: 'px-3 py-1.5 whitespace-nowrap max-w-[220px] truncate' }, cellText(r[ci])))))),
      ]),
      props.data.length > 20 ? h('p', { class: 'px-3 py-2 text-zinc-500' }, `预览前 20 行，共 ${props.data.length} 行`) : null,
    ]);
  },
});

const ResultBlock = defineComponent({
  props: { result: Object, note: String },
  emits: ['export'],
  setup(props, { emit }) {
    return () => h('div', { class: 'space-y-3' }, [
      h('div', { class: 'flex flex-wrap items-center gap-3' }, [
        h('span', { class: 'text-[0.8125rem] text-zinc-300' }, props.note),
        h('button', { type: 'button', class: 'px-4 min-h-[40px] rounded-full bg-ios-blue text-white font-medium', onClick: () => emit('export', 'xlsx') }, '导出 xlsx'),
        h('button', { type: 'button', class: 'px-4 min-h-[40px] rounded-full liquid-glass-inset text-zinc-100 font-medium', onClick: () => emit('export', 'csv') }, '导出 CSV'),
      ]),
      h(PreviewTable, { headers: props.result.headers, data: props.result.data }),
    ]);
  },
});

async function readFile(file) {
  if (file.size > MAX_FILE_BYTES) throw new Error(`「${file.name}」超过 20MB 上限`);
  const ext = file.name.split('.').pop().toLowerCase();
  let rows;
  if (ext === 'csv' || ext === 'tsv' || ext === 'txt') {
    rows = parseDelimited(await file.text());
  } else if (ext === 'xlsx' || ext === 'xlsm') {
    const XLSX = await import('xlsx');
    let wb;
    try { wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true }); }
    catch { throw new Error(`「${file.name}」解析失败，文件可能损坏或不是真正的 xlsx`); }
    const ws = wb.Sheets[wb.SheetNames[0]];
    if (!ws) throw new Error(`「${file.name}」里没有工作表`);
    rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
  } else if (ext === 'xls') {
    throw new Error(`「${file.name}」是旧版 .xls，请先在 Excel/WPS 里另存为 .xlsx`);
  } else {
    throw new Error(`不支持「${file.name}」的格式，只支持 .xlsx / .csv`);
  }
  rows = rows.filter((r) => r.some((c) => cellText(c).trim() !== ''));
  if (!rows.length) throw new Error(`「${file.name}」是空表，没有可处理的数据`);
  if (rows.length > MAX_ROWS) throw new Error(`「${file.name}」超过 10 万行上限（${rows.length} 行）`);
  if (Math.max(...rows.map((r) => r.length)) > MAX_COLS) throw new Error(`「${file.name}」超过 200 列上限`);
  return { name: file.name, rows };
}

async function addFiles(list) {
  error.value = ''; notice.value = '';
  for (const f of list) {
    try { files.value.push(await readFile(f)); }
    catch (e) { error.value = e.message; }
  }
}
async function setSingle(list) {
  error.value = '';
  if (!list.length) return;
  try { files.value = [await readFile(list[0])]; splitCol.value = 0; }
  catch (e) { error.value = e.message; }
}
async function setCompare(which, list) {
  error.value = '';
  if (!list.length) return;
  try {
    const f = await readFile(list[0]);
    if (which === 'A') compareA.value = f; else compareB.value = f;
  } catch (e) { error.value = e.message; }
}
function removeFile(i) { files.value.splice(i, 1); }

const tables = computed(() => files.value.map((f) => splitHeader(f.rows, headerRows.value)));
const mergeResult = computed(() => (tables.value.length ? mergeTables(tables.value, align.value) : null));
const singleTable = computed(() => tables.value[0] || null);
const splitGroups = computed(() => (singleTable.value ? splitByColumn(singleTable.value.headers, singleTable.value.data, splitCol.value) : []));
const mergedForDedupe = computed(() => (tables.value.length ? mergeTables(tables.value, 'name') : null));
const dedupeOut = computed(() => (mergedForDedupe.value
  ? dedupeRows(mergedForDedupe.value.data, dedupeCol.value, { ignoreCase: ignoreCase.value, trim: ignoreCase.value })
  : null));
const dedupeResult = computed(() => (dedupeOut.value ? { headers: mergedForDedupe.value.headers, data: dedupeOut.value.data } : null));
const dedupeRemoved = computed(() => dedupeOut.value?.removed ?? 0);
const compareTablesData = computed(() => (compareA.value && compareB.value
  ? { a: splitHeader(compareA.value.rows, headerRows.value), b: splitHeader(compareB.value.rows, headerRows.value) }
  : null));
const compareResult = computed(() => (compareTablesData.value
  ? compareLib(compareTablesData.value.a, compareTablesData.value.b, keyCol.value, keyCol.value)
  : null));

async function makeXlsxBlob(headers, data, sheetName = '数据') {
  const XLSX = await import('xlsx');
  const aoa = [headers, ...data];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  // 长数字串强制文本、日期保留日期类型，防科学计数/精度丢失
  aoa.forEach((row, r) => row.forEach((v, c) => {
    const ref = XLSX.utils.encode_cell({ r, c });
    if (isLongDigitString(v)) ws[ref] = { t: 's', v: v.trim() };
    else if (v instanceof Date) ws[ref] = { t: 'd', v, z: 'yyyy-mm-dd' };
  }));
  ws['!freeze'] = { xSplit: 0, ySplit: 1 };
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, safeFileName(sheetName).slice(0, 31));
  const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

async function doExport(result, baseName, fmt) {
  busy.value = true; error.value = '';
  try {
    if (fmt === 'csv') await saveBlob(new Blob([toCsv(result.headers, result.data)], { type: 'text/csv;charset=utf-8' }), `${baseName}.csv`);
    else await saveBlob(await makeXlsxBlob(result.headers, result.data), `${baseName}.xlsx`);
    notice.value = `已导出 ${baseName}.${fmt}（${result.data.length} 行）`;
  } catch (e) { error.value = `导出失败：${e.message}`; }
  busy.value = false;
}

async function exportSplit() {
  busy.value = true; error.value = '';
  try {
    const JSZip = (await import('jszip')).default;
    const zip = new JSZip();
    const used = new Map();
    for (const g of splitGroups.value) {
      let name = safeFileName(g.name);
      const n = (used.get(name) || 0) + 1; used.set(name, n);
      if (n > 1) name = `${name}(${n})`;
      zip.file(`${name}.xlsx`, await makeXlsxBlob(g.headers, g.data, g.name));
    }
    await saveBlob(await zip.generateAsync({ type: 'blob' }), '拆分结果.zip');
    notice.value = `已导出 ${splitGroups.value.length} 个文件打包 ZIP`;
  } catch (e) { error.value = `拆分导出失败：${e.message}`; }
  busy.value = false;
}

async function convertAll(fmt) {
  busy.value = true; error.value = '';
  try {
    const items = [];
    for (const f of files.value) {
      const t = splitHeader(f.rows, headerRows.value);
      const base = safeFileName(f.name.replace(/\.[^.]+$/, ''));
      items.push(fmt === 'csv'
        ? { name: `${base}.csv`, blob: new Blob([toCsv(t.headers, t.data)], { type: 'text/csv;charset=utf-8' }) }
        : { name: `${base}.xlsx`, blob: await makeXlsxBlob(t.headers, t.data) });
    }
    if (items.length === 1) await saveBlob(items[0].blob, items[0].name);
    else {
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();
      items.forEach((it) => zip.file(it.name, it.blob));
      await saveBlob(await zip.generateAsync({ type: 'blob' }), '转换结果.zip');
    }
    notice.value = `已转换 ${items.length} 个文件为 ${fmt}`;
  } catch (e) { error.value = `转换失败：${e.message}`; }
  busy.value = false;
}

async function exportCompare() {
  busy.value = true; error.value = '';
  try {
    const XLSX = await import('xlsx');
    const { a, b } = compareTablesData.value;
    const r = compareResult.value;
    const wb = XLSX.utils.book_new();
    const add = (name, headers, data) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([headers, ...data]), name);
    add('新增', b.headers, r.added);
    add('删除', a.headers, r.deleted);
    add('修改', [...b.headers, '变化说明'], r.modified.map((m) => [...m.row, m.changes.map((c) => `${c.col}: ${c.from || '（空）'} → ${c.to || '（空）'}`).join('；')]));
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
    await saveBlob(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), '对比结果.xlsx');
    notice.value = '已导出对比结果（新增/删除/修改三个工作表）';
  } catch (e) { error.value = `导出失败：${e.message}`; }
  busy.value = false;
}
</script>
