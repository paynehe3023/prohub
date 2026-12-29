#!/usr/bin/env python3
"""为每个工具生成 1200x630 OG 分享图：浅底 #f8fafc、深色字、主色蓝 #007AFF、蓝渐变白P logo。
用法：python3 scripts/gen-og.py（需 Pillow + Noto Sans CJK 字体）"""
import json, os, textwrap
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.join(os.path.dirname(__file__), '..')
BOLD = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
REG = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'

def wrap(draw, text, font, max_w):
    lines, cur = [], ''
    for ch in text:
        if draw.textlength(cur + ch, font=font) > max_w and cur:
            lines.append(cur); cur = ch
        else:
            cur += ch
    if cur: lines.append(cur)
    return lines

def main():
    tools = json.load(open(os.path.join(ROOT, 'server/seo-tools.json'), encoding='utf-8'))
    out = os.path.join(ROOT, 'src/public/og')
    os.makedirs(out, exist_ok=True)
    logo = Image.open(os.path.join(ROOT, 'src/public/favicon-512.png')).convert('RGBA').resize((110, 110))
    for t in tools:
        slug = t['route'].rstrip('/').split('/')[-1]
        img = Image.new('RGB', (1200, 630), '#f8fafc')
        d = ImageDraw.Draw(img)
        d.rectangle([0, 0, 1200, 14], fill='#007AFF')
        img.paste(logo, (80, 70), logo)
        d.text((215, 80), 'proHub', font=ImageFont.truetype(BOLD, 52), fill='#0f172a')
        d.text((217, 148), '免费在线工具箱 · 无广告 · 不用注册', font=ImageFont.truetype(REG, 28), fill='#64748b')
        title_font = ImageFont.truetype(BOLD, 76)
        lines = wrap(d, t['title'], title_font, 1040)[:2]
        y = 250
        for ln in lines:
            d.text((80, y), ln, font=title_font, fill='#0f172a'); y += 96
        desc_font = ImageFont.truetype(REG, 34)
        for ln in wrap(d, t['desc'], desc_font, 1040)[:2]:
            d.text((80, y + 8), ln, font=desc_font, fill='#475569'); y += 48
        d.text((80, 548), 'prohub.paynehe.me' + t['route'], font=ImageFont.truetype(REG, 28), fill='#007AFF')
        img.save(os.path.join(out, slug + '.png'), optimize=True)
    print(f'generated {len(tools)} og images -> {out}')

if __name__ == '__main__':
    main()
