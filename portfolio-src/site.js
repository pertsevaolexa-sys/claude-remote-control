/* Everything here is optional: with scripts off the site still reads and every link still works. */
(() => {
  'use strict';
  const doc = document, root = doc.documentElement;
  const $ = (s, el = doc) => el.querySelector(s), $$ = (s, el = doc) => [...el.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const wide = matchMedia('(min-width: 860px)');
  const single = root.hasAttribute('data-single');
  const pages = Object.fromEntries($$('main[data-page]').map(m => [m.dataset.page, m]));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const EASE = 'cubic-bezier(.2,.7,.1,1)';

  /* ── Letters ──────────────────────────────────────────────────────────────────────────────────
     Splits a headline into letters without moving any of them: each letter keeps the width it had
     in the running text, so kerning survives and nothing shifts when a letter gets heavier. */
  function split(el) {
    if (el.dataset.split) return $$('.l', el);
    el.dataset.split = 1;
    const size = parseFloat(getComputedStyle(el).fontSize), range = doc.createRange();
    const walk = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT), texts = [];
    while (walk.nextNode()) texts.push(walk.currentNode);
    const made = texts.map(node => {
      const box = doc.createDocumentFragment();
      node.data.split(/(\s+)/).reduce((at, part) => {
        if (part.trim()) {
          const word = doc.createElement('span');
          word.className = 'w'; word.style.cssText = 'display:inline-block;white-space:nowrap';
          [...part].forEach((c, k) => {
            range.setStart(node, at + k); range.setEnd(node, at + k + 1);
            const l = doc.createElement('span');
            l.className = 'l'; l.textContent = c;
            l.style.width = range.getBoundingClientRect().width / size + 'em';
            word.append(l);
          });
          box.append(word);
        } else if (part) box.append(part);
        return at + part.length;
      }, 0);
      return [node, box];
    });
    const label = el.textContent;
    made.forEach(([node, box]) => node.replaceWith(box));
    const quiet = doc.createElement('span');
    quiet.setAttribute('aria-hidden', 'true');
    quiet.append(...el.childNodes);
    const spoken = doc.createElement('span');
    spoken.className = 'sr'; spoken.textContent = label;
    el.append(spoken, quiet);
    return $$('.l', el);
  }

  /* Letters gain weight near the pointer and relax when it leaves. */
  function lean(area, getLetters, reach = 1.5) {
    if (!pointer || calm) return;
    let letters, spots, size, x = 0, y = 0, on = false, frame = 0;
    const measure = () => {
      letters = getLetters();
      size = parseFloat(getComputedStyle(letters[0]).fontSize);
      spots = letters.map(l => { const r = l.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2 + scrollY]; });
    };
    const tick = () => {
      let moving = false;
      letters.forEach((l, i) => {
        const d = Math.hypot(spots[i][0] - x, (spots[i][1] - scrollY - y) * .8) / (size * reach);
        const goal = on ? Math.exp(-d * d) : 0, now = l.heavy || 0, next = now + (goal - now) * .16;
        if (Math.abs(goal - next) > .004) moving = true;
        l.heavy = moving || on ? next : goal;
        l.style.fontWeight = Math.round(400 + 130 * l.heavy);
        l.style.translate = `${-.009 * l.heavy}em`;
      });
      frame = moving ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };
    area.addEventListener('pointerenter', e => { measure(); on = true; x = e.clientX; y = e.clientY; wake(); });
    area.addEventListener('pointermove', e => { if (!letters) measure(); on = true; x = e.clientX; y = e.clientY; wake(); });
    area.addEventListener('pointerleave', () => { on = false; if (letters) wake(); });
  }

  const name = $('.name');
  if (name) {
    lean(name, () => $$('.la .l', name));
    const last = $('.la .l:last-child', name.querySelector('.word:last-child'));
    const settle = () => root.classList.remove('intro');
    if (root.classList.contains('intro')) { last.addEventListener('animationend', settle, { once: true }); setTimeout(settle, 4000); }
  }
  $$('.row').forEach(r => lean(r, () => split($('.t', r))));
  $$('.next').forEach(a => lean(a, () => split($('.t', a)), 1.2));
  $$('.case-head .fit').forEach(h => lean(h, () => split($('.t', h)), 1.2));
  $$('.contact .fit').forEach(h => lean(h, () => split(h), 1.2));

  /* ── Things that happen as they come into view. Nothing is hidden beforehand. ───────────────── */
  const seen = (els, fn, options) => {
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(list => list.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); fn(e.target); } }), options);
    els.forEach(el => io.observe(el));
  };
  if (!calm && Element.prototype.animate) {
    seen($$('.underline'), el => el.animate([{ backgroundSize: '0 .055em' }, { backgroundSize: '100% .055em' }], { duration: 1100, delay: 250, easing: EASE, fill: 'backwards' }), { rootMargin: '0px 0px -12% 0px' });
    seen($$('.stat-value'), el => {
      const text = el.textContent;
      el.innerHTML = `<span class="sr">${text}</span><span aria-hidden="true">${[...text].map(c => `<span class="l">${c}</span>`).join('')}</span>`;
      $$('.l', el).forEach((l, i) => l.animate([{ transform: 'translateY(1.2em)' }, { transform: 'none' }], { duration: 900, delay: 80 + i * 60, easing: EASE, fill: 'backwards' }));
    }, { rootMargin: '0px 0px -4% 0px' });
  }

  /* On a phone the title nearest the middle of the screen is the dark one. */
  if (!pointer && 'IntersectionObserver' in window) {
    const near = new IntersectionObserver(list => list.forEach(e => e.target.toggleAttribute('data-near', e.isIntersecting)), { rootMargin: '-42% 0px -57% 0px' });
    $$('.row').forEach(r => near.observe(r));
  }

  /* ── Navigation bar: takes over the name once the big one has left, turns dark over black ───── */
  const bar = $('.nav'), links = $$('.nav nav a');
  const dark = $('[data-tone=dark]'), parts = ['work', 'approach', 'contact'].map(id => doc.getElementById(id));
  function updateBar() {
    const edge = bar.offsetHeight;
    if (name) bar.toggleAttribute('data-named', name.getBoundingClientRect().bottom < edge * .7);
    const box = dark && dark.getClientRects().length ? dark.getBoundingClientRect() : null;
    if (box && box.top <= edge / 2 && box.bottom >= edge / 2) bar.dataset.tone = 'dark'; else delete bar.dataset.tone;
    let here = $('.case') && (!single || !pages.home.hasAttribute('data-open')) ? 0 : -1;
    const end = scrollY + innerHeight > root.scrollHeight - 4;
    parts.forEach((p, i) => { if (p && p.getClientRects().length && (end || p.getBoundingClientRect().top < innerHeight * .5)) here = i; });
    links.forEach((a, i) => i === here ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  }

  /* ── Method: letters lift out of the wall of project text and form the headline ─────────────── */
  const wall = $('.wall'), line = $('.method-line');
  let fly = null;
  if (wall && line) {
    const source = wall.textContent;
    const setUp = () => {
      if (!wall.getClientRects().length) return;
      wall.textContent = source;
      const letters = split(line);
      letters.forEach(l => { l.style.transform = ''; });
      const text = wall.firstChild, range = doc.createRange(), box = wall.getBoundingClientRect();
      const spot = i => { range.setStart(text, i); range.setEnd(text, i + 1); return range.getBoundingClientRect(); };
      let low = 0, high = source.length - 1;                       // last letter that is actually visible
      while (low < high) { const mid = (low + high + 1) >> 1; spot(mid).bottom <= box.bottom + 1 ? low = mid : high = mid - 1; }
      const used = new Set(), size = parseFloat(getComputedStyle(line).fontSize), small = parseFloat(getComputedStyle(wall).fontSize) / size;
      const picks = letters.map((l, n) => {
        const want = l.textContent, aim = Math.round((n + .5) / letters.length * low);
        for (const same of [c => c === want, c => c.toLowerCase() === want.toLowerCase()])
          for (let d = 0; d <= low; d++) for (const i of [aim + d, aim - d]) if (i >= 0 && i <= low && !used.has(i) && same(source[i])) { used.add(i); return i; }
        return -1;
      });
      const base = line.getBoundingClientRect();
      const moves = letters.map((l, n) => {
        if (picks[n] < 0) return null;
        const from = spot(picks[n]), to = l.getBoundingClientRect();
        // line up the baselines: both boxes are centred on their line, so compare centres
        return { x: from.left - to.left, y: from.top + from.height / 2 - (to.top + to.height * small / 2), from: from.top };
      });
      // leave a gap in the wall where each letter was
      const cut = picks.map((i, n) => [i, n]).filter(p => p[0] >= 0).sort((a, b) => a[0] - b[0]), piece = doc.createDocumentFragment();
      let at = 0;
      cut.forEach(([i]) => { piece.append(source.slice(at, i)); const gap = doc.createElement('span'); gap.textContent = source[i]; piece.append(gap); at = i + 1; });
      piece.append(source.slice(at));
      wall.replaceChildren(piece);
      fly = { letters, moves, small, top: base.top + scrollY, width: innerWidth, last: -1 };
      assemble();
    };
    const smooth = t => t * t * (3 - 2 * t), out = t => 1 - (1 - t) ** 3;
    // Scrolling moves the letters. If you stop halfway, they finish by themselves.
    let auto = 0, idle = 0, running = 0;
    const finish = () => {
      const from = fly.last, begin = performance.now(), time = 300 + (1 - from) * 2000;
      const step = now => {
        auto = from + (1 - from) * clamp((now - begin) / time);
        running = auto < 1 ? requestAnimationFrame(step) : 0;
        assemble();
      };
      running = requestAnimationFrame(step);
    };
    const assemble = () => {
      if (!fly) return;
      const vh = innerHeight, y = fly.top - scrollY;
      if (y > vh * 1.15) auto = 0;                           // out of sight again: ready to play once more
      const p = Math.max(clamp((vh * .86 - y) / (vh * .5)), auto);
      clearTimeout(idle);
      if (p > 0 && p < 1 && !running) idle = setTimeout(finish, 280);
      if (p === fly.last) return;
      fly.last = p;
      const n = fly.letters.length;
      fly.letters.forEach((l, i) => {
        const m = fly.moves[i];
        if (!m) return;
        const t = clamp((p - i / n * .55) / .45), a = smooth(t), b = out(t);
        l.style.transform = t >= 1 ? '' : `translate(${m.x * (1 - a)}px,${m.y * (1 - b)}px) scale(${fly.small + (1 - fly.small) * a})`;
      });
    };
    if (!calm) {
      let timer = 0, width = innerWidth;
      (doc.fonts ? doc.fonts.ready : Promise.resolve()).then(setUp);
      addEventListener('resize', () => { if (innerWidth === width) return; width = innerWidth; clearTimeout(timer); timer = setTimeout(setUp, 120); });
      addEventListener('scroll', assemble, { passive: true });
      doc.addEventListener('page:open', () => { if (!fly || fly.width !== innerWidth) setUp(); else { fly.last = -1; assemble(); } });
    }
  }

  addEventListener('scroll', updateBar, { passive: true });
  addEventListener('resize', updateBar);
  updateBar();

  /* ── Galleries ────────────────────────────────────────────────────────────────────────────────
     Native sideways scrolling, so swiping feels like the phone's own. A mouse can drag, arrow keys
     and buttons move one picture at a time. */
  $$('.plates').forEach(box => {
    const strip = $('.strip', box), tools = $('.strip-bar', box), track = $('.strip-line', box), steps = $$('.step', box), items = [...strip.children];
    const room = () => strip.scrollWidth - strip.clientWidth;
    const stop = i => clamp(items[i].offsetLeft - items[0].offsetLeft, 0, room());
    const refresh = () => {
      if (!strip.clientWidth) return;
      const r = room(), at = strip.scrollLeft;
      tools.hidden = r < 4;
      track.style.setProperty('--from', clamp(at / strip.scrollWidth));
      track.style.setProperty('--size', strip.clientWidth / strip.scrollWidth);
      steps[0].disabled = at < 4; steps[1].disabled = at > r - 4;
    };
    const move = way => {
      const at = strip.scrollLeft, all = items.map((_, i) => stop(i));
      const to = way > 0 ? all.find(s => s > at + 4) : all.reverse().find(s => s < at - 4);
      strip.scrollTo({ left: to ?? (way > 0 ? room() : 0), behavior: calm ? 'auto' : 'smooth' });
    };
    steps.forEach(b => b.addEventListener('click', () => move(+b.dataset.step)));
    strip.addEventListener('keydown', e => {
      const way = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (way) { e.preventDefault(); move(way); }
    });
    strip.addEventListener('scroll', refresh, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(refresh).observe(strip);
    refresh();

    let grab = null, glide = 0;
    strip.addEventListener('dragstart', e => e.preventDefault());      // Firefox would pick the picture up instead
    strip.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button || room() < 4) return;
      cancelAnimationFrame(glide);
      grab = { x: e.clientX, from: strip.scrollLeft, last: e.clientX, time: e.timeStamp, speed: 0, moved: false, id: e.pointerId };
    });
    strip.addEventListener('pointermove', e => {
      if (!grab) return;
      const dx = e.clientX - grab.x;
      if (!grab.moved) {
        if (Math.abs(dx) < 6) return;
        grab.moved = true; strip.classList.add('is-dragging'); strip.setPointerCapture(grab.id);
      }
      const dt = Math.max(1, e.timeStamp - grab.time);
      grab.speed = grab.speed * .6 + (grab.last - e.clientX) / dt * .4;
      grab.last = e.clientX; grab.time = e.timeStamp;
      strip.scrollLeft = grab.from - dx;
    });
    const drop = e => {
      if (!grab) return;
      const g = grab; grab = null;
      if (!g.moved) return;
      const speed = e.timeStamp - g.time > 80 ? 0 : g.speed, from = strip.scrollLeft, aim = from + speed * 260;
      let to = items.map((_, i) => stop(i)).reduce((a, b) => Math.abs(b - aim) < Math.abs(a - aim) ? b : a);
      if (Math.abs(room() - aim) < Math.abs(to - aim)) to = room();
      const start = performance.now(), time = calm ? 1 : clamp(Math.abs(to - from) * 1.1, 260, 650);
      const step = now => {
        const t = clamp((now - start) / time);
        strip.scrollLeft = from + (to - from) * (1 - (1 - t) ** 4);
        if (t < 1) glide = requestAnimationFrame(step); else strip.classList.remove('is-dragging');
      };
      glide = requestAnimationFrame(step);
      const swallow = ev => { ev.preventDefault(); ev.stopPropagation(); };
      strip.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => strip.removeEventListener('click', swallow, { capture: true }), 60);
    };
    strip.addEventListener('pointerup', drop);
    strip.addEventListener('pointercancel', drop);
    items.forEach((item, i) => $('.plate-open', item).addEventListener('click', e => enlarge(items, i, e.detail === 0)));
  });

  /* ── Motion loops play while they are on screen, and can be paused ──────────────────────────── */
  const start = v => { const p = v.play(); if (p) p.catch(() => {}); };
  const rescue = v => {                    // some phones refuse a video that is written into the page itself
    const s = $('source', v);
    if (!s || !s.src.startsWith('data:') || v.dataset.rescued) return;
    v.dataset.rescued = 1;
    const [head, data] = s.src.split(','), raw = atob(data), bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
    v.src = URL.createObjectURL(new Blob([bytes], { type: head.slice(5).split(';')[0] }));
    v.load();
    if (v.dataset.on) start(v);
  };
  const loops = $$('.plate video');
  if (loops.length && 'IntersectionObserver' in window) {
    const show = new IntersectionObserver(list => list.forEach(({ target: v, isIntersecting }) => {
      if (isIntersecting && !v.dataset.held && !calm) { v.dataset.on = 1; start(v); }
      else { delete v.dataset.on; v.pause(); }
    }), { threshold: .4 });
    loops.forEach(v => {
      const b = v.closest('.plate-media').querySelector('.motion');
      const paint = () => { b.toggleAttribute('data-paused', v.paused); b.setAttribute('aria-label', v.paused ? 'Play' : 'Pause'); };
      b.hidden = false; paint();
      v.addEventListener('play', paint); v.addEventListener('pause', paint);
      v.addEventListener('error', () => rescue(v), true);
      b.addEventListener('click', () => {
        if (v.paused) { delete v.dataset.held; v.dataset.on = 1; start(v); } else { v.dataset.held = 1; v.pause(); }
      });
      show.observe(v);
    });
  }

  /* ── Enlarged pictures ────────────────────────────────────────────────────────────────────── */
  let light = null;
  function enlarge(items, index, byKeyboard) {
    if (!window.HTMLDialogElement) return;
    if (!light) {
      light = doc.createElement('dialog');
      light.className = 'light';
      light.setAttribute('aria-label', 'Pictures');
      const icon = d => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
      light.innerHTML = `<div class="light-bar"><button type="button" class="light-close">Close</button><div class="light-steps"><button type="button" class="step" aria-label="Previous picture">${icon('M20 12H4M11 5l-7 7 7 7')}</button><button type="button" class="step" aria-label="Next picture">${icon('M4 12h16M13 5l7 7-7 7')}</button></div></div><div class="light-strip"></div>`;
      doc.body.append(light);
      const strip = $('.light-strip', light), steps = $$('.step', light);
      const now = () => Math.round(strip.scrollLeft / strip.clientWidth);
      const go = way => strip.scrollTo({ left: clamp(now() + way, 0, strip.children.length - 1) * strip.clientWidth, behavior: calm ? 'auto' : 'smooth' });
      const sharpen = m => {                                   // the small phone version gives way to the full one
        if (!m || !m.srcset || m.dataset.sharp) return;
        m.dataset.sharp = 1;
        const full = new Image();
        full.src = m.src;
        full.decode().then(() => m.removeAttribute('srcset')).catch(() => {});
      };
      const sync = () => {
        const i = now();
        sharpen($('img', strip.children[i]));
        steps[0].disabled = i === 0; steps[1].disabled = i === strip.children.length - 1;
        $$('video', strip).forEach(v => v.closest('.light-slide') === strip.children[i] && !calm ? start(v) : v.pause());
      };
      steps.forEach((b, k) => b.addEventListener('click', () => go(k ? 1 : -1)));
      strip.addEventListener('scroll', sync, { passive: true });
      light.addEventListener('keydown', e => {
        const way = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (way) { e.preventDefault(); go(way); }
      });
      $('.light-close', light).addEventListener('click', () => light.shut());
      strip.addEventListener('click', e => { if (e.target.classList.contains('light-slide')) light.shut(); });
      light.addEventListener('cancel', e => { e.preventDefault(); light.shut(); });
      light.fitAll = () => [...strip.children].forEach(s => {
        const m = $('img,video', s), r = m.getAttribute('width') / m.getAttribute('height'), c = getComputedStyle(s);
        const w = s.clientWidth - parseFloat(c.paddingLeft) * 2, h = s.clientHeight - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom);
        const max = m.tagName === 'VIDEO' ? 1e4 : +m.getAttribute('width');
        // leave room for the caption, which is as wide as the picture
        let width = Math.min(w, (h - 48) * r, max);
        const lines = Math.ceil($('figcaption', s).textContent.length * 7.2 / width);
        width = Math.min(width, (h - 20 - lines * 22) * r);
        s.firstElementChild.style.setProperty('--w', width + 'px');
      });
      addEventListener('resize', () => { if (light.open) { const i = now(); light.fitAll(); strip.scrollTo({ left: i * strip.clientWidth, behavior: 'instant' }); } });
      light.at = now; light.sync = sync;
    }
    const strip = $('.light-strip', light);
    strip.replaceChildren(...items.map(item => {
      const slide = doc.createElement('div'), figure = doc.createElement('figure'), media = $('img,video', item).cloneNode(true);
      slide.className = 'light-slide';
      media.removeAttribute('loading');
      if (media.tagName === 'VIDEO') { const live = $('video', item); if (live.src) media.src = live.src; media.removeAttribute('data-on'); media.addEventListener('error', () => rescue(media), true); }
      figure.append(media, $('figcaption', item).cloneNode(true));
      slide.append(figure);
      return slide;
    }));
    const thumb = i => $('img,video', items[i]), big = i => $('img,video', strip.children[i]);
    const swap = async (from, change, to) => {                  // the picture itself grows to full screen and back
      if (calm || !doc.startViewTransition) { change(); return; }
      if (light.moving) { light.moving.skipTransition(); await light.settled; }      // still busy with the last one
      root.dataset.moving = 'picture';
      from.style.viewTransitionName = 'picture';
      light.moving = doc.startViewTransition(() => { from.style.viewTransitionName = ''; change(); to().style.viewTransitionName = 'picture'; });
      light.settled = light.moving.finished.finally(() => { to().style.viewTransitionName = ''; delete root.dataset.moving; light.moving = null; });
    };
    light.shut = () => {
      const i = light.at(), home = $('.plate-open', items[i]);
      home.classList.toggle('quiet', !byKeyboard);                 // no outline for people using a mouse
      home.addEventListener('blur', () => home.classList.remove('quiet'), { once: true });
      items[i].scrollIntoView({ block: 'nearest', inline: 'start', behavior: 'instant' });
      $$('video', strip).forEach(v => v.pause());
      swap(big(i), () => { light.close(); root.style.overflow = ''; home.focus({ preventScroll: true }); }, () => thumb(i));
    };
    swap(thumb(index), () => {
      light.showModal(); root.style.overflow = 'hidden';
      light.fitAll();
      strip.scrollTo({ left: index * strip.clientWidth, behavior: 'instant' });
      light.sync();
      $('.light-close', light).focus({ preventScroll: true });
    }, () => big(index));
  }

  /* ── Email: opens the mail app and copies the address, for people without one ───────────────── */
  $$('[data-mail]').forEach(a => {
    const label = a.textContent, address = a.href.replace('mailto:', '');
    let timer = 0;
    a.setAttribute('aria-live', 'polite');
    a.addEventListener('click', () => {
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(address).then(() => {
        a.style.minWidth = a.offsetWidth + 'px';
        a.textContent = 'Address copied';
        clearTimeout(timer);
        timer = setTimeout(() => { a.textContent = label; a.style.minWidth = ''; }, 2600);
      }).catch(() => {});
    });
  });

  /* ── From page to page: the headline you clicked travels to the top of the next page ────────── */
  const titleOf = a => a && $('.t', a);
  const rowOf = slug => slug && $(`.row[data-case="${slug}"]`);
  const showRow = row => {
    if (!row) return;
    const box = row.getBoundingClientRect();
    if (box.top < bar.offsetHeight || box.bottom > innerHeight) row.scrollIntoView({ block: 'center', behavior: 'instant' });
  };
  const glide = target => target ? target.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }) : scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
  if (!single) {
    doc.addEventListener('click', e => {                      // links within the page scroll there gently
      const a = e.target.closest('a[href^="#"]');
      if (!a || calm || a.classList.contains('skip')) return;
      root.style.scrollBehavior = 'smooth';
      setTimeout(() => { root.style.scrollBehavior = ''; }, 1000);
    });
    const slugFrom = url => { const f = new URL(url).pathname.split('/').pop().replace('.html', ''); const a = $$('[data-case]').find(l => l.pathname.split('/').pop().replace('.html', '') === f); return a && a.dataset.case; };
    let chosen = null;
    doc.addEventListener('click', e => { const a = e.target.closest('[data-case]'); if (a) chosen = titleOf(a); });
    addEventListener('pageswap', e => {
      if (!e.viewTransition || !wide.matches) return;
      const t = chosen || $('.case-head .t');
      if (!t) return;
      t.style.viewTransitionName = 'title';
      e.viewTransition.finished.finally(() => { t.style.viewTransitionName = ''; chosen = null; });
    });
    addEventListener('pagereveal', e => {
      if (!e.viewTransition || !wide.matches) return;
      const from = window.navigation && navigation.activation && navigation.activation.from;
      const t = $('.case-head .t') || (from && from.url && titleOf(rowOf(slugFrom(from.url))));
      if (!t) return;
      t.style.viewTransitionName = 'title';
      e.viewTransition.finished.finally(() => { t.style.viewTransitionName = ''; });
    });
    return;
  }

  /* One-file version: pages are sections of this document, addressed by #name. */
  const homeTitle = doc.title, places = {};
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  let current = null, chosen = null, jump = false;
  const read = () => { const id = decodeURIComponent(location.hash.slice(1)); return pages[id] ? { page: id } : id === 'contact' && current ? { page: current, anchor: id } : { page: 'home', anchor: id }; };
  const open = (to, back, from) => {
    Object.values(pages).forEach(m => m.toggleAttribute('data-open', m.dataset.page === to.page));
    bar.toggleAttribute('data-home', to.page === 'home');
    $('.page').dataset.view = to.page === 'home' ? 'home' : 'case';
    doc.title = to.page === 'home' ? homeTitle : pages[to.page].dataset.title + ' — ' + homeTitle.split(' — ')[0];
    current = to.page;
    const target = to.anchor && to.anchor !== 'top' && doc.getElementById(to.anchor);
    if (back != null) {
      scrollTo({ top: back, behavior: 'instant' });
      showRow(rowOf(from));
    } else if (target) target.scrollIntoView({ behavior: 'instant' });
    else scrollTo({ top: 0, behavior: 'instant' });
    updateBar();
    doc.dispatchEvent(new Event('page:open'));
  };
  const route = () => {
    const to = read(), from = current;
    if (to.page === from) {                                   // a jump within the page
      const target = to.anchor && to.anchor !== 'top' && doc.getElementById(to.anchor);
      glide(target);
      jump = false; return;
    }
    if (from) places[from] = places.now ?? scrollY;
    const returning = to.page === 'home' && from && places.home != null && (!jump || to.anchor === 'work' && chosen === 'back');
    const back = returning ? places.home : null;
    const start = from === null ? null : jump && chosen instanceof Element ? chosen : $('.case-head .t', pages[from]);
    const finish = () => to.page === 'home' ? titleOf(rowOf(from)) : $('.case-head .t', pages[to.page]);
    jump = false; chosen = null;
    if (!from || calm || !doc.startViewTransition) { open(to, back, from); return; }
    if (start && wide.matches) start.style.viewTransitionName = 'title';
    const t = doc.startViewTransition(() => {
      if (start) start.style.viewTransitionName = '';
      open(to, back, from);
      const f = finish();
      if (f && wide.matches) f.style.viewTransitionName = 'title';
    });
    t.finished.finally(() => { const f = finish(); if (f) f.style.viewTransitionName = ''; });
  };
  addEventListener('scroll', () => { places.now = scrollY; }, { passive: true });
  doc.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (a.classList.contains('skip')) { e.preventDefault(); pages[current].tabIndex = -1; pages[current].focus(); return; }
    jump = true;
    chosen = a.hasAttribute('data-back') ? 'back' : titleOf(a.closest('[data-case]'));
    if (a.hash === location.hash) { e.preventDefault(); route(); }
  });
  addEventListener('hashchange', route);
  route();
})();
