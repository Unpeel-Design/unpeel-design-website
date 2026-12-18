/* ═══════════════════════════════════════════════
   Unpeel Design · redesign preview
   Every movement follows the grid (G.cell).
   The mouse is a small round cursor that grows into
   "View project" over the work.
   ═══════════════════════════════════════════════ */
(() => {
  'use strict';

  const d = document;
  const h = d.documentElement;
  const w = window;
  /* The Dutch pages (redesign/nl/) say <html lang="nl">: the few labels this script writes follow it */
  const NL = (h.lang || '').toLowerCase().startsWith('nl');
  const reduce = w.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = w.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const mqDesk = w.matchMedia('(min-width: 1100px)');
  const mqTab = w.matchMedia('(min-width: 700px)');
  const G = { W: 0, cols: 24, cell: 55, mx: 60 };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const $$ = (s, r = d) => Array.from(r.querySelectorAll(s));
  const resizers = [];
  let lenis = null;
  let motion = false;
  const arrived = Promise.resolve();
  /* ── Grid measurement ─────────────────────── */
  function measure() {
    const W = h.clientWidth;
    const cols = mqDesk.matches ? 24 : (mqTab.matches ? 12 : 8);
    const m = cols === 8 ? 0.5 : 1;
    const cell = Math.min(72, Math.floor(W / (cols + 2 * m)));
    Object.assign(G, { W, cols, cell, mx: Math.round((W - cols * cell) / 2) });
    h.style.setProperty('--cell', cell + 'px');
    h.style.setProperty('--mx', G.mx + 'px');
  }

  /* Round section heights up to whole cells so the grid lines stay aligned. */
  function snap() {
    const els = $$('[data-snap]');
    const depth = (el) => { let n = 0; for (let p = el; p; p = p.parentElement) n++; return n; };
    els.forEach((el) => { el.style.minHeight = ''; });
    [...new Set(els.map(depth))].sort((a, b) => b - a).forEach((lv) => {
      const group = els.filter((el) => depth(el) === lv);
      const hs = group.map((el) => el.getBoundingClientRect().height);
      group.forEach((el, i) => { el.style.minHeight = Math.max(1, Math.ceil(hs[i] / G.cell - 0.02)) * G.cell + 'px'; });
    });
  }

  /* ── Language dropdown ────────────────────── */
  $$('[data-lang]').forEach((el) => {
    const sum = el.querySelector('summary');
    d.addEventListener('click', (e) => { if (el.open && !el.contains(e.target)) el.open = false; });
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape' && el.open) { e.preventDefault(); el.open = false; sum.focus(); } });
  });

  /* ── "Only 1 spot left in <this month>" under Reserve your spot ──
     The month follows the calendar, so it never goes out of date. */
  {
    const month = new Date().toLocaleString(NL ? 'nl-BE' : 'en-GB', { month: 'long' });
    $$('[data-booking]').forEach((el) => { el.textContent = (NL ? 'Nog 1 plek vrij in ' : 'Only 1 spot left in ') + month; });
  }

  /* ── Service pages: the chapters slide over each other (see .is-stacked in the CSS) ──
     Each sheet sticks once its bottom reaches the bottom of the screen, so every line can be
     read before the next sheet covers it. */
  const stack = d.querySelector('[data-stack]');
  const sheets = stack ? Array.from(stack.children) : [];
  // Where a sheet sits in the page when nothing is stuck: the stack's top plus the sheets before it
  function stackTop(el) {
    let y = el.parentElement.getBoundingClientRect().top + w.scrollY;
    for (const s of el.parentElement.children) { if (s === el) break; y += s.offsetHeight; }
    return y;
  }
  if (sheets.length) {
    stack.classList.add('is-stacked');
    // The first sheet stops below the menu (the others bring that space along as padding)
    const place = () => {
      const off = sheets[1] ? parseFloat(getComputedStyle(sheets[1]).paddingTop) : 0;
      sheets.forEach((s, i) => { s.style.top = Math.min(i ? 0 : off, w.innerHeight - s.offsetHeight) + 'px'; });
    };
    place();
    w.addEventListener('resize', place);
    if ('ResizeObserver' in w) { const ro = new ResizeObserver(place); sheets.forEach((s) => ro.observe(s)); }
  }

  /* ── Service pages: the contents list marks the chapter you are reading ── */
  {
    const links = Array.from(d.querySelectorAll('[data-toc] a'));
    const secs = links.map((a) => d.getElementById(a.getAttribute('href').slice(1)));
    if (links.length && secs.every(Boolean)) {
      let cur = null;
      const mark = () => {
        const line = w.scrollY + w.innerHeight * 0.45;
        let i = 0;
        secs.forEach((s, j) => { if ((s.parentElement === stack ? stackTop(s) : s.getBoundingClientRect().top + w.scrollY) <= line) i = j; });
        if (i === cur) return;
        cur = i;
        links.forEach((a, j) => { if (j === i) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      };
      mark();
      w.addEventListener('scroll', mark, { passive: true });
      w.addEventListener('resize', mark);
    }
  }

  /* ── Contact form: sends in the background, then says thanks ──
     The ticked needs travel as one line ("Brand identity, Web design"). */
  {
    const form = d.querySelector('[data-contact]');
    if (form) {
      const note = form.querySelector('.ctform__note');
      const btn = form.querySelector('.ctform__send');
      const done = d.getElementById('ctdone');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const data = new FormData(form);
        const needs = data.getAll('need');
        data.delete('need');
        if (needs.length) data.set('needs', needs.join(', '));
        btn.disabled = true;
        note.classList.remove('is-error');
        note.textContent = NL ? 'Versturen…' : 'Sending…';
        fetch(form.action, { method: 'POST', body: data, headers: { Accept: 'application/json' } })
          .then((res) => {
            if (!res.ok) throw new Error('form');
            form.hidden = true;
            done.hidden = false;
            done.focus();
          })
          .catch(() => {
            btn.disabled = false;
            note.classList.add('is-error');
            note.innerHTML = (NL ? 'Er ging iets mis. Mail me gerust op ' : 'Something went wrong. Please email me at ') + '<a href="mailto:design.arnaudboone@gmail.com">design.arnaudboone@gmail.com</a>.';
          });
      });
    }
  }

  /* ── Language: a click on EN / NL is remembered in this browser (unpeel_lang), so the English
     homepage never sends this visitor to Dutch against their choice (see the script in its head) ── */
  d.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[hreflang]');
    if (a) { try { w.localStorage.setItem('unpeel_lang', a.hreflang.slice(0, 2)); } catch (err) {} }
  });
  let landingRef = '';
  try { landingRef = w.sessionStorage.getItem('unpeel_ref') || ''; w.sessionStorage.removeItem('unpeel_ref'); } catch (e) {}

  /* ── Cookies: a small note at the bottom left ──
     Google Analytics only loads after "Accept". The choice is kept in this browser, under the same
     name as on the old site, so someone who already chose there is not asked again. */
  {
    const KEY = 'unpeel_cookie_consent';
    const GA = 'G-295D1F09W3';
    const note = d.querySelector('[data-cookie]');
    const loadGA = () => {
      if (w.gtag) return;
      const s = d.createElement('script');
      s.async = true;
      s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA;
      d.head.appendChild(s);
      w.dataLayer = w.dataLayer || [];
      w.gtag = function () { w.dataLayer.push(arguments); };
      w.gtag('js', new Date());
      w.gtag('config', GA, landingRef ? { page_referrer: landingRef } : {});
    };
    let choice = null;
    try { choice = w.localStorage.getItem(KEY); } catch (e) {}
    if (choice === 'accepted') loadGA();
    else if (!choice && note) {
      const close = (value) => {
        try { w.localStorage.setItem(KEY, value); } catch (e) {}
        if (value === 'accepted') loadGA();
        note.classList.add('is-out');
        w.setTimeout(() => { note.hidden = true; }, 260);
      };
      note.querySelector('[data-cookie-yes]').addEventListener('click', () => close('accepted'));
      note.querySelector('[data-cookie-no]').addEventListener('click', () => close('declined'));
      w.setTimeout(() => { note.hidden = false; note.classList.add('is-in'); }, 1400);
    }
  }

  /* ── Mobile menu ──────────────────────────── */
  const menu = d.getElementById('menu');
  const menuBtn = d.querySelector('[data-menu-open]');
  const menuClose = d.querySelector('[data-menu-close]');
  const outside = [d.getElementById('main'), d.querySelector('.foot'), d.getElementById('head')];
  function openMenu() {
    menu.hidden = false;
    menuBtn.setAttribute('aria-expanded', 'true');
    outside.forEach((el) => el && (el.inert = true));
    if (lenis) lenis.stop();
    h.style.overflow = 'hidden';
    requestAnimationFrame(() => { menu.classList.add('is-open'); const a = menu.querySelector('.menu__nav a'); if (a) a.focus(); });
  }
  function closeMenu(returnFocus = true) {
    if (menu.hidden) return;
    menu.classList.remove('is-open');
    menuBtn.setAttribute('aria-expanded', 'false');
    outside.forEach((el) => el && (el.inert = false));
    if (lenis) lenis.start();
    h.style.overflow = '';
    setTimeout(() => { menu.hidden = true; }, reduce ? 0 : 320);
    if (returnFocus) menuBtn.focus();
  }
  if (menu && menuBtn) {
    menuBtn.addEventListener('click', openMenu);
    menuClose.addEventListener('click', () => closeMenu());
    menu.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); closeMenu(); } });
    $$('a', menu).forEach((a) => a.addEventListener('click', () => closeMenu(false)));
    mqDesk.addEventListener('change', (e) => { if (e.matches) closeMenu(false); });
  }

  /* ── Reel lightbox ────────────────────────── */
  const reel = d.getElementById('reel');
  const reelVideo = reel && reel.querySelector('video');
  let reelOpener = null;
  function openReel(from) {
    reelOpener = from;
    reel.hidden = false;
    h.classList.add('is-reel');
    outside.forEach((el) => el && (el.inert = true));
    if (lenis) lenis.stop();
    h.style.overflow = 'hidden';
    requestAnimationFrame(() => {
      reel.classList.add('is-open');
      reel.querySelector('[data-reel-close]').focus();
      reelVideo.currentTime = 0;
      reelVideo.play().catch(() => {});
    });
  }
  function closeReel() {
    if (reel.hidden) return;
    reel.classList.remove('is-open');
    h.classList.remove('is-reel');
    reelVideo.pause();
    outside.forEach((el) => el && (el.inert = false));
    if (lenis) lenis.start();
    h.style.overflow = '';
    setTimeout(() => { reel.hidden = true; }, reduce ? 0 : 320);
    if (reelOpener) reelOpener.focus();
  }
  if (reel) {
    $$('[data-reel]').forEach((b) => b.addEventListener('click', () => openReel(b)));
    reel.querySelector('[data-reel-close]').addEventListener('click', closeReel);
    reel.addEventListener('click', (e) => { if (e.target === reel) closeReel(); });
    d.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeReel(); });
  }

  /* ── Image reveal: photos and videos open from the middle outwards,
     one cell at a time (the same movement as the fill on the services rows) ── */
  function armCover(el) {
    el.classList.add('is-armed');
    el.style.clipPath = 'inset(0 50% 0 50%)';
    const c = { el, done: false, started: false };
    return c;
  }
  function revealCover(c, delay = 0) {
    if (!c || c.done || c.started) return;
    c.started = true;
    const half = () => c.el.offsetWidth / 2;
    const steps = Math.max(1, Math.ceil(half() / G.cell - 0.02));
    const st = { n: 0 };
    const apply = () => {
      const side = Math.max(0, half() - Math.round(st.n) * G.cell);
      c.el.style.clipPath = `inset(0 ${side.toFixed(1)}px 0 ${side.toFixed(1)}px)`;
    };
    c.tw = gsap.to(st, {
      n: steps,
      duration: steps * 0.06,
      delay,
      ease: `steps(${steps})`,
      onUpdate: apply,
      onComplete: () => {
        c.done = true;
        c.el.style.clipPath = '';
        c.el.classList.remove('is-armed');
        c.el.classList.add('is-revealed');
      }
    });
  }

  /* ── Trail: tinted squares left behind by moving letters ── */
  function makeTrail(host, tone) {
    let layer = host.querySelector(':scope > .trail');
    if (!layer) {
      layer = d.createElement('div');
      layer.className = 'trail';
      layer.setAttribute('aria-hidden', 'true');
      host.prepend(layer);
    }
    if (tone) layer.style.setProperty('--trail', tone);
    const cells = new Map();
    return {
      clear() { cells.forEach((el) => el.remove()); cells.clear(); },
      mark(el) {
        const hr = host.getBoundingClientRect();
        const r = el.getBoundingClientRect();
        const c = G.cell;
        const x0 = Math.floor((r.left - hr.left - G.mx) / c + 0.02);
        const x1 = Math.ceil((r.right - hr.left - G.mx) / c - 0.02);
        const y0 = Math.floor((r.top - hr.top) / c + 0.02);
        const y1 = Math.ceil((r.bottom - hr.top) / c - 0.02);
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const k = x + ',' + y;
            const prev = cells.get(k);
            if (prev) prev.remove();
            const i = d.createElement('i');
            i.style.transform = `translate(${G.mx + x * c}px, ${y * c}px)`;
            i.addEventListener('animationend', () => { i.remove(); if (cells.get(k) === i) cells.delete(k); });
            cells.set(k, i);
            layer.appendChild(i);
          }
        }
      }
    };
  }

  /* ── Assemble: letters step into place along the grid ── */
  function assemble(svg, legs, trail, opts = {}) {
    const paths = $$('path', svg);
    const vbW = svg.viewBox.baseVal.width;
    const cu = vbW / G.cols;           // one grid cell, in SVG units
    const step = opts.step || 0.058;
    const stagger = opts.stagger || 0.1;
    const tl = gsap.timeline({ paused: true });
    paths.forEach((p, i) => {
      const [dx, dy, order] = legs[i];
      gsap.set(p, { x: dx * cu, y: dy * cu, opacity: 1 });
      let t = i * stagger;
      order.split('').forEach((axis) => {
        const n = Math.abs(axis === 'x' ? dx : dy);
        if (!n) return;
        let last = null;
        tl.to(p, {
          [axis]: 0,
          duration: n * step,
          ease: `steps(${n})`,
          onStart: () => trail && trail.mark(p),
          onUpdate() {
            const v = gsap.getProperty(p, axis);
            if (v !== last) { last = v; if (trail) trail.mark(p); }
          }
        }, t);
        t += n * step;
      });
    });
    return tl;
  }

  /* ── Type-in: text revealed left to right, one cell at a time ── */
  function typeIn(el, delay = 0) {
    const r = el.getBoundingClientRect();
    const n = clamp(Math.ceil(r.width / G.cell), 2, 30);
    return gsap.to(el, {
      clipPath: 'inset(0 0% 0 0)',
      duration: n * 0.03,
      ease: `steps(${n})`,
      delay,
      onComplete: () => { el.style.clipPath = 'none'; }
    });
  }

  /* ── Invert rows: a black fill grows out from the hovered cell ── */
  function setupInvert() {
    $$('.inv').forEach((el) => {
      const inner = el.querySelector('.inv__inner');
      if (!inner) return;
      const fill = d.createElement('span');
      fill.className = 'inv__fill';
      fill.setAttribute('aria-hidden', 'true');
      fill.appendChild(inner.cloneNode(true));
      el.appendChild(fill);
      const st = { n: -1, k0: 0, kmin: 0, kmax: 0 };
      let tw = null;
      const apply = () => {
        const n = Math.round(st.n);
        if (n < 0) { fill.style.clipPath = 'inset(0 50% 0 50%)'; return; }
        const r = el.getBoundingClientRect();
        const L = clamp(G.mx + (st.k0 - n) * G.cell - r.left, 0, r.width);
        const R = clamp(G.mx + (st.k0 + n + 1) * G.cell - r.left, 0, r.width);
        fill.style.clipPath = `inset(0 ${(r.width - R).toFixed(1)}px 0 ${L.toFixed(1)}px)`;
      };
      const to = (target) => {
        if (tw) tw.kill();
        const dist = Math.abs(target - Math.round(st.n));
        if (!motion || !dist) { st.n = target; apply(); return; }
        tw = gsap.to(st, { n: target, duration: dist * 0.024, ease: `steps(${dist})`, onUpdate: apply, onComplete: apply });
      };
      const open = (clientX) => {
        const r = el.getBoundingClientRect();
        st.kmin = Math.floor((r.left - G.mx) / G.cell);
        st.kmax = Math.ceil((r.right - G.mx) / G.cell) - 1;
        if (st.n < 0) st.k0 = clientX == null ? st.kmin : clamp(Math.floor((clientX - G.mx) / G.cell), st.kmin, st.kmax);
        to(Math.max(st.k0 - st.kmin, st.kmax - st.k0));
      };
      const close = () => to(-1);
      if (fine) {
        el.addEventListener('pointerenter', (e) => open(e.clientX));
        el.addEventListener('pointerleave', () => { if (d.activeElement !== el) close(); });
      }
      el.addEventListener('focus', () => { if (el.matches(':focus-visible')) open(null); });
      el.addEventListener('blur', () => { if (!el.matches(':hover')) close(); });
      w.addEventListener('resize', apply);
    });
  }

  /* ── Cursor: a small round dot; over the work it grows into "View project" ── */
  function setupCursor(onScroll) {
    if (!fine) return;
    const cur = d.createElement('div');
    cur.className = 'cursor';
    cur.setAttribute('aria-hidden', 'true');
    const dot = d.createElement('span');
    dot.className = 'cursor__dot';
    const label = d.createElement('span');
    label.className = 'cursor__label';
    dot.appendChild(label);
    cur.appendChild(dot);
    d.body.appendChild(cur);
    h.classList.add('has-cursor');
    // The dot follows closely; without animation it simply sits on the mouse.
    const smooth = motion && w.gsap;
    const qx = smooth ? gsap.quickTo(cur, 'x', { duration: 0.18, ease: 'power3' }) : (v) => { cur.style.left = v + 'px'; };
    const qy = smooth ? gsap.quickTo(cur, 'y', { duration: 0.18, ease: 'power3' }) : (v) => { cur.style.top = v + 'px'; };
    let px = -100, py = -100, state = '';
    const set = (target) => {
      const view = target && target.closest ? target.closest('[data-view]') : null;
      const link = !view && target && target.closest ? target.closest('a[href], button, summary, label, [role="button"]') : null;
      const next = view ? 'view' : (link ? 'link' : '');
      if (view) label.textContent = view.dataset.view || (NL ? 'Bekijk project' : 'View project');
      if (next === state) return;
      state = next;
      cur.classList.toggle('is-view', next === 'view');
      cur.classList.toggle('is-link', next === 'link');
    };
    d.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      if (!cur.classList.contains('is-on')) {
        if (smooth) gsap.set(cur, { x: e.clientX, y: e.clientY });
        cur.classList.add('is-on');
      }
      px = e.clientX; py = e.clientY;
      qx(px); qy(py);
      set(e.target);
    }, { passive: true });
    d.addEventListener('pointerdown', () => cur.classList.add('is-down'));
    d.addEventListener('pointerup', () => cur.classList.remove('is-down'));
    h.addEventListener('pointerleave', () => cur.classList.remove('is-on'));
    // Scrolling moves the page under a still mouse: check what is under it now.
    onScroll(() => { if (px >= 0) set(d.elementFromPoint(px, py)); });
  }

  /* ── Videos play only while on screen ── */
  function setupLoops() {
    const films = $$('video[data-loop]');
    if (!films.length || !('IntersectionObserver' in w)) return;
    films.forEach((v) => {
      v.muted = true;
      // Optional data-from: the first run starts on the poster frame, so the still and the film
      // match without a jump. Afterwards the video loops from the start as usual.
      const from = parseFloat(v.dataset.from);
      if (from > 0) v.currentTime = from;
      // Optional data-start: skip a video's intro, also on every loop.
      const start = parseFloat(v.dataset.start);
      if (start > 0) {
        v.loop = false;
        const jump = () => { if (v.currentTime < start) v.currentTime = start; };
        v.addEventListener('loadedmetadata', jump);
        v.addEventListener('play', jump);
        v.addEventListener('ended', () => { v.currentTime = start; v.play().catch(() => {}); });
      }
    });
    if (reduce) { films.forEach((v) => { v.removeAttribute('autoplay'); v.pause(); }); return; }
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      const v = e.target;
      if (e.isIntersecting) { v.preload = 'auto'; v.play().catch(() => {}); }
      else if (!v.paused) v.pause();
    }), { threshold: 0.15 });
    films.forEach((v) => io.observe(v));
  }

  /* ── Sound button: the video starts muted; "Sound on" plays it from the start with sound.
     Works in low power mode too, because the click itself starts the video. ── */
  function setupSound() {
    $$('[data-sound]').forEach((btn) => {
      const v = btn.parentElement.querySelector('video');
      const label = btn.querySelector('[data-sound-label]');
      if (!v) return;
      btn.addEventListener('click', () => {
        const on = v.muted;
        v.muted = !on;
        if (on) { v.currentTime = 0; v.play().catch(() => {}); }
        btn.classList.toggle('is-on', on);
        label.textContent = on ? (NL ? 'Geluid uit' : 'Sound off') : (NL ? 'Geluid aan' : 'Sound on');
      });
    });
  }

  /* ── Anchor links scroll smoothly, one cell below the header ── */
  function bindAnchors() {
    $$('a[href^="#"]').forEach((a) => {
      a.addEventListener('click', (e) => {
        const id = a.getAttribute('href').slice(1);
        const target = id === 'top' ? d.body : d.getElementById(id);
        if (!target) return;
        e.preventDefault();
        if (target.parentElement === stack && stack.classList.contains('is-stacked')) {
          const off = target === sheets[0] && sheets[1] ? parseFloat(getComputedStyle(sheets[1]).paddingTop) : 0;
          const y = stackTop(target) - off;
          if (lenis) lenis.scrollTo(y, { duration: 1.1 });
          else w.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
          return;
        }
        if (lenis) lenis.scrollTo(id === 'top' ? 0 : target, { duration: 1.1, offset: id === 'top' ? 0 : -G.cell });
        else w.scrollTo({ top: id === 'top' ? 0 : target.getBoundingClientRect().top + w.scrollY - G.cell, behavior: reduce ? 'auto' : 'smooth' });
      });
    });
  }

  /* ── Statement: scattered words come together as you scroll ── */
  function setupStatement() {
    const box = d.querySelector('.statement__words');
    if (!box) return;
    const words = $$('.w', box);
    const offs = [];
    const size = () => {
      const lineCells = Math.max(1, Math.round(parseFloat(getComputedStyle(box).lineHeight) / G.cell));
      let seed = 11;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
      const placed = [];
      const hit = (a) => placed.some((b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h);
      const range = G.cols === 24 ? 4 : 3;
      words.forEach((el, i) => {
        const nx = el.offsetLeft - box.offsetLeft;
        const ny = el.offsetTop - box.offsetTop;
        const col = Math.round(nx / G.cell);
        const row = Math.round(ny / G.cell);
        const span = Math.max(1, Math.ceil(el.offsetWidth / G.cell));
        let best = null;
        for (let k = 0; k < 120; k++) {
          const cand = { x: Math.floor(rnd() * (G.cols - span + 1)), y: Math.max(0, row + Math.round((rnd() * 2 - 1) * range)), w: span, h: lineCells };
          if (Math.abs(cand.x - col) + Math.abs(cand.y - row) < 3) continue;
          if (!hit(cand)) { best = cand; break; }
        }
        if (!best) best = { x: clamp(col, 0, G.cols - span), y: row + lineCells * 2, w: span, h: lineCells };
        placed.push(best);
        offs[i] = { ox: best.x * G.cell - nx, oy: (best.y - row) * G.cell };
      });
    };
    size();
    resizers.push(size);
    if (!motion) return;
    const qx = (i) => (v) => {
      v = parseFloat(v);
      if (Math.abs(v) < G.cell * 0.5) return '0px';
      const o = offs[i].ox;
      return Math.round((v - o) / G.cell) * G.cell + o + 'px';
    };
    const qy = (v) => Math.round(parseFloat(v) / G.cell) * G.cell + 'px';
    const tl = gsap.timeline({
      scrollTrigger: { trigger: box, start: 'top 92%', end: 'bottom 52%', scrub: 0.5, invalidateOnRefresh: true }
    });
    words.forEach((el, i) => {
      tl.fromTo(el,
        { x: () => offs[i].ox, y: () => offs[i].oy },
        { x: 0, y: 0, ease: 'none', duration: 1, modifiers: { x: qx(i), y: qy } },
        i * 0.14);
    });
  }

  /* ── Projects page: filter pills ──
     Shows only the projects of one discipline and lays them out again
     two by two: one large and one smaller, swapping sides every row.
     The projects that stay open again from the middle outwards.
     With an odd number, the last project keeps its place on the left, as if it had a partner. */
  function layoutCards(cards) {
    cards.forEach((el, i) => {
      const pair = Math.floor(i / 2);
      const first = i % 2 === 0;
      const big = (pair % 2 === 0) === first;
      const left = first;
      el.classList.toggle('card--big', big);
      el.classList.toggle('card--small', !big);
      el.classList.toggle('card--l', left);
      el.classList.toggle('card--r', !left);
    });
  }
  /* In each row, hovering the smaller project makes it grow smoothly while its partner shrinks
     (desktop with a mouse only). The css does the movement; this only says which pair is open.
     A last project on its own still grows when it is the smaller one. */
  function setupSwap(cards) {
    let pairs = [];
    const pairOf = new Map();
    const set = (p, on) => {
      const small = [p.l, p.r].find((c) => c && c.classList.contains('card--small'));
      if (!small) return;
      const big = small === p.l ? p.r : p.l;
      small.classList.toggle('is-grow', on);
      if (big) big.classList.toggle('is-shrink', on);
    };
    const reset = () => pairs.forEach((p) => { clearTimeout(p.t); set(p, false); });
    if (fine) {
      cards.forEach((c) => {
        c.addEventListener('pointerenter', (e) => {
          const p = pairOf.get(c);
          if (!p || e.pointerType !== 'mouse' || !mqDesk.matches) return;
          clearTimeout(p.t);
          set(p, c.classList.contains('card--small'));
        });
        c.addEventListener('pointerleave', () => {
          const p = pairOf.get(c);
          if (!p) return;
          clearTimeout(p.t);
          p.t = setTimeout(() => set(p, false), 140);
        });
      });
      resizers.push(reset);
    }
    return (shown) => {
      reset();
      pairs = [];
      pairOf.clear();
      for (let i = 0; i < shown.length; i += 2) {
        const p = { l: shown[i], r: shown[i + 1] || null, t: 0 };
        pairs.push(p);
        pairOf.set(p.l, p);
        if (p.r) pairOf.set(p.r, p);
      }
    };
  }

  /* ── Logo strip: it never stops; the logo passing under the mouse shows its own colour ── */
  function setupLogoLight() {
    const strip = d.querySelector('[data-logos]');
    if (!strip || !fine) return;
    let x = 0, y = 0, over = false, raf = 0, lit = null;
    const light = (logo) => {
      if (logo === lit) return;
      if (lit) lit.classList.remove('is-lit');
      if (logo) logo.classList.add('is-lit');
      lit = logo;
    };
    const tick = () => {
      raf = 0;
      if (!over) { light(null); return; }
      const el = d.elementFromPoint(x, y);
      light(el && strip.contains(el) ? el.closest('.logo') : null);
      raf = requestAnimationFrame(tick);
    };
    strip.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      over = true; x = e.clientX; y = e.clientY;
      if (!raf) raf = requestAnimationFrame(tick);
    });
    strip.addEventListener('pointermove', (e) => { x = e.clientX; y = e.clientY; });
    strip.addEventListener('pointerleave', () => { over = false; light(null); });
  }

  function setupFilters() {
    const grid = d.querySelector('[data-cards]');
    if (!grid) return;
    const cards = $$('.card', grid);
    const pairUp = setupSwap(cards);
    pairUp(cards);
    // "More projects" on a project page has the hover but no filter pills.
    const bar = d.querySelector('[data-filters]');
    if (!bar) return;
    const pills = $$('[data-filter]', bar);
    const total = bar.querySelector('[data-filter-status]');
    const show = (tag) => {
      pills.forEach((p) => p.setAttribute('aria-pressed', String(p.dataset.filter === tag)));
      const shown = cards.filter((c) => tag === 'all' || c.dataset.tags.split(' ').includes(tag));
      // The new layout appears at once; only hovering glides.
      grid.classList.add('no-anim');
      cards.forEach((c) => { c.hidden = !shown.includes(c); });
      layoutCards(shown);
      pairUp(shown);
      requestAnimationFrame(() => requestAnimationFrame(() => grid.classList.remove('no-anim')));
      if (total) total.textContent = shown.length + (shown.length === 1 ? ' project' : (NL ? ' projecten' : ' projects'));
      snap();
      if (!motion) return;
      ScrollTrigger.refresh();
      let k = 0;
      shown.forEach((c) => {
        const m = c.querySelector('.cellimg');
        if (!m) return;
        if (m._st) { m._st.kill(); m._st = null; }
        if (m._cover && m._cover.tw) m._cover.tw.kill();
        m._cover = armCover(m);
        if (m.getBoundingClientRect().top < w.innerHeight) revealCover(m._cover, (k++) * 0.08);
        else m._st = ScrollTrigger.create({ trigger: m, start: startAt(m, 0.82, 0.62), once: true, onEnter: () => revealCover(m._cover) });
      });
    };
    pills.forEach((p) => p.addEventListener('click', () => { if (p.getAttribute('aria-pressed') !== 'true') show(p.dataset.filter); }));
  }

  /* ── Scroll start helper: if already on screen, fire right away ── */
  const startAt = (el, desk, phone = desk) => () => {
    const f = mqTab.matches ? desk : phone;
    const top = el.getBoundingClientRect().top + w.scrollY;
    if (top < w.scrollY + w.innerHeight - 1) return w.scrollY - 1;
    return Math.min(top - w.innerHeight * f, ScrollTrigger.maxScroll(w) - 2);
  };

  /* ── Resize ── */
  function bindResize(after) {
    let t = 0, lastW = h.clientWidth;
    w.addEventListener('resize', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const W = h.clientWidth;
        measure();
        snap();
        if (W !== lastW) after();
        else if (w.ScrollTrigger) ScrollTrigger.refresh();
        lastW = W;
      }, 140);
    });
  }

  /* ═══ INIT ═══ */
  function init() {
    motion = !!(w.gsap && w.ScrollTrigger) && !reduce;
    if (!motion) h.classList.remove('js-motion');
    measure();
    snap();
    setupInvert();
    setupLoops();
    setupSound();

    if (!motion) {
      setupCursor(() => {});
      bindAnchors();
      setupStatement();
      setupFilters();
      setupLogoLight();
      bindResize(() => resizers.forEach((fn) => fn()));
      if (d.fonts && d.fonts.ready) d.fonts.ready.then(snap);
      return;
    }

    gsap.registerPlugin(ScrollTrigger);
    if (w.Lenis) {
      lenis = new Lenis({ lerp: 0.11, smoothWheel: true });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    }
    setupCursor((fn) => { if (lenis) lenis.on('scroll', fn); else w.addEventListener('scroll', fn, { passive: true }); });
    bindAnchors();

    /* Header: always stays in view; once the page scrolls it gets its floating look */
    const head = d.getElementById('head');
    ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate(self) { head.classList.toggle('is-floating', self.scroll() > 2); }
    });

    /* Arriving from another page of the site: the page opened from the middle already,
       so whatever is on screen is simply there. Further down, things still appear as you scroll. */
    const internal = h.classList.contains('is-internal');
    const onScreen = (el) => el.getBoundingClientRect().top < w.innerHeight;

    /* Hero (homepage only): on a first visit the wordmark builds itself, then the video and text appear */
    const hero = d.querySelector('.hero');
    if (hero && !(internal && onScreen(hero))) {
      const heroSvg = hero.querySelector('[data-assemble="hero"]');
      const heroTrail = makeTrail(hero, 'rgba(100,139,226,.5)');   /* brand blue */
      const heroCover = armCover(hero.querySelector('.cellimg'));
      const heroType = $$('[data-type]', hero);
      // u, n, p, e, e, l: [cells right, cells down, order of moves]
      const HERO_LEGS = [[0, 5, 'y'], [0, 7, 'y'], [3, 4, 'yx'], [0, 6, 'y'], [4, 5, 'yx'], [6, 0, 'x']];
      const heroTl = assemble(heroSvg, HERO_LEGS, heroTrail);
      arrived.then(() => {
        heroTl.play();
        revealCover(heroCover, 0.5);
        heroType.forEach((el, i) => typeIn(el, 0.85 + i * 0.16));
      });
      resizers.push(() => heroTrail.clear());
    }

    setupStatement();
    setupFilters();
    setupLogoLight();

    /* Footer wordmark slides in from the right */
    const foot = d.querySelector('.foot');
    const footSvg = foot.querySelector('[data-assemble="foot"]');
    const footTrail = makeTrail(foot, 'rgba(29,29,27,.16)');
    const vb = footSvg.viewBox.baseVal;
    const footLegs = $$('path', footSvg).map((p) => {
      const b = p.getBBox();
      const col = Math.floor(((b.x - vb.x) / vb.width) * G.cols);
      return [G.cols + 1 - col, 0, 'x'];
    });
    const footTl = assemble(footSvg, footLegs, footTrail, { step: 0.03, stagger: 0.09 });
    ScrollTrigger.create({ trigger: footSvg, start: 'top 92%', once: true, onEnter: () => footTl.play() });
    resizers.push(() => footTrail.clear());

    /* Everything else: covers and type-ins as they scroll into view */
    $$('.cellimg').forEach((el) => {
      if (el.classList.contains('is-armed') || el.classList.contains('is-revealed')) return;
      if (internal && onScreen(el)) { el.classList.add('is-revealed'); return; }
      el._cover = armCover(el);
      el._st = ScrollTrigger.create({ trigger: el, start: startAt(el, 0.82, 0.62), once: true, onEnter: () => arrived.then(() => revealCover(el._cover)) });
    });
    /* The logo strip opens from the middle outwards, like the images */
    $$('[data-logos]').forEach((el) => {
      if (internal && onScreen(el)) { el.classList.add('is-revealed'); return; }
      const c = armCover(el);
      ScrollTrigger.create({ trigger: el, start: startAt(el, 0.9, 0.7), once: true, onEnter: () => arrived.then(() => revealCover(c)) });
    });
    $$('[data-type]').forEach((el) => {
      if (hero && el.closest('.hero')) return;
      if (internal) {
        if (onScreen(el)) return;
        el.style.clipPath = 'inset(0 100% 0 0)';
      }
      ScrollTrigger.create({ trigger: el, start: startAt(el, 0.88, 0.75), once: true, onEnter: () => arrived.then(() => typeIn(el)) });
    });

    bindResize(() => {
      resizers.forEach((fn) => fn());
      ScrollTrigger.refresh();
    });
    if (d.fonts && d.fonts.ready) {
      const settle = () => { snap(); resizers.forEach((fn) => fn()); ScrollTrigger.refresh(); };
      d.fonts.ready.then(settle);
      d.fonts.addEventListener('loadingdone', settle);
    }
    w.addEventListener('load', () => { snap(); ScrollTrigger.refresh(); });
  }

  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', init);
  else init();
})();
