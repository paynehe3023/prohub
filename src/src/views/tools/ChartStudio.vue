<template>
  <div class="theme-page max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="数据图表生成器" />
    <div class="liquid-glass p-5 sm:p-6 space-y-5">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconChartBar class="w-4 h-4 text-ios-blue" /> 纯前端本地处理 · 数据不上传
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">数据图表生成器</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">
          粘贴 Excel 数据或上传表格，一键出柱状/折线/饼图/雷达图，导出高清 PNG 放进 PPT 和周报。第一列是分类，后面每列是一组数据。
        </p>
      </div>

      <div class="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-5">
        <div class="space-y-4 min-w-0">
          <div>
            <div class="flex flex-wrap gap-2 mb-2">
              <button type="button" class="px-3 min-h-[36px] rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-200" @click="loadSample">载入示例数据</button>
              <button type="button" class="px-3 min-h-[36px] rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-200" @click="pickFile">上传 xlsx / CSV</button>
            </div>
            <textarea v-model="rawText" rows="7" data-testid="chart-input"
              class="w-full liquid-glass-inset rounded-2xl p-3 text-[0.8125rem] text-zinc-100 bg-transparent outline-none font-mono"
              placeholder="从 Excel 复制数据直接粘贴到这里（第一行表头）&#10;月份&#9;销售额&#9;利润&#10;1月&#9;120&#9;30&#10;2月&#9;150&#9;42" />
            <p v-if="skipped" class="text-[0.75rem] text-amber-300 mt-1">有 {{ skipped }} 个非数值单元格已按空缺处理（图中断开/不计），请检查数据。</p>
            <p v-if="error" class="text-[0.8125rem] text-red-400 mt-1" role="alert">{{ error }}</p>
          </div>

          <div v-if="editableRows.length" class="overflow-auto max-h-56 rounded-2xl liquid-glass-inset">
            <table class="min-w-full text-[0.75rem]">
              <tbody>
                <tr v-for="(row, ri) in editableRows" :key="ri" :class="ri === 0 ? 'font-semibold text-zinc-100' : 'text-zinc-300 border-t border-zinc-700/40'">
                  <td v-for="(cell, ci) in row" :key="ci" class="p-0">
                    <input :value="cell" class="w-full min-w-[84px] bg-transparent px-3 py-1.5 outline-none focus:bg-ios-blue/10"
                      @input="editCell(ri, ci, $event.target.value)" />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="text-[0.75rem] text-zinc-500">上方小表格可直接改值，图表实时更新。</p>
        </div>

        <div class="space-y-4 min-w-0">
          <div class="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1" role="tablist">
            <button v-for="t in types" :key="t.id" type="button" role="tab" :aria-selected="type === t.id"
              class="shrink-0 px-3.5 min-h-[38px] rounded-full text-[0.8125rem] font-medium transition"
              :class="type === t.id ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300'"
              @click="type = t.id">{{ t.label }}</button>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <input v-model="title" placeholder="图表标题" class="liquid-glass-inset rounded-full px-4 min-h-[40px] text-[0.875rem] text-zinc-100 bg-transparent outline-none" />
            <input v-model="subtitle" placeholder="副标题（可选）" class="liquid-glass-inset rounded-full px-4 min-h-[40px] text-[0.875rem] text-zinc-100 bg-transparent outline-none" />
          </div>

          <div class="flex flex-wrap gap-x-4 gap-y-2 text-[0.8125rem] text-zinc-300 items-center">
            <span>配色</span>
            <div class="flex gap-1.5">
              <button v-for="(colors, name) in CHART_THEMES" :key="name" type="button" :aria-label="'配色 ' + name"
                class="w-9 h-9 rounded-full border-2 overflow-hidden flex" :class="theme === name ? 'border-ios-blue' : 'border-transparent'"
                @click="theme = name">
                <span v-for="c in colors.slice(0, 4)" :key="c" class="flex-1" :style="{ background: c }"></span>
              </button>
            </div>
            <label class="flex items-center gap-1.5 cursor-pointer"><input v-model="legend" type="checkbox" class="w-4 h-4 accent-[#0a84ff]" /> 图例</label>
            <label class="flex items-center gap-1.5 cursor-pointer"><input v-model="labels" type="checkbox" class="w-4 h-4 accent-[#0a84ff]" /> 数据标签</label>
            <label v-if="type === 'bar'" class="flex items-center gap-1.5 cursor-pointer"><input v-model="horizontal" type="checkbox" class="w-4 h-4 accent-[#0a84ff]" /> 横向</label>
            <label v-if="type === 'bar' || type === 'line' || type === 'area'" class="flex items-center gap-1.5 cursor-pointer"><input v-model="stack" type="checkbox" class="w-4 h-4 accent-[#0a84ff]" /> 堆叠</label>
            <label v-if="type === 'line' || type === 'area'" class="flex items-center gap-1.5 cursor-pointer"><input v-model="smooth" type="checkbox" class="w-4 h-4 accent-[#0a84ff]" /> 平滑曲线</label>
          </div>

          <div class="relative">
            <div ref="chartEl" data-testid="chart-box" class="w-full h-[380px] sm:h-[440px] rounded-2xl bg-white overflow-hidden"></div>
            <div v-if="chartLoading" role="status" aria-live="polite" class="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl bg-white/80 text-slate-500">
              <span class="h-8 w-8 animate-spin rounded-full border-[3px] border-slate-200 border-t-ios-blue" aria-hidden="true"></span>
              <span class="text-[0.8125rem]">图表加载中…</span>
            </div>
          </div>
          <p v-if="!series.length" class="text-[0.8125rem] text-zinc-500 text-center">还没有可画的数据：粘贴数据或点「载入示例数据」</p>

          <div class="flex flex-wrap gap-2">
            <button type="button" class="px-4 min-h-[42px] rounded-full bg-ios-blue text-white font-medium disabled:opacity-40" :disabled="!series.length" @click="exportPng">导出 PNG（3 倍高清）</button>
            <button type="button" class="px-4 min-h-[42px] rounded-full liquid-glass-inset text-zinc-100 font-medium disabled:opacity-40" :disabled="!series.length" @click="exportSvg">导出 SVG</button>
            <button type="button" class="px-4 min-h-[42px] rounded-full liquid-glass-inset text-zinc-100 font-medium disabled:opacity-40" :disabled="!series.length" @click="copyPng">复制图片</button>
          </div>
          <p v-if="notice" class="text-[0.8125rem] text-emerald-400">{{ notice }}</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue';
