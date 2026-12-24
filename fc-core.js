/* DOMiNANCE flashcards: records, schedule, marking and sessions. No screen code, so the rules can be tested on their own
   (tests/cards.test.cjs). Loaded before app.js because Home counts due cards. Every key and rule: docs/flashcards.md. */
(() => {
  'use strict';
  const GAPS = [1, 3, 7, 14, 30, 45];               // days until the next review; the last one repeats
  const LEARN_N = 20, REVIEW_N = 30, CATCHUP_N = 20; // cards in a round
  const CATCHUP_OVER = 30;                           // more due than this is a backlog, reviewed in smaller rounds
  const DAY_CARDS = 5, LOCK_DAYS = 3, SHOWS = 3;     // different cards in a study day; checked days for Locked In; times one card may appear in a round
  const NOVA_DAYS = 7, NOVA_CARDS = 20;
  const STATUS = ['New', 'Getting There', 'Tricky Ones', 'Locked In'];
  const K = { cards: 'dq.cards', rec: 'dq.cardrec', old: 'dq.cardrec.v1', ver: 'dq.cardver', meta: 'dq.cardmeta', on: 'dq.decks', run: 'dq.fcrun', undo: 'dq.fcundo', sum: 'dq.fcsum',
    days: 'dq.carddays', met: 'dq.fcdays', today: 'dq.fcday', hist: 'dq.fchist', credit: 'dq.fccredit', nova: 'dq.nova', events: 'dq.events', journal: 'dq.fcjournal' };

  /* ---------- storage ---------- */
  const raw = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const parse = (r, d) => { if (r == null) return d; try { const v = JSON.parse(r); return v == null ? d : v; } catch (e) { return d; } };
  const read = (k, d) => parse(raw(k), d), memo = {}; // read: a fresh copy to change. peek: shared, never change it.
  const peek = (k, d) => { const r = raw(k), m = memo[k]; if (m && m.r === r) return m.v == null ? d : m.v; const v = parse(r, null); memo[k] = { r, v }; return v == null ? d : v; };
  const put = (k, v) => { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); };
  // Several records change with one answer. They are written to a journal first, so a phone that dies half way finishes the
  // same write next time: an answer is never counted twice and never lost. Returns false when the device has no room.
  function commit(ch) {
    const was = {}; Object.keys(ch).forEach(k => { was[k] = raw(k); });
    try { localStorage.setItem(K.journal, JSON.stringify(ch)); Object.keys(ch).forEach(k => put(k, ch[k])); }
    catch (e) { try { localStorage.removeItem(K.journal); } catch (x) { } Object.keys(was).forEach(k => { try { if (was[k] == null) localStorage.removeItem(k); else localStorage.setItem(k, was[k]); } catch (x) { } }); return false; }
    localStorage.removeItem(K.journal); return true;
  }
  function recover() { const j = read(K.journal, null); if (!j) return; try { Object.keys(j).forEach(k => put(k, j[k])); localStorage.removeItem(K.journal); } catch (e) { } }

  const now = () => Date.now(), dayOf = t => { const d = new Date(t); return Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5); }, today = () => dayOf(now());
  const uid = p => p + now().toString(36) + Math.random().toString(36).slice(2, 7);
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ---------- records of earlier versions ----------
     The gaps were 1, 3, 7, 16 and 35 days; the nearest new steps have the same numbers, and due dates stay as they are.
     "Almost" was partial recall. A card passed on three separate days stays Locked In. Doing this twice changes nothing. */
  const misses = h => String(h || '').slice(-3).split('m').length - 1;
  function upgrade(r, t) {
    const o = Object.assign({}, r); o.h = String(o.h || '').replace(/a/g, 'p').replace(/[^mpsn]/g, '');
    o.s = Math.min(GAPS.length - 1, Math.max(0, Math.round(+o.s) || 0)); if (!Number.isFinite(o.due)) o.due = t;
    o.v = (Array.isArray(o.v) ? o.v : []).filter(Number.isFinite); if (!o.lk && o.v.length >= LOCK_DAYS && misses(o.h) < 2) { o.lk = o.v[o.v.length - 1]; if (/m$/.test(o.h)) o.vf = 1; }
    return o;
  }
  function migrate() {
    if (raw(K.rec) == null || read(K.ver, 0) >= 2) return;
    const all = read(K.rec, null), out = {}, t = today(); if (!all || typeof all !== 'object') return;
    try { if (raw(K.old) == null) localStorage.setItem(K.old, raw(K.rec)); } catch (e) { } // the records as they were, in case they are ever needed
    Object.keys(all).forEach(id => { if (all[id] && typeof all[id] === 'object') out[id] = upgrade(all[id], t); });
    commit({ [K.rec]: out, [K.ver]: 2 });
  }

  /* ---------- schedule ----------
     A record: { s: step in GAPS, due, d: day last counted, h: marks (m missed, p partly, s struggled, n nailed or passed), v: days a check
     was passed, lk: day Locked In, vf: checks failed in a row, at: day first studied, n: answers, ev: recent [day, mark, checked],
     nat: the date a review had before the student moved it to tomorrow } */
  const statusOf = r => !r ? 0 : r.lk ? 3 : misses(r.h) >= 2 ? 2 : 1;
  const isDue = (r, t) => !!r && r.due <= t && r.d !== t;
  // Does an answer now move the schedule? A card counts once a day, on or after its date.
  const counts = (r, t) => !r || isDue(r, t);
  function grade(r0, m, t, checked) {
    const r = r0 ? Object.assign({}, r0, { v: (r0.v || []).slice() }) : { s: 0, h: '', v: [], at: t }; r.n = (r.n || 0) + 1;
    if (!counts(r0, t)) return r;
    const early = r.nat != null && t < r.nat ? r.nat : 0; delete r.nat;
    r.d = t; r.h = (r.h + m).slice(-12); r.ev = (r.ev || []).concat([[t, m, checked ? 1 : 0]]).slice(-12);
    if (!r0) { r.s = 0; r.due = t + 1; return r; }
    if (m === 'm') {
      r.s = 0; r.due = t + 1;
      if (checked) { r.vf = (r.vf || 0) + 1; if (r.lk && r.vf >= 2) { r.was = (r.was || []).concat(r.lk); delete r.lk; r.v = []; } } // lost only after two failed checks in a row
      if (!r.lk && misses(r.h) >= 2) r.v = [];
    } else if (m === 'p') { r.s = Math.max(0, r.s - 1); r.due = t + 1; }
    else if (early) r.due = early; // the student brought it forward: a pass keeps the date it had and adds no checked day
    else if (m === 's') r.due = t + GAPS[r.s];
    else {
      r.s = Math.min(r.s + 1, GAPS.length - 1); r.due = t + GAPS[r.s];
      if (checked && !r.lk && !r.v.includes(t)) { r.v = r.v.concat(t); if (r.v.length >= LOCK_DAYS) r.lk = t; }
    }
    if (checked && m === 'n') r.vf = 0;
    return r;
  }
  // "Review tomorrow" can only bring a review forward.
  function sooner(r, t) { if (!r || r.due <= t + 1) return null; return Object.assign({}, r, { nat: r.nat != null ? r.nat : r.due, due: t + 1 }); }

  /* ---------- rich text: a short list of tags without attributes, everything else becomes text ---------- */
  const TAGS = { b: 'b', strong: 'b', i: 'i', em: 'i', mark: 'mark', ul: 'ul', ol: 'ol', li: 'li', sup: 'sup', sub: 'sub' };
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  const decode = s => s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => { if (e[0] === '#') { const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1); return n > 31 && n < 0x10ffff ? String.fromCodePoint(n) : ''; } return ENT[e.toLowerCase()] != null ? ENT[e.toLowerCase()] : m; });
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function clean(html) {
    const src = String(html == null ? '' : html).replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|template|svg|math|iframe|object|title)\b[\s\S]*?(<\/\1\s*>|$)/gi, ''), open = []; let out = '';
    src.replace(/<(\/?)([a-z][a-z0-9]*)([^<>]*)>|<|[^<]+/gi, (all, end, name, attrs) => {
      if (!name) { out += esc(decode(all).replace(/\u00a0/g, ' ')); return ''; }
      const n = name.toLowerCase(), t = TAGS[n];
      if (n === 'br') { out += '<br>'; return ''; }
      if (n === 'div' || n === 'p') { if (!end && out && !/(<br>|<\/?[uo]l>|<\/li>)$/.test(out)) out += '<br>'; return ''; }
      if (n === 'span') { const c = !end && /\bdata-c\s*=\s*["']?(\d{1,2})\b/.exec(attrs); if (!end) { open.push(c ? 'span' : ''); if (c) out += '<span data-c="' + +c[1] + '">'; } else { const i = Math.max(open.lastIndexOf('span'), open.lastIndexOf('')); if (i >= 0) closeTo(i); } return ''; }
      if (!t) return '';
      if (!end) { open.push(t); out += '<' + t + '>'; } else { const i = open.lastIndexOf(t); if (i >= 0) closeTo(i); }
      return '';
    });
    function closeTo(i) { while (open.length > i) { const t = open.pop(); if (t) out += '</' + t + '>'; } }
    closeTo(0); return out.replace(/(<br>)+$/, '').trim();
  }
  const plain = html => decode(String(html || '').replace(/<br>|<\/li>/g, '\n').replace(/<[^>]*>/g, '')).replace(/[ \t]+\n/g, '\n').trim();
  const isRich = h => /<(?!br>)/.test(h);

  /* ---------- fill in the blank: { k: 'cloze', zh: text with <span data-c="1">hidden words</span>, p: [the numbers this card hides] } ---------- */
  const SPAN = /<span data-c="(\d+)">([\s\S]*?)<\/span>/g;
  function blanksOf(zh, p) { const out = []; clean(zh).replace(SPAN, (m, n, t) => { if (!p || p.includes(+n)) out.push({ n: +n, t: plain(t) }); return ''; }); return out; }
  const clozeHtml = (c, shown) => clean(c.zh).replace(SPAN, (m, n, t) => !c.p.includes(+n) ? t : shown ? '<mark class="zans">' + t + '</mark>' : '<span class="zgap">&nbsp;</span>');
  const clozeFace = c => ({ f: plain(clean(c.zh).replace(SPAN, (m, n, t) => c.p.includes(+n) ? '_____' : t)), b: blanksOf(c.zh, c.p).map(x => x.t).join('; ') });

  /* ---------- marking ---------- */
  const words = s => String(s || '').trim().split(/\s+/).filter(Boolean).length;
  const shortOne = s => s.length <= 40 && !/\n/.test(s) && words(s) > 0 && words(s) <= 5;
  // Case, spaces, accents, hyphens and a leading "the" do not matter. Signs and decimals do: Ca2+ is not Ca2-, 1.5 is not 15.
  const flat = s => String(s == null ? '' : s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\u2010-\u2015\u2212\u207b]/g, '-').replace(/\u207a/g, '+').trim().replace(/^(the|an?)\s+/, '')
    .replace(/(\d),(?=\d{3}\b)/g, '$1').replace(/(\d)\.(?=\d)/g, '$1\u0001').replace(/-(?=\d)/g, (m, i, all) => i === 0 || /[\s(]/.test(all[i - 1]) ? '\u0002' : ' ').replace(/([a-z0-9])-(?=$|[\s/),;])/g, '$1\u0002').replace(/[^\p{L}\p{N}\u0001\u0002+%<>=]+/gu, '');
  const spelling = s => flat(s).replace(/ae|oe/g, 'e').replace(/our/g, 'or'); // haemoglobin and hemoglobin, oedema and edema
  // exact: Anatomy names whose spelling is examined. Only capitals and extra spaces are forgiven, and no other spelling is accepted.
  const strict = s => String(s || '').normalize('NFC').toLowerCase().trim().replace(/\s+/g, ' ');
  function matches(answer, given, alt, exact) {
    if (!String(given || '').trim()) return false; const list = [answer].concat(alt || []).filter(x => String(x || '').trim());
    return exact ? list.some(x => strict(x) === strict(given)) : list.some(x => spelling(x) && spelling(x) === spelling(given));
  }
  /* The check DOMiNANCE can mark for a card, or null when only the student can judge it.
     { type: 'choice' | 'typed' | 'blanks' | 'order', q: a different prompt, ... } */
  function checkOf(c, turn) {
    if (!c) return null;
    if (Array.isArray(c.checks) && c.checks.length) { const l = c.checks[(turn || 0) % c.checks.length]; return l.o ? { type: 'choice', q: l.f, o: l.o, a: l.a } : l.seq ? { type: 'order', q: l.f, seq: l.seq } : { type: 'typed', q: l.f, a: l.b, alt: l.alt, exact: l.exact }; }
    if (Array.isArray(c.o) && c.o.length > 1) return { type: 'choice', o: c.o, a: c.a };
    if (Array.isArray(c.seq) && c.seq.length > 1) return { type: 'order', seq: c.seq };
    if (c.ty === 0) return null;
    if (c.k === 'cloze') { const b = blanksOf(c.zh, c.p); return b.length && b.every(x => shortOne(x.t)) ? { type: 'blanks', a: b.map(x => x.t), alt: c.alt, exact: c.exact } : null; }
    if (c.k === 'occ') return c.ty && c.b && shortOne(c.b) ? { type: 'typed', a: c.b, alt: c.alt, exact: c.exact } : null;
    return shortOne(String(c.b || '')) || (c.ty === 1 && words(c.b) <= 12) ? { type: 'typed', a: c.b, alt: c.alt, exact: c.exact } : null;
  }
  function markCheck(k, given) {
    if (k.type === 'choice') return given === k.a;
    if (k.type === 'order') return Array.isArray(given) && given.length === k.seq.length && given.every((x, i) => k.seq[x] === k.seq[i]);
    if (k.type === 'blanks') return k.a.every((a, i) => matches(a, (given || [])[i], k.a.length === 1 ? k.alt : null, k.exact));
    return matches(k.a, given, k.alt, k.exact);
  }

  /* ---------- decks and cards ----------
     dq.cards     = { decks: [deck], cards: { id: card }, notes: { id: picture note } }   everything the student owns
     dq.decks     = { deckId: { on, at, rev, title, c, n, ids } }                          DOMiNANCE decks the student activated
     dq.cardmeta  = { cardId: { b: bookmarked, s: suspended, n: private note } }           never shared
     The text of a DOMiNANCE deck is a file (data/decks), kept in IndexedDB once activated; curated[] holds the ones read so far. */
  const curated = {}, own = () => { const x = peek(K.cards, {}); return { decks: x.decks || [], cards: x.cards || {}, notes: x.notes || {} }; };
  const load = () => { const x = read(K.cards, {}); return Object.assign(x, { decks: x.decks || [], cards: x.cards || {}, notes: x.notes || {} }); };
  const recs = () => peek(K.rec, {}), metas = () => peek(K.meta, {}), active = () => peek(K.on, {});
  // A card made from a Q Bank question earns credit only while that question is not held back for checking.
  const sound = q => !!q && !(window.DQ && window.DQ.held && window.DQ.held(q));
  const card = id => own().cards[id] || curated[id] || null, isCurated = id => !own().cards[id];
  function setCurated(deck, list) { list.forEach(c => { curated[c.id] = Object.assign({}, c, { d: deck }); }); }
  const live = id => { const m = metas()[id], c = own().cards[id]; return !(m && m.s) && !(c && c.off); };
  let byDeck = null, byRaw = null; // cards of each deck, worked out again only when something changed
  function index() {
    const r = raw(K.cards) + '|' + raw(K.on); if (byRaw === r) return byDeck; byRaw = r; byDeck = {}; const x = own(), on = active();
    x.decks.forEach(d => { byDeck[d.id] = []; }); Object.keys(x.cards).forEach(id => { const d = x.cards[id].d; (byDeck[d] || (byDeck[d] = [])).push(id); });
    Object.keys(on).forEach(d => { if (on[d].on) byDeck[d] = (on[d].ids || []).slice(); });
    const all = new Set([].concat(...Object.values(byDeck))); x.decks.forEach(d => (d.refs || []).forEach(id => { if (all.has(id) && !byDeck[d.id].includes(id)) byDeck[d.id].push(id); }));
    return byDeck;
  }
  const deckIds = d => index()[d] || [], uniq = l => [...new Set(l)];
  // scope: { all: 1 } or { decks: [ids] } or { ids: [ids] }. Always each card once, whatever number of decks it is in.
  function scopeIds(scope, asleep) {
    const s = scope || { all: 1 }, all = index(), list = s.ids ? (() => { const have = new Set([].concat(...Object.values(all))); return s.ids.filter(id => have.has(id)); })() : [].concat(...(s.decks || Object.keys(all)).map(d => all[d] || []));
    return uniq(list).filter(id => asleep || live(id));
  }
  function tallyOf(ids) {
    const rec = recs(), t = today(), o = { total: ids.length, by: [0, 0, 0, 0], due: 0, seen: 0, fresh: 0 };
    ids.forEach(id => { const r = rec[id]; o.by[statusOf(r)]++; if (r) o.seen++; if (live(id)) { if (!r) o.fresh++; else if (isDue(r, t)) o.due++; } }); return o;
  }
  const dueCount = scope => { const t = today(), rec = recs(); return scopeIds(scope).filter(id => isDue(rec[id], t)).length; };
  const dueByDay = n => { const t = today(), rec = recs(), l = Array(n).fill(0); scopeIds({ all: 1 }).forEach(id => { const r = rec[id]; if (!r || r.due == null) return; const i = Math.max(isDue(r, t) ? 0 : 1, r.due - t); if (i < n) l[i]++; }); return l; }; // how many cards fall due today, tomorrow, and so on
  const freshCount = scope => { const rec = recs(); return scopeIds(scope).filter(id => !rec[id]).length; };
  const lockedCount = () => { const rec = recs(); return scopeIds({ all: 1 }, true).filter(id => rec[id] && rec[id].lk).length; };
  const siblings = (a, b) => { const x = card(a), y = card(b); return !!(x && y && x.n && x.n === y.n); };
  const deckOf = id => { const all = index(); return Object.keys(all).find(d => all[d].includes(id)) || ''; };

  /* ---------- what to study, and in which order ---------- */
  // Tricky cards first, then the ones that are latest for their gap, then the rest.
  function dueList(scope) {
    const t = today(), rec = recs(), late = r => (t - r.due) / GAPS[Math.min(GAPS.length - 1, r.s || 0)];
    return shuffle(scopeIds(scope).filter(id => isDue(rec[id], t))).sort((a, b) => (statusOf(rec[b]) === 2) - (statusOf(rec[a]) === 2) || late(rec[b]) - late(rec[a]));
  }
  function byDeckOrder(ids, scope) { const order = (scope && scope.decks) || Object.keys(index()), at = {}; order.forEach((d, i) => deckIds(d).forEach(id => { if (at[id] == null) at[id] = i; })); return ids.map((id, i) => [id, at[id] == null ? 1e6 : at[id], i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(x => x[0]); }
  // One card from each deck in turn, so that a mixed session really mixes.
  function weave(ids) { const by = {}; ids.forEach(id => { const d = deckOf(id); (by[d] || (by[d] = [])).push(id); }); const rows = Object.values(by), out = []; for (let i = 0; out.length < ids.length; i++) rows.forEach(r => { if (i < r.length) out.push(r[i]); }); return out; }
  // Two cards made from the same note do not follow each other while there is another card to put between them.
  function spread(ids) { const l = ids.slice(), out = []; while (l.length) { const last = out[out.length - 1]; let i = last ? l.findIndex(id => !siblings(id, last)) : 0; if (i < 0) i = 0; out.push(l.splice(i, 1)[0]); } return out; }
  function poolFor(run) {
    const rec = recs(), deck = run.order === 'deck';
    if (run.mode === 'review') { const l = dueList(run.scope); return spread(deck ? byDeckOrder(l, run.scope) : l); }
    if (run.mode === 'learn') { const l = scopeIds(run.scope).filter(id => !rec[id]); return spread(deck ? byDeckOrder(l, run.scope) : weave(l)); }
    const l = scopeIds(run.scope); return spread(deck ? byDeckOrder(l, run.scope) : shuffle(l));
  }

  /* ---------- a session: dq.fcrun ----------
     mode 'learn' (new cards), 'review' (Smart Review), 'free' (Free Practice, also a chosen selection or the difficult cards).
     { id, mode, scope, order, label, round, size, queue: cards still to come, again: [{ id, gap: other cards to show first }], shown: { id: times this round },
       cur: { id, fresh, sched, check, turn, open, given, ok, done }, seen: { id: { f: first mark, l: last mark, self, chk, fresh, sched, lock } },
       n: answers so far, intro: new cards introduced, secs: active seconds, stage: 'card' | 'round' }   free: { list, pos } instead of queue and again */
  // A missed card returns after 3 to 5 others and a partly known one after 8 to 12; the drawn gap is one short of that, for two that fall together.
  const between = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  function begin(o) {
    const run = { v: 2, id: uid('fr'), mode: o.mode, scope: o.scope || { all: 1 }, order: o.order || (o.mode === 'learn' ? 'deck' : 'mixed'), label: o.label || '', kind: o.kind || '', round: 0, queue: [], again: [], shown: {}, seen: {}, n: 0, intro: 0, secs: 0, at: now(), tick: now(), stage: 'card', back: o.back || '' };
    if (run.mode === 'free') { run.list = poolFor(run); run.pos = 0; run.round = 1; if (!run.list.length) return null; serve(run, run.list[0]); return save(run); }
    return nextRound(run);
  }
  function nextRound(run) {
    const all = poolFor(run), late = run.mode === 'review' && all.length > CATCHUP_OVER; if (!all.length) { return run.round ? run : null; }
    run.size = run.mode === 'learn' ? LEARN_N : late || run.catchup ? CATCHUP_N : REVIEW_N; if (late) run.catchup = 1;
    run.queue = all.slice(0, run.size); run.rn = run.queue.length; run.rd = 0; run.round++; run.shown = {}; run.stage = 'card'; run.drill = 0; run.tick = now(); run.rseen = {};
    if (run.mode === 'review') run.again = [];
    pick(run); return save(run);
  }
  function serve(run, id, repeat) {
    const r = recs()[id], t = today(), c = card(id), sched = run.mode !== 'free' && counts(r, t);
    run.shown[id] = (run.shown[id] || 0) + 1;
    const k = checkOf(c, r ? (r.n || 0) : 0), use = k && (k.type === 'choice' && !(c.checks || []).length ? true : sched && !!r);
    run.cur = { id, fresh: !r && run.mode !== 'free', repeat: repeat ? 1 : 0, sched, check: use ? k.type : '', turn: r ? (r.n || 0) : 0, open: false, given: null };
    if (k && use && k.type === 'order') run.cur.given = shuffle(k.seq.map((_, i) => i));
  }
  function pick(run) {
    const last = run.cur && run.cur.id, take = i => run.again.splice(i, 1)[0].id; run.cur = null;
    if (run.mode === 'learn' && !run.queue.length && !run.drill) { run.stage = 'round'; return; } // whatever still has to come back is carried into the next round
    const ready = run.again.findIndex(a => a.gap <= 0 && a.id !== last);
    if (ready >= 0) return serve(run, take(ready), true);
    if (run.queue.length) { let i = last ? run.queue.findIndex(id => !siblings(id, last)) : 0; if (i < 0) i = 0; return serve(run, run.queue.splice(i, 1)[0]); }
    if (run.again.length) { const l = run.again.filter(a => a.id !== last), a = (l.length ? l : run.again).slice().sort((x, y) => x.gap - y.gap)[0]; return serve(run, take(run.again.indexOf(a)), true); }
    run.stage = 'round'; run.drill = 0;
  }
  // The difficult cards of a session once more, straight away. They were already counted today, so no date changes.
  function drill(run) { const l = hardOf(run).filter(live); if (!l.length) return null; if (run.mode === 'free') { run.list = shuffle(l); run.pos = 0; run.stage = 'card'; serve(run, run.list[0]); return save(run); } run.drill = 1; run.shown = {}; run.again = shuffle(l).map(id => ({ id, gap: 0 })); run.stage = 'card'; run.tick = now(); pick(run); return save(run); }
  // Time counts while the student is at it: at most a minute between two actions.
  const tick = run => { const t = now(); run.secs += Math.min(60, Math.max(0, (t - (run.tick || t)) / 1000)); run.tick = t; };
  const save = run => { try { put(K.run, run); return run; } catch (e) { return null; } };
  const current = () => { const r = peek(K.run, null); return r && r.v === 2 && r.id ? r : null; }, mine = () => read(K.run, null);
  // A session with something left in it. One that ended with nothing more to study is over, also when nobody pressed Finish.
  const pending = () => { const r = current(); if (!r || !r.n) return null; if (r.stage !== 'round') return r; return (r.mode === 'learn' && freshCount(r.scope)) || (r.mode === 'review' && dueCount(r.scope)) ? r : null; };
  const changed = run => { const s = peek(K.run, null); return !s || s.id !== run.id || s.n !== run.n; }; // another tab moved it on

  /* ---------- one answer ---------- */
  const available = () => scopeIds({ all: 1 }).length;
  const metDay = (d, days, met) => (days[d] || 0) >= DAY_CARDS || !!met[d];
  // Five different cards make a flashcard day, in any kind of session. A student with only one to four cards needs all of them.
  function activity(id, ch) {
    const t = today(), was = read(K.today, {}), ids = was.d === t ? was.ids : []; if (!ids.includes(id)) ids.push(id);
    const days = read(K.days, {}), met = read(K.met, {}), have = available(); days[t] = Math.max(days[t] || 0, ids.length);
    if (ids.length >= Math.min(DAY_CARDS, Math.max(1, have))) met[t] = 1;
    ch[K.today] = { d: t, ids }; ch[K.days] = days; ch[K.met] = met; return { days, met };
  }
  function cardStreak(days, met, t) { days = days || peek(K.days, {}); met = met || peek(K.met, {}); let d = t == null ? today() : t, n = 0; if (!metDay(d, days, met)) d--; while (metDay(d--, days, met)) n++; return n; }
  const hash = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); };
  // A Locked In card earns credit once: not again after a reset, an edit, or as a copy of the same question, term or text.
  function creditKeys(id, c) { const src = c.src || (c.q ? 'q:' + c.q : c.g ? 'g:' + c.g : isCurated(id) ? 'c:' + id : ''); return ['i:' + id, 't:' + hash(flat(c.f) + '|' + flat(c.b))].concat(src ? 's:' + src : []); }
  function award(id, c, ch) {
    const led = read(K.credit, { n: 0, k: {} }), keys = creditKeys(id, c), had = keys.some(k => led.k[k]); keys.forEach(k => { led.k[k] = 1; }); ch[K.credit] = led; if (had) return led;
    led.n++; const ev = read(K.events, []), eid = 'lock-' + hash(keys[keys.length - 1]) + '-' + id;
    // approved: checked DOMiNANCE material. A rewards system should give points for these only, once per id.
    if (!ev.some(e => e.id === eid)) ch[K.events] = ev.concat({ id: eid, type: 'card.mastered', v: 1, card: id, approved: !c.edited && (isCurated(id) || sound(c.q)), at: now() });
    return led;
  }
  function nova(ch, act, led) { if (peek(K.nova, null)) return null; const n = (led || peek(K.credit, { n: 0 })).n || 0, s = act ? cardStreak(act.days, act.met) : cardStreak(), by = s >= NOVA_DAYS ? 'days' : n >= NOVA_CARDS ? 'cards' : ''; if (!by) return null; const x = { at: now(), by }; if (ch) ch[K.nova] = x; return x; }
  // A small dated picture of each deck, for the chart on its page.
  function history(id, ch, rec) {
    const all = index(), t = today(), h = read(K.hist, {}); Object.keys(all).filter(d => all[d].includes(id)).forEach(d => { let a = 0, b = 0; all[d].forEach(x => { if (rec[x]) { a++; if (rec[x].lk) b++; } }); h[d] = (h[d] || []).filter(p => p[0] !== t).concat([[t, a, b]]).slice(-40); }); ch[K.hist] = h;
  }
  const deckInfo = id => { const d = deckOf(id); return own().decks.find(x => x.id === d) || active()[d] || {}; };
  /* m: 'm' 'p' 's' 'n'. checked: marked by DOMiNANCE, not by the student.
     Returns { run, locked, nova } or { error: 'full' | 'moved' }. */
  function answer(run, m, checked) {
    if (changed(run)) return { error: 'moved' }; if (!run.cur || run.cur.done) return { error: 'moved' };
    const cur = run.cur, id = cur.id, before = JSON.parse(JSON.stringify(run)), all = read(K.rec, {}), r0 = all[id] || null, t = today(), ch = {}, sched = run.mode !== 'free' && counts(r0, t), day0 = raw(K.today), days0 = raw(K.days), met0 = raw(K.met), hist0 = raw(K.hist), nova0 = raw(K.nova);
    const secs0 = run.secs, had = (peek(K.credit, { n: 0 }) || {}).n || 0; tick(run); run.n++; const act = activity(id, ch); let locked = false, led = null;
    if (run.mode !== 'free') { all[id] = grade(r0, m, t, checked && sched && !!r0); locked = !!all[id].lk && !(r0 && r0.lk); ch[K.rec] = all; ch[K.ver] = 2; if (locked) led = award(id, card(id), ch); history(id, ch, all); }
    const s = run.seen[id] || (run.seen[id] = { f: m, n: 0 }); s.l = m; s.n++; if (checked) s.chk = m === 'n' ? 1 : 0; else s.self = m; if (!r0 && run.mode !== 'free') { s.fresh = 1; run.intro++; } else if (sched) s.sched = 1; if (locked) s.lock = 1;
    if (run.rseen) run.rseen[id] = m; if (!cur.repeat && run.mode !== 'free') run.rd = (run.rd || 0) + 1;
    run.again.forEach(a => { a.gap--; });
    if (run.mode !== 'free' && (m === 'm' || m === 'p') && (run.shown[id] || 0) < SHOWS) run.again.push({ id, gap: m === 'm' ? between(3, 4) : between(8, 11) });
    if (checked) { cur.done = 1; cur.open = true; cur.ok = m === 'n'; if (locked) cur.lock = 1; cur.days = run.mode !== 'free' && all[id] ? all[id].lk ? LOCK_DAYS : all[id].v.length : 0; } // stays on screen until Continue
    else step(run);
    const nv = nova(ch, act, led); ch[K.run] = run;
    // Undo puts back exactly what was there: the session, this card's record, the day and anything the day unlocked.
    ch[K.undo] = checked ? null : { run: before, n: run.n, id, rec: r0, days: days0, today: day0, met: met0, hist: hist0, nova: nova0 };
    // One event for the study record, in the same step. Undo takes it out again.
    const P = window.DQP, F = P && P.FLAGS, c = card(id) || {}, credited = led && led.n > had, add = P ? P.join([{ k: 'c', ses: run.id, n: run.n, q: id, ck: c.c || deckInfo(id).c || '', tp: deckInfo(id).topic || '', md: run.mode, out: 'mpsn'.indexOf(m), secs: run.secs - secs0, t: now(), fl: (checked ? F.CHECKED : 0) | (sched ? F.SCHED : 0) | (credited ? F.LOCK : 0) | (credited && !c.edited && (isCurated(id) || sound(c.q)) ? F.APPROVED : 0) | (act.met[t] && (act.days[t] || 0) < DAY_CARDS ? F.SMALL : 0) }], ch) : [];
    if (!commit(ch)) return { error: 'full' }; if (P) P.settle(add);
    return { run, locked, nova: nv };
  }
  function step(run) { if (run.mode === 'free') { if (run.pos < run.list.length - 1) serve(run, run.list[++run.pos]); else { run.cur = null; run.stage = 'round'; } } else pick(run); }
  function carryOn(run) { if (changed(run)) return { error: 'moved' }; tick(run); step(run); return save(run) ? { run } : { error: 'full' }; }
  const canUndo = run => { const u = peek(K.undo, null); return !!(u && run && u.run.id === run.id && u.n === run.n); };
  function undo(run) {
    const u = read(K.undo, null); if (!u || !run || u.run.id !== run.id || u.n !== run.n) return null;
    const all = read(K.rec, {}); if (u.rec) all[u.id] = u.rec; else delete all[u.id]; u.run.tick = now(); u.run.secs = run.secs;
    const ch = { [K.rec]: all, [K.run]: u.run, [K.undo]: null, [K.days]: parse(u.days, null), [K.today]: parse(u.today, null), [K.met]: parse(u.met, null), [K.hist]: parse(u.hist, null), [K.nova]: parse(u.nova, null) };
    const P = window.DQP; if (P) P.drop(['c:' + run.id + ':' + run.n], ch);
    if (!commit(ch)) return null; if (P) P.settle([]); return u.run;
  }
  function flip(run, open) { run.cur.open = open; tick(run); return save(run); }
  function jump(run, by) { const p = run.pos + by; if (p < 0 || p >= run.list.length) return run; tick(run); run.pos = p; run.stage = 'card'; serve(run, run.list[p]); return save(run); }
  function again(run) { const n = run.shown[run.cur.id], rep = run.cur.repeat; serve(run, run.cur.id, rep); run.shown[run.cur.id] = n; return save(run); } // the card on screen was changed: ask it afresh
  function skip(run, id) { run.queue = run.queue.filter(x => x !== id); run.again = run.again.filter(a => a.id !== id); if (run.list) { const i = run.list.indexOf(id); run.list = run.list.filter(x => x !== id); if (i >= 0 && i < run.pos) run.pos--; } if (run.cur && run.cur.id === id) { if (run.mode === 'free') { run.pos = Math.min(run.pos, run.list.length - 1); if (run.list.length) serve(run, run.list[run.pos]); else { run.cur = null; run.stage = 'round'; } } else pick(run); } return save(run); }

  /* ---------- results ---------- */
  const hardOf = run => Object.keys(run.seen).filter(id => { const s = run.seen[id]; return s.l === 'm' || s.l === 'p' || (s.f === 'm' && s.l !== 'n'); });
  const improved = s => 'mps'.includes(s.f) && 'mpsn'.indexOf(s.l) > 'mpsn'.indexOf(s.f);
  function summary(run) {
    const ids = Object.keys(run.seen), rec = recs(), t = today(), all = scopeIds(run.scope), pickIds = f => ids.filter(id => f(run.seen[id])), self = { m: 0, p: 0, s: 0, n: 0 }; let right = 0, wrong = 0;
    ids.forEach(id => { const s = run.seen[id]; if (s.self) self[s.self]++; if (s.chk === 1) right++; else if (s.chk === 0) wrong++; });
    const next = all.map(id => rec[id]).filter(r => r && r.due > t).map(r => r.due).sort((a, b) => a - b)[0];
    return { id: run.id, mode: run.mode, label: run.label, scope: run.scope, order: run.order, back: run.back, at: now(), total: ids.length, answers: run.n, intro: run.intro, rounds: run.round, secs: Math.round(run.secs), reviewed: pickIds(s => s.sched).length, improved: pickIds(improved).length,
      locked: pickIds(s => s.lock).length, hard: hardOf(run), self, right, wrong, both: pickIds(s => s.self && s.chk != null).length, tomorrow: all.filter(id => rec[id] && rec[id].due === t + 1).length, next: next || 0, fresh: all.filter(id => !rec[id]).length, due: all.filter(id => isDue(rec[id], t)).length };
  }
  function finish(run) { tick(run); const s = run.n ? summary(run) : null; if (!commit({ [K.sum]: s || read(K.sum, null), [K.run]: null, [K.undo]: null })) return null; return s; }

  /* ---------- changes the student makes ---------- */
  function setMeta(ids, x) { const all = read(K.meta, {}); ids.forEach(id => { const m = Object.assign({}, all[id], x); Object.keys(m).forEach(k => { if (!m[k]) delete m[k]; }); if (Object.keys(m).length) all[id] = m; else delete all[id]; }); return commit({ [K.meta]: all }); }
  function reset(ids) { const rec = read(K.rec, {}); ids.forEach(id => { delete rec[id]; }); return commit({ [K.rec]: rec, [K.undo]: null }); }
  function bringForward(id) { const all = read(K.rec, {}), r = sooner(all[id], today()); if (!r) return false; all[id] = r; return commit({ [K.rec]: all, [K.undo]: null }); }
  function remove(ids) { // cards the student owns, with everything recorded about them
    const x = load(), rec = read(K.rec, {}), m = read(K.meta, {}); ids = ids.filter(id => x.cards[id]); ids.forEach(id => { delete x.cards[id]; delete rec[id]; delete m[id]; });
    x.decks.forEach(d => { if (d.refs) d.refs = d.refs.filter(id => !ids.includes(id)); }); const left = new Set(Object.values(x.cards).map(c => c.n)); Object.keys(x.notes).forEach(n => { if (!left.has(n)) delete x.notes[n]; });
    return commit({ [K.cards]: x, [K.rec]: rec, [K.meta]: m, [K.undo]: null });
  }
  function activate(d, ids) { const on = read(K.on, {}), was = on[d.id] || {}; on[d.id] = { on: 1, at: was.at || now(), rev: d.rev || 1, title: d.title, c: d.c, sys: d.sys, sysTitle: d.sysTitle, topic: d.topic, topicTitle: d.topicTitle, group: d.group, tier: d.tier || 'core', ids: ids || was.ids || [] }; return commit({ [K.on]: on }); }
  function deactivate(id) { const on = read(K.on, {}); if (!on[id]) return true; on[id].on = 0; return commit({ [K.on]: on }); }

  /* ---------- sharing: what leaves the device, and what is accepted from outside ----------
     Only the words of a card travel. Progress, bookmarks, private notes, pictures, source questions and rewards stay behind. */
  function toShare(deckId, by) {
    const x = own(), d = x.decks.find(y => y.id === deckId); if (!d) return null; const cards = [], ids = deckIds(deckId).filter(id => x.cards[id]); let left = 0;
    const pair = {}; ids.forEach(id => { const c = x.cards[id]; if (c.k === 'occ' || c.fi || c.bi || c.off) { left++; return; } const o = {}; ['k', 'f', 'b', 'fh', 'bh', 'x', 'xh', 'o', 'a', 'zh', 'p', 'h', 'alt', 'exact', 'ty', 'seq', 'dir'].forEach(k => { if (c[k] != null) o[k] = c[k]; }); if (c.n) o.pair = pair[c.n] || (pair[c.n] = Object.keys(pair).length + 1); cards.push(o); });
    return { v: 1, title: d.title, by: String(by || '').slice(0, 40), course: d.courseTitle || '', topic: d.topicTitle || '', n: cards.length, left: left + (d.refs || []).length, cards };
  }
  const text = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, n) : '';
  function fromShare(p) { // never trusts what it is given
    if (!p || p.v !== 1 || !Array.isArray(p.cards) || !text(p.title, 60)) return null; const cards = [];
    p.cards.slice(0, 1000).forEach(c => {
      if (!c || typeof c !== 'object') return; const o = { f: text(c.f, 2000), b: text(c.b, 4000) };
      if (c.k === 'cloze') { o.k = 'cloze'; o.zh = clean(text(c.zh, 6000)); o.p = (Array.isArray(c.p) ? c.p : []).filter(Number.isInteger).slice(0, 20); if (!blanksOf(o.zh, o.p).length) return; Object.assign(o, clozeFace(o)); }
      if (!o.f || !o.b) return;
      ['fh', 'bh', 'xh'].forEach(k => { const h = clean(text(c[k], 6000)); if (h && isRich(h)) o[k] = h; }); if (text(c.x, 4000)) o.x = text(c.x, 4000); if (text(c.h, 200)) o.h = text(c.h, 200);
      if (Array.isArray(c.o) && c.o.length > 1 && c.o.length <= 8 && c.o.every(t => text(t, 600)) && Number.isInteger(c.a) && c.o[c.a] != null) { o.o = c.o.map(t => text(t, 600)); o.a = c.a; }
      if (Array.isArray(c.seq) && c.seq.length > 1 && c.seq.length <= 12 && c.seq.every(t => text(t, 200))) o.seq = c.seq.map(t => text(t, 200));
      if (Array.isArray(c.alt)) o.alt = c.alt.map(t => text(t, 200)).filter(Boolean).slice(0, 10); if (c.exact) o.exact = 1; if (c.ty === 0 || c.ty === 1) o.ty = c.ty; if (c.dir === 'r' || c.dir === 'f') o.dir = c.dir; if (Number.isInteger(c.pair)) o.pair = c.pair; cards.push(o);
    });
    return cards.length ? { title: text(p.title, 60), by: text(p.by, 40), course: text(p.course, 80), topic: text(p.topic, 120), cards } : null;
  }
  function saveShared(p, token) {
    const x = load(), was = x.decks.find(d => d.share === token); if (was) return was.id; const d = { id: uid('d'), title: p.title, at: now(), from: 'shared', share: token, by: p.by, courseTitle: p.course, topicTitle: p.topic }, notes = {}; x.decks.push(d);
    p.cards.forEach(c => { const o = Object.assign({ d: d.id }, c); if (o.pair) { o.n = notes[o.pair] || (notes[o.pair] = uid('n')); delete o.pair; } o.at = now(); x.cards[uid('c')] = o; }); return commit({ [K.cards]: x }) ? d.id : '';
  }

  /* ---------- study days, for the calendar and the streaks ---------- */
  function studyDay(d, goal) { return (peek('dq.days', {})[d] || 0) >= goal || metDay(d, peek(K.days, {}), peek(K.met, {})); }
  function streaks(goal) {
    const t = today(); let n = 0, d = t; if (!studyDay(d, goal)) d--; while (studyDay(d--, goal)) n++;
    const all = uniq(Object.keys(peek('dq.days', {})).concat(Object.keys(peek(K.days, {})), Object.keys(peek(K.met, {})))).map(Number).filter(x => studyDay(x, goal)).sort((a, b) => a - b); let best = 0, run = 0, last = null; all.forEach(x => { run = last === x - 1 ? run + 1 : 1; last = x; best = Math.max(best, run); }); return { now: n, best };
  }

  /* ---------- reminders: one a day at most, everything in one message ----------
     prefs { on, due, streak, near, at: 'HH:MM', from, to: quiet hours }. state { due, streak, near, met: today's goal reached }. Returns null or { title, body }. */
  const mins = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return m ? +m[1] * 60 + +m[2] : 0; };
  function reminder(prefs, state, date, lastDay) {
    if (!prefs || !prefs.on || lastDay === dayOf(date.getTime()) || state.met) return null; const m = date.getHours() * 60 + date.getMinutes(), a = mins(prefs.from), b = mins(prefs.to);
    if (m < mins(prefs.at) || (a !== b && (a < b ? m >= a && m < b : m >= a || m < b))) return null;
    const l = []; if (prefs.due && state.due) l.push(state.due + (state.due === 1 ? ' card is' : ' cards are') + ' ready to review.'); if (prefs.near && state.near) l.push(state.near + (state.near === 1 ? ' card needs' : ' cards need') + ' one more check to be Locked In.'); if (prefs.streak && state.streak) l.push('A few minutes keeps your ' + state.streak + '-day streak going.'); if (prefs.goal && state.goal) l.push(state.goal);
    return l.length ? { title: 'DOMiNANCE', body: l.join(' ') } : null;
  }
  const nearLock = () => { const rec = recs(), t = today(); return scopeIds({ all: 1 }).filter(id => { const r = rec[id]; return r && !r.lk && (r.v || []).length === LOCK_DAYS - 1 && isDue(r, t); }).length; };

  recover(); migrate();
  window.DQCore = { dueByDay, GAPS, LEARN_N, REVIEW_N, CATCHUP_N, CATCHUP_OVER, DAY_CARDS, LOCK_DAYS, NOVA_DAYS, NOVA_CARDS, STATUS, K, read, peek, commit, recover, migrate, dayOf, today, uid, shuffle, esc, clean, plain, isRich, flat, hash,
    grade, statusOf, isDue, counts, upgrade, matches, checkOf, markCheck, blanksOf, clozeHtml, clozeFace, own, load, card, isCurated, setCurated, live, metas, recs, active, deckIds, deckOf, scopeIds, tallyOf, dueCount, freshCount, lockedCount, available,
    begin, nextRound, drill, answer, carryOn, canUndo, undo, flip, jump, again, skip, save, current, pending, mine, hardOf, summary, finish, setMeta, reset, bringForward, remove, activate, deactivate, toShare, fromShare, saveShared, cardStreak, studyDay, streaks, nova, reminder, nearLock, poolFor };
})();
