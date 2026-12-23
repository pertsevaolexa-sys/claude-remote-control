#!/usr/bin/env python3
"""Проверка презентации Edem, выгруженной из Canva в PPTX. Только стандартная библиотека.

python3 -I check_deck.py deck.pptx [--source исходник.pptx|.txt] [--base основа.pptx] [--forbid слово ...] [--dump]

--source  исходный текст: покажет потерянные и добавленные слова и числа
--base    презентация, с которой снята копия: покажет абзацы, оставшиеся от прошлого партнёра
--forbid  слова прошлого партнёра (бренд, продукт, имена, суммы), которых быть не должно
--dump    напечатать весь текст по слайдам для вычитки
Код выхода: 0, если замечаний нет, 1, если есть что посмотреть.
"""
import argparse
import posixpath
import re
import sys
import xml.etree.ElementTree as ET
import zipfile
from collections import Counter

A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
P = "{http://schemas.openxmlformats.org/presentationml/2006/main}"
R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
FONTS = ("cormorant garamond", "tenor sans", "pinyon script", "arial")  # Arial Canva ставит маркерам списка
SLIDE_W = 1920
MIN_PX = 20

BRAND = re.compile(r"\b[KКkк][RРrр][AАaа][IІЇÏiіїï][NНnн][AАaа]\b")
BRAND_OK = {"KRA\u0407NA", "\u041a\u0420\u0410\u0407\u041d\u0410", "\u041a\u0440\u0430\u0457\u043d\u0430"}


def plain(s):
    return re.sub(r"[\u00a0\u202f\u2009]", " ", s)


def rels(z, part):
    name = posixpath.join(posixpath.dirname(part), "_rels", posixpath.basename(part) + ".rels")
    if name not in z.namelist():
        return {}
    out = {}
    for r in ET.fromstring(z.read(name)):
        target = r.get("Target", "")
        if r.get("TargetMode") != "External":
            target = target.lstrip("/") if target.startswith("/") else posixpath.normpath(posixpath.join(posixpath.dirname(part), target))
        out[r.get("Id")] = (r.get("Type", "").rsplit("/", 1)[-1], target)
    return out


def paragraphs(root):
    for p in root.iter(A + "p"):
        text = "".join((e.text or "") if e.tag == A + "t" else "\n" if e.tag == A + "br" else "" for e in p.iter())
        if text.strip():
            yield text


def read_pptx(path):
    slides, title = [], ""
    with zipfile.ZipFile(path) as z:
        if "docProps/core.xml" in z.namelist():
            title = next((e.text or "" for e in ET.fromstring(z.read("docProps/core.xml")) if e.tag.endswith("}title")), "")
        main = "ppt/presentation.xml"
        links = rels(z, main)
        px = int(ET.fromstring(z.read(main)).find(P + "sldSz").get("cx")) / SLIDE_W  # EMU в одном пикселе слайда
        for sid in ET.fromstring(z.read(main)).iter(P + "sldId"):
            part = links[sid.get(R + "id")][1]
            root = ET.fromstring(z.read(part))
            small, fonts = [], set()
            for run in root.iter(A + "r"):
                props, t = run.find(A + "rPr"), run.find(A + "t")
                if props is None or t is None or not (t.text or "").strip():
                    continue
                if props.get("sz"):
                    size = int(props.get("sz")) / 100 * 12700 / px
                    if size < MIN_PX - 0.5:
                        small.append((round(size), t.text.strip()[:40]))
                fonts |= {f.get("typeface") for f in props if f.tag in (A + "latin", A + "ea", A + "cs") and f.get("typeface")}
            alts = []
            for pic in root.iter():
                if pic.tag not in (P + "pic", P + "sp"):
                    continue
                props = pic.find(P + "spPr")
                if any(e.get("amt") == "0" for e in pic.iter(A + "alphaModFix")):
                    continue  # невидимая подложка, которую Canva добавляет под текст в фигуре
                if pic.tag == P + "pic" or (props is not None and props.find(A + "blipFill") is not None):
                    ext = next(pic.iter(A + "ext"), None)
                    background = ext is not None and int(ext.get("cx") or 0) >= SLIDE_W * px * 0.99
                    descr = next(pic.iter(P + "cNvPr")).get("descr") or ""
                    if descr or not background:  # фону слайда описание в Canva задать нельзя
                        alts.append(descr)
            notes = ""
            for kind, target in rels(z, part).values():
                if kind == "notesSlide" and target in z.namelist():
                    for sp in ET.fromstring(z.read(target)).iter(P + "sp"):
                        ph = next(sp.iter(P + "ph"), None)
                        if ph is not None and ph.get("type") == "body":  # остальное: дата и номер слайда
                            notes = "\n".join(t for t in paragraphs(sp) if not t.strip().isdigit())
            slides.append({"text": list(paragraphs(root)), "alts": alts, "notes": notes, "small": small, "fonts": fonts})
    return title, slides


