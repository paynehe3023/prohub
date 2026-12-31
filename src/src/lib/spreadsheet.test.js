import { describe, it, expect } from 'vitest';
import { splitHeader, mergeTables, splitByColumn, dedupeRows, compareTables, parseDelimited, toCsv, chartDataFromRows, buildChartOption, isLongDigitString } from './spreadsheet.js';

describe('spreadsheet lib', () => {
  it('双行表头拼名+重名序号', () => {
    const { headers, data } = splitHeader([['销售', '销售', ''], ['一月', '一月', '备注'], [1, 2, 'x']], 2);
    expect(headers).toEqual(['销售 / 一月', '销售 / 一月(2)', '备注']);
    expect(data).toEqual([[1, 2, 'x']]);
  });
  it('无表头自动列名', () => {
    expect(splitHeader([[1, 2]], 0).headers).toEqual(['列1', '列2']);
  });
  it('合并按表头名对齐列序不同', () => {
    const a = splitHeader([['姓名', '部门', '金额'], ['张三', '销售', 100]], 1);
    const b = splitHeader([['部门', '姓名', '备注'], ['技术', '李四', '新']], 1);
    const m = mergeTables([a, b], 'name');
    expect(m.headers).toEqual(['姓名', '部门', '金额', '备注']);
    expect(m.data[1]).toEqual(['李四', '技术', '', '新']);
  });
  it('拆分按列值分组含空', () => {
    const g = splitByColumn(['省', '额'], [['广东', 1], ['广东', 2], ['', 3]], 0);
    expect(g.map((x) => [x.name, x.data.length])).toEqual([['广东', 2], ['（空）', 1]]);
  });
  it('去重指定列忽略空格大小写保留首条', () => {
    const r = dedupeRows([[' 张三 ', 1], ['张三', 2], ['李四', 3]], 0);
    expect(r.removed).toBe(1);
    expect(r.data[0][1]).toBe(1);
  });
  it('对比新增删除修改', () => {
    const a = splitHeader([['工号', '工资'], ['A1', 100], ['A2', 200], ['A3', 300]], 1);
    const b = splitHeader([['工号', '工资'], ['A1', 150], ['A3', 300], ['A4', 400]], 1);
    const c = compareTables(a, b, 0, 0);
    expect(c.added.length).toBe(1);
    expect(c.deleted.length).toBe(1);
    expect(c.modified[0].changes).toEqual([{ col: '工资', from: '100', to: '150' }]);
  });
  it('CSV 引号与长数字保留', () => {
    const rows = parseDelimited('姓名,身份证,备注\n张三,110101199001011234,"a,b"');
    expect(rows[1][1]).toBe('110101199001011234');
    expect(rows[1][2]).toBe('a,b');
    expect(isLongDigitString(rows[1][1])).toBe(true);
    expect(parseDelimited(toCsv(rows[0], rows.slice(1)))[1][1]).toBe('110101199001011234');
  });
  it('TSV 粘贴识别', () => {
    expect(parseDelimited('月\t额\n1月\t100')[1]).toEqual(['1月', '100']);
  });
  it('图表数据跳过非数值并计数', () => {
    const d = chartDataFromRows([['月', '销售', '备注'], ['1月', '1,200', '好'], ['2月', 'abc', '差']]);
    expect(d.series[0].data).toEqual([1200, null]);
    expect(d.skipped).toBe(1);
  });
  it('图表 option 各类型', () => {
    const base = { categories: ['A', 'B'], series: [{ name: 's', data: [1, 2] }] };
    expect(buildChartOption({ ...base, type: 'pie' }).series[0].data[1].value).toBe(2);
    expect(buildChartOption({ ...base, type: 'bar', horizontal: true }).yAxis.type).toBe('category');
    expect(buildChartOption({ ...base, type: 'radar' }).radar.indicator.length).toBe(2);
    expect(buildChartOption({ ...base, type: 'funnel' }).series[0].type).toBe('funnel');
  });
});
