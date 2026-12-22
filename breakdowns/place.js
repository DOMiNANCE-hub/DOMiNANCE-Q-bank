/* DOMiNANCE Breakdowns — where the student is.
 * Remembers the paragraph being read, for each chapter and for each step of the browser's history, so that a chapter
 * reopens where it was left, Back returns to the same words, and changing the text size does not move the page.
 *
 *   dom-places = {slug: {id, off, b, o, h, pct, at, end}}
 *     id: section heading; off: px below it; b, o, h: the block, counted from that heading, how far into it, its height;
 *     pct: 0–100 read; at: when; end: when the end of the chapter was first reached.
 *   dom-last = {slug, id, at}  the last chapter read (older versions knew only this one)
 *   history.state = {d: steps taken inside this site, at: place} */
(() => {
  'use strict';
  const LINE = 72;   // just under the header
  const main = document.getElementById('main');
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* not saved */ } };
  const record = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  // ---------- one record for every chapter ----------
  const places = () => record(read('dom-places'));
  (() => {
    const last = record(read('dom-last')), all = places();
    if (typeof last.slug === 'string' && last.slug && !Object.hasOwn(all, last.slug)) {
      all[last.slug] = {id: String(last.id || ''), off: 0, at: Number(last.at) || Date.now()};
      write('dom-places', all);
    }
  })();

  // ---------- the paragraph at the top of the screen ----------
  const text = () => main.querySelector('.article-sheet:not(.is-skeleton) .article-text');
  const INSIDE = 'figure,.media-resource,.check-block,.teaching-widget';   // these redraw themselves, so only their outside counts
  const blocks = root => [...root.querySelectorAll('h2[id],h3,p,li,table,figure,.media-resource,.check-block,.equation-block')].filter(e => !e.parentElement.closest(INSIDE));
  const jump = y => window.scrollTo({top: Math.max(0, y), behavior: 'instant'});
  function progress(root = text()) {
    if (!root) return 0;
    const r = root.getBoundingClientRect(), way = r.height - (innerHeight - LINE);
    return way <= 0 ? 1 : Math.min(1, Math.max(0, (LINE - r.top) / way));
  }
  function capture(root = text()) {
    if (!root) return null;
    const list = blocks(root);
    let from = Math.max(0, list.findIndex(e => e.tagName === 'H2')), head = list[from] || null;   // the opening counts back from the first heading
    let i = 0, seen = null;
    for (let k = 0; k < list.length; k++) {
      if (!list[k].getClientRects().length) continue;   // inside a closed Deep Dive
      if (list[k].tagName === 'H2') { head = list[k]; from = k; }
      i = k; seen = list[k];
      if (seen.getBoundingClientRect().bottom > LINE) break;   // below the text, its last block stands in
    }
    if (!seen) return null;
    const r = seen.getBoundingClientRect();
    return {id: head?.id || '', b: i - from, o: Math.round(LINE - r.top), h: Math.round(r.height),
      off: head ? Math.round(LINE - head.getBoundingClientRect().top) : 0, pct: Math.round(progress(root) * 100)};
  }
  function locate(p, root) {
    const list = blocks(root), i = p.id ? list.findIndex(e => e.id === p.id) : 0;
    if (i < 0) return null;
    let el = Number.isInteger(p.b) ? list[i + p.b] : null;
    if (el && p.b > 0 && list.slice(i + 1, i + p.b + 1).some(e => e.tagName === 'H2')) el = null;   // the section is shorter now
    if (!el) return list[i] ? {el: list[i], into: Number(p.off) || 0, whole: false} : null;
    return {el, into: Number(p.o) || 0, whole: true};
  }
  function restore(p, root = text()) {
    const at = p && root && locate(p, root);
    if (!at) return false;
    const shut = at.el.closest('.explorable:not(.is-open)');
    if (shut && shut.querySelector('.deep-body')?.contains(at.el)) window.dispatchEvent(new CustomEvent('dom:open-deep', {detail: shut}));
    const r = at.el.getBoundingClientRect();
    // the same share of a paragraph that is now taller or shorter, or the same distance past it
    const into = !at.whole || at.into <= 0 || !(p.h > 0) ? at.into : at.into > p.h ? r.height + at.into - p.h : at.into * r.height / p.h;
    jump(scrollY + r.top - LINE + into);
    return true;
  }
  // Pictures and interactives arrive after the text. Until the student moves, stay on the same words.
  let holding = null;
  function hold(apply) {
    release();
    if (!apply()) return false;
    const root = text();
    if (!root || !window.ResizeObserver) return true;
    const ro = new ResizeObserver(() => { if (holding) apply(); });
    holding = {ro, timer: setTimeout(release, 5000)}; ro.observe(main);
    return true;
  }
  function release() { if (!holding) return; holding.ro.disconnect(); clearTimeout(holding.timer); holding = null; }
  // Change how the page looks without moving the words.
  function keep(change) {
    const p = capture();
    change();
    if (p) restore(p);
  }

  // ---------- history ----------
  let d = history.state?.d || 0;
  const put = more => { try { history.replaceState({...history.state, d, ...more}, ''); } catch { /* too many changes at once */ } };
  // Called when a page opens. Returns where this step of the history was left, or null for a new step.
  function arrive() {
    paused = true; clearTimeout(timer); release();
    if (history.state?.d == null) { d = started ? d + 1 : 0; put(); } else d = history.state.d;
    started = true;
    return history.state.at || null;
  }
  // Next and Previous turn the page: they take the place of this step, so Back still leads to where reading began.
  function turn(href) {
    saveNow();
    history.replaceState({d}, '', href);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }

  // ---------- saving ----------
  let started = false, paused = true, timer = 0, slug = '', touched = false, visit = null;
  // open: the page is ready. visiting: opened at one passage, for example from a question.
  function open(chapter, visiting) { slug = chapter; touched = false; visit = visiting ? scrollY : null; paused = false; }
  function saveNow() {
    clearTimeout(timer);
    if (paused) return;
    const p = slug ? capture() : null;
    put({at: p || {y: Math.round(scrollY)}});
    if (!p || !touched) return;
    // Looking up one passage does not lose the place in the chapter; reading on from it does move it.
    if (visit != null) { if (Math.abs(scrollY - visit) < innerHeight * 1.5) return; visit = null; }
    const all = places(), now = Date.now(), end = all[slug]?.end || (p.pct >= 99 ? now : 0);
    all[slug] = {...p, at: now, ...(end ? {end} : {})};
    write('dom-places', all);
    write('dom-last', {slug, id: p.id, at: now});
  }
  window.addEventListener('scroll', () => { clearTimeout(timer); if (!paused) timer = setTimeout(saveNow, 300); }, {passive: true});
  for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown']) window.addEventListener(type, () => { touched = true; release(); }, {passive: true, capture: true});
  document.addEventListener('click', e => { if (e.target.closest?.('a[href]')) saveNow(); }, true);
  window.addEventListener('pagehide', saveNow);
  // Turning the phone or resizing the window: the words that were on screen stay there.
  let wide = innerWidth;
  window.addEventListener('resize', () => {
    if (innerWidth === wide) return;
    wide = innerWidth;
    const p = history.state?.at;
    if (!paused && slug && p?.h) { clearTimeout(timer); hold(() => restore(p)); }
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNow(); });

  window.DOMPlace = {LINE, arrive, turn, open, saveNow, restore, hold, keep, progress, saved: s => (Object.hasOwn(places(), s) ? places()[s] : null), steps: () => d, jump};
})();