import { IconChartBar } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { saveBlob } from '../../lib/download';
import { parseDelimited, chartDataFromRows, buildChartOption, CHART_THEMES, cellText } from '../../lib/spreadsheet.js';

const types = [
  { id: 'bar', label: '柱状图' }, { id: 'line', label: '折线图' }, { id: 'area', label: '面积图' },
  { id: 'pie', label: '饼图' }, { id: 'radar', label: '雷达图' }, { id: 'scatter', label: '散点图' }, { id: 'funnel', label: '漏斗图' },
];
const SAMPLE = '月份\t销售额\t利润\n1月\t120\t30\n2月\t150\t42\n3月\t98\t25\n4月\t176\t51\n5月\t210\t64\n6月\t188\t55';
const rawText = ref('');
const type = ref('bar'); const title = ref(''); const subtitle = ref('');
const theme = ref('prohub'); const legend = ref(true); const labels = ref(false);
const horizontal = ref(false); const stack = ref(false); const smooth = ref(true);
const error = ref(''); const notice = ref('');
const chartEl = ref(null);
const chartLoading = ref(true); // echarts 懒加载 chunk 到达前占位，慢网不白屏
let chart = null; let echarts = null; let resizeObs = null;

const rows = computed(() => parseDelimited(rawText.value));
const parsed = computed(() => chartDataFromRows(rows.value));
const categories = computed(() => parsed.value.categories);
const series = computed(() => parsed.value.series);
const skipped = computed(() => parsed.value.skipped);
const editableRows = computed(() => rows.value.slice(0, 30).map((r) => r.map((c) => cellText(c))));

