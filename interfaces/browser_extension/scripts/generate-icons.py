#!/usr/bin/env python3
"""Generate extension PNG icons (brand circle + B). Run from browser_extension/."""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "icons"
TEAL = (15, 118, 110, 255)
ON_BRAND = (236, 253, 245, 255)
SIZES = (16, 32, 48, 128)


def _font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for path in (
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        "/System/Library/Fonts/Helvetica.ttc",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ):
        try:
            return ImageFont.truetype(path, size)
        except OSError:
            continue
    return ImageFont.load_default()


def render(size: int) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    inset = max(1, round(size * 0.06))
    draw.ellipse((inset, inset, size - inset - 1, size - inset - 1), fill=TEAL)
    font_size = max(8, round(size * 0.52))
    font = _font(font_size)
    text = "B"
    bbox = draw.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    x = (size - tw) / 2 - bbox[0]
    y = (size - th) / 2 - bbox[1] - size * 0.02
    draw.text((x, y), text, fill=ON_BRAND, font=font)
    return img


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for size in SIZES:
        path = OUT / f"icon-{size}.png"
        render(size).save(path, format="PNG", optimize=True)
        print("wrote", path.relative_to(ROOT))


if __name__ == "__main__":
    main()
