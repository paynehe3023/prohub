import { describe, it, expect } from 'vitest';
import {
  detectImageFormat, readJpegOrientation,
  stripJpegMetadata, stripPngMetadata, stripWebpMetadata, stripAllMetadata, extractWebpExif,
} from './exif-clean.js';

// 构造最小 JPEG：SOI + APP0 + EXIF APP1(带 Orientation) + XMP APP1 + APP13 + COM + DQT + SOS + 扫描数据 + EOI
function buildJpeg(orientation = 6) {
  const seg = (marker, payload) => {
    const len = payload.length + 2;
    return [0xff, marker, (len >> 8) & 0xff, len & 0xff, ...payload];
  };
  const ascii = (s) => [...s].map((c) => c.charCodeAt(0));
  const tiff = [
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
    0x02, 0x00, // 2 entries
    0x0f, 0x01, 0x02, 0x00, 0x06, 0x00, 0x00, 0x00, 0x26, 0x00, 0x00, 0x00, // Make -> offset 38
    0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, orientation, 0x00, 0x00, 0x00, // Orientation
    0x00, 0x00, 0x00, 0x00,
    ...ascii('Canon\0'),
  ];
  const bytes = [
    0xff, 0xd8,
    ...seg(0xe0, [...ascii('JFIF\0'), 1, 1, 0, 0, 1, 0, 1, 0, 0]),
    ...seg(0xe1, [...ascii('Exif\0\0'), ...tiff]),
    ...seg(0xe1, ascii('http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>GPS</x:xmpmeta>')),
    ...seg(0xed, ascii('Photoshop 3.0\0secret')),
    ...seg(0xfe, ascii('a comment')),
    ...seg(0xdb, [0, ...Array(64).fill(16)]), // DQT
    0xff, 0xda, 0x00, 0x08, 1, 1, 0, 0, 0x3f, 0, // SOS
    0x11, 0x22, 0xff, 0x00, 0x33, 0xff, 0xd9, // 扫描数据 + EOI
  ];
  return new Uint8Array(bytes);
}

function buildPng() {
  const chunk = (type, data) => {
    const len = data.length;
    return [
      (len >> 24) & 0xff, (len >> 16) & 0xff, (len >> 8) & 0xff, len & 0xff,
      ...[...type].map((c) => c.charCodeAt(0)), ...data, 0, 0, 0, 0, // CRC 占位
    ];
  };
  return new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ...chunk('IHDR', Array(13).fill(0)),
    ...chunk('eXIf', [1, 2, 3, 4]),
    ...chunk('tEXt', [...'Author\0someone'].map((c) => c.charCodeAt(0))),
    ...chunk('IDAT', [9, 9, 9]),
    ...chunk('IEND', []),
  ]);
}

function buildWebp() {
  const chunk = (type, data) => {
    const out = [...[...type].map((c) => c.charCodeAt(0)),
      data.length & 0xff, (data.length >> 8) & 0xff, 0, 0, ...data];
    if (data.length % 2) out.push(0);
    return out;
  };
  const vp8x = [0x0c, 0, 0, 0, 99, 0, 0, 99, 0, 0]; // flags: EXIF|XMP 置位
  const body = [...chunk('VP8X', vp8x), ...chunk('EXIF', [1, 2, 3]), ...chunk('XMP ', [4, 5]), ...chunk('VP8 ', [6, 7, 8, 9])];
  const riffSize = 4 + body.length;
  return new Uint8Array([
    ...[...'RIFF'].map((c) => c.charCodeAt(0)),
    riffSize & 0xff, (riffSize >> 8) & 0xff, 0, 0,
    ...[...'WEBP'].map((c) => c.charCodeAt(0)), ...body,
  ]);
}

const asText = (bytes) => String.fromCharCode(...bytes);

