import { describe, expect, it } from 'vitest';
import { detectSensitive, idChecksumValid, luhnCheck, mapRangeToBox, normalizeOcrText } from './privacy-mask.js';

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

describe('银行卡标签语境', () => {
  it('卡号标签 + Luhn 不过的连写卡号也检出', () => {
    expect(luhnCheck('6222021234567890')).toBe(false);
    expect(cats(detectSensitive([line('储蓄卡6222021234567890')]))).toEqual(['bankcard']);
    expect(cats(detectSensitive([line('银行卡：6217000012345678')]))).toEqual(['bankcard']);
    expect(cats(detectSensitive([line('卡号 6222021234567890')]))).toEqual(['bankcard']);
  });

  it('订单号标签 + 过 Luhn 长数字不报银行卡', () => {
    expect(luhnCheck('202612251234567890')).toBe(true);
    expect(cats(detectSensitive([line('订单号 202612251234567890')]))).not.toContain('bankcard');
    expect(cats(detectSensitive([line('流水号：4242424242424242')]))).not.toContain('bankcard');
    expect(cats(detectSensitive([line('快递单号 4242424242424242')]))).not.toContain('bankcard');
  });

  it('无标签连写仍需 Luhn', () => {
    expect(cats(detectSensitive([line('6222021234567890')]))).not.toContain('bankcard');
    expect(cats(detectSensitive([line('4242424242424242')]))).toEqual(['bankcard']);
  });

  it('标签离太远不生效', () => {
    const far = '卡号这是一个很长很长的说明文字啊啊啊6222021234567890';
    expect(cats(detectSensitive([line(far)]))).not.toContain('bankcard');
  });

  it('同一行多个标签以最近的前置标签为准', () => {
    expect(cats(detectSensitive([line('订单号123 银行卡号6222021234567890')]))).toEqual(['bankcard']);
    expect(cats(detectSensitive([line('银行卡 订单号 4242424242424242')]))).not.toContain('bankcard');
  });

  it('身份证编号不被编号标签抑制', () => {
    expect(cats(detectSensitive([line('身份证编号 110101199003071234')]))).toEqual(['idcard']);
    expect(cats(detectSensitive([line('编号 110101199003071234')]))).not.toContain('idcard');
  });
});

describe('放宽边界：乱码前缀与车牌多一字母', () => {
  it('手机号前多 1~2 位乱码数字整串检出', () => {
    const masks = detectSensitive([line('电话 5213800001111')]);
    expect(cats(masks)).toEqual(['mobile']);
    expect(masks[0].preview).toBe('138****1111');
    expect(cats(detectSensitive([line('713812345678')]))).toEqual(['mobile']);
  });

  it('座机前多乱码数字整串检出', () => {
    expect(cats(detectSensitive([line('座机 7010-12345678')]))).toEqual(['landline']);
    expect(cats(detectSensitive([line('客服 7400-123-4567')]))).toEqual(['landline']);
  });

  it('长订单号不变成手机号', () => {
    // 18 位数字串内含 138 段，总长超限不认
    expect(cats(detectSensitive([line('202612251381234567')]))).not.toContain('mobile');
    expect(cats(detectSensitive([line('订单 52138000011112222')]))).not.toContain('mobile');
  });

  it('车牌目标字母前多一字母也检出', () => {
    const masks = detectSensitive([line('车牌 SFB67890 已登记')]);
    expect(cats(masks)).toContain('plate');
  });

  it('英文词+数字不变成车牌', () => {
    expect(cats(detectSensitive([line('HELLO12345 world')]))).not.toContain('plate');
    expect(cats(detectSensitive([line('Order ABCDEFG123')]))).not.toContain('plate');
  });
});