def words(text):
    text = BRAND.sub("країна", plain(text)).lower()
    text = re.sub(r"[’ʼ`´‘]", "'", text)
    text = re.sub(r"(?<=\d) (?=\d{3}(?!\d))", "", text)
    found = re.findall(r"\d+(?:[.,:]\d+)*|[^\W\d_]+(?:'[^\W\d_]+)*", text)
    return Counter(w for w in found if w not in ("x", "х"))  # «x» между брендами заменяется на «×»


def show(counter, limit=60):
    items = [w if n == 1 else f"{w} ×{n}" for w, n in sorted(counter.items())]
    return ", ".join(items[:limit]) + (f" … и ещё {len(items) - limit}" if len(items) > limit else "")


def main():
    ap = argparse.ArgumentParser(description="Проверка презентации Edem (PPTX из Canva)")
    ap.add_argument("deck")
    ap.add_argument("--source")
    ap.add_argument("--base")
    ap.add_argument("--forbid", nargs="*", default=[])
    ap.add_argument("--dump", action="store_true")
    args = ap.parse_args()

    title, slides = read_pptx(args.deck)
    found = []
    base = set()
    if args.base:
        base = {" ".join(plain(t).split()).lower() for s in read_pptx(args.base)[1] for t in s["text"]}

    def scan(where, text):
        flat = plain(text)
        for w in args.forbid:
            if plain(w).lower() in flat.lower():
                found.append(f"{where}: осталось «{w}» → {flat.strip()[:80]!r}")
        for m in BRAND.findall(text):
            if m not in BRAND_OK:
                found.append(f"{where}: написание «{m}», нужно «KRA\u0407NA EDEM»")

    scan("название", title)
    for n, s in enumerate(slides, 1):
        at = f"слайд {n}"
        for t in s["text"]:
            flat = plain(t)
            scan(at, t)
            if re.search(r"\S {2,}\S", flat):
                found.append(f"{at}: двойной пробел → {flat.strip()[:60]!r}")
            if re.search(r"\s-\s", flat):
                found.append(f"{at}: дефис вместо тире → {flat.strip()[:60]!r}")
            if re.search(r"\S [xхXХ] \S", flat):
                found.append(f"{at}: буква «x» вместо знака «×» → {flat.strip()[:60]!r}")
            key = " ".join(flat.split()).lower()
            if key in base and len(key.split()) >= 3:
                found.append(f"{at}: абзац совпадает с основой → {flat.strip()[:80]!r}")
        for alt in s["alts"]:
            scan(at + ", описание фото", alt)
            if not alt.strip():
                found.append(f"{at}: у картинки нет описания")
            elif re.search(r"/|\\|\.(png|jpe?g|webp|svg|heic)\b", alt, re.I):
                found.append(f"{at}: в описании картинки путь к файлу → {alt[:80]!r}")
        if s["notes"]:
            scan(at + ", заметки", s["notes"])
            found.append(f"{at}: есть заметки докладчика, проверь → {plain(s['notes'])[:80]!r}")
        for size, t in s["small"]:
            found.append(f"{at}: мелкий текст, {size} px → {t!r}")
        for f in sorted(s["fonts"]):
            if not f.lower().startswith(FONTS) and not f.startswith("+"):
                found.append(f"{at}: чужой шрифт «{f}»")

    if args.dump:
        for n, s in enumerate(slides, 1):
            print(f"--- слайд {n}")
            print("\n".join(plain(t) for t in s["text"]))
        print()

    print(f"Название: {title or '(нет)'} | слайдов: {len(slides)} | картинок: {sum(len(s['alts']) for s in slides)}")
    if args.source:
        if args.source.lower().endswith(".pptx"):
            src = "\n".join(t for s in read_pptx(args.source)[1] for t in s["text"])
        else:
            with open(args.source, encoding="utf-8-sig") as f:
                src = f.read()
        have, need = words("\n".join(t for s in slides for t in s["text"])), words(src)
        lost, added = need - have, have - need
        if lost:
            found.append(f"потеряно из исходника: {show(lost)}")
        print(f"Слов в исходнике: {sum(need.values())}, потеряно: {sum(lost.values())}, добавлено: {sum(added.values())}")
        if added:
            print(f"Добавлено (объясни каждое): {show(added)}")
    print("\n".join("• " + f for f in dict.fromkeys(found)) if found else "Замечаний нет")
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main())
