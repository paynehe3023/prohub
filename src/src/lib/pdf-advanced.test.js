import { describe, it, expect } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import {
  COMPRESS_PRESETS, normalizeDragRect, moveRect, resizeRect,
  clearPdfMetadata, readPdfMetadata, buildMetadataClearedPdf,
} from './pdf-advanced';

describe('normalizeDragRect', () => {
  it('正向拖拽', () => {
    const r = normalizeDragRect(0.1, 0.2, 0.5, 0.6);
    expect(r.x).toBeCloseTo(0.1); expect(r.y).toBeCloseTo(0.2);
    expect(r.w).toBeCloseTo(0.4); expect(r.h).toBeCloseTo(0.4);
  });
  it('反向拖拽自动规范化', () => {
    const r = normalizeDragRect(0.5, 0.6, 0.1, 0.2);
    expect(r.x).toBeCloseTo(0.1); expect(r.y).toBeCloseTo(0.2);
    expect(r.w).toBeCloseTo(0.4); expect(r.h).toBeCloseTo(0.4);
  });
  it('超出页面钳制到 0~1', () => {
    const r = normalizeDragRect(-0.5, -1, 1.5, 2);
    expect(r).toEqual({ x: 0, y: 0, w: 1, h: 1 });
  });
});

describe('moveRect / resizeRect', () => {
  const rect = { x: 0.2, y: 0.2, w: 0.3, h: 0.2 };
  it('移动不超出页面', () => {
    expect(moveRect(rect, 0.9, 0.9)).toMatchObject({ x: 0.7, y: 0.8 });
    expect(moveRect(rect, -0.9, -0.9)).toMatchObject({ x: 0, y: 0 });
  });
  it('拖 se 角放大，对角固定', () => {
    const r = resizeRect(rect, 'se', 0.1, 0.1);
    expect(r.x).toBeCloseTo(0.2); expect(r.y).toBeCloseTo(0.2);
    expect(r.w).toBeCloseTo(0.4); expect(r.h).toBeCloseTo(0.3);
  });
  it('拖 nw 角时右下角固定', () => {
    const r = resizeRect(rect, 'nw', -0.1, -0.05);
    expect(r.x).toBeCloseTo(0.1); expect(r.y).toBeCloseTo(0.15);
    expect(r.x + r.w).toBeCloseTo(0.5); expect(r.y + r.h).toBeCloseTo(0.4);
  });
  it('缩放有最小边长', () => {
    const r = resizeRect(rect, 'se', -1, -1);
    expect(r.w).toBeGreaterThanOrEqual(0.01);
    expect(r.h).toBeGreaterThanOrEqual(0.01);
  });
});

describe('COMPRESS_PRESETS', () => {
  it('三档 DPI 与质量递减', () => {
    expect(COMPRESS_PRESETS).toHaveLength(3);
    const [light, balanced, strong] = COMPRESS_PRESETS;
    expect(light.dpi).toBeGreaterThan(balanced.dpi);
    expect(balanced.dpi).toBeGreaterThan(strong.dpi);
    expect(light.quality).toBeGreaterThan(strong.quality);
  });
});

describe('元数据清除', () => {
  it('清除标题/作者等并可读回验证', async () => {
    const doc = await PDFDocument.create();
    doc.addPage([595, 842]);
    doc.setTitle('机密合同');
    doc.setAuthor('张三');
    doc.setSubject('内部资料');
    doc.setKeywords(['机密', '合同']);
    doc.setCreator('Word');
    doc.setProducer('SomeProducer');
    expect(readPdfMetadata(doc).length).toBeGreaterThanOrEqual(5);

    await clearPdfMetadata(doc);
    const saved = await doc.save();
    const reloaded = await PDFDocument.load(saved);
    expect(reloaded.getTitle() || '').toBe('');
    expect(reloaded.getAuthor() || '').toBe('');
    expect(reloaded.getSubject() || '').toBe('');
    expect(reloaded.getCreator() || '').toBe('');
    // pdf-lib 保存时可能回填 Producer 为空或自身标识，断言不含原值
    expect(reloaded.getProducer() || '').not.toContain('SomeProducer');
    expect(new TextDecoder('latin1').decode(saved)).not.toContain('SomeProducer');
  });

  it('buildMetadataClearedPdf 保留页数', async () => {
    const doc = await PDFDocument.create();
    doc.addPage([595, 842]);
    doc.addPage([595, 842]);
    doc.setTitle('标题');
    const { bytes, totalPages } = await buildMetadataClearedPdf({ bytes: await doc.save() });
    expect(totalPages).toBe(2);
    const reloaded = await PDFDocument.load(bytes);
    expect(reloaded.getPageCount()).toBe(2);
    expect(reloaded.getTitle() || '').toBe('');
  });
});
