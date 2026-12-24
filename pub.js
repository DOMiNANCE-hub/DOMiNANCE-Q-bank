/* Corrections and withdrawals published by staff, on top of the files of the app. Loaded right after pilot.js, in the app and in the reader.
   The phone asks the server for what changed since last time (dq_feed), keeps it, and puts it over the question, card, station, sign or
   chapter whenever that is opened. So a correction reaches an offline phone the next time it has a connection, without a new release,
   and stays there without one. Withdrawn items are applied before anything else. Everything here is public text, the same for every
   student, and is never treated as page code. Without a service address nothing happens. docs/admin.md */
(() => {
  'use strict';
  if (window.DQPub) return; const C = window.DQCONF || {}, R = window.DQPilot ? window.DQPilot.raw : { get: () => null, set() { }, del() { } }, KEY = 'dqp.pub', DAY = 864e5;
  let P = { seq: 0, at: 0, full: 0, items: {}, news: [], switches: {} }; try { Object.assign(P, JSON.parse(R.get(KEY))); } catch (e) { }
  const item = id => P.items[id], save = () => { try { R.set(KEY, JSON.stringify(P)); return true; } catch (e) { return false; } }; // a full phone keeps the last good copy
  const body = id => { const x = item(id); return x && !x.gone && x.body && !x.body.original ? x.body : null; }, gone = id => !!(item(id) || {}).gone;
  let asking = null;
  function pull(force) {
    if (!C.api || !C.key || navigator.onLine === false) return Promise.resolve(false); if (asking) return asking; if (!force && Date.now() - P.at < 9e5) return Promise.resolve(false);
    return asking = (async () => {
      const all = Date.now() - P.full > 7 * DAY, next = { seq: all ? 0 : P.seq, items: all ? {} : Object.assign({}, P.items) }, was = JSON.stringify(P.items); let r; // once a week everything, in case one was missed
      do { const res = await fetch(C.api + '/rest/v1/rpc/dq_feed', { method: 'POST', headers: { apikey: C.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_since: next.seq }) }); if (!res.ok) throw Error('feed'); r = await res.json(); (r.items || []).forEach(x => { next.items[x.id] = x; }); next.seq = r.seq; } while (r.more);
      const old = P; P = Object.assign({}, P, next, { news: r.news || [], switches: r.switches || {}, at: Date.now() }, all ? { full: Date.now() } : {}); if (!save()) { P = Object.assign({}, old, { at: Date.now() }); return false; } // the whole answer or nothing
      const changed = JSON.stringify(P.items) !== was; window.dispatchEvent(new CustomEvent('dqpub', { detail: { changed } })); return changed;
    })().catch(() => false).finally(() => { asking = null; });
  }

  /* ---------- questions: over the loaded course, in the app's own form ---------- */
  const lock = l => l.some(o => /^\s*(all|none|both|neither|any)\s+of\b/i.test(o.t)), kinds = { easy: 1, medium: 1, hard: 1 };
  function over(q, b, v, at) { const t = b.type || 'sba', ex = {}; if (b.opts) { ex.opts = b.opts.map(o => ({ k: o.k, t: o.t, html: '' })); ex.lock = lock(b.opts) || !!q.lock; } return Object.assign(q, { type: t, stem: b.stem, stemHtml: '', why: b.why || '', whyHtml: '', ans: b.ans, tf: t === 'tf' ? b.tf : null, also: t === 'typed' ? b.also || [] : [], checking: false, remember: b.remember || '', notes: {}, v, vAt: at || 0 }, ex); }
  function course(d) {
    const topics = new Set(d.topics.map(t => t.id));
    Object.keys(P.items).forEach(id => { if (id[0] !== 'q') return; const x = P.items[id], ref = id.slice(2), q = d.byId[ref], b = body(id);
      if (q) { if (b) over(q, b, x.v, x.at); return; }
      if (!b || x.ck !== d.key || !topics.has(x.topic)) return; const n = over({ id: ref, src: 'curated', sys: d.topics.find(t => t.id === x.topic).sys, topic: x.topic, sub: '', diff: kinds[b.diff] ? b.diff : 'medium', lock: false, figs: [], parts: null, note: '', sign: false, hint: '', look: null }, b, x.v); d.curated.push(n); d.byId[ref] = n; }); // a new question, written and approved in the portal
    return d;
  }
  /* ---------- files: decks, stations and signs, patched as they are read ---------- */
  const deckId = (ck, t, title) => ('pub-' + ck + '-' + t + '-' + title).toLowerCase().replace(/[^a-z0-9]+/g, '-'), decks = () => { const by = {}; Object.keys(P.items).filter(id => id[0] === 'c' && body(id) && id.indexOf('c:new-') === 0).sort().forEach(id => { const x = P.items[id], b = x.body, k = deckId(x.ck, x.topic, b.deck); (by[k] = by[k] || { id: k, c: x.ck, sys: b.sys || 'more', sysTitle: b.sysTitle || 'More', topic: x.topic, topicTitle: b.topicTitle || b.deck, title: b.deck, tier: 'core', rev: 0, file: 'pub:' + k, approved: { by: 'DOMiNANCE' }, cards: [] }); by[k].rev += x.v; by[k].cards.push(Object.assign({ id: id.slice(2), f: b.f, b: b.b }, b.x ? { x: b.x } : {}, b.o ? { o: b.o, a: b.a } : {})); by[k].n = by[k].cards.length; }); return by; };
  const file = url => url.indexOf('pub:') === 0 ? { cards: ((decks()[url.slice(4)] || {}).cards || []) } : null;
  function patch(url, j) {
    if (!Object.keys(P.items).length) return j;
    if (/data\/decks\/index\.json$/.test(url)) { const d = decks(); j.decks = (j.decks || []).concat(Object.keys(d).map(k => { const o = Object.assign({}, d[k]); delete o.cards; return o; })); return j; }
    if (/data\/decks\//.test(url) && j.cards) { j.cards = j.cards.filter(c => !gone('c:' + c.id)).map(c => { const b = body('c:' + c.id); return b ? Object.assign({}, c, { f: b.f, b: b.b, x: b.x || '', fh: undefined, bh: undefined, xh: undefined }) : c; }); return j; }
    if (/data\/(practicals)\/(gross|micro)(-written)?\.json$/.test(url)) { j.stations = j.stations.filter(s => !gone('p:' + s.id)); j.stations.forEach(s => { const b = body('p:' + s.id); if (!b) return; if (b.name) s.name = b.name; s.q.forEach(q => { const n = (b.q || []).find(z => z.k === q.k); if (n) { q.x = n.x; q.a = n.a; q.ac = n.ac || []; q.e = n.e || ''; } }); s.v = P.items['p:' + s.id].v; }); return j; }
    if (/data\/gsl\/signs\.json$/.test(url)) { j.signs = j.signs.filter(s => !gone('g:' + s.id)); j.signs.forEach(s => { const b = body('g:' + s.id); if (b) { s.a = b.a; s.ac = b.ac && b.ac.length ? b.ac : [b.a]; if (b.how) { s.how = b.how; if (s.clue) s.clue = b.how; } } }); return j; }
    return j;
  }
  /* ---------- chapters, in the reader: the present words are replaced where they stand, as text ---------- */
  function chapter(el, id) {
    const k = 'b:' + id, b = body(k); if (gone(k)) { const t = el.querySelector('.article-text') || el, f = el.querySelector('.article-end'); t.innerHTML = '<p><strong>This Breakdown is being corrected.</strong> It will be back when the check is finished. Your progress is kept.</p>'; if (f) f.hidden = true; return 'gone'; } if (!b) return ''; let n = 0;
    b.edits.forEach(e => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let t; while ((t = w.nextNode())) { const i = t.data.indexOf(e.find); if (i >= 0) { t.data = t.data.slice(0, i) + e.put + t.data.slice(i + e.find.length); n++; break; } } }); return n === b.edits.length ? 'done' : 'part';
  }
  const mine = (n, level, courses) => (!n.level || n.level === level) && (!n.course || (courses || []).includes(n.course)) && n.starts <= Date.now() && n.ends > Date.now();
  // A switch can open a feature for a part of the phones. Each phone draws its number once.
  const on = (k, level) => { const s = P.switches[k]; if (!s) return true; if (!s.on || (s.level && s.level !== level)) return false; let d = +R.get('dqp.dice'); if (!d) { d = 1 + Math.floor(Math.random() * 100); R.set('dqp.dice', String(d)); } return d <= (s.part == null ? 100 : s.part); };
  window.DQPub = { pull, over, item, body, gone, live: id => !!body(id), v: id => (item(id) || {}).v || 0, course, patch, file, chapter, on, news: (level, courses) => P.news.filter(n => mine(n, level, courses)), state: () => ({ seq: P.seq, at: P.at, n: Object.keys(P.items).length }) };
  window.addEventListener('online', () => pull(true)); document.addEventListener('visibilitychange', () => { if (!document.hidden) pull(); });
})();
