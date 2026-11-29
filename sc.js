/* DOMiNANCE Q Bank: Steeplechase (photomicrograph stations).
   Loaded on demand by app.js. Data: data/steeplechase/{past,originals}.json.
   Routes: #/<year>/<course>/sc                       collections
           #/<year>/<course>/sc/<coll>                systems + past sets
           #/<year>/<course>/sc/<coll>/<sys|set>/<id> setup
           #/sc/run · #/sc/results · #/sc/review/<i>
   Marking: typed answers checked against accepted answers (no AI); key-point
   questions are revealed and ticked by the student. */
(function () {
  'use strict';
  const D = window.DQ, esc = D.esc, store = D.store, I = D.I;
  const COLL = { past: 'Past stations', originals: 'DOMiNANCE Originals' };
  const COLL_SUB = { past: 'Stations from past steeplechases, as set', originals: 'Our own stations from the micrograph pool' };
  const SC = { data: {}, run: null, timer: 0, zoom: 1 };
  const SAVE = 'dq.sc.run', SETUP = 'dq.sc.setup';
  const defSetup = { mode: 'practice', timer: 'off', timerMin: 3, answer: 'type', count: 'all' };
  const getSetup = () => Object.assign({}, defSetup, store.get(SETUP, {}));

  /* ---------- data ---------- */
  function load(coll) {
    if (SC.data[coll]) return Promise.resolve(SC.data[coll]);
    return D.getJSON('data/steeplechase/' + coll + '.json').then(d => {
      d.stations = (d.stations || []).filter(s => !s.hidden);
      d.byId = {}; d.stations.forEach(s => { d.byId[s.id] = s; });
      SC.data[coll] = d; return d;
    });
  }

  /* ---------- answer checking ---------- */
  const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').replace(/\b(the|a|an|of|its|is|are)\b/g, ' ')
    .replace(/(\w{4,})s\b/g, '$1').replace(/ae/g, 'e').replace(/oe/g, 'e').replace(/(\w{3,})re\b/g, '$1er')
    .replace(/\s+/g, ' ').trim();
  function lev1(a, b) { // true if a and b differ by at most one edit
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0, e = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++e > 1) return false;
      if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
    }
    return e + (a.length - i) + (b.length - j) <= 1;
  }
  function isRight(q, input) {
    const v = norm(input); if (!v) return false;
    const ok = [q.answer].concat(q.accept || []).map(norm).filter(Boolean);
    // one slip is forgiven only in long answers, so short look-alikes (ileum/ilium) still count as wrong
    return ok.some(a => a === v || (a.length >= 8 && lev1(a, v)));
  }

  /* ---------- run state ---------- */
  function newRun(r, d, scope, id, st) {
    let list = d.stations.filter(s => scope === 'set' ? s.set === id : s.system === id);
    if (scope === 'sys') list = D.shuffle(list); else list.sort((a, b) => (a.order || 0) - (b.order || 0));
    if (st.count !== 'all') list = list.slice(0, +st.count);
    const title = scope === 'set' ? ((d.sets || []).find(x => x.id === id) || {}).title : ((d.systems || []).find(x => x.id === id) || {}).title;
    return { v: 1, route: { year: r.year, sem: r.sem, course: r.course }, coll: r.sc[0], label: title || id, settings: st,
      ids: list.map(s => s.id), idx: 0, ans: {}, left: null, started: Date.now(), finished: false };
  }
  const save = () => { const R = SC.run; if (R && !R.finished) store.set(SAVE, R); else store.del(SAVE); };
  const st = () => SC.data[SC.run.coll].byId[SC.run.ids[SC.run.idx]];
  const A = (sid, k) => { const R = SC.run; R.ans[sid] = R.ans[sid] || {}; return R.ans[sid][k] = R.ans[sid][k] || {}; };
  const timed = R => R.settings.mode === 'exam' || R.settings.timer !== 'off';
  const secs = R => Math.round(60 * (R.settings.timer === 'custom' ? +R.settings.timerMin || 3 : R.settings.timer === 'off' ? 3 : +R.settings.timer));

  function marks(s, k) { // [got, max, decided]
    const q = s.questions.find(x => x.k === k), a = (SC.run.ans[s.id] || {})[k] || {}, max = q.marks || (q.type === 'points' ? (q.need || q.points.length) : 1);
    if (q.type === 'points') { const n = Object.keys(a.tick || {}).filter(x => a.tick[x]).length, need = q.need || q.points.length; return [Math.min(n, need) / need * max, max, !!a.shown]; }
    if (a.self != null) return [a.self ? max : 0, max, true];
    if (a.checked) return [a.right ? max : 0, max, true];
    return [0, max, false];
  }
  function total(R) {
    let got = 0, max = 0, open = 0; const d = SC.data[R.coll];
    R.ids.forEach(id => { const s = d.byId[id]; s.questions.forEach(q => { const m = marks(s, q.k); got += m[0]; max += m[1]; if (!m[2]) open++; }); });
    return { got: Math.round(got * 10) / 10, max, open, pct: max ? Math.round(got / max * 100) : 0 };
  }

  /* ---------- timer ---------- */
  function stopTimer() { clearInterval(SC.timer); SC.timer = 0; }
  function startTimer() {
    stopTimer(); const R = SC.run; if (!R || R.finished || !timed(R)) return;
    if (R.left == null) R.left = secs(R);
    SC.timer = setInterval(() => {
      R.left--; const el = document.getElementById('sctime');
      if (el) { el.textContent = D.fmtTime(R.left); el.classList.toggle('low', R.left <= 15); }
      if (R.left % 5 === 0) save();
      if (R.left <= 0) { stopTimer(); D.toast(R.idx < R.ids.length - 1 ? 'Time! Next station' : 'Time! Steeplechase finished'); next(true); }
    }, 1000);
  }
  function next(auto) {
    const R = SC.run;
    if (R.settings.mode === 'exam') commitTyped();
    if (R.idx >= R.ids.length - 1) return finish();
    R.idx++; R.left = null; save(); D.go('#/sc/run'); if (auto) window.scrollTo(0, 0);
  }
  function finish() {
    const R = SC.run; stopTimer(); commitTyped();
    // typed answers are auto-marked now; key points wait for the student's ticks in the review
    const d = SC.data[R.coll];
    R.ids.forEach(id => d.byId[id].questions.forEach(q => { const a = A(id, q.k); if (q.type !== 'points' && R.settings.answer === 'type' && !a.checked && a.text) { a.checked = true; a.right = isRight(q, a.text); } }));
    R.finished = true; store.del(SAVE); SC.last = R;
    const t = total(R), ck = R.route.year + '/' + R.route.course;
    const hist = store.get('dq.sc.hist.' + ck, []); hist.unshift({ pct: t.pct, got: t.got, max: t.max, label: R.label, coll: R.coll, at: Date.now() }); store.set('dq.sc.hist.' + ck, hist.slice(0, 20));
    D.go('#/sc/results');
  }
  function commitTyped() {
    document.querySelectorAll('.scin').forEach(inp => { const a = A(inp.dataset.s, inp.dataset.k); a.text = inp.value; });
  }

  /* ---------- figure with pointers ---------- */
  function figure(s, big) {
    const im = s.image; if (!im) return '<div class="scnoimg">No image for this station</div>';
    const w = im.w, h = im.h, r = Math.max(w, h) / 60;
    const pts = (s.pointers || []).map(p => {
      const x = p.x * w, y = p.y * h, lx = (p.lx != null ? p.lx : Math.min(.95, p.x + .08)) * w, ly = (p.ly != null ? p.ly : Math.max(.05, p.y - .08)) * h;
      return '<g class="scp" data-l="' + esc(p.l) + '"><line x1="' + lx + '" y1="' + ly + '" x2="' + x + '" y2="' + y + '" stroke-width="' + r / 4 + '"/><circle cx="' + x + '" cy="' + y + '" r="' + r / 3.2 + '"/>' +
        '<circle class="lab" cx="' + lx + '" cy="' + ly + '" r="' + r + '" stroke-width="' + r / 6 + '"/><text x="' + lx + '" y="' + ly + '" font-size="' + r * 1.15 + '">' + esc(p.l) + '</text></g>';
    }).join('');
    const srcset = im.src2x ? ' srcset="' + esc(im.src) + ' ' + w + 'w, ' + esc(im.src2x) + ' ' + (im.w2x || w * 2) + 'w" sizes="(min-width: 900px) 58vw, 100vw"' : '';
    return '<div class="scfig' + (big ? ' big' : '') + '"' + (big ? '' : ' data-a="sczoom" role="button" tabindex="0" aria-label="Enlarge image"') + ' style="aspect-ratio:' + w + '/' + h + '">' +
      '<img src="' + esc(im.src) + '"' + srcset + ' width="' + w + '" height="' + h + '" alt="' + esc(im.alt || 'Photomicrograph') + '" decoding="async">' +
      '<svg viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">' + pts + '</svg>' + (big ? '' : '<span class="zhint">Tap to enlarge</span>') + '</div>';
  }
  function prefetch() { const R = SC.run, d = SC.data[R.coll], n = d.byId[R.ids[R.idx + 1]]; if (n && n.image) { const i = new Image(); i.decoding = 'async'; if (n.image.src2x && window.innerWidth * (window.devicePixelRatio || 1) > n.image.w) i.src = n.image.src2x; else i.src = n.image.src; } }

  /* ---------- question blocks ---------- */
  function qBlock(s, q, review) {
    const R = SC.run || SC.last, a = (R.ans[s.id] || {})[q.k] || {}, exam = R.settings.mode === 'exam' && !review, typeMode = R.settings.answer === 'type';
    const m = q.marks ? '<span class="mk">' + q.marks + ' mark' + (q.marks === 1 ? '' : 's') + '</span>' : '';
    let body = '';
    const answerBox = () => '<div class="scans"><b>Answer:</b> ' + esc(q.answer || '') + (q.explain ? '<p>' + esc(q.explain) + '</p>' : '') + '</div>';
    const pointsBox = (tickable) => '<div class="scans"><b>Key points</b>' + (q.need && q.need < q.points.length ? ' <small>(any ' + q.need + ')</small>' : '') + '<ul class="ticks">' +
      q.points.map((p, i) => '<li><label><input type="checkbox" data-a="sctick" data-s="' + esc(s.id) + '" data-k="' + esc(q.k) + '" data-i="' + i + '"' + ((a.tick || {})[i] ? ' checked' : '') + (tickable ? '' : ' disabled') + '><span>' + esc(p) + '</span></label></li>').join('') + '</ul>' +
      (q.explain ? '<p>' + esc(q.explain) + '</p>' : '') + (tickable ? '<p class="hint">Tick the points you got.</p>' : '') + '</div>';
    if (q.type === 'points') {
      if (exam) body = '<textarea class="scin" rows="3" data-s="' + esc(s.id) + '" data-k="' + esc(q.k) + '" placeholder="Your answer (optional notes)">' + esc(a.text || '') + '</textarea>';
      else if (a.shown || review) { body = (a.text ? '<p class="yours">You wrote: ' + esc(a.text) + '</p>' : '') + pointsBox(true); if (review && !a.shown) a.shown = true; }
      else body = '<button class="btn small" data-a="scshow" data-s="' + esc(s.id) + '" data-k="' + esc(q.k) + '">Show key points</button>';
    } else if (typeMode) {
      if (exam || !a.checked) {
        body = '<div class="scrow"><input class="scin" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" data-s="' + esc(s.id) + '" data-k="' + esc(q.k) + '" value="' + esc(a.text || '') + '" placeholder="Type your answer">' +
          (exam ? '' : '<button class="btn small primary" data-a="sccheck" data-s="' + esc(s.id) + '" data-k="' + esc(q.k) + '">Check</button>') + '</div>';
        if (review) body += '<p class="yours none">Not answered</p>' + answerBox() + selfBtns(s, q);
      } else {
        const ok = a.self != null ? a.self : a.right;
        body = '<p class="verdict ' + (ok ? 'good' : 'bad') + '">' + (ok ? I.check : I.x) + '<span>' + esc(a.text || '(blank)') + '</span></p>' + answerBox() +
          (!a.right && a.self == null ? '<button class="linkbtn" data-a="scself" data-v="1" data-s="' + esc(s.id) + '" data-k="' + esc(q.k) + '">My answer means the same, count it</button>' : '');
      }
    } else { // reveal and self-mark
      if (exam) body = '<p class="hint">Say or write your answer, then mark it after the steeplechase.</p>';
      else if (a.shown || review) body = answerBox() + selfBtns(s, q);
      else body = '<button class="btn small" data-a="scshow" data-s="' + esc(s.id) + '" data-k="' + esc(q.k) + '">Show answer</button>';
    }
    return '<div class="scq"><p class="qt"><b>' + esc(q.k) + '.</b> ' + esc(q.text) + m + '</p>' + body + '</div>';
  }
  function selfBtns(s, q) {
    const a = (SC.run || SC.last).ans[s.id] || {}, v = (a[q.k] || {}).self;
    return '<div class="selfmark"><button class="btn small' + (v === true ? ' on good' : '') + '" data-a="scself" data-v="1" data-s="' + esc(s.id) + '" data-k="' + esc(q.k) + '">' + I.check + 'Got it</button>' +
      '<button class="btn small' + (v === false ? ' on bad' : '') + '" data-a="scself" data-v="0" data-s="' + esc(s.id) + '" data-k="' + esc(q.k) + '">' + I.x + 'Missed it</button></div>';
  }
  function mcqBlock(s) {
    if (!s.mcq || !s.mcq.length) return '';
    const R = SC.run, open = R.mcqOpen === s.id;
    if (!open) return '<button class="btn small ghost scmcqbtn" data-a="scmcq" data-s="' + esc(s.id) + '">' + I.spark + 'Practise this slide (' + s.mcq.length + ' MCQ' + (s.mcq.length === 1 ? '' : 's') + ')</button>';
    return '<div class="scmcq">' + s.mcq.map((q, qi) => {
      const pick = (R.mcqAns || {})[s.id + ':' + qi];
      return '<div class="mq"><p class="qt">' + esc(q.stem) + '</p>' + q.options.map(o => {
        const cls = pick ? (o.k === q.answer ? ' right' : o.k === pick ? ' wrong' : '') : '';
        return '<button class="opt' + cls + '" data-a="scmcqpick" data-s="' + esc(s.id) + '" data-q="' + qi + '" data-k="' + esc(o.k) + '"' + (pick ? ' disabled' : '') + '><b>' + esc(o.k) + '</b><span>' + esc(o.t) + '</span></button>';
      }).join('') + (pick ? '<div class="scans">' + (pick !== q.answer && q.notes && q.notes[pick] ? '<p><b>Your pick:</b> ' + esc(q.notes[pick]) + '</p>' : '') + '<p><b>Answer ' + esc(q.answer) + ':</b> ' + esc(q.why || '') + '</p></div>' : '') + '</div>';
    }).join('') + '</div>';
  }

  /* ---------- views ---------- */
  function crumbsTo(r, extra) { return D.crumbs(D.trail(r, 'course').concat(extra || [])); }
  const base = r => D.baseHash(r, 'course') + '/sc';
  function vHome(r) {
    const saved = store.get(SAVE, null);
    const resume = saved ? '<div class="resume"><div class="txt"><span class="t">Continue: ' + esc(COLL[saved.coll]) + ' · ' + esc(saved.label) + '</span><span class="s">Station ' + (saved.idx + 1) + ' of ' + saved.ids.length + '</span></div><button class="btn small" data-a="scdiscard">Discard</button><button class="btn primary small" data-a="scresume">' + I.play + 'Resume</button></div>' : '';
    const hist = store.get('dq.sc.hist.' + r.year + '/' + r.course, []).slice(0, 5);
    return D.wrap(D.topbar() + crumbsTo(r, [{ label: 'Steeplechase', href: base(r) }]) + '<h1>Steeplechase</h1><p class="lead">Photomicrograph stations, as in the practical exam. Identify, label and explain.</p>' + resume +
      '<div class="list">' + ['past', 'originals'].map(k => '<a class="row" href="' + base(r) + '/' + k + '"><span class="ico">' + (k === 'past' ? I.archive : I.spark) + '</span><span class="txt"><span class="t">' + COLL[k] + '</span><span class="s">' + COLL_SUB[k] + '</span></span><span class="chev">' + I.chev + '</span></a>').join('') + '</div>' +
      (hist.length ? '<h2>Your recent scores</h2><div class="history">' + hist.map(h => '<div class="hi"><b>' + h.pct + '%</b><span>' + esc(COLL[h.coll]) + ' · ' + esc(h.label) + '<br><small>' + h.got + '/' + h.max + ' marks · ' + esc(new Date(h.at).toLocaleDateString()) + '</small></span></div>').join('') + '</div>' : ''));
  }
  function vColl(r, d) {
    const coll = r.sc[0], count = {}, setCount = {};
    d.stations.forEach(s => { count[s.system] = (count[s.system] || 0) + 1; if (s.set) setCount[s.set] = (setCount[s.set] || 0) + 1; });
    const sys = (d.systems || []).filter(x => count[x.id]).map(x => '<a class="row" href="' + base(r) + '/' + coll + '/sys/' + x.id + '"><span class="ico">' + D.emo(x.emo || '🔬') + '</span><span class="txt"><span class="t">' + esc(x.title) + '</span><span class="s n">' + count[x.id] + ' station' + (count[x.id] === 1 ? '' : 's') + '</span></span><span class="chev">' + I.chev + '</span></a>').join('');
    const sets = (d.sets || []).filter(x => setCount[x.id]).map(x => '<a class="row" href="' + base(r) + '/' + coll + '/set/' + x.id + '"><span class="ico">' + I.folders + '</span><span class="txt"><span class="t">' + esc(x.title) + '</span><span class="s">' + esc(x.sub || 'Full set, in exam order') + '</span><span class="s n">' + setCount[x.id] + ' stations</span></span><span class="chev">' + I.chev + '</span></a>').join('');
    return D.wrap(D.topbar() + crumbsTo(r, [{ label: 'Steeplechase', href: base(r) }, { label: COLL[coll], href: base(r) + '/' + coll }]) + '<h1>' + COLL[coll] + '</h1>' +
      (d.stations.length ? '' : '<p class="empty">Stations are being checked and will appear here soon.</p>') +
      (sets ? '<h2>Full sets</h2><div class="list">' + sets + '</div>' : '') + (sys ? '<h2>By system</h2><div class="list">' + sys + '</div>' : ''));
  }
  function seg(name, opts, cur) { return '<div class="seg" role="radiogroup">' + opts.map(([v, t]) => '<button role="radio" aria-checked="' + (String(cur) === String(v)) + '" class="' + (String(cur) === String(v) ? 'on' : '') + '" data-a="scset" data-f="' + name + '" data-v="' + v + '">' + t + '</button>').join('') + '</div>'; }
  function vSetup(r, d) {
    const coll = r.sc[0], scope = r.sc[1], id = r.sc[2], s = getSetup();
    const n = d.stations.filter(x => scope === 'set' ? x.set === id : x.system === id).length;
    const title = scope === 'set' ? ((d.sets || []).find(x => x.id === id) || {}).title : ((d.systems || []).find(x => x.id === id) || {}).title;
    const timerOpts = [['off', 'Off'], ['1', '1 min'], ['2', '2 min'], ['3', '3 min'], ['5', '5 min'], ['custom', 'Custom']].filter(o => !(s.mode === 'exam' && o[0] === 'off'));
    const counts = [['all', 'All ' + n]].concat([5, 10, 20].filter(c => c < n).map(c => [String(c), String(c)]));
    return D.wrap(D.topbar() + crumbsTo(r, [{ label: 'Steeplechase', href: base(r) }, { label: COLL[coll], href: base(r) + '/' + coll }, { label: title || id, href: location.hash }]) +
      '<h1>' + esc(title || id) + '</h1><p class="lead">' + n + ' station' + (n === 1 ? '' : 's') + (scope === 'set' ? ' · in exam order' : ' · shuffled') + '</p>' +
      '<div class="setup">' +
      '<div class="field"><span class="lbl">Mode</span>' + seg('mode', [['practice', 'Practice'], ['exam', 'Exam']], s.mode) +
      '<p class="hint">' + (s.mode === 'exam' ? 'Timed, moves on by itself, no going back. Marked at the end.' : 'Check each station as you go. Move freely.') + '</p></div>' +
      '<div class="field"><span class="lbl">Time per station</span>' + seg('timer', timerOpts, s.mode === 'exam' && s.timer === 'off' ? '3' : s.timer) +
      (s.timer === 'custom' ? '<div class="scrow"><input type="number" class="sccustom" min="0.5" max="30" step="0.5" value="' + esc(s.timerMin) + '" aria-label="Minutes per station"><span>minutes</span></div>' : '') + '</div>' +
      '<div class="field"><span class="lbl">Identify questions</span>' + seg('answer', [['type', 'Type my answer'], ['reveal', 'Reveal & self-mark']], s.answer) + '</div>' +
      (counts.length > 1 ? '<div class="field"><span class="lbl">Stations</span>' + seg('count', counts, s.count) + '</div>' : '') +
      '</div><button class="btn primary big" data-a="scstart" data-scope="' + scope + '" data-id="' + esc(id) + '"' + (n ? '' : ' disabled') + '>' + I.play + 'Start</button>');
  }
  const lead = s => s.lead ? '<p class="sclead">' + esc(s.lead) + '</p>' : '';
  // stations without a micrograph (recalled questions, definitions) use a single text column
  const body = (s, right) => s.image ? '<div class="scgrid"><div class="scleft">' + figure(s) + (s.caption ? '<p class="cap">' + esc(s.caption) + '</p>' : '') + '</div>' + right + '</div>' : '<div class="sctext">' + right + '</div>';
  function vRun() {
    const R = SC.run, s = st(), exam = R.settings.mode === 'exam', last = R.idx === R.ids.length - 1;
    const head = '<div class="schead"><button class="iconbtn" data-a="scexit" aria-label="Exit">' + I.x + '</button><span class="pos">Station ' + (R.idx + 1) + ' <small>of ' + R.ids.length + '</small></span>' +
      (timed(R) ? '<span class="sctime" id="sctime">' + D.fmtTime(R.left != null ? R.left : secs(R)) + '</span>' : '<span></span>') + '</div>' +
      '<div class="progress"><div style="width:' + Math.round((R.idx + 1) / R.ids.length * 100) + '%"></div></div>';
    const nav = '<div class="scnav">' + (!exam && R.idx > 0 ? '<button class="btn" data-a="scprev">' + I.arrowL + 'Previous</button>' : '<span></span>') +
      '<button class="btn primary" data-a="' + (last ? 'scfinish' : 'scnext') + '">' + (last ? 'Finish' : 'Next station') + I.arrowR + '</button></div>';
    return '<div class="wrap scwrap" id="main">' + head + body(s, '<div class="scright">' + lead(s) + s.questions.map(q => qBlock(s, q, false)).join('') + (exam ? '' : mcqBlock(s)) + '</div>') + nav + '</div>';
  }
  function vResults() {
    const R = SC.last, d = SC.data[R.coll], t = total(R);
    const rows = R.ids.map((id, i) => {
      const s = d.byId[id]; let got = 0, max = 0, open = 0; s.questions.forEach(q => { const m = marks(s, q.k); got += m[0]; max += m[1]; if (!m[2]) open++; });
      return '<a class="row" href="#/sc/review/' + i + '"><span class="ico scnum">' + (i + 1) + '</span><span class="txt"><span class="t">' + esc(s.title || 'Station ' + (i + 1)) + '</span><span class="s">' + Math.round(got * 10) / 10 + '/' + max + ' marks' + (open ? ' · ' + open + ' to mark' : '') + '</span></span><span class="chev">' + I.chev + '</span></a>';
    }).join('');
    const back = D.baseHash(R.route, 'course') + '/sc/' + R.coll;
    return D.wrap(D.topbar() + '<section class="scresult"><span class="qb">STEEPLECHASE</span><b>' + t.pct + '%</b><span>' + t.got + ' / ' + t.max + ' marks · ' + esc(R.label) + '</span>' +
      (t.open ? '<p class="hint">' + t.open + ' answer' + (t.open === 1 ? '' : 's') + ' still to self-mark. Open a station to tick your key points; your score updates as you go.</p>' : '') + '</section>' +
      '<h2>Stations</h2><div class="list">' + rows + '</div><div class="scnav"><a class="btn" href="' + back + '">Done</a><button class="btn primary" data-a="scretry">Try again</button></div>');
  }
  function vReview(i) {
    const R = SC.last, d = SC.data[R.coll], s = d.byId[R.ids[i]];
    const nav = '<div class="scnav">' + (i > 0 ? '<a class="btn" href="#/sc/review/' + (i - 1) + '">' + I.arrowL + 'Previous</a>' : '<a class="btn" href="#/sc/results">Results</a>') +
      (i < R.ids.length - 1 ? '<a class="btn primary" href="#/sc/review/' + (i + 1) + '">Next' + I.arrowR + '</a>' : '<a class="btn primary" href="#/sc/results">Results</a>') + '</div>';
    return '<div class="wrap scwrap" id="main"><div class="schead"><a class="iconbtn" href="#/sc/results" aria-label="Back to results">' + I.back + '</a><span class="pos">Review · Station ' + (i + 1) + ' <small>of ' + R.ids.length + '</small></span><span></span></div>' +
      body(s, '<div class="scright">' + lead(s) + s.questions.map(q => qBlock(s, q, true)).join('') + '</div>') + nav + '</div>';
  }

  /* ---------- zoom viewer ---------- */
  function openZoom() {
    const R = SC.run || SC.last, s = location.hash.indexOf('#/sc/review/') === 0 ? SC.data[R.coll].byId[R.ids[+location.hash.split('/').pop()]] : st();
    SC.zoom = 1; const z = document.createElement('div'); z.className = 'sczoom'; z.setAttribute('role', 'dialog'); z.setAttribute('aria-label', 'Enlarged image');
    z.innerHTML = '<div class="zbar"><button class="iconbtn" data-z="-" aria-label="Zoom out">−</button><button class="iconbtn" data-z="+" aria-label="Zoom in">+</button><button class="iconbtn" data-z="x" aria-label="Close">' + I.x + '</button></div><div class="zpane"><div class="zin">' + figure(s, true) + '</div></div>';
    const zin = z.querySelector('.zin'), set = v => { SC.zoom = Math.max(1, Math.min(4, v)); zin.style.width = SC.zoom * 100 + '%'; };
    z.addEventListener('click', e => { const b = e.target.closest('[data-z]'); if (!b) return; if (b.dataset.z === 'x') z.remove(); else set(SC.zoom + (b.dataset.z === '+' ? .75 : -.75)); });
    let lastTap = 0; z.querySelector('.zpane').addEventListener('pointerup', () => { const t = Date.now(); if (t - lastTap < 300) set(SC.zoom > 1 ? 1 : 2.5); lastTap = t; });
    document.addEventListener('keydown', function esc_(e) { if (e.key === 'Escape') { z.remove(); document.removeEventListener('keydown', esc_); } });
    document.body.appendChild(z); z.querySelector('[data-z="x"]').focus();
  }

  /* ---------- public API used by app.js ---------- */
  window.DQSC = {
    async view(r) {
      stopTimer();
      const sub = r.sc || [];
      if (r.scTop === 'run') { if (!SC.run) return null; await load(SC.run.coll); return vRun(); }
      if (r.scTop === 'results') { if (!SC.last) return null; return vResults(); }
      if (r.scTop === 'review') { if (!SC.last) return null; const i = Math.max(0, Math.min(SC.last.ids.length - 1, +sub[0] || 0)); return vReview(i); }
      if (!sub[0]) return vHome(r);
      const d = await load(sub[0] === 'originals' ? 'originals' : 'past');
      if (sub[1] === 'sys' || sub[1] === 'set') return vSetup(r, d);
      return vColl(r, d);
    },
    after(r) {
      if (r.scTop === 'run') { startTimer(); prefetch(); const R = SC.run; if (R.settings.mode === 'exam') { const f = document.querySelector('.scin'); if (f && window.innerWidth > 900) f.focus(); } }
    },
    click(act, el) {
      const R = SC.run;
      switch (act) {
        case 'scset': { const s = getSetup(); s[el.dataset.f] = el.dataset.v; if (el.dataset.f === 'mode') s.timer = s.mode === 'exam' ? (s.timer === 'off' ? '3' : s.timer) : 'off'; store.set(SETUP, s); D.render(); break; }
        case 'scstart': {
          const r = D.route(), s = getSetup(); const c = document.querySelector('.sccustom'); if (c) s.timerMin = +c.value || 3;
          if (s.mode === 'exam' && s.timer === 'off') s.timer = '3'; store.set(SETUP, s);
          SC.run = newRun(r, SC.data[r.sc[0] === 'originals' ? 'originals' : 'past'], el.dataset.scope, el.dataset.id, s); save(); D.go('#/sc/run'); break;
        }
        case 'scresume': { SC.run = store.get(SAVE, null); if (!SC.run) return D.render(); load(SC.run.coll).then(() => D.go('#/sc/run')); break; }
        case 'scdiscard': store.del(SAVE); D.toast('Saved steeplechase discarded'); D.render(); break;
        case 'scnext': commitTyped(); next(); break;
        case 'scprev': commitTyped(); R.idx--; R.left = null; save(); D.go('#/sc/run'); break;
        case 'scfinish': commitTyped(); if (R.settings.mode === 'exam' || confirm('Finish and see your score?')) finish(); break;
        case 'scexit': commitTyped(); save(); stopTimer(); D.go(D.baseHash(R.route, 'course') + '/sc'); D.toast('Progress saved'); break;
        case 'sccheck': { const inp = el.parentNode.querySelector('.scin'), a = A(el.dataset.s, el.dataset.k), q = SC.data[R.coll].byId[el.dataset.s].questions.find(x => x.k === el.dataset.k);
          a.text = inp.value; a.checked = true; a.right = isRight(q, a.text); save(); D.render(); break; }
        case 'scshow': { commitTyped(); A(el.dataset.s, el.dataset.k).shown = true; save(); D.render(); break; }
        case 'scself': { const Rx = SC.run || SC.last; Rx.ans[el.dataset.s] = Rx.ans[el.dataset.s] || {}; const a = Rx.ans[el.dataset.s][el.dataset.k] = Rx.ans[el.dataset.s][el.dataset.k] || {}; a.self = el.dataset.v === '1'; if (SC.run) save(); D.render(); break; }
        case 'sctick': { const Rx = SC.run || SC.last; Rx.ans[el.dataset.s] = Rx.ans[el.dataset.s] || {}; const a = Rx.ans[el.dataset.s][el.dataset.k] = Rx.ans[el.dataset.s][el.dataset.k] || {}; a.tick = a.tick || {}; a.tick[el.dataset.i] = el.checked; a.shown = true; if (SC.run) save(); break; }
        case 'scmcq': R.mcqOpen = el.dataset.s; D.render(); break;
        case 'scmcqpick': R.mcqAns = R.mcqAns || {}; R.mcqAns[el.dataset.s + ':' + el.dataset.q] = el.dataset.k; D.render(); break;
        case 'sczoom': openZoom(); break;
        case 'scretry': { const L = SC.last; SC.run = Object.assign({}, L, { ids: L.ids.slice(), idx: 0, ans: {}, left: null, finished: false, started: Date.now(), mcqAns: {}, mcqOpen: null }); save(); D.go('#/sc/run'); break; }
      }
    },
    keydown(e) {
      if (e.key === 'Enter' && e.target.classList.contains('scin') && e.target.tagName === 'INPUT') {
        e.preventDefault(); const b = e.target.parentNode.querySelector('[data-a="sccheck"]'); if (b) b.click(); else { const n = document.querySelector('[data-a="scnext"],[data-a="scfinish"]'); const ins = [...document.querySelectorAll('input.scin')], i = ins.indexOf(e.target); if (ins[i + 1]) ins[i + 1].focus(); else if (n) n.click(); }
      }
    },
    stop: stopTimer,
    _isRight: isRight, _norm: norm
  };
})();
