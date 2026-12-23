/* DOMiNANCE navigation: each tab keeps its own screens, and swiping moves between tabs. Loaded before app.js.
   A tab is a stack of entries: { h: page address, y: scroll, ui: what the student opened, filtered or typed there,
   over: true for a sheet or side panel, same: true when the page under it is the one still showing behind it,
   sheet: which sheet, ext: true when a Breakdown opened this page, so Back returns to that Breakdown }.
   The browser has one history for the whole app, so every step inside a tab adds one browser entry and a change of tab
   adds none. Back always means "one step back in this tab". See docs/progress.md, "Tabs, Back and swiping".
   A visit is what Home opens in another tab: a short stack that stands in for that tab's own. visits[tab] is the tab's own
   stack, put aside until the visit ends. Back at the first page of a visit returns to Home, where the student left it. */
window.DQNav = host => {
  'use strict';
  const KEY = 'dq.nav', roots = host.tabs.map(t => '#/' + t), root = t => '#/' + t;
  const fresh = t => ({ h: root(t), y: 0, ui: {} });
  let i = 0, tab = 'home', stacks = {}, visits = {}, ahead = null, settled = false, started = false, left = false;
  const stack = () => stacks[tab] || (stacks[tab] = [fresh(tab)]);
  const top = () => stack()[stack().length - 1];
  const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify({ i, tab, stacks, visits, ahead, key: window.navigation && navigation.currentEntry ? navigation.currentEntry.key : '' })); } catch (e) { } };
  const remember = () => { if (settled) top().y = window.scrollY; };
  const url = h => history.replaceState({ i }, '', h);
  const add = h => { history.pushState({ i: ++i }, '', h); if (ahead && ahead.i >= i) ahead = null; };
  function show(how) { settled = false; keep(); host.show(how); }
  // A tab that was opened earlier may be deeper than the browser history left under it.
  // Outside Home there is one spare step, so Back from a tab's main screen goes to Home and does not close the app.
  function pad() { while (i < stack().length - (tab === 'home' ? 1 : 0)) add(top().h); }
  function pop() { const s = stack(), gone = s.pop(), now = top(); if (gone.same) { now.ui = gone.ui; now.y = gone.y; } }
  function unvisit(t) { stacks[t] = visits[t] || [fresh(t)]; delete visits[t]; } // the tab's own screens come back
  function toHome() { Object.keys(visits).forEach(unvisit); tab = 'home'; }
  // Home opens a page that belongs to tab t. The panel it was chosen from closes, and its place in the browser history is reused.
  function visit(t, e, drop) {
    remember(); let from = '', shut = false;
    while (top().over && stack().length > 1) { if (host.covers(top().h)) from = top().h; pop(); shut = true; }
    if (drop) { if (stack().length > 1) stack().pop(); else stacks.home = [fresh('home')]; }
    if (from) top().from = from;
    const spare = shut && i >= stack().length; if (!spare) url(top().h); // only a closed panel's entry may be reused
    if (!(t in visits)) visits[t] = stacks[t] || null;
    stacks[t] = [Object.assign({ y: 0, ui: {} }, e)]; tab = t;
    if (spare) { url(e.h); if (ahead && ahead.i >= i) ahead = null; } else add(e.h);
    show('visit');
  }
  const away = h => { const t = tab === 'home' && host.owner(h); return t && t !== 'home' ? t : ''; };

  function stepBack(n) {
    const s = stack(), all = n;
    while (n > 0 && (stack().length > 1 || tab in visits)) { n--; if (stack().length > 1) pop(); else { ahead = { i: i + n + 1, tab, stack: stack() }; toHome(); } }
    if (n < all) { /* went back inside this tab, or from a visit to Home */ }
    else if (s[0].h !== root(tab)) stacks[tab] = [fresh(tab)];
    else if (tab !== 'home') toHome();
    else if (i > 0) { url(top().h); history.go(-i); return; } // nothing left to retrace: the next Back leaves the app
    url(top().h); pad(); show('back');
  }
  function push(h, more) { stack().push(Object.assign({ h, y: 0, ui: {} }, more)); }
  // An address from outside may name a panel; the page it covers goes in under it.
  function arrive(h) {
    if (stack().length && top().over) stack().pop();
    if (!host.covers(h)) { push(h); return; }
    const under = host.base(h); if (!stack().length || top().h !== under) push(under);
    push(h, { over: true, same: true, ui: top().ui, y: top().y });
  }
  function moved() {
    if (!started) return; // the course list is still loading; start() reads whatever address is there by then
    const st = history.state, h = location.hash;
    if (st && st.i != null) {
      if (st.i === i) { if (h !== top().h) url(top().h); return; }
      if (st.i < i && host.hold && host.hold()) { history.pushState({ i }, '', top().h); ahead = null; return; } // the page asks first: stay, and put the step back
      const d = i - st.i; i = st.i;
      if (d > 0) { remember(); stepBack(d); return; }
      // Forward: into the visit that Back left, or one page further on
      remember(); const t = away(h);
      if (ahead && ahead.i === i && tab === 'home') { visits[ahead.tab] = stacks[ahead.tab] || null; stacks[ahead.tab] = ahead.stack; tab = ahead.tab; ahead = null; if (top().h !== h) url(top().h); }
      else if (t) { visits[t] = stacks[t] || null; stacks[t] = [{ h, y: 0, ui: {} }]; tab = t; }
      else push(h);
      show('new'); return;
    }
    if (h === top().h) { url(h); return; }
    // an address typed or opened from outside the app's own links
    remember(); i++; ahead = null;
    const t = host.tabFor(h) || tab; if (t === 'home') toHome(); else tab = t;
    if (t in visits && host.tabFor(h)) unvisit(t); // a page opened from outside belongs to the tab itself, not to the visit from Home
    if (roots.includes(h)) { stacks[tab] = [stack()[0].h === h ? stack()[0] : fresh(tab)]; url(h); show('back'); return; }
    arrive(h); url(h); pad(); show('new');
  }
  window.addEventListener('popstate', moved);
  window.addEventListener('hashchange', moved);
  window.addEventListener('pagehide', () => { if (started) { remember(); keep(); } }); // leaving before the start must not wipe the saved tabs
  window.addEventListener('pageshow', e => { if (e.persisted && left) { left = false; show('back'); } }); // the browser kept the page as it was, with the panel still drawn
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  function swap(h, more) {
    const t = away(h); if (t) { visit(t, Object.assign({ h }, more), !top().over); return; }
    const s = stack(); remember(); s[s.length - 1] = Object.assign({ h, y: 0, ui: {} }, more);
    if (!more && s.length > 1 && s[s.length - 2].h === h) s.pop();
    url(h); show('new');
  }
  function popTo(n) { const d = stack().length - 1 - n; if (d <= i) history.go(-d); else { while (stack().length - 1 > n) pop(); url(top().h); show('back'); } }
  function open(t) { // change tab: its screens come back as they were left
    if (t === tab) return;
    remember(); while (top().over && stack().length > 1) pop();
    if (t === 'home') toHome(); else tab = t; url(top().h); pad(); show('tab');
  }
  function go(h, opt) {
    const s = stack(), at = s.map(e => !e.over && e.h).lastIndexOf(h);
    if (h === top().h && !top().over) { show('stay'); return; }
    if (tab in visits && stacks.home && stacks.home[stacks.home.length - 1].h === h) { remember(); if (i >= s.length) history.go(-s.length); else { toHome(); url(top().h); show('back'); } return; } // the Home page this visit came from
    if (roots.includes(h)) {
      const t = h.slice(2), own = stacks[t]; // Home asked for the tab's main screen; if the tab is deeper than that, its place is kept
      if (tab === 'home' && t !== 'home' && own && (own.length > 1 || own[0].h !== h)) visit(t, { h }); else api.tap(t);
      return;
    }
    if (at >= 0 && !(opt && opt.replace)) { remember(); popTo(at); return; }
    const to = away(h); if (to) { visit(to, { h, ui: (opt && opt.ui) || {} }, !!(opt && opt.replace) && !top().over); return; }
    const over = host.covers(h), same = over && host.base(h) === top().h; // the course behind a topic, the topics behind the setup
    if (top().over || (opt && opt.replace)) { swap(h, over ? { over } : opt && opt.ui ? { ui: opt.ui } : null); return; }
    remember();
    push(h, same ? { over, same, ui: top().ui, y: top().y } : over ? { over } : null); add(h); show('new');
  }
  const api = {
    go, swap, open, visit,
    tab: () => tab, visiting: () => tab in visits, entry: top, depth: () => stack().length,
    under: () => stack().length > 1 ? stack()[stack().length - 2].h : '',
    ui: () => top().ui, save: keep,
    ext: () => !!top().ext && i === 0,
    // back one step; a page opened cold has nothing under it, so it goes to the page above
    back(up) { if (api.ext()) { history.back(); return; } if (stack().length > 1) { if (i > 0) history.back(); else { pop(); url(top().h); show('back'); } } else if (tab in visits) { if (i > 0) history.back(); else { toHome(); url(top().h); show('back'); } } else if (up && up !== top().h && !roots.includes(up)) swap(up); else if (top().h !== root(tab)) swap(root(tab)); else open('home'); },
    sheet(sheet) { if (top().sheet) { top().sheet = sheet; show('stay'); return; } remember(); const e = top(); push(e.h, { over: true, same: true, sheet, ui: e.ui, y: e.y }); add(e.h); show('stay'); },
    settled(y) { if (y != null) window.scrollTo(0, y); settled = true; },
    // before the browser leaves for the reader: the page will be there on the way back. Home comes back without the panel over it.
    leaving() { remember(); if (tab === 'home') while (top().over && stack().length > 1) { if (host.covers(top().h)) top().from = top().h; const f = top().from; pop(); if (f) top().from = f; left = true; } if (left) url(top().h); keep(); return top().h; },
    tap(t) {
      if (t !== tab) { open(t); return; }
      if (t in visits) { unvisit(t); url(top().h); pad(); show('back'); return; } // what the tab itself was showing
      if (stack().length > 1 || top().h !== root(t)) { if (stack()[0].h === root(t)) { remember(); popTo(0); } else { stacks[t] = [fresh(t)]; url(root(t)); show('back'); } return; }
      window.scrollTo({ top: 0, behavior: host.still() ? 'auto' : 'smooth' });
    },
    reset(t) { stacks = {}; visits = {}; ahead = null; tab = t || 'home'; url(top().h); show('new'); }, // class or semester changed: old pages no longer apply
    start() {
      started = true;
      let was = null, back = false, far = false; const reader = !(history.state && history.state.i != null) && /\/breakdowns\//.test(document.referrer); try { was = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) { }
      const st = history.state, h = location.hash.length > 2 ? location.hash : '';
      if (was && was.stacks && host.tabs.includes(was.tab) && (was.stacks[was.tab] || []).length) {
        stacks = was.stacks; visits = was.visits || {}; ahead = was.ahead || null; tab = was.tab; i = st && st.i != null ? st.i : 0;
        back = !(st && st.i != null); // came back by a link: what lies under this page belongs to another site, so it is not counted
        const at = stack().map(e => e.h).lastIndexOf(h);
        // the reader's own back link opens a second copy of the page; go to the first one so Back does not return to the reader
        if (reader && at === stack().length - 1 && window.navigation && was.key) {
          const e = navigation.entries().find(x => x.key === was.key);
          if (e && e.index < navigation.currentEntry.index) { try { navigation.traverseTo(e.key); return false; } catch (x) { } }
        }
        if (at >= 0) { stack().length = at + 1; far = reader && !!top().ext; }
        else { const t = h ? host.tabFor(h) || tab : 'home'; if (t === 'home') toHome(); else tab = t; if (t in visits && (!h || host.tabFor(h))) unvisit(t); if (!h || roots.includes(h)) stacks[t] = [fresh(t)]; else { arrive(h); far = reader; } }
      } else { i = 0; stacks = {}; tab = h ? host.tabFor(h) || 'home' : 'home'; if (h && !roots.includes(h)) { stacks[tab] = []; arrive(h); far = reader; } else stacks[tab] = [fresh(tab)]; }
      if (far) top().ext = true;
      url(top().h); if (back && !far) pad(); show('back'); return true;
    }
  };

  /* ---------- swiping between tabs: the page and the lit tab follow the finger ---------- */
  const EDGE = 24, FIRM = 0.32, FLICK = 0.45; // px kept for the phone's own edge swipe; share of the width; px per ms
  let g = null, busy = false;
  const page = () => document.querySelector('#app > .wrap');
  // Leave alone anything that already uses a sideways finger: typing, sliders, wide tables and formulas, open images.
  function owned(el) {
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      if (e.matches('input,textarea,select,[contenteditable],[role="slider"],[data-noswipe],.zoom,.sczoom,.overlay,.tabbar,iframe,video,audio,canvas')) return true;
      if (e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(e).overflowX)) return true;
    }
    return false;
  }
  const bar = () => document.querySelector('.tabbar');
  const spot = t => { const a = bar() && bar().querySelector('a[href="' + root(t) + '"]'); return a && { x: a.offsetLeft, w: a.offsetWidth }; };
  function pill(x, w, slow) { const p = bar() && bar().querySelector('.pill'); if (!p) return; p.style.transition = slow ? '' : 'none'; p.style.transform = 'translateX(' + x + 'px)'; p.style.width = w + 'px'; }
  let lastSpot = null;
  api.lit = () => { // called after each drawing: the lit shape slides from the tab it was on
    const b = bar(); if (!b) { lastSpot = null; return; }
    const at = spot(tab); if (!at) return;
    if (lastSpot && lastSpot.x !== at.x && !host.still()) { pill(lastSpot.x, lastSpot.w); void b.offsetWidth; pill(at.x, at.w, true); } else pill(at.x, at.w);
    b.dataset.pill = ''; lastSpot = at;
  };
  window.addEventListener('resize', () => { lastSpot = null; api.lit(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { lastSpot = null; api.lit(); });

  function end() { if (g && g.pane) g.pane.remove(); const p = page(); if (p) p.removeAttribute('style'); document.body.classList.remove('swiping'); g = null; busy = false; }
  function draw(dx) {
    const w = innerWidth, dir = dx < 0 ? 1 : -1, to = host.tabs[host.tabs.indexOf(tab) + dir];
    if (dir !== g.dir) {
      if (g.pane) g.pane.remove(); g.pane = null; g.dir = dir; g.to = to;
      if (to) { const s = stacks[to]; g.pane = document.createElement('div'); g.pane.className = 'swpane'; g.pane.setAttribute('aria-hidden', 'true'); g.pane.inert = true; g.pane.innerHTML = host.preview(to); const inner = g.pane.firstElementChild; if (inner && s) inner.style.marginTop = -s[s.length - 1].y + 'px'; document.body.appendChild(g.pane); }
    }
    g.dx = to ? dx : dx * 0.22; // the first and last tabs give a little, then spring back
    page().style.transform = 'translateX(' + g.dx + 'px)';
    if (!to) return;
    g.pane.style.transform = 'translateX(' + (g.dx + dir * w) + 'px)';
    const a = spot(tab), b = spot(to), k = Math.min(1, Math.abs(g.dx) / w); if (a && b) pill(a.x + (b.x - a.x) * k, a.w + (b.w - a.w) * k);
  }
  document.addEventListener('pointerdown', e => {
    if (g && !g.on) g = null;
    if (g || busy || e.pointerType !== 'touch' || !e.isPrimary || !bar() || !page()) { if (g && !e.isPrimary) finish(false); return; }
    if (e.clientX < EDGE || e.clientX > innerWidth - EDGE || document.querySelector('.overlay,.zoom,.sczoom,.sclearn') || owned(e.target)) return;
    g = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dir: 0, on: false, px: e.clientX, pt: e.timeStamp, v: 0 };
  }, { passive: true });
  document.addEventListener('pointermove', e => {
    if (!g || busy || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { g = null; return; }
      if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      const sel = window.getSelection && getSelection(); if (sel && !sel.isCollapsed) { g = null; return; }
      g.on = true; remember(); document.body.classList.add('swiping'); try { document.documentElement.setPointerCapture(e.pointerId); } catch (x) { }
    }
    if (e.timeStamp > g.pt) { g.v = g.v * 0.4 + (e.clientX - g.px) / (e.timeStamp - g.pt) * 0.6; g.px = e.clientX; g.pt = e.timeStamp; }
    draw(dx);
  }, { passive: true });
  function finish(ok) {
    if (!g || !g.on) { g = null; return; }
    const w = innerWidth, flick = Math.abs(g.v) > FLICK && Math.sign(g.v) === Math.sign(g.dx) && Math.abs(g.dx) > 36;
    const to = ok && g.to && (Math.abs(g.dx) > w * FIRM || flick) ? g.to : '';
    if (ok) { const stop = c => { c.preventDefault(); c.stopPropagation(); }; document.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => document.removeEventListener('click', stop, true), 60); }
    const done = () => { if (!busy) return; const p = g.pane; end(); if (to) { lastSpot = spot(to); open(to); } if (p) p.remove(); };
    busy = true;
    const x = to ? -g.dir * w : 0, el = page(), ms = host.still() ? 0 : 190;
    [el, g.pane].forEach(n => { if (n) n.style.transition = 'transform ' + ms + 'ms cubic-bezier(.2,.7,.3,1)'; });
    if (el) el.style.transform = 'translateX(' + x + 'px)'; if (g.pane) g.pane.style.transform = 'translateX(' + (x + g.dir * w) + 'px)';
    const at = spot(to || tab); if (at) pill(at.x, at.w, true);
    setTimeout(done, ms + 10);
  }
  document.addEventListener('pointerup', e => { if (g && !busy && e.pointerId === g.id) finish(true); }, { passive: true });
  document.addEventListener('pointercancel', e => { if (g && !busy && e.pointerId === g.id) finish(false); }, { passive: true });
  return api;
};