function loadSample() { rawText.value = SAMPLE; if (!title.value) title.value = '上半年销售情况'; }
function editCell(ri, ci, val) {
  const all = rows.value.map((r) => [...r]);
  while (all[ri].length <= ci) all[ri].push('');
  all[ri][ci] = val;
  rawText.value = all.map((r) => r.join('\t')).join('\n');
}
function pickFile() {
  const input = document.createElement('input');
  input.type = 'file'; input.accept = '.xlsx,.csv,.tsv,.txt';
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    error.value = '';
    try {
      const ext = file.name.split('.').pop().toLowerCase();
      if (ext === 'xlsx' || ext === 'xlsm') {
        const XLSX = await import('xlsx');
        const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
        rawText.value = aoa.map((r) => r.map((c) => cellText(c)).join('\t')).join('\n');
      } else if (['csv', 'tsv', 'txt'].includes(ext)) {
        rawText.value = await file.text();
      } else error.value = '只支持 .xlsx / .csv 文件';
    } catch { error.value = '文件解析失败，可能已损坏'; }
  };
  input.click();
}

async function render() {
  if (!chartEl.value) return;
  if (!echarts) chartLoading.value = true;
  try {
  if (!echarts) {
    const core = await import('echarts/core');
    const charts = await import('echarts/charts');
    const comps = await import('echarts/components');
    const renderers = await import('echarts/renderers');
    core.use([
      charts.BarChart, charts.LineChart, charts.PieChart, charts.RadarChart, charts.ScatterChart, charts.FunnelChart,
      comps.TitleComponent, comps.TooltipComponent, comps.LegendComponent, comps.GridComponent, comps.RadarComponent,
      renderers.CanvasRenderer, renderers.SVGRenderer,
    ]);
    echarts = core;
  }
  if (!chart) {
    chart = echarts.init(chartEl.value, null, { renderer: 'canvas' });
    resizeObs = new ResizeObserver(() => chart && chart.resize());
    resizeObs.observe(chartEl.value);
  }
  chart.setOption(buildChartOption({
    type: type.value, categories: categories.value, series: series.value,
    title: title.value, subtitle: subtitle.value, theme: theme.value,
    legend: legend.value, labels: labels.value, horizontal: horizontal.value,
    stack: stack.value, smooth: smooth.value,
  }), { notMerge: true });
  } catch {
    error.value = '图表组件加载失败，请检查网络后刷新页面重试';
  } finally {
    chartLoading.value = false;
  }
}

watch([rawText, type, title, subtitle, theme, legend, labels, horizontal, stack, smooth], () => { notice.value = ''; render(); });
onMounted(async () => { await nextTick(); loadSample(); render(); });
onBeforeUnmount(() => { resizeObs?.disconnect(); chart?.dispose(); chart = null; });

function pngDataUrl() {
  return chart.getDataURL({ type: 'png', pixelRatio: 3, backgroundColor: '#ffffff' });
}
async function exportPng() {
  const blob = await (await fetch(pngDataUrl())).blob();
  await saveBlob(blob, `${title.value || '图表'}.png`);
  notice.value = '已导出高清 PNG';
}
async function copyPng() {
  try {
    const blob = await (await fetch(pngDataUrl())).blob();
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    notice.value = '图片已复制，可直接粘贴到 PPT/文档';
  } catch { error.value = '复制失败，请用导出 PNG'; }
}
async function exportSvg() {
  // 临时 SVG 渲染器实例导出矢量图
  const tmp = document.createElement('div');
  tmp.style.cssText = `position:fixed;left:-9999px;width:${chartEl.value.clientWidth}px;height:${chartEl.value.clientHeight}px`;
  document.body.appendChild(tmp);
  try {
    const svgChart = echarts.init(tmp, null, { renderer: 'svg' });
    svgChart.setOption(buildChartOption({
      type: type.value, categories: categories.value, series: series.value,
      title: title.value, subtitle: subtitle.value, theme: theme.value,
      legend: legend.value, labels: labels.value, horizontal: horizontal.value,
      stack: stack.value, smooth: smooth.value,
    }));
    const svg = tmp.querySelector('svg')?.outerHTML || '';
    svgChart.dispose();
    if (!svg) throw new Error('empty');
    await saveBlob(new Blob([svg], { type: 'image/svg+xml' }), `${title.value || '图表'}.svg`);
    notice.value = '已导出 SVG 矢量图';
  } catch { error.value = 'SVG 导出失败，请用 PNG'; }
  tmp.remove();
}
</script>
