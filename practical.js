/* DOMiNANCE: Anatomy practicals (Steeplechase). Loaded by app.js the first time a practical page opens.
   Data: data/practicals/gross.json and micro.json, built by editor/practicals.py. Notes: docs/practicals.md
   Pages: #/<class>/<course>/sc                 choose Gross or Micro, a way of working and topics
          #/practical/run | results/<id> | review/<id>
   Kept on this device: dq.pr.setup (last choices), dq.pr.run (the unfinished run), dq.pr.rec (last result of each station),
   dq.pr.hist and dq.pr.att.<id> (finished runs), dq.pr.saved (bookmarks). Nothing written by the older version is removed. */
(function () {
  'use strict';
  const D = window.DQ, esc = D.esc, store = D.store, I = D.I, M = window.DQMark;
  const RUN = 'dq.pr.run', REC = 'dq.pr.rec', SETUP = 'dq.pr.setup', HIST = 'dq.pr.hist', SAVED = 'dq.pr.saved', ATT = 'dq.pr.att.';
  const DISC = { gross: 'Gross', micro: 'Micro' }, FULL = { gross: 'Gross anatomy', micro: 'Microanatomy' };
  const MODES = [['practice', 'Practice', 'Your own pace. Move freely, marked at the end.'], ['recall', 'Active Recall', 'Type the names, recall the rest, then reveal and rate yourself.'], ['exam', 'Exam Simulation', 'One bell for every station. No going back.']];
  const modeName = m => MODES.find(x => x[0] === m)[1];
  const RATE = [[1, 'Missed it', 'm'], [2, 'Partly', 'p'], [3, 'Struggled', 's'], [4, 'Nailed it', 'n']];
  const KIND = { model: 'Teaching model', bone: 'Real human bone', cadaver: 'Cadaveric specimen', photo: 'Photograph' };
  const data = {}, P = { run: null, last: null, tick: 0, at: -1 };
  const many = (n, w) => n + ' ' + w + (n === 1 ? '' : 's'), rec = () => store.get(REC, {}), saved = () => store.get(SAVED, {});

  /* ---------- data ---------- */
  function load(d) {
    if (data[d]) return Promise.resolve(data[d]);
    return D.getJSON('data/practicals/' + d + '.json').then(j => { j.byId = {}; j.stations.forEach(s => { s.d = d; j.byId[s.id] = s; }); return (data[d] = j); });
  }
  // Stations set without a photo are files of their own, so they never mix with the photo stations.
  const key = (o, ui) => o.d + (ui.w ? '-written' : ''), full = d => FULL[d.split('-')[0]] + (d.includes('-') ? ', no photo' : '');
  const st = (d, id) => data[d] && data[d].byId[id];
  const partsOf = (s, fu) => fu || !s.img ? s.q : s.q.filter(q => q.r === 'i');
  // Results the older version kept: a station last missed there is offered here as missed too. Read once; the old records stay.
  function carryOver() {
    if (store.get('dq.pr.carried', 0) || !data.gross || !data.micro) return;
    const mock = store.get('dq.sc.mockp', {}), deck = store.get('dq.sc.deck', {}), known = store.get('dq.sc.mastered', {}), r = rec(), was = {};
    Object.keys(mock).forEach(k => { was[k] = mock[k] === 'miss' ? 0 : mock[k] === 'got' ? 1 : undefined; });
    Object.keys(deck).forEach(k => { was[k.split('|')[1]] = deck[k].r === 'got' ? 1 : 0; }); Object.keys(known).forEach(k => { was[k.split('|')[1]] = 1; });
    ['gross', 'micro'].forEach(d => data[d].stations.forEach(s => { if (s.f in was && !r[s.id]) r[s.id] = Object.assign({ n: 0, at: 0, old: 1 }, was[s.f] == null ? {} : { ok: was[s.f] }); }));
    store.set(REC, r); store.set('dq.pr.carried', 1);
  }

  /* ---------- links from the older version ---------- */
  const GRP = { digestive: ['oral', 'gi', 'liver'], repro: ['male', 'female'], cvslymph: ['cvs', 'lymph'], basic: ['epi', 'ct', 'muscle'] };
  function fromLink(sc) {
    const [c, how, id] = sc || [], o = {}; if (!c) return o;
    o.d = /^(past|originals|micro)$/.test(c) ? 'micro' : 'gross'; if (c === 'mock') o.mode = 'exam'; if (c === 'deck') { delete o.d; o.which = 'missed'; }
    if (id) o.id = decodeURIComponent(id); if (how === 'grp' || how === 'grps') o.group = GRP[decodeURIComponent(id || '')] || [];
    return o;
  }

  /* ---------- choosing ---------- */
  const DEF = { d: 'gross', mode: 'practice', fu: true, n: 20, which: 'all', secs: 120 };
  const setup = () => Object.assign({}, DEF, store.get(SETUP, {})), putSetup = x => store.set(SETUP, Object.assign(setup(), x));
  const WHICH = [['all', 'All'], ['new', 'Not done'], ['missed', 'Missed before'], ['saved', 'Saved']];
  function pool(o, ui) {
    const j = data[key(o, ui)], r = rec(), sv = saved(), sel = new Set(ui.sel || []);
    return j.stations.filter(s => (ui.set ? s.sets.includes(ui.set) : !sel.size || sel.has(s.t)) && partsOf(s, o.fu).length &&
      (o.which === 'new' ? !(r[s.id] || {}).n : o.which === 'missed' ? r[s.id] && (r[s.id].ok === 0 || r[s.id].self === 1) : o.which === 'saved' ? sv[s.id] : true));
  }
  async function ready(r) {
    if (D.pack && navigator.serviceWorker && navigator.serviceWorker.controller) { D.pack('gross'); D.pack('micro'); }
    await D.script('stage.js', () => window.DQStage);
    if (r.pr === 'run') { P.run = store.get(RUN, null); if (!P.run) return false; await load(P.run.d); P.run.ids = P.run.ids.filter(id => st(P.run.d, id)); if (!P.run.ids.length) { store.del(RUN); return false; } P.at = -1; return true; }
    if (r.pr) { const a = store.get(ATT + r.att, null); if (!a) return false; await load(a.d); a.ids = a.ids.filter(id => st(a.d, id)); P.last = a; return true; }
    const ui = D.nav.ui(); await Promise.all(['gross', 'micro'].map(load)); if (ui.w || (r.sc && r.sc[0] === 'theory')) await Promise.all(['gross-written', 'micro-written'].map(load)); carryOver();
    if (!ui.px) {
      ui.px = 1; const o = fromLink(r.sc), t = data[o.d || setup().d];
      if (o.d || o.mode || o.which) putSetup(Object.assign({}, o.d && { d: o.d }, o.mode && { mode: o.mode }, { which: o.which || 'all' }));
      if (r.sc && r.sc[0] === 'theory') ui.w = 1;
      if (o.group) ui.sel = o.group; else if (o.id && t.sets.some(x => x.id === o.id)) ui.set = o.id; else if (o.id && t.topics.some(x => x.id === o.id)) ui.sel = [o.id];
    }
    return true;
  }
  const secsText = s => s % 60 ? Math.floor(s / 60) + ' min ' + s % 60 + ' s' : many(s / 60, 'minute');
  function home(r) {
    const o = setup(), ui = D.nav.ui(), j = data[key(o, ui)], R = store.get(RUN, null), rc = rec(), sel = ui.sel || (ui.sel = []), all = Object.assign({}, o, { which: 'all' }), n = pool(all, ui).length;
    const done = l => l.filter(s => (rc[s.id] || {}).n).length, miss = l => l.filter(s => rc[s.id] && rc[s.id].ok === 0).length;
    const line = l => many(l.length, 'station') + (done(l) ? ' · ' + done(l) + ' done' : '') + (miss(l) ? ' · ' + miss(l) + ' to redo' : ''), base = D.baseHash(r, 'course');
    const set = ui.set && j.sets.find(x => x.id === ui.set);
    return D.wrap(D.crumbs(D.trail(r, 'course').concat({ label: 'Practicals' })) + '<h1>Anatomy practicals</h1>' +
      (ui.w ? '<p class="lead">Stations without a photo</p>' : '') + '<div class="seg pxdisc" role="group" aria-label="Gross or Micro">' + Object.keys(DISC).map(d => '<button data-a="pxdisc" data-v="' + d + '" aria-pressed="' + (d === o.d) + '">' + DISC[d] + '<small>' + data[ui.w ? d + '-written' : d].stations.length + ' stations</small></button>').join('') + '</div>' +
      (R && R.ids ? '<div class="resumerow"><a class="contread" href="#/practical/run"><span class="seal t-gold">' + I.play + '</span><span class="txt"><small>' + (R.mode === 'exam' ? 'The clock is running' : 'Resume') + '</small><b>' + esc(R.label) + '</b><small>' + where(R) + '</small></span>' + I.chev + '</a></div>' : '') +
      '<div class="pxmodes" role="group" aria-label="Way of working">' + MODES.map(([v, l, s]) => '<button data-a="pxmode" data-v="' + v + '" aria-pressed="' + (v === o.mode) + '"><b>' + l + '</b><small>' + s + '</small></button>').join('') + '</div>' +
      '<div class="h2row"><h2>Topics</h2>' + (sel.length || set ? '<button class="linkbtn" data-a="pxclear">Clear</button>' : '<span class="empty">All topics unless you tick some</span>') + '</div>' +
      (set ? '<p class="pxset"><b>' + esc(set.title) + '</b> ' + many(n, 'station') + '</p>' : '<ul class="pxtopics">' + j.topics.map(t => { const l = j.stations.filter(s => s.t === t.id && partsOf(s, o.fu).length); return l.length ? '<li><button data-a="pxtopic" data-v="' + t.id + '" role="checkbox" aria-checked="' + sel.includes(t.id) + '"><span class="tick">' + I.check + '</span><span class="txt"><b>' + esc(t.title) + '</b><small>' + line(l) + '</small></span></button></li>' : ''; }).join('') + '</ul>') +
      '<div class="tiles">' + (j.sets.length ? '<button class="tile" data-a="pxsheet" data-v="pxsets"><span class="seal t-gold">' + I.archive + '</span><span class="txt"><b>Practise one set</b><small>Past practical sets and mocks, kept together</small></span>' + I.chev + '</button>' : '') +
      '<button class="tile" data-a="pxwritten"><span class="seal t-violet">' + (ui.w ? I.microscope : I.book) + '</span><span class="txt"><b>' + (ui.w ? 'Back to photo stations' : 'Stations without a photo') + '</b><small>' + (ui.w ? 'Specimens, models and micrographs' : 'Definitions and stations described in words') + '</small></span>' + I.chev + '</button></div>' + histRows(key(o, ui)) +
      '<div class="pxgo"><button class="btn primary" data-a="pxsheet" data-v="pxset"' + (n ? '' : ' disabled') + '>' + modeName(o.mode) + ' · ' + many(n, 'station') + '</button></div>');
  }
  const histOf = d => store.get(HIST, []).filter(h => h.d === d);
  const scoreOf = h => h.total ? h.got + ' of ' + h.total + ' marked answers right' : 'Self-rated only';
  function histRows(d) {
    const l = histOf(d).slice(0, 3); if (!l.length) return '';
    return '<h2>Recent practicals</h2><div class="tiles">' + l.map(h => '<a class="tile" href="#/practical/results/' + esc(h.id) + '"><span class="pct">' + (h.pct == null ? '–' : h.pct + '%') + '</span><span class="txt"><b>' + esc(h.label) + '</b><small>' + modeName(h.mode) + ' · ' + scoreOf(h) + '</small></span>' + I.chev + '</a>').join('') + '</div>';
  }
  function sheet(sh, panel) {
    const o = setup(), ui = D.nav.ui();
    if (sh.kind === 'pxsets') return panel('Practise one set', '<div class="tiles">' + data[key(o, ui)].sets.map(x => { const n = data[key(o, ui)].stations.filter(s => s.sets.includes(x.id) && partsOf(s, o.fu).length).length; return n ? '<button class="tile" data-a="pxpickset" data-v="' + x.id + '"><span class="txt"><b>' + esc(x.title) + '</b><small>' + many(n, 'station') + '</small></span>' + I.chev + '</button>' : ''; }).join('') + '</div>');
    if (sh.kind === 'pxset') {
      const l = pool(o, ui), n = l.length, chip = (k, v, t, on, off) => '<button class="chip" data-a="pxopt" data-k="' + k + '" data-v="' + v + '" aria-pressed="' + !!on + '"' + (off ? ' disabled' : '') + '>' + t + '</button>';
      const cnt = [5, 10, 20, 30].filter(x => x < n), custom = sh.custom != null, want = count(sh, o, n), f = (l2, inner) => '<div class="field"><span class="lbl">' + l2 + '</span><div class="chips" role="group" aria-label="' + l2 + '">' + inner + '</div></div>';
      return panel(modeName(o.mode), '<p class="lead">' + full(key(o, ui)) + ' · ' + esc(labelOf(o, ui)) + '</p>' +
        (ui.w ? '' : f('Questions', chip('fu', 0, 'Identification only', !o.fu) + chip('fu', 1, 'With follow-ups', o.fu))) +
        f('Stations', WHICH.map(([v, t]) => { const k = pool(Object.assign({}, o, { which: v }), ui).length; return chip('which', v, t + ' <i>' + k + '</i>', o.which === v, !k); }).join('')) +
        f('How many?', cnt.map(v => chip('n', v, v, !custom && o.n === v)).join('') + chip('n', 'all', 'All ' + n, !custom && (o.n === 'all' || !cnt.includes(o.n))) + chip('n', 'custom', 'Custom', custom)) + (custom ? '<label class="lbl" for="pxn">Number of stations</label><input id="pxn" class="tin" data-px="n" type="number" inputmode="numeric" min="1" max="' + n + '" value="' + esc(sh.custom) + '">' : '') +
        (o.mode === 'exam' ? f('Time for each station', [60, 120, 180, 300].map(v => chip('secs', v, v / 60 + ' min', sh.mins == null && o.secs === v)).join('') + chip('secs', 'custom', 'Custom', sh.mins != null)) + (sh.mins != null ? '<label class="lbl" for="pxm">Minutes for each station</label><input id="pxm" class="tin" data-px="mins" type="number" inputmode="decimal" min="0.5" max="15" step="0.5" value="' + esc(sh.mins) + '">' : '') +
          '<p class="empty">A bell and a banner end each station. Answers lock and the next one opens. If you finish early, wait for the bell. The clock keeps going if you leave.</p>' : '') +
        (sh.err ? '<p class="err" role="alert">' + esc(sh.err) + '</p>' : '') +
        '<div class="ssgo"><button class="btn primary" data-a="pxstart"' + (n && !sh.wait ? '' : ' disabled') + '>' + (sh.wait ? 'Opening the first photo…' : 'Start · ' + many(want || n, 'station') + (o.mode === 'exam' ? ' · ' + secsText(secsOf(sh, o) * (want || n)) : '')) + '</button></div>', 'setupsheet');
    }
    if (sh.kind === 'pxgrid') { const R = P.run; return panel('Stations', '<div class="grid">' + R.ids.map((id, i) => { const n = partsOf(st(R.d, id), R.fu), a = n.filter(q => (R.ans[id + '|' + q.k] || '').trim()).length, done = R.shown[id] || (a && a === n.length); return '<button class="dot' + (done ? ' done' : '') + (i === R.idx ? ' cur' : '') + '" data-a="pxgoto" data-v="' + i + '" aria-label="Station ' + (i + 1) + ', ' + (done ? 'answered' : a ? 'started' : 'not answered') + '">' + (i + 1) + '</button>'; }).join('') + '</div><p class="legend"><span><i class="done"></i>Answered</span><span><i></i>Not finished</span></p>', 'gridsheet'); }
    if (sh.kind === 'pxexit') {
      const R = P.run, ex = R.mode === 'exam';
      return panel(ex ? 'Leave the simulation?' : 'Leave this practical?', '<p>' + (ex ? 'The bell does not wait. If you leave, the clock keeps going and your answers so far are kept. You can also end it now and see your result.' : 'Your answers are saved. You can carry on from Home or from the practicals page.') + '</p><div class="acts-col">' +
        (ex ? '<button class="btn primary" data-a="closesheet">Stay</button><button class="btn" data-a="pxleave">Leave</button><button class="btn" data-a="pxfinish" data-v="now">End and mark now</button>' : '<button class="btn primary" data-a="pxleave">Save and leave</button><button class="btn" data-a="pxfinish" data-v="now">Finish and mark</button><button class="btn" data-a="pxdrop">Discard</button>') + '</div>');
    }
    if (sh.kind === 'pxsubmit') { const n = blanks(P.run); return panel('Finish?', '<p>' + many(n, 'answer') + (n === 1 ? ' is' : ' are') + ' still blank. Blank answers are not counted against you in Practice.</p><div class="acts-col"><button class="btn primary" data-a="pxfinish" data-v="now">Finish and mark</button><button class="btn" data-a="closesheet">Keep going</button></div>'); }
    return '';
  }
  const count = (sh, o, n) => { const v = sh.custom != null ? /^\d+$/.test(String(sh.custom).trim()) ? +sh.custom : 0 : o.n === 'all' || o.n >= n ? n : o.n; return v >= 1 && v <= n ? v : 0; };
  const secsOf = (sh, o) => sh.mins != null ? Math.round(+sh.mins * 60) || 0 : o.secs;
  function labelOf(o, ui) {
    const j = data[key(o, ui)]; if (ui.set) return j.sets.find(x => x.id === ui.set).title; const t = j.topics.filter(x => (ui.sel || []).includes(x.id)).map(x => x.title);
    return !t.length ? 'All topics' : t.length < 3 ? t.join(' + ') : t[0] + ' + ' + (t.length - 1) + ' more';
  }

  /* ---------- a run ---------- */
  // Each change adds the time since the last one, at most a minute, so a phone left on the table does not count as study.
  const put = () => { const R = P.run; if (!R) return; const n = Date.now(); R.act = (R.act || 0) + Math.min(6e4, Math.max(0, n - (R.touch || n))); R.touch = n; store.set(RUN, R); };
  function begin(r, o, ids, label, secs) {
    P.run = { v: 1, id: D.newId(), route: { year: r.year, sem: r.sem || null, course: r.course, courseSem: r.courseSem || null }, d: o.d, mode: o.mode, fu: !!o.fu, ids, label, idx: 0, ans: {}, shown: {}, rate: {}, started: Date.now() };
    if (o.mode === 'exam') { P.run.secs = secs; P.run.t0 = Date.now(); }
    window.DQStage.reset(); put();
  }
  const photo = src => new Promise((ok, no) => { const i = new Image(); i.onload = ok; i.onerror = no; i.src = src; });
  async function start() {
    const sh = D.state().sheet, o = setup(), ui = D.nav.ui(), l = pool(o, ui), n = count(sh, o, l.length), secs = secsOf(sh, o), r = D.route(), dk = key(o, ui);
    if (!n) { sh.err = 'Enter a number from 1 to ' + l.length + '.'; D.render(); return; }
    if (o.mode === 'exam' && !(secs >= 30 && secs <= 900)) { sh.err = 'Choose between half a minute and 15 minutes.'; D.render(); return; }
    const old = store.get(RUN, null); if (old && !sh.replace) { sh.err = 'This replaces your unfinished practical (' + old.label + '). Tap Start again to go ahead.'; sh.replace = true; D.render(); return; }
    const ids = (ui.set ? l : D.shuffle(l)).slice(0, n).map(s => s.id);
    if (o.mode === 'exam') { // the clock starts only once the first photo is there
      sh.wait = true; sh.err = ''; D.render(); try { const f = st(dk, ids[0]); if (f.img) await photo(f.img.src); } catch (e) { sh.wait = false; sh.err = 'The first photo could not load. Check your connection and try again.'; D.render(); return; } if (D.state().sheet !== sh) return;
    }
    begin(r, Object.assign({}, o, { d: dk }), ids, labelOf(o, ui), secs); D.nav.go('#/practical/run', { replace: true });
  }
  const parts = R => R.ids.flatMap(id => partsOf(st(R.d, id), R.fu).map(q => [id, q])), blanks = R => parts(R).filter(([id, q]) => !(R.ans[id + '|' + q.k] || '').trim()).length;
  // Exam: the station follows from the clock alone, so a reload, a locked phone or a slow tab can neither repeat nor miss a bell.
  const slot = R => Math.floor((Date.now() - R.t0) / (R.secs * 1000));
  function where(R) { const i = R.mode === 'exam' ? slot(R) : R.idx; return i >= R.ids.length ? 'Time is up. See your result.' : 'Station ' + (i + 1) + ' of ' + R.ids.length; }
  function sync() {
    const R = P.run; if (!R || R.mode !== 'exam') return; const i = slot(R);
    if (i >= R.ids.length) { finish(); return; }
    if (i !== R.idx) {
      const seen = P.at >= 0; R.idx = i; put(); document.querySelectorAll('.sheet').length && (D.state().sheet = null);
      if (seen) bell(i, R.ids.length); D.render(); window.scrollTo(0, 0); return;
    }
    const left = Math.ceil((R.t0 + (i + 1) * R.secs * 1000 - Date.now()) / 1000), el = document.getElementById('pxtime'); if (el) { el.textContent = D.fmtTime(left); el.classList.toggle('low', left <= 10); }
  }
  function bell(i, n) {
    D.snd.play('bell'); try { if (navigator.vibrate) navigator.vibrate([90, 60, 90]); } catch (e) { }
    let b = document.getElementById('pxbell'); if (!b) { b = document.createElement('div'); b.id = 'pxbell'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
    b.innerHTML = I.bell + '<b>Bell</b> ' + (i < n ? 'Station ' + (i + 1) + ' of ' + n : 'Time is up'); b.className = 'on'; clearTimeout(P.bellT); P.bellT = setTimeout(() => { b.className = ''; b.textContent = ''; }, 2600);
  }
  function stop() { clearInterval(P.tick); P.tick = 0; }
  function drawn(r) {
    window.DQStage.mount(document); if (r.pr !== 'run' || !P.run) return; const R = P.run; P.at = R.idx;
    if (R.mode === 'exam') { if (!P.tick) P.tick = setInterval(sync, 500); sync(); }
    const c = navigator.connection; if (!(c && c.saveData)) R.ids.slice(R.idx + 1, R.idx + 3).forEach(id => { const x = st(R.d, id).img; if (x) new Image().src = x.src; });
  }

  /* ---------- one station ---------- */
  const COL = { red: '#ef4444', blue: '#3b82f6', green: '#22c55e', yellow: '#facc15', black: '#111' };
  function over(s) {
    const w = s.img.w, h = s.img.h, B = Math.max(w, h), k = B / 46, sw = B / 260;
    const area = (s.marks || []).map(m => { const c = COL[m.c || 'red'] || m.c, sh = m.t === 'ell' ? '<ellipse cx="' + m.p[0] * w + '" cy="' + m.p[1] * h + '" rx="' + m.p[2] * w + '" ry="' + m.p[3] * h + '"' : '<polygon points="' + m.p.map(p => (p[0] * w).toFixed(1) + ',' + (p[1] * h).toFixed(1)).join(' ') + '"'; return sh + ' fill="none" stroke="rgba(0,0,0,.6)" stroke-width="' + sw * 2.2 + '"/>' + sh + ' fill="' + c + '" fill-opacity=".16" stroke="' + c + '" stroke-width="' + sw + '"/>'; }).join('');
    const tips = (s.pins || []).map(p => [p.x * w, p.y * h]), heads = [], L = B * .12, e = k * 1.6, inX = x => Math.min(w - e, Math.max(e, x)), inY = y => Math.min(h - e, Math.max(e, y));
    return area + (s.pins || []).map((p, i) => {
      const [x, y] = tips[i]; let hx, hy;
      if (p.hx != null) { hx = p.hx * w; hy = p.hy * h; } else if (p.a != null) { const a = p.a * Math.PI / 180; hx = inX(x + Math.cos(a) * L); hy = inY(y + Math.sin(a) * L); }
      else { let best = -1e9; for (let n = 0; n < 16; n++) { const a = -Math.PI / 2 + n * Math.PI / 8, cx = x + Math.cos(a) * L, cy = y + Math.sin(a) * L; if (cx < e || cy < e || cx > w - e || cy > h - e) continue; const far = Math.min(B, ...tips.filter((t, j) => j !== i).concat(heads).map(t => Math.hypot(t[0] - cx, t[1] - cy))) - n * .001 * B; if (far > best) { best = far; hx = cx; hy = cy; } } if (hx == null) { hx = x; hy = Math.max(k * 2, y - L); } }
      heads.push([hx, hy]); const ln = (c, sw2) => '<line x1="' + x + '" y1="' + y + '" x2="' + hx + '" y2="' + hy + '" stroke="' + c + '" stroke-width="' + sw2 + '" stroke-linecap="round"/>';
      return '<g data-pin="' + p.l + '">' + ln('rgba(0,0,0,.6)', k * .5) + ln('#fff', k * .24) + '<circle class="tip" cx="' + x + '" cy="' + y + '" r="' + k * .26 + '" fill="#fff" stroke="#000" stroke-width="' + k * .1 + '"/><circle cx="' + hx + '" cy="' + hy + '" r="' + k + '" fill="#1d4ed8" stroke="#fff" stroke-width="' + k * .3 + '"/><text data-up="' + hx + ' ' + hy + '" x="' + hx + '" y="' + (hy + k * .47) + '" text-anchor="middle" fill="#fff" font-weight="800" font-size="' + k * 1.35 + '">' + p.l + '</text></g>';
    }).join('');
  }
  const altOf = (s, i) => (s.d.startsWith('micro') ? 'Micrograph' : 'Specimen photo') + ' for station ' + (i + 1) + (s.pins && s.pins.length ? ', with ' + (s.pins.length === 1 ? 'pin A' : 'pins A to ' + s.pins[s.pins.length - 1].l) : '');
  const stageOf = (s, i, key, cls) => window.DQStage.html({ key: key || s.id, img: s.img, over: over(s), alt: altOf(s, i), cls });
  const credit = s => { const c = s.cr; return c ? '<p class="pxcr">Photo: ' + (c.url ? '<a href="' + esc(c.url) + '" target="_blank" rel="noopener">' + esc(c.by || 'source') + '</a>' : esc(c.by || '')) + (c.lic ? ', ' + esc(c.lic) : '') + (c.note ? ' (' + esc(c.note) + ')' : '') + '</p>' : ''; };
  const checkPart = (q, text) => q.t === 's' ? M.mark(q, text) : null;
  // The approved answer of one part, with what the student wrote when it was marked.
  function answered(q, text) {
    const m = checkPart(q, text), t = (text || '').trim();
    return '<div class="pxans ' + (!m ? 'self' : m.ok ? 'ok' : t ? 'no' : 'na') + '">' + (m || t ? '<p class="pxyou">' + (t ? '<span>You wrote</span> ' + esc(t) : 'Left blank') + (m && t ? '<b>' + (m.ok ? I.check + 'Correct' : I.x + 'Incorrect') + '</b>' : '') + '</p>' : '') + (m && !m.ok && m.text ? '<p class="pxwhy">' + esc(m.text) + '</p>' : '') +
      (q.t === 's' ? '<p><span class="k">Approved answer</span><b>' + esc(q.a) + '</b></p>' : q.pt ? '<span class="k">Approved answer' + (q.n && q.n < q.pt.length ? ' · any ' + q.n : '') + '</span><ul>' + q.pt.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '<p><span class="k">Approved answer</span>' + esc(q.a) + '</p>') + (q.e ? '<p class="pxe">' + esc(q.e) + '</p>' : '') + '</div>';
  }
  const isRate = (id, v, act, note) => '<div class="pxrate" role="group" aria-label="How did you do?"><p>' + note + '</p><div class="fcrate">' + RATE.map(([n, l, c]) => '<button class="r-' + c + '" data-a="' + act + '" data-id="' + esc(id) + '" data-v="' + n + '" aria-pressed="' + (v === n) + '">' + l + '</button>').join('') + '</div></div>';
  function runView() {
    const R = P.run, ex = R.mode === 'exam', rc = R.mode === 'recall'; if (ex) { const i = slot(R); if (i >= R.ids.length) { setTimeout(finish, 0); return D.wrap('<p class="lead">Time is up. Marking your answers.</p>'); } R.idx = i; }
    const i = R.idx, id = R.ids[i], s = st(R.d, id), ps = partsOf(s, R.fu), n = R.ids.length, shown = rc && R.shown[id], last = i === n - 1;
    const field = (q, k) => { const key = id + '|' + q.k, v = R.ans[key] || '', fid = 'px-' + k, lab = '<label for="' + fid + '"><i>' + (k + 1) + '</i><span>' + esc(q.x) + (q.n > 1 && !/\b(two|three|four|five|six|[2-6])\b/i.test(q.x) ? ' <small>Give ' + q.n + '</small>' : '') + '</span></label>';
      if (shown) return '<li>' + lab.replace(/label/g, 'div').replace(' for="' + fid + '"', ' class="pxq"') + answered(q, v) + '</li>';
      if (rc && q.t === 'd') return '<li>' + lab.replace(/label/g, 'div').replace(' for="' + fid + '"', ' class="pxq"') + '<p class="pxthink">Say it to yourself, then reveal.</p></li>';
      return '<li>' + lab + (q.t === 's' ? '<input id="' + fid + '" class="tin" data-px="ans" data-k="' + esc(key) + '" type="text" enterkeyhint="next" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="120" value="' + esc(v) + '">' : '<textarea id="' + fid + '" class="tin" data-px="ans" data-k="' + esc(key) + '" rows="' + Math.min(5, Math.max(2, q.n || (q.pt || []).length || 2)) + '" maxlength="800">' + esc(v) + '</textarea>') + '</li>'; };
    const nav = ex ? '<p class="pxwait">' + I.bell + '<span>' + (last ? 'Your answers are marked at the bell.' : 'The next station opens at the bell.') + '</span></p>'
      : '<button class="btn icon" data-a="pxmove" data-v="-1" aria-label="Previous station"' + (i ? '' : ' disabled') + '>' + I.arrowL + '</button>' + (rc && !shown ? '<button class="btn primary main" data-a="pxreveal">Reveal answers</button>' + (last ? '<button class="btn main" data-a="pxfinish">Finish</button>' : '<button class="btn icon" data-a="pxmove" data-v="1" aria-label="Skip this station">' + I.arrowR + '</button>') : last ? '<button class="btn primary main" data-a="pxfinish">Finish and mark</button>' : '<button class="btn primary main" data-a="pxmove" data-v="1">Next station <span class="bi">' + I.arrowR + '</span></button>');
    return '<div class="wrap pxrun" id="main"><div class="qtop"><div class="qbar"><button class="iconbtn" data-a="pxexit" aria-label="Leave">' + I.x + '</button>' + (ex ? '<span class="pos">Station ' + (i + 1) + ' of ' + n + '</span><span class="timer" id="pxtime" role="timer" aria-live="off">' + D.fmtTime(Math.max(0, Math.ceil((R.t0 + (i + 1) * R.secs * 1000 - Date.now()) / 1000))) + '</span>' : '<button class="pos" data-a="pxsheet" data-v="pxgrid" aria-label="Station ' + (i + 1) + ' of ' + n + '. Show all stations">Station ' + (i + 1) + ' of ' + n + I.chev + '</button>' + mark(id)) +
      '</div><div class="progress" aria-hidden="true"><div style="width:' + Math.round((i + 1) / n * 100) + '%"></div></div></div>' +
      '<h1 class="sr">Station ' + (i + 1) + ' of ' + n + '</h1><div class="pxgrid' + (s.img ? '' : ' plain') + '">' + (s.img ? '<div class="pxleft">' + stageOf(s, i) + '</div>' : s.lead ? '<p class="pxlead">' + esc(s.lead) + '</p>' : '') + '<section class="pxside" aria-label="Questions"><ol class="pxparts">' + ps.map(field).join('') + '</ol>' + (shown ? isRate(id, R.rate[id], 'pxrate', 'How did you do? This is your own rating, not a mark.') : '') + '</section></div></div><div class="qnav">' + nav + '</div>';
  }
  const mark = id => { const on = !!saved()[id]; return '<button class="iconbtn bmk" data-a="pxsave" data-id="' + esc(id) + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Remove from saved stations' : 'Save this station') + '">' + I.mark + '</button>'; };

  /* ---------- the result ---------- */
  function finish() {
    const R = P.run; if (!R || R.done) return; R.done = true; stop(); const now = R.mode === 'exam' ? Math.min(Date.now(), R.t0 + R.secs * 1000 * R.ids.length) : Date.now(), ex = R.mode === 'exam', rc = R.mode === 'recall';
    const res = {}, r = rec(), did1 = []; let got = 0, tried = 0, total = 0;
    R.ids.forEach((id, i) => {
      const ps = partsOf(st(R.d, id), R.fu); if (rc && !R.shown[id]) return; let ok = 0, seen = 0, own = 0; if (ex && i > R.idx) { /* ended early: these stations were never opened */ }
      ps.forEach(q => { const t = (R.ans[id + '|' + q.k] || '').trim(); if (q.t !== 's') { if (t) own++; return; } total++; if (t) { tried++; seen++; } const m = M.mark(q, t); if (t) res[id + '|' + q.k] = m.ok ? 1 : 0; if (m.ok) { got++; ok++; } });
      const nS = ps.filter(q => q.t === 's').length, did = seen || own || (rc && R.shown[id]); if (!did) return; const e = r[id] || { n: 0 }; e.n = (e.n || 0) + 1; e.at = now; if (nS && (seen || ex)) e.ok = ok === (ex ? nS : seen) ? 1 : 0; if (R.rate[id]) e.self = R.rate[id]; r[id] = e; did1.push([id, ok, nS]);
    });
    const a = { v: 1, id: R.id, route: R.route, d: R.d, mode: R.mode, fu: R.fu, label: R.label, ids: R.ids, ans: R.ans, shown: R.shown, rate: R.rate, self: {}, res, got, tried, total, secs: R.secs, started: R.started, ended: now };
    a.pct = ex ? total ? Math.round(got / total * 100) : null : tried ? Math.round(got / tried * 100) : null;
    const h = store.get(HIST, []);
    if (!h.some(x => x.id === a.id)) {
      const list = [{ id: a.id, d: a.d, mode: a.mode, label: a.label, pct: a.pct, got, total: ex ? total : tried, at: now, n: R.ids.length }].concat(h).slice(0, 60);
      store.set(ATT + a.id, a); store.set(HIST, list); list.slice(25).forEach(x => store.del(ATT + x.id)); store.set(REC, r);
      const days = store.get('dq.days', {}), t = D.dayOf(now), n = tried + (rc ? Object.keys(R.rate).length : 0); if (n) { days[t] = (days[t] || 0) + n; store.set('dq.days', days); }
      const DP = window.DQP, ck = D.courseKeyOf(R.route), secs = ((R.act || 0) + Math.min(6e4, Math.max(0, now - (R.touch || now)))) / 1000 / Math.max(1, did1.length);
      DP.record(did1.map(([id, ok, k]) => ({ k: 's', ses: R.id, q: id, ck, tp: st(R.d, id).t, md: R.mode, t: now, secs: Math.min(900, secs), x: [ok, k, R.rate[id] || 0] })).concat(ex ? { k: 'm', ses: R.id, q: DP.seed(R.ids), ck, md: 'px', t: now, x: [got, total, did1.length, R.ids.length] } : []));
    }
    if (ex && P.at >= 0) bell(R.ids.length, R.ids.length);
    P.run = null; store.del(RUN); D.state().sheet = null; P.last = a; D.nav.go('#/practical/results/' + a.id, { replace: true });
  }
  const wrongIds = a => a.ids.filter(id => partsOf(st(a.d, id), a.fu).some(q => q.t === 's' && (a.res[id + '|' + q.k] === 0 || (a.mode === 'exam' && !(id + '|' + q.k in a.res)))) || a.rate[id] === 1);
  const selfTally = a => { const c = { 1: 0, 2: 0, 3: 0, 4: 0 }, all = Object.assign({}, a.rate, a.self); Object.values(all).forEach(v => c[v]++); return Object.keys(all).length ? '<section class="pxself"><h2>Your own ratings</h2><p class="empty">Kept apart from the score above.</p><div class="fcrated">' + RATE.map(([n, l, k]) => '<span class="r-' + k + '"><b>' + c[n] + '</b>' + l + '</span>').join('') + '</div></section>' : ''; };
  function resultsView() {
    const a = P.last, ex = a.mode === 'exam', tot = ex ? a.total : a.tried, bad = wrongIds(a).length, blank = a.total - a.tried, by = {};
    a.ids.forEach(id => { const s = st(a.d, id), t = by[s.t] || (by[s.t] = { got: 0, n: 0 }); partsOf(s, a.fu).forEach(q => { const v = a.res[id + '|' + q.k]; if (q.t === 's' && (v != null || ex)) { t.n++; t.got += v || 0; } }); });
    const own = a.ids.reduce((n, id) => n + partsOf(st(a.d, id), a.fu).filter(q => q.t === 'd').length, 0), stat = (v, l, c) => '<span class="' + (c || '') + '"><b>' + v + '</b><small>' + l + '</small></span>', rows = data[a.d].topics.filter(t => by[t.id] && by[t.id].n);
    return D.wrap('<div class="reshead"><a class="iconbtn" data-a="back" href="' + D.baseHash(a.route, 'course') + '/sc" aria-label="Close results">' + I.x + '</a><div><h1>Results</h1><p>' + esc(a.label) + '</p><small>' + full(a.d) + ' · ' + modeName(a.mode) + '</small></div></div><section class="scorecard">' +
      (a.pct == null ? '<h2 class="none">Nothing was marked</h2><p>No short answer was typed, so there is no score.</p>' : '<div class="ring big" style="--p:' + a.pct + '" role="img" aria-label="Score ' + a.pct + '%"><div><b>' + a.pct + '%</b><small>' + (ex ? 'Score' : 'Accuracy') + '</small></div></div><p>' + a.got + ' of ' + many(tot, 'short answer') + ' right' + (ex && blank ? '. Blank answers score zero.' : '.') + '</p>') + '<div class="stats3">' + stat(a.got, 'Correct', 'c') + stat(a.tried - a.got, 'Incorrect', 'y') + stat(blank, 'Blank') + '</div></section>' +
      '<div class="resacts"><a class="btn primary" href="#/practical/review/' + esc(a.id) + '">Review stations</a>' + (bad ? '<button class="btn" data-a="pxretry">Retry ' + many(bad, 'missed station') + '</button>' : '') + '<a class="btn" data-a="swapto" href="' + D.baseHash(a.route, 'course') + '/sc">Back to practicals</a></div>' +
      (own && a.mode !== 'recall' ? '<p class="empty">' + many(own, 'descriptive answer') + ' cannot be marked by the app. Compare ' + (own === 1 ? 'it' : 'them') + ' with the approved answers in the review and rate yourself there.</p>' : '') + selfTally(a) + D.xpBox(a.id) +
      (rows.length ? '<h2>By topic</h2><div class="perf">' + rows.map(t => '<div class="bt"><span>' + esc(t.title) + '</span><b>' + by[t.id].got + ' of ' + by[t.id].n + '</b><div class="bar"><div style="width:' + Math.round(by[t.id].got / by[t.id].n * 100) + '%"></div></div></div>').join('') + '</div>' : ''));
  }
  const RV = [['all', 'All'], ['wrong', 'To redo'], ['saved', 'Saved']];
  function reviewView() {
    const a = P.last, ui = D.nav.ui(), bad = new Set(wrongIds(a)), sv = saved(), f = ui.f || 'all', l = { all: a.ids, wrong: a.ids.filter(id => bad.has(id)), saved: a.ids.filter(id => sv[id]) };
    return D.wrap('<div class="reshead"><a class="iconbtn" data-a="back" href="#/practical/results/' + esc(a.id) + '" aria-label="Back to results">' + I.back + '</a><div><h1>Review</h1><p>' + esc(a.label) + '</p></div></div><div class="rvbar"><div class="chips" role="group" aria-label="Show">' + RV.map(([v, t]) => '<button class="chip" data-a="pxfilter" data-v="' + v + '" aria-pressed="' + (f === v) + '">' + t + ' <i>' + l[v].length + '</i></button>').join('') + '</div></div>' +
      (l[f].length ? l[f].map(id => {
        const s = st(a.d, id), i = a.ids.indexOf(id), ps = partsOf(s, a.fu), hasOwn = ps.some(q => q.t === 'd'), own = a.self[id] || a.rate[id];
        return '<article class="rv pxrv ' + (bad.has(id) ? 'no' : ps.some(q => a.res[id + '|' + q.k] != null) || a.shown[id] ? 'ok' : 'na') + '" id="pr-' + i + '"><header><b>Station ' + (i + 1) + '</b><span class="rvst">' + esc(s.name) + '</span>' + mark(id) + '<button class="iconbtn" data-a="pxreport" data-id="' + esc(id) + '" aria-label="Report station ' + (i + 1) + '">' + I.flag + '</button></header>' + (s.img ? stageOf(s, i, a.id + s.id, 'rvstg') : s.lead ? '<p class="pxlead">' + esc(s.lead) + '</p>' : '') + '<p class="pxmeta">' + [esc((data[a.d].topics.find(t => t.id === s.t) || {}).title || ''), KIND[s.sp] || '', s.o === 'past' ? 'Past station' : 'DOMiNANCE Originals'].filter(Boolean).join(' · ') + (s.img && s.lead ? '<br>' + esc(s.lead) : '') + '</p>' + credit(s) +
          '<ol class="pxparts">' + ps.map((q, k) => '<li><div class="pxq"><i>' + (k + 1) + '</i><span>' + esc(q.x) + '</span></div>' + answered(q, a.ans[id + '|' + q.k]) + '</li>').join('') + '</ol>' + (hasOwn && a.mode !== 'recall' ? isRate(id, own, 'pxself', 'How were your descriptive answers? Your own rating, not a mark.') : '') + '</article>';
      }).join('') : '<p class="empty">Nothing here.</p>'));
  }

  /* ---------- taps and typing ---------- */
  function click(act, el) {
    const v = el.dataset.v, id = el.dataset.id, ui = D.nav.ui(), R = P.run, sh = D.state().sheet, redraw = () => { D.nav.save(); D.render(); };
    switch (act) {
      case 'pxdisc': putSetup({ d: v }); ui.sel = []; ui.set = ''; redraw(); break;
      case 'pxwritten': Promise.all(['gross-written', 'micro-written'].map(load)).then(() => { ui.w = ui.w ? 0 : 1; ui.sel = []; ui.set = ''; redraw(); window.scrollTo(0, 0); }, () => D.toast('These stations could not load. Check your connection.')); break;
      case 'pxmode': putSetup({ mode: v }); redraw(); break;
      case 'pxtopic': ui.sel = ui.sel.includes(v) ? ui.sel.filter(x => x !== v) : ui.sel.concat(v); redraw(); break;
      case 'pxclear': ui.sel = []; ui.set = ''; redraw(); break;
      case 'pxpickset': ui.set = v; ui.sel = []; D.nav.save(); D.nav.back(); break;
      case 'pxsheet': if (v === 'pxset' && !pool(setup(), ui).length) putSetup({ which: 'all' }); if (R && D.route().pr === 'run') { D.state().sheet = { kind: v }; D.render(); } else D.nav.sheet({ kind: v }); break;
      case 'pxopt': { const k = el.dataset.k; sh.err = ''; sh.replace = false; if (k === 'fu') putSetup({ fu: v === '1' }); else if (k === 'which') putSetup({ which: v }); else if (k === 'n') { if (v === 'custom') sh.custom = sh.custom || ''; else { delete sh.custom; putSetup({ n: v === 'all' ? v : +v }); } } else { if (v === 'custom') sh.mins = sh.mins || ''; else { delete sh.mins; putSetup({ secs: +v }); } } D.render(); if (v === 'custom') { const b = document.getElementById(k === 'n' ? 'pxn' : 'pxm'); if (b) b.focus(); } break; }
      case 'pxstart': start(); break;
      case 'pxmove': case 'pxgoto': if (!R || R.mode === 'exam') break; R.idx = Math.max(0, Math.min(R.ids.length - 1, act === 'pxgoto' ? +v : R.idx + +v)); D.state().sheet = null; put(); D.render(); window.scrollTo(0, 0); break;
      case 'pxreveal': R.shown[R.ids[R.idx]] = 1; put(); D.render(); break;
      case 'pxrate': R.rate[id] = +v; put(); if (R.idx < R.ids.length - 1) { R.idx++; put(); D.render(); window.scrollTo(0, 0); } else D.render(); break;
      case 'pxself': { const a = P.last; a.self[id] = +v; store.set(ATT + a.id, a); const r = rec(); if (r[id]) { r[id].self = +v; store.set(REC, r); } el.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === el)); D.toast('Your rating is saved'); break; }
      case 'pxexit': D.state().sheet = { kind: 'pxexit' }; D.render(); break;
      case 'pxleave': D.state().sheet = null; stop(); D.nav.back(D.baseHash(R.route, 'course') + '/sc'); break;
      case 'pxdrop': D.state().sheet = null; store.del(RUN); P.run = null; stop(); D.nav.back(D.baseHash(R.route, 'course') + '/sc'); break;
      case 'pxfinish': if (v !== 'now' && R.mode === 'practice' && blanks(R)) { D.state().sheet = { kind: 'pxsubmit' }; D.render(); break; } finish(); break;
      case 'pxsave': { const s = saved(), on = !s[id]; if (on) s[id] = Date.now(); else delete s[id]; store.set(SAVED, s); document.querySelectorAll('[data-a="pxsave"][data-id="' + CSS.escape(id) + '"]').forEach(b => { b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Remove from saved stations' : 'Save this station'); }); D.toast(on ? 'Station saved' : 'Removed from saved stations'); break; }
      case 'pxfilter': ui.f = v; redraw(); window.scrollTo(0, 0); break;
      case 'pxretry': { const a = P.last, ids = wrongIds(a); begin(a.route, { d: a.d, mode: a.mode === 'recall' ? 'recall' : 'practice', fu: a.fu }, ids, 'Missed stations: ' + a.label.replace(/^(Missed stations: )+/, '')); D.nav.go('#/practical/run', { replace: true }); break; }
      case 'pxreport': { const s = st(P.last.d, id); D.state().sheet = { kind: 'report', id, reason: '', note: '', ctx: { qid: id, kind: 'station', ck: 'hb2/anatomy', v: s.v || 0, course: 'Anatomy practicals', topic: (data[s.d].topics.find(t => t.id === s.t) || {}).title || '', stem: s.name, collection: full(s.d) } }; D.render(); break; }
    }
  }
  function input(t) {
    const k = t.dataset.px, sh = D.state().sheet;
    if (k === 'ans') { const R = P.run; if (!R) return; if (R.mode === 'exam' && slot(R) !== R.ids.indexOf(t.dataset.k.split('|')[0])) { sync(); return; } R.ans[t.dataset.k] = t.value; put(); return; } // a key pressed after the bell is not kept
    if (!sh) return; if (k === 'n') sh.custom = t.value; if (k === 'mins') sh.mins = t.value;
    const b = document.querySelector('[data-a="pxstart"]'), o = setup(), n = count(sh, o, pool(o, D.nav.ui()).length); if (b) b.textContent = n ? 'Start · ' + many(n, 'station') + (o.mode === 'exam' && secsOf(sh, o) ? ' · ' + secsText(secsOf(sh, o) * n) : '') : 'Start';
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && P.tick) sync(); });
  document.addEventListener('keydown', e => { // Enter in a short answer goes to the next box
    if (e.key !== 'Enter' || e.isComposing || !e.target.matches('input[data-px="ans"]')) return; e.preventDefault(); const l = [...document.querySelectorAll('[data-px="ans"]')], n = l[l.indexOf(e.target) + 1]; if (n) n.focus(); else e.target.blur();
  });
  window.DQPrac = { ready, sheet, click, input, drawn, stop, view: r => r.pr === 'run' ? runView() : r.pr === 'results' ? resultsView() : r.pr === 'review' ? reviewView() : home(r) };
})();
