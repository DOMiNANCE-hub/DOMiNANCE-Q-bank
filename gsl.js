/* DOMiNANCE Q Bank: Ghanaian Sign Language (GSL I, DRS 159). Loaded on demand by app.js.
   Data:   data/gsl/drs159-signs.json (built by tools/gsl/build_drs159.py), data/gsl/gsl1-curated.json,
           data/gsl/gsl1-topics.json, data/gsl/drs159-sentences.json. Images: img/gsl/159/*.webp
   Routes: #/gsl                home       #/gsl/learn[/<group>]  browse      #/gsl/sign/<id>  one sign
           #/gsl/practise       signs      #/gsl/theory            theory      #/gsl/exam       mock exam
           #/gsl/run            session    #/gsl/results           results     #/gsl/review     mistakes
   Progress: localStorage dq.gsl.v1 (per sign concept and per theory question, with timestamps, ready for
   account sync), dq.gsl.run (the open session), dq.gsl.setup. Practice helps; mock exams mark strictly. */
(function () {
  'use strict';
  const D = window.DQ, esc = D.esc, store = D.store;
  const KEY = 'dq.gsl.v1', RUN = 'dq.gsl.run', SETUP = 'dq.gsl.setup', LAST = 'dq.gsl.last';
  const IMG_CACHE = 'dq-gsl-img-v1';
  const VIDEOS = 'https://sites.google.com/view/richmousclasses/my-course/lesson-videos';
  const DAY = 864e5, STEPS = [1, 3, 7, 21];
  const G = { ready: null, signs: [], byId: {}, byC: {}, groups: [], gById: {}, looks: [], qs: [], qById: {}, topics: [], sent: [], sById: {}, run: null, last: null, tick: 0, ui: { cover: false, q: '', open: {} }, sheet: null };

  /* ---------- tiny helpers ---------- */
  const H = (p) => '#/gsl' + (p ? '/' + p : '');
  const shuffle = D.shuffle;
  const pickN = (a, n) => shuffle(a).slice(0, n);
  const plural = (n, w, ws) => n + ' ' + (n === 1 ? w : (ws || w + 's'));
  const now = () => Date.now();
  const icon = {
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" fill="currentColor"/></svg>',
    starO: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    zoom: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M11 8v6M8 11h6"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    eye: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    hand: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11V4.5a1.5 1.5 0 0 1 3 0V12M14 11.5V6a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7h-.5a6 6 0 0 1-4.6-2.2L3 16a1.6 1.6 0 0 1 2.4-2.1L8 16"/></svg>',
    cards: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="6" width="13" height="15" rx="2"/><path d="M8 3h11a2 2 0 0 1 2 2v13"/></svg>',
    book: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M8 7h7"/></svg>',
    flag: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4h11l-2 4 2 4H5"/></svg>',
    dl: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/></svg>'
  };

  /* ---------- data ---------- */
  function cssOnce() {
    if (document.getElementById('gsl-css')) return;
    const l = document.createElement('link'); l.id = 'gsl-css'; l.rel = 'stylesheet'; l.href = './gsl.css'; document.head.appendChild(l);
  }
  function load() {
    cssOnce();
    if (G.ready) return G.ready;
    G.ready = Promise.all([D.getJSON('data/gsl/drs159-signs.json'), D.getJSON('data/gsl/gsl1-curated.json'), D.getJSON('data/gsl/gsl1-topics.json'), D.getJSON('data/gsl/drs159-sentences.json').catch(() => ({ items: [] }))])
      .then(([s, q, t, sn]) => {
        G.signs = s.signs; G.groups = s.groups; G.looks = s.lookalikes;
        G.signs.forEach(x => { G.byId[x.id] = x; (G.byC[x.c] = G.byC[x.c] || []).push(x); });
        G.groups.forEach(g => { G.gById[g.id] = g; });
        G.qs = q.questions; G.qs.forEach(x => { G.qById[x.id] = x; });
        G.topics = t.slice().sort((a, b) => a.order - b.order);
        G.sent = sn.items || []; G.sent.forEach(x => { G.sById[x.id] = x; });
        G.run = store.get(RUN, null);
        if (G.run && !validRun(G.run)) { G.run = null; store.del(RUN); }
        G.last = store.get(LAST, null);
      }).catch(e => { G.ready = null; throw e; });
    return G.ready;
  }
  function validRun(r) {
    return r && r.v === 1 && Array.isArray(r.items) && r.items.every(it => (it.t === 'theory' ? G.qById[it.id] : it.t === 'sent' ? G.sById[it.id] : G.byId[it.id]));
  }
  const conceptName = c => { const l = G.byC[c] || []; const s = l.find(x => /^lesson/.test(x.g)) || l[0]; return s ? s.a : c; };
  const distinct = () => Object.keys(G.byC).length;

  /* ---------- progress (stable ids, timestamps; one object so it can sync to an account later) ---------- */
  function P() { const p = store.get(KEY, null); return p && p.v === 1 ? p : { v: 1, s: {}, t: {}, marks: {}, hist: [], upd: 0 }; }
  function saveP(p) { p.upd = now(); store.set(KEY, p); }
  function record(p, bucket, id, ok, extra) {
    const r = p[bucket][id] || { seen: 0, ok: 0, bad: 0, streak: 0, due: 0, last: 0 };
    r.seen++; r.last = now();
    if (ok) { r.ok++; r.streak++; r.due = now() + STEPS[Math.min(r.streak - 1, STEPS.length - 1)] * DAY; }
    else { r.bad++; r.streak = 0; r.due = now() + 10 * 60e3; r.lastWrong = now(); if (extra) r.lastAns = String(extra).slice(0, 40); }
    p[bucket][id] = r;
  }
  const isDue = r => r && r.seen && r.due <= now();
  const isHard = r => r && r.bad > 0 && r.streak < 2;
  function stats(p) {
    const s = p.s, cs = Object.keys(G.byC);
    const known = cs.filter(c => s[c] && s[c].streak >= 2).length, studied = cs.filter(c => s[c] && s[c].seen).length;
    const due = cs.filter(c => isDue(s[c])).length, hard = cs.filter(c => isHard(s[c])).length;
    const tq = G.qs.filter(q => p.t[q.id] && p.t[q.id].seen).length, tmiss = G.qs.filter(q => isHard(p.t[q.id])).length;
    return { known, studied, due, hard, tq, tmiss, marks: Object.keys(p.marks).filter(k => G.byId[k]).length };
  }

  /* ---------- strict marking (exam rules from the lecturer's DRS 159 page) ---------- */
  const norm = s => String(s == null ? '' : s).normalize('NFKC').replace(/[\u2018\u2019\u02bc`]/g, "'").replace(/\s+/g, ' ').trim().toUpperCase();
  const bare = s => norm(s).replace(/[^A-Z0-9]/g, '');
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]);
    for (let j = 1; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n];
  }
  function mark(sign, input) {
    const raw = norm(input), acc = sign.acc.map(norm);
    if (!raw) return { ok: false, code: 'empty', msg: 'No answer.' };
    if (acc.includes(raw)) return { ok: true, code: 'ok' };
    if (/\.$/.test(raw) && acc.includes(raw.replace(/\.+$/, '').trim())) return { ok: false, code: 'stop', msg: 'Right word, but the answer ends with a full stop. The exam marks that wrong.' };
    if (/[\/,;&+]| OR | AND /.test(raw) && !acc.some(a => /[\/,;&+]| OR | AND /.test(a))) {
      const parts = raw.split(/[\/,;&+]| OR | AND /).map(x => x.trim()).filter(Boolean);
      if (parts.some(x => acc.includes(x))) return { ok: false, code: 'two', msg: 'Give only one answer (for example ' + sign.acc[0] + ', not ' + sign.acc.slice(0, 2).join(' and ') + '). Two answers are marked wrong.' };
    }
    if ((sign.var || []).map(norm).includes(raw)) return { ok: true, code: 'var', msg: 'Accepted here, but the book spells it ' + sign.acc[0] + '. Ask the lecturer whether ' + raw + ' is accepted.' };
    for (const tid of sign.twin || []) { const t = G.byId[tid]; if (t && t.acc.map(norm).includes(raw)) return { ok: true, code: 'twin', msg: 'The book draws ' + t.a + ' and ' + sign.a + ' almost the same way, so either is accepted in practice. The exam\'s clue would decide.' }; }
    if (acc.some(a => bare(a) === bare(raw))) return { ok: false, code: 'spell', msg: 'Check the punctuation and spacing: the book writes ' + sign.acc.find(a => bare(a) === bare(raw)) + '.' };
    const near = sign.acc.find(a => raw.length >= 3 && lev(norm(a), raw) <= (a.length > 6 ? 2 : 1));
    if (near) return { ok: false, code: 'spell', msg: 'So close. Check the spelling: ' + near + '. Any spelling mistake is marked wrong.' };
    const look = lookFor(sign).find(o => o.acc.map(norm).includes(raw));
    if (look) return { ok: false, code: 'look', other: look.id, msg: raw + ' is a different sign that looks similar.' };
    const other = G.signs.find(o => o.c !== sign.c && o.acc.map(norm).includes(raw));
    if (other) return { ok: false, code: 'other', other: other.id, msg: raw + ' is a different sign.' };
    return { ok: false, code: 'wrong' };
  }
  function lookFor(sign) {
    const out = [], seen = new Set([sign.c]);
    (sign.look || []).forEach(gi => G.looks[gi].ids.forEach(id => { const o = G.byId[id]; if (o && !seen.has(o.c)) { seen.add(o.c); out.push(o); } }));
    return out;
  }
  const tellFor = (a, b) => { const g = (a.look || []).find(gi => G.looks[gi].ids.includes(b.id) || G.looks[gi].ids.some(id => G.byId[id] && G.byId[id].c === b.c)); return g == null ? '' : G.looks[g].tell; };

  /* ---------- session building ---------- */
  function signsIn(groups) { const set = new Set(groups); return G.signs.filter(s => set.has(s.g)); }
  // one drawing per sign concept, so the same sign never comes twice in a session
  function onePerConcept(list) {
    const by = {}; list.forEach(s => { (by[s.c] = by[s.c] || []).push(s); });
    return Object.values(by).map(l => l[Math.floor(Math.random() * l.length)]);
  }
  function pickOptions(sign) {
    const out = [sign.id], cs = new Set([sign.c].concat((sign.twin || []).map(t => G.byId[t].c)));
    const add = s => { if (out.length < 4 && s && !cs.has(s.c)) { cs.add(s.c); (s.twin || []).forEach(t => G.byId[t] && cs.add(G.byId[t].c)); out.push(s.id); } };
    shuffle(lookFor(sign)).forEach(add);
    shuffle(G.signs.filter(s => s.g === sign.g)).forEach(add);
    shuffle(G.signs).forEach(add);
    return shuffle(out);
  }
  function newRun(o) {
    const r = Object.assign({ v: 1, i: 0, ans: {}, res: {}, used: 0, started: now(), flags: {}, requeued: {} }, o);
    r.items.forEach((it, k) => { it.k = k; if (it.t === 'theory') it.order = shuffle(G.qById[it.id].options.map(x => x.label)); if (it.t === 'sent' && G.sById[it.id].options) it.order = shuffle(G.sById[it.id].options.map((_, i) => i)); if (it.t === 'pick') it.opts = pickOptions(G.byId[it.id]); });
    G.run = r; saveRun(); D.go(H('run'));
  }
  function saveRun() { if (G.run) { G.run.saved = now(); store.set(RUN, G.run); } else store.del(RUN); }
  function startSigns(groups, how, count, opts) {
    let pool = opts && opts.ids ? opts.ids.map(id => G.byId[id]).filter(Boolean) : signsIn(groups);
    if (how === 'type') pool = pool.filter(s => s.clue || /^(alphabet|numerals|common)/.test(s.g));
    pool = onePerConcept(pool);
    const p = P();
    // practise the weakest first: due and difficult signs, then new ones, then the rest
    const w = s => { const r = p.s[s.c]; return !r ? 1 : isDue(r) ? 0 : isHard(r) ? 0.5 : 2 + Math.random(); };
    pool = shuffle(pool).sort((a, b) => w(a) - w(b));
    if (count !== 'all') pool = pool.slice(0, +count);
    if (!pool.length) { D.toast('No signs to practise there yet.'); return; }
    newRun({ mode: 'practice', kind: 'signs', how, label: (opts && opts.label) || labelFor(groups), items: shuffle(pool).map(s => ({ t: how, id: s.id })) });
  }
  function labelFor(groups) {
    if (groups.length === 1) return G.gById[groups[0]].title;
    if (groups.length === G.groups.length) return 'All DRS 159 signs';
    return plural(groups.length, 'group');
  }
  function startTheory(ids, label) {
    if (!ids.length) { D.toast('Nothing to practise there yet.'); return; }
    newRun({ mode: 'practice', kind: 'theory', label, items: shuffle(ids).map(id => ({ t: 'theory', id })) });
  }
  function startExam(size, timed) {
    const nImg = size === 'full' ? 92 : 23, nTh = size === 'full' ? 46 : 12;
    const pool = onePerConcept(G.signs.filter(s => s.exam && (s.clue || /^(alphabet|numerals)/.test(s.g))));
    const imgs = pickN(pool, nImg).map(s => ({ t: 'type', id: s.id, sec: 'img' }));
    const th = pickN(G.qs.map(q => q.id), nTh).map(id => ({ t: 'theory', id, sec: 'theory' }));
    const total = imgs.length + th.length;
    newRun({ mode: 'exam', kind: 'exam', label: (size === 'full' ? 'Full mock' : 'Short mock') + (timed ? '' : ' (untimed)'), limit: timed ? Math.round(total * 40) : 0, items: imgs.concat(th) });
  }
  function startSentences() {
    newRun({ mode: 'practice', kind: 'sentences', label: 'Sentence reading', items: shuffle(G.sent.map(s => s.id)).map(id => ({ t: 'sent', id })) });
  }

  /* ---------- views ---------- */
  function shell(inner, back, title) {
    return D.wrap(D.topbar() + '<nav class="crumbs" aria-label="Breadcrumb"><a class="back" href="' + (back || '#/home') + '" aria-label="Back">' + D.I.back + '</a><a href="' + H() + '">GSL I · DRS 159</a>' + (title ? '<span class="sep">›</span><span class="here">' + esc(title) + '</span>' : '') + '</nav>' + inner);
  }
  function img(s, cls, eager) {
    return '<img class="' + (cls || '') + '" src="' + esc(s.img) + '" width="' + s.w + '" height="' + s.h + '" alt="' + (cls === 'g-q' ? 'Sign to identify' : esc('Sign: ' + s.a)) + '" decoding="async"' + (eager ? '' : ' loading="lazy"') + '>';
  }
  function viewHome() {
    const p = P(), st = stats(p), run = G.run;
    const resume = run ? '<div class="g-resume"><div><b>Continue ' + esc(run.label) + '</b><small>' + Object.keys(run.res).length + ' of ' + run.items.length + ' done' + (run.mode === 'exam' ? ' · mock exam' : '') + '</small></div><button class="btn small" data-a="gsldiscard">Discard</button><a class="btn primary small" href="' + H('run') + '">Resume</a></div>' : '';
    const next = G.groups.find(g => /^lesson/.test(g.id) && !G.signs.some(s => s.g === g.id && p.s[s.c] && p.s[s.c].seen));
    const cta = st.due ? '<button class="btn primary big" data-a="gslreview">Review ' + plural(st.due, 'sign') + ' due today</button>'
      : next ? '<a class="btn primary big" href="' + H('learn/' + next.id) + '">Start ' + esc(next.title) + ': ' + esc(next.sub) + '</a>'
      : '<button class="btn primary big" data-a="gslquick">Quick 20: mixed signs</button>';
    return shell(
      '<header class="g-hero"><p class="g-kicker">HB1 · Semester one</p><h1>Ghanaian Sign Language I</h1>' +
      '<p class="g-meter"><span><b>' + st.known + '</b>/' + distinct() + ' signs known</span><span><b>' + st.tq + '</b>/' + G.qs.length + ' theory tried</span>' + (st.hard + st.tmiss ? '<span class="bad"><b>' + (st.hard + st.tmiss) + '</b> to fix</span>' : '') + '</p></header>' +
      resume + cta +
      '<div class="g-tiles">' +
      tile(H('learn'), icon.book, 'Learn signs', distinct() + ' signs by lesson, with how to sign them') +
      tile(H('practise'), icon.hand, 'Practise signs', 'Type the meaning, pick the sign, flashcards') +
      tile(H('theory'), icon.cards, 'Theory', G.qs.length + ' questions in ' + G.topics.length + ' topics') +
      tile(H('exam'), icon.clock, 'Mock exam', 'Strict marking, timed, no hints') +
      '</div>' +
      '<details class="g-info"><summary>About the DRS 159 exam</summary><p>180 questions in 2 hours, on computer (checked on the lecturer\'s DRS 159 page):</p><ul><li><b>92 image identification</b>: a sign picture and a clue; type the meaning. One answer only, no full stop, any spelling mistake is wrong.</li><li><b>42 video translation</b>: 12 closest meaning, 5 best response, 25 true or false.</li><li><b>46 theory</b>: options A to D.</li></ul><p>Video can only be practised with video. Watch the <a href="' + VIDEOS + '" target="_blank" rel="noopener">lecturer\'s lesson videos</a>, and use <a href="#/gsl/practise">Sentence reading</a> here for the grammar behind them.</p></details>' +
      '<div class="g-off" id="g-off">' + offlineRow() + '</div>' +
      '<p class="g-src">Signs from R. Adade, <i>Introduction to Sign Language</i>, checked against the lecturer\'s DRS 159 handout. <a href="' + H('about') + '">What was checked</a></p>', '#/home', '');
  }
  const tile = (h, ic, t, s) => '<a class="g-tile" href="' + h + '"><span class="g-ti">' + ic + '</span><b>' + t + '</b><small>' + s + '</small></a>';
  function offlineRow() {
    const saved = store.get('dq.gsl.offline', 0);
    if (!('caches' in window)) return '';
    if (G.dl) return '<p class="g-offp">' + icon.dl + ' Saving pictures for offline… ' + G.dl + '%</p>';
    return saved ? '<p class="g-offp ok">' + icon.dl + ' Pictures saved for offline use</p>' : '<button class="g-offb" data-a="gsloffline">' + icon.dl + '<span><b>Save all pictures for offline</b><small>About 3.3 MB, once. Good before a trip home or a data-light week.</small></span></button>';
  }

  function viewLearn(gid) {
    const p = P(), q = G.ui.q, cover = G.ui.cover;
    const chips = '<div class="g-chips" role="tablist">' + '<button class="chip" data-a="gslgroup" data-g="" aria-pressed="' + (!gid) + '">All</button>' +
      '<button class="chip" data-a="gslgroup" data-g="saved" aria-pressed="' + (gid === 'saved') + '">' + icon.star + ' Saved</button>' +
      G.groups.map(g => '<button class="chip" data-a="gslgroup" data-g="' + g.id + '" aria-pressed="' + (gid === g.id) + '">' + esc(g.title.replace('Lesson ', 'L')) + '</button>').join('') + '</div>';
    let list;
    if (q) { const nq = norm(q); list = onePerConcept(G.signs.filter(s => s.acc.some(a => norm(a).includes(nq)) || norm(s.a).includes(nq))).sort((a, b) => a.a.localeCompare(b.a)); }
    else if (gid === 'saved') list = G.signs.filter(s => p.marks[s.id]);
    else if (gid) list = G.signs.filter(s => s.g === gid);
    else list = null;
    const g = gid && G.gById[gid];
    let body;
    if (!list) {
      body = '<div class="list">' + G.groups.map(g2 => {
        const n = G.signs.filter(s => s.g === g2.id), done = new Set(n.filter(s => p.s[s.c] && p.s[s.c].streak >= 2).map(s => s.c)).size, all = new Set(n.map(s => s.c)).size;
        return '<a class="row" href="' + H('learn/' + g2.id) + '"><span class="txt"><span class="t">' + esc(g2.title) + '</span><span class="s">' + esc(g2.sub || plural(all, 'sign')) + '</span></span><span class="g-ring" style="--p:' + Math.round(done / all * 100) + '">' + done + '/' + all + '</span><span class="chev">' + D.I.chev + '</span></a>';
      }).join('') + '</div>';
    } else if (!list.length) {
      body = '<p class="empty g-pad">' + (gid === 'saved' ? 'Tap the star on any sign to save it here.' : 'No sign matches "' + esc(q) + '". Try part of the word.') + '</p>';
    } else {
      body = (g ? '<div class="g-ghead"><p class="empty">' + esc(g.sub || '') + (g.sub ? ' · ' : '') + plural(list.length, 'picture') + '</p><button class="btn small primary" data-a="gslpractisegroup" data-g="' + g.id + '">Practise these</button></div>' : '') +
        '<div class="g-grid' + (cover ? ' covered' : '') + '">' + list.map(s => '<a class="g-card" href="' + H('sign/' + s.id) + '" data-a="gslcard" data-id="' + s.id + '">' + img(s) + '<span class="g-name">' + esc(s.a) + '</span>' + (p.marks[s.id] ? '<span class="g-mk">' + icon.star + '</span>' : '') + '</a>').join('') + '</div>';
    }
    const tools = '<div class="g-tools"><label class="g-search">' + icon.search + '<input id="g-q" type="search" placeholder="Search signs" value="' + esc(q) + '" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="Search signs"></label>' +
      (list && list.length ? '<button class="g-cover" data-a="gslcover" aria-pressed="' + cover + '" aria-label="Hide names">' + icon.eye + '<span>' + (cover ? 'Names hidden' : 'Hide names') + '</span></button>' : '') + '</div>';
    return shell('<h1>' + (g ? esc(g.title) : gid === 'saved' ? 'Saved signs' : 'Learn signs') + '</h1>' + tools + chips + body, gid || q ? H('learn') : H(), g ? g.title : 'Learn');
  }

  function statusNote(s) {
    if (s.st === 'book_error') return '<p class="g-warn"><b>Book error corrected.</b> ' + esc(s.note || '') + '</p>';
    if (s.st === 'partial') return '<p class="g-warn"><b>Description incomplete in the book.</b> ' + esc(s.note || '') + '</p>';
    if (s.verify) return '<p class="g-warn"><b>Waiting for confirmation.</b> ' + esc(s.note || '') + '</p>';
    if (s.note) return '<p class="g-note">' + esc(s.note) + '</p>';
    return '';
  }
  function viewSign(id) {
    const s = G.byId[id]; if (!s) return null;
    const p = P(), g = G.gById[s.g], inG = G.signs.filter(x => x.g === s.g), k = inG.indexOf(s);
    const prev = inG[k - 1], next = inG[k + 1];
    const others = (G.byC[s.c] || []).filter(x => x.id !== s.id);
    const looks = lookFor(s);
    const rec = p.s[s.c];
    return shell(
      '<article class="g-sign">' +
      '<button class="g-big" data-a="zoom" data-src="' + esc(s.img) + '" aria-label="Enlarge picture">' + img(s, 'g-bigimg', true) + '<span class="g-zoomi">' + icon.zoom + '</span></button>' +
      '<div class="g-signhead"><h1>' + esc(s.a) + '</h1><button class="g-star" data-a="gslmark" data-id="' + s.id + '" aria-pressed="' + !!p.marks[s.id] + '" aria-label="' + (p.marks[s.id] ? 'Remove from saved' : 'Save this sign') + '">' + (p.marks[s.id] ? icon.star : icon.starO) + '</button></div>' +
      (s.acc.length > 1 ? '<p class="g-acc">Accepted answers: ' + s.acc.map(a => '<b>' + esc(a) + '</b>').join(' · ') + ' <small>(the exam wants only one)</small></p>' : '') +
      (s.how ? '<p class="g-how">' + esc(s.how) + '</p>' : /^(alphabet|numerals|common)/.test(s.g) ? '' : '<p class="g-how none">The book gives no reliable description for this sign.</p>') +
      statusNote(s) +
      '<p class="g-meta">' + esc(g.title) + ' · book p.' + s.p + (rec ? ' · ' + (rec.streak >= 2 ? 'known' : rec.bad ? 'missed ' + plural(rec.bad, 'time') : 'seen') : '') + (s.fl && s.fl.includes('faint_source') ? ' · faint scan' : '') + '</p>' +
      (others.length ? '<h2>Also drawn as</h2><div class="g-strip">' + others.map(o => '<a href="' + H('sign/' + o.id) + '">' + img(o) + '<small>p.' + o.p + '</small></a>').join('') + '</div>' : '') +
      (s.twin ? '<p class="g-warn"><b>Same picture as ' + s.twin.map(t => esc(G.byId[t].a)).join(', ') + '.</b> In the book these are drawn and described alike; only the context or the clue tells them apart.</p>' : '') +
      (looks.length ? '<h2>Easily confused</h2><div class="g-strip">' + looks.map(o => '<a href="' + H('sign/' + o.id) + '">' + img(o) + '<small>' + esc(o.a) + '</small></a>').join('') + '</div><p class="g-tell">' + esc(tellFor(s, looks[0])) + '</p>' : '') +
      '<div class="g-pn">' + (prev ? '<a class="btn" href="' + H('sign/' + prev.id) + '">‹ ' + esc(prev.a) + '</a>' : '<span></span>') + (next ? '<a class="btn" href="' + H('sign/' + next.id) + '">' + esc(next.a) + ' ›</a>' : '<span></span>') + '</div>' +
      '</article>', H('learn/' + s.g), s.a);
  }

  function viewPractise() {
    const p = P(), st = stats(p), su = Object.assign({ groups: [], how: 'type', count: '20' }, store.get(SETUP, {}));
    const sel = new Set(su.groups.filter(g => G.gById[g]));
    const hard = Object.keys(p.s).filter(c => G.byC[c] && isHard(p.s[c]));
    const n = sel.size ? new Set(signsIn([...sel]).map(s => s.c)).size : 0;
    const how = [['type', 'Type the meaning', 'Exam style'], ['pick', 'Pick the sign', 'Word to picture'], ['flash', 'Flashcards', 'Quick recall']];
    return shell('<h1>Practise signs</h1>' +
      (st.due || hard.length || st.marks ? '<div class="g-quick">' +
        (st.due ? '<button class="btn primary" data-a="gslreview">' + plural(st.due, 'sign') + ' due</button>' : '') +
        (hard.length ? '<button class="btn" data-a="gslhard">Difficult (' + hard.length + ')</button>' : '') +
        (st.marks ? '<button class="btn" data-a="gslsaved">' + icon.star + ' Saved (' + st.marks + ')</button>' : '') + '</div>' : '') +
      '<h2>1. Which signs</h2><div class="g-pickg">' + G.groups.map(g => '<button class="chip" data-a="gsltoggle" data-g="' + g.id + '" aria-pressed="' + sel.has(g.id) + '">' + esc(g.title) + '</button>').join('') +
      '<button class="linkbtn" data-a="gslall">' + (sel.size === G.groups.length ? 'Clear' : 'Select all') + '</button></div>' +
      '<h2>2. How</h2><div class="g-how3">' + how.map(h => '<button data-a="gslhow" data-h="' + h[0] + '" aria-pressed="' + (su.how === h[0]) + '"><b>' + h[1] + '</b><small>' + h[2] + '</small></button>').join('') + '</div>' +
      '<h2>3. How many</h2><div class="seg g-seg">' + ['10', '20', 'all'].map(c => '<button data-a="gslcount" data-c="' + c + '" aria-pressed="' + (su.count === c) + '" class="' + (su.count === c ? 'on' : '') + '">' + (c === 'all' ? 'All' + (n ? ' ' + n : '') : c) + '</button>').join('') + '</div>' +
      '<button class="btn primary big g-sticky" data-a="gslstart"' + (sel.size ? '' : ' disabled') + '>' + (sel.size ? 'Start' : 'Pick at least one group') + '</button>' +
      '<h2>Sentence reading</h2><button class="row" data-a="gslsent"><span class="txt"><span class="t">Read GSL word order</span><span class="s">' + G.sent.length + ' drills in the three video-question styles. This is reading practice, not video: use the <span class="u">lecturer\'s videos</span> for that.</span></span><span class="chev">' + D.I.chev + '</span></button>', H(), 'Practise');
  }

  function viewTheory() {
    const p = P(), miss = G.qs.filter(q => isHard(p.t[q.id])).map(q => q.id);
    const rows = G.topics.map(t => {
      const qs = G.qs.filter(q => q.topicId === t.id), done = qs.filter(q => p.t[q.id] && p.t[q.id].streak >= 1).length;
      return '<button class="row" data-a="gsltopic" data-t="' + t.id + '"><span class="txt"><span class="t">' + esc(t.title) + '</span><span class="s">' + plural(qs.length, 'question') + '</span></span><span class="g-ring" style="--p:' + Math.round(done / qs.length * 100) + '">' + done + '/' + qs.length + '</span><span class="chev">' + D.I.chev + '</span></button>';
    }).join('');
    return shell('<h1>Theory</h1><div class="g-quick"><button class="btn primary" data-a="gslmixed">Mixed 20</button>' + (miss.length ? '<button class="btn" data-a="gslmissed">Missed (' + miss.length + ')</button>' : '') + '</div>' +
      '<div class="list">' + rows + '<div class="row soon" aria-disabled="true"><span class="txt"><span class="t">Concept of deafness</span><span class="s">On the exam syllabus. Waiting for the lecturer\'s slides before we write questions.</span></span></div></div>', H(), 'Theory');
  }

  function viewExam() {
    const su = Object.assign({ size: 'short', timed: true }, store.get(SETUP + '.exam', {}));
    const full = su.size === 'full', mins = Math.round((full ? 138 : 35) * 40 / 60);
    return shell('<h1>Mock exam</h1><p class="lead">Exam conditions: no hints, no answers until you submit, strict marking.</p>' +
      '<div class="g-how3 two"><button data-a="gslsize" data-s="short" aria-pressed="' + !full + '"><b>Short</b><small>23 image + 12 theory</small></button><button data-a="gslsize" data-s="full" aria-pressed="' + full + '"><b>Full</b><small>92 image + 46 theory</small></button></div>' +
      '<label class="g-check"><input type="checkbox" data-a="gsltimed"' + (su.timed ? ' checked' : '') + '> Timed: ' + mins + ' minutes (the real pace, 40 seconds a question)</label>' +
      '<ul class="g-rules"><li>Type one answer only (CAN or ABLE, not both).</li><li>No full stop at the end.</li><li>Any spelling mistake is wrong.</li><li>The real paper also has 42 video questions; they are not in this mock.</li></ul>' +
      '<button class="btn primary big" data-a="gslexam">Start mock exam</button>', H(), 'Mock exam');
  }

  function viewAbout() {
    const c = {}; G.signs.forEach(s => { c[s.st] = (c[s.st] || 0) + 1; });
    const flagged = G.signs.filter(s => s.st === 'book_error' || s.st === 'partial' || s.verify);
    return shell('<h1>What was checked</h1>' +
      '<p>' + G.signs.length + ' pictures of ' + distinct() + ' different signs, all from the DRS 159 part of the book. Every description was read against the lecturer\'s DRS 159 handout and corrected where the scan had garbled it.</p>' +
      '<ul class="g-rules"><li>' + (c.verified || 0) + ' descriptions confirmed against the handout</li><li>' + (c.verified_faint || 0) + ' confirmed from faint scans</li><li>' + G.signs.filter(s => /^(alphabet|numerals|common)/.test(s.g)).length + ' alphabet, numeral and hand-shape pictures (no description in the book)</li><li>' + flagged.length + ' signs with a book error or an open question, listed below</li></ul>' +
      '<div class="list">' + flagged.map(s => '<a class="row" href="' + H('sign/' + s.id) + '"><span class="txt"><span class="t">' + esc(s.a) + ' <small>p.' + s.p + '</small></span><span class="s">' + esc(s.note || '') + '</span></span></a>').join('') + '</div>' +
      '<p class="g-src">Theory questions: written from the same book and the lecturer\'s course site; each explanation cites the page.</p>', H(), 'What was checked');
  }

  /* ---------- session ---------- */
  function viewRun() {
    const r = G.run; if (!r) return null;
    if (r.i >= r.items.length) r.i = r.items.length - 1;
    const it = r.items[r.i], n = r.items.length, exam = r.mode === 'exam', res = r.res[it.k];
    const doneN = Object.keys(r.res).length;
    const top = '<div class="g-runtop"><button class="g-x" data-a="gslexit" aria-label="Leave session">✕</button><div class="g-bar"><div style="width:' + Math.round((exam ? Object.keys(r.ans).filter(k => r.ans[k] !== '' && r.ans[k] != null).length : doneN) / n * 100) + '%"></div></div><span class="g-count">' + (r.i + 1) + '/' + n + '</span>' + (r.limit ? '<span class="g-time" id="g-time">' + D.fmtTime(r.limit - r.used) + '</span>' : '') + '</div>';
    let body = '';
    if (it.t === 'type') body = runType(r, it, res, exam);
    else if (it.t === 'pick') body = runPick(r, it, res);
    else if (it.t === 'flash') body = runFlash(r, it, res);
    else if (it.t === 'theory') body = runTheory(r, it, res, exam);
    else if (it.t === 'sent') body = runSent(r, it, res);
    const nav = exam ? '<div class="g-examnav"><button class="btn" data-a="gslprev"' + (r.i ? '' : ' disabled') + '>‹ Back</button><button class="btn' + (r.flags[it.k] ? ' on' : '') + '" data-a="gslflag" aria-pressed="' + !!r.flags[it.k] + '">' + icon.flag + 'Flag</button>' + (r.i < n - 1 ? '<button class="btn primary" data-a="gslnext">Next ›</button>' : '<button class="btn primary" data-a="gslsubmit">Submit</button>') + '</div><button class="linkbtn g-grid-open" data-a="gslnavgrid">All questions</button>' : '';
    return D.wrap('<div class="g-run ' + (exam ? 'exam' : 'prac') + '">' + top + '<p class="g-kind">' + kindLabel(it, exam) + '</p>' + body + nav + '</div>' + sheetHtml());
  }
  function kindLabel(it, exam) {
    if (exam) return it.sec === 'img' ? 'Section 1 · Image identification' : 'Section 3 · Theory';
    return { type: 'Type the meaning', pick: 'Pick the sign', flash: 'Flashcard', theory: 'Theory', sent: 'Sentence reading · not video' }[it.t];
  }
  function clueOf(s) {
    if (s.clue) return s.clue;
    if (s.g === 'alphabet') return 'A letter of the manual alphabet.';
    if (s.g === 'numerals') return 'A number. Type it as a word (for example SEVEN).';
    if (s.g === 'common-hand-shapes') return 'A hand shape used in many signs.';
    return '';
  }
  function runType(r, it, res, exam) {
    const s = G.byId[it.id], val = r.ans[it.k] == null ? '' : r.ans[it.k];
    let fb = '';
    if (res && !exam) {
      const m = res.m, right = s.acc.length > 1 ? s.acc.join(' / ') : s.a;
      fb = '<div class="g-fb ' + (m.ok ? 'ok' : 'no') + '" role="status"><p class="g-verdict">' + (m.ok ? (m.code === 'ok' ? 'Correct' : 'Correct, with a note') : m.code === 'empty' ? 'Answer: ' + esc(right) : 'Not quite') + '</p>' +
        (m.msg ? '<p>' + esc(m.msg) + '</p>' : '') +
        (!m.ok && m.code !== 'empty' ? '<p>The answer is <b>' + esc(right) + '</b>' + (s.acc.length > 1 ? ' (any one of these)' : '') + '.</p>' : '') +
        (m.other ? compareHtml(s, G.byId[m.other]) : '') +
        (s.how && !m.other && s.how !== s.clue ? '<p class="g-how sm">' + esc(s.how) + '</p>' : '') + statusNote(s) + '</div>' + nextBtn(r);
    }
    const ok = res && res.m.ok;
    return '<div class="g-qwrap"><button class="g-qimg" data-a="zoom" data-src="' + esc(s.img) + '" aria-label="Enlarge picture">' + img(s, 'g-q', true) + '<span class="g-zoomi">' + icon.zoom + '</span></button></div>' +
      (clueOf(s) ? '<p class="g-clue"><span>Clue</span>' + esc(clueOf(s)) + '</p>' : '') +
      '<div class="g-answer' + (res && !exam ? (ok ? ' ok' : ' no') : '') + '"><input id="g-in" class="g-in" type="text" inputmode="text" enterkeyhint="' + (exam ? 'next' : 'done') + '" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" aria-label="Your answer" placeholder="Type the meaning" value="' + esc(val) + '"' + (res && !exam ? ' readonly' : '') + '>' +
      (!exam && !res ? '<button class="btn primary" data-a="gslcheck">Check</button>' : '') + '</div>' +
      (!exam && !res ? '<button class="linkbtn g-dk" data-a="gslreveal">I don\'t know</button>' : '') + fb;
  }
  function compareHtml(s, o) {
    if (!o) return '';
    const tell = tellFor(s, o);
    return '<div class="g-cmp"><figure>' + img(s) + '<figcaption>' + esc(s.a) + '</figcaption></figure><figure>' + img(o) + '<figcaption>' + esc(o.a) + '</figcaption></figure></div>' +
      (tell ? '<p class="g-tell">' + esc(tell) + '</p>' : s.how ? '<p class="g-how sm"><b>' + esc(s.a) + ':</b> ' + esc(s.how) + '</p>' : '');
  }
  const nextBtn = r => '<button class="btn primary big g-next" data-a="gslnext">' + (r.i < r.items.length - 1 ? 'Next' : 'See results') + '</button>';
  function runPick(r, it, res) {
    const s = G.byId[it.id], chosen = r.ans[it.k];
    const opts = it.opts.map((id, i) => {
      const o = G.byId[id], cls = res ? (id === s.id ? ' right' : id === chosen ? ' wrong' : ' dim') : '';
      return '<button class="g-opt' + cls + '" data-a="gslpick" data-id="' + id + '"' + (res ? ' disabled' : '') + ' aria-label="Option ' + (i + 1) + '">' + img(o, '', true) + (res ? '<span>' + esc(o.a) + '</span>' : '') + '</button>';
    }).join('');
    let fb = '';
    if (res) fb = '<div class="g-fb ' + (res.m.ok ? 'ok' : 'no') + '"><p class="g-verdict">' + (res.m.ok ? 'Correct' : 'Not quite') + '</p>' + (!res.m.ok && chosen ? compareHtml(s, G.byId[chosen]) : s.how ? '<p class="g-how sm">' + esc(s.how) + '</p>' : '') + '</div>' + nextBtn(r);
    return '<p class="g-word">' + esc(s.acc.length > 1 ? s.acc.join(' / ') : s.a) + '</p><div class="g-opts">' + opts + '</div>' + fb;
  }
  function runFlash(r, it, res) {
    const s = G.byId[it.id], shown = r.ans[it.k] === 'shown' || res;
    return '<div class="g-qwrap"><button class="g-qimg" data-a="zoom" data-src="' + esc(s.img) + '" aria-label="Enlarge picture">' + img(s, 'g-q', true) + '</button></div>' +
      (shown ? '<div class="g-flashback"><p class="g-word">' + esc(s.acc.length > 1 ? s.acc.join(' / ') : s.a) + '</p>' + (s.how ? '<p class="g-how sm">' + esc(s.how) + '</p>' : '') +
        (res ? nextBtn(r) : '<p class="g-ask">Did you know it?</p><div class="g-rate"><button class="btn" data-a="gslrate" data-v="0">Didn\'t know</button><button class="btn" data-a="gslrate" data-v="1">Knew it</button></div>') + '</div>'
        : '<button class="btn primary big" data-a="gslshow">Show the meaning</button>');
  }
  function runTheory(r, it, res, exam) {
    const q = G.qById[it.id], chosen = r.ans[it.k];
    const LET = 'ABCD';
    const opts = it.order.map((lab, i) => {
      const o = q.options.find(x => x.label === lab);
      const cls = res && !exam ? (lab === q.correctAnswer ? ' right' : lab === chosen ? ' wrong' : ' dim') : chosen === lab ? ' sel' : '';
      return '<button class="g-topt' + cls + '" data-a="gslans" data-l="' + lab + '"' + (res && !exam ? ' disabled' : '') + ' aria-pressed="' + (chosen === lab) + '"><span class="g-let">' + LET[i] + '</span><span>' + esc(o.text) + '</span></button>';
    }).join('');
    let fb = '';
    if (res && !exam) {
      const cor = q.options.find(o => o.label === q.correctAnswer).text;
      fb = '<div class="g-fb ' + (res.m.ok ? 'ok' : 'no') + '"><p class="g-verdict">' + (res.m.ok ? 'Correct' : 'Answer: ' + esc(cor)) + '</p>' +
        (!res.m.ok && q.notes[chosen] ? '<p><b>Your pick:</b> ' + esc(q.notes[chosen]) + '</p>' : '') + '<p><b>Why:</b> ' + esc(q.why) + '</p>' +
        '<details><summary>Why not the others</summary><ul>' + it.order.filter(l => l !== q.correctAnswer && l !== chosen).map(l => '<li><b>' + esc(q.options.find(o => o.label === l).text) + ':</b> ' + esc(q.notes[l] || '') + '</li>').join('') + '</ul></details></div>' + nextBtn(r);
    }
    return '<p class="g-stem">' + esc(q.stem) + '</p><div class="g-topts">' + opts + '</div>' + fb;
  }
  function runSent(r, it, res) {
    const s = G.sById[it.id], chosen = r.ans[it.k];
    const gloss = '<div class="g-gloss"><p>' + esc(s.gloss) + '</p>' + (s.nm ? '<small>Face: ' + esc(s.nm) + '</small>' : '') + '</div>';
    let q, opts;
    if (s.kind === 'tf') {
      q = 'Is the signed sentence true?';
      opts = [[true, 'True'], [false, 'False']].map(([v, t]) => { const cls = res ? (v === s.answer ? ' right' : v === chosen ? ' wrong' : ' dim') : ''; return '<button class="g-topt' + cls + '" data-a="gslans" data-l="' + v + '"' + (res ? ' disabled' : '') + '><span>' + t + '</span></button>'; }).join('');
    } else {
      q = s.kind === 'response' ? 'Which is the best response?' : 'Which is the closest meaning?';
      opts = it.order.map((oi, i) => { const cls = res ? (oi === s.answer ? ' right' : String(oi) === String(chosen) ? ' wrong' : ' dim') : ''; return '<button class="g-topt' + cls + '" data-a="gslans" data-l="' + oi + '"' + (res ? ' disabled' : '') + '><span class="g-let">' + 'ABCD'[i] + '</span><span>' + esc(s.options[oi]) + '</span></button>'; }).join('');
    }
    const fb = res ? '<div class="g-fb ' + (res.m.ok ? 'ok' : 'no') + '"><p class="g-verdict">' + (res.m.ok ? 'Correct' : 'Not quite') + '</p><p>' + esc(s.why) + '</p><p class="g-src">' + esc(s.src) + '</p></div>' + nextBtn(r) : '';
    return gloss + '<p class="g-stem">' + q + '</p><div class="g-topts">' + opts + '</div>' + fb;
  }
  function sheetHtml() {
    const r = G.run; if (!G.sheet || !r) return '';
    if (G.sheet === 'exit') return '<div class="overlay" data-a="gslclose"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="g-sh" data-a="gslnoop"><h3 id="g-sh">Leave this session?</h3><p>Your place is saved. Resume it from the GSL page' + (r.mode === 'exam' && r.limit ? '; the timer waits for you.' : '.') + '</p><div class="acts"><button class="btn" data-a="gslclose">Stay</button><button class="btn primary" data-a="gslleave">Leave</button></div>' + (r.mode !== 'exam' && Object.keys(r.res).length ? '<button class="linkbtn" data-a="gslend">End now and see results</button>' : '') + '</div></div>';
    if (G.sheet === 'submit') { const blank = r.items.filter(it => r.ans[it.k] == null || r.ans[it.k] === '').length; return '<div class="overlay" data-a="gslclose"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="g-sh" data-a="gslnoop"><h3 id="g-sh">Submit your answers?</h3><p>' + (blank ? plural(blank, 'question') + ' still blank. ' : 'Every question answered. ') + 'You cannot change answers after this.</p><div class="acts"><button class="btn" data-a="gslclose">Keep going</button><button class="btn primary" data-a="gslfinish">Submit</button></div></div></div>'; }
    if (G.sheet === 'grid') return '<div class="overlay" data-a="gslclose"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="g-sh" data-a="gslnoop"><h3 id="g-sh">Questions</h3><div class="g-navgrid">' + r.items.map(it => '<button data-a="gslgoto" data-k="' + it.k + '" class="' + (r.ans[it.k] != null && r.ans[it.k] !== '' ? 'done' : '') + (r.flags[it.k] ? ' fl' : '') + (it.k === r.i ? ' cur' : '') + '">' + (it.k + 1) + '</button>').join('') + '</div><p class="empty">Gold = answered · red corner = flagged</p><button class="btn primary big" data-a="gslsubmit">Submit</button></div></div>';
    return '';
  }

  function check(r, it) {
    if (r.res[it.k]) return;
    let m;
    if (it.t === 'type') m = mark(G.byId[it.id], r.ans[it.k]);
    else if (it.t === 'pick') m = { ok: r.ans[it.k] === it.id || (G.byId[it.id].twin || []).includes(r.ans[it.k]) };
    else if (it.t === 'flash') m = { ok: r.ans[it.k] === 1 };
    else if (it.t === 'theory') m = { ok: r.ans[it.k] === G.qById[it.id].correctAnswer };
    else if (it.t === 'sent') { const s = G.sById[it.id]; m = { ok: String(r.ans[it.k]) === String(s.answer) }; }
    r.res[it.k] = { m, at: now() };
    if (r.mode === 'practice') {
      const p = P();
      if (it.t === 'theory') record(p, 't', it.id, m.ok);
      else if (it.t !== 'sent') record(p, 's', G.byId[it.id].c, m.ok, r.ans[it.k]);
      saveP(p);
      // a wrong sign comes back once at the end of the session
      // a missed item comes back once near the end of the session (a missed picture-pick returns as typing)
      if (!m.ok && !it.again && !r.requeued[it.id]) {
        r.requeued[it.id] = 1;
        const nIt = { t: it.t === 'pick' ? 'type' : it.t, id: it.id, k: r.items.length, again: 1 };
        if (it.order) nIt.order = shuffle(it.order);
        r.items.push(nIt);
      }
      try { D.snd.play(m.ok ? 'ok' : 'no'); } catch (e) { }
    }
    saveRun();
  }
  function finish() {
    const r = G.run; if (!r) return;
    stopTimer();
    if (r.mode === 'exam') {
      const p = P();
      r.items.forEach(it => { if (!r.res[it.k]) { check(r, it); } const ok = r.res[it.k].m.ok; if (it.t === 'theory') record(p, 't', it.id, ok); else record(p, 's', G.byId[it.id].c, ok, r.ans[it.k]); });
      saveP(p);
    }
    const done = r.items.filter(it => r.res[it.k]), items = done.filter(it => !it.again); // score first tries only
    const got = items.filter(it => r.res[it.k].m.ok).length;
    const sec = {};
    items.forEach(it => {
      const key = it.t === 'theory' ? 'Theory: ' + ((G.topics.find(t => t.id === G.qById[it.id].topicId) || {}).short || 'Theory') : it.t === 'sent' ? 'Sentence reading' : G.gById[G.byId[it.id].g].title;
      sec[key] = sec[key] || [0, 0]; sec[key][1]++; if (r.res[it.k].m.ok) sec[key][0]++;
    });
    const parts = {}; if (r.mode === 'exam') items.forEach(it => { const k = it.sec === 'img' ? 'Image identification' : 'Theory'; parts[k] = parts[k] || [0, 0]; parts[k][1]++; if (r.res[it.k].m.ok) parts[k][0]++; });
    const last = { label: r.label, mode: r.mode, at: now(), got, total: items.length, secs: sec, parts, time: r.used, items: done.map(it => ({ t: it.t, id: it.id, a: r.ans[it.k] == null ? '' : r.ans[it.k], ok: r.res[it.k].m.ok, code: r.res[it.k].m.code, again: !!it.again })) };
    const p = P(); p.hist = [{ label: r.label, mode: r.mode, at: last.at, got, total: items.length }].concat(p.hist || []).slice(0, 20); saveP(p);
    G.last = last; store.set(LAST, last); G.run = null; G.sheet = null; saveRun();
    D.go(H('results'));
  }
  function viewResults() {
    const L = G.last; if (!L) return null;
    const pct = L.total ? Math.round(L.got / L.total * 100) : 0;
    const wrong = L.items.filter(x => !x.ok && !x.again);
    const rows = o => Object.keys(o).map(k => { const [g, t] = o[k], pc = Math.round(g / t * 100); return '<div class="g-brow"><span>' + esc(k) + '</span><span class="g-bbar"><i style="width:' + pc + '%" class="' + (pc >= 70 ? 'ok' : pc >= 50 ? 'mid' : 'no') + '"></i></span><b>' + g + '/' + t + '</b></div>'; }).join('');
    return shell('<div class="g-score"><p class="g-pct">' + pct + '%</p><p>' + L.got + ' of ' + L.total + ' · ' + esc(L.label) + (L.time ? ' · ' + D.fmtTime(L.time) : '') + '</p></div>' +
      (Object.keys(L.parts).length ? '<h2>By section</h2>' + rows(L.parts) : '') + '<h2>By topic</h2>' + rows(L.secs) +
      (wrong.length ? '<div class="g-quick"><button class="btn primary" data-a="gslredo">Practise the ' + plural(wrong.length, 'mistake') + '</button><a class="btn" href="' + H('review') + '">Review answers</a></div>' : '<p class="g-pad">No mistakes. They will come back for review in a few days.</p>') +
      '<a class="btn big" href="' + H() + '">Back to GSL</a>', H(), 'Results');
  }
  function viewReview() {
    const L = G.last; if (!L) return null;
    const list = L.items.filter(x => !x.ok && !x.again);
    return shell('<h1>Mistakes</h1>' + (list.length ? '<div class="g-rev">' + list.map(x => {
      if (x.t === 'theory') { const q = G.qById[x.id], c = q.options.find(o => o.label === q.correctAnswer), y = q.options.find(o => o.label === x.a); return '<div class="g-ri"><p class="g-stem sm">' + esc(q.stem) + '</p><p class="bad">Your answer: ' + esc(y ? y.text : 'blank') + '</p><p class="good">Answer: ' + esc(c.text) + '</p><p class="g-how sm">' + esc(q.why) + '</p></div>'; }
      if (x.t === 'sent') { const s = G.sById[x.id]; return '<div class="g-ri"><p class="g-stem sm">' + esc(s.gloss) + '</p><p class="g-how sm">' + esc(s.why) + '</p></div>'; }
      const s = G.byId[x.id], m = x.t === 'type' ? mark(s, x.a) : {};
      return '<a class="g-ri sign" href="' + H('sign/' + s.id) + '">' + img(s) + '<span><b>' + esc(s.a) + '</b><span class="bad">' + (x.t === 'type' ? 'You wrote: ' + esc(x.a || 'blank') : x.t === 'pick' ? 'You picked ' + esc((G.byId[x.a] || {}).a || 'nothing') : 'Didn\'t know') + '</span>' + (m.msg ? '<small>' + esc(m.msg) + '</small>' : '') + '</span></a>';
    }).join('') + '</div>' : '<p class="empty">No mistakes to review.</p>') + '<a class="btn big" href="' + H('results') + '">Back to results</a>', H('results'), 'Mistakes');
  }

  /* ---------- timer (pauses while the session is closed) ---------- */
  function startTimer() {
    stopTimer(); const r = G.run; if (!r || !r.limit) return;
    let lastT = now();
    G.tick = setInterval(() => {
      if (!G.run || D.route().view !== 'gsl' || D.route().gsl[0] !== 'run') return stopTimer();
      const t = now(); G.run.used += (t - lastT) / 1000; lastT = t;
      const left = G.run.limit - G.run.used, el = document.getElementById('g-time');
      if (el) { el.textContent = D.fmtTime(left); el.classList.toggle('warn', left < 60); }
      if (Math.round(G.run.used) % 5 === 0) saveRun();
      if (left <= 0) { D.toast('Time is up. Your answers were submitted.'); finish(); }
    }, 1000);
  }
  function stopTimer() { if (G.tick) clearInterval(G.tick); G.tick = 0; }

  /* ---------- offline: save every DRS 159 picture once, on request ---------- */
  async function saveOffline() {
    if (!('caches' in window) || G.dl) return;
    G.dl = 1; D.render();
    try {
      const c = await caches.open(IMG_CACHE), list = G.signs.map(s => s.img);
      for (let i = 0; i < list.length; i++) {
        if (!(await c.match(list[i]))) { const res = await fetch(list[i]); if (res.ok) await c.put(list[i], res); }
        const pc = Math.round((i + 1) / list.length * 100); if (pc !== G.dl) { G.dl = pc; const el = document.getElementById('g-off'); if (el) el.innerHTML = offlineRow(); }
      }
      store.set('dq.gsl.offline', now()); D.toast('All ' + list.length + ' pictures saved for offline use.');
    } catch (e) { D.toast('Saving stopped. Check your connection and try again.'); }
    G.dl = 0; const el = document.getElementById('g-off'); if (el) el.innerHTML = offlineRow();
  }

  /* ---------- module interface for app.js ---------- */
  async function view(r) {
    await load();
    const seg = r.gsl || [];
    switch (seg[0] || '') {
      case '': return viewHome();
      case 'learn': return viewLearn(seg[1] && (G.gById[seg[1]] || seg[1] === 'saved') ? seg[1] : '');
      case 'sign': return viewSign(seg[1]) || viewLearn('');
      case 'practise': return viewPractise();
      case 'theory': return viewTheory();
      case 'exam': return viewExam();
      case 'about': return viewAbout();
      case 'run': return viewRun() || viewHome();
      case 'results': return viewResults() || viewHome();
      case 'review': return viewReview() || viewHome();
      default: return viewHome();
    }
  }
  function after(r) {
    const seg = r.gsl || [];
    if (seg[0] === 'run' && G.run) {
      const inp = document.getElementById('g-in');
      if (inp && !inp.readOnly) {
        inp.addEventListener('input', () => { G.run.ans[G.run.items[G.run.i].k] = inp.value; saveRun(); });
        if (!G.sheet && window.matchMedia('(pointer:fine)').matches) inp.focus({ preventScroll: true });
      }
      const fb = document.querySelector('.g-fb');
      if (fb && !G.noScroll) fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      G.noScroll = false;
      if (G.run.limit && !G.tick) startTimer();
      // fetch the next picture while this one is answered
      const nx = G.run.items[G.run.i + 1]; if (nx && G.byId[nx.id]) { const im = new Image(); im.src = G.byId[nx.id].img; }
    }
    const q = document.getElementById('g-q');
    if (q) {
      if (G.ui.focusQ) { q.focus(); const v = q.value; q.value = ''; q.value = v; G.ui.focusQ = false; }
      let t = 0; q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { G.ui.q = q.value.trim(); G.ui.focusQ = true; D.render(); }, 180); });
    }
  }
  function click(act, el) {
    const r = G.run, it = r && r.items[r.i];
    const su = () => Object.assign({ groups: [], how: 'type', count: '20' }, store.get(SETUP, {}));
    switch (act) {
      case 'gslgroup': G.ui.q = ''; D.go(H('learn' + (el.dataset.g ? '/' + el.dataset.g : ''))); break;
      case 'gslcover': G.ui.cover = !G.ui.cover; D.render(); break;
      case 'gslcard': break; // normal link; covered cards reveal on first tap (handled in the capture listener)
      case 'gslmark': { const p = P(), id = el.dataset.id; if (p.marks[id]) delete p.marks[id]; else p.marks[id] = now(); saveP(p); D.render(); break; }
      case 'gslpractisegroup': store.set(SETUP, Object.assign(su(), { groups: [el.dataset.g] })); startSigns([el.dataset.g], su().how, su().count); break;
      case 'gsltoggle': { const s = su(), g = el.dataset.g; s.groups = s.groups.includes(g) ? s.groups.filter(x => x !== g) : s.groups.concat(g); store.set(SETUP, s); D.render(); break; }
      case 'gslall': { const s = su(); s.groups = s.groups.length === G.groups.length ? [] : G.groups.map(g => g.id); store.set(SETUP, s); D.render(); break; }
      case 'gslhow': store.set(SETUP, Object.assign(su(), { how: el.dataset.h })); D.render(); break;
      case 'gslcount': store.set(SETUP, Object.assign(su(), { count: el.dataset.c })); D.render(); break;
      case 'gslstart': { const s = su(); if (s.groups.length) startSigns(s.groups, s.how, s.count); break; }
      case 'gslreview': { const p = P(), ids = Object.keys(p.s).filter(c => G.byC[c] && isDue(p.s[c])).map(c => G.byC[c][0].id); startSigns([], 'type', 'all', { ids, label: 'Review' }); break; }
      case 'gslhard': { const p = P(), ids = Object.keys(p.s).filter(c => G.byC[c] && isHard(p.s[c])).map(c => G.byC[c][0].id); startSigns([], 'type', 'all', { ids, label: 'Difficult signs' }); break; }
      case 'gslsaved': { const p = P(); startSigns([], su().how, 'all', { ids: Object.keys(p.marks).filter(id => G.byId[id]), label: 'Saved signs' }); break; }
      case 'gslquick': startSigns(G.groups.map(g => g.id), 'type', '20', { label: 'Quick 20' }); break;
      case 'gslsent': startSentences(); break;
      case 'gsltopic': { const t = G.topics.find(x => x.id === el.dataset.t); startTheory(G.qs.filter(q => q.topicId === t.id).map(q => q.id), t.title); break; }
      case 'gslmixed': startTheory(pickN(G.qs.map(q => q.id), 20), 'Mixed theory'); break;
      case 'gslmissed': { const p = P(); startTheory(G.qs.filter(q => isHard(p.t[q.id])).map(q => q.id), 'Missed theory'); break; }
      case 'gslsize': store.set(SETUP + '.exam', Object.assign({ size: 'short', timed: true }, store.get(SETUP + '.exam', {}), { size: el.dataset.s })); D.render(); break;
      case 'gsltimed': store.set(SETUP + '.exam', Object.assign({ size: 'short', timed: true }, store.get(SETUP + '.exam', {}), { timed: el.checked })); D.render(); break;
      case 'gslexam': { const e = Object.assign({ size: 'short', timed: true }, store.get(SETUP + '.exam', {})); startExam(e.size, e.timed); break; }
      case 'gsldiscard': G.run = null; saveRun(); D.render(); break;
      case 'gsloffline': saveOffline(); break;
      // session
      case 'gslcheck': if (it) { const inp = document.getElementById('g-in'); if (inp) r.ans[it.k] = inp.value; if (!norm(r.ans[it.k])) { D.toast('Type an answer, or tap I don\'t know.'); if (inp) inp.focus(); break; } check(r, it); D.render(); } break;
      case 'gslreveal': if (it) { r.ans[it.k] = ''; check(r, it); D.render(); } break;
      case 'gslpick': if (it && !r.res[it.k]) { r.ans[it.k] = el.dataset.id; check(r, it); D.render(); } break;
      case 'gslshow': if (it) { r.ans[it.k] = 'shown'; saveRun(); D.render(); } break;
      case 'gslrate': if (it) { r.ans[it.k] = +el.dataset.v; check(r, it); move(1); } break;
      case 'gslans': if (it) {
        const v = it.t === 'sent' && G.sById[it.id].kind === 'tf' ? el.dataset.l === 'true' : el.dataset.l;
        if (r.mode === 'exam') { r.ans[it.k] = v; saveRun(); G.noScroll = true; D.render(); }
        else if (!r.res[it.k]) { r.ans[it.k] = it.t === 'sent' && G.sById[it.id].kind !== 'tf' ? +v : v; check(r, it); D.render(); }
      } break;
      case 'gslnext': if (r) { if (r.mode === 'exam') saveTyped(); move(1); } break;
      case 'gslprev': if (r) { saveTyped(); move(-1); } break;
      case 'gslflag': if (it) { r.flags[it.k] = !r.flags[it.k]; saveRun(); G.noScroll = true; D.render(); } break;
      case 'gslnavgrid': saveTyped(); G.sheet = 'grid'; D.render(); break;
      case 'gslgoto': G.sheet = null; r.i = +el.dataset.k; saveRun(); D.render(); break;
      case 'gslsubmit': saveTyped(); G.sheet = 'submit'; D.render(); break;
      case 'gslfinish': finish(); break;
      case 'gslexit': saveTyped(); G.sheet = 'exit'; D.render(); break;
      case 'gslclose': G.sheet = null; D.render(); break;
      case 'gslleave': G.sheet = null; stopTimer(); saveRun(); D.go(H()); break;
      case 'gslend': G.sheet = null; finish(); break;
      case 'gslredo': { const L = G.last; const w = L.items.filter(x => !x.ok && !x.again); const th = w.filter(x => x.t === 'theory').map(x => x.id), sg = w.filter(x => x.t !== 'theory' && x.t !== 'sent').map(x => x.id);
        if (sg.length) startSigns([], 'type', 'all', { ids: sg, label: 'Mistakes' }); else if (th.length) startTheory(th, 'Missed theory'); break; }
    }
  }
  function saveTyped() { const r = G.run, inp = document.getElementById('g-in'); if (r && inp && !inp.readOnly) { r.ans[r.items[r.i].k] = inp.value; saveRun(); } }
  function move(d) {
    const r = G.run; if (!r) return;
    const ni = r.i + d;
    if (ni >= r.items.length) { if (r.mode === 'exam') { G.sheet = 'submit'; D.render(); } else finish(); return; }
    if (ni < 0) return;
    r.i = ni; saveRun(); D.render(); window.scrollTo(0, 0);
  }
  function keydown(e) {
    const r = G.run, seg = (D.route().gsl || []);
    if (e.key === 'Escape' && G.sheet) { G.sheet = null; D.render(); return; }
    if (seg[0] !== 'run' || !r || G.sheet) return;
    const it = r.items[r.i];
    if (e.key === 'Enter' && e.target.id === 'g-in') { e.preventDefault(); if (r.mode === 'exam') click('gslnext'); else if (!r.res[it.k]) click('gslcheck'); else click('gslnext'); return; }
    if (e.target.closest && e.target.closest('input,textarea')) return;
    if (e.key === 'Enter' && r.res[it.k] && r.mode !== 'exam') { e.preventDefault(); click('gslnext'); return; }
    if (r.mode === 'exam' && e.key === 'ArrowRight') { click('gslnext'); return; }
    if (r.mode === 'exam' && e.key === 'ArrowLeft') { click('gslprev'); return; }
    if ((it.t === 'theory' || it.t === 'sent') && /^[1-4a-d]$/i.test(e.key)) { const i = '1234'.indexOf(e.key) >= 0 ? +e.key - 1 : 'abcd'.indexOf(e.key.toLowerCase()); const b = document.querySelectorAll('[data-a=gslans]')[i]; if (b && !b.disabled) b.click(); }
  }
  // covered grid: the first tap on a card shows its name; the second opens it
  document.addEventListener('click', e => {
    const c = e.target.closest && e.target.closest('.g-grid.covered .g-card');
    if (c && !c.classList.contains('shown')) { e.preventDefault(); e.stopPropagation(); c.classList.add('shown'); }
  }, true);
  window.addEventListener('pagehide', () => { saveTyped(); saveRun(); });

  /* ---------- account sync interface (for the main app's account system; nothing calls it yet) ---------- */
  function exportProgress() { return P(); }
  function importProgress(remote) {
    if (!remote || remote.v !== 1) return false;
    const p = P();
    ['s', 't'].forEach(b => Object.keys(remote[b] || {}).forEach(id => {
      const a = p[b][id], r = remote[b][id];
      if (!a) { p[b][id] = r; return; }
      const newer = (r.last || 0) > (a.last || 0) ? r : a;
      p[b][id] = Object.assign({}, newer, { seen: Math.max(a.seen, r.seen), ok: Math.max(a.ok, r.ok), bad: Math.max(a.bad, r.bad) });
    }));
    Object.keys(remote.marks || {}).forEach(id => { if (!p.marks[id]) p.marks[id] = remote.marks[id]; });
    const h = (p.hist || []).concat(remote.hist || []), seen = new Set();
    p.hist = h.filter(x => { const k = x.at + x.label; if (seen.has(k)) return false; seen.add(k); return true; }).sort((x, y) => y.at - x.at).slice(0, 20);
    saveP(p); return true;
  }

  window.DQGSL = { view, after, click, keydown, stop: stopTimer, exportProgress, importProgress, _mark: mark, _norm: norm, _data: () => G };
})();
