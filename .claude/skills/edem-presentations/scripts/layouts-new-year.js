/* EDEM · новогодний стиль. Заготовки слайдов для Canva edit-design-v2.
   Как пользоваться: вставь файл целиком в начало `code`, ниже вызови нужные функции, последней строкой напиши `return ops;`.
   p = id страницы, t = RED (бордо) или CREAM (крем), x1 и x2 = левый и правый край текстовой колонки. */
const ops = [];
const CORM = "YAFdJhX-538,0", TENOR = "YACgEVY5j_w,0", SCRIPT = "YACgEQzTJgs,0";
const RED = { bg: "MAHbL5S94uI", text: "#f6efe6", gold: "#c9a55a" };
const CREAM = { bg: "MAHbL0v8ZNg", text: "#2c1c10", gold: "#a07d3c" };
const STAR = "MAHbLwuGeMg";
// неразрывные пробелы: после коротких слов и внутри сумм
const SHORT = /(^|[\s«("])(та|і|й|у|в|з|зі|із|на|до|по|за|від|для|про|при|без|під|над|або|чи|не|що|як|це|а) (?=\S)/giu;
const nb = (s) => s.replace(SHORT, "$1$2\u00a0").replace(SHORT, "$1$2\u00a0").replace(/(\d) (?=\d{3}(\D|$))/g, "$1\u00a0").replace(/(\d) (?=грн)/g, "$1\u00a0");
const text = (p, s, top, left, width, size, color, font, extra) => { const b = add_text({ page_id: p, text: nb(s), top, left, width, font_size: size, color, font_ref: font, line_height: 1.2, ...(extra || {}) }); ops.push(b); return b; };
const rule = (p, y, x1, x2, color) => ops.push(add_line({ page_id: p, start_top: y, start_left: x1, end_top: y, end_left: x2, weight: 1, color }));

const background = (p, t) => ops.push(set_background({ page_id: p, media_id: t.bg }));
const star = (p, top, left, big) => ops.push(add_image({ page_id: p, media_id: STAR, top, left, width: big ? 150 : 84, height: big ? 146 : 81.8, alt_text: "Золота зірка" }));
// разделитель: линия, звезда, линия
const divider = (p, t, y, x1, x2) => { const c = (x1 + x2) / 2; rule(p, y, x1, c - 49.3, t.gold); rule(p, y, c + 49.3, x2, t.gold); star(p, y - 40.9, c - 42); };
// фото с растворённым краем (PNG из списка в photos.md или из fade_photo.py): side = "right" | "left".
// Готовые фото из списка растворены слева, то есть рассчитаны на правую сторону. Для левой стороны отрази фото
// вторым вызовом: flip_media({ locator_id, axis: "horizontal", flipped: true })
const photo = (p, side, media_id, alt_text, w) => { const width = w || 760; ops.push(add_image({ page_id: p, media_id, top: 0, left: side === "left" ? 0 : 1920 - width, width, height: 1080, alt_text })); };
// шапка: рукописный заголовок, подзаголовок капсом, разделитель. Возвращает верх контента
const head = (p, t, top, x1, x2, title, sub, center) => {
  const al = center ? { text_align: "center" } : {};
  text(p, title, top + 20, x1, x2 - x1, 108, t.text, SCRIPT, al);
  text(p, sub, top + 168, x1, x2 - x1, 48, t.gold, CORM, { letter_spacing: 0.0625, ...al });
  divider(p, t, top + 255.7, x1, x2);
  return top + 312;
};
const body = (p, t, top, x1, x2, s, size) => text(p, s, top, x1, x2 - x1, size || 30, t.text, TENOR, { line_height: 1.44 });
// нумерованный список: цифра золотом, текст рядом; gap = воздух между пунктами
const numbered = (p, t, top, x1, x2, items, size, gap) => {
  const s = size || 30; let y = top;
  items.forEach((it, i) => {
    text(p, "0" + (i + 1), y, x1, 70, 52, t.gold, CORM);
    const b = text(p, it, y + 8, x1 + 72, x2 - x1 - 72, s, t.text, TENOR, { line_height: 1.44 });
    y += s * 1.44 * (b.lines || 1) + (gap || 34);
  });
  return y;
};
// строки «название — текст» с золотыми линиями: rows = [["НАЗВА", "текст"], …]
const rows = (p, t, top, x1, x2, list) => {
  let y = top;
  list.forEach(([name, s], i) => {
    const a = text(p, name, y, x1, 330, 37, t.gold, CORM, { letter_spacing: 0.03 });
    const b = text(p, s, y + 6, x1 + 352, x2 - x1 - 352, 26, t.text, TENOR, { line_height: 1.44 });
    y += Math.max(37 * 1.2 * (a.lines || 1), 6 + 26 * 1.44 * (b.lines || 1)) + 20;
    if (i < list.length - 1) rule(p, y, x1, x2, t.gold);
    y += 18;
  });
  return y;
};
// три фото с подписями: items = [{ media_id, alt, name, text }, …], top = верх фотографий
const tiles = (p, t, top, items) => items.forEach((it, i) => {
  const x = 128 + i * 572.4;
  ops.push(add_image({ page_id: p, media_id: it.media_id, top, left: x, width: 520.4, height: 290.2, alt_text: it.alt }));
  text(p, it.name, top + 312, x, 520.4, 37, t.gold, CORM, { letter_spacing: 0.03 });
  text(p, it.text, top + 364, x, 520.4, 26, t.text, TENOR, { line_height: 1.44 });
});
// партнёрская модель: две одинаковые золотые рамки, a и b = { label, text, sum }.
// Рамка рисуется линиями: у add_shape без заливки Canva подставляет синий цвет
const frame = (p, t, top, x, w, h) => [[top, x, top, x + w], [top + h, x, top + h, x + w], [top, x, top + h, x], [top, x + w, top + h, x + w]]
  .forEach(([y1, a, y2, b]) => ops.push(add_line({ page_id: p, start_top: y1, start_left: a, end_top: y2, end_left: b, weight: 1, color: t.gold })));
const frames = (p, t, top, h, x1, x2, a, b) => {
  const w = (x2 - x1 - 56) / 2;
  [a, b].forEach((f, i) => {
    const x = x1 + i * (w + 56);
    frame(p, t, top, x, w, h);
    text(p, f.label, top + 40, x + 40, w - 80, 21, t.gold, TENOR, { letter_spacing: 0.286 });
    text(p, f.text, top + 82, x + 40, w - 80, 29, t.text, TENOR, { line_height: 1.44 });
    if (f.sum) { rule(p, top + h - 164, x + 40, x + w - 40, t.gold); text(p, f.sum, top + h - 142, x + 40, w - 80, 88, t.gold, CORM); }
  });
};
// мысль курсивом, золотая линия, вывод жирным золотом
const quote = (p, t, top, x1, x2, s, conclusion) => {
  const b = text(p, s, top, x1, x2 - x1, 42, t.text, CORM, { font_style: "italic", line_height: 1.32 });
  const y = top + 42 * 1.32 * (b.lines || 1) + 40;
  rule(p, y, x1, x2, t.gold);
  text(p, conclusion, y + 34, x1, x2 - x1, 32, t.gold, CORM, { font_weight: "bold", line_height: 1.44 });
};