describe('OCR 分组/标点变体', () => {
  it('银行卡分组被合并成 8-4-4 也检出', () => {
    expect(cats(detectSensitive([line('62220212 3456 7890')]))).toEqual(['bankcard']);
    expect(cats(detectSensitive([line('6222 02123456 7890')]))).toEqual(['bankcard']);
    // 总位数不够的分组不报
    expect(cats(detectSensitive([line('2026 1226 1800')]))).not.toContain('bankcard');
  });

  it('邮箱的点被读成空格也整段检出', () => {
    const masks = detectSensitive([line('tilt test@example.com')]);
    expect(cats(masks)).toEqual(['email']);
  });
});

describe('B3 边界补漏', () => {
  it('手机号 0086 前缀连写/分隔', () => {
    expect(cats(detectSensitive([line('008613812345678')]))).toEqual(['mobile']);
    expect(cats(detectSensitive([line('0086 138 1234 5678')]))).toEqual(['mobile']);
  });

  it('手机号 OCR 单分隔符任意位置', () => {
    for (const t of ['1381234 5678', '138 12345678', '138-12345678', '13812345 678']) {
      const masks = detectSensitive([line(t)]);
      expect(cats(masks)).toEqual(['mobile']);
      expect(masks[0].preview).toBe('138****5678');
    }
    // 总位数不对不报
    expect(cats(detectSensitive([line('1381234 567')]))).not.toContain('mobile');
  });

  it('手机号尾部多 1~2 位乱码整串盖、预览按前 11 位；长订单号不报', () => {
    const masks = detectSensitive([line('138123456789')]);
    expect(cats(masks)).toEqual(['mobile']);
    expect(masks[0].preview).toBe('138****5678');
    expect(cats(detectSensitive([line('1381234567890123')]))).not.toContain('mobile');
    // 前缀乱码解释优先于尾部乱码（预览取真手机号）
    expect(detectSensitive([line('1313812345678')])[0].preview).toBe('138****5678');
  });

  it('身份证分组写法认身份证不认银行卡', () => {
    expect(cats(detectSensitive([line('110101 19900307 1234')]))).toEqual(['idcard']);
    expect(cats(detectSensitive([line('110101-19900307-1234')]))).toEqual(['idcard']);
  });

  it('身份证校验位作或条件：出生段不合法但校验位对也检出，校验位不对不排除真号', () => {
    expect(idChecksumValid('110101199003071233')).toBe(true);
    expect(idChecksumValid('110101199003071234')).toBe(false);
    // 19901340 出生段不合法，但校验位正确 -> 检出
    expect(cats(detectSensitive([line('110101199013401232')]))).toEqual(['idcard']);
    // 校验位不对但出生段合法（OCR 读错一位的真号）-> 仍检出，不漏
    expect(cats(detectSensitive([line('110101199003071234')]))).toEqual(['idcard']);
    // 两者都不对 -> 不报
    expect(cats(detectSensitive([line('110101199013401234')]))).not.toContain('idcard');
  });

  it('车牌小写字母/横线分隔/新能源空格', () => {
    expect(cats(detectSensitive([line('粤b12345')]))).toContain('plate');
    expect(cats(detectSensitive([line('沪A-12345')]))).toContain('plate');
    expect(cats(detectSensitive([line('粤BD 12345')]))).toContain('plate');
    expect(cats(detectSensitive([line('粤B-ABCDE')]))).not.toContain('plate');
  });

  it('IP 句末英文句号不挡检出，五段仍不报', () => {
    expect(cats(detectSensitive([line('服务器 192.168.1.1.')]))).toEqual(['ipv4']);
    expect(detectSensitive([line('1.2.3.4.5')])).toEqual([]);
  });

  it('座机连写无分隔', () => {
    expect(cats(detectSensitive([line('01012345678')]))).toEqual(['landline']);
    expect(cats(detectSensitive([line('075512345678')]))).toEqual(['landline']);
    // 0 前缀乱码手机号仍认手机号（优先级更高）
    expect(cats(detectSensitive([line('013812345678')]))).toEqual(['mobile']);
  });
});
