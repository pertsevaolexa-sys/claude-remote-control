#!/usr/bin/env python3
"""Мягкий край фото для новогодних слайдов: сторона у текста растворяется в прозрачность. Нужен Pillow.

python3 fade_photo.py фото.jpg готово.png --photo right [--width 760] [--fade 0.42] [--focus 0.5 0.5]

--photo   где фото стоит на слайде: right (растворится левый край) или left (растворится правый)
--width   ширина фото на слайде в пикселях при слайде 1920×1080: 760, 700 или 620
--focus   какая точка фото должна остаться в кадре, доли ширины и высоты от 0 до 1
"""
import argparse

from PIL import Image, ImageOps


def main():
    ap = argparse.ArgumentParser(description="Мягкий край фото для новогодних слайдов Edem")
    ap.add_argument("src")
    ap.add_argument("out")
    ap.add_argument("--photo", choices=("right", "left"), required=True)
    ap.add_argument("--width", type=int, default=760)
    ap.add_argument("--fade", type=float, default=0.42)
    ap.add_argument("--focus", type=float, nargs=2, default=(0.5, 0.5))
    args = ap.parse_args()
    if not args.out.lower().endswith(".png"):
        ap.error("готовый файл должен быть .png, иначе прозрачность потеряется")

    w, h = round(args.width * 1.2), 1296  # запас 1,2 к размеру на слайде
    with Image.open(args.src) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        zoom = max(w / im.width, h / im.height)
        if zoom > 1.25:
            print(f"Внимание: фото {im.width}×{im.height} маловато, увеличение в {zoom:.1f} раза, будет мыльно")
        im = ImageOps.fit(im, (w, h), Image.LANCZOS, centering=tuple(args.focus))
    row = []
    for x in range(w):
        t = min(1.0, x / (w - 1) / args.fade)
        row.append(round(255 * t * t * (3 - 2 * t)))
    if args.photo == "left":
        row.reverse()
    mask = Image.new("L", (w, 1))
    mask.putdata(row)
    im.putalpha(mask.resize((w, h)))
    im.save(args.out)
    print(f"Готово: {args.out}, {w}×{h}, на слайде {args.width}×1080")


if __name__ == "__main__":
    main()
