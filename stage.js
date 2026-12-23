/* DOMiNANCE: the specimen viewer. Zoom, move, turn and reset one photo. The photo and everything drawn on it (pins, painted
   areas) sit in one layer, so they always move together. Loaded when a page needs it.
   DQStage.html({ key, img: { src, w, h, x2 }, over: svg shapes in photo pixels, alt, big }) then DQStage.mount(root). */
(function () {
  'use strict';
  const ic = d => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const IN = ic('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4M11 8v6M8 11h6"/>'), OUT = ic('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4M8 11h6"/>');
  const CW = ic('<path d="M20 4v6h-6"/><path d="M19.5 10A8 8 0 1 0 20 14"/>'), CCW = ic('<path d="M4 4v6h6"/><path d="M4.5 10A8 8 0 1 1 4 14"/>');
  const FIT = ic('<path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/>'), BIG = ic('<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>'), X = ic('<path d="M6 6l12 12M18 6 6 18"/>');
  const MAX = 8, views = new Map(), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const view = k => { let v = views.get(k); if (!v) { if (views.size > 60) views.clear(); views.set(k, v = { s: 1, x: 0, y: 0, r: 0 }); } return v; };
  const moved = v => v.s !== 1 || v.r % 360 !== 0 || v.x || v.y;

  function html(o) {
    const b = (act, icon, label) => '<button type="button" data-stg="' + act + '" aria-label="' + label + '">' + icon + '</button>', i = o.img;
    return '<div class="stg' + (o.cls ? ' ' + o.cls : '') + '" data-key="' + esc(o.key) + '" data-w="' + i.w + '" data-h="' + i.h + '"' + (i.x2 ? ' data-x2="' + esc(i.x2) + '"' : '') + ' data-noswipe>' +
      '<div class="stgbox" tabindex="0" role="group" aria-label="' + esc(o.alt) + '. Plus and minus zoom, arrow keys move, square brackets turn, 0 resets"><div class="stgin"><img src="' + esc(i.src) + '" alt="' + esc(o.alt) + '" draggable="false" decoding="async">' +
      (o.over ? '<svg viewBox="0 0 ' + i.w + ' ' + i.h + '" aria-hidden="true">' + o.over + '</svg>' : '') + '</div><p class="stgerr" hidden role="alert">This photo could not load. <button type="button" class="btn small" data-stg="again">Try again</button></p></div>' +
      '<div class="stgbar" role="group" aria-label="Photo controls">' + b('out', OUT, 'Zoom out') + b('in', IN, 'Zoom in') + b('ccw', CCW, 'Turn left') + b('cw', CW, 'Turn right') + b('fit', FIT, 'Reset photo') + '<i></i>' + b('big', BIG, 'Larger photo') + '</div></div>';
  }
  /* Where the layer goes: the photo is fitted to the box at the angle it is turned to, then scaled and moved from the middle. */
  function layout(w, h, W, H, v) {
    const a = v.r * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), f = Math.min(W / (w * c + h * s), H / (w * s + h * c));
    const bw = (w * c + h * s) * f * v.s, bh = (w * s + h * c) * f * v.s, mx = Math.max(0, (bw - W) / 2), my = Math.max(0, (bh - H) / 2);
    v.x = Math.max(-mx, Math.min(mx, v.x)); v.y = Math.max(-my, Math.min(my, v.y));
    return { f, w: w * f, h: h * f };
  }
  function apply(el) {
    const box = el.firstElementChild, inn = box.firstElementChild, v = view(el.dataset.key), W = box.clientWidth, H = box.clientHeight, w = +el.dataset.w, h = +el.dataset.h; if (!W || !H) return;
    const l = layout(w, h, W, H, v);
    inn.style.width = l.w + 'px'; inn.style.height = l.h + 'px';
    inn.style.transform = 'translate(-50%,-50%) translate(' + v.x + 'px,' + v.y + 'px) rotate(' + v.r + 'deg) scale(' + v.s + ')';
    inn.querySelectorAll('[data-up]').forEach(t => t.setAttribute('transform', 'rotate(' + -v.r + ' ' + t.dataset.up + ')')); // letters stay upright
    box.style.touchAction = v.s > 1.01 ? 'none' : 'pan-y'; box.classList.toggle('in', v.s > 1.01);
    const bar = el.lastElementChild, off = (k, x) => { bar.querySelector('[data-stg="' + k + '"]').disabled = x; };
    off('out', v.s <= 1.01); off('in', v.s >= MAX - .01); off('fit', !moved(v));
    const img = inn.firstElementChild; if (el.dataset.x2 && l.f * v.s * Math.min(2, devicePixelRatio || 1) > 1.15) { const big = new Image(), to = el.dataset.x2; delete el.dataset.x2; big.onload = () => { img.src = to; }; big.src = to; }
  }
  // Zoom about a point of the box, given from its middle, so what is under the finger stays there.
  function zoom(v, k, px, py) { const s = Math.max(1, Math.min(MAX, v.s * k)), m = s / v.s; v.x = px - (px - v.x) * m; v.y = py - (py - v.y) * m; v.s = s; }
  function act(el, what) {
    const v = view(el.dataset.key);
    if (what === 'in') zoom(v, 1.5, 0, 0); else if (what === 'out') zoom(v, 1 / 1.5, 0, 0);
    else if (what === 'cw' || what === 'ccw') { v.r = (Math.round(v.r / 90) + (what === 'cw' ? 1 : -1)) * 90; }
    else if (what === 'fit') Object.assign(v, { s: 1, x: 0, y: 0, r: 0 });
    else if (what === 'again') { const i = el.querySelector('img'), u = i.src.replace(/[?&]r=\d+$/, ''); el.querySelector('.stgerr').hidden = true; i.src = u + '?r=' + Date.now(); return; }
    else if (what === 'big') {
      const on = el.classList.toggle('full'), b = el.querySelector('[data-stg="big"]'); document.body.classList.toggle('stgopen', on); b.innerHTML = on ? X : BIG; b.setAttribute('aria-label', on ? 'Close larger photo' : 'Larger photo');
    }
    apply(el);
  }
  function mount(root) {
    document.body.classList.remove('stgopen');
    (root || document).querySelectorAll('.stg:not([data-on])').forEach(el => {
      el.dataset.on = 1; const box = el.firstElementChild, img = box.querySelector('img'), ps = new Map(); let last = null, tap = 0;
      const v = () => view(el.dataset.key), at = p => { const r = box.getBoundingClientRect(); return [p.x - r.left - r.width / 2, p.y - r.top - r.height / 2]; };
      img.addEventListener('error', () => { el.querySelector('.stgerr').hidden = false; }); img.addEventListener('load', () => { el.querySelector('.stgerr').hidden = true; });
      if (img.complete && !img.naturalWidth && img.src) el.querySelector('.stgerr').hidden = false;
      const two = () => { const [a, b] = [...ps.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
      box.addEventListener('pointerdown', e => {
        if (e.target.closest('button') || (e.pointerType === 'mouse' && e.button)) return;
        ps.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { box.setPointerCapture(e.pointerId); } catch (x) { }
        last = ps.size === 2 ? two() : null; if (ps.size === 1) el.dataset.down = e.clientX + ',' + e.clientY;
      });
      box.addEventListener('pointermove', e => {
        const p = ps.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
        if (ps.size === 1) { if (v().s > 1.01) { v().x += dx; v().y += dy; apply(el); } return; }
        if (ps.size === 2 && last) { const n = two(), c = at(n), q = v(); let turn = n.a - last.a; if (turn > 180) turn -= 360; if (turn < -180) turn += 360; q.x += n.x - last.x; q.y += n.y - last.y; zoom(q, n.d / (last.d || 1), c[0], c[1]); q.r += turn; last = n; apply(el); }
      });
      const up = e => {
        if (!ps.delete(e.pointerId)) return; const was = last; last = null;
        if (was) { const q = v(), near = Math.round(q.r / 90) * 90; if (Math.abs(q.r - near) < 9) { q.r = near; apply(el); } return; } // a small slip of two fingers is not a turn
        const d = (el.dataset.down || '').split(','), still = e.type === 'pointerup' && Math.hypot(e.clientX - d[0], e.clientY - d[1]) < 9; if (!still) { tap = 0; return; }
        if (e.timeStamp - tap < 320) { const q = v(), c = at({ x: e.clientX, y: e.clientY }); if (q.s > 1.01) { q.s = 1; q.x = q.y = 0; } else zoom(q, 2.5, c[0], c[1]); apply(el); tap = 0; } else tap = e.timeStamp;
      };
      box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
      box.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey && !el.classList.contains('full')) return; e.preventDefault(); const c = at({ x: e.clientX, y: e.clientY }); zoom(v(), Math.exp(-e.deltaY / 240), c[0], c[1]); apply(el); }, { passive: false });
      box.addEventListener('keydown', e => {
        const q = v(), step = 40, k = e.key, mv = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[k];
        if (mv) { if (q.s <= 1.01) return; q.x += mv[0]; q.y += mv[1]; apply(el); }
        else if (k === '+' || k === '=') act(el, 'in'); else if (k === '-') act(el, 'out'); else if (k === '0') act(el, 'fit'); else if (k === ']') act(el, 'cw'); else if (k === '[') act(el, 'ccw'); else return;
        e.preventDefault(); e.stopPropagation();
      });
      apply(el); if (window.ResizeObserver) new ResizeObserver(() => apply(el)).observe(box);
    });
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-stg]'); if (b) { e.stopPropagation(); act(b.closest('.stg'), b.dataset.stg); } });
  document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; const el = document.querySelector('.stg.full'); if (el) { e.stopImmediatePropagation(); act(el, 'big'); } }, true);
  window.DQStage = { html, mount, layout, view, reset: () => views.clear() };
})();
