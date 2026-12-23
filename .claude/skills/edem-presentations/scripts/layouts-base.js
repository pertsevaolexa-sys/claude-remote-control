/* EDEM · основной стиль (proposal). Заготовки слайдов для Canva edit-design-v2.
   Как пользоваться: вставь файл целиком в начало `code`, ниже вызови нужные функции, последней строкой напиши `return ops;`.
   p = id страницы, t = LIGHT или DARK, col = где фото и какой ширины колонка текста (ключ из COL). */
const ops = [];
const CORM = "YAFdJhX-538,0", TENOR = "YACgEVY5j_w,0";
const LIGHT = { bg: "#f3eee7", title: "#251a13", body: "#534d45", gold: "#8a6e44", hair: "#d8cbb5" };
const DARK = { bg: "#212529", title: "#f6f2ec", body: "#dcd5cb", gold: "#a88b5e", hair: "#3a3f44" };
// [левый край текста, правый край текста, левый край фото, ширина фото]
const COL = { photoRight: [128, 1059, 1160.9, 759.1], photoRight700: [128, 1112, 1219.5, 700.5], photoLeft: [870.8, 1812, 0, 760.6], photoLeft640: [750.7, 1812, 0, 640.5], full: [128, 1792, 0, 0] };
// неразрывные пробелы: после коротких слов и внутри сумм
const SHORT = /(^|[\s«("])(та|і|й|у|в|з|зі|із|на|до|по|за|від|для|про|при|без|під|над|або|чи|не|що|як|це|а) (?=\S)/giu;
const nb = (s) => s.replace(SHORT, "$1$2\u00a0").replace(SHORT, "$1$2\u00a0").replace(/(\d) (?=\d{3}(\D|$))/g, "$1\u00a0").replace(/(\d) (?=грн)/g, "$1\u00a0");
const text = (p, s, top, left, width, size, color, font, extra) => { const b = add_text({ page_id: p, text: nb(s), top, left, width, font_size: size, color, font_ref: font, line_height: 1.2, ...(extra || {}) }); ops.push(b); return b; };
const rule = (p, y, x1, x2, color) => ops.push(add_line({ page_id: p, start_top: y, start_left: x1, end_top: y, end_left: x2, weight: 1, color }));

// фото во всю высоту слайда, край ровный, без растушёвки
const photo = (p, col, media_id, alt_text) => ops.push(add_image({ page_id: p, media_id, top: 0, left: COL[col][2], width: COL[col][3], height: 1080, alt_text }));
// шапка: заголовок капсом (перенос строки через \n), курсивный подзаголовок, золотая линия. Возвращает верх контента
const head = (p, t, col, top, title, sub, size) => {
  const s = size || 64, big = s >= 76, s2 = big ? 48 : 40, [x1, x2] = COL[col];
  const b = text(p, title, top, x1, x2 - x1, s, t.title, CORM, { line_height: 1.14, letter_spacing: big ? 0.025 : 0.031 });
  const y2 = top + s * 1.14 * (b.lines || title.split("\n").length) + 9, y3 = y2 + s2 * 1.2 + 25.5;
  text(p, sub, y2, x1, x2 - x1, s2, t.gold, CORM, { font_style: "italic" });
  rule(p, y3, x1, x2, t.gold);
  return y3 + 29;
};
const body = (p, t, col, top, s, size) => text(p, s, top, COL[col][0], COL[col][1] - COL[col][0], size || 28, t.body, TENOR, { line_height: 1.44 });
// мелкая подпись капсом вразрядку
const label = (p, t, col, top, s) => text(p, s, top, COL[col][0], COL[col][1] - COL[col][0], 21, t.gold, TENOR, { letter_spacing: 0.286 });
// список направлений: 01 НАЗВА, между строками тонкие линии
const numbered = (p, t, col, top, names) => names.forEach((name, i) => {
  const y = top + i * 60, [x1, x2] = COL[col];
  text(p, "0" + (i + 1), y, x1, 66, 48, t.gold, CORM);
  text(p, name, y + 17.4, x1 + 72, x2 - x1 - 72, 29, t.title, CORM, { letter_spacing: 0.034 });
  if (i < names.length - 1) rule(p, y + 64.6, x1, x2, t.hair);
});
// одно направление: крупная цифра, название, под ними пункты. Маркеры списка ставятся вторым вызовом (см. canva.md).
// Возвращает блок с пунктами: верх следующего направления = .bottom + 40
const point = (p, t, col, top, num, name, items, size) => {
  const [x1, x2] = COL[col], s = size || 28;
  text(p, num, top, x1, 74, 56, t.gold, CORM);
  text(p, name, top + 18.6, x1 + 82, x2 - x1 - 82, 36, t.title, CORM, { letter_spacing: 0.034 });
  return text(p, items.join("\n"), top + 88, x1, x2 - x1, s, t.body, TENOR, { line_height: 1.44 });
};
// прайс: rows = [["Послуга", "4 000 грн"], …]. Цена стоит на строке первой линии названия. Возвращает верх следующего блока
const prices = (p, t, col, top, rows) => {
  const [x1, x2] = COL[col], pw = 200; let y = top;
  rows.forEach(([name, price], i) => {
    const b = text(p, name, y, x1, x2 - x1 - pw - 12, 27, t.body, TENOR, { line_height: 1.35 });
    text(p, price, y - 8, x2 - pw, pw, 36, t.title, CORM, { text_align: "end" });
    y += 36.45 * (b.lines || 1) + 11.5;
    if (i < rows.length - 1) rule(p, y, x1, x2, t.hair);
    y += 12;
  });
  return y;
};
// правая колонка прайса: целое фото сверху, под ним графитовый блок с итогом и главной ценой
const priceBlock = (p, media_id, alt_text, sumLabel, sum, mainLabel, main) => {
  ops.push(add_image({ page_id: p, media_id, top: 0, left: 1159.5, width: 760.5, height: 507.4, alt_text }));
  ops.push(add_shape({ page_id: p, top: 507, left: 1159.5, width: 760.5, height: 573, shape: "rectangle", color: DARK.bg }));
  const cap = { letter_spacing: 0.286, line_height: 1.45 };
  text(p, sumLabel, 601, 1231.5, 390, 21, DARK.gold, TENOR, cap);
  text(p, sum, 607, 1608, 240, 48, DARK.body, CORM, { text_align: "end" });
  rule(p, 702, 1231.5, 1848, DARK.hair);
  text(p, mainLabel, 746, 1231.5, 616.5, 21, DARK.gold, TENOR, cap);
  text(p, main, 811.4, 1227.5, 620.5, 128, DARK.title, CORM);
};
// пакет из трёх частей: items = [{ media_id, alt, name, sub, points: [] }, …] на айвори, top = верх фотографий
const tiles = (p, t, top, items) => items.forEach((it, i) => {
  const x = 127.3 + i * 568.45, w = 528.4;
  ops.push(add_image({ page_id: p, media_id: it.media_id, top, left: x, width: w, height: 330.3, alt_text: it.alt }));
  text(p, "0" + (i + 1) + "   " + it.name, top + 344.3, x, w, 34, t.title, CORM, { letter_spacing: 0.034 });
  text(p, it.sub, top + 385.6, x, w, 34, t.gold, CORM, { font_style: "italic" });
  text(p, it.points.join("\n"), top + 435.6, x, w, 26, t.body, TENOR, { line_height: 1.44 });
});
// мысль курсивом во весь блок
const quote = (p, t, col, top, s) => text(p, s, top, COL[col][0], COL[col][1] - COL[col][0], 44, t.title, CORM, { font_style: "italic", line_height: 1.32 });
