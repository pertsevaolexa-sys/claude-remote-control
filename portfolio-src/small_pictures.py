#!/usr/bin/env python3
"""Makes the smaller pictures that phones load. Run it after adding or replacing a picture.

    pip install pillow
    python3 small_pictures.py

Reads portfolio/assets/img/*.webp and writes portfolio/assets/img/small/. A picture that is small
already is left alone, and build.py simply uses the full picture when there is no small one.
"""
from pathlib import Path
from PIL import Image

IMG = Path(__file__).resolve().parent.parent / "portfolio" / "assets" / "img"
AREA = 700_000  # pixels: sharp at the size a gallery has on a phone

(IMG / "small").mkdir(exist_ok=True)
for old in (IMG / "small").glob("*.webp"):
    if not (IMG / old.name).exists():
        print(f"  {old.name} has no full picture any more, you can delete it")
for path in sorted(IMG.glob("*.webp")):
    picture = Image.open(path).convert("RGB")
    w, h = picture.size
    scale = (AREA / (w * h)) ** 0.5
    if scale > 0.92:
        continue
    target = IMG / "small" / path.name
    picture.resize((round(w * scale), round(h * scale)), Image.LANCZOS).save(target, "WEBP", quality=80, method=6)
    print(f"  {path.name}  {path.stat().st_size // 1024} KB -> {target.stat().st_size // 1024} KB")
