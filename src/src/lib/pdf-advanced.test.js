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
    const reloaded = await PDFDocument.load(saved, { updateMetadata: false }); // 默认 load 会回填 Creator/Producer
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

import { signedDrawParams } from './pdf-advanced';
describe('签名旋转页落点', () => {
  const pl = { x: 0.5, y: 0.6, w: 0.3, aspect: 0.4 };
  it('四种旋转下显示矩形与 placement 一致', () => {
    const disp = (px, py, W, H, rot) => rot === 0 ? [px, H - py] : rot === 90 ? [py, px]
      : rot === 180 ? [W - px, py] : [H - py, W - px];
    for (const rot of [0, 90, 180, 270]) {
      const W = 600, H = 800;
      const p = signedDrawParams(W, H, rot, pl);
      const th = p.rotate * Math.PI / 180;
      const corners = [[0, 0], [p.width, 0], [0, p.height], [p.width, p.height]].map(([lx, ly]) =>
        disp(p.x + lx * Math.cos(th) - ly * Math.sin(th), p.y + lx * Math.sin(th) + ly * Math.cos(th), W, H, rot));
      const xs = corners.map((c) => c[0]), ys = corners.map((c) => c[1]);
      const dispW = rot % 180 ? H : W, dispH = rot % 180 ? W : H;
      expect(Math.min(...xs)).toBeCloseTo(pl.x * dispW);
      expect(Math.min(...ys)).toBeCloseTo(pl.y * dispH);
      expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(pl.w * dispW);
    }
  });
  it('元数据清除后字节里无标题/日期/生成程序', async () => {
    const doc = await PDFDocument.create();
    doc.addPage([300, 400]);
    doc.setTitle('SecretTitle');
    doc.setCreationDate(new Date('2020-01-02T03:04:05Z'));
    const { bytes } = await buildMetadataClearedPdf({ bytes: await doc.save() });
    const s = Buffer.from(bytes).toString('latin1');
    for (const k of ['SecretTitle', 'CreationDate', 'ModDate', 'Producer', 'pdf-lib']) {
      expect(s).not.toContain(k);
    }
  });
});