describe('exif-clean', () => {
  it('识别格式', () => {
    expect(detectImageFormat(buildJpeg())).toBe('jpeg');
    expect(detectImageFormat(buildPng())).toBe('png');
    expect(detectImageFormat(buildWebp())).toBe('webp');
    expect(detectImageFormat(new Uint8Array([1, 2, 3]))).toBe('unknown');
  });

  it('JPEG 全清删 EXIF/XMP/Photoshop/注释，保留 JFIF/DQT/扫描数据', () => {
    const { bytes, removed } = stripJpegMetadata(buildJpeg(1));
    const text = asText(bytes);
    expect(removed).toEqual(expect.arrayContaining(['EXIF', 'XMP', 'Photoshop', '注释']));
    expect(text).not.toContain('Canon');
    expect(text).not.toContain('xmpmeta');
    expect(text).not.toContain('Photoshop');
    expect(text).toContain('JFIF');
    expect(bytes[bytes.length - 2]).toBe(0xff);
    expect(bytes[bytes.length - 1]).toBe(0xd9);
    // 扫描数据原样（含 FF00 转义）
    expect(asText(bytes.slice(-7))).toBe(asText(new Uint8Array([0x11, 0x22, 0xff, 0x00, 0x33, 0xff, 0xd9])));
  });

  it('Orientation!=1 时补最小 EXIF 段保留方向', () => {
    const src = buildJpeg(6);
    expect(readJpegOrientation(src)).toBe(6);
    const { bytes, orientationPreserved } = stripJpegMetadata(src);
    expect(orientationPreserved).toBe(true);
    expect(readJpegOrientation(bytes)).toBe(6);
    expect(asText(bytes)).not.toContain('Canon');
  });

  it('keepExif 保留 EXIF 但删 XMP（仅清定位前置）', () => {
    const { bytes, removed } = stripJpegMetadata(buildJpeg(6), { keepExif: true });
    expect(asText(bytes)).toContain('Canon');
    expect(asText(bytes)).not.toContain('xmpmeta');
    expect(removed).not.toContain('EXIF');
  });

  it('PNG 删 eXIf/tEXt 保留 IHDR/IDAT/IEND', () => {
    const { bytes, removed } = stripPngMetadata(buildPng());
    const text = asText(bytes);
    expect(removed).toEqual(expect.arrayContaining(['eXIf', 'tEXt']));
    expect(text).not.toContain('Author');
    expect(text).toContain('IHDR');
    expect(text).toContain('IDAT');
    expect(text).toContain('IEND');
  });

  it('WebP 删 EXIF/XMP、清 VP8X 标志、修正 RIFF 长度', () => {
    const { bytes, removed } = stripWebpMetadata(buildWebp());
    const text = asText(bytes);
    expect(removed).toEqual(expect.arrayContaining(['EXIF', 'XMP']));
    expect(text).not.toContain('EXIF');
    expect(text).toContain('VP8 ');
    const riffSize = bytes[4] | (bytes[5] << 8) | (bytes[6] << 16) | (bytes[7] << 24);
    expect(riffSize).toBe(bytes.length - 8);
    // VP8X flags 字节在偏移 20，EXIF(0x08)/XMP(0x04) 已清
    expect(bytes[20] & 0x0c).toBe(0);
  });

  it('extractWebpExif 取出 TIFF 载荷，清除后为 null', () => {
    const src = buildWebp();
    expect([...extractWebpExif(src)]).toEqual([1, 2, 3]);
    expect(extractWebpExif(stripWebpMetadata(src).bytes)).toBeNull();
  });

  it('stripAllMetadata 分发与未知格式报错', () => {
    expect(stripAllMetadata(buildPng()).format).toBe('png');
    expect(() => stripAllMetadata(new Uint8Array([0, 1, 2, 3]))).toThrow('不支持');
  });

  it('JPEG 白名单：APP12/MPF/JFXX 缩略图、扫描间 APP1、EOI 后附加数据全删', () => {
    const seg = (marker, payload) => {
      const len = payload.length + 2;
      return [0xff, marker, (len >> 8) & 0xff, len & 0xff, ...payload];
    };
    const ascii = (s) => [...s].map((c) => c.charCodeAt(0));
    const bytes = new Uint8Array([
      0xff, 0xd8,
      ...seg(0xe0, [...ascii('JFIF\0'), 1, 1, 0, 0, 1, 0, 1, 0, 0]),
      ...seg(0xec, ascii('Ducky\0SECRET12')),
      ...seg(0xe2, ascii('MPF\0SECRETMPF')),
      ...seg(0xe0, ascii('JFXX\0SECRETTHUMB')),
      ...seg(0xe2, ascii('ICC_PROFILE\0\x01\x01keepicc')),
      0xff, 0xda, 0x00, 0x08, 1, 1, 0, 0, 0x3f, 0, 0x11, 0xff, 0x00, 0x22, // 扫描1
      ...seg(0xc4, [0, 1, 2, 3]), // 渐进式：扫描间 DHT 保留
      ...seg(0xe1, ascii('http://ns.adobe.com/xap/1.0/\0SECRETMID')),
      0xff, 0xda, 0x00, 0x08, 1, 1, 0, 0, 0x3f, 0, 0x33, 0xff, 0xd0, 0x44, // 扫描2
      0xff, 0xd9, ...ascii('APPENDEDSECRET'),
    ]);
    const { bytes: out, removed } = stripJpegMetadata(bytes);
    const text = asText(out);
    for (const s of ['SECRET12', 'SECRETMPF', 'SECRETTHUMB', 'SECRETMID', 'APPENDEDSECRET']) {
      expect(text).not.toContain(s);
    }
    expect(text).toContain('keepicc');
    expect(removed).toEqual(expect.arrayContaining(['APP12', 'APP2', 'APP0', 'XMP']));
    expect(out[out.length - 2]).toBe(0xff);
    expect(out[out.length - 1]).toBe(0xd9);
  });

  it('假 PNG/WebP（无图像数据）报错不假成功，AVIF 与 HEIC 区分', () => {
    const fakePng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0, 0, 0, 0, ...[...'IEND'].map((c) => c.charCodeAt(0)), 0, 0, 0, 0]);
    expect(() => stripPngMetadata(fakePng)).toThrow('PNG 结构损坏');
    const ascii = (s) => [...s].map((c) => c.charCodeAt(0));
    const fakeWebp = new Uint8Array([...ascii('RIFF'), 16, 0, 0, 0, ...ascii('WEBP'),
      ...ascii('EXIF'), 4, 0, 0, 0, 1, 2, 3, 4]);
    expect(() => stripWebpMetadata(fakeWebp)).toThrow('WebP 结构损坏');
    expect(detectImageFormat(new Uint8Array([0, 0, 0, 24, ...ascii('ftyp'), ...ascii('avif'), 0, 0, 0, 0]))).toBe('avif');
    // major brand isom、compatible brands 含 heic 也要识别
    expect(detectImageFormat(new Uint8Array([0, 0, 0, 24, ...ascii('ftyp'), ...ascii('isom'), 0, 0, 0, 0, ...ascii('heic')]))).toBe('heic');
    expect(() => stripAllMetadata(new Uint8Array([0, 0, 0, 24, ...ascii('ftyp'), ...ascii('avif'), 0, 0, 0, 0]))).toThrow('AVIF');
  });
});
