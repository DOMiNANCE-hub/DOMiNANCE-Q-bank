/* DOMiNANCE: Ghanaian Sign Language I (DRS 159). Loaded by app.js the first time the course opens.
   Data, built by editor/gsl.py: data/gsl/signs.json, sentences.json. The Q Bank side uses the shared question engine with
   data/gsl/bank-*.json, so practice, exams, results, review and saved questions are the same as in every other course.
   Pages, under #/<class>/<sem>/gsl-1: the course page, /learn[/<category>], /lesson, /sentences[/run], /theory[/<topic>], /recall
   dq.gsl = { learnt: { sign: day }, days: { day: 1 when a lesson with its check was completed }, recall: { sign: { n, r, at } },
              ex: { exercise: 1 right, 0 wrong }, run: the unfinished lesson, recall round or exercise set }        docs/gsl.md */
(function () {
  'use strict';
  const D = window.DQ, esc = D.esc, store = D.store, I = D.I, M = window.DQMark, KEY = 'dq.gsl', NEW = 10;
  const RATE = [[1, 'Missed it', 'm'], [2, 'Partly', 'p'], [3, 'Struggled', 's'], [4, 'Nailed it', 'n']];
  const SIMS = { quick: { t: 'Quick simulation', s: 23, q: 12, min: 23 }, full: { t: 'Full available scope', s: 92, q: 46, min: 92 } };
  const G = { signs: [], groups: [], looks: [], by: {}, items: [] }, many = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const mem = () => Object.assign({ learnt: {}, days: {}, recall: {}, ex: {}, run: null }, store.get(KEY, {})), keep = f => { const m = mem(); f(m); store.set(KEY, m); return m; };
  const today = () => D.dayOf(Date.now()), here = r => D.baseHash(r, 'course'), routeOf = r => ({ year: r.year, sem: r.sem || null, course: r.course, courseSem: r.courseSem || null });

  /* ---------- data ---------- */
  let loading = null;
  function ready(r) {
    if (r.course && navigator.serviceWorker && navigator.serviceWorker.controller && D.pack) D.pack('gsl'); // saved for offline use quietly, once per version
    if (G.signs.length) return Promise.resolve();
    return loading || (loading = Promise.all([D.getJSON('data/gsl/signs.json'), D.getJSON('data/gsl/sentences.json')]).then(([s, x]) => { Object.assign(G, { signs: s.signs, groups: s.groups, looks: s.looks, items: x.items }); s.signs.forEach(z => { G.by[z.id] = z; }); }).finally(() => { loading = null; }));
  }
  const inGroup = g => G.signs.filter(s => s.g === g || (s.ga || []).includes(g)), title = g => g.title + (g.sub ? ': ' + g.sub : ''), groupOf = id => G.groups.find(g => g.id === id);
  const src = (s, k) => './img/gsl/' + s.im[k || 0][0], alike = s => G.looks.filter(l => l.ids.includes(s.id));
  const names = s => s.a.split('/').join(' / '), sameAs = (a, b) => a.ac.some(x => b.ac.some(y => M.norm(x) === M.norm(y))) || (a.same || []).includes(b.a) || (b.same || []).includes(a.a);
  const pic = (s, alt, k, cls) => '<img class="gsimg' + (cls ? ' ' + cls : '') + '" src="' + src(s, k) + '" width="' + s.im[k || 0][1] + '" height="' + s.im[k || 0][2] + '" alt="' + esc(alt) + '" loading="lazy" decoding="async">';
  /* What a student knows of each sign. Known: typed right last time, and right at least twice. Learning: met in a lesson, in
     practice or in recall. A multiple choice check or a self-rating never makes a sign Known. */
  const recs = r => D.recOf(D.courseKeyOf(r)), stateOf = (s, m, rec) => { const e = rec[s.id]; return e && e.ok && e.c >= 2 ? 2 : e || m.learnt[s.id] || m.recall[s.id] ? 1 : 0; };
  function tally(list, r) { const m = mem(), rec = recs(r), c = [0, 0, 0]; list.forEach(s => c[stateOf(s, m, rec)]++); return c; }

  /* ---------- the course page in Study ---------- */
  function study(r) {
    const m = mem(), run = m.run, at = here(r), left = G.signs.filter(s => !m.learnt[s.id]).length, c = tally(G.signs, r), next = nextIds(m).map(id => G.by[id]), rec = recs(r), th = D.currentData().curated.filter(q => !q.sign), seen = D.tally(rec, th.map(q => q.id)), ex = G.items.filter(x => m.ex[x.id] === 1).length;
    const tile = (h, icon, t, s, tint) => '<a class="tile" href="' + at + '/' + h + '">' + D.seal(icon, tint) + '<span class="txt"><b>' + t + '</b><small>' + s + '</small></span>' + I.chev + '</a>';
    const go = run && run.kind !== 'recall' ? '<a class="contread" href="' + at + '/' + run.page + '"><span class="seal t-gold">' + I.play + '</span><span class="txt"><small>Continue Learning</small><b>' + esc(run.label) + '</b><small>' + (run.phase === 'check' ? 'Check: ' : '') + (run.i + 1) + ' of ' + run.n + '</small></span>' + I.chev + '</a>' : '';
    return go + (left ? '<section class="gshero"><div><h2>' + (Object.keys(m.learnt).length ? 'Learn the next ' + next.length + ' signs' : 'Start with ' + next.length + ' signs') + '</h2><p>' + esc(title(groupOf(next[0].g))) + '. Then a short check.</p><button class="btn primary" data-a="gslesson">Start Learning</button></div>' + next.slice(0, 3).map(s => '<span aria-hidden="true">' + pic(s, '') + '</span>').join('') + '</section>'
        : '<section class="gshero"><div><h2>You have met every sign here</h2><p>Keep them fresh in the Q Bank or with your flashcards.</p><button class="btn primary" data-a="gsbank">Practise signs</button></div></section>') +
      bar(c) + '<div class="tiles">' + tile('learn', 'hand', 'Learn Signs', many(G.signs.length, 'sign') + ' in ' + G.groups.length + ' categories', 'gold') + tile('sentences', 'chat', 'Sentences &amp; Conversations', G.items.length + ' text exercises' + (ex ? ' · ' + ex + ' done' : ''), 'green') + tile('theory', 'book', 'Theory', th.length + ' questions with answers' + (seen.seen ? ' · ' + seen.pct + '% right so far' : ''), 'violet') + '</div>' +
      '<button class="btn gsq" data-a="gsbank">Practise in the Q Bank</button><p class="empty gscredit">Drawings and descriptions come from the course book, <i>Introduction to Sign Language</i> by R. Adade. Video is not covered here, and Concept of Deafness waits for its sources. Practise video with your lecturer’s own clips.</p>';
  }
  const bar = c => { const n = c[0] + c[1] + c[2] || 1; return '<div class="gsbar" role="img" aria-label="' + c[2] + ' known, ' + c[1] + ' learning, ' + c[0] + ' new"><i class="k" style="width:' + c[2] / n * 100 + '%"></i><i class="l" style="width:' + c[1] / n * 100 + '%"></i></div><p class="legend gskey"><span><i class="k"></i>' + c[2] + ' known</span><span><i class="l"></i>' + c[1] + ' learning</span><span><i></i>' + c[0] + ' new</span></p>'; };

  /* ---------- the grid, and one sign up close ---------- */
  function learnPage(r) {
    const g = groupOf(r.id), at = here(r), m = mem(), rec = recs(r);
    if (!g) return D.wrap(crumb(r, 'Learn Signs') + '<h1>Learn Signs</h1><p class="lead">Start anywhere. The book’s order is a good one for beginners.</p><div class="gscats">' + G.groups.map(x => { const l = inGroup(x.id), c = tally(l, r); return '<a href="' + at + '/learn/' + x.id + '"><span class="gsface" aria-hidden="true">' + pic(l[Math.min(1, l.length - 1)], '') + '</span><span class="txt"><b>' + esc(x.title) + '</b><small>' + esc(x.sub || many(l.length, 'sign')) + '</small><small>' + (c[2] ? c[2] + ' of ' + l.length + ' known' : c[1] ? c[1] + ' of ' + l.length + ' met' : 'Not started') + '</small></span></a>'; }).join('') + '</div>');
    const l = inGroup(g.id), left = l.filter(s => !m.learnt[s.id]).length;
    return D.wrap(crumb(r, g.title, true) + '<h1>' + esc(g.title) + '</h1>' + (g.sub ? '<p class="lead">' + esc(g.sub) + '</p>' : '') + '<div class="gsacts">' + (left ? '<button class="btn primary" data-a="gslesson" data-v="' + g.id + '">Learn ' + Math.min(NEW, left) + ' of these</button>' : '') + '<button class="btn" data-a="gspractise" data-v="' + g.id + '">Practise these</button></div>' +
      '<ul class="gsgrid">' + l.map((s, i) => '<li><button data-a="gsopen" data-g="' + g.id + '" data-v="' + i + '"><span class="gsface">' + pic(s, '') + '</span><b>' + esc(names(s)) + '</b>' + ['', '<small>Learning</small>', '<small class="k">Known</small>'][stateOf(s, m, rec)] + '</button></li>').join('') + '</ul>');
  }
  const crumb = (r, label, deep) => D.crumbs(D.trail(r, 'course').concat(deep ? { label: 'Learn Signs', href: here(r) + '/learn' } : [], { label }));
  function facts(s) {
    return (s.how ? '<p class="gshow">' + esc(s.how) + '</p>' : '') + (s.same ? '<p class="mix"><b>Drawn the same as</b> ' + esc(s.same.join(', ')) + '. The picture alone cannot tell them apart, so this one is never asked.</p>' : '') +
      alike(s).map(l => { const o = l.ids.filter(id => id !== s.id).map(id => G.by[id]); return '<div class="mix"><b>Do not confuse with</b> ' + esc(o.map(names).join(', ')) + '. ' + esc(l.tell) + '</div>'; }).join('');
  }
  const cardOf = (s, dir) => 'cgsl' + (dir === 'p' ? 'p' : '') + '-' + s.id, cards = () => (store.get('dq.cards', null) || {}).cards || {}, hasCard = (s, dir) => { const c = cards(), k = 'sign:' + s.id + ':' + (dir || 'r'); return Object.keys(c).some(id => c[id].src === k); };
  const addBtns = s => '<div class="acts-col">' + ['r', 'p'].map(d => s.learn && d === 'r' ? '' : '<button class="btn" data-a="gsadd" data-id="' + s.id + '" data-v="' + d + '"' + (hasCard(s, d) ? ' disabled' : '') + '>' + I.cards + (hasCard(s, d) ? 'In your flashcards: ' : 'Add to Flashcards: ') + (d === 'r' ? 'read the sign' : 'make the sign') + '</button>').join('') + '</div><button class="reportlink" data-a="gsreport" data-id="' + s.id + '">' + I.flag + 'Report this sign</button>';
  function sheet(sh, panel) {
    if (sh.kind === 'gssign') {
      const l = inGroup(sh.g); return panel(esc(names(l[sh.i])), '<div class="gsswipe" data-noswipe tabindex="0" aria-label="Signs in this category. Swipe or use the arrow buttons">' + l.map((s, i) => '<section data-i="' + i + '"' + (i === sh.i ? '' : ' aria-hidden="true"') + '>' + s.im.map((x, k) => pic(s, 'How to sign ' + names(s) + (s.im.length > 1 ? ', drawing ' + (k + 1) : ''), k, s.im.length > 1 ? 'two' : '')).join('') + '</section>').join('') + '</div>' +
        '<div class="fcnavs"><button class="btn icon" data-a="gsstep" data-v="-1" aria-label="Previous sign"' + (sh.i ? '' : ' disabled') + '>' + I.arrowL + '</button><span id="gspos">' + (sh.i + 1) + ' of ' + l.length + '</span><button class="btn icon" data-a="gsstep" data-v="1" aria-label="Next sign"' + (sh.i < l.length - 1 ? '' : ' disabled') + '>' + I.arrowR + '</button></div><div id="gsfacts">' + facts(l[sh.i]) + addBtns(l[sh.i]) + '</div>', 'gssheet');
    }
    if (sh.kind === 'gsexam') {
      const d = D.currentData(), S = d.curated.filter(q => q.sign).length, T = d.curated.length - S;
      return panel('Exam Simulation', '<p>One countdown for both sections. Move freely, flag questions, and everything is marked at the end.</p><div class="tiles">' + Object.keys(SIMS).map(k => { const x = SIMS[k], s = Math.min(S, x.s), q = Math.min(T, x.q); return '<button class="tile" data-a="gssim" data-v="' + k + '">' + D.seal('timer', k === 'quick' ? 'gold' : 'red') + '<span class="txt"><b>' + x.t + '</b><small>' + s + ' signs to type, ' + q + ' theory questions, ' + x.min + ' minutes</small></span>' + I.chev + '</button>'; }).join('') + '</div>' +
        '<p class="banner soft"><b>Image and theory only.</b> The official paper also has a video section, which is not included. These lengths are our own presets.</p>');
    }
    if (sh.kind === 'gscards') {
      const l = sh.ids.map(id => G.by[id]), n = l.filter(s => !hasCard(s, 'r')).length, p = l.filter(s => !hasCard(s, 'p')).length;
      return panel('Add missed signs', '<p>They go to your Sign Language deck. Signs already there are left alone, with their review dates.</p><div class="acts-col"><button class="btn primary" data-a="gsaddall" data-v="r"' + (n ? '' : ' disabled') + '>' + (n ? 'Add ' + many(n, 'card') + ': read the sign' : 'All of them are in your flashcards') + '</button><button class="btn" data-a="gsaddall" data-v="p"' + (p ? '' : ' disabled') + '>' + (p ? 'Also add ' + many(p, 'card') + ': make the sign' : 'Signing cards are already there') + '</button></div><p class="empty">Signing cards show the word. You sign it, turn the card and judge yourself. Each direction has its own schedule.</p>');
    }
    if (sh.kind === 'gsquit') return panel('Leave for now?', '<p>Your place is saved. Home and the course page bring you back to it.</p><div class="acts-col"><button class="btn primary" data-a="gsleave">Save and leave</button><button class="btn" data-a="closesheet">Stay</button><button class="btn" data-a="gsdrop">Discard</button></div>');
    return '';
  }
  // Both directions are ordinary flashcards. A card that is already there is never written again, so its schedule cannot move.
  function addCards(list, dir) {
    return D.loadCards().then(() => {
      const C = window.DQCore, x = C.load(), ck = D.courseKeyOf(D.route().course ? D.route() : (S().last || S().attempt && { a: S().attempt }).a.route); let d = x.decks.find(y => y.from === 'gsl'), n = 0;
      list.forEach(s => {
        if (hasCard(s, dir) || x.cards[cardOf(s, dir)]) return; if (!d) x.decks.push(d = { id: C.uid('d'), title: 'Sign Language', from: 'gsl', c: ck, at: Date.now() });
        const c = { d: d.id, c: ck, src: 'sign:' + s.id + ':' + dir, at: Date.now() };
        if (dir === 'p') Object.assign(c, { f: 'Make the sign: ' + names(s), b: s.how || 'Compare your hands with the drawing.', bi: src(s), ty: 0 }); else Object.assign(c, { f: 'What does this sign mean?', fi: src(s), b: s.ac[0], alt: s.ac.slice(1), exact: 1, x: s.how ? 'How to sign it: ' + s.how : undefined });
        x.cards[cardOf(s, dir)] = c; n++;
      });
      if (!n) { D.toast('Already in your flashcards'); return 0; } if (!C.commit({ [C.K.cards]: x })) { D.toast('There is no room left on this device.'); return 0; } D.toast(many(n, 'card') + ' added to Sign Language'); return n;
    }, () => { D.toast('Flashcards could not load. Check your connection.'); return 0; });
  }
  const S = () => D.state();

  /* ---------- one item at a time: lessons, recall and the sentence exercises ---------- */
  function nextIds(m, g) { return (g ? inGroup(g) : G.signs).filter(s => !m.learnt[s.id]).slice(0, NEW).map(s => s.id); }
  const setRun = (r, x) => keep(m => { m.run = Object.assign({ id: D.newId(), route: routeOf(r), i: 0, n: x.ids.length, at: Date.now(), res: {} }, x); }), run = () => mem().run, edit = f => keep(m => { if (m.run) { const n = Date.now(); m.run.act = (m.run.act || 0) + Math.min(6e4, Math.max(0, n - m.run.at)); f(m.run); m.run.at = n; } });
  function lesson(r, g) { const ids = nextIds(mem(), g); if (!ids.length) { D.toast('You have met every sign here'); return; } setRun(r, { kind: 'lesson', page: 'lesson', phase: 'learn', ids, all: ids, label: 'Learn ' + many(ids.length, 'sign') }); D.nav.go(here(r) + '/lesson'); }
  function recall(r, ids, label) { setRun(r, { kind: 'recall', page: 'recall', ids, label: 'Recall: ' + label }); D.nav.go(here(r) + '/recall', { replace: true }); }
  // The three wrong choices: look-alikes first, then the same category, never a sign that could also be right.
  function options(s, seed) {
    const near = alike(s).flatMap(l => l.ids).map(id => G.by[id]), pool = near.concat(D.shuffle(inGroup(s.g)), D.shuffle(G.signs)).filter((o, i, l) => o !== s && !sameAs(o, s) && l.indexOf(o) === i), out = [];
    pool.forEach(o => { if (out.length < 3 && !out.some(x => sameAs(x, o))) out.push(o); }); return D.shuffle(out.concat(s)).map(o => o.id);
  }
  const frame = (x, title2, body, foot) => '<div class="wrap gsrun" id="main"><div class="qtop"><div class="qbar"><button class="iconbtn" data-a="gsquit" aria-label="Leave">' + I.x + '</button><span class="pos">' + title2 + '</span></div><div class="progress" aria-hidden="true"><div style="width:' + Math.round((x.i + (x.end ? 1 : 0)) / x.n * 100) + '%"></div></div></div>' + body + '</div><div class="qnav">' + foot + '</div>';
  const choice = (list, picked, right, label) => '<div class="opts" role="group" aria-label="' + label + '">' + list.map(([v, t], i) => { const on = picked != null, ok = on && v === right, no = on && v === picked && v !== right; return '<button class="opt' + (ok ? ' ok' : no ? ' no' : '') + (v === picked ? ' picked' : '') + '" data-a="gspick" data-v="' + esc(v) + '"' + (on ? ' disabled' : '') + '><span class="L">' + (i + 1) + '</span><span class="ot">' + esc(t) + '</span>' + (ok ? '<span class="om">' + I.check + '<span class="sr"> (correct answer)</span></span>' : no ? '<span class="om">' + I.x + '<span class="sr"> (your answer, incorrect)</span></span>' : '') + '</button>'; }).join('') + '</div>';
  const nextBtn = (l, off) => '<button class="btn primary main" data-a="gsnext"' + (off ? ' disabled' : '') + '>' + l + ' <span class="bi">' + I.arrowR + '</span></button>';
  function lessonView(r) {
    const x = run(); if (x.end) return doneView(r, x); const s = G.by[x.ids[x.i]], last = x.i === x.n - 1;
    if (x.phase === 'learn') return frame(x, 'New sign ' + (x.i + 1) + ' of ' + x.n, '<section class="gscard">' + s.im.map((_, k) => pic(s, 'How to sign ' + names(s) + (s.im.length > 1 ? ', drawing ' + (k + 1) : ''), k, s.im.length > 1 ? 'two' : '')).join('') + '<h1>' + esc(names(s)) + '</h1>' + facts(s) + '</section>', '<button class="btn icon" data-a="gsprev" aria-label="Previous sign"' + (x.i ? '' : ' disabled') + '>' + I.arrowL + '</button>' + nextBtn(last ? 'Start the check' : 'Next sign'));
    const p = x.pick, right = s.id; return frame(x, 'Check ' + (x.i + 1) + ' of ' + x.n, '<section class="gscard ask">' + pic(s, 'Drawing of the sign') + '<h1>What does this sign mean?</h1></section>' + choice(x.opts.map(id => [id, names(G.by[id])]), p, right, 'Meanings') + (p != null && p !== right ? '<div class="gsfb" role="status"><p>This sign is <b>' + esc(names(s)) + '</b>. It comes back at the end.</p>' + facts(s) + '</div>' : ''), nextBtn(last && !(p !== right && !x.again) ? 'Finish' : 'Next', p == null));
  }
  function doneView(r, x) {
    const n = x.all.length, ok = x.all.filter(id => x.res[id] === 1).length;
    return frame(x, 'Lesson complete', '<section class="soonbox gsdone">' + D.seal('check', 'green') + '<h1>' + many(n, 'new sign') + ' learned</h1><p>' + ok + ' of ' + n + ' right the first time.' + (x.streak ? ' Today counts towards your streak.' : '') + '</p></section>' + D.xpBox(x.id) + (ok < n ? '<h2>Look at these again</h2><ul class="gsgrid">' + x.all.filter(id => x.res[id] !== 1).map(id => '<li><span class="gsface">' + pic(G.by[id], 'How to sign ' + names(G.by[id])) + '</span><b>' + esc(names(G.by[id])) + '</b></li>').join('') + '</ul>' : ''), '<button class="btn main" data-a="gsclose">Done</button>' + (nextIds(mem()).length ? '<button class="btn primary main" data-a="gslesson">Next lesson</button>' : ''));
  }
  // Meeting the signs is not enough: the lesson counts only when its check is finished, and once a day for the streak.
  function complete(x) {
    const t = today(); let first = false; keep(m => { x.all.forEach(id => { if (!m.learnt[id]) m.learnt[id] = t; }); first = !m.days[t]; m.days[t] = 1; m.run.end = true; m.run.streak = 1; });
    window.DQP.record([{ k: 'g', ses: x.id, q: window.DQP.seed(x.all), ck: D.courseKeyOf(x.route), t: Date.now(), secs: Math.min(3600, (x.act || 0) / 1000), x: [x.all.length, x.all.filter(id => x.res[id] === 1).length] }]);
    if (first) { const d = store.get('dq.days', {}); d[t] = (d[t] || 0) + Math.max(D.DAY_GOAL, x.all.length); store.set('dq.days', d); }
  }
  function recallView(r) {
    const x = run(); if (x.end) { const c = [0, 0, 0, 0]; x.ids.forEach(id => { if (x.res[id]) c[x.res[id] - 1]++; }); const bad = x.ids.filter(id => x.res[id] === 1);
      return frame(x, 'Recall finished', '<section class="soonbox gsdone">' + D.seal('hand', 'gold') + '<h1>' + many(x.n, 'sign') + ' recalled</h1><p>These are your own ratings. They are not a score.</p></section><div class="fcrated">' + RATE.map(([n, l, k]) => '<span class="r-' + k + '"><b>' + c[n - 1] + '</b>' + l + '</span>').join('') + '</div>' + (bad.length ? '<button class="btn gsq" data-a="gsaddsheet" data-v="' + bad.join(',') + '">' + I.cards + 'Add ' + many(bad.length, 'missed sign') + ' to Flashcards</button>' : ''), '<button class="btn primary main" data-a="gsclose">Done</button>'); }
    const s = G.by[x.ids[x.i]]; return frame(x, 'Sign ' + (x.i + 1) + ' of ' + x.n, '<section class="gscard ask">' + pic(s, 'Drawing of the sign') + (x.open ? '<h1 tabindex="-1">' + esc(names(s)) + '</h1>' + facts(s) : '<h1 class="q">What does it mean?</h1>') + '</section>', x.open ? '<div class="fcrate">' + RATE.map(([n, l, k]) => '<button class="r-' + k + '" data-a="gsrate" data-v="' + n + '">' + l + '</button>').join('') + '</div>' : '<button class="btn primary main" data-a="gsreveal">Show the meaning</button>');
  }
  const KIND = { meaning: 'What does this mean?', response: 'Which reply fits best?', tf: 'True or false?' };
  function sentencesPage(r) {
    const x = run(); if (r.id && x && x.kind === 'sent') {
      if (x.end) { const ok = x.ids.filter(id => x.res[id] === 1).length; return frame(x, 'Finished', '<section class="soonbox gsdone">' + D.seal('chat', 'green') + '<h1>' + ok + ' of ' + x.n + ' right</h1><p>Text exercises only. The real paper uses video.</p></section>', '<button class="btn primary main" data-a="gsclose">Done</button>'); }
      const q = G.items.find(i => i.id === x.ids[x.i]), opts = (q.options || ['True', 'False']).map((t, i) => [String(i), t]), right = String(q.kind === 'tf' && typeof q.answer === 'boolean' ? (q.answer ? 0 : 1) : q.answer), p = x.pick;
      return frame(x, 'Exercise ' + (x.i + 1) + ' of ' + x.n, '<section class="gscard gloss"><p class="qtag"><span>Text exercise</span></p><p class="gsgl">' + esc(q.gloss) + '</p>' + (q.nm ? '<p class="gsnm">Face and head: ' + esc(q.nm) + '</p>' : '') + '<h1>' + esc(q.stem || KIND[q.kind] || '') + '</h1>' + (q.statement ? '<p>' + esc(q.statement) + '</p>' : '') + '</section>' + choice(opts, p, right, 'Answers') + (p != null ? '<div class="gsfb" role="status"><p><b>' + (p === right ? 'Correct.' : 'Not this one.') + '</b> ' + esc(q.why || '') + '</p></div>' : ''), nextBtn(x.i === x.n - 1 ? 'Finish' : 'Next', p == null));
    }
    const m = mem(), n = G.items.filter(i => i.id in m.ex).length, ok = G.items.filter(i => m.ex[i.id] === 1).length;
    return D.wrap(crumb(r, 'Sentences') + '<h1>Sentences &amp; Conversations</h1><p class="lead">Short sentences written the way they are signed, with the face and head movements in words. These are text exercises, not video.</p>' + (n ? '<p>' + ok + ' of ' + G.items.length + ' right last time.</p>' : '') + '<button class="btn primary" data-a="gssent">' + (n ? 'Do them again' : 'Start') + ' · ' + G.items.length + '</button>' +
      '<h2>Reading a gloss</h2><ul class="gsnotes"><li>Words in capitals are signs, in the order they are signed.</li><li>Raised eyebrows make a yes or no question. Lowered eyebrows go with question words.</li></ul>');
  }
  function theoryPage(r) {
    const d = D.currentData(), rec = recs(r), all = d.curated.filter(q => !q.sign), t = d.topics.find(x => x.id === r.id && x.sys === 'theory'), at = here(r);
    if (!t) return D.wrap(crumb(r, 'Theory') + '<h1>Theory</h1><p class="lead">Read each question with its answer, then test yourself in the Q Bank.</p><ol class="tlist boxed">' + d.topics.filter(x => x.sys === 'theory').map((x, i) => { const ids = all.filter(q => q.topic === x.id).map(q => q.id), k = D.tally(rec, ids); return '<li><a href="' + at + '/theory/' + x.id + '"><span class="tn">' + (i + 1) + '</span><span class="txt"><b>' + esc(x.title) + '</b><small>' + many(ids.length, 'question') + (k.seen ? ' · ' + k.pct + '% right' : '') + '</small></span>' + I.chev + '</a></li>'; }).join('') + '</ol><p class="empty">Concept of Deafness is not here yet: we are waiting for its sources.</p>');
    return D.wrap(D.crumbs(D.trail(r, 'course').concat({ label: 'Theory', href: at + '/theory' }, { label: t.title })) + '<h1>' + esc(t.title) + '</h1><button class="btn primary gsq" data-a="gspractise" data-v="' + t.id + '">Test yourself</button><ol class="gsqa">' + all.filter(q => q.topic === t.id).map(q => '<li><p>' + esc(q.stem) + '</p><p class="a"><b>' + esc((q.opts.find(o => o.k === q.ans) || {}).t || '') + '</b></p><p class="w">' + esc(q.why) + '</p></li>').join('') + '</ol>');
  }

  /* ---------- Q Bank ---------- */
  function bank(r) {
    const d = D.currentData(), n = d.curated.filter(q => q.sign).length, tile = (a, icon, tint, t, s) => '<button class="gstile" data-a="' + a + '">' + D.seal(icon, tint) + '<span class="txt"><b>' + t + '</b><small>' + s + '</small></span></button>';
    return '<div class="gstiles">' + tile('gsident', 'hand', 'gold', 'Sign Identification', n + ' signs. Type the meaning or recall it.') + tile('gstheory', 'book', 'violet', 'Theory MCQs', d.curated.length - n + ' questions in ' + d.topics.filter(t => t.sys === 'theory').length + ' topics.') + tile('gsexam', 'timer', 'red', 'Exam Simulation', 'Signs and theory, one clock. No video.') + '</div>';
  }
  function simulate(r, k) {
    const x = SIMS[k], d = D.currentData(), pick = (l, n) => D.choose(l, Math.min(n, l.length), true, true), s = D.spread(pick(d.curated.filter(q => q.sign), x.s), d), t = pick(d.curated.filter(q => !q.sign), x.q);
    const a = D.buildAttempt(Object.assign(routeOf(r), { coll: 'curated' }), s.concat(t), Object.assign(D.getSetup(), { timer: 'custom', timerMin: x.min, xpo: false, hideOpts: false, shuffleOpts: true }), x.t + ' (image and theory)', '', { scope: { kind: 'gslsim', len: k } });
    a.settings.marking = 'end'; D.beginAttempt(a);
  }
  // Extra lines on the shared results page: each section on its own, and the missed signs as cards.
  function results(L, a, d, exam) {
    const sec = [['Section 1 · Signs', true], ['Section 2 · Theory', false]].map(([t, sg]) => { const l = a.qids.filter(id => !!d.byId[id].sign === sg); return { t, n: l.length, got: l.filter(id => a.res[id] === 1).length }; }).filter(x => x.n), bad = a.qids.filter(id => d.byId[id].sign && a.res[id] === 0 && (a.ans[id] || {})[0]);
    return (exam ? '<p class="banner soft"><b>Image and theory only.</b> Video questions are not included, so this is not a full official score.</p>' + (sec.length > 1 ? '<div class="perf gssec">' + sec.map(x => '<div class="bt"><span>' + x.t + '</span><b>' + x.got + ' of ' + x.n + '</b><div class="bar"><div style="width:' + Math.round(x.got / x.n * 100) + '%"></div></div></div>').join('') + '</div>' : '') : '') + (bad.length ? '<button class="btn gsq" data-a="gsaddsheet" data-v="' + bad.join(',') + '">' + I.cards + 'Add ' + many(bad.length, 'missed sign') + ' to Flashcards</button>' : '');
  }
  function progress(y) {
    const cks = store.keys('dq.rec.').map(k => k.slice(7)).filter(k => /\/gsl-1$/.test(k) && D.routeFromKey(k).year === y), m = mem(), ck = cks[0] || (m.run ? D.courseKeyOf(m.run.route) : Object.keys(m.learnt).length ? D.classCourses(y).find(k => /\/gsl-1$/.test(k)) : ''); if (!ck || !G.signs.length) return '';
    const r = D.routeFromKey(ck), c = tally(G.signs, r), d = S().cache[ck], rec = D.recOf(ck), th = d ? D.tally(rec, d.curated.filter(q => !q.sign).map(q => q.id)) : null, sims = store.get('dq.hist.' + ck, []).filter(h => h.sim).slice(0, 8).reverse();
    return '<h2>Sign Language</h2><section class="gsprog"><b>Vocabulary</b>' + bar(c) + (th && th.seen ? '<p><b>Theory</b> ' + th.ok + ' of ' + th.seen + ' answered questions right last time (' + th.pct + '%)</p>' : '') + (sims.length ? '<b>Simulations</b><div class="gstrend" role="img" aria-label="Latest simulation scores: ' + sims.map(h => h.pct + '%').join(', ') + '">' + sims.map(h => '<span><i style="height:' + Math.max(3, h.pct) + '%"></i><small>' + h.pct + '%</small></span>').join('') + '</div><p class="empty">Image and theory only.</p>' : '') + '</section>';
  }

  /* ---------- taps ---------- */
  function next() {
    const x = run(), last = x.i === x.n - 1; if (!x) return;
    if (x.kind === 'lesson' && x.phase === 'learn') {
      if (!last) { edit(y => y.i++); return; } // the check asks what the drawing can answer, so a sign drawn like another is shown but not asked
      const ask = D.shuffle(x.all.filter(id => !G.by[id].learn)); if (!ask.length) { complete(x); return; } edit(y => { y.phase = 'check'; y.ids = ask; y.n = ask.length; y.i = 0; y.opts = options(G.by[ask[0]]); }); return;
    }
    const id = x.ids[x.i];
    if (x.kind === 'lesson') { edit(y => { const right = y.pick === id; if (!(id in y.res)) y.res[id] = right ? 1 : 0; if (!right) { y.ids.push(id); y.n++; } y.i++; delete y.pick; if (y.i < y.n) y.opts = options(G.by[y.ids[y.i]]); else y.i = y.n - 1; }); const z = run(); if (last && z.n === x.n) { x.all.forEach(k => { if (G.by[k].learn) edit(y => { y.res[k] = 1; }); }); complete(run()); D.snd.play('finish'); } return; }
    if (last) edit(y => { y.end = true; }); else edit(y => { y.i++; delete y.pick; delete y.open; });
  }
  function step(d) { const sh = S().sheet, l = inGroup(sh.g), i = Math.max(0, Math.min(l.length - 1, sh.i + d)); show(i, true); }
  function show(i, move) { // only the words change, so a swipe is never interrupted
    const sh = S().sheet, l = inGroup(sh.g), box = document.querySelector('.gsswipe'); if (!box) return; if (move) box.scrollTo({ left: box.clientWidth * i, behavior: 'auto' }); if (i === sh.i) return; sh.i = i;
    document.getElementById('sh-t').textContent = names(l[i]); document.getElementById('gspos').textContent = (i + 1) + ' of ' + l.length; document.getElementById('gsfacts').innerHTML = facts(l[i]) + addBtns(l[i]);
    box.querySelectorAll('section').forEach((e, k) => { if (k === i) e.removeAttribute('aria-hidden'); else e.setAttribute('aria-hidden', 'true'); }); const b = document.querySelectorAll('[data-a="gsstep"]'); b[0].disabled = !i; b[1].disabled = i === l.length - 1;
  }
  function click(act, el) {
    const r = D.route(), v = el.dataset.v, redraw = () => { D.render(); window.scrollTo(0, 0); }, x = mem().run, setup = (sel, label) => D.openSetup(Object.assign({}, r, { coll: 'curated' }), { sel, count: 10, label });
    switch (act) {
      case 'gslesson': if (x && x.kind === 'lesson' && !x.end && !v) { D.nav.go(here(r) + '/lesson'); break; } lesson(r, v); if (r.view === 'gs' && r.gs === 'lesson') redraw(); break;
      case 'gsbank': if (D.nav.tab() === 'home') { D.nav.go(here(r) + '/curated'); break; } store.set('dq.qbank.' + r.year, Object.assign(store.get('dq.qbank.' + r.year, {}) || {}, { c: r.course, coll: 'curated', cs: undefined })); D.nav.open('qbank'); break;
      case 'gspractise': setup([v]); break;
      case 'gsident': setup(D.currentData().topics.filter(t => t.sys === 'signs').map(t => t.id), 'All signs'); break;
      case 'gstheory': setup(D.currentData().topics.filter(t => t.sys === 'theory').map(t => t.id), 'All theory'); break;
      case 'gsexam': D.nav.sheet({ kind: 'gsexam' }); break;
      case 'gssim': simulate(r, v); break;
      case 'gsreport': { const s = G.by[el.dataset.id]; S().sheet = { kind: 'report', id: s.id, reason: '', note: '', ctx: { qid: s.id, kind: 'sign', ck: 'hb1.sem1/gsl-1', v: s.v || 0, course: 'Ghanaian Sign Language', topic: s.g || '', stem: names(s), collection: 'Signs' } }; D.render(); break; }
      case 'gsopen': D.nav.sheet({ kind: 'gssign', g: el.dataset.g, i: +v }); break;
      case 'gsstep': step(+v); break;
      case 'gsadd': addCards([G.by[el.dataset.id]], v).then(() => { document.querySelectorAll('[data-a="gsadd"][data-id="' + CSS.escape(el.dataset.id) + '"]').forEach(b => { const s = G.by[b.dataset.id], d = b.dataset.v; if (hasCard(s, d)) { b.disabled = true; b.innerHTML = I.cards + 'In your flashcards: ' + (d === 'r' ? 'read the sign' : 'make the sign'); } }); }); break;
      case 'gscard': case 'gsaddsheet': { const ids = (v || el.dataset.id).split(','), go = () => { S().sheet = { kind: 'gscards', ids }; D.render(); }; if (G.signs.length) go(); else ready(r).then(go, () => D.toast('Check your connection and try again.')); break; }
      case 'gsaddall': addCards(S().sheet.ids.map(id => G.by[id]), v).then(() => D.render()); break;
      case 'gssent': if (!(x && x.kind === 'sent' && !x.end)) setRun(r, { kind: 'sent', page: 'sentences/run', ids: G.items.map(i => i.id), label: 'Sentences & Conversations' }); D.nav.go(here(r) + '/sentences/run'); break;
      case 'gspick': edit(y => { y.pick = v; if (y.kind === 'sent') { const q = G.items.find(i => i.id === y.ids[y.i]), right = String(typeof q.answer === 'boolean' ? (q.answer ? 0 : 1) : q.answer); y.res[q.id] = v === right ? 1 : 0; } }); { const y = run(); if (y.kind === 'sent') keep(m => { m.ex[y.ids[y.i]] = y.res[y.ids[y.i]]; }); D.snd.play((y.kind === 'sent' ? y.res[y.ids[y.i]] : v === y.ids[y.i]) ? 'ok' : 'no'); } D.render(); break;
      case 'gsnext': next(); redraw(); break;
      case 'gsprev': edit(y => { y.i = Math.max(0, y.i - 1); }); redraw(); break;
      case 'gsreveal': edit(y => { y.open = 1; }); D.render(); break;
      case 'gsrate': { const id = x.ids[x.i]; keep(m => { const e = m.recall[id] || { n: 0 }; m.recall[id] = { n: e.n + 1, r: +v, at: Date.now() }; }); const d = store.get('dq.days', {}); d[today()] = (d[today()] || 0) + 1; store.set('dq.days', d); edit(y => { y.res[id] = +v; }); { const y = run(); window.DQP.record([{ k: 'r', ses: y.id, q: id, n: y.i + 1, ck: D.courseKeyOf(y.route), out: +v, secs: Math.min(60, ((y.act || 0) - (y.spent || 0)) / 1000) }]); edit(z => { z.spent = z.act; }); } next(); redraw(); break; }
      case 'gsquit': if (x && x.end) { keep(m => { m.run = null; }); D.nav.back(here(r)); break; } S().sheet = { kind: 'gsquit' }; D.render(); break;
      case 'gsleave': S().sheet = null; D.nav.back(here(r)); break;
      case 'gsdrop': case 'gsclose': S().sheet = null; keep(m => { m.run = null; }); D.nav.back(here(r)); break;
    }
  }
  function drawn(r) {
    const b = document.querySelector('.gsswipe:not([data-on])'), sh = S().sheet; if (!b || !sh || sh.kind !== 'gssign') return; b.dataset.on = 1; b.scrollLeft = b.clientWidth * sh.i; let t = 0;
    b.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => { if (S().sheet === sh) show(Math.round(b.scrollLeft / Math.max(1, b.clientWidth))); }, 90); }, { passive: true });
    b.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); step(d); } });
  }
  function view(r) {
    const x = run(), want = { lesson: 'lesson', recall: 'recall', sentences: 'sent' }[r.gs];
    if ((r.gs === 'lesson' || r.gs === 'recall' || (r.gs === 'sentences' && r.id)) && (!x || x.kind !== want)) { setTimeout(() => D.nav.back(here(r)), 0); return D.wrap(''); }
    return r.gs === 'learn' ? learnPage(r) : r.gs === 'lesson' ? lessonView(r) : r.gs === 'recall' ? recallView(r) : r.gs === 'sentences' ? sentencesPage(r) : theoryPage(r);
  }
  window.DQGSL = { ready, study, view, bank, sheet, click, drawn, results, progress, recall, input() { }, addCards, stateOf, signs: () => G.signs };
})();
