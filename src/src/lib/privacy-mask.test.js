import { describe, expect, it } from 'vitest';
import { detectSensitive, luhnCheck, mapRangeToBox, normalizeOcrText } from './privacy-mask.js';

const line = (text, box = {}) => ({ text, x: 100, y: 50, w: 600, h: 30, ...box });
const cats = (masks) => masks.map((m) => m.category);

describe('normalizeOcrText', () => {
  it('全角转半角且等长', () => {
    const out = normalizeOcrText('电话１３８１２３４５６７８');
    expect(out).toBe('电话13812345678');
    expect(out.length).toBe('电话１３８１２３４５６７８'.length);
  });

  it('数字语境下 O->0、l/I->1，非数字语境不动', () => {
    expect(normalizeOcrText('1381234567O')).toBe('13812345670');
    expect(normalizeOcrText('l3812345678')).toBe('13812345678');
    expect(normalizeOcrText('Hello World')).toBe('Hello World');
    expect(normalizeOcrText('Order 123')).toBe('Order 123');
  });

  it('连续误读整段转换：4III 这类银行卡号能检出', () => {
    expect(normalizeOcrText('Card: 4III IIII IIII IIII')).toBe('Card: 4111 1111 1111 1111');
    expect(cats(detectSensitive([line('Card: 4III IIII IIII IIII')]))).toEqual(['bankcard']);
    expect(normalizeOcrText('Hello lllo')).toBe('Hello lllo');
  });
});

describe('detectSensitive 各类别正例', () => {
  it('手机号连写与脱敏预览', () => {
    const masks = detectSensitive([line('联系电话 13812345678 请回电')]);
    expect(cats(masks)).toEqual(['mobile']);
    expect(masks[0].preview).toBe('138****5678');
    expect(masks[0].label).toBe('手机号');
  });

  it('手机号空格/横线分隔写法', () => {
    expect(cats(detectSensitive([line('138 1234 5678')]))).toEqual(['mobile']);
    expect(cats(detectSensitive([line('138-1234-5678')]))).toEqual(['mobile']);
    expect(cats(detectSensitive([line('+86 13812345678')]))).toEqual(['mobile']);
  });

  it('身份证 18 位', () => {
    const masks = detectSensitive([line('身份证号 110101199003071234')]);
    expect(cats(masks)).toEqual(['idcard']);
    expect(masks[0].preview).toContain('1101');
    expect(masks[0].preview).toContain('1234');
  });

  it('身份证出生日期不合理不误报', () => {
    // 19901340 月份/日期都不合法
    const masks = detectSensitive([line('编号 110101199013401234')]);
    expect(cats(masks)).not.toContain('idcard');
  });

  it('银行卡分组写法与 Luhn 连写', () => {
    expect(cats(detectSensitive([line('卡号 6222 0212 3456 7890')]))).toEqual(['bankcard']);
    expect(luhnCheck('4242424242424242')).toBe(true);
    expect(cats(detectSensitive([line('4242424242424242')]))).toEqual(['bankcard']);
    // 连写但 Luhn 不过 -> 不报银行卡
    expect(cats(detectSensitive([line('6222021234567890')]))).not.toContain('bankcard');
  });

  it('邮箱', () => {
    const masks = detectSensitive([line('邮箱 zhangsan@example.com 谢谢')]);
    expect(cats(masks)).toEqual(['email']);
    expect(masks[0].preview).toBe('z***@example.com');
  });

  it('IPv4 合法报、非法段不报', () => {
    expect(cats(detectSensitive([line('服务器 192.168.1.100 已上线')]))).toEqual(['ipv4']);
    expect(detectSensitive([line('版本 999.168.1.100')])).toEqual([]);
    expect(detectSensitive([line('数值 1.2.3.456')])).toEqual([]);
  });

  it('车牌含省份汉字与新能源 6 位', () => {
    expect(cats(detectSensitive([line('车牌 粤B12345 已登记')]))).toContain('plate');
    expect(cats(detectSensitive([line('粤BD12345')]))).toContain('plate');
  });

  it('eng OCR 车牌尾段（无汉字）也检出', () => {
    const masks = detectSensitive([line('Plate B12345 ok')]);
    expect(cats(masks)).toContain('plate');
  });

  it('座机与 400 电话', () => {
    expect(cats(detectSensitive([line('座机 0755-12345678')]))).toEqual(['landline']);
    expect(cats(detectSensitive([line('客服 400-123-4567')]))).toEqual(['landline']);
  });

  it('OCR 混淆数字仍能检出手机号', () => {
    expect(cats(detectSensitive([line('电话 1381234567O')]))).toEqual(['mobile']);
  });
});

describe('重叠裁决优先级', () => {
  it('身份证优先于银行卡：18 位身份证只出一个身份证遮罩', () => {
    const masks = detectSensitive([line('110101199003071234')]);
    expect(masks).toHaveLength(1);
    expect(masks[0].category).toBe('idcard');
  });

  it('邮箱内的数字段不单独出手机号遮罩', () => {
    const masks = detectSensitive([line('13812345678@example.com')]);
    expect(cats(masks)).toEqual(['email']);
  });

  it('一行多条敏感信息全部检出', () => {
    const masks = detectSensitive([line('手机 13812345678 邮箱 a@b.com IP 10.0.0.1')]);
    expect(cats(masks).sort()).toEqual(['email', 'ipv4', 'mobile']);
  });
});

describe('坐标映射与 padding', () => {
  it('横向至少扩 6% 行宽、纵向扩 15% 行高', () => {
    const box = mapRangeToBox({ text: '0123456789', x: 100, y: 50, w: 1000, h: 40 }, 2, 5);
    // 原始区间 x=300,w=300；padX=max(60,8)=60，padY=6
    expect(box.x).toBeCloseTo(240);
    expect(box.w).toBeCloseTo(420);
    expect(box.y).toBeCloseTo(44);
    expect(box.h).toBeCloseTo(52);
  });

  it('小行宽时横向 padding 至少 8px', () => {
    const box = mapRangeToBox({ text: '0123456789', x: 0, y: 0, w: 100, h: 20 }, 0, 10);
    expect(box.x).toBe(0); // 左扩被图片边界截断
    expect(box.w).toBeCloseTo(108); // 右侧仍扩 8
  });

  it('遮罩不超出图片边界', () => {
    const masks = detectSensitive(
      [{ text: '13812345678', x: 0, y: 0, w: 200, h: 30 }],
      { imageWidth: 200, imageHeight: 30 },
    );
    expect(masks[0].x).toBeGreaterThanOrEqual(0);
    expect(masks[0].y).toBeGreaterThanOrEqual(0);
    expect(masks[0].x + masks[0].w).toBeLessThanOrEqual(200);
    expect(masks[0].y + masks[0].h).toBeLessThanOrEqual(30);
  });

  it('空行/无文字行不报错', () => {
    expect(detectSensitive([])).toEqual([]);
    expect(detectSensitive([{ text: '', x: 0, y: 0, w: 10, h: 10 }])).toEqual([]);
    expect(detectSensitive([line('今天天气不错')])).toEqual([]);
  });
});
