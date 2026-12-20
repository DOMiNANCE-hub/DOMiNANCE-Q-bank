/* DOMiNANCE Q Bank: Steeplechase (photomicrograph stations), flashcard style.
   Loaded on demand by app.js. Data: data/steeplechase/{past,originals}.json.
   Routes: #/<year>/<course>/sc                       home (collections + review list)
           #/<year>/<course>/sc/<coll>                systems + past sets
           #/<year>/<course>/sc/<coll>/grp/<group>    a broad system's subtopics (grps = all of it)
           #/<year>/<course>/sc/<coll>/<sys|set>/<id> setup   (coll "deck" = review list)
           #/sc/run · #/sc/results
   Flow per station: question side -> Show answer (Flashcard) or Check (Type: one-word
   answers auto-checked) -> answer side -> rate Didn't know / Partly / Got it / Mastered.
   Weak stations come back once at the end and go to the Review list. No AI marking. */
(function () {
  'use strict';
  const D = window.DQ, esc = D.esc, store = D.store, I = D.I;
  const COLL = { past: 'Past stations', originals: 'DOMiNANCE Originals', gross: 'Gross past stations', grossorig: 'Gross DOMiNANCE Originals', theory: 'Theory stations', mastery: 'Label every part', mock: 'HB2 Mock', deck: 'Review', hg: 'Gross · Identify + questions', hgi: 'Gross · Identify', hm: 'Micro · Identify + questions', hmi: 'Micro · Identify' };
  const COLL_SUB = { past: 'Stations from past steeplechases, as set', originals: 'Our own stations from the micrograph pool', gross: 'Bones, models and cadaveric specimens from past practicals', grossorig: 'Our own stations on bone photos and teaching models', theory: 'No pictures: picture it from the description', mastery: 'One photo, every part pinned in turn, with questions under each', mock: 'Identify the structures only: bones, respiratory, heart and vessels, neck. Timed' };
  // HB2 mock: a timed identification walk. 2 min a station when typing; 50 s for flashcard or MCQ
  const MOCK_SECS = { type: 120, reveal: 50, mcq: 50 };
  // Active recall: after each station you say how you did. "Didn't know" comes back later in the session and tomorrow,
  // "Partly" in 2 days, "Knew it" in 4, then 10, then 25 days. Knowing it three reviews in a row retires the station.
  const RATE = [['dk', "Didn't know", 'bad'], ['partly', 'Partly', 'warn'], ['got', 'Knew it', 'good']];
  const RATE_NOTE = { dk: 'it comes back at the end of this session and tomorrow', partly: 'it comes back in 2 days', got: 'it comes back in 4 days, then less often' };
  const GOT_DAYS = [4, 10, 25];
  const rateOf = v => v === 'mastered' ? 'got' : v;
  const SC = { data: {}, run: null, last: null, timer: 0, zoom: 1 };
  const TAB = 'dq.sc.tab', SAVE = 'dq.sc.run', SETUP = 'dq.sc.setup', DECK = 'dq.sc.deck', MASTERED = 'dq.sc.mastered';
  const defSetup = { mode: 'practice', timer: 'off', timerMin: 2, answer: 'reveal', count: 'all', show: 'each', kind: 'img' };
  const getSetup = () => Object.assign({}, defSetup, store.get(SETUP, {}));
  const deck = () => store.get(DECK, {});
  const dueIds = () => { const d = deck(), now = Date.now(); return Object.keys(d).filter(k => d[k].due <= now); };
  // a saved station whose collection is loaded but which no longer exists (hidden or removed) is not counted
  const facultyHolds = new Set(['MC-02', 'MC-03', 'MC-06', 'MC-14', 'MM-07', 'MM-14', 'MM-16', 'GP-OL24', 'PQ-OBENG-P7', 'PQ-GYASI-P14', 'PQ-GYASI-P27', 'PQ-BINDER-07', 'GO-M10']);
  const partHolds = { 'MC-01': ['p1', 'p3', 'p4', 'p7'], 'MC-04': ['p4', 'p5', 'p6', 'm1'], 'MC-05': ['p1', 'm1'], 'MC-07': ['p5'], 'MM-09': ['p3'], 'MM-13': ['p1', 'm3'], 'GP-G08': ['a'] };
  const live = k => { const [c,id] = String(k).split('|'); return !facultyHolds.has(id) && (!SC.data[c] || !!byKey(k)); };
  const deckKeys = which => (which === 'all' ? Object.keys(deck()) : dueIds()).filter(live);
  // broad systems for the microanatomy collections: open one to see its subtopics before setup
  const GROUPS = [
    { id: 'digestive', title: 'Digestive system', emo: '🍽️', members: ['oral', 'gi', 'liver'] },
    { id: 'repro', title: 'Reproductive system', emo: '🧬', members: ['male', 'female'] },
    { id: 'cvslymph', title: 'Cardiovascular and lymphoid', emo: '🫀', members: ['cvs', 'lymph'] },
    { id: 'basic', title: 'Basic tissues', emo: '🧫', members: ['epi', 'ct', 'muscle', 'nerve'] }];
  const grpOf = id => GROUPS.find(g => g.id === id);
  // HB2 mock progress on this device: the last result of each station (got, miss) or seen (finished without a rating)
  const MOCKP = 'dq.sc.mockp';
  const mockProg = () => store.get(MOCKP, {});
  function markMock(key, res) {
    const m = /^mock\|(.+)$/.exec(key); if (!m) return;
    const p = mockProg(); if (res === 'seen' && p[m[1]]) return;
    p[m[1]] = res; store.set(MOCKP, p);
  }
  // which stations of a pool to practise: all, only ones not done yet, or only ones last missed
  const mockPick = (list, which) => { const p = mockProg(); return which === 'new' ? list.filter(x => !p[x.id]) : which === 'missed' ? list.filter(x => p[x.id] === 'miss') : list; };
  const mockTally = list => { const p = mockProg(); let done = 0, miss = 0; list.forEach(x => { if (p[x.id]) done++; if (p[x.id] === 'miss') miss++; }); return { n: list.length, done, miss }; };
  const progSub = t => t.n + ' station' + (t.n === 1 ? '' : 's') + (t.done ? ' · ' + t.done + ' done' + (t.miss ? ' · <b class="missn">' + t.miss + ' to redo</b>' : '') : '') +
    '<span class="pbar" aria-hidden="true"><i style="width:' + Math.round(100 * t.done / (t.n || 1)) + '%"></i></span>';
  const inScope = (st, scope, id) => scope === 'reg' ? st.region === id : scope === 'set' ? (st.set === id || st.prac === id || st.mset === id) : scope === 'grps' ? (grpOf(id) || { members: [] }).members.indexOf(st.system) >= 0 : st.system === id;
  const scopeTitle = (d, scope, id) => scope === 'reg' ? ((d.regions || []).find(x => x.id === id) || {}).title : scope === 'set' ? ((d.sets || []).find(x => x.id === id) || {}).title : scope === 'grps' ? (grpOf(id) || {}).title : ((d.systems || []).find(x => x.id === id) || {}).title;

  /* ---------- data ---------- */
  function load(coll) {
    if (SC.data[coll]) return Promise.resolve(SC.data[coll]);
    if (HB2_ID[coll]) return load(HB2_ID[coll]).then(full => { // identification parts only, made from the whole stations
      const d = Object.assign({}, full, { stations: [], byId: {} });
      Object.values(full.byId).forEach(s => { const qs = s.questions.filter(q => q.role === 'id'); if (!qs.length) return;
        const x = Object.assign({}, s, { coll, questions: qs }); d.byId[s.id] = x; if (full.stations.indexOf(s) >= 0) d.stations.push(x); });
      return (SC.data[coll] = d);
    });
    return Promise.all([D.getJSON('data/steeplechase/' + (HB2_FILE[coll] || coll) + '.json'), /gross|mastery|^h[gm]$/.test(coll) ? loadOpts() : null]).then(([d]) => {
      d.stations = (d.stations || []).filter(s => !s.hidden);
      d.byId = {}; d.stations.forEach(s => { s.coll = coll; d.byId[s.id] = s; });
      // Keep historical attempts readable in byId while excluding faculty holds from new pools.
      d.stations = d.stations.filter(s => !facultyHolds.has(s.id) && !facultyHolds.has(s.from));
      // Part holds: unverified pins (and their follow-ups) are removed; the rest of the station stays live.
      d.stations.forEach(s => { const h = partHolds[s.id]; if (h) s.questions = s.questions.filter(q => h.indexOf(String(q.k).replace(/^(p\d+)[a-z]$/, '$1')) < 0); });
      // features that turn up in many stations (e.g. 'fibrous capsule') are generic: list the distinctive ones first
      const key = t => String(t).toLowerCase().replace(/\([^)]*\)/g, '').replace(/[^a-z]+/g, ' ').trim(), freq = {};
      d.stations.forEach(s => s.questions.forEach(q => (q.points || []).forEach(t => { const k = key(t); freq[k] = (freq[k] || 0) + 1; })));
      d.stations.forEach(s => s.questions.forEach(q => { if (q.type === 'points' && q.points && q.points.length > (q.need || 1) && /identif|characteristic|feature|distinguish|reason/i.test(q.text)) {
        q.points = q.points.map((t, i) => [t, i]).sort((a, b) => (freq[key(a[0])] || 1) - (freq[key(b[0])] || 1) || a[1] - b[1]).map(x => x[0]); q.ranked = true; } }));
      SC.data[coll] = d; return d;
    });
  }
  const loadLearn = () => SC.learn ? Promise.resolve(SC.learn) : (SC.learnP = SC.learnP || D.getJSON('data/steeplechase/learn.json').then(l => (SC.learn = l), () => (SC.learn = {})));
  // load only the collections a screen needs; the rest arrive in the background
  const collsFor = (r) => { mcqRoute(r); const sub = r.sc || [];
    if (r.scTop === 'run' || r.scTop === 'results') { const R = r.scTop === 'run' ? SC.run || store.get(SAVE, null) : SC.last; return [...new Set(((R && R.keys) || []).map(k => String(k).split('|')[0]))]; }
    if (sub[0] === 'deck') return ['past', 'originals', 'gross', 'grossorig', 'theory', 'mastery', 'hg', 'hgi', 'hm', 'hmi'];
    if (sub[0] === 'hb2') { const d = sub[1] === 'm' ? 'm' : 'g'; return [HB2[d].full, HB2[d].idc]; }
    if (!sub[0] && r.year === 'hb2' && !r.mcq) return [HB2[hb2Div()].full, HB2[hb2Div()].idc];
    if (COLL_SUB[sub[0]]) return [sub[0]];
    return []; };
  const learnOf = s => (typeof s.learn === 'string' ? (SC.learn || {})[s.learn] : s.learn) || null;
  const byKey = key => { const [c, id] = String(key).split('|'); return SC.data[c] && SC.data[c].byId[id]; };
  const keyOf = s => s.coll + '|' + s.id;

  /* ---------- answer checking (typed one-word answers only) ---------- */
  // Only regular plurals. Removing every final s corrupts humerus, glans and psoas.
  const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').replace(/\b(the|a|an|of|its|is|are)\b/g, ' ')
    .replace(/\b(cell|gland|duct|fibre|fiber|vein|nerve|vessel|lobule|follicle|muscle|tendon|rib|layer|space|disc|disk|cusp|valve|ligament|cartilage|tubule|neuron|plate|tract|node|bone|joint|segment|root|horn|ring|border|canal|column|lobe|strand|cord|bundle|nodule|organ)s\b/g, '$1').replace(/ae/g, 'e').replace(/oe/g, 'e').replace(/(\w{3,})re\b/g, '$1er')
    .replace(/\s+/g, ' ').trim();
  function lev1(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0, e = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++e > 1) return false;
      if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
    }
    return e + (a.length - i) + (b.length - j) <= 1;
  }
  // 'close' means a possible spelling difference, not automatic credit.
  function check(q, input) {
    const full = s => norm(String(s || '').replace(/[()]/g, ' '));
    const v = full(input); if (!v) return false;
    const all = [q.answer].concat(q.accept || []);
    const ok = all.flatMap(a => [full(a), norm(a)]).filter(Boolean);
    if (ok.includes(v)) return 'exact';
    // a paired structure named without its side (mock): half a mark
    if (q.half && q.half.map(full).includes(v)) return 'half';
    return ok.some(a => a.length >= 8 && !/\d/.test(a + v) && lev1(a, v)) ? 'close' : false;
  }
  const credited = res => res === 'exact' || res === 'self';
  const typable = q => q.type === 'short';
  /* ---------- multiple-choice mode: options built from the answers of other stations of the same kind ---------- */
  // hand-written options (data/steeplechase/mcqopts.json), keyed by the answer text; the first one is right
  // Parentheses can identify a different organ, end of a bone or surface.
  const loadOpts = () => SC.opts ? Promise.resolve(SC.opts) : (SC.optsP = SC.optsP ||
    D.getJSON('data/steeplechase/mcqopts.json').then(o => (SC.opts = o), error => {
      SC.optsP = null;
      throw error;
    }));
  const choicesFor = q => q.opts || (SC.opts || {})[q.answer];
  const seeded = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296; };
  function optionsFor(s, q) { // the options for this question: a fresh order each session, kept while the session lasts; null if none were written
    const o = choicesFor(q); if (!o) return null;
    const R = SC.run || SC.last; if (R && !R.seed) R.seed = Math.random().toString(36).slice(2, 8); // set once per session, saved with it
    if (q.reverse) return q.display;
    const seed = (R && R.seed) || 'x';
    s._opts = s._opts && s._opts._seed === seed ? s._opts : { _seed: seed }; if (s._opts[q.k]) return s._opts[q.k];
    const rnd = seeded(seed + ':' + s.id + ':' + q.k), opts = o.slice();
    for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; }
    return (s._opts[q.k] = opts);
  }
  const rightOpt = q => (choicesFor(q) || [])[0];
  // coloured pins drawn over the photo for the current question (one stored photo serves every part)
  const PINC = { red: '#ef4444', green: '#22c55e', yellow: '#facc15', blue: '#3b82f6', purple: '#a855f7', orange: '#f97316' };
  // needle pins: a fine tip on the structure, a thin needle, and the coloured head out on clear space,
  // so the pin never hides what it points at. Heads go where they are furthest from the other pins and stay on the photo.
  // which pins to draw: the current MCQ's own pins if it has any, otherwise the station's pins
  function pinSource(s) {
    const q = SC.pinQ && SC.pinQ.key === keyOf(s) ? SC.pinQ.q : null;
    return q && q.pins && q.pins.length ? q : s.pins && s.pins.length ? s : null;
  }
  const overlay = (s, w, h) => { const ps = pinSource(s); return marksSvg(s, w, h) + (ps ? pinsSvg(ps, w, h) : ''); };
  function turnPin(g, deg) {
    const ls = g.querySelectorAll('line'), head = g.querySelector('.mhead'), hit = g.querySelector('.mhit'), tip = g.querySelector('.mtip'), t = g.querySelector('text');
    const svg = g.ownerSVGElement, vb = svg && svg.viewBox.baseVal, W = vb ? vb.width : 1e9, H = vb ? vb.height : 1e9, r = +head.getAttribute('r');
    const x = +tip.getAttribute('cx'), y = +tip.getAttribute('cy'), hx = +head.getAttribute('cx'), hy = +head.getAttribute('cy'), d = Math.hypot(hx - x, hy - y), a0 = Math.atan2(hy - y, hx - x);
    const put = a => { const nx = Math.min(W - r * 1.6, Math.max(r * 1.6, x + Math.cos(a) * d)), ny = Math.min(H - r * 1.6, Math.max(r * 1.6, y + Math.sin(a) * d));
      ls.forEach(l => { l.setAttribute('x2', nx); l.setAttribute('y2', ny); }); [head, hit].forEach(c => { c.setAttribute('cx', nx); c.setAttribute('cy', ny); });
      if (t) { t.setAttribute('x', nx); t.setAttribute('y', ny + r * .47); } };
    tip.classList.remove('pulse'); void tip.getBBox(); tip.classList.add('pulse');
    if (reduceMo()) return put(a0 + deg * Math.PI / 180);
    const t0 = performance.now(), dur = 350, step = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); put(a0 + e * deg * Math.PI / 180); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function pinsSvg(q, w, h) {
    const ps = (q && q.pins) || []; if (!ps.length) return '';
    const M = Math.max(w, h), r = M / 46, L = M * 0.12, tips = ps.map(p => [p.x * w, p.y * h]), heads = [];
    const out = ps.map((p, i) => {
      const [x, y] = tips[i], c = PINC[p.c] || p.c; let hx, hy;
      if (p.hx != null) { hx = p.hx * w; hy = p.hy * h; }
      else if (p.a != null) { const a = p.a * Math.PI / 180; hx = Math.min(w - r * 1.6, Math.max(r * 1.6, x + Math.cos(a) * L)); hy = Math.min(h - r * 1.6, Math.max(r * 1.6, y + Math.sin(a) * L)); }  // a direction set by the reviewer, in degrees (0 = right, 90 = down)
      else { let best = -1;
        for (let k = 0; k < 16; k++) { const a = -Math.PI / 2 + k * Math.PI / 8, cx = x + Math.cos(a) * L, cy = y + Math.sin(a) * L;
          if (cx < r * 1.6 || cy < r * 1.6 || cx > w - r * 1.6 || cy > h - r * 1.6) continue;
          const d = Math.min(...tips.filter((t, j) => j !== i).concat(heads).map(t => Math.hypot(t[0] - cx, t[1] - cy)).concat([M]));
          const sc = d - k * 0.001 * M; if (sc > best) { best = sc; hx = cx; hy = cy; } }
        if (hx == null) { hx = x; hy = Math.max(r * 2, y - L); } }
      heads.push([hx, hy]);
      // the student can swing a pin's head round its tip (tap the pin): the tip never moves
      const pk = p.x + ',' + p.y, turn = (SC.pinRot || {})[pk];
      if (turn) { const d = Math.hypot(hx - x, hy - y), a = Math.atan2(hy - y, hx - x) + turn * Math.PI / 180;
        hx = Math.min(w - r * 1.6, Math.max(r * 1.6, x + Math.cos(a) * d)); hy = Math.min(h - r * 1.6, Math.max(r * 1.6, y + Math.sin(a) * d)); }
      return '<g class="mpin" data-a="scpinrot" data-pk="' + pk + '" role="button" aria-label="Turn this pin to see where it points"><line x1="' + x + '" y1="' + y + '" x2="' + hx + '" y2="' + hy + '" stroke="rgba(0,0,0,.6)" stroke-width="' + r * .5 + '" stroke-linecap="round"/>' +
        '<line x1="' + x + '" y1="' + y + '" x2="' + hx + '" y2="' + hy + '" stroke="#fff" stroke-width="' + r * .24 + '" stroke-linecap="round"/>' +
        '<circle class="mtip" cx="' + x + '" cy="' + y + '" r="' + r * .26 + '" fill="#fff" stroke="#000" stroke-width="' + r * .1 + '"/>' +
        '<circle class="mhead" cx="' + hx + '" cy="' + hy + '" r="' + r + '" fill="' + c + '" stroke="#fff" stroke-width="' + r * .3 + '"/>' +
        '<circle class="mhit" cx="' + hx + '" cy="' + hy + '" r="' + r * 2.4 + '" fill="transparent"/>' +
        (p.letter ? '<text x="' + hx + '" y="' + (hy + r*.47) + '" text-anchor="middle" fill="white" font-weight="bold" font-size="' + r*1.4 + '">' + p.letter + '</text>' : '') + '</g>';
    });
    return out.join('');
  }
  // painted areas are drawn by the app as an outline with a faint tint, so the surface still shows through
  const MARKC = { red: '#ef4444', blue: '#3b82f6', green: '#22c55e', yellow: '#facc15', black: '#111' };
  function marksSvg(s, w, h) {
    const M = Math.max(w, h);
    return (s.marks || []).map(m => { const c = MARKC[m.c || 'red'] || m.c, sw = M / 260;
      const shape = m.t === 'ell' ? '<ellipse cx="' + m.p[0] * w + '" cy="' + m.p[1] * h + '" rx="' + m.p[2] * w + '" ry="' + m.p[3] * h + '"'
        : '<polygon points="' + m.p.map(([x, y]) => (x * w).toFixed(1) + ',' + (y * h).toFixed(1)).join(' ') + '"';
      return '<g class="mark">' + shape + ' fill="none" stroke="rgba(0,0,0,.6)" stroke-width="' + sw * 2.2 + '" stroke-linejoin="round"/>' +
        shape + ' fill="' + c + '" fill-opacity=".16" stroke="' + c + '" stroke-width="' + sw + '" stroke-linejoin="round"/></g>'; }).join('');
  }
  // an option that lists several pins ("A | B | C") shows each part beside its pin colour
  const optText = (q, x) => q.multi ? '<span class="mlist">' + String(x).split(' | ').map((t, i) => '<span><i style="background:' + (PINC[q.multi[i]] || q.multi[i]) + '"></i>' + esc(t) + '</span>').join('') + '</span>' : esc(x);
  const mcqMode = R => R.settings.answer === 'mcq';
  const mcqable = (s, q) => typable(q) && !q.nomcq && !!optionsFor(s, q);

  /* ---------- run state ---------- */
  function canStart() {
    return !store.get(SAVE, null) || window.confirm('Replace your unfinished steeplechase? Cancel to keep it and resume from the dashboard.');
  }
  function newRun(r, scope, id, st) {
    let list;
    if (r.sc[0] === 'deck') list = D.shuffle(deckKeys(id).map(byKey).filter(Boolean));
    else {
      const d = SC.data[r.sc[0]];
      list = kindFilter(d.stations.filter(s => inScope(s, scope, id)), st.kind);
      if (r.sc[0] === 'mock') list = mockPick(list, st.mockWhich);
      list = scope !== 'set' || r.sc[0] === 'theory' || r.sc[0] === 'mock' ? D.shuffle(list) : list.sort((a, b) => (a.order || 0) - (b.order || 0));
    }
    if (st.answer === 'mcq') list = list.filter(s => s.image && mqList(s).length);
    if (st.count !== 'all') list = list.slice(0, +st.count);
    const d = SC.data[r.sc[0]] || {};
    const title = r.sc[0] === 'deck' ? 'Review' : scopeTitle(d, scope, id);
    return { v: 2, route: { year: r.year, sem: r.sem, course: r.course }, coll: r.sc[0], label: title || id, settings: st,
      keys: list.map(keyOf), idx: 0, typed: {}, shown: {}, qshown: {}, rating: {}, requeued: {}, left: null, started: Date.now() };
  }
  // stations with a specimen photo and stations without one are kept apart unless the student asks for both
  const kindFilter = (list, kind) => { const img = list.filter(s => s.image), txt = list.filter(s => !s.image);
    if (!img.length || !txt.length) return list; return kind === 'text' ? txt : kind === 'all' ? list : img; };
  const each = R => R.settings.show !== 'all' && !exam(R);
  const save = () => { const R = SC.run; if (R && !R.reviewOne) store.set(SAVE, R); else if (!R) store.del(SAVE); };
  const cur = () => byKey(SC.run.keys[SC.run.idx]);
  const exam = R => R.settings.mode === 'exam';
  const timed = R => exam(R) || R.settings.timer !== 'off';
  const secs = R => Math.round(60 * (R.settings.timer === 'custom' ? +R.settings.timerMin || 2 : R.settings.timer === 'off' ? 2 : +R.settings.timer));
  function suggest(s, R) { // pre-selected rating in Type mode, from the auto-checked answers
    const qs = s.questions.filter(typable); if (!qs.length || (R.settings.answer !== 'type' && !mcqMode(R))) return null;
    const res = q => (R.typed[keyOf(s) + ':' + q.k] || {}).res, right = qs.reduce((a, q) => a + (credited(res(q)) ? 1 : res(q) === 'half' ? 0.5 : 0), 0);
    return right === qs.length ? 'got' : right ? 'partly' : 'dk';
  }
  // typed answers on every part: the app marks the station, so there is nothing to rate by hand
  const autoMarked = (s, R) => !!s && R.settings.answer === 'type' && !mcqMode(R) && s.questions.length > 0 && s.questions.every(typable);
  function rate(key, val) {
    const R = SC.run, previous = R.rating[key]; R.rating[key] = val;
    // a station you didn't know comes back once at the end of this session
    if (val === 'dk' && !R.requeued[key] && !exam(R) && !R.reviewing && !mcqMode(R)) { R.requeued[key] = 1; R.keys.push(key); }
    if (/^(mastery|mock)\|/.test(key)) return; // label-every-part sets are MCQ-only, so they stay out of the flashcard deck
    const dk = deck(), old = dk[key] || {}, now = Date.now(), day = 864e5;
    // A same-session retry or review must not advance the spaced schedule twice.
    if (previous && (previous === val || val === 'got')) return;
    const mastered = store.get(MASTERED, {});
    if (mastered[key]) { delete mastered[key]; store.set(MASTERED, mastered); }
    if (val === 'got') {
      const streak = (old.streak || 0) + 1;
      if (streak > GOT_DAYS.length) { delete dk[key]; const m = store.get(MASTERED, {}); m[key] = now; store.set(MASTERED, m); }
      else dk[key] = { r: val, due: now + GOT_DAYS[streak - 1] * day, n: (old.n || 0) + 1, streak };
    } else dk[key] = { r: val, due: now + (val === 'dk' ? day : 2 * day), n: (old.n || 0) + 1, streak: 0 };
    store.set(DECK, dk);
  }

  /* ---------- timer ---------- */
  function stopTimer() { clearInterval(SC.timer); SC.timer = 0; }
  function startTimer() {
    stopTimer(); const R = SC.run;
    if (R && R.minutes && mcqMode(R)) {
      if (!R.until) { R.until = Date.now() + R.minutes * 60000; save(); }
      const tick = () => {
        const left = Math.max(0, Math.ceil((R.until - Date.now()) / 1000));
        const el = document.getElementById('scquick');
        if (el) el.textContent = D.fmtTime(left);
        if (!left) {
          stopTimer();
          document.querySelectorAll('.sczoom,.scexitov,.screpov').forEach(el => el.remove());
          mqFinish();
        }
      };
      SC.timer = setInterval(tick, 1000); tick(); return;
    }
    if (!R || !timed(R) || R.shown[R.idx]) return;
    if (R.left == null) R.left = secs(R);
    if (exam(R) && R.deadline && Date.now() >= R.deadline) {
      const step = 1 + Math.floor((Date.now() - R.deadline) / (secs(R)*1000));
      return go(step, R.deadline + step*secs(R)*1000);
    }
    if (!R.deadline) { R.deadline = Date.now() + R.left * 1000; save(); }
    SC.timer = setInterval(() => {
      R.left = Math.max(0, Math.ceil((R.deadline - Date.now()) / 1000)); const el = document.getElementById('sctime');
      if (el) { el.textContent = D.fmtTime(Math.max(0, R.left)); el.classList.toggle('low', R.left <= 15); }
      if (R.left % 5 === 0) save();
      if (R.left <= 0) { stopTimer(); commitTyped();
        document.querySelectorAll('.sczoom,.scexitov,.screpov').forEach(el => el.remove());
        if (exam(R)) { D.toast(R.idx < R.keys.length - 1 ? 'Time! Next station' : 'Time! Finished'); const step = 1 + Math.floor((Date.now()-R.deadline)/(secs(R)*1000));
          go(step, R.deadline + step*secs(R)*1000); } else reveal(); }
    }, 1000);
  }
  function go(step, deadline = null) {
    const R = SC.run; commitTyped();
    if (R.idx + step >= R.keys.length) return finish();
    R.idx = Math.max(0, R.idx + step); R.left = deadline ? Math.ceil((deadline-Date.now())/1000) : null; R.deadline = deadline; save(); D.render(); window.scrollTo(0, 0);
  }
  function markTyped(k, s) { s.questions.filter(typable).forEach(q => { const t = SC.run.typed[k + ':' + q.k]; if (t && t.res !== 'self' && !t.mcq) t.res = check(q, t.text); }); }
  function reveal() {
    const R = SC.run, s = cur(); commitTyped(); stopTimer();
    markTyped(keyOf(s), s); R.shown[R.idx] = true;
    if (autoMarked(s, R) && !exam(R) && !R.reviewing) rate(keyOf(s), suggest(s, R)); // practice: marked now, so a miss comes back at the end as before
    save(); keepScroll(D.render);
  }
  const keepScroll = f => { const y = window.scrollY; f(); window.scrollTo(0, y); };
  function revealOne(k) { // one part (a, b, c...) at a time; once every part is open, the station counts as answered
    const R = SC.run, s = cur(); commitTyped(); R.qshown = R.qshown || {};
    const t = R.typed[keyOf(s) + ':' + k], q = s.questions.find(x => x.k === k);
    if (t && t.res !== 'self' && !t.mcq && q && typable(q)) t.res = check(q, t.text);
    R.qshown[R.idx + ':' + k] = true;
    if (s.questions.every(x => R.qshown[R.idx + ':' + x.k])) return reveal();
    save(); keepScroll(D.render);
  }
  function finish() {
    const R = SC.run; stopTimer(); commitTyped();
    if (R.reviewOne) { SC.last = Object.assign(SC.last || {}, { rating: R.rating }); recount(SC.last); SC.run = null; store.del(SAVE); D.go('#/sc/results'); return; }
    if (exam(R) && !R.reviewing) { // exam: go back through every station to see answers and rate
      R.reviewing = true; R.idx = 0; R.keys.forEach((k, i) => { markTyped(k, byKey(k)); R.shown[i] = true; });
      save(); D.render(); window.scrollTo(0, 0); return;
    }
    if (!R.mqScore) R.keys.forEach((k, i) => { const st = byKey(k); if (R.shown[i] && autoMarked(st, R)) { markTyped(k, st); R.requeued[k] = 1; rate(k, suggest(st, R)); } });
    if (!R.mqScore) [...new Set(R.keys)].forEach(k => { const v = rateOf(R.rating[k]); markMock(k, v === 'got' ? 'got' : v ? 'miss' : 'seen'); markHb2(k, v === 'got' ? 'got' : v ? 'miss' : 'seen'); });
    if (!R.mqScore) [...new Set(R.keys)].forEach(k => { const st = byKey(k); if (st && isHb2(k)) st.questions.forEach(q => { const t = R.typed[k + ':' + q.k]; if (t && t.res !== undefined && typable(q) && R.settings.answer === 'type') recordHb2(st, q, credited(t.res)); }); });
    SC.last = R; SC.run = null; store.del(SAVE);
    const c = { dk: 0, partly: 0, got: 0 }; Object.values(R.rating).forEach(v => c[rateOf(v)]++);
    const n = new Set(R.keys).size, pct = R.mqScore ? Math.round(100 * R.mqScore[0] / R.mqScore[1]) : n ? Math.round(c.got / n * 100) : 0, ck = R.route.year + '/' + R.route.course;
    const hist = store.get('dq.sc.hist.' + ck, []); hist.unshift({ pct, label: R.label, coll: R.coll, n, at: Date.now() }); store.set('dq.sc.hist.' + ck, hist.slice(0, 20));
    R.counts = c; R.pct = pct; D.go('#/sc/results');
  }
  function recount(L) { const c = { dk: 0, partly: 0, got: 0 }; Object.values(L.rating).forEach(v => c[rateOf(v)]++); L.counts = c; L.pct = Math.round(100 * c.got / new Set(L.keys).size); }
  function commitTyped() {
    const R = SC.run; if (!R) return;
    document.querySelectorAll('.scin').forEach(inp => { const k = inp.dataset.key, prev = R.typed[k] || {}; if (prev.text !== inp.value) R.typed[k] = { text: inp.value }; });
  }

  // Inputs can be lost before a navigation event on a suspended phone.
  if (typeof document !== 'undefined') {
    document.addEventListener('input', e => {
      if (SC.run && e.target.matches('input.scin')) { commitTyped(); save(); }
    });
  }

  /* ---------- image stage ---------- */
  function pointersSvg(s, w, h) {
    const r = Math.max(w, h) / 60;
    return (s.pointers || []).map(p => {
      const x = p.x * w, y = p.y * h, lx = (p.lx != null ? p.lx : Math.min(.95, p.x + .08)) * w, ly = (p.ly != null ? p.ly : Math.max(.05, p.y - .08)) * h;
      return '<g class="scp"><line x1="' + lx + '" y1="' + ly + '" x2="' + x + '" y2="' + y + '" stroke-width="' + r / 4 + '"/><circle cx="' + x + '" cy="' + y + '" r="' + r / 3.2 + '"/>' +
        '<circle class="lab" cx="' + lx + '" cy="' + ly + '" r="' + r + '" stroke-width="' + r / 6 + '"/><text x="' + lx + '" y="' + ly + '" font-size="' + r * 1.15 + '">' + esc(p.l) + '</text></g>';
    }).join('');
  }
  function figure(s, big) {
    const im = s.image; if (!im) return '';
    // "Plain photo" is for a quick look at one photo: a new photo always shows its pins and marks again
    if (SC.noMarks && SC.noMarksKey !== keyOf(s)) { SC.noMarks = false; document.body.classList.remove('nomarks'); }
    const w = im.w, h = im.h, r = Math.max(w, h) / 60, pq = overlay(s, w, h);
    const pts = pq + pointersSvg(s, w, h);
    const srcset = im.src2x && navigator.onLine !== false && !navigator.connection?.saveData ? ' srcset="' + esc(im.src) + ' ' + w + 'w, ' + esc(im.src2x) + ' ' + (im.w2x || w * 2) + 'w" sizes="(min-width: 900px) 58vw, 100vw"' : '';
    const pic = '<div class="scpic" style="aspect-ratio:' + w + '/' + h + (big ? '' : ';width:min(100%,calc(75% * ' + (w / h).toFixed(4) + '))') + '"><img src="' + esc(im.src) + '"' + srcset + ' width="' + w + '" height="' + h + '" alt="' + esc(im.alt || 'Photomicrograph') + '" decoding="async" onload="this.parentNode.classList.add(\'ok\')" onerror="if(!this.dataset.retried){this.dataset.retried=1;this.removeAttribute(\'srcset\');this.src=this.src.split(\'?\')[0]+\'?r=\'+Date.now()}else this.parentNode.classList.add(\'err\')"><span class="imgload" aria-hidden="true"><span class="spin"></span></span><button class="imgerr" data-a="scimgretry">Image didn\'t load. Tap to retry</button><svg viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">' + pts + '</svg></div>';
    // Photo credits are not shown during a quiz (they can give the answer away); they are listed on credits.html, linked from the home page.
    const cr = '';
    if (big) return '<div class="scfig big">' + pic + cr + '</div>';
    // fixed-shape stage: every image, whatever its shape, sits centred on the same dark stage
    // only the Zoom button enlarges: a tap on the photo (or a near miss on a pin) does nothing
    return '<div class="scstage">' + pic + '<button class="zhint" data-a="sczoom" aria-label="Enlarge image">' + I.search + 'Zoom</button>' +
      (s.marks && s.marks.length || pinSource(s) || (s.pointers || []).length ? '<button class="markbtn" data-a="scmarks" data-key="' + esc(keyOf(s)) + '" aria-pressed="' + !!SC.noMarks + '">' + (SC.noMarks ? 'Show marks' : 'Plain photo') + '</button>' : '') + '</div>' + (pinSource(s) ? '<p class="pinhint">Not sure where a pin points? Tap it to turn it round its tip.</p>' : '') + cr;
  }
  // a clear photomicrograph of the same specimen, from our Originals, linked through the shared Learn more topic
  function clearOf(s) {
    if (!s || s.coll !== 'past' || !s.learn || !SC.data.originals) return null;
    return SC.data.originals.stations.find(o => o.image && o.learn === s.learn) || null;
  }
  function prefetch() { if (navigator.connection?.saveData || !navigator.onLine) return; const R = SC.run, n = byKey(R.keys[R.idx + 1] || ''); if (n && n.image) { const i = new Image(); i.decoding = 'async'; i.src = (n.image.src2x && innerWidth * (devicePixelRatio || 1) > n.image.w) ? n.image.src2x : n.image.src; } }

  /* ---------- station views ---------- */
  // a station note (e.g. "part (ii) was left out") is small print; a theory station's description is the station itself
  // part labels shown in order: if a part was dropped (i, iii), show i, ii so nothing looks missing
  const ROM = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x'];
  function shownK(s) {
    if (s._k) return s._k;
    const ks = s.questions.map(q => String(q.k)), style = ks.every(k => ROM.includes(k)) ? 'r' : ks.every(k => /^[a-z]$/.test(k)) ? 'a' : ks.every(k => /^[A-Z]$/.test(k)) ? 'A' : ks.every(k => /^\d+$/.test(k)) ? '1' : '';
    const seq = i => style === 'r' ? ROM[i] : style === 'a' ? String.fromCharCode(97 + i) : style === 'A' ? String.fromCharCode(65 + i) : String(i + 1);
    const gap = style && ks.some((k, i) => k !== seq(i));
    const refers = s.questions.some(q => /\babove\b|\blabell?ed\b/i.test(q.text)); // "labelled iv" names the label on the photo, so keep it
    s._k = {}; ks.forEach((k, i) => { s._k[k] = gap && !refers ? seq(i) : k; });
    return s._k;
  }
  const tagOf = s => s.tag ? '<p class="sctag ' + (/^Past/.test(s.tag) ? 'past' : 'orig') + '">' + esc(s.tag) + '</p>' : '';
  const lead = s => tagOf(s) + (s.lead ? (s.image ? '<p class="scnote">' + esc(s.lead) + '</p>' : '<p class="sclead">' + esc(s.lead) + '</p>') : '');
  const layout = (s, side) => s.image ? '<div class="scgrid"><div class="scleft">' + figure(s) + '</div><div class="scright">' + side + '</div></div>' : '<div class="sctext">' + side + '</div>';
  const qOpen = (R, q) => R.shown[R.idx] || (R.qshown && R.qshown[R.idx + ':' + q.k]);
  // the answer to one part, shown under its question
  function answerHtml(s, R, q) {
    const k = keyOf(s), t = R.typed[k + ':' + q.k];
    let mine = '';
    if (R.settings.answer === 'type' && typable(q)) {
      const res = t && t.res, txt = t && t.text;
      mine = '<p class="mine ' + (credited(res) ? 'good' : 'bad') + '">' + (credited(res) ? I.check : I.x) + '<span>' + (txt ? esc(txt) : '<i>No answer typed</i>') + '</span>' + (res === 'half' ? '<small>' + (/ muscle$/i.test(q.answer) && !/\bmuscles?\b/i.test(txt) ? 'The word "muscle" is missing' : 'Side missing') + ': half mark. The answer is ' + esc(q.answer) + '</small>' : '') + (res === 'close' ? '<small>' + (s.coll === 'mock' ? 'Misspelt: spelling counts at the steeplechase' : 'Possible spelling difference — compare with the key') + '</small>' : '') +
        (!credited(res) && txt && !(s.coll === 'mock' && (res === 'close' || res === 'half')) ? '<button class="linkbtn" data-a="sccount" data-key="' + esc(k + ':' + q.k) + '">Means the same? Count it</button>' : '') + '</p>';
    }
    const many = q.type === 'points' && q.points && q.points.length, need = q.need || 0, split = many && q.ranked && need && need < q.points.length;
    const li = arr => '<ul class="pts">' + arr.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>';
    const body = split ? '<p class="ptsh">Key features</p>' + li(q.points.slice(0, need)) + '<p class="ptsh sub">Also accepted</p>' + li(q.points.slice(need)) + '<small class="any">Any ' + need + ' of these</small>'
      : many ? li(q.points) + (need && need < q.points.length ? '<small class="any">Any ' + need + ' of these</small>' : '')
      : '<p class="ans">' + esc(q.answer || '') + '</p>';
    return '<div class="sca">' + mine + body + (q.explain ? '<details><summary>Why?</summary><p>' + esc(q.explain) + '</p></details>' : '') + '</div>';
  }
  // one list of parts: each part shows its question, then its answer once opened
  function partsHtml(s, R) {
    const k = keyOf(s), typeMode = R.settings.answer === 'type', hideBtns = exam(R) && !R.reviewing;
    return '<ol class="scqs">' + s.questions.map(q => {
      const open = qOpen(R, q);
      return '<li' + (open ? ' class="open"' : '') + '><span class="qk">' + esc(shownK(s)[q.k]) + '.</span><div><p class="qt">' + esc(q.text) + '</p>' +
        (open ? answerHtml(s, R, q)
          : (typeMode && typable(q) ? '<input class="scin" data-key="' + esc(k + ':' + q.k) + '" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" placeholder="Type your answer" value="' + esc((R.typed[k + ':' + q.k] || {}).text || '') + '">' : '') +
            (hideBtns ? '' : '<button class="btn small ghost qshow" data-a="scq" data-k="' + esc(q.k) + '">' + (typeMode && typable(q) ? 'Check' : 'Show answer') + '</button>')) +
        '</div></li>'; }).join('') + '</ol>';
  }
  function stationSide(s, R) {
    const k = keyOf(s), shown = !!R.shown[R.idx];
    const cl = clearOf(s) && (!exam(R) || R.reviewing) ? '<button class="linkbtn clearbtn" data-a="scclear">' + I.search + 'See a clear photo of this specimen</button>' : '';
    let tail = '';
    if (shown) {
      const sug = suggest(s, R), curR = rateOf(R.rating[k]);
      if (autoMarked(s, R)) { const qs = s.questions, got = qs.reduce((a, q) => { const t = R.typed[k + ':' + q.k] || {}; return a + (credited(t.res) ? 1 : t.res === 'half' ? 0.5 : 0); }, 0);
        tail = '<div class="ratebox marked"><p class="rq">Marked: ' + (String(Math.floor(got)).replace(/^0$/, got % 1 ? '' : '0') + (got % 1 ? '½' : '')) + ' of ' + qs.length + '</p><p class="rnote">' + (got === qs.length ? 'All right.' : 'Anything not fully right comes back under Redo misses' + (s.coll === 'mock' ? '' : ' and in your Review list') + '.') + '</p></div>'; }
      else tail = '<div class="ratebox"><p class="rq">How did you do?</p><div class="rate">' + RATE.map(([v, t, c], i) => '<button class="rb ' + c + (curR === v ? ' on' : !curR && sug === v ? ' sug' : '') + '" data-a="scrate" data-v="' + v + '"><kbd class="kn">' + (i + 1) + '</kbd>' + t + '</button>').join('') + '</div>' +
        '<p class="rnote">' + (curR ? 'Saved: ' + RATE.find(x => x[0] === curR)[1].toLowerCase() + ', ' + RATE_NOTE[curR] + '.' : 'Your answer decides when this station comes back for review.') + '</p></div>';
      tail += (s.mcq && s.mcq.length && !exam(R) ? mcqBlock(s, R) : '') +
        '<div class="scmore">' + (s.learn || s.questions.some(q => q.explain) ? '<button class="linkbtn" data-a="sclearn">' + I.book + 'Learn more</button>' : '<span></span>') +
        '<button class="linkbtn" data-a="screport" data-key="' + esc(k) + '">🚩 Report a problem</button></div>';
    } else if (!exam(R) && !R.reviewing && !Object.keys(R.shown).length) tail = '<p class="hint">' + (R.settings.answer === 'type' && s.questions.some(typable) ? 'Type the short answers, answer the rest in your head, then check.' : 'Answer in your head or on paper first, then open the answers.') + '</p>';
    return lead(s) + cl + partsHtml(s, R) + tail;
  }
  function runTop(R) {
    const n = R.keys.length, extra = n - R.keys.filter((k, i) => R.keys.indexOf(k) === i).length, shown = !!R.shown[R.idx], free = !exam(R) || R.reviewing;
    const right = timed(R) && !shown && !R.reviewing ? '<span class="sctime" id="sctime">' + D.fmtTime(R.left != null ? R.left : secs(R)) + '</span>' : '';
    return '<div class="mqtop"><div class="qbar"><button class="iconbtn" data-a="scexit" aria-label="Exit">' + I.x + '</button><div class="pos">' + (R.reviewing ? 'Review · ' : '') + 'Station ' + (R.idx + 1) + ' of ' + n + '</div>' + right +
      (free ? '<button class="iconbtn" data-a="scgrid" aria-label="All stations">' + I.grid + '</button>' : '') + '</div>' +
      '<div class="progress" aria-hidden="true"><div style="width:' + Math.round((R.idx + 1) / n * 100) + '%"></div></div>' +
      '<p class="mqsub">' + esc(R.label) + (extra && !R.reviewing ? ' · ' + extra + ' coming back to repeat' : '') + (exam(R) && !R.reviewing ? ' · exam mode' : '') + '</p></div>';
  }
  function runNav(R) {
    const s = cur(), shown = !!R.shown[R.idx], last = R.idx === R.keys.length - 1, free = !exam(R) || R.reviewing;
    const prev = free ? '<button class="btn" data-a="scprev"' + (R.idx === 0 ? ' aria-disabled="true"' : '') + '><span class="bi">' + I.arrowL + '</span> Previous</button>' : '';
    if (R.reviewOne) return '<div class="qnav three scnav2"><button class="btn icon" data-a="scprev"' + (R.idx === 0 ? ' aria-disabled="true"' : '') + ' aria-label="Previous station">' + I.arrowL + '</button><button class="btn primary" data-a="scbackres">Back to results</button><button class="btn icon" data-a="scnext"' + (last ? ' aria-disabled="true"' : '') + ' aria-label="Next station">' + I.arrowR + '</button></div>';
    let main;
    if (exam(R) && !R.reviewing) main = '<button class="btn primary" data-a="scnext">' + (last ? 'Finish' : 'Next station <span class="bi">' + I.arrowR + '</span>') + '</button>';
    else if (!shown) main = '<button class="btn primary" data-a="screveal">' + (R.settings.answer === 'type' && s.questions.some(typable) ? 'Check answers' : s.questions.length > 1 ? 'Show answers' : 'Show answer') + '</button>';
    else main = '<button class="btn' + (R.rating[R.keys[R.idx]] || autoMarked(s, R) ? ' primary' : '') + '" data-a="scnext">' + (last ? 'Finish' : 'Next station <span class="bi">' + I.arrowR + '</span>') + '</button>';
    return '<div class="qnav scnav2">' + prev + main + '</div>';
  }
  function runGrid() {
    const R = SC.run;
    sheet('overlay scexitov', 'All stations', '<div class="sheet mqsheet" data-stop="1"><h3>Stations</h3><div class="grid">' + R.keys.map((k, i) => { const r = rateOf(R.rating[k]);
      return '<button class="dot' + (r === 'got' ? ' okd' : r === 'dk' ? ' nod' : r === 'partly' ? ' ptd' : R.shown[i] ? ' done' : '') + (i === R.idx ? ' cur' : '') + '" data-a="scjump" data-i="' + i + '" aria-label="Station ' + (i + 1) + '">' + (i + 1) + '</button>'; }).join('') + '</div>' +
      '<p class="legend"><span><i style="background:var(--good-bg);border:1px solid var(--good)"></i>Knew it</span><span><i style="background:rgba(211,154,28,.18);border:1px solid #d39a1c"></i>Partly</span><span><i style="background:var(--bad-bg);border:1px solid var(--bad)"></i>Didn\'t know</span><span><i style="background:transparent;border:1px solid var(--edge2)"></i>Not yet</span></p><div class="acts"><button class="btn" data-close>Close</button></div></div>');
  }
  function mcqBlock(s, R) {
    if (R.mcqOpen !== keyOf(s)) return '<button class="btn small ghost" data-a="scmcq">' + I.spark + 'Practise this slide (' + s.mcq.length + ' MCQ' + (s.mcq.length === 1 ? '' : 's') + ')</button>';
    return '<div class="scmcq">' + s.mcq.map((q, qi) => {
      const pick = (R.mcqAns || {})[keyOf(s) + ':' + qi];
      return '<div class="mq"><p class="qt">' + esc(q.stem) + '</p>' + q.options.map(o => '<button class="opt' + (pick ? (o.k === q.answer ? ' right' : o.k === pick ? ' wrong' : '') : '') + '" data-a="scmcqpick" data-q="' + qi + '" data-k="' + esc(o.k) + '"' + (pick ? ' disabled' : '') + '><b>' + esc(o.k) + '</b><span>' + esc(o.t) + '</span></button>').join('') +
        (pick ? '<div class="acard">' + (pick !== q.answer && q.notes && q.notes[pick] ? '<p><b>Your pick:</b> ' + esc(q.notes[pick]) + '</p>' : '') + '<p><b>Answer ' + esc(q.answer) + ':</b> ' + esc(q.why || '') + '</p></div>' : '') + '</div>';
    }).join('') + '</div>';
  }
  /* ---------- multiple-choice run: works like the quiz area. One question at a time; the image stays put while its questions last ---------- */
  const STRUCTURES = 'dq.sc.structures.v1';
  const recallHidden = R => R.recall && R.openPos !== R.pos;
  const identification = q => /^p[0-9]+$/.test(q.k) && q.pins?.length === 1 && !q.multi;
  const structureName = q => q.about || (identification(q) ? q.answer : '');
  function recordStructure(s, q, ok) {
    const name = structureName(q);
    if (!name || s.coll !== 'mastery') return;
    const scores = store.get(STRUCTURES, {}), key = name.toLowerCase();
    const entry = scores[key] || { name, attempts: 0, right: 0, streak: 0 };
    entry.attempts++;
    if (ok) entry.right++;
    entry.streak = ok ? entry.streak + 1 : 0;
    scores[key] = entry;
    store.set(STRUCTURES, scores);
  }
  function drillParts(s, mode, scores) {
    if (mode === 'compare') return s.questions.filter(q => q.multi);
    const parts = s.questions.filter(identification);
    if (mode === 'weak') return parts.filter(q => {
      const value = scores[q.answer.toLowerCase()];
      return value && value.right < value.attempts && value.streak < 2;
    });
    return parts.length >= 2 ? parts : [];
  }
  // Use the existing coordinates. Grade the selected marker, never a guessed pixel radius.
  function locate(s, q, seed) {
    const rnd = seeded(seed + s.id + q.k);
    const mix = list => list.map(item => [rnd(), item]).sort((a,b) => a[0]-b[0]).map(pair => pair[1]);
    const others = mix(s.questions.filter(p => identification(p) && p !== q && p.answer !== q.answer));
    const choices = mix([q, ...others.slice(0, 3)]);
    const display = choices.map((_, i) => 'Pin ' + LET[i]);
    const answer = display[choices.indexOf(q)];
    return { ...q, reverse: true, display, about: q.answer, text: 'Locate the named structure: ' + q.answer,
      pins: choices.map((part,i) => ({ ...part.pins[0], c: '#103c72', letter: LET[i] })),
      answer, opts: [answer], explain: q.explain + ' ' + choices.map((part,i) => LET[i] + ' · ' + part.answer).join(' / ') };
  }
  const mqList = s => s.questions.filter(q => mcqable(s, q));
  const LET = 'ABCDEF', snd = k => D.snd && D.snd.play(k);
  function mqFlat(R) { // every question of the session, in order: [station index, part]
    if (R.flat && !R.flatOk) { R.flat = R.flat.filter(f => { const s = byKey(R.keys[f[0]]); return s && s.questions.some(x => x.k === f[1]); }); R.flatOk = true; if (!R.flat.length) R.flat = null; }
    if (!R.flat) { R.flat = []; R.keys.forEach((key, i) => { const s = byKey(key); if (s) mqList(s).filter(q => !R.only || (R.only[key] || []).indexOf(q.k) >= 0).forEach(q => R.flat.push([i, q.k])); }); R.pos = R.pos || 0; }
    R.flags = R.flags || {};
    return R.flat;
  }
  const mqCur = R => { const f = mqFlat(R)[R.pos] || R.flat[0]; R.idx = f[0]; const s = byKey(R.keys[f[0]]), q = s.questions.find(x => x.k === f[1]); const active = R.drill === 'locate' ? locate(s, q, R.seed) : q;
    SC.pinQ = { key: keyOf(s), q: active }; return { s, q: active }; };
  const mqT = (R, i) => { const f = R.flat[i]; return R.typed[R.keys[f[0]] + ':' + f[1]]; };
  function mqTop(R) {
    const n = mqFlat(R).length, f = R.flat[R.pos], first = R.flat.findIndex(x => x[0] === f[0]), inImg = R.flat.filter(x => x[0] === f[0]).length;
    const streak = R.streak >= 3 ? '<span class="streak" aria-live="polite">🔥 ' + R.streak + ' in a row</span>' : '';
    return '<div class="mqtop"><div class="qbar"><button class="iconbtn" data-a="scexit" aria-label="Exit">' + I.x + '</button><div class="pos">' + (R.pos + 1) + ' of ' + n + '</div>' + streak +
      (D.snd ? '<button class="iconbtn" data-a="scsound" aria-pressed="' + D.snd.on() + '" aria-label="' + (D.snd.on() ? 'Turn sound off' : 'Turn sound on') + '">' + (D.snd.on() ? I.soundOn : I.soundOff) + '</button>' : '') +
      '<button class="iconbtn" data-a="scmqgrid" aria-label="Question navigator">' + I.grid + '</button><button class="iconbtn flagbtn" data-a="scmqflag" aria-pressed="' + !!R.flags[R.pos] + '" aria-label="' + (R.flags[R.pos] ? 'Remove flag' : 'Flag for review') + '">' + I.star + '</button></div>' +
      '<div class="progress" aria-hidden="true"><div style="width:' + Math.round((R.pos + 1) / n * 100) + '%"></div></div>' +
      '<p class="mqsub">' + (R.minutes ? '<b id="scquick">' + D.fmtTime(Math.max(0,Math.ceil((R.until-Date.now())/1000) || R.minutes*60)) + '</b> · ' : '') + 'Image ' + (f[0] + 1) + ' of ' + R.keys.length + (inImg > 1 ? ' · question ' + (R.pos - first + 1) + ' of ' + inImg + ' on this image' : '') + '</p></div>';
  }
  function mqPane(R) {
    const { s, q } = mqCur(R), t = mqT(R, R.pos), right = rightOpt(q);
    const opts = !t && recallHidden(R)
      ? '<button class="btn primary" data-a="scoptions">Show options</button>'
      : optionsFor(s, q).map((x, j) => t
      ? '<div class="opt' + (x === right ? ' right' : x === t.text ? ' wrong' : '') + '"><b>' + LET[j] + '</b><span>' + optText(q, x) + '</span>' + (x === right ? I.check : x === t.text ? I.x : '') + '</div>'
      : '<button class="opt" data-a="scpick" data-k="' + esc(q.k) + '" data-i="' + j + '"><b>' + LET[j] + '</b><span>' + optText(q, x) + '</span></button>').join('');
    const fb = t ? '<div class="mqfb ' + (t.res ? 'good' : 'bad') + '" aria-live="polite"><b>' + (t.res ? 'Correct.' : q.multi ? 'Not quite. The right list is marked in green.' : 'Not quite. The answer is ' + esc(right) + '.') + '</b>' +
      (!q.multi && norm(right) !== norm(q.answer) ? '<p>Full answer: ' + esc(q.answer) + '</p>' : '') + (q.explain ? '<p>' + esc(q.explain) + '</p>' : '') + '</div>' : '';
    const contrast = t && !t.res && !q.multi && !q.reverse && s.coll === 'mastery'
      ? s.questions.find(part => identification(part) && part.answer === t.text) : null;
    const firstOfImg = R.flat.findIndex(x => x[0] === R.flat[R.pos][0]) === R.pos;
    return (s.view ? '<p class="mqview">' + esc(s.view) + '</p>' : firstOfImg ? lead(s) : '') + (q.about && !q.reverse ? '<p class="mqabout"><i style="background:' + PINC.red + '"></i>Red pin: ' + esc(q.about) + '</p>' : '') + '<p class="mqq">' + esc(q.text) + '</p><div class="scopts' + (t ? ' done' : '') + '" role="group" aria-label="Options">' + opts + '</div>' + fb +
      (contrast ? '<p class="mqfb"><b>Compare with ' + esc(contrast.answer) + '</b> ' + esc(contrast.explain) + '</p>' : '') + reportLink(s, q);
  }
  function mqNav(R) {
    const last = R.pos === R.flat.length - 1, t = mqT(R, R.pos), nextImg = !last && R.flat[R.pos + 1][0] !== R.flat[R.pos][0];
    return '<div class="qnav mqnav"><button class="btn" data-a="scmqprev"' + (R.pos === 0 ? ' aria-disabled="true"' : '') + ' aria-label="Previous question"><span class="bi">' + I.arrowL + '</span> Previous</button>' +
      '<button class="btn' + (t || last ? ' primary' : '') + '" data-a="scmqnext">' + (last ? 'Finish' : (nextImg ? 'Next image' : 'Next') + ' <span class="bi">' + I.arrowR + '</span>') + '</button></div>';
  }
  function vRunMcq() {
    const R = SC.run, { s, q } = mqCur(R);
    const kbd = '<p class="kbd sckbd" aria-hidden="true"><kbd>A</kbd>–<kbd>' + LET[optionsFor(s, q).length-1] + '</kbd> choose · <kbd>Enter</kbd> next · <kbd>←</kbd><kbd>→</kbd> move · <kbd>Z</kbd> zoom</p>';
    return '<div class="wrap scwrap mqrun" id="main" data-st="' + esc(keyOf(s)) + '">' + mqTop(R) + '<div class="scgrid"><div class="scleft">' + figure(s) + '</div><div class="scright">' + mqPane(R) + '</div></div>' + mqNav(R) + kbd + '</div>';
  }
  function mqShow() { // same image: change only the question area; new image: redraw the page
    const R = SC.run, { s } = mqCur(R), w = document.querySelector('.mqrun');
    save();
    if (!w || w.dataset.st !== keyOf(s)) { D.render(); window.scrollTo(0, 0); return; }
    w.querySelector('.mqtop').outerHTML = mqTop(R); w.querySelector('.scright').innerHTML = mqPane(R); w.querySelector('.mqnav').outerHTML = mqNav(R);
    const svg = w.querySelector('.scstage svg'); if (svg && s.image) svg.innerHTML = overlay(s, s.image.w, s.image.h) + pointersSvg(s, s.image.w, s.image.h); // move the pins, keep the photo
    const el = w.querySelector('.scright'), left = w.querySelector('.scleft'), lb = left && innerWidth < 900 ? left.getBoundingClientRect().bottom : 0, top = el.getBoundingClientRect().top;
    if (top < lb || top > innerHeight * 0.75) window.scrollBy(0, top - lb - 6);
  }
  function mqPick(i) {
    const R = SC.run, { s, q } = mqCur(R), k = keyOf(s) + ':' + q.k; if (R.typed[k]) return;
    const o = optionsFor(s, q)[i]; if (!o || recallHidden(R)) return;
    const ok = o === rightOpt(q);
    R.typed[k] = { text: o, res: ok ? 'exact' : false, mcq: 1 };
    recordStructure(s, q, ok); recordHb2(s, q, ok);
    R.streak = ok ? (R.streak || 0) + 1 : 0;
    snd(ok ? ([3, 5, 10, 15, 20].indexOf(R.streak) >= 0 ? 'streak' : 'ok') : 'no');
    mqShow();
    // on small screens the right answer (and its explanation) can sit under the bottom bar: bring it into view
    requestAnimationFrame(() => { const el = document.querySelector('.mqrun .opt.right, .mqrun .opt.ok, .mqrun .mqexp, .mqrun .explain'); if (el && el.getBoundingClientRect().bottom > innerHeight - 90) el.scrollIntoView({ block: 'center', behavior: reduceMo() ? 'auto' : 'smooth' }); });
  }
  const reduceMo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function mqGo(step) {
    const R = SC.run, n = mqFlat(R).length;
    if (step > 0 && R.pos === n - 1) return mqFinishAsk();
    R.pos = Math.max(0, Math.min(n - 1, R.pos + step)); snd('tap'); mqShow();
  }
  function mqFinishAsk() {
    const R = SC.run; if (R.minutes && R.flat.some((x,i) => mqT(R,i))) return mqFinish();
    const miss = R.flat.map((x, i) => mqT(R, i) ? null : i).filter(i => i !== null);
    if (!miss.length) return mqFinish();
    sheet('overlay scexitov', 'Questions not answered', '<div class="sheet" data-stop="1"><h3>' + miss.length + ' question' + (miss.length === 1 ? '' : 's') + ' not answered</h3><p>Tap a number to go back to it, or finish now. Unanswered questions count as wrong.</p><div class="grid">' +
      miss.map(i => '<button class="dot" data-a="scmqjump" data-p="' + i + '">' + (i + 1) + '</button>').join('') + '</div><div class="acts"><button class="btn" data-a="scmqjump" data-p="' + miss[0] + '">Go to first</button><button class="btn primary" data-a="scmqdone">Finish anyway</button></div></div>');
  }
  function mqFinish() { // each image is rated from its picks, so weak ones land in the Review list
    const R = SC.run, by = {};
    if (R.minutes && !R.flat.some((x,i) => mqT(R,i))) {
      stopTimer(); SC.run = null; store.del(SAVE); D.go(D.baseHash(R.route,'course') + '/sc/mcq'); D.toast('No answers submitted.'); return;
    }
    if (R.minutes) {
      const included = R.flat.map((x,i) => !!mqT(R,i));
      R.flat = R.flat.filter((x,i) => included[i]);
      R.flags = Object.fromEntries(Object.keys(R.flags).filter(i => included[i]).map(i => [included.slice(0,+i).filter(Boolean).length,true]));
    }
    R.flat.forEach((x, i) => { const b = by[x[0]] = by[x[0]] || [0, 0, 0]; b[0]++; const t = mqT(R, i); if (t) { b[1]++; if (t.res) b[2]++; } });
    Object.keys(by).forEach(i => { const [n, done, got] = by[i]; if (done) { markMock(R.keys[i], got === n ? 'got' : 'miss'); markHb2(R.keys[i], got === n ? 'got' : 'miss'); R.shown[i] = true; if (!R.only && !R.drill && !R.minutes) rate(R.keys[i], got === n ? 'got' : got ? 'partly' : 'dk'); } });
    const right = R.flat.filter((x, i) => (mqT(R, i) || {}).res).length; R.mqScore = [right, R.flat.length];
    snd('finish'); finish();
  }
  function mqGrid() {
    const R = SC.run; let html = '', last = -1;
    R.flat.forEach((x, i) => { const t = mqT(R, i);
      if (x[0] !== last) { html += (last >= 0 ? '</div>' : '') + '<p class="mqgh">Image ' + (x[0] + 1) + '</p><div class="grid">'; last = x[0]; }
      html += '<button class="dot' + (t ? (t.res ? ' okd' : ' nod') : '') + (i === R.pos ? ' cur' : '') + '" data-a="scmqjump" data-p="' + i + '" aria-label="Question ' + (i + 1) + '">' + (i + 1) + (R.flags[i] ? '<span class="fl" aria-hidden="true"></span>' : '') + '</button>'; });
    sheet('overlay scexitov', 'Questions', '<div class="sheet mqsheet" data-stop="1"><h3>Questions</h3><div class="mqgrid">' + html + '</div></div><p class="legend"><span><i style="background:var(--good-bg);border:1px solid var(--good)"></i>Correct</span><span><i style="background:var(--bad-bg);border:1px solid var(--bad)"></i>Wrong</span><span><i style="background:var(--gold);border-radius:50%"></i>Flagged</span></p><div class="acts"><button class="btn" data-close>Close</button></div></div>');
  }
  function vRun() {
    if (mcqMode(SC.run)) return vRunMcq();
    const R = SC.run, s = cur(); SC.pinQ = null;
    const kbd = '<p class="kbd sckbd" aria-hidden="true"><kbd>Space</kbd> ' + (R.shown[R.idx] ? 'next' : 'show answers') + (R.shown[R.idx] ? ' · <kbd>1</kbd>–<kbd>3</kbd> rate' : '') + ' · <kbd>←</kbd><kbd>→</kbd> move' + (s.image ? ' · <kbd>Z</kbd> zoom' : '') + '</p>';
    return '<div class="wrap scwrap strun" id="main">' + runTop(R) + layout(s, stationSide(s, R)) + runNav(R) + kbd + '</div>';
  }
  // results: how many you knew, then every station with your rating; tap one to look at its answers again
  function vResults() {
    if (SC.last.mqScore) return vResultsMcq();
    const R = SC.last, typedRun = R.settings.answer === 'type', RT = typedRun ? RATE.map(([v, t, cl]) => [v, { dk: 'None right', partly: 'Some right', got: 'All right' }[v], cl]) : RATE, c = R.counts, isMock = R.coll === 'mock', back = D.baseHash(R.route, 'course') + '/sc' + (isMock ? '/mock' : ''), n = new Set(R.keys).size, unrated = n - c.dk - c.partly - c.got, miss = n - c.got;
    // typed answers are marked as at the steeplechase: a mark each, half for a paired structure without its side
    const typedMarks = k => { const st = byKey(k), qs = st && R.settings.answer === 'type' ? st.questions.filter(typable) : [];
      return qs.length ? [qs.reduce((a, q) => { const t = R.typed[k + ':' + q.k] || {}; return a + (credited(t.res) ? 1 : t.res === 'half' ? 0.5 : 0); }, 0), qs.length] : null; };
    const half = x => String(Math.floor(x)).replace(/^0$/, x % 1 ? '' : '0') + (x % 1 ? '½' : '');
    const bar = RT.map(([v, t, cl]) => c[v] ? '<span class="' + cl + '" style="flex:' + c[v] + '"></span>' : '').join('');
    const uniq = [...new Set(R.keys)];
    const marks = uniq.map(typedMarks), tm = marks.filter(Boolean).reduce((a, m) => [a[0] + m[0], a[1] + m[1]], [0, 0]);
    const rows = uniq.map((k, i) => { const st = byKey(k), r = rateOf(R.rating[k]), lab = r ? RT.find(x => x[0] === r) : null, m = marks[i];
      return '<button class="resrow" data-a="screview" data-i="' + R.keys.indexOf(k) + '"><span class="rn">' + (i + 1) + '</span><span class="rt">' + esc((st && (st.name || st.title)) || 'Station') + (m ? '<small>Typed: ' + half(m[0]) + ' of ' + m[1] + '</small>' : '') + '</span><span class="rc ' + (lab ? lab[2] : 'none') + '">' + (lab ? lab[1] : 'Not rated') + '</span></button>'; }).join('');
    if (!R.cheered) { R.cheered = 1; if (D.confetti && n && c.got === n) D.confetti(60); }
    return D.wrap(D.topbar() + '<section class="scresult"><span class="qb">STEEPLECHASE · ' + esc(R.label) + '</span><b>' + c.got + '<small> of ' + n + '</small></b><span>' + (typedRun ? 'stations fully right' : 'stations you knew') + '</span>' +
      '<div class="ratebar">' + bar + '</div><div class="ratekey">' + RT.map(([v, t, cl]) => '<span class="' + cl + '">' + t + ' <b>' + c[v] + '</b></span>').join('') + (unrated ? '<span>Not rated <b>' + unrated + '</b></span>' : '') + '</div>' + (tm[1] ? '<p class="typedmk">Typed answers: <b>' + half(tm[0]) + ' of ' + tm[1] + '</b> marks (' + Math.round(100 * tm[0] / tm[1]) + '%)</p>' : '') + '</section>' +
      '<div class="acts-col">' + (miss ? '<button class="btn primary" data-a="scmissed">Go over the ' + miss + ' not yet mastered</button>' : '') + '<button class="btn' + (miss ? '' : ' primary') + '" data-a="scretry">Go again</button><a class="btn" href="' + back + '">Done</a></div>' +
      (miss ? '<p class="hint center">' + (isMock ? (typedRun ? 'Stations not fully right' : 'Stations you did not know or only partly knew') + ' show under Redo misses on the mock page.' : 'Rated weak stations are in your Review list.') + (unrated ? ' Unrated stations are included when you retry.' : '') + '</p>' : '') +
      '<h2>Your stations</h2><p class="hint">Tap one to see its answers again.</p><div class="reslist">' + rows + '</div>');
  }

  function vResultsMcq() {
    const R = SC.last, [right, n] = R.mqScore, pct = n ? Math.round(right / n * 100) : 0, isMock = R.keys.every(k => /^mock\|/.test(k)), back = D.baseHash(R.route, 'course') + (isMock ? '/sc/mock' : '/sc/mcq');
    const wrong = n - right, skipped = R.flat.filter((x, i) => !mqT(R, i)).length, flagged = Object.keys(R.flags || {}).length;
    if (!R.cheered) { R.cheered = 1; if (D.confetti) { if (pct === 100) D.confetti(70); else if (pct >= 80) D.confetti(40); } }
    const byImg = R.keys.map((k, i) => { const qs = R.flat.filter(x => x[0] === i); if (!qs.length) return ''; const s = byKey(k), got = qs.filter(x => (R.typed[k + ':' + x[1]] || {}).res).length;
      return '<div class="hi"><b>' + got + '/' + qs.length + '</b><span>Image ' + (i + 1) + (s && s.name ? ': ' + esc(s.name) : '') + '</span></div>'; }).join('');
    return D.wrap(D.topbar() + '<section class="scresult"><span class="qb">' + (isMock ? esc(R.label) : 'IMAGE MCQs') + '</span><b>' + pct + '%</b><span>' + right + ' of ' + n + ' correct · ' + (wrong - skipped) + ' wrong · ' + skipped + ' skipped · ' + esc(R.label) + '</span></section>' +
      (wrong ? '<p class="hint center">' + (isMock ? 'Stations you did not get fully right show under Redo misses on the mock page. ' : !R.only && !R.drill && !R.minutes && R.keys.some(k => !/^(mastery|mock)\|/.test(k)) ? 'Images you didn\'t get fully right are in your Review list. ' : '') + 'Use Retry to go over the ones you missed.</p>' : '<p class="hint center">Every question right. Well done!</p>') +
      '<div class="acts-col">' + (wrong ? '<button class="btn primary" data-a="scmqretry">Retry the ' + wrong + ' wrong or skipped</button>' : '') + '<button class="btn" data-a="scretry">Go again, all questions</button><a class="btn" href="' + back + '">Done</a></div>' +
      '<h2>By image</h2><div class="history">' + byImg + '</div>' + (flagged ? '<p class="hint">You flagged ' + flagged + ' question' + (flagged === 1 ? '' : 's') + ' during this session.</p>' : ''));
  }

  /* ---------- home, collection, setup ---------- */
  const mcqRoute = r => { if (r && r.sc && r.sc[0] === 'mcq') { r.mcq = true; r.sc = r.sc.slice(1); } return r; };
  const base = r => D.baseHash(r, 'course') + '/sc' + (mcqRoute(r).mcq ? '/mcq' : '');
  const crumbsTo = (r, extra) => D.crumbs(D.trail(r, 'course').concat(extra || []));
  const row = (href, ico, t, sub, cls) => '<a class="row' + (cls || '') + '" href="' + href + '"><span class="ico">' + ico + '</span><span class="txt"><span class="t">' + esc(t) + '</span><span class="s">' + sub + '</span></span><span class="chev">' + I.chev + '</span></a>';
  // Image MCQs topic picker: several regions, from Originals, past stations or both
  const MQSEL = 'dq.sc.mqsel';
  const mqPicker = () => { const P = Object.assign({ sys: ['ul', 'll', 'thorax', 'abdpel', 'back', 'hn'], src: 'all', order: 'mix', spec: 'bone' }, store.get(MQSEL, {})); if (P.src === 'both') P.src = 'all'; return P; };
  const mqPool = P => { const cs = ['mastery', 'grossorig', 'gross'].filter(c => P.src === 'all' || P.src === c);
    // a Label-every-part photo replaces the Originals station that asks the same things on the same photo
    const gone = new Set(cs.indexOf('mastery') >= 0 ? (((SC.data.mastery || {}).stations) || []).reduce((a, x) => a.concat(x.replaces || []), []) : []);
    return cs.reduce((a, c) => a.concat(((SC.data[c] || {}).stations || [])
      .filter(st => st.image && !gone.has(st.id) && (st.spec || 'bone') === P.spec && P.sys.indexOf(st.system) >= 0 && mqList(st).length).sort((x, y) => (x.order || 0) - (y.order || 0))), []); };
  function drillMenu(P, pool) {
    const scores = store.get(STRUCTURES, {});
    const available = pool.filter(s => s.coll === 'mastery');
    const actions = [['locate','Locate a structure'], ['compare','Compare pins'], ['weak','Review weak structures']];
    const rows = actions.map(([mode, label]) => {
      const count = available.reduce((n,s) => n + drillParts(s, mode, scores).length, 0);
      return count ? '<button class="btn small" data-a="scmqstart" data-drill="' + mode + '">' + label + ' · ' + count + '</button>' : '';
    }).join('');
    const stats = Object.values(scores).sort((a,b) => a.streak-b.streak || a.name.localeCompare(b.name));
    return '<details class="scdrills"' + (P.minutes > 0 || P.recall === 'yes' ? ' open' : '') + '><summary>Revision tools</summary>' +
      '<div class="field"><span class="lbl">Session length in minutes</span>' +
      seg('mqminutes', ['0','5','10','15','30'].map(n => [n,n === '0' ? 'Open' : n]), String(P.minutes || 0)) + (Number(P.minutes) ? '<p class="hint">Only attempted questions count. Time keeps running if you leave.</p>' : '') + '</div>' +
      '<div class="field"><span class="lbl">Options</span>' + seg('mqrecall', [['no','Show immediately'],['yes','Recall first']], P.recall || 'no') + '</div>' +
      (rows ? '<p class="hint">Label every part · selected regions</p><div class="scactions">' + rows + '</div>' : '') +
      (stats.length ? '<details><summary>Structure progress · ' + stats.length + '</summary><p class="hint">Correct attempts across all regions. Two consecutive correct attempts clear a weak structure.</p><ul>' +
        stats.map(t => '<li>' + esc(t.name) + ' · ' + t.right + '/' + t.attempts + (t.streak >= 2 ? ' ✓' : '') + '</li>').join('') + '</ul></details>' : '') +
      downloadButton(pool) + '</details>';
  }

  function downloadButton(pool) {
    const photos = new Set(pool.filter(s => s.image).map(s => s.image.src));
    if (!photos.size || !('caches' in window) || !navigator.serviceWorker ||
        !['localhost','127.0.0.1','dominance-q-bank.vercel.app'].includes(location.hostname)) return '';
    return '<button class="btn small" data-a="scdownload">Save topic offline · ' + photos.size + ' photo' + (photos.size === 1 ? '' : 's') + '</button><p class="hint" role="status"></p>';
  }

  async function downloadTopic(button) {
    const r = D.route(); mcqRoute(r);
    const [coll,scope,id] = r.sc;
    const pool = r.mcq ? mqPool(mqPicker()) : SC.data[coll].stations.filter(s => inScope(s,scope,id));
    const status = button.nextElementSibling;
    button.disabled = true;
    try {
      const worker = navigator.serviceWorker.controller;
      if (!worker) throw Error('Reload once online to enable offline saving.');
      const urls = [...new Set(pool.filter(s => s.image).map(s => s.image.src))];
      const collections = new Set(pool.map(s => s.coll));
      if (r.mcq) ['gross','grossorig','mastery'].forEach(c => collections.add(c));
      collections.add('mcqopts'); collections.add('learn');
      const items = [...Array.from(collections,c => 'data/steeplechase/' + c + '.json'), ...urls];
      let completed = 0;
      for (const path of items) {
        status.textContent = 'Saving ' + (completed+1) + ' of ' + items.length;
        const channel = new MessageChannel();
        await new Promise((resolve,reject) => {
          const fail = () => reject(Error('Download incomplete. Reconnect or free storage and try again.'));
          const timeout = setTimeout(fail, 30000);
          channel.port1.onmessage = e => { clearTimeout(timeout); channel.port1.close(); e.data ? resolve() : fail(); };
          worker.postMessage({ type: 'SAVE_TOPIC_ITEM', path }, [channel.port2]);
        });
        completed++;
      }
      status.textContent = 'Saved on this device · ' + urls.length + ' photos. Refresh downloads after an app update.';
    } catch (error) { status.textContent = error.message; }
    finally { button.disabled = false; }
  }

  function vHome(r) {
    const saved = store.get(SAVE, null), due = deckKeys('due').length, total = deckKeys('all').length;
    const resume = saved && saved.v === 2 ? '<div class="resume"><div class="txt"><span class="t">Continue: ' + esc(saved.label) + '</span><span class="s">' + (saved.flat ? 'Image MCQs · question ' + (saved.pos + 1) + ' of ' + saved.flat.length : 'Station ' + (saved.idx + 1) + ' of ' + saved.keys.length) + '</span></div><button class="btn small" data-a="scdiscard">Discard</button><button class="btn primary small" data-a="scresume">' + I.play + 'Resume</button></div>' : '';
    const deckRow = total ? row(base(r) + '/deck', I.refresh, due ? 'Review: ' + due + ' due today' : 'Review list', due ? 'Stations you missed, back for another go · ' + total + ' in your list' : total + ' in your list · nothing due today', due ? ' due' : '') : '';
    const hist = store.get('dq.sc.hist.' + r.year + '/' + r.course, []).slice(0, 5);
    const tab = r.mcq ? 'mcq' : (t => t === 'mcq' ? 'gross' : t)(store.get(TAB, 'micro'));
    const tabs = '<div class="seg sctabs" role="tablist" aria-label="Steeplechase type">' + [['micro', 'Microanatomy'], ['gross', 'Gross anatomy'], ['mcq', 'Image MCQs'], ['theory', 'Theory']].map(([k, l]) => '<button role="tab" data-a="sctab" data-v="' + k + '" aria-pressed="' + (tab === k) + '" aria-selected="' + (tab === k) + '">' + l + '</button>').join('') + '</div>';
    // the HB2 mock sits above the tabs, so it is found whichever tab is open
    const mockCard = r.year === 'hb2' && false ? '<a class="mockpop small" href="' + D.baseHash(r, 'course') + '/sc/mock"><span class="mp-badge">NEW · Mock</span><span class="mp-t">HB2 identification mock</span><span class="mp-s">Name the pinned structures: four mixed mocks, or one region at a time.</span><span class="mp-go">Open the mock ' + I.chev + '</span></a>' : '';
    const lib = r.year === 'hb2', head = D.topbar() + crumbsTo(r, [{ label: 'Steeplechase', href: base(r) }].concat(lib ? [{ label: 'All collections', href: base(r) + '/library' }] : [])) + '<h1>' + (lib ? 'All collections' : 'Steeplechase') + '</h1>' + mockCard + tabs;
    if (tab === 'theory') { const td = SC.data.theory;
      if (!td) load('theory').then(() => D.render(), () => {});
      const sysRows = td ? td.systems.map(x => { const n = td.stations.filter(s => s.system === x.id).length; return row(base(r) + '/theory/sys/' + x.id, D.emo(x.emo), x.title, n + ' station' + (n === 1 ? '' : 's')); }).join('') : '';
      return D.wrap(head + '<p class="lead">Gross anatomy stations without pictures. Each one describes the specimen in words: picture it, then answer as you would at the station.</p>' + resume +
      '<div class="list">' + deckRow + row(base(r) + '/theory/set/tset-all', I.folders, 'All topics, mixed', td ? td.stations.length + ' stations' : 'Loading…') + sysRows + '</div>'); }
    if (tab === 'mcq') {
      const ready = SC.data.gross && SC.data.grossorig && SC.data.mastery && SC.opts;
      if (!ready && !SC.loadFailed) Promise.all(['gross','grossorig','mastery'].map(load)).then(() => D.render(), () => {
        SC.loadFailed = true;
        D.render();
      });
      const P = mqPicker(), pool = ready ? mqPool(P) : [], qn = pool.reduce((a, x) => a + mqList(x).length, 0);
      const sys = ready ? SC.data.grossorig.systems : [];
      const cnt = id => ready ? mqPool(Object.assign({}, P, { sys: [id] })).reduce((a, x) => a + mqList(x).length, 0) : 0;
      const folders = sys.filter(x => cnt(x.id)).map(x => '<button class="folder" data-a="scmqsys" data-v="' + x.id + '" aria-pressed="' + (P.sys.indexOf(x.id) >= 0) + '"><span class="tick">' + I.check + '</span><span class="ft">' + D.emo(x.emo || '🦴') + ' ' + esc(x.title) + '</span><span class="fc">' + cnt(x.id) + ' questions</span></button>').join('');
      const allOn = sys.length && sys.every(x => P.sys.indexOf(x.id) >= 0 || !cnt(x.id));
      const specN = v => ready ? mqPool(Object.assign({}, P, { spec: v, sys: sys.map(x => x.id) })).reduce((a, x) => a + mqList(x).length, 0) : 0;
      const specTabs = '<div class="seg sctabs mqspec" role="tablist" aria-label="Specimen type">' + [['bone', 'Bones'], ['model', 'Models'], ['cadaver', 'Cadaveric']].map(([v, l]) =>
        '<button role="tab" data-a="scset" data-f="mqspec" data-v="' + v + '" aria-selected="' + (P.spec === v) + '" aria-pressed="' + (P.spec === v) + '">' + l + (ready ? '<small>' + specN(v) + ' questions</small>' : '') + '</button>').join('') + '</div>';
      return D.wrap(head + '<p class="lead">Choose a specimen and regions to practise.</p>' + resume +
        specTabs + '<div class="h2row"><h2>Choose topics</h2><button class="linkbtn" data-a="scmqall">' + (allOn ? 'Clear' : 'Select all') + '</button></div>' +
        (ready ? (folders ? '<div class="folders scregions">' + folders + '</div>' : '<p class="empty">No ' + (P.spec === 'cadaver' ? 'cadaveric' : P.spec) + ' questions yet. More are being added.</p>') : SC.loadFailed ? '<button class="btn" data-a="scfetch">Topics unavailable · Retry</button>' : '<p class="hint">Loading topics…</p>') +
        (ready && pool.length ? drillMenu(P, pool) : '') +
        '<button class="btn primary big" data-a="scmqstart"' + (qn ? '' : ' disabled') + '>' + I.play + (qn ? P.minutes > 0 ? 'Start ' + P.minutes + ' min revision' : 'Start ' + qn + ' questions · ' + pool.length + ' images' : P.sys.length ? 'No questions here yet' : 'Choose at least one topic') + '</button>' +
        '<div class="scopts' + (SC.moreOpen ? ' open' : '') + '"><button class="scmorebtn" data-a="scmore" aria-expanded="' + !!SC.moreOpen + '"><span><b>More options</b><small>' + esc(({ all: 'All photo sets', mastery: 'Label every part only', grossorig: 'DOMiNANCE Originals only', gross: 'Past stations only' })[P.src] + ' · ' + (P.order === 'set' ? 'In order' : 'Shuffled')) + '</small></span><span class="chev" aria-hidden="true">' + (SC.moreOpen ? '▴' : '▾') + '</span></button>' +
        (SC.moreOpen ? '<div class="setup"><div class="field"><span class="lbl">Questions from</span>' + seg('mqsrc', [['all', 'All'], ['mastery', 'Label every part'], ['grossorig', 'DOMiNANCE Originals'], ['gross', 'Past stations']], P.src) + '<p class="hint">Label every part: one photo, every structure pinned in turn.</p></div>' +
        '<div class="field"><span class="lbl">Order</span>' + seg('mqorder', [['mix', 'Shuffled'], ['set', 'In order']], P.order) + '</div></div>' : '') + '</div>' +
        ''); }
    if (tab === 'gross') return D.wrap(head + '<p class="lead">Spot stations on bones, models and cadaveric specimens, as in the gross anatomy practical.</p>' + resume +
      '<div class="list">' + (r.year === 'hb2' ? '' : row(base(r) + '/mock', I.play, 'HB2 Mock: identification', COLL_SUB.mock, ' due')) + deckRow + row(base(r) + '/gross', I.archive, 'Past stations', COLL_SUB.gross) +
      row(base(r) + '/grossorig', I.spark, 'DOMiNANCE Originals', COLL_SUB.grossorig) + '</div>');
    return D.wrap(head + '<p class="lead">Photomicrograph stations, as in the practical exam.</p>' + resume +
      '<div class="list">' + deckRow + ['past', 'originals'].map(k => row(base(r) + '/' + k, k === 'past' ? I.archive : I.spark, COLL[k], COLL_SUB[k])).join('') + '</div>' +
      (hist.length ? '<div class="h2row"><h2>Recent sessions</h2><button class="linkbtn" data-a="scclearhist">Clear</button></div><div class="history">' + hist.map(h => '<div class="hi"><b>' + h.pct + '%</b><span>' + esc(h.label) + '<br><small>' + h.n + ' stations · ' + esc(new Date(h.at).toLocaleDateString()) + '</small></span></div>').join('') + '</div>' : ''));
  }
  // HB2 mock: progress at the top, quick sets, then full sets and systems (a system opens to its regions)
  function vMock(r, d) {
    const all = mockTally(d.stations), href = base(r) + '/mock/', inSet = id => d.stations.filter(s => inScope(s, 'set', id));
    const quick = (which, label, n) => '<button class="btn' + (which === 'missed' ? ' primary' : '') + '" data-a="scmockquick" data-v="' + which + '"' + (n ? '' : ' disabled') + '>' + label + ' (' + n + ')</button>';
    const setRow = x => row(href + 'set/' + x.id, I.folders, x.title, progSub(mockTally(inSet(x.id))), ' prog');
    const mixed = (d.sets || []).filter(x => x.mixed).map(setRow).join(''), sets = (d.sets || []).filter(x => !x.mixed).map(setRow).join('');
    const sys = (d.systems || []).map(x => { const list = d.stations.filter(s => s.system === x.id), regs = (d.regions || []).filter(g => g.system === x.id && list.some(s => s.region === g.id));
      return row(href + (regs.length ? 'msys/' : 'sys/') + x.id, D.emo(x.emo || '🔬'), x.title, (regs.length ? regs.length + ' parts · ' : '') + progSub(mockTally(list)), ' prog'); }).join('');
    return D.wrap(D.topbar() + crumbsTo(r, [{ label: 'Steeplechase', href: base(r) }, { label: COLL.mock, href: base(r) + '/mock' }]) + '<h1>' + COLL.mock + '</h1>' +
      '<section class="mockprog"><p><b>' + all.done + ' of ' + all.n + '</b> stations done on this device' + (all.miss ? ' · <b class="missn">' + all.miss + ' to redo</b>' : '') + '</p>' +
      '<span class="pbar big" aria-hidden="true"><i style="width:' + Math.round(100 * all.done / (all.n || 1)) + '%"></i></span>' +
      '<p class="hint">Short on time? Do 10 at a time. Start with stations you have not done, then redo the ones you missed.</p>' +
      '<div class="acts">' + quick('new', '10 new stations', all.n - all.done) + quick('missed', 'Redo misses', all.miss) + '</div></section>' +
      (mixed ? '<h2>Mixed mocks</h2><p class="hint">Each mock mixes every system and region, like the real steeplechase. Together they cover every station once.</p><div class="list cols">' + mixed + '</div>' : '') +
      '<h2>By system</h2><p class="hint">Open a system to practise one part of it, such as the larynx or the upper limb.</p><div class="list cols">' + sys + '</div>' +
      '<h2>Everything at once</h2><div class="list cols">' + sets + '</div>' +
      (all.done ? '<p class="center"><button class="linkbtn" data-a="scmockresetall">Reset all mock progress</button></p>' : ''));
  }
  function vMockSys(r, d) {
    const x = (d.systems || []).find(y => y.id === r.sc[2]) || { id: r.sc[2], title: r.sc[2] }, list = d.stations.filter(s => s.system === x.id), href = base(r) + '/mock/';
    const regs = (d.regions || []).filter(g => g.system === x.id).map(g => [g, list.filter(s => s.region === g.id)]).filter(a => a[1].length);
    return D.wrap(D.topbar() + crumbsTo(r, [{ label: 'Steeplechase', href: base(r) }, { label: COLL.mock, href: base(r) + '/mock' }, { label: x.title, href: location.hash }]) + '<h1>' + esc(x.title) + '</h1><p class="lead">Practise one part at a time, or the whole system.</p>' +
      '<div class="list">' + regs.map(([g, l]) => row(href + 'reg/' + g.id, I.folders, g.title, progSub(mockTally(l)), ' prog')).join('') +
      row(href + 'sys/' + x.id, D.emo(x.emo || '🔬'), 'All of ' + x.title.toLowerCase(), progSub(mockTally(list)), ' prog') + '</div>');
  }
  function vColl(r, d) {
    const coll = r.sc[0], count = {}, setCount = {};
    if (coll === 'mock') return vMock(r, d);
    d.stations.forEach(s => { count[s.system] = (count[s.system] || 0) + 1; [s.set, s.prac].forEach(k => { if (k) setCount[k] = (setCount[k] || 0) + 1; }); });
    const setRow = x => row(base(r) + '/' + coll + '/set/' + x.id, I.folders, x.title, setCount[x.id] + ' station' + (setCount[x.id] === 1 ? '' : 's'));
    const sets = (d.sets || []).filter(x => setCount[x.id] && !x.prac).map(setRow).join('');
    const pracs = (d.sets || []).filter(x => setCount[x.id] && x.prac).map(setRow).join(''); // one row per lecturers' practical outline
    const n = c => c + ' station' + (c === 1 ? '' : 's');
    const groups = (coll === 'past' || coll === 'originals') ? GROUPS.filter(g => g.members.filter(m => count[m]).length > 1) : [];
    const grouped = new Set(); groups.forEach(g => g.members.forEach(m => grouped.add(m)));
    const sys = groups.map(g => row(base(r) + '/' + coll + '/grp/' + g.id, D.emo(g.emo), g.title, g.members.filter(m => count[m]).map(m => ((d.systems || []).find(x => x.id === m) || { title: m }).title).join(' · ') + ' · ' + n(g.members.reduce((a, m) => a + (count[m] || 0), 0))))
      .concat((d.systems || []).filter(x => count[x.id] && !grouped.has(x.id)).map(x => row(base(r) + '/' + coll + '/sys/' + x.id, D.emo(x.emo || '🔬'), x.title, n(count[x.id])))).join('');
    return D.wrap(D.topbar() + crumbsTo(r, [{ label: 'Steeplechase', href: base(r) }, { label: COLL[coll], href: base(r) + '/' + coll }]) + '<h1>' + COLL[coll] + '</h1>' +
      (d.stations.length ? '' : '<p class="empty">Stations are being checked and will appear here soon.</p>') +
      (sets ? '<h2>Full sets</h2><div class="list cols">' + sets + '</div>' : '') + (pracs ? '<h2>By practical</h2><div class="list cols">' + pracs + '</div>' : '') + (sys ? '<h2>By system</h2><div class="list cols">' + sys + '</div>' : ''));
  }
  function vGroup(r, d) { // a broad system: all of it, or one subtopic
    const coll = r.sc[0], g = grpOf(r.sc[2]) || { title: r.sc[2], members: [] }, count = {};
    d.stations.forEach(s => { count[s.system] = (count[s.system] || 0) + 1; });
    const n = c => c + ' station' + (c === 1 ? '' : 's'), tot = g.members.reduce((a, m) => a + (count[m] || 0), 0);
    return D.wrap(D.topbar() + crumbsTo(r, [{ label: 'Steeplechase', href: base(r) }, { label: COLL[coll], href: base(r) + '/' + coll }, { label: g.title, href: location.hash }]) + '<h1>' + esc(g.title) + '</h1><p class="lead">Practise the whole system, or pick one part.</p>' +
      '<div class="list">' + row(base(r) + '/' + coll + '/grps/' + g.id, D.emo(g.emo || '🔬'), 'All of ' + g.title.toLowerCase(), n(tot)) +
      g.members.filter(m => count[m]).map(m => { const x = (d.systems || []).find(y => y.id === m) || { title: m }; return row(base(r) + '/' + coll + '/sys/' + m, D.emo(x.emo || '🔬'), x.title, n(count[m])); }).join('') + '</div>');
  }
  const seg = (name, opts, curv) => '<div class="seg" role="radiogroup">' + opts.map(([v, t]) => '<button role="radio" aria-checked="' + (String(curv) === String(v)) + '" class="' + (String(curv) === String(v) ? 'on' : '') + '" data-a="scset" data-f="' + name + '" data-v="' + v + '">' + t + '</button>').join('') + '</div>';
  // Review list: every station you rated, when it comes back, and one button to review what is due
  function vDeck(r) {
    const dk = deck(), now = Date.now(), keys = deckKeys('all').filter(byKey), due = keys.filter(k => dk[k].due <= now);
    const when = t => { const d = Math.ceil((t - now) / 864e5); return t <= now ? 'Due now' : d <= 1 ? 'Tomorrow' : 'In ' + d + ' days'; };
    const rows = keys.sort((a, b) => dk[a].due - dk[b].due).map(k => { const st = byKey(k), r0 = rateOf(dk[k].r), lab = RATE.find(x => x[0] === r0) || RATE[0];
      return '<div class="resrow static"><span class="rt">' + esc(st.name || st.title) + '<small>' + esc(COLL[st.coll] || '') + '</small></span><span class="rc ' + lab[2] + '">' + lab[1] + '</span><span class="rw' + (dk[k].due <= now ? ' now' : '') + '">' + when(dk[k].due) + '</span></div>'; }).join('');
    const nMast = Object.keys(store.get(MASTERED, {})).length;
    return D.wrap(D.topbar() + crumbsTo(r, [{ label: 'Steeplechase', href: base(r) }, { label: 'Review', href: location.hash }]) + '<h1>Review</h1>' +
      '<p class="lead">Stations you rate come back here at the right time: <b>Didn\'t know</b> at the end of the session and tomorrow, <b>Partly</b> in 2 days, <b>Knew it</b> in 4 days, then less and less often. After the first correct rating, knowing a station on three successive reviews takes it off the list.</p>' +
      (keys.length ? '<button class="btn primary big" data-a="scdeckstart" data-v="due"' + (due.length ? '' : ' disabled') + '>' + I.play + (due.length ? 'Review ' + due.length + ' due now' : 'Nothing due right now') + '</button>' +
        (keys.length > due.length ? '<button class="btn big" data-a="scdeckstart" data-v="all">Practise all ' + keys.length + ' anyway</button>' : '') +
        '<h2>In your list</h2><div class="reslist">' + rows + '</div>' + (nMast ? '<p class="hint">' + nMast + ' station' + (nMast === 1 ? '' : 's') + ' mastered and taken off the list.</p>' : '') +
        '<p class="center"><button class="linkbtn" data-a="scclearDeck">Empty the review list</button></p>'
        : '<p class="empty">Your list is empty. Finish a station and rate yourself, and it will appear here when it is time to review it.</p>'));
  }
  function vSetup(r) {
    const coll = r.sc[0], scope = r.sc[1], id = r.sc[2], s = getSetup(), isDeck = coll === 'deck', d = SC.data[coll] || {};
    const pool = isDeck ? [] : d.stations.filter(x => inScope(x, scope, id)), nImg = pool.filter(x => x.image).length, nTxt = pool.length - nImg, both = nImg && nTxt;
    const n = isDeck ? deckKeys(id).filter(byKey).length : kindFilter(pool, s.kind).length;
    const title = isDeck ? 'Review list' : scopeTitle(d, scope, id);
    if (coll === 'mock') return vMockSetup(r, s, pool, title, scope, id);
    const ex = s.mode === 'exam' && !isDeck;
    const timerOpts = [['off', 'Off'], ['1', '1 min'], ['2', '2 min'], ['3', '3 min'], ['5', '5 min'], ['custom', 'Custom']].filter(o => !(ex && o[0] === 'off'));
    const counts = [['all', 'All ' + n]].concat([5, 10, 20].filter(c => c < n).map(c => [String(c), String(c)]));
    const tLabel = s.timer === 'off' && !ex ? 'No timer' : s.timer === 'custom' ? s.timerMin + ' min per station' : ((ex && s.timer === 'off' ? '2' : s.timer) + ' min per station');
    const sumBits = [r.mcq ? 'Multiple choice' : (s.answer === 'type' ? 'Type answers' : 'Flashcard')].concat(ex || r.mcq ? [] : [s.show === 'all' ? 'All answers at once' : 'One answer at a time']).concat([tLabel]).concat(counts.length > 1 ? [s.count === 'all' ? 'All ' + n + ' stations' : s.count + ' stations'] : []);
    const more = (r.mcq ? '' : '<div class="field"><span class="lbl">Answering</span>' + seg('answer', [['reveal', 'Flashcard'], ['type', 'Type one-word answers']], s.answer === 'mcq' ? 'reveal' : s.answer) + '</div>') +
      (ex || r.mcq ? '' : '<div class="field"><span class="lbl">Show answers</span>' + seg('show', [['each', 'One question at a time'], ['all', 'All at once']], s.show) + '</div>') +
      '<div class="field"><span class="lbl">Time per station</span>' + seg('timer', timerOpts, ex && s.timer === 'off' ? '2' : s.timer) +
      (ex ? '<p class="schint">Choose the time specified for your practical. The exam clock continues if you leave or reload.</p>' : '') +
      (s.timer === 'custom' ? '<div class="scrow"><input type="number" class="sccustom" min="0.5" max="30" step="0.5" value="' + esc(s.timerMin) + '" aria-label="Minutes per station"><span>minutes</span></div>' : '') + '</div>' +
      (counts.length > 1 ? '<div class="field"><span class="lbl">Stations</span>' + seg('count', counts, s.count) + '</div>' : '');
    return D.wrap(D.topbar() + crumbsTo(r, [{ label: 'Steeplechase', href: base(r) }].concat(isDeck ? [] : [{ label: COLL[coll], href: base(r) + '/' + coll }]).concat([{ label: title || id, href: location.hash }])) +
      '<h1>' + esc(title || id) + '</h1><p class="lead">' + n + ' station' + (n === 1 ? '' : 's') + (scope === 'set' && coll !== 'theory' ? ' · in exam order' : ' · shuffled') + (r.mcq ? ' · multiple choice' : '') + '</p><div class="setup">' +
      (isDeck ? '<div class="field"><span class="lbl">Stations</span>' + seg('deckwhich', [['due', 'Due now (' + deckKeys('due').length + ')'], ['all', 'All saved (' + deckKeys('all').length + ')']], id) + '</div>' : '') +
      (both ? '<div class="field"><span class="lbl">Stations</span>' + seg('kind', [['img', 'With specimen photo (' + nImg + ')'], ['text', 'Without photo (' + nTxt + ')'], ['all', 'Both (' + pool.length + ')']], s.kind) + '<p class="hint">Stations whose photo we do not have are kept apart, so you practise like the real exam.</p></div>' : '') +
      (isDeck ? '' : '<div class="field"><span class="lbl">Mode</span>' + seg('mode', [['practice', 'Practice'], ['exam', 'Exam']], s.mode) + '<p class="hint">' + (ex ? 'Timed, moves on by itself, no going back. See answers and rate yourself at the end.' : 'See the answer after each station and rate yourself.') + '</p></div>') +
      '</div><button class="btn primary big" data-a="scstart" data-scope="' + esc(scope) + '" data-id="' + esc(id) + '"' + (n ? '' : ' disabled') + '>' + I.play + 'Start</button>' +
      '<div class="scopts' + (SC.moreOpen ? ' open' : '') + '"><button class="scmorebtn" data-a="scmore" aria-expanded="' + !!SC.moreOpen + '"><span><b>More options</b><small>' + esc(sumBits.join(' · ')) + '</small></span><span class="chev" aria-hidden="true">' + (SC.moreOpen ? '▴' : '▾') + '</span></button>' +
      (SC.moreOpen ? '<div class="setup">' + more + '</div>' : '') + '</div>' +
      (!isDeck ? downloadButton(pool) : '') +
      (isDeck && deckKeys('all').length ? '<p class="center"><button class="linkbtn" data-a="scclearDeck">Empty the review list</button></p>' : ''));
  }

  // HB2 mock: always timed and forward-only; the answering style sets the time per station
  // plain steps for each answering style, timed and at your own pace
  function mockHow(ans, own, tot, cnt) {
    if (ans === 'reveal') return own
      ? ['There is no clock. Look at the photo and name each pinned structure in your head or on paper.', 'Tap <b>Show answer</b> to flip the card and check yourself.', 'Tap <b>Didn\'t know</b>, <b>Partly</b> or <b>Knew it</b>. Stations you didn\'t know come back once at the end.']
      : ['Like the exam: <b>50 seconds</b> a station (' + tot + ' min for ' + cnt + '). Say or write your answers on paper.', 'The next station comes up by itself. You can\'t go back.', 'At the end you see every answer. Tap <b>Didn\'t know</b>, <b>Partly</b> or <b>Knew it</b> for each station.'];
    if (ans === 'type') return own
      ? ['There is no clock. Type the name of each pinned structure.', 'Tap <b>Check</b> to mark it at once. Spelling counts, as at the steeplechase.', 'Rate the station, then move on.']
      : ['Like the exam: <b>2 minutes</b> a station (' + tot + ' min for ' + cnt + ') to type each name.', 'The next station comes up by itself. You can\'t go back.', 'At the end the app marks you: a mark for the right name, half a mark for a paired structure without its side, and nothing for a misspelling.'];
    return own
      ? ['There is no clock. Pick the right name from the options. For structures that are easy to spot, some options are misspelt, so check the spelling too.', 'You see right or wrong straight away.']
      : ['Pick the right name from the options. For structures that are easy to spot, some options are misspelt, so check the spelling too.', 'One clock runs for the whole mock: <b>' + tot + ' min</b> for ' + cnt + ' stations.', 'When time runs out, only the questions you answered count.'];
  }
  function vMockSetup(r, s, whole, title, scope, id) {
    const which = ['new', 'missed'].includes(s.mockWhich) ? s.mockWhich : 'all', t = mockTally(whole), pool = mockPick(whole, which);
    const ans = MOCK_SECS[s.answer] ? s.answer : 'reveal', n = pool.length, sec = MOCK_SECS[ans], own = s.mockPace === 'own';
    const nPast = pool.filter(x => /^Past/.test(x.tag)).length;
    const counts = [['all', 'All ' + n]].concat([10, 20, 30, 40].filter(c => c < n).map(c => [String(c), String(c)]));
    const cnt = s.count === 'all' || +s.count >= n ? n : +s.count;
    const tot = Math.ceil(cnt * sec / 60);
    SC.mockResetIds = whole.map(x => x.id);
    return D.wrap(D.topbar() + crumbsTo(r, [{ label: 'Steeplechase', href: base(r) }, { label: COLL.mock, href: base(r) + '/mock' }, { label: title || id, href: location.hash }]) +
      '<h1>' + esc(title || id) + '</h1><p class="lead">' + n + ' station' + (n === 1 ? '' : 's') + ' · shuffled · ' + nPast + ' past, ' + (n - nPast) + ' DOMiNANCE Originals</p>' +
      '<p class="hint">Identify each pinned or labelled structure, up to three a station. No functions, supplies or clinical questions. Each station shows whether it is a past station or one of ours.</p><div class="setup">' +
      '<div class="field"><span class="lbl">Answering</span>' + seg('answer', [['type', 'Type answers'], ['reveal', 'Flashcard'], ['mcq', 'Multiple choice']], ans) +
      '</div>' +
      '<div class="field"><span class="lbl">Pace</span>' + seg('mockPace', [['timed', 'Timed, like the exam'], ['own', 'My own pace']], own ? 'own' : 'timed') + '</div>' +
      '<div class="mockhow"><b>How this works</b><ol>' + mockHow(ans, own, tot, cnt).map(x => '<li>' + x + '</li>').join('') + '</ol></div>' +
      '<div class="field"><span class="lbl">Which stations</span>' + seg('mockWhich', [['all', 'All (' + t.n + ')'], ['new', 'Not done yet (' + (t.n - t.done) + ')'], ['missed', 'Missed (' + t.miss + ')']], which) + '</div>' +
      (counts.length > 1 ? '<div class="field"><span class="lbl">Stations</span>' + seg('count', counts, counts.some(c => c[0] === String(s.count)) ? s.count : 'all') + '</div>' : '') +
      '</div><button class="btn primary big" data-a="scmockstart" data-scope="' + esc(scope) + '" data-id="' + esc(id) + '"' + (n ? '' : ' disabled') + '>' + I.play + 'Start mock' + (own ? '' : ' · ' + tot + ' min') + '</button>' + downloadButton(pool) +
      (t.done ? '<p class="center"><button class="linkbtn" data-a="scmockreset">Start this mock over</button></p>' : ''));
  }

  /* ---------- HB2 first semester: Gross and Micro, each with Identify, Identify + questions, Exam and Revision ----------
     Data: data/steeplechase/hb2g.json and hb2m.json, built by editor/sc-hb2.py. Every question has role 'id' or 'fu'.
     Collections: hg and hm hold whole stations; hgi and hmi are made at load time with the identification parts only.
     Routes: #/hb2/anatomy/sc (home) · .../sc/hb2/<g|m>/<id|fu|exam|rev> · .../sc/library (every earlier collection).
     Progress on this device: dq.sc.hb2p (last result per station and mode), dq.sc.hb2s (per structure, by stable sid);
     reviews due use the shared review list (dq.sc.deck). Keys are coll|station id, so they survive rebuilds. */
  const HB2 = { g: { full: 'hg', idc: 'hgi', file: 'hb2g', title: 'Gross anatomy', short: 'Gross' }, m: { full: 'hm', idc: 'hmi', file: 'hb2m', title: 'Microanatomy', short: 'Micro' } };
  const HB2_FILE = { hg: 'hb2g', hm: 'hb2m' }, HB2_ID = { hgi: 'hg', hmi: 'hm' };
  const HB2_MODES = {
    id: { t: 'Identify', s: 'Name the pinned structures or the specimen', long: 'Name each pinned structure, or the organ or tissue on the slide.', ico: 'search' },
    fu: { t: 'Identify + questions', s: 'Name it, then answer short follow-up questions', long: 'Name it first, then answer the short questions on it, one at a time.', ico: 'book' },
    exam: { t: 'Exam simulation', s: 'Timed, shuffled, no going back, marked at the end', long: 'A timed walk through shuffled stations. The next station comes up by itself and you see your answers at the end.', ico: 'play' },
    rev: { t: 'Targeted revision', s: 'Missed stations, reviews due and weak structures', long: 'Go back to what you missed, what is due for review, and structures you keep getting wrong.', ico: 'refresh' } };
  const HB2P = 'dq.sc.hb2p', HB2S = 'dq.sc.hb2s', HB2SET = 'dq.sc.hb2set', HB2DIV = 'dq.sc.div';
  const isHb2 = k => /^h[gm]i?\|/.test(String(k));
  const hb2Div = () => store.get(HB2DIV, 'g') === 'm' ? 'm' : 'g';
  const hb2Set = () => { const s = Object.assign({ topics: {}, which: 'all', cnt: {}, ans: {}, min: '2' }, store.get(HB2SET, {})); ['topics', 'cnt', 'ans'].forEach(k => { s[k] = Object.assign({}, s[k]); }); return s; };
  function markHb2(key, res) { if (!isHb2(key)) return; const p = store.get(HB2P, {}); if (res === 'seen' && p[key]) return; p[key] = { r: res, at: Date.now() }; store.set(HB2P, p); }
  function recordHb2(s, q, ok) { // one identified structure, marked by the app (typed or chosen), never a self-rating
    if (!s || !q || q.role !== 'id' || !q.sid || !isHb2(keyOf(s))) return;
    const all = store.get(HB2S, {}), d = s.coll[1], k = d + ':' + q.sid, e = all[k] || { name: String(q.answer).replace(/^(Right|Left) /, ''), div: d, att: 0, right: 0, streak: 0 };
    e.att++; if (ok) e.right++; e.streak = ok ? e.streak + 1 : 0; e.at = Date.now(); all[k] = e; store.set(HB2S, all);
  }
  const weakHb2 = d => { const all = store.get(HB2S, {}); return Object.keys(all).filter(k => all[k].div === d && all[k].right < all[k].att && all[k].streak < 2).map(k => Object.assign({ sid: k.slice(2) }, all[k])); };
  const hb2Coll = (d, mode) => mode === 'id' ? HB2[d].idc : HB2[d].full;
  const hb2Topics = d => (SC.data[HB2[d].full] || {}).systems || [];
  function hb2Pool(d, mode) {
    const full = SC.data[HB2[d].full], idd = SC.data[HB2[d].idc]; if (!full || !idd) return null;
    return mode === 'id' ? idd.stations : mode === 'fu' ? full.stations.filter(s => s.questions.some(q => q.role === 'fu')) : full.stations;
  }
  const hb2Sel = d => (hb2Set().topics[d] || []).filter(id => hb2Topics(d).some(x => x.id === id)); // none ticked = every topic
  function hb2Filter(list, d, mode, which) {
    const sel = hb2Sel(d), p = store.get(HB2P, {}), c = hb2Coll(d, mode);
    let out = sel.length ? list.filter(s => sel.indexOf(s.topic) >= 0) : list;
    if (which === 'new') out = out.filter(s => !p[c + '|' + s.id]); else if (which === 'missed') out = out.filter(s => (p[c + '|' + s.id] || {}).r === 'miss');
    return out;
  }
  function hb2Lists(d) { // what Targeted revision offers
    const D2 = HB2[d], dk = deck(), now = Date.now(), p = store.get(HB2P, {}), mine = k => isHb2(k) && k[1] === d && !!byKey(k);
    const due = Object.keys(dk).filter(k => mine(k) && dk[k].due <= now && live(k));
    const missed = Object.keys(p).filter(k => mine(k) && p[k].r === 'miss');
    const weak = weakHb2(d), ids = new Set(weak.map(w => w.sid)), idd = SC.data[D2.idc];
    const weakSt = idd ? idd.stations.filter(s => s.questions.some(q => ids.has(q.sid))).map(keyOf) : [];
    return { due, missed, weak, weakSt };
  }
  const hb2Resume = () => { const saved = store.get(SAVE, null);
    return saved && saved.v === 2 ? '<div class="resume"><div class="txt"><span class="t">Continue: ' + esc(saved.label) + '</span><span class="s">' + (saved.flat ? 'Question ' + (saved.pos + 1) + ' of ' + saved.flat.length : 'Station ' + (saved.idx + 1) + ' of ' + saved.keys.length) + '</span></div><button class="btn small" data-a="scdiscard">Discard</button><button class="btn primary small" data-a="scresume">' + I.play + 'Resume</button></div>' : ''; };
  function vHb2Home(r) {
    const d = hb2Div(), D2 = HB2[d], ready = hb2Pool(d, 'id'), p = store.get(HB2P, {});
    const n = m => ready ? hb2Pool(d, m).length : 0, L = ready ? hb2Lists(d) : { due: [], missed: [], weak: [] }, revN = new Set(L.due.concat(L.missed)).size + L.weak.length;
    const done = new Set(Object.keys(p).filter(k => isHb2(k) && k[1] === d).map(k => k.split('|')[1])), total = n('exam');
    const sub = { id: n('id') + ' stations', fu: n('fu') + ' stations', exam: 'Up to ' + n('exam') + ' stations', rev: revN ? revN + ' to go back to' : 'Fills up as you practise' };
    const card = m => '<a class="hb2mode' + (m === 'rev' && revN ? ' due' : '') + '" href="' + base(r) + '/hb2/' + d + '/' + m + '"><span class="ico">' + I[HB2_MODES[m].ico] + '</span><span class="txt"><span class="t">' + HB2_MODES[m].t + '</span><span class="s">' + HB2_MODES[m].s + '</span><span class="n">' + (ready ? sub[m] : 'Loading…') + '</span></span><span class="chev">' + I.chev + '</span></a>';
    const seg2 = '<div class="seg hb2div" role="tablist" aria-label="Division">' + ['g', 'm'].map(k => '<button role="tab" data-a="schb2div" data-v="' + k + '" aria-selected="' + (d === k) + '" aria-pressed="' + (d === k) + '">' + HB2[k].title + '</button>').join('') + '</div>';
    const prog = ready && done.size ? '<div class="hb2prog"><span>' + D2.title + ': <b>' + Math.min(done.size, total) + ' of ' + total + '</b> stations practised on this device' + (L.missed.length ? ' · <b class="missn">' + L.missed.length + ' to redo</b>' : '') + '</span><span class="pbar" aria-hidden="true"><i style="width:' + Math.round(100 * Math.min(done.size, total) / (total || 1)) + '%"></i></span></div>' : '';
    return D.wrap(D.topbar() + crumbsTo(r, [{ label: 'Steeplechase', href: base(r) }]) + '<h1>Steeplechase</h1><p class="lead">HB2 first semester. Choose gross or micro, then how you want to practise.</p>' +
      hb2Resume() + seg2 + (SC.loadFailed ? '<button class="btn" data-a="scfetch">Stations unavailable · Retry</button>' : '') + '<div class="hb2modes">' + ['id', 'fu', 'exam', 'rev'].map(card).join('') + '</div>' + prog +
      '<p class="center hb2lib"><a class="linkbtn" href="' + base(r) + '/library">All collections: past sets, Originals, theory and image MCQs</a></p>');
  }
  function vHb2Mode(r) {
    const d = r.sc[1] === 'm' ? 'm' : 'g', mode = HB2_MODES[r.sc[2]] ? r.sc[2] : 'id', D2 = HB2[d], M2 = HB2_MODES[mode];
    if (store.get(HB2DIV, 'g') !== d) store.set(HB2DIV, d);
    const head = D.topbar() + crumbsTo(r, [{ label: 'Steeplechase', href: base(r) }, { label: D2.short + ' · ' + M2.t, href: location.hash }]) + '<h1>' + M2.t + '</h1><p class="lead">' + D2.title + '. ' + M2.long + '</p>' + hb2Resume();
    const all = hb2Pool(d, mode);
    if (!all) return D.wrap(head + '<p class="hint">Loading stations…</p>');
    if (mode === 'rev') {
      const L = hb2Lists(d), top = L.weak.sort((a, b) => (b.att - b.right) - (a.att - a.right) || a.right / a.att - b.right / b.att).slice(0, 8);
      const act = (v, title, sub, n) => '<div class="hb2rev"><div class="txt"><b>' + title + '</b><span>' + sub + '</span></div><button class="btn' + (n ? ' primary' : '') + '" data-a="schb2rev" data-d="' + d + '" data-v="' + v + '"' + (n ? '' : ' disabled') + '>' + (n ? I.play + 'Start ' + n : 'None yet') + '</button></div>';
      return D.wrap(head + '<div class="hb2revs">' +
        act('missed', 'Stations you missed', 'Not fully right the last time you did them.', L.missed.length) +
        act('due', 'Reviews due today', 'Stations you rated come back at spaced intervals: tomorrow, then 2, 4, 10 and 25 days.', L.due.length) +
        act('weak', 'Weak structures', 'Every station that pins a structure you have typed or chosen wrongly. Two right in a row clears it.', L.weakSt.length) + '</div>' +
        (top.length ? '<h2>Structures to work on</h2><div class="reslist">' + top.map(w => '<div class="resrow static"><span class="rt">' + esc(w.name) + '</span><span class="rc bad">' + w.right + ' of ' + w.att + ' right</span></div>').join('') + '</div>' : '<p class="hint">Structures you name wrongly in Identify, Identify + questions or the exam (typed or chosen answers) are listed here.</p>'));
    }
    const set = hb2Set(), sel = hb2Sel(d), tops = hb2Topics(d), which = mode === 'exam' ? 'all' : set.which, coll = hb2Coll(d, mode), p = store.get(HB2P, {});
    const inTop = t => all.filter(s => s.topic === t).length, scoped = hb2Filter(all, d, mode, 'all'), pool = hb2Filter(all, d, mode, which);
    const folders = '<button class="folder all" data-a="schb2top" data-d="' + d + '" data-v="" aria-pressed="' + !sel.length + '"><span class="tick">' + I.check + '</span><span class="ft">All topics</span><span class="fc">' + all.length + ' stations</span></button>' +
      tops.filter(t => inTop(t.id)).map(t => '<button class="folder" data-a="schb2top" data-d="' + d + '" data-v="' + t.id + '" aria-pressed="' + (sel.indexOf(t.id) >= 0) + '"><span class="tick">' + I.check + '</span><span class="ft">' + D.emo(t.emo) + ' ' + esc(t.title) + '</span><span class="fc">' + inTop(t.id) + ' stations</span></button>').join('');
    const nNew = scoped.filter(s => !p[coll + '|' + s.id]).length, nMiss = scoped.filter(s => (p[coll + '|' + s.id] || {}).r === 'miss').length;
    const mcqOk = mode === 'id' && pool.some(s => mqList(s).length);
    const answers = mode === 'exam' ? [['type', 'Type answers'], ['reveal', 'On paper']] : [['type', 'Type']].concat(mcqOk ? [['mcq', 'Choices']] : []).concat([['reveal', 'Self-check']]);
    const ans = answers.some(a => a[0] === set.ans[mode]) ? set.ans[mode] : 'type';
    const n = ans === 'mcq' ? pool.filter(s => mqList(s).length).length : pool.length;
    const sizes = (mode === 'exam' ? [10, 20, 40] : [10, 20]).filter(c => c < n), cnt0 = set.cnt[mode] || (mode === 'exam' ? '20' : '10'), cnt = cnt0 === 'all' || +cnt0 >= n ? 'all' : cnt0;
    const k = cnt === 'all' ? n : +cnt, mins = +set.min || 2;
    const hseg = (f, opts, v, extra) => '<div class="seg" role="radiogroup">' + opts.map(([val, t]) => '<button role="radio" aria-checked="' + (String(v) === String(val)) + '" class="' + (String(v) === String(val) ? 'on' : '') + '" data-a="schb2set" data-f="' + f + '" data-m="' + mode + '" data-v="' + val + '">' + t + '</button>').join('') + '</div>';
    const how = { type: mode === 'exam' ? 'Type each answer before the clock runs out. Spelling counts.' : 'Type the names. The app marks them; spelling counts, as at the steeplechase.', mcq: 'Pick each name from five choices. Some choices are misspelt or look-alikes.', reveal: mode === 'exam' ? 'Write your answers on paper, then mark yourself against the key at the end.' : 'Answer in your head or on paper, open the answer, then rate yourself.' }[ans];
    return D.wrap(head + '<div class="h2row"><h2>Topics</h2>' + (sel.length ? '<button class="linkbtn" data-a="schb2top" data-d="' + d + '" data-v="">Clear</button>' : '') + '</div><div class="folders scregions hb2tops">' + folders + '</div>' +
      '<div class="setup">' +
      (mode === 'exam' ? '' : '<div class="field"><span class="lbl">Which stations</span>' + hseg('which', [['all', 'All (' + scoped.length + ')'], ['new', 'Not done (' + nNew + ')'], ['missed', 'Missed (' + nMiss + ')']], which) + '</div>') +
      '<div class="field"><span class="lbl">Answer by</span>' + hseg('ans', answers, ans) + '<p class="hint">' + how + '</p></div>' +
      (mode === 'exam' ? '<div class="field"><span class="lbl">Time per station</span>' + hseg('min', [['1', '1 min'], ['1.5', '1½ min'], ['2', '2 min'], ['3', '3 min']], String(mins)) + '<p class="hint">Practice timing: set it to your practical\'s. The clock keeps running if you leave or reload.</p></div>' : '') +
      (sizes.length ? '<div class="field"><span class="lbl">Stations</span>' + hseg('cnt', sizes.map(c => [String(c), String(c)]).concat([['all', 'All ' + n]]), cnt) + '</div>' : '') + '</div>' +
      '<div class="hb2go"><button class="btn primary big" data-a="schb2start" data-d="' + d + '" data-m="' + mode + '"' + (n ? '' : ' disabled') + '>' + I.play + (n ? 'Start · ' + k + ' station' + (k === 1 ? '' : 's') + (mode === 'exam' ? ' · ' + Math.ceil(k * mins) + ' min' : '') : which === 'missed' ? 'Nothing missed here yet' : which === 'new' ? 'All done here' : 'No stations') + '</button></div>' +
      (n ? downloadButton(pool) : ''));
  }
  function hb2Run(r, d, label, keys, coll, ans, settings) {
    const run = { v: 2, route: { year: r.year, sem: r.sem, course: r.course }, coll, label, keys, idx: 0, typed: {}, shown: {}, qshown: {}, rating: {}, requeued: {}, left: null, started: Date.now(), hb2: d };
    if (ans === 'mcq') { Object.assign(run, { coll: 'mcq', minutes: 0, seed: Math.random().toString(36).slice(2), settings: Object.assign({}, defSetup, { answer: 'mcq', mode: 'practice', timer: 'off', kind: 'img', count: 'all' }) }); mqFlat(run); }
    else run.settings = Object.assign({}, defSetup, settings, { answer: ans });
    SC.run = run; save(); D.go('#/sc/run');
  }
  function hb2Start(d, mode) {
    const r = D.route(), set = hb2Set(), which = mode === 'exam' ? 'all' : set.which;
    let list = D.shuffle(hb2Filter(hb2Pool(d, mode) || [], d, mode, which));
    const allowed = mode === 'exam' ? ['type', 'reveal'] : mode === 'fu' ? ['type', 'reveal'] : ['type', 'mcq', 'reveal'], ans = allowed.indexOf(set.ans[mode]) >= 0 ? set.ans[mode] : 'type';
    if (ans === 'mcq') list = list.filter(s => mqList(s).length);
    const cnt = set.cnt[mode] || (mode === 'exam' ? '20' : '10'); if (cnt !== 'all') list = list.slice(0, +cnt);
    if (!list.length) { D.toast('No stations match. Tick more topics or choose All stations.'); return; }
    if (!canStart()) return;
    const sel = hb2Sel(d), tops = hb2Topics(d);
    const label = HB2[d].short + ' · ' + HB2_MODES[mode].t + ': ' + (sel.length ? sel.map(id => (tops.find(t => t.id === id) || { title: id }).title).join(', ') : 'all topics');
    hb2Run(r, d, label, list.map(keyOf), hb2Coll(d, mode), ans, mode === 'exam' ? { mode: 'exam', timer: 'custom', timerMin: +set.min || 2, show: 'all', kind: 'all' } : { mode: 'practice', timer: 'off', show: mode === 'fu' ? 'each' : 'all', kind: 'all' });
  }

  /* ---------- pop-ups: leave warning, zoom and learn more ---------- */
  /* ---------- reporting a mistake in a station question (same inbox as the quiz reports) ---------- */
  const REASONS = ['Wrong answer key', 'Explanation is wrong', 'Typo or wording', 'Unclear or ambiguous', 'Image problem', 'Something else'];
  const reported = () => store.get('dq.reported', {});
  const rid = (s, q) => ('sc:' + s.id + ':' + q.k).slice(0, 80);
  const reportLink = (s, q) => { const done = reported()[rid(s, q)];
    return '<button class="reportlink" data-a="screport" data-key="' + esc(keyOf(s)) + '" data-k="' + esc(q.k) + '"' + (done ? ' aria-pressed="true"' : '') + '><span aria-hidden="true">🚩</span>' + (done ? 'Reported. Thanks' : 'Report a problem with this question') + '</button>'; };
  // report a whole station (pick the part) or, in Image MCQs, one question
  function reportSheet(key, qk) {
    const s = byKey(key); if (!s) return;
    const parts = qk ? [] : s.questions.map(q => [q.k, q.k + '. ' + q.text]).concat(s.image ? [['photo', 'The photo']] : []);
    const z = sheet('overlay screpov', 'Report a problem', '<div class="sheet report" data-stop="1"><h3>Report a problem</h3>' +
      (parts.length ? '<p>Which part?</p><div class="chips parts">' + parts.map(([v, t], i) => '<button class="chip" data-a="scpart" data-v="' + esc(v) + '" aria-pressed="' + (i === 0) + '">' + esc(t.length > 48 ? t.slice(0, 46) + '…' : t) + '</button>').join('') + '</div>' : '') +
      '<p>What\'s wrong? We check every report.</p><div class="chips reasons">' + REASONS.map((l, i) => '<button class="chip" data-a="screason" data-i="' + i + '" aria-pressed="false">' + l + '</button>').join('') + '</div>' +
      '<label for="scrnote" class="sr">Details</label><textarea id="scrnote" maxlength="500" rows="3" placeholder="Optional: tell us more, e.g. what you think is right"></textarea><p class="inline-err" role="alert" hidden></p>' +
      '<div class="acts"><button class="btn" data-close>Cancel</button><button class="btn primary" data-a="scrsend">Send report</button></div></div>');
    z.dataset.key = key; z.dataset.k = qk || (parts[0] || [''])[0];
  }
  async function sendReport(z) {
    const s = byKey(z.dataset.key), q = s.questions.find(x => x.k === z.dataset.k) || { k: 'photo', text: 'The photo', answer: '' }, pick = z.querySelector('.reasons .chip[aria-pressed="true"]'), err = z.querySelector('.inline-err'), btn = z.querySelector('[data-a="scrsend"]');
    if (!pick) { err.hidden = false; err.textContent = 'Pick what\'s wrong first.'; return; }
    if (btn.getAttribute('aria-disabled') === 'true') return;
    if (reported()[rid(s, q)]) { z.remove(); D.toast('You already reported this. Thanks, we\'re on it.'); return; }
    btn.setAttribute('aria-disabled', 'true'); btn.textContent = 'Sending…'; err.hidden = true;
    const t = SC.run && SC.run.typed[keyOf(s) + ':' + q.k], dsys = ((SC.data[s.coll] || {}).systems || []).find(x => x.id === s.system);
    const reverse = SC.run?.drill === 'locate' ? mqCur(SC.run).q : null;
    const body = { qid: rid(s, q), reason: REASONS[+pick.dataset.i], note: (z.querySelector('#scrnote').value || '').trim() + (t && t.mcq ? ' [picked: ' + t.text + ']' : ''),
      course: 'Steeplechase · ' + (COLL[s.coll] || s.coll), topic: (dsys ? dsys.title + ' › ' : '') + s.id + ' part ' + q.k, stem: (reverse ? reverse.text + ' → ' + reverse.answer + ' ' + reverse.explain : q.text + ' → ' + (q.answer || (q.points || []).join('; '))).slice(0, 400), collection: ('sc-' + s.coll).slice(0, 20), page: location.href, website: '' };
    try {
      const r = await fetch('/api/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!r.ok || !(await r.json()).ok) throw new Error(r.status === 503 ? 'Reporting isn\'t switched on yet. Please try again later.' : 'Couldn\'t send. Please try again.');
      const m = reported(); m[body.qid] = Date.now(); store.set('dq.reported', m);
      z.remove(); D.toast('🕶️ Agent DMC: Report received. We\'re on it.');
    } catch (e) { btn.removeAttribute('aria-disabled'); btn.textContent = 'Send report'; err.hidden = false; err.textContent = e && e.message && !/fetch/i.test(e.message) ? e.message : 'Couldn\'t send. Check your connection and try again.'; }
  }
  function exitSheet() {
    const R = SC.run, done = Object.keys(R.rating).length, mc = mcqMode(R) && R.flat, ans = mc ? R.flat.filter((x, i) => mqT(R, i)).length : 0;
    sheet('overlay scexitov', 'Leave this session?', '<div class="sheet" data-stop="1"><h3>Leave this session?</h3><p>' + (mc ? 'You are on question ' + (R.pos + 1) + ' of ' + R.flat.length + ' and have answered ' + ans + '.' : 'You are on station ' + (R.idx + 1) + ' of ' + R.keys.length + (done ? ' and have rated ' + done + '.' : '.')) + ' Your progress is saved: you can pick it up again from the Steeplechase page.</p>' +
      '<div class="acts-col"><button class="btn primary" data-close>Keep going</button><button class="btn" data-a="scend">Finish now and see results</button><button class="btn" data-a="scleave">Leave and finish later</button></div></div>');
  }
  /* ---------- zoom and learn more ---------- */
  function sheet(cls, label, inner) {
    const z = document.createElement('div'); z.className = cls; z.setAttribute('role', 'dialog'); z.setAttribute('aria-modal', 'true'); z.setAttribute('aria-label', label); z.innerHTML = inner;
    const close = () => { z.dispatchEvent(new Event('closing')); z.remove(); document.removeEventListener('keydown', onKey); }, onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey); z.addEventListener('click', e => { if (e.target === z || e.target.closest('[data-close]')) close(); });
    document.body.appendChild(z); const f = z.querySelector('[data-close]'); if (f) f.focus(); return z;
  }
  function openZoom(other) {
    const st = other || cur(), im = st.image; if (!im) return;
    const pins = (pinSource(st) || {}).pins || [];
    const prior = SC.viewport && SC.viewport.src === im.src ? SC.viewport : null;
    const signature = JSON.stringify(pins);
    const z = sheet('sczoom', 'Enlarged image', '<div class="zbar"><span class="zt">' + esc(other ? 'Clear photo of the same specimen' : st.title || '') + '</span><span class="zlv" aria-live="polite">100%</span><button class="iconbtn" data-z="-" aria-label="Zoom out">−</button><button class="iconbtn" data-z="0" aria-label="Fit to screen">Fit</button><button class="iconbtn" data-z="+" aria-label="Zoom in">+</button><button class="iconbtn" data-close aria-label="Close">' + I.x + '</button></div><div class="zpane"><div class="zin">' + figure(st, true) + '</div></div><p class="zhelp">Pinch or use + and − to zoom · drag to move · double-tap to zoom in</p>');
    const pane = z.querySelector('.zpane'), zin = z.querySelector('.zin'), lv = z.querySelector('.zlv');
    const ratio = im.w / im.h, fit = () => Math.min(pane.clientWidth, pane.clientHeight * ratio);
    let level = 1;
    const set = (v, cx, cy) => {
      const old = zin.offsetWidth || fit(); level = Math.max(1, Math.min(6, v));
      const W = fit() * level, H = W / ratio;
      const px = cx == null ? pane.clientWidth / 2 : cx, py = cy == null ? pane.clientHeight / 2 : cy;
      const fx = (pane.scrollLeft + px - zin.offsetLeft) / old, fy = (pane.scrollTop + py - zin.offsetTop) / (old / ratio);
      zin.style.width = W + 'px'; zin.style.height = H + 'px';
      zin.style.marginLeft = Math.max(0, (pane.clientWidth - W) / 2) + 'px'; zin.style.marginTop = Math.max(0, (pane.clientHeight - H) / 2) + 'px';
      pane.scrollLeft = fx * W + zin.offsetLeft - px; pane.scrollTop = fy * H + zin.offsetTop - py;
      lv.textContent = Math.round(level * 100) + '%';
    };
    const bounds = field => {
      const values = pins.map(p => p[field]);
      return [Math.min(...values), Math.max(...values)];
    };
    const [x0,x1] = bounds('x'), [y0,y1] = bounds('y');
    const focus = () => {
      const scale = pins.length ? Math.min(2.5, 1 / (.36 + Math.max(x1-x0, y1-y0))) : 1;
      set(prior ? prior.level : scale);
      const same = prior && prior.signature === signature;
      const x = same ? prior.x : pins.length ? (x0+x1)/2 : .5;
      const y = same ? prior.y : pins.length ? (y0+y1)/2 : .5;
      pane.scrollLeft = zin.offsetLeft + x * zin.offsetWidth - pane.clientWidth/2;
      pane.scrollTop = zin.offsetTop + y * zin.offsetHeight - pane.clientHeight/2;
    };
    focus();
    const remember = () => {
      SC.viewport = { src: im.src, signature, level,
        x: (pane.scrollLeft + pane.clientWidth/2 - zin.offsetLeft) / zin.offsetWidth,
        y: (pane.scrollTop + pane.clientHeight/2 - zin.offsetTop) / zin.offsetHeight };
    };
    z.addEventListener('closing', remember);
    z.addEventListener('click', e => { const b = e.target.closest('[data-z]'); if (!b) return; const d = b.dataset.z; set(d === '0' ? 1 : level * (d === '+' ? 1.5 : 1 / 1.5)); });
    pane.addEventListener('wheel', e => { e.preventDefault(); const r = pane.getBoundingClientRect(); set(level * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    // drag to pan (mouse), pinch to zoom (touch)
    const pts = new Map(); let pinch0 = 0, lvl0 = 1, drag = null, lastTap = 0;
    pane.addEventListener('pointerdown', e => { pane.setPointerCapture(e.pointerId); pts.set(e.pointerId, e); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); lvl0 = level; drag = null; } else drag = { x: e.clientX, y: e.clientY, sl: pane.scrollLeft, st: pane.scrollTop }; });
    pane.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, e);
      if (pts.size === 2 && pinch0) { const [a, b] = [...pts.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), r = pane.getBoundingClientRect(); set(lvl0 * d / pinch0, (a.clientX + b.clientX) / 2 - r.left, (a.clientY + b.clientY) / 2 - r.top); }
      else if (drag) { pane.scrollLeft = drag.sl - (e.clientX - drag.x); pane.scrollTop = drag.st - (e.clientY - drag.y); } });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = 0; if (!pts.size) { if (drag && Math.abs(e.clientX - drag.x) < 6 && Math.abs(e.clientY - drag.y) < 6) { const t = Date.now(); if (t - lastTap < 320) { const r = pane.getBoundingClientRect(); set(level > 1.2 ? 1 : 2.5, e.clientX - r.left, e.clientY - r.top); } lastTap = t; } drag = null; } };
    pane.addEventListener('pointerup', up); pane.addEventListener('pointercancel', up);
    const onKey = e => { if (!document.body.contains(z)) return document.removeEventListener('keydown', onKey); if (e.key === '+' || e.key === '=') set(level * 1.5); else if (e.key === '-') set(level / 1.5); else if (e.key === '0') set(1); };
    document.addEventListener('keydown', onKey);
    const onResize = () => { if (!document.body.contains(z)) return removeEventListener('resize', onResize); set(level); }; addEventListener('resize', onResize);
    z.addEventListener('closing', () => { document.removeEventListener('keydown', onKey); removeEventListener('resize', onResize); });
  }
  function openLearn() {
    const s = cur(), L = learnOf(s) || {};
    const lines = body => { let out = '', inList = false; body.split('\n').forEach(line => { const t = line.trim(); if (t.startsWith('- ')) { if (!inList) { out += '<ul>'; inList = true; } out += '<li>' + esc(t.slice(2)) + '</li>'; } else { if (inList) { out += '</ul>'; inList = false; } if (t) out += '<p>' + esc(t) + '</p>'; } }); return out + (inList ? '</ul>' : ''); };
    const sec = (L.sections || []).map(x => '<h3>' + esc(x.h) + '</h3>' + lines(x.body)).join('');
    const cmp = L.compare ? '<h3>' + esc(L.compare.title || 'Telling it apart') + '</h3><div class="cmpwrap"><table class="cmp"><thead><tr>' + L.compare.cols.map(c => '<th>' + esc(c) + '</th>').join('') + '</tr></thead><tbody>' + L.compare.rows.map(r => '<tr>' + r.map(c => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' : '';
    const fall = sec || cmp ? '' : s.questions.filter(q => q.explain).map(q => '<h3>' + esc(q.k) + '. ' + esc(q.text) + '</h3><p>' + esc(q.explain) + '</p>').join('');
    sheet('sclearn', 'Learn more', '<div class="sheetcard"><div class="sheethead"><b>' + esc(L.title || s.title || 'Learn more') + '</b><button class="iconbtn" data-close aria-label="Close">' + I.x + '</button></div>' + (L.summary ? '<p class="sum">' + esc(L.summary) + '</p>' : '') + sec + cmp + fall + '</div>');
  }

  /* ---------- public API used by app.js ---------- */
  window.DQSC = {
    async view(r) {
      stopTimer(); mcqRoute(r);
      const sub = r.sc || [];
      if (r.scTop === 'run' && !SC.run) { const s = store.get(SAVE, null); if (s && s.v === 2) SC.run = s; } // reopened after a reload: carry on where they were
      const collections = collsFor(r);
      await Promise.all(collections.map(load));
      if (r.scTop === 'run' && collections.includes('past')) await load('originals').catch(() => {});
      if (r.scTop === 'run') {
        const R = SC.run;
        if (!R) return null;
        if (!byKey(R.keys[R.idx]) || R.keys.some(k => !byKey(k)) ||
            (mcqMode(R) && (!mqFlat(R).length || !R.flat[R.pos] ||
              R.flat.some(([i,k]) => !byKey(R.keys[i])?.questions.some(q => q.k === k && choicesFor(q)))))) {
          stopTimer();
          return D.wrap('<p class="banner">This saved session contains unavailable questions. Your progress is still saved. Reconnect and reload, or discard this session on the dashboard.</p><a class="btn" href="' + D.baseHash(R.route,'course') + '/sc">Steeplechase</a>');
        }
        return vRun();
      }
      if (r.scTop === 'results') return SC.last ? vResults() : null;
      if (!sub[0] && r.year === 'hb2' && !r.mcq) return vHb2Home(r);
      if (sub[0] === 'hb2') return vHb2Mode(r);
      if (!sub[0] || sub[0] === 'library') return vHome(r);
      if (sub[0] === 'deck') return vDeck(r);
      if (sub[1] === 'sys' || sub[1] === 'set' || sub[1] === 'grps' || sub[1] === 'reg') return vSetup(r);
      if (sub[1] === 'msys') return vMockSys(r, SC.data.mock);
      if (sub[1] === 'grp') return vGroup(r, SC.data[sub[0]]);
      return vColl(r, SC.data[COLL_SUB[sub[0]] ? sub[0] : 'past']);
    },
    after(r) { if (r.scTop === 'run' && SC.run && document.querySelector('.scwrap')) { prefetch(); startTimer(); }
      if (r.scTop === 'run' && SC.run && !mcqMode(SC.run)) loadLearn().catch(() => {}); },
    click(act, el) {
      const R = SC.run;
      switch (act) {
        case 'scfetch': SC.loadFailed = false; D.render(); break;
        case 'scdownload': downloadTopic(el); break;
        case 'scmore': SC.moreOpen = !SC.moreOpen; D.render(); break;
        case 'scset': { if (/^mq/.test(el.dataset.f)) { const P = mqPicker(); P[el.dataset.f.slice(2)] = el.dataset.v; store.set(MQSEL, P); D.render(); break; }
          if (el.dataset.f === 'deckwhich') { D.go(base(D.route()) + '/deck/all/' + el.dataset.v); break; } const s = getSetup(); s[el.dataset.f] = el.dataset.v; if (el.dataset.f === 'mode') s.timer = s.mode === 'exam' ? (s.timer === 'off' ? '2' : s.timer) : 'off'; store.set(SETUP, s); D.render(); break; }
        case 'scstart': {
          const r = D.route(), s = getSetup(), c = document.querySelector('.sccustom'); if (c) s.timerMin = Math.min(30, Math.max(0.5, Number(c.value) || 2));
          if (r.sc[0] === 'deck') s.mode = 'practice';
          if (s.mode === 'exam' && s.timer === 'off') s.timer = '2';
          store.set(SETUP, Object.assign(getSetup(), { timerMin: s.timerMin }));
          const run = Object.assign({}, s, mcqRoute(r).mcq ? { answer: 'mcq', mode: 'practice', timer: 'off', kind: 'img' } : { answer: s.answer === 'mcq' ? 'reveal' : s.answer });
          const next = newRun(r, el.dataset.scope, el.dataset.id, run); if (!next.keys.length) { D.toast('No stations match these settings. Choose another topic or mode.'); break; } if (!canStart()) break; SC.run = next; save(); D.go('#/sc/run'); break;
        }
        case 'scmockstart': {
          const r = D.route(), s = getSetup(), ans = MOCK_SECS[s.answer] ? s.answer : 'reveal', own = s.mockPace === 'own';
          const count = s.count === 'all' ? 'all' : String(s.count);
          if (ans === 'mcq') {
            const d = SC.data.mock; let list = D.shuffle(mockPick(d.stations.filter(x => inScope(x, el.dataset.scope, el.dataset.id) && mqList(x).length), s.mockWhich));
            if (count !== 'all') list = list.slice(0, +count);
            if (!list.length || !canStart()) break;
            SC.run = { v: 2, route: { year: r.year, sem: r.sem, course: r.course }, coll: 'mcq', minutes: own ? 0 : list.length * MOCK_SECS.mcq / 60, seed: Math.random().toString(36).slice(2), label: 'HB2 Mock: ' + (scopeTitle(d, el.dataset.scope, el.dataset.id) || 'mock'),
              settings: Object.assign(getSetup(), { answer: 'mcq', mode: 'practice', timer: 'off', kind: 'img', count: 'all' }), keys: list.map(keyOf), idx: 0, typed: {}, shown: {}, qshown: {}, rating: {}, requeued: {}, left: null, started: Date.now() };
            mqFlat(SC.run); save(); D.go('#/sc/run'); break;
          }
          const run = Object.assign({}, s, own ? { mode: 'practice', answer: ans, timer: 'off', show: 'all', kind: 'img', count } : { mode: 'exam', answer: ans, timer: 'custom', timerMin: MOCK_SECS[ans] / 60, show: 'all', kind: 'img', count });
          const next = newRun(r, el.dataset.scope, el.dataset.id, run); if (!next.keys.length) { D.toast('No stations match these settings.'); break; } if (!canStart()) break;
          next.label = 'HB2 Mock: ' + next.label; SC.run = next; save(); D.go('#/sc/run'); break;
        }
        case 'scmockreset': if (confirm('Start this mock over? Its done and missed marks will be cleared. Your other progress stays.')) { const p = mockProg(); (SC.mockResetIds || []).forEach(id => delete p[id]); store.set(MOCKP, p); D.toast('Mock progress cleared'); D.render(); } break;
        case 'scmockresetall': if (confirm('Reset all mock progress? Every done and missed mark will be cleared on this device.')) { store.del(MOCKP); D.toast('All mock progress cleared'); D.render(); } break;
        case 'scmockquick': { const s = getSetup(); s.mockWhich = el.dataset.v; s.count = '10'; store.set(SETUP, s); D.go(base(D.route()) + '/mock/set/mock-all'); break; }
        case 'scpinrot': { // swing this pin's head a quarter turn round its tip, gently, and pulse the tip
          const pk = el.dataset.pk; SC.pinRot = SC.pinRot || {}; SC.pinRot[pk] = ((SC.pinRot[pk] || 0) + 90) % 360;
          document.querySelectorAll('g.mpin[data-pk="' + pk + '"]').forEach(g => turnPin(g, 90)); break; }
        case 'scresume': SC.run = store.get(SAVE, null); if (SC.run && SC.run.v === 2) D.go('#/sc/run'); else { SC.run = null; store.del(SAVE); D.render(); } break;
        case 'sctab': { const r0 = D.route(), to = D.baseHash(r0, 'course') + '/sc' + (el.dataset.v === 'mcq' ? '/mcq' : r0.year === 'hb2' ? '/library' : ''); store.set(TAB, el.dataset.v); if (location.hash === to) D.render(); else D.go(to); break; }
        case 'schb2div': store.set(HB2DIV, el.dataset.v === 'm' ? 'm' : 'g'); D.render(); break;
        case 'schb2top': { const s = hb2Set(), d = el.dataset.d, v = el.dataset.v, cur0 = (s.topics[d] || []).slice(), i = cur0.indexOf(v);
          s.topics[d] = !v ? [] : i >= 0 ? cur0.filter(x => x !== v) : cur0.concat([v]); if (s.topics[d].length >= hb2Topics(d).length) s.topics[d] = []; store.set(HB2SET, s); keepScroll(D.render); break; }
        case 'schb2set': { const s = hb2Set(), f = el.dataset.f, v = el.dataset.v; if (f === 'ans' || f === 'cnt') s[f][el.dataset.m] = v; else s[f] = v; store.set(HB2SET, s); keepScroll(D.render); break; }
        case 'schb2start': hb2Start(el.dataset.d, el.dataset.m); break;
        case 'schb2rev': { const r0 = D.route(), d = el.dataset.d, L = hb2Lists(d), v = el.dataset.v, keys = D.shuffle((v === 'due' ? L.due : v === 'missed' ? L.missed : L.weakSt).slice());
          if (!keys.length || !canStart()) break;
          hb2Run(r0, d, HB2[d].short + ' · Revision: ' + ({ due: 'reviews due', missed: 'missed stations', weak: 'weak structures' })[v], keys, 'deck', 'type', { mode: 'practice', timer: 'off', show: 'all', kind: 'all' }); break; }
        case 'scdiscard': SC.run = null; store.del(SAVE); D.toast('Saved session discarded'); D.render(); break;
        case 'screveal': reveal(); requestAnimationFrame(() => { const b = document.querySelector('.ratebox'); if (b && b.getBoundingClientRect().bottom > innerHeight - 80) b.scrollIntoView({ block: 'end', behavior: reduceMo() ? 'auto' : 'smooth' }); }); break;
        case 'scrate': rate(R.keys[R.idx], el.dataset.v); if (R.reviewing && R.reviewOne) { save(); keepScroll(D.render); break; } go(1); break;
        case 'scnext': go(1); break;
        case 'scprev': if (R.idx > 0) go(-1); break;
        case 'scgrid': commitTyped(); runGrid(); break;
        case 'screview': { const L = SC.last, uniq = L.keys.filter((k, i) => L.keys.indexOf(k) === i), at = uniq.indexOf(L.keys[+el.dataset.i]);
          SC.run = Object.assign({}, L, { keys: uniq, idx: Math.max(0, at), reviewing: true, reviewOne: true, shown: {}, timer: 'off' }); uniq.forEach((k, i) => { SC.run.shown[i] = true; });
          store.del(SAVE); D.go('#/sc/run'); break; }
        case 'scbackres': finish(); break;
        case 'scmissed': { const L = SC.last, uniq = L.keys.filter((k, i) => L.keys.indexOf(k) === i && rateOf(L.rating[k]) !== 'got');
          if (!uniq.length) break;
          SC.run = Object.assign({}, L, { keys: uniq, idx: 0, typed: {}, seed: null, shown: {}, rating: {}, requeued: {}, qshown: {}, left: null, deadline: null, reviewing: false, reviewOne: false, cheered: 0, mcqAns: {}, mcqOpen: null, started: Date.now(), label: 'Missed: ' + L.label.replace(/^Missed: /, '') }); save(); D.go('#/sc/run'); break; }
        case 'scoptions': R.openPos = R.pos; mqShow(); break;
        case 'scmqnext': mqGo(1); break;
        case 'scmarks': { SC.noMarks = !SC.noMarks; SC.noMarksKey = SC.noMarks ? el.dataset.key : null; document.body.classList.toggle('nomarks', SC.noMarks); document.querySelectorAll('.markbtn').forEach(b => { b.setAttribute('aria-pressed', SC.noMarks); b.textContent = SC.noMarks ? 'Show marks' : 'Plain photo'; }); break; }
        case 'scmqsys': { const P = mqPicker(), i = P.sys.indexOf(el.dataset.v); if (i >= 0) P.sys.splice(i, 1); else P.sys.push(el.dataset.v); store.set(MQSEL, P); D.render(); break; }
        case 'scmqall': { const P = mqPicker(), all = SC.data.grossorig.systems.map(x => x.id).filter(id => mqPool(Object.assign({}, P, { sys: [id] })).length); P.sys = P.sys.length >= all.length ? [] : all; store.set(MQSEL, P); D.render(); break; }
        case 'scmqstart': { const r = D.route(), P = mqPicker(), drill = el.dataset.drill;
          const scores = store.get(STRUCTURES, {});
          const list = mqPool(P).filter(s => !drill || (s.coll === 'mastery' && drillParts(s, drill, scores).length)), sys = SC.data.grossorig.systems.filter(x => P.sys.indexOf(x.id) >= 0).map(x => x.title);
          if (!list.length || !canStart()) break;
          SC.run = { v: 2, route: { year: r.year, sem: r.sem, course: r.course }, coll: 'mcq', drill, recall: P.recall === 'yes', minutes: Number(P.minutes) || 0,
            seed: Math.random().toString(36).slice(2), label: ({ bone: 'Bones', model: 'Models', cadaver: 'Cadaveric' }[P.spec] || 'Image MCQs') + ': ' + (sys.length >= 6 ? 'all regions' : sys.join(', ')),
            settings: Object.assign(getSetup(), { answer: 'mcq', mode: 'practice', timer: 'off', kind: 'img', count: 'all' }),
            keys: (P.order === 'mix' ? D.shuffle(list) : list).map(keyOf), idx: 0, typed: {}, shown: {}, qshown: {}, rating: {}, requeued: {}, left: null, started: Date.now() };
          if (drill) SC.run.only = Object.fromEntries(list.map(s => [keyOf(s), drillParts(s, drill, scores).map(q => q.k)]));
          SC.run.initialOnly = SC.run.only;
          SC.run.initialKeys = SC.run.keys;
          mqFlat(SC.run);
          save(); D.go('#/sc/run'); break; }
        case 'scmqprev': if (SC.run.pos > 0) mqGo(-1); break;
        case 'scmqgrid': mqGrid(); break;
        case 'scmqflag': { const R = SC.run; R.flags[R.pos] = !R.flags[R.pos]; if (!R.flags[R.pos]) delete R.flags[R.pos]; mqShow(); break; }
        case 'scmqjump': { const o = el.closest('.overlay'); if (o) o.remove(); SC.run.pos = +el.dataset.p; mqShow(); break; }
        case 'scmqdone': { const o = el.closest('.overlay'); if (o) o.remove(); mqFinish(); break; }
        case 'scsound': { D.snd.set(!D.snd.on()); if (D.snd.on()) { D.snd.unlock(); D.snd.play('ok'); } if (SC.run && mcqMode(SC.run) && document.querySelector('.mqrun')) mqShow(); else D.render(); break; }
        case 'scmqretry': { const L = SC.last, only = {}, keys = [];
          L.flat.forEach(x => { const key = L.keys[x[0]], t = L.typed[key + ':' + x[1]]; if (t && t.res) return; if (!only[key]) { only[key] = []; keys.push(key); } only[key].push(x[1]); });
          if (!keys.length) break;
          SC.run = Object.assign({}, L, { keys, only, flat: null, pos: 0, idx: 0, typed: {}, seed: Math.random().toString(36).slice(2), openPos: null, until: null, shown: {}, rating: {}, requeued: {}, flags: {}, streak: 0, mqScore: null, started: Date.now(), label: 'Retry: ' + L.label.replace(/^Retry: /, '') }); save(); D.go('#/sc/run'); break; }
        case 'screport': reportSheet(el.dataset.key, el.dataset.k); break;
        case 'screason': el.parentNode.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', String(c === el))); break;
        case 'scpart': { el.parentNode.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', String(c === el))); el.closest('.screpov').dataset.k = el.dataset.v; break; }
        case 'scrsend': sendReport(el.closest('.screpov')); break;
        case 'scjump': { const o = el.closest('.overlay'); if (o) o.remove(); commitTyped(); R.idx = +el.dataset.i; R.left = null; R.deadline = null; save(); D.render(); scrollTo(0, 0); break; }
        case 'sccount': { const t = R.typed[el.dataset.key]; if (t) t.res = 'self'; const st = cur(); if (st && autoMarked(st, R) && R.rating[keyOf(st)]) R.rating[keyOf(st)] = suggest(st, R); save(); D.render(); break; }
        case 'scexit': commitTyped(); save(); exitSheet(); break;
        case 'scleave': { if (!exam(R)) R.deadline = null; const o = document.querySelector('.overlay.scexitov'); if (o) o.remove(); commitTyped(); save(); stopTimer(); D.go(D.baseHash(R.route, 'course') + '/sc'); D.toast('Progress saved. Resume it from Steeplechase'); break; }
        case 'scend': { const o = document.querySelector('.overlay.scexitov'); if (o) o.remove(); if (mcqMode(SC.run)) mqFinish(); else finish(); break; }
        case 'scq': revealOne(el.dataset.k); break;
        case 'scpick': { if (mcqMode(SC.run)) { mqPick(+el.dataset.i); break; }
          const s = cur(), q = s.questions.find(x => x.k === el.dataset.k), o = optionsFor(s, q)[+el.dataset.i];
          R.typed[keyOf(s) + ':' + q.k] = { text: o, res: o === rightOpt(q) ? 'exact' : false, mcq: 1 };
          if (exam(R)) { save(); D.render(); break; }
          revealOne(q.k); break; }
        case 'scclear': { const c = clearOf(cur()); if (c) openZoom(c); break; }
        case 'scclearhist': { const r = D.route(); if (confirm('Clear your recent Steeplechase sessions?')) { store.del('dq.sc.hist.' + r.year + '/' + r.course); D.toast('Recent sessions cleared'); D.render(); } break; }
        case 'scclearDeck': if (confirm('Empty the review list? All stations and their review dates will be removed.')) { store.del(DECK); store.del(MASTERED); D.toast('Review list emptied'); D.go(base(D.route())); } break;
        case 'scdeckstart': { const r = D.route(), st = Object.assign(getSetup(), { mode: 'practice', timer: 'off', count: 'all', kind: 'all', answer: getSetup().answer === 'mcq' ? 'reveal' : getSetup().answer });
          const next = newRun({ ...r, sc: ['deck'] }, 'all', el.dataset.v, st);
          if (!next.keys.length || !canStart()) break;
          SC.run = next; SC.run.label = 'Review'; save(); D.go('#/sc/run'); break; }
        case 'scmcq': R.mcqOpen = R.keys[R.idx]; save(); D.render(); break;
        case 'scmcqpick': R.mcqAns = R.mcqAns || {}; R.mcqAns[R.keys[R.idx] + ':' + el.dataset.q] = el.dataset.k; save(); D.render(); break;
        case 'sczoom': openZoom(); break;
        case 'scimgretry': { const pic = el.closest('.scpic'), img = pic && pic.querySelector('img'); if (img) { pic.classList.remove('err'); const u = img.src; img.removeAttribute('srcset'); img.src = ''; img.src = u + (u.includes('?') ? '&' : '?') + 'r=' + Date.now(); } break; }
        case 'sclearn': loadLearn().then(openLearn); break;
        case 'scretry': { const L = SC.last, uniq = L.keys.filter((k, i) => L.keys.indexOf(k) === i);
          SC.run = Object.assign({}, L, { flat: null, only: L.initialOnly, seed: Math.random().toString(36).slice(2), openPos: null, until: null, pos: 0, flags: {}, streak: 0, mqScore: null, cheered: 0, keys: L.initialKeys || (L.settings.mode === 'exam' || L.mqScore ? uniq : D.shuffle(uniq)), idx: 0, typed: {}, shown: {}, rating: {}, requeued: {}, qshown: {}, left: null, deadline: null, reviewing: false, mcqAns: {}, mcqOpen: null, started: Date.now() }); save(); D.go('#/sc/run'); break; }
      }
    },
    keydown(e) {
      const inField = e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
      if (document.querySelector('[role=dialog]')) return;
      if (!inField && SC.run && document.getElementById('main') && document.querySelector('.scwrap') && !document.querySelector('.sczoom,.sclearn,.scexitov') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const q = sel => { const b = document.querySelector(sel); if (b) { e.preventDefault(); b.click(); return true; } return false; };
        const k = e.key;
        if ((k === 'Enter' || k === ' ') && e.target.matches('[data-a=sczoom]')) {
          e.preventDefault(); openZoom(); return;
        }
        if ((k === 'Enter' || k === ' ') && e.target.matches('button,a')) return;
        if (document.querySelector('.mqrun')) {
          const n = '123456'.indexOf(k) >= 0 ? +k : 'abcdef'.indexOf(k.toLowerCase()) + 1;
          if (k.length === 1 && n > 0) { if (q('.scopts:not(.done) .opt:nth-child(' + n + ')')) return; }
          if ((k === 'Enter' || k === ' ') && q('[data-a=scoptions]')) return;
          if (k === 'Enter' || k === 'ArrowRight') { if (q('[data-a="scmqnext"]')) return; }
          if (k === 'ArrowLeft') { if (q('[data-a="scmqprev"]:not([aria-disabled])')) return; e.preventDefault(); return; }
          if (k === 'z' || k === 'Z') { if (q('[data-a="sczoom"]')) return; }
          if (k === 'Escape') { if (q('[data-a="scexit"]')) return; }
          return;
        }
        if (k === ' ' || k === 'Enter') { if (q('[data-a="screveal"]') || q('.rate .rb.sug:not(.on)') || q('[data-a="scnext"]')) return; }
        if (k >= '1' && k <= '3') { if (q('.rate .rb:nth-child(' + k + ')')) return; }
        if (k === 'ArrowRight') { if (q('[data-a="scnext"]')) return; }
        if (k === 'ArrowLeft') { if (q('[data-a="scprev"]:not([aria-disabled])')) return; }
        if (k === 'z' || k === 'Z') { if (q('[data-a="sczoom"]')) return; }
        if (k === 'Escape') { if (q('[data-a="scexit"]')) return; }
        if (k === 'l' || k === 'L') { if (q('[data-a="sclearn"]')) return; }
      }
      if (e.key !== 'Enter' || !e.target.classList || !e.target.classList.contains('scin')) return;
      e.preventDefault(); const ins = [...document.querySelectorAll('input.scin')], i = ins.indexOf(e.target);
      if (ins[i + 1]) ins[i + 1].focus(); else { const b = document.querySelector('[data-a="screveal"],[data-a="scnext"]'); if (b) b.click(); }
    },
    stop: stopTimer,
    _load: load, _choicesFor: choicesFor, _locate: locate, _drillParts: drillParts,
    _check: check, _norm: norm, _credited: credited, _pointersSvg: pointersSvg
  };
})();
