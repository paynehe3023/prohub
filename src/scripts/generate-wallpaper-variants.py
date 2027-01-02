#!/usr/bin/env python3
"""生成默认壁纸响应式变体（性能审计 P0-1）。

原图 3840x2160 / 943KB 对所有访客下发太重；壁纸在页面里还要压一层
渐变罩 + 玻璃模糊，1920（桌面）/1280（移动）足够，观感不崩。
WebP 优先、JPEG 兜底（老 Safari 不支持 WebP 时用 jpg）。
文件名带版本 v2，服务端给 immutable 长缓存；换图时升版本号。

用法：python3 scripts/generate-wallpaper-variants.py <原图路径>
原图已不在 public/（避免误下发），git 历史里有：
  git show <旧提交>:src/public/wallpaper.jpg > /tmp/wallpaper.jpg
依赖：Pillow（带 WebP 支持）。
"""
import sys
from pathlib import Path

from PIL import Image

VERSION = "v2"
WIDTHS = (1920, 1280)
QUALITY = 76
OUT_DIR = Path(__file__).resolve().parent.parent / "public"


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    src = Image.open(sys.argv[1]).convert("RGB")
    for width in WIDTHS:
        height = round(src.height * width / src.width)
        resized = src.resize((width, height), Image.LANCZOS)
        webp = OUT_DIR / f"wallpaper-{VERSION}-{width}.webp"
        jpg = OUT_DIR / f"wallpaper-{VERSION}-{width}.jpg"
        resized.save(webp, "WEBP", quality=QUALITY, method=6)
        resized.save(jpg, "JPEG", quality=QUALITY, optimize=True, progressive=True)
        print(f"{webp.name}: {webp.stat().st_size} B")
        print(f"{jpg.name}: {jpg.stat().st_size} B")


if __name__ == "__main__":
    main()
