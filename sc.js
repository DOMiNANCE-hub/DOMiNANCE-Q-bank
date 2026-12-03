/* DOMiNANCE Q Bank: Steeplechase (photomicrograph stations), flashcard style.
   Loaded on demand by app.js. Data: data/steeplechase/{past,originals}.json.
   Routes: #/<year>/<course>/sc                       home (collections + review deck)
           #/<year>/<course>/sc/<coll>                systems + past sets
           #/<year>/<course>/sc/<coll>/<sys|set>/<id> setup   (coll "deck" = review deck)
           #/sc/run · #/sc/results
   Flow per station: question side -> Show answer (Flashcard) or Check (Type: one-word
   answers auto-checked) -> answer side -> rate Didn't know / Partly / Got it / Mastered.
   Weak stations come back once at the end and go to the Review deck. No AI marking. */
(function () {
  'use strict';
  const D = window.DQ, esc = D.esc, store = D.store, I = D.I;
  const COLL = { past: 'Past stations', originals: 'DOMiNANCE Originals', gross: 'Gross past stations', grossorig: 'Gross DOMiNANCE Originals', theory: 'Theory stations', deck: 'Review deck' };
  const COLL_SUB = { past: 'Stations from past steeplechases, as set', originals: 'Our own stations from the micrograph pool', gross: 'Bones, models and cadaveric specimens from past practicals', grossorig: 'Our own stations on real-bone photos', theory: 'No pictures: picture it from the description' };
  const RATE = [['dk', "Didn't know", 'bad'], ['partly', 'Partly', 'warn'], ['got', 'Got it', 'good'], ['mastered', 'Mastered', 'great']];
  const DUE_DAYS = { dk: 0, partly: 1, got: 3 }; // mastered leaves the deck
  const SC = { data: {}, run: null, last: null, timer: 0, zoom: 1 };
  const TAB = 'dq.sc.tab', SAVE = 'dq.sc.run', SETUP = 'dq.sc.setup', DECK = 'dq.sc.deck';
  const defSetup = { mode: 'practice', timer: 'off', timerMin: 3, answer: 'reveal', count: 'all' };
  const getSetup = () => Object.assign({}, defSetup, store.get(SETUP, {}));
  const deck = () => store.get(DECK, {});
  const dueIds = () => { const d = deck(), now = Date.now(); return Object.keys(d).filter(k => d[k].due <= now); };

  /* ---------- data ---------- */
  function load(coll) {
    if (SC.data[coll]) return Promise.resolve(SC.data[coll]);
    return D.getJSON('data/steeplechase/' + coll + '.json').then(d => {
      d.stations = (d.stations || []).filter(s => !s.hidden);
      d.byId = {}; d.stations.forEach(s => { s.coll = coll; d.byId[s.id] = s; });
      SC.data[coll] = d; return d;
    });
  }
  const loadLearn = () => SC.learn ? Promise.resolve(SC.learn) : (SC.learnP = SC.learnP || D.getJSON('data/steeplechase/learn.json').then(l => (SC.learn = l), () => (SC.learn = {})));
  // load only the collections a screen needs; the rest arrive in the background
  const collsFor = (r) => { const sub = r.sc || [];
    if (r.scTop === 'run' || r.scTop === 'results') { const R = r.scTop === 'run' ? SC.run || store.get(SAVE, null) : SC.last; return [...new Set(((R && R.keys) || []).map(k => String(k).split('|')[0]))]; }
    if (sub[0] === 'deck') return ['past', 'originals', 'gross', 'grossorig', 'theory'];
    if (COLL_SUB[sub[0]]) return [sub[0]];
    return []; };
  const loadAll = () => Promise.all([load('past'), load('originals'), load('gross'), load('grossorig'), load('theory')]);
  const learnOf = s => (typeof s.learn === 'string' ? (SC.learn || {})[s.learn] : s.learn) || null;
  const byKey = key => { const [c, id] = String(key).split('|'); return SC.data[c] && SC.data[c].byId[id]; };
  const keyOf = s => s.coll + '|' + s.id;

  /* ---------- answer checking (typed one-word answers only) ---------- */
  const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').replace(/\b(the|a|an|of|its|is|are)\b/g, ' ')
    .replace(/(\w{4,})s\b/g, '$1').replace(/ae/g, 'e').replace(/oe/g, 'e').replace(/(\w{3,})re\b/g, '$1er')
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
  // 'exact' | 'close' (one slip in a long word, still counts) | false
  function check(q, input) {
    const v = norm(input); if (!v) return false;
    const ok = [q.answer].concat(q.accept || []).map(norm).filter(Boolean);
    if (ok.includes(v)) return 'exact';
    return ok.some(a => a.length >= 8 && lev1(a, v)) ? 'close' : false;
  }
  const typable = q => q.type === 'short';

  /* ---------- run state ---------- */
  function newRun(r, scope, id, st) {
    let list;
    if (r.sc[0] === 'deck') list = D.shuffle(dueIds().map(byKey).filter(Boolean));
    else {
      const d = SC.data[r.sc[0]];
      list = d.stations.filter(s => scope === 'set' ? s.set === id : s.system === id);
      list = scope === 'sys' ? D.shuffle(list) : list.sort((a, b) => (a.order || 0) - (b.order || 0));
    }
    if (st.count !== 'all') list = list.slice(0, +st.count);
    const d = SC.data[r.sc[0]] || {};
    const title = r.sc[0] === 'deck' ? 'Review deck' : scope === 'set' ? ((d.sets || []).find(x => x.id === id) || {}).title : ((d.systems || []).find(x => x.id === id) || {}).title;
    return { v: 2, route: { year: r.year, sem: r.sem, course: r.course }, coll: r.sc[0], label: title || id, settings: st,
      keys: list.map(keyOf), idx: 0, typed: {}, shown: {}, rating: {}, requeued: {}, left: null, started: Date.now() };
  }
  const save = () => { const R = SC.run; if (R) store.set(SAVE, R); else store.del(SAVE); };
  const cur = () => byKey(SC.run.keys[SC.run.idx]);
  const exam = R => R.settings.mode === 'exam';
  const timed = R => exam(R) || R.settings.timer !== 'off';
  const secs = R => Math.round(60 * (R.settings.timer === 'custom' ? +R.settings.timerMin || 3 : R.settings.timer === 'off' ? 3 : +R.settings.timer));
  function suggest(s, R) { // pre-selected rating in Type mode, from the auto-checked answers
    const qs = s.questions.filter(typable); if (!qs.length || R.settings.answer !== 'type') return null;
    const right = qs.filter(q => (R.typed[keyOf(s) + ':' + q.k] || {}).res).length;
    return right === qs.length ? 'got' : right ? 'partly' : 'dk';
  }
  function rate(key, val) {
    const R = SC.run; R.rating[key] = val;
    // weak stations come back once at the end of this session
    if ((val === 'dk' || val === 'partly') && !R.requeued[key] && !exam(R)) { R.requeued[key] = 1; R.keys.push(key); }
    const dk = deck();
    if (val === 'mastered') delete dk[key];
    else dk[key] = { r: val, due: Date.now() + DUE_DAYS[val] * 864e5, n: ((dk[key] || {}).n || 0) + 1 };
    store.set(DECK, dk);
  }

  /* ---------- timer ---------- */
  function stopTimer() { clearInterval(SC.timer); SC.timer = 0; }
  function startTimer() {
    stopTimer(); const R = SC.run; if (!R || !timed(R) || R.shown[R.idx]) return;
    if (R.left == null) R.left = secs(R);
    SC.timer = setInterval(() => {
      R.left--; const el = document.getElementById('sctime');
      if (el) { el.textContent = D.fmtTime(Math.max(0, R.left)); el.classList.toggle('low', R.left <= 15); }
      if (R.left % 5 === 0) save();
      if (R.left <= 0) { stopTimer(); commitTyped(); if (exam(R)) { D.toast(R.idx < R.keys.length - 1 ? 'Time! Next station' : 'Time! Finished'); go(1); } else reveal(); }
    }, 1000);
  }
  function go(step) {
    const R = SC.run; commitTyped();
    if (R.idx + step >= R.keys.length) return finish();
    R.idx = Math.max(0, R.idx + step); R.left = null; save(); D.render(); window.scrollTo(0, 0);
  }
  function markTyped(k, s) { s.questions.filter(typable).forEach(q => { const t = SC.run.typed[k + ':' + q.k]; if (t && t.text && t.res !== 'self') t.res = check(q, t.text); }); }
  function reveal() {
    const R = SC.run, s = cur(); commitTyped(); stopTimer();
    markTyped(keyOf(s), s); R.shown[R.idx] = true; save(); D.render();
  }
  function finish() {
    const R = SC.run; stopTimer(); commitTyped();
    if (exam(R) && !R.reviewing) { // exam: go back through every station to see answers and rate
      R.reviewing = true; R.idx = 0; R.keys.forEach((k, i) => { markTyped(k, byKey(k)); R.shown[i] = true; });
      save(); D.render(); window.scrollTo(0, 0); return;
    }
    SC.last = R; SC.run = null; store.del(SAVE);
    const c = { dk: 0, partly: 0, got: 0, mastered: 0 }; Object.values(R.rating).forEach(v => c[v]++);
    const n = Object.keys(R.rating).length, pct = n ? Math.round((c.got + c.mastered) / n * 100) : 0, ck = R.route.year + '/' + R.route.course;
    const hist = store.get('dq.sc.hist.' + ck, []); hist.unshift({ pct, label: R.label, coll: R.coll, n, at: Date.now() }); store.set('dq.sc.hist.' + ck, hist.slice(0, 20));
    R.counts = c; R.pct = pct; D.go('#/sc/results');
  }
  function commitTyped() {
    const R = SC.run; if (!R) return;
    document.querySelectorAll('.scin').forEach(inp => { const k = inp.dataset.key; R.typed[k] = Object.assign(R.typed[k] || {}, { text: inp.value }); });
  }

  /* ---------- image stage ---------- */
  function figure(s, big) {
    const im = s.image; if (!im) return '';
    const w = im.w, h = im.h, r = Math.max(w, h) / 60;
    const pts = (s.pointers || []).map(p => {
      const x = p.x * w, y = p.y * h, lx = (p.lx != null ? p.lx : Math.min(.95, p.x + .08)) * w, ly = (p.ly != null ? p.ly : Math.max(.05, p.y - .08)) * h;
      return '<g class="scp"><line x1="' + lx + '" y1="' + ly + '" x2="' + x + '" y2="' + y + '" stroke-width="' + r / 4 + '"/><circle cx="' + x + '" cy="' + y + '" r="' + r / 3.2 + '"/>' +
        '<circle class="lab" cx="' + lx + '" cy="' + ly + '" r="' + r + '" stroke-width="' + r / 6 + '"/><text x="' + lx + '" y="' + ly + '" font-size="' + r * 1.15 + '">' + esc(p.l) + '</text></g>';
    }).join('');
    const srcset = im.src2x ? ' srcset="' + esc(im.src) + ' ' + w + 'w, ' + esc(im.src2x) + ' ' + (im.w2x || w * 2) + 'w" sizes="(min-width: 900px) 58vw, 100vw"' : '';
    const pic = '<div class="scpic" style="aspect-ratio:' + w + '/' + h + (big ? '' : ';width:min(100%,calc(75% * ' + (w / h).toFixed(4) + '))') + '"><img src="' + esc(im.src) + '"' + srcset + ' width="' + w + '" height="' + h + '" alt="' + esc(im.alt || 'Photomicrograph') + '" decoding="async" onload="this.parentNode.classList.add(\'ok\')" onerror="if(!this.dataset.retried){this.dataset.retried=1;this.removeAttribute(\'srcset\');this.src=this.src.split(\'?\')[0]+\'?r=\'+Date.now()}else this.parentNode.classList.add(\'err\')"><span class="imgload" aria-hidden="true"><span class="spin"></span></span><button class="imgerr" data-a="scimgretry">Image didn\'t load. Tap to retry</button><svg viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">' + pts + '</svg></div>';
    const c = im.credit, cr = c ? '<p class="sccredit">Photo: ' + esc(c.by) + ', <a href="' + esc(c.url) + '" target="_blank" rel="noopener">Wikimedia Commons</a>, ' + esc(c.lic) + (c.note ? ' (' + esc(c.note) + ')' : '') + '</p>' : '';
    if (big) return '<div class="scfig big">' + pic + cr + '</div>';
    // fixed-shape stage: every image, whatever its shape, sits centred on the same dark stage
    return '<div class="scstage" data-a="sczoom" role="button" tabindex="0" aria-label="Enlarge image">' + pic + '<span class="zhint">' + I.search + 'Zoom</span></div>' + cr;
  }
  function prefetch() { const R = SC.run, n = byKey(R.keys[R.idx + 1] || ''); if (n && n.image) { const i = new Image(); i.decoding = 'async'; i.src = (n.image.src2x && innerWidth * (devicePixelRatio || 1) > n.image.w) ? n.image.src2x : n.image.src; } }

  /* ---------- station views ---------- */
  const lead = s => s.lead ? '<p class="sclead">' + esc(s.lead) + '</p>' : '';
  const layout = (s, side) => s.image ? '<div class="scgrid"><div class="scleft">' + figure(s) + '</div><div class="scright">' + side + '</div></div>' : '<div class="sctext">' + side + '</div>';
  function qSide(s, R) {
    const k = keyOf(s), typeMode = R.settings.answer === 'type';
    return lead(s) + '<ol class="scqs">' + s.questions.map(q => '<li><span class="qk">' + esc(q.k) + '.</span><div><p>' + esc(q.text) + '</p>' +
      (typeMode && typable(q) ? '<input class="scin" data-key="' + esc(k + ':' + q.k) + '" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" placeholder="Type your answer" value="' + esc((R.typed[k + ':' + q.k] || {}).text || '') + '">' : '') +
      '</div></li>').join('') + '</ol>' +
      (exam(R) ? '' : '<p class="hint center">' + (typeMode && s.questions.some(typable) ? 'Type the one-word answers and think through the rest.' : 'Answer in your head or on paper first.') + '</p>' +
        '<button class="btn primary big" data-a="screveal">' + (typeMode && s.questions.some(typable) ? 'Check answers' : 'Show answer') + '</button>');
  }
  function aSide(s, R) {
    const k = keyOf(s);
    const spec = s.name ? '<div class="specimen"><span>' + (s.image ? 'Specimen' : 'Topic') + '</span><b>' + esc(s.name) + '</b></div>' : '';
    const cards = s.questions.map(q => {
      const t = R.typed[k + ':' + q.k];
      let mine = '';
      if (R.settings.answer === 'type' && typable(q)) {
        const res = t && t.res, txt = t && t.text;
        mine = '<p class="mine ' + (res ? 'good' : 'bad') + '">' + (res ? I.check : I.x) + '<span>' + (txt ? esc(txt) : '<i>No answer</i>') + '</span>' + (res === 'close' ? '<small>Almost: check the spelling</small>' : '') +
          (!res && txt ? '<button class="linkbtn" data-a="sccount" data-key="' + esc(k + ':' + q.k) + '">Means the same? Count it</button>' : '') + '</p>';
      }
      const body = q.type === 'points' && q.points && q.points.length ? '<ul class="pts">' + q.points.map(p => '<li>' + esc(p) + '</li>').join('') + '</ul>' + (q.need && q.need < q.points.length ? '<small class="any">Any ' + q.need + ' of these</small>' : '')
        : '<p class="ans">' + esc(q.answer || '') + '</p>';
      return '<div class="acard"><p class="aq"><b>' + esc(q.k) + '.</b> ' + esc(q.text) + '</p>' + mine + body + '</div>';
    }).join('');
    const more = s.learn || s.questions.some(q => q.explain) ? '<button class="btn ghost small morebtn" data-a="sclearn">' + I.book + 'Learn more</button>' : '';
    const sug = suggest(s, R), curR = R.rating[k];
    const rateRow = '<p class="hint center">How did you do?</p><div class="rate">' + RATE.map(([v, t, c], i) => '<button class="rb ' + c + (curR === v ? ' on' : !curR && sug === v ? ' sug' : '') + '" data-a="scrate" data-v="' + v + '"><kbd class="kn">' + (i + 1) + '</kbd>' + t + '</button>').join('') + '</div>';
    return lead(s) + spec + cards + more + (s.mcq && s.mcq.length && !exam(R) ? mcqBlock(s, R) : '') + rateRow;
  }
  function mcqBlock(s, R) {
    if (R.mcqOpen !== keyOf(s)) return '<button class="btn small ghost" data-a="scmcq">' + I.spark + 'Practise this slide (' + s.mcq.length + ' MCQ' + (s.mcq.length === 1 ? '' : 's') + ')</button>';
    return '<div class="scmcq">' + s.mcq.map((q, qi) => {
      const pick = (R.mcqAns || {})[keyOf(s) + ':' + qi];
      return '<div class="mq"><p class="qt">' + esc(q.stem) + '</p>' + q.options.map(o => '<button class="opt' + (pick ? (o.k === q.answer ? ' right' : o.k === pick ? ' wrong' : '') : '') + '" data-a="scmcqpick" data-q="' + qi + '" data-k="' + esc(o.k) + '"' + (pick ? ' disabled' : '') + '><b>' + esc(o.k) + '</b><span>' + esc(o.t) + '</span></button>').join('') +
        (pick ? '<div class="acard">' + (pick !== q.answer && q.notes && q.notes[pick] ? '<p><b>Your pick:</b> ' + esc(q.notes[pick]) + '</p>' : '') + '<p><b>Answer ' + esc(q.answer) + ':</b> ' + esc(q.why || '') + '</p></div>' : '') + '</div>';
    }).join('') + '</div>';
  }
  function vRun() {
    const R = SC.run, s = cur(), shown = !!R.shown[R.idx], last = R.idx === R.keys.length - 1;
    const extra = R.keys.length - R.keys.filter((k, i) => R.keys.indexOf(k) === i).length;
    const head = '<div class="schead"><button class="iconbtn" data-a="scexit" aria-label="Exit">' + I.x + '</button>' + (!exam(R) || R.reviewing ? '<button class="pos posbtn" data-a="scjumpto" aria-expanded="' + !!R.jumpOpen + '">' : '<span class="pos">') + (R.reviewing ? 'Review · ' : '') + 'Station ' + (R.idx + 1) + ' <small>of ' + R.keys.length + '</small>' + (!exam(R) || R.reviewing ? I.chev + '</button>' : '</span>') +
      (timed(R) && !shown ? '<span class="sctime" id="sctime">' + D.fmtTime(R.left != null ? R.left : secs(R)) + '</span>' : extra ? '<span class="again">' + extra + ' to repeat</span>' : '<span></span>') + '</div>' +
      '<div class="progress"><div style="width:' + Math.round((R.idx + 1) / R.keys.length * 100) + '%"></div></div>';
    const free = !exam(R) || R.reviewing;
    const nav = exam(R) && !R.reviewing ? '<div class="scnav"><span></span><button class="btn primary" data-a="scnext">' + (last ? 'Finish' : 'Next station') + I.arrowR + '</button></div>'
      : '<div class="scnav">' + (R.idx > 0 ? '<button class="btn ghost small" data-a="scprev">' + I.arrowL + 'Previous</button>' : '<span></span>') + (!last ? '<button class="btn ghost small" data-a="scskip">Skip' + I.arrowR + '</button>' : '<span></span>') + '</div>';
    const jump = free && R.jumpOpen ? '<div class="scjump" role="group" aria-label="Go to station">' + R.keys.map((k, i) => '<button class="' + (i === R.idx ? 'on ' : '') + (R.rating[k] ? 'r-' + R.rating[k] : R.shown[i] ? 'seen' : '') + '" data-a="scjump" data-i="' + i + '" aria-label="Station ' + (i + 1) + '">' + (i + 1) + '</button>').join('') + '</div>' : '';
    const kbd = '<p class="kbd sckbd" aria-hidden="true"><kbd>Space</kbd> ' + (shown ? 'next' : 'show answer') + (shown ? ' · <kbd>1</kbd>–<kbd>4</kbd> rate' : '') + (free ? ' · <kbd>←</kbd><kbd>→</kbd> move' : '') + (s.image ? ' · <kbd>Z</kbd> zoom' : '') + (shown ? ' · <kbd>L</kbd> learn more' : '') + '</p>';
    return '<div class="wrap scwrap" id="main">' + head + jump + layout(s, shown ? aSide(s, R) : qSide(s, R)) + nav + kbd + '</div>';
  }
  function vResults() {
    const R = SC.last, c = R.counts, back = D.baseHash(R.route, 'course') + '/sc';
    const bar = RATE.map(([v, t, cl]) => c[v] ? '<span class="' + cl + '" style="flex:' + c[v] + '"></span>' : '').join('');
    return D.wrap(D.topbar() + '<section class="scresult"><span class="qb">STEEPLECHASE</span><b>' + R.pct + '%</b><span>Got it or mastered · ' + esc(R.label) + '</span>' +
      '<div class="ratebar">' + bar + '</div><div class="ratekey">' + RATE.map(([v, t, cl]) => '<span class="' + cl + '">' + t + ' <b>' + c[v] + '</b></span>').join('') + '</div>' +
      (c.dk + c.partly + c.got ? '<p class="hint">Stations you didn\'t master are in your Review deck.</p>' : '') + '</section>' +
      '<div class="scnav"><a class="btn" href="' + back + '">Done</a><button class="btn primary" data-a="scretry">Go again</button></div>');
  }

  /* ---------- home, collection, setup ---------- */
  const base = r => D.baseHash(r, 'course') + '/sc';
  const crumbsTo = (r, extra) => D.crumbs(D.trail(r, 'course').concat(extra || []));
  const row = (href, ico, t, sub, cls) => '<a class="row' + (cls || '') + '" href="' + href + '"><span class="ico">' + ico + '</span><span class="txt"><span class="t">' + esc(t) + '</span><span class="s">' + sub + '</span></span><span class="chev">' + I.chev + '</span></a>';
  function vHome(r) {
    const saved = store.get(SAVE, null), due = dueIds().filter(k => !SC.data[String(k).split('|')[0]] || byKey(k)).length, total = Object.keys(deck()).length;
    const resume = saved && saved.v === 2 ? '<div class="resume"><div class="txt"><span class="t">Continue: ' + esc(saved.label) + '</span><span class="s">Station ' + (saved.idx + 1) + ' of ' + saved.keys.length + '</span></div><button class="btn small" data-a="scdiscard">Discard</button><button class="btn primary small" data-a="scresume">' + I.play + 'Resume</button></div>' : '';
    const deckRow = total ? (due ? row(base(r) + '/deck/all/due', I.refresh, 'Review deck', due + ' station' + (due === 1 ? '' : 's') + ' due now') : '<div class="row soon"><span class="ico">' + I.refresh + '</span><span class="txt"><span class="t">Review deck</span><span class="s">' + total + ' saved · nothing due right now</span></span></div>') : '';
    const hist = store.get('dq.sc.hist.' + r.year + '/' + r.course, []).slice(0, 5);
    const tab = store.get(TAB, 'micro');
    const tabs = '<div class="seg sctabs" role="tablist" aria-label="Steeplechase type">' + [['micro', 'Microanatomy'], ['gross', 'Gross anatomy'], ['theory', 'Theory']].map(([k, l]) => '<button role="tab" data-a="sctab" data-v="' + k + '" aria-pressed="' + (tab === k) + '" aria-selected="' + (tab === k) + '">' + l + '</button>').join('') + '</div>';
    const head = D.topbar() + crumbsTo(r, [{ label: 'Steeplechase', href: base(r) }]) + '<h1>Steeplechase</h1>' + tabs;
    if (tab === 'theory') { const td = SC.data.theory;
      if (!td) load('theory').then(() => D.render(), () => {});
      const sysRows = td ? td.systems.map(x => { const n = td.stations.filter(s => s.system === x.id).length; return row(base(r) + '/theory/sys/' + x.id, D.emo(x.emo), x.title, n + ' station' + (n === 1 ? '' : 's')); }).join('') : '';
      return D.wrap(head + '<p class="lead">Gross anatomy stations without pictures. Each one describes the specimen in words: picture it, then answer as you would at the station.</p>' + resume +
      '<div class="list">' + deckRow + row(base(r) + '/theory/set/tset-all', I.folders, 'All topics, mixed', td ? td.stations.length + ' stations' : 'Loading…') + sysRows + '</div>'); }
    if (tab === 'gross') return D.wrap(head + '<p class="lead">Spot stations on bones, models and cadaveric specimens, as in the gross anatomy practical.</p>' + resume +
      '<div class="list">' + deckRow + row(base(r) + '/gross', I.archive, 'Past stations', COLL_SUB.gross) +
      row(base(r) + '/grossorig', I.spark, 'DOMiNANCE Originals', COLL_SUB.grossorig) + '</div>');
    return D.wrap(head + '<p class="lead">Photomicrograph stations, as in the practical exam.</p>' + resume +
      '<div class="list">' + deckRow + ['past', 'originals'].map(k => row(base(r) + '/' + k, k === 'past' ? I.archive : I.spark, COLL[k], COLL_SUB[k])).join('') + '</div>' +
      (hist.length ? '<h2>Recent sessions</h2><div class="history">' + hist.map(h => '<div class="hi"><b>' + h.pct + '%</b><span>' + esc(h.label) + '<br><small>' + h.n + ' stations · ' + esc(new Date(h.at).toLocaleDateString()) + '</small></span></div>').join('') + '</div>' : ''));
  }
  function vColl(r, d) {
    const coll = r.sc[0], count = {}, setCount = {};
    d.stations.forEach(s => { count[s.system] = (count[s.system] || 0) + 1; if (s.set) setCount[s.set] = (setCount[s.set] || 0) + 1; });
    const sets = (d.sets || []).filter(x => setCount[x.id]).map(x => row(base(r) + '/' + coll + '/set/' + x.id, I.folders, x.title, setCount[x.id] + ' stations')).join('');
    const sys = (d.systems || []).filter(x => count[x.id]).map(x => row(base(r) + '/' + coll + '/sys/' + x.id, D.emo(x.emo || '🔬'), x.title, count[x.id] + ' station' + (count[x.id] === 1 ? '' : 's'))).join('');
    return D.wrap(D.topbar() + crumbsTo(r, [{ label: 'Steeplechase', href: base(r) }, { label: COLL[coll], href: base(r) + '/' + coll }]) + '<h1>' + COLL[coll] + '</h1>' +
      (d.stations.length ? '' : '<p class="empty">Stations are being checked and will appear here soon.</p>') +
      (sets ? '<h2>Full sets</h2><div class="list cols">' + sets + '</div>' : '') + (sys ? '<h2>By system</h2><div class="list cols">' + sys + '</div>' : ''));
  }
  const seg = (name, opts, curv) => '<div class="seg" role="radiogroup">' + opts.map(([v, t]) => '<button role="radio" aria-checked="' + (String(curv) === String(v)) + '" class="' + (String(curv) === String(v) ? 'on' : '') + '" data-a="scset" data-f="' + name + '" data-v="' + v + '">' + t + '</button>').join('') + '</div>';
  function vSetup(r) {
    const coll = r.sc[0], scope = r.sc[1], id = r.sc[2], s = getSetup(), isDeck = coll === 'deck', d = SC.data[coll] || {};
    const n = isDeck ? dueIds().filter(byKey).length : d.stations.filter(x => scope === 'set' ? x.set === id : x.system === id).length;
    const title = isDeck ? 'Review deck' : scope === 'set' ? ((d.sets || []).find(x => x.id === id) || {}).title : ((d.systems || []).find(x => x.id === id) || {}).title;
    const ex = s.mode === 'exam' && !isDeck;
    const timerOpts = [['off', 'Off'], ['1', '1 min'], ['2', '2 min'], ['3', '3 min'], ['5', '5 min'], ['custom', 'Custom']].filter(o => !(ex && o[0] === 'off'));
    const counts = [['all', 'All ' + n]].concat([5, 10, 20].filter(c => c < n).map(c => [String(c), String(c)]));
    return D.wrap(D.topbar() + crumbsTo(r, [{ label: 'Steeplechase', href: base(r) }].concat(isDeck ? [] : [{ label: COLL[coll], href: base(r) + '/' + coll }]).concat([{ label: title || id, href: location.hash }])) +
      '<h1>' + esc(title || id) + '</h1><p class="lead">' + n + ' station' + (n === 1 ? '' : 's') + (scope === 'set' ? ' · in exam order' : ' · shuffled') + '</p><div class="setup">' +
      (isDeck ? '' : '<div class="field"><span class="lbl">Mode</span>' + seg('mode', [['practice', 'Practice'], ['exam', 'Exam']], s.mode) + '<p class="hint">' + (ex ? 'Timed, moves on by itself, no going back. See answers and rate yourself at the end.' : 'See the answer after each station and rate yourself.') + '</p></div>') +
      '<div class="field"><span class="lbl">Answering</span>' + seg('answer', [['reveal', 'Flashcard'], ['type', 'Type one-word answers']], s.answer) + '</div>' +
      '<div class="field"><span class="lbl">Time per station</span>' + seg('timer', timerOpts, ex && s.timer === 'off' ? '3' : s.timer) +
      (s.timer === 'custom' ? '<div class="scrow"><input type="number" class="sccustom" min="0.5" max="30" step="0.5" value="' + esc(s.timerMin) + '" aria-label="Minutes per station"><span>minutes</span></div>' : '') + '</div>' +
      (counts.length > 1 ? '<div class="field"><span class="lbl">Stations</span>' + seg('count', counts, s.count) + '</div>' : '') +
      '</div><button class="btn primary big" data-a="scstart" data-scope="' + esc(scope) + '" data-id="' + esc(id) + '"' + (n ? '' : ' disabled') + '>' + I.play + 'Start</button>');
  }

  /* ---------- pop-ups: zoom and learn more ---------- */
  function sheet(cls, label, inner) {
    const z = document.createElement('div'); z.className = cls; z.setAttribute('role', 'dialog'); z.setAttribute('aria-modal', 'true'); z.setAttribute('aria-label', label); z.innerHTML = inner;
    const close = () => { z.remove(); document.removeEventListener('keydown', onKey); }, onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey); z.addEventListener('click', e => { if (e.target === z || e.target.closest('[data-close]')) close(); });
    document.body.appendChild(z); const f = z.querySelector('[data-close]'); if (f) f.focus(); return z;
  }
  function openZoom() {
    const st = cur(), im = st.image; if (!im) return;
    const z = sheet('sczoom', 'Enlarged image', '<div class="zbar"><span class="zt">' + esc(st.title || '') + '</span><span class="zlv" aria-live="polite">100%</span><button class="iconbtn" data-z="-" aria-label="Zoom out">−</button><button class="iconbtn" data-z="0" aria-label="Fit to screen">Fit</button><button class="iconbtn" data-z="+" aria-label="Zoom in">+</button><button class="iconbtn" data-close aria-label="Close">' + I.x + '</button></div><div class="zpane"><div class="zin">' + figure(st, true) + '</div></div><p class="zhelp">Pinch or use + and − to zoom · drag to move · double-tap to zoom in</p>');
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
    set(1);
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
      stopTimer();
      const sub = r.sc || [];
      if (r.scTop === 'run' && !SC.run) { const s = store.get(SAVE, null); if (s && s.v === 2) SC.run = s; } // reopened after a reload: carry on where they were
      await Promise.all(collsFor(r).map(load));
      if (r.scTop === 'run') return SC.run ? vRun() : null;
      if (r.scTop === 'results') return SC.last ? vResults() : null;
      if (!sub[0]) return vHome(r);
      if (sub[0] === 'deck' || sub[1] === 'sys' || sub[1] === 'set') return vSetup(r);
      return vColl(r, SC.data[COLL_SUB[sub[0]] ? sub[0] : 'past']);
    },
    after(r) { if (r.scTop === 'run' && SC.run) { startTimer(); prefetch(); }
      const idle = window.requestIdleCallback || (f => setTimeout(f, 400)); idle(() => { loadAll().catch(() => {}); loadLearn().catch(() => {}); }); },
    click(act, el) {
      const R = SC.run;
      switch (act) {
        case 'scset': { const s = getSetup(); s[el.dataset.f] = el.dataset.v; if (el.dataset.f === 'mode') s.timer = s.mode === 'exam' ? (s.timer === 'off' ? '3' : s.timer) : 'off'; store.set(SETUP, s); D.render(); break; }
        case 'scstart': {
          const r = D.route(), s = getSetup(), c = document.querySelector('.sccustom'); if (c) s.timerMin = +c.value || 3;
          if (r.sc[0] === 'deck') s.mode = 'practice';
          if (s.mode === 'exam' && s.timer === 'off') s.timer = '3';
          store.set(SETUP, Object.assign(getSetup(), { timerMin: s.timerMin }));
          SC.run = newRun(r, el.dataset.scope, el.dataset.id, s); save(); D.go('#/sc/run'); break;
        }
        case 'scresume': SC.run = store.get(SAVE, null); if (SC.run && SC.run.v === 2) D.go('#/sc/run'); else { SC.run = null; store.del(SAVE); D.render(); } break;
        case 'sctab': store.set(TAB, el.dataset.v); D.render(); break;
        case 'scdiscard': store.del(SAVE); D.toast('Saved session discarded'); D.render(); break;
        case 'screveal': reveal(); break;
        case 'scrate': rate(R.keys[R.idx], el.dataset.v); go(1); break;
        case 'scnext': go(1); break;
        case 'scprev': go(-1); break;
        case 'scskip': go(1); break;
        case 'scjumpto': R.jumpOpen = !R.jumpOpen; D.render(); break;
        case 'scjump': commitTyped(); R.idx = +el.dataset.i; R.jumpOpen = false; save(); D.render(); scrollTo(0, 0); break;
        case 'sccount': { const t = R.typed[el.dataset.key]; if (t) t.res = 'self'; save(); D.render(); break; }
        case 'scexit': commitTyped(); save(); stopTimer(); D.go(D.baseHash(R.route, 'course') + '/sc'); D.toast('Progress saved'); break;
        case 'scmcq': R.mcqOpen = R.keys[R.idx]; D.render(); break;
        case 'scmcqpick': R.mcqAns = R.mcqAns || {}; R.mcqAns[R.keys[R.idx] + ':' + el.dataset.q] = el.dataset.k; D.render(); break;
        case 'sczoom': openZoom(); break;
        case 'scimgretry': { const pic = el.closest('.scpic'), img = pic && pic.querySelector('img'); if (img) { pic.classList.remove('err'); const u = img.src; img.removeAttribute('srcset'); img.src = ''; img.src = u + (u.includes('?') ? '&' : '?') + 'r=' + Date.now(); } break; }
        case 'sclearn': loadLearn().then(openLearn); break;
        case 'scretry': { const L = SC.last, uniq = L.keys.filter((k, i) => L.keys.indexOf(k) === i);
          SC.run = Object.assign({}, L, { keys: L.settings.mode === 'exam' ? uniq : D.shuffle(uniq), idx: 0, typed: {}, shown: {}, rating: {}, requeued: {}, left: null, reviewing: false, mcqAns: {}, mcqOpen: null, started: Date.now() }); save(); D.go('#/sc/run'); break; }
      }
    },
    keydown(e) {
      const inField = e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
      if (!inField && SC.run && document.getElementById('main') && document.querySelector('.scwrap') && !document.querySelector('.sczoom,.sclearn') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const q = sel => { const b = document.querySelector(sel); if (b) { e.preventDefault(); b.click(); return true; } return false; };
        const k = e.key;
        if (k === ' ' || k === 'Enter') { if (q('[data-a="screveal"]') || q('.rate .rb.on,.rate .rb.sug') || q('[data-a="scnext"]') || q('[data-a="scskip"]')) return; }
        if (k >= '1' && k <= '4') { if (q('.rate .rb:nth-child(' + k + ')')) return; }
        if (k === 'ArrowRight') { if (q('[data-a="scnext"]') || q('[data-a="scskip"]')) return; }
        if (k === 'ArrowLeft') { if (q('[data-a="scprev"]')) return; }
        if (k === 'z' || k === 'Z') { if (q('[data-a="sczoom"]')) return; }
        if (k === 'l' || k === 'L') { if (q('[data-a="sclearn"]')) return; }
        if (k === 'Escape' && SC.run.jumpOpen) { SC.run.jumpOpen = false; D.render(); return; }
      }
      if (e.key !== 'Enter' || !e.target.classList || !e.target.classList.contains('scin')) return;
      e.preventDefault(); const ins = [...document.querySelectorAll('input.scin')], i = ins.indexOf(e.target);
      if (ins[i + 1]) ins[i + 1].focus(); else { const b = document.querySelector('[data-a="screveal"],[data-a="scnext"]'); if (b) b.click(); }
    },
    stop: stopTimer,
    _check: check, _norm: norm
  };
})();
