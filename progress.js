/* My Progress: the overview, one subject and its topics and questions, the calendar and its days, charts, records, goals and
   the study mission. Loaded by app.js the first time it is needed. Every number comes from pg-core.js; nothing here stores one.
   Pages: #/progress, /subject/<course>[/<topic>], /calendar, /day/<number>, /charts, /records, /goals, /rewind[/<id>], /report. */
(() => {
  'use strict';
  const D = window.DQ, P = window.DQP, C = window.DQCore, { esc, store, I, wrap, seal, nav, plural, qs, toast, dayOf } = D, S = D.state, ui = () => nav.ui(), DAY = P.DAY;
  const LAB = [['Mastered', 3], ['Learning', 2], ['Struggling', 1], ['Unseen', 0]];
  const code = ck => encodeURIComponent(ck.replace('/', '~')), ckOf = s => decodeURIComponent(s || '').replace('~', '/');
  const date = (d, o) => new Date(d * DAY + DAY / 2).toLocaleDateString('en-GB', Object.assign({ timeZone: 'UTC' }, o || { day: 'numeric', month: 'short' }));
  const longDate = d => date(d, { weekday: 'long', day: 'numeric', month: 'long' }), clock = t => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const spent = s => { const m = Math.round(s / 60); return !s ? '0 min' : m < 1 ? 'Under 1 min' : m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : ''); };
  const pc = v => v == null ? '–' : v + '%', titleOf = ck => (D.courseFromKey(ck) || {}).title || '';
  const lost = {}, load = ck => D.loadCourseOnce(ck, D.courseObj(D.routeFromKey(ck))).then(d => { delete lost[ck]; return d; }, e => { lost[ck] = 1; throw e; });
  // A Rewind is made once and kept, so it waits for another day when a subject the student used has not loaded.
  const rewinds = y => { const used = P.stats(0, dayOf(Date.now())).courses; if (!Object.keys(lost).some(ck => used[ck] && D.classCourses(y).includes(ck))) window.DQRecap.catchUp(y); };
  const merged = tp => S().tmap[tp] || tp, topicOf = (ck, tp) => { const d = S().cache[ck]; return d && d.topics.find(t => t.id === merged(tp)); };
  P.setTopics((ck, id) => { const d = S().cache[ck], q = d && d.byId[id]; return q ? q.topic : ''; });

  /* ---------- semester dates: only what the student entered, never guessed ---------- */
  const semKey = y => { const s = D.semOf(D.yearById(y)); return 'dq.semdates.' + y + (s ? '.' + s.id : ''); };
  const semDates = y => { const x = store.get(semKey(y), null); if (!x || !x.from || !x.to) return null; const a = Date.parse(x.from + 'T00:00:00Z') / DAY, b = Date.parse(x.to + 'T00:00:00Z') / DAY; return a < b ? [a, b] : null; };

  /* ---------- what to do next: at most three, the first one highlighted ----------
     Each says what, why (with the numbers behind it) and where. Rules only, worked out on the device. */
  const MIN = 8, WEAK = 60, ENOUGH = 20;
  function suggestions(y) {
    const t = dayOf(Date.now()), st = P.state(), out = [], s = P.stats(t - 29, t), cks = D.classCourses(y);
    D.dueCourses(y).slice(0, 1).forEach(x => out.push({ id: 'due', icon: 'refresh', tint: 'red', title: 'Review mistakes in ' + x.c.title, why: qs(x.n) + ' you missed ' + (x.n === 1 ? 'is' : 'are') + ' due today', act: 'reviewdue', k: x.ck, go: 'Review' }));
    const weak = {}; Object.keys(s.by).forEach(k => { const i = k.indexOf('|'), ck = k.slice(0, i), tp = merged(k.slice(i + 1)), o = weak[ck + '|' + tp] || (weak[ck + '|' + tp] = { ck, tp, n: 0, ok: 0 }); o.n += s.by[k].n; o.ok += s.by[k].ok; });
    Object.values(weak).filter(x => cks.includes(x.ck) && x.n >= MIN && x.ok / x.n * 100 < WEAK && topicOf(x.ck, x.tp)).sort((a, b) => a.ok / a.n - b.ok / b.n).slice(0, 2).forEach(x => { const T = topicOf(x.ck, x.tp), read = D.breakdownOf(x.ck, x.tp); out.push({ id: 'weak:' + x.ck + x.tp, icon: 'pulse', tint: 'gold', title: 'Work on ' + T.title, why: x.ok + ' of ' + x.n + ' right in the last 30 days', act: 'pgtopic', k: x.ck, v: x.tp, go: 'Practise', read: read ? D.readHref(x.ck, read) : '' }); });
    const cards = C.dueCount(); if (cards) out.push({ id: 'cards', icon: 'cards', tint: 'violet', title: 'Review your flashcards', why: plural(cards, 'card') + ' due today', act: 'go', k: '#/flashcards/due/review', go: 'Review' });
    const tried = new Set(Object.values(st.q).filter(q => q.n).map(q => q.ck + '|' + merged(q.tp || ''))), last = P.events().slice().reverse().find(e => e.k === 'a' && !(e.fl & P.FLAGS.PLAIN) && cks.includes(e.ck) && topicOf(e.ck, P.topicOf(e)));
    if (last) { const d = S().cache[last.ck], at = d.topics.findIndex(x => x.id === merged(P.topicOf(last))), next = d.topics.slice(at + 1).find(x => x.sys === d.topics[at].sys && !tried.has(last.ck + '|' + x.id) && D.eligible(d, x.id).length >= 5); if (next) out.push({ id: 'new:' + next.id, icon: 'spark', tint: 'blue', title: 'Start ' + next.title, why: 'Next after ' + d.topics[at].title + '. ' + qs(D.eligible(d, next.id).length) + ' you have not tried', act: 'pgtopic', k: last.ck, v: next.id, go: 'Start' }); }
    return out.slice(0, 3);
  }
  const sugRow = (x, top) => '<div class="pgsug' + (top ? ' top' : '') + '"><button class="tile" data-a="' + x.act + '" data-k="' + esc(x.k) + '"' + (x.v ? ' data-v="' + esc(x.v) + '"' : '') + '>' + seal(x.icon, x.tint) + '<span class="txt"><b>' + esc(x.title) + '</b><small>' + esc(x.why) + '</small></span><span class="go">' + x.go + '</span></button>' + (x.read ? '<a class="linkbtn" data-read href="' + esc(x.read) + '">Read the Breakdown first</a>' : '') + '</div>';
  // Home shows one of these, and only when it says something its cards do not already say.
  let looked = 0; // the day a new Rewind was last looked for
  async function homeNext(y) {
    const box = document.getElementById('nextstep'); if (!box) return; const t = dayOf(Date.now()), hot = Object.keys(P.stats(t - 29, t).courses).filter(ck => D.classCourses(y).includes(ck)).slice(0, 3); await Promise.all(hot.map(ck => load(ck).catch(() => 0)).concat(D.loadLinks())); if (!box.isConnected) return;
    const busy = D.unfinished(y).length, x = suggestions(y).find(z => z.id !== 'cards' && (busy || z.id !== 'due')); if (x) box.innerHTML = '<h2>Suggested</h2>' + sugRow(x, true);
    if (looked !== t) { looked = t; await D.script('recap.js', () => window.DQRecap); if (window.DQRecap.catchUp(y, true).length) { await Promise.all(D.classCourses(y).map(ck => load(ck).catch(() => 0))); rewinds(y); D.bell(); } }
  }

  /* ---------- pieces ---------- */
  const head = (label, href, title, lead) => D.crumbs([{ label, href }, { label: title }]) + '<h1>' + title + '</h1>' + (lead ? '<p class="lead">' + lead + '</p>' : '');
  const back = (title, lead) => head('My Progress', '#/progress', title, lead);
  // Mastered, Learning, Struggling and Unseen as one bar. The counts are in words below it, so nothing depends on the colours.
  function masteryBar(c, big) {
    if (!c.total) return '<p class="empty">No questions here yet.</p>';
    return '<div class="mbar' + (big ? ' big' : '') + '" role="img" aria-label="' + LAB.map(([l, i]) => c.by[i] + ' ' + l.toLowerCase()).join(', ') + '">' + LAB.map(([l, i]) => c.by[i] ? '<i class="m' + i + '" style="flex-grow:' + c.by[i] + '"></i>' : '').join('') + '</div>' +
      (big ? '<ul class="mkey">' + LAB.map(([l, i]) => '<li><i class="m' + i + '"></i>' + l + '<b>' + c.by[i] + '</b></li>').join('') + '</ul>' : '');
  }
  const coverText = c => c.seen ? '<b>' + c.mastery + '%</b> mastered · <b>' + c.coverage + '%</b> covered' : 'Not started';
  const spanChips = y => { const sem = semDates(y), on = ui().span || 'week'; return '<div class="chips scroll pgspan" role="group" aria-label="Period">' + P.SPANS.filter(x => x[0] !== 'sem' || sem).map(([v, l]) => '<button class="chip" data-a="pgspan" data-v="' + v + '" aria-pressed="' + (v === on) + '">' + l + '</button>').join('') + '</div>'; };
  const rangeNow = y => P.span(ui().span || 'week', null, semDates(y)), spanName = () => ({ today: 'Today', week: 'This week', month: 'Last 30 days', sem: 'This semester', all: 'All time' }[ui().span || 'week']);
  const stat = (v, l, s) => '<span><b>' + v + '</b><small>' + l + '</small>' + (s ? '<em>' + s + '</em>' : '') + '</span>';

  /* ---------- recent work: whole sessions, each opening what it was ---------- */
  function sessions(from, to, limit) {
    const by = new Map(), L = P.events(); for (let i = L.length - 1; i >= 0; i--) { const e = L[i]; if (e.day > to || e.k === 'o' || e.k === 'i' || e.k === 'm' || e.k === 'b') continue; if (e.day < from) break; const k = e.k === 'k' ? 'a' : e.k, id = k + e.ses + '@' + e.day; let x = by.get(id); if (!x) { if (limit && by.size >= limit) continue; by.set(id, x = { k, ses: e.ses, day: e.day, t: e.t, n: 0, ok: 0, secs: 0, ck: e.ck, tp: e.tp, md: e.md, items: new Set() }); } if (e.k === 'k') { x.check = e.x; continue; } x.n++; x.ok += e.k === 'a' ? e.out : 0; x.secs += e.secs; x.items.add(e.q); }
    return [...by.values()];
  }
  function sessionRow(x) {
    const a = x.k === 'a' && store.get('dq.att.' + x.ses, null), hist = x.k === 's' && store.get('dq.pr.hist', []).find(h => h.id === x.ses), live = x.k === 'a' && !a && D.unfinished(S().route.year).find(u => u.act === 'resume' && (store.get('dq.save.' + u.k, {}) || {}).id === x.ses);
    const when = x.day === dayOf(Date.now()) ? 'Today, ' + clock(x.t) : date(x.day) + ', ' + clock(x.t);
    const o = x.k === 'a' ? { icon: a && a.check ? 'check' : 'qbank', tint: 'blue', title: a ? a.label : live ? live.title : x.md === 'check' ? 'Understanding Check' : (topicOf(x.ck, x.tp) || {}).title || 'Practice', sub: titleOf(x.ck), num: x.ok + ' of ' + x.n + ' right', href: a ? '#/results/' + x.ses : '', act: live ? 'resume' : '', key: live ? live.k : '' }
      : x.k === 'c' ? { icon: 'cards', tint: 'violet', title: 'Flashcards', sub: { learn: 'New cards', review: 'Smart Review', free: 'Free Practice' }[x.md] || '', num: plural(x.items.size, 'card'), href: '#/flashcards' }
      : x.k === 's' ? { icon: 'microscope', tint: 'red', title: hist ? hist.label : 'Practical', sub: 'Anatomy practicals', num: plural(x.n, 'station'), href: hist ? '#/practical/results/' + x.ses : '' }
      : { icon: 'hand', tint: 'gold', title: x.k === 'g' ? 'Sign lesson' : 'Sign recall', sub: 'Sign Language', num: x.k === 'g' ? 'Finished' : plural(x.items.size, 'sign') + ', your own rating', href: x.ck ? D.baseHash(D.routeFromKey(x.ck), 'course') : '' };
    const inner = seal(o.icon, o.tint) + '<span class="txt"><b>' + esc(o.title) + '</b><small>' + esc([o.sub, when].filter(Boolean).join(' · ')) + '</small></span><span class="pgn">' + esc(o.num) + '</span>';
    return o.act ? '<button class="tile" data-a="' + o.act + '" data-k="' + esc(o.key) + '">' + inner + I.chev + '</button>' : o.href ? '<a class="tile" href="' + esc(o.href) + '">' + inner + I.chev + '</a>' : '<div class="tile">' + inner + '</div>';
  }

  /* ---------- the overview ---------- */
  function overview(r) {
    const y = r.year, t = dayOf(Date.now()), [from, to] = rangeNow(y), s = P.stats(from, to), run = P.streakNow(), st = P.state(), cks = D.classCourses(y), sug = suggestions(y), recent = sessions(0, t, 5), acc = P.pct(s.ok, s.n), any = P.events().length || Object.keys(st.q).length;
    const more = (h, icon, tint, b, sm) => '<a class="tile" href="#/progress/' + h + '">' + seal(icon, tint) + '<span class="txt"><b>' + b + '</b><small>' + sm + '</small></span>' + I.chev + '</a>';
    if (!any) return wrap(head('Profile', '#/profile', 'My Progress', 'Answer some questions and your progress will show here. Only you can see it.') + '<section class="soonbox">' + seal('chart', 'blue') + '<h2>Start with ten questions</h2><p>That is enough for a first study day and a first look at your accuracy.</p><a class="btn primary" href="#/qbank">Go to Q Bank</a></section><h2>More</h2><div class="tiles">' + more('goals', 'flag', 'gold', 'Daily goals', 'Choose what a good day looks like') + '</div>') + D.sheetHtml();
    const subjects = cks.map(ck => { const d = S().cache[ck]; if (!d) return ''; const c = P.cover(D.eligible(d), st); return { c, html: '<a class="pgsub" href="#/progress/subject/' + code(ck) + '"><span class="pgsh"><b>' + esc(titleOf(ck)) + '</b>' + I.chev + '</span>' + masteryBar(c) + '<small>' + coverText(c) + (c.seen ? ' · ' + c.seen + ' of ' + c.total + ' tried' : ' · ' + qs(c.total)) + '</small></a>' }; }).filter(Boolean).sort((a, b) => b.c.seen - a.c.seen);
    const started = subjects.filter(x => x.c.seen), rest = subjects.filter(x => !x.c.seen);
    return wrap(head('Profile', '#/profile', 'My Progress', 'Only you can see this. It is saved on this device.') + spanChips(y) +
      '<section class="pgcard" aria-label="' + spanName() + '"><h2>' + spanName() + '</h2><div class="pstats">' + stat(spent(s.active), 'Study time') + stat(pc(acc), 'Accuracy', s.n ? s.ok + ' of ' + s.n + ' right' : 'No questions yet') + stat(run.now, run.now === 1 ? 'Day streak' : 'Days in a row', run.today ? 'Today counts' : '') + '</div>' + (from === to || to - from > 6 ? '' : weekBars(from, to)) + '</section>' +
      (sug.length ? '<h2>Needs attention</h2><div class="tiles">' + sug.map((x, i) => sugRow(x, !i)).join('') + '</div>' : '<h2>Needs attention</h2><p class="empty">Nothing is due and no topic stands out. Suggestions appear after about ' + MIN + ' answers in a topic.</p>') +
      '<h2>Subjects</h2>' + (started.length ? '<ul class="mkey one"><li><i class="m3"></i>Mastered</li><li><i class="m2"></i>Learning</li><li><i class="m1"></i>Struggling</li><li><i class="m0"></i>Unseen</li></ul>' : '') + '<div class="pgsubs">' + started.concat(started.length ? [] : rest).map(x => x.html).join('') + '</div>' + (started.length && rest.length ? '<details class="perf"><summary>' + plural(rest.length, 'subject') + ' not started' + I.chev + '</summary><div class="pgsubs">' + rest.map(x => x.html).join('') + '</div></details>' : '') +
      (missing(cks) ? '<p class="banner">Some subjects could not load, so they are not shown.</p>' : '') +
      (recent.length ? '<div class="h2row"><h2>Recent activity</h2><a class="linkbtn" href="#/progress/calendar">See all</a></div><div class="tiles">' + recent.map(sessionRow).join('') + '</div>' : '') +
      '<h2>More</h2><div class="tiles">' + more('goals', 'flag', 'gold', 'Daily goals and mission', goalLine()) + more('calendar', 'cal', 'green', 'Calendar', plural(run.days, 'study day') + ' so far') + more('charts', 'chart', 'blue', 'Charts and simulations', 'Accuracy over time, first attempts and pace') + more('records', 'arena', 'red', 'Records', 'Your best so far') + more('rewind', 'clock', 'violet', 'DOMiNANCE Rewind', 'Recaps of your weeks and months') + more('report', 'list', 'blue', 'Progress report', 'A private PDF for a period you choose') + '</div>' + (window.DQGSL && window.DQGSL.progress ? window.DQGSL.progress(y) : '')) + D.sheetHtml();
  }
  const missing = cks => cks.some(ck => !S().cache[ck]);
  function weekBars(from, to) {
    const days = P.state().days, l = []; for (let d = from; d <= to; d++) { const x = days[d] || {}; l.push({ d, m: Math.round((x.secs || 0) / 60), n: (x.q || x.oq || 0) + (x.c || x.oc || 0) + (x.s || 0) }); } const top = Math.max(1, ...l.map(x => x.n));
    return '<span class="pweek" role="img" aria-label="Answers and cards each day: ' + l.map(x => date(x.d, { weekday: 'short' }) + ' ' + x.n).join(', ') + '">' + l.map(x => '<span><em>' + (x.n || '') + '</em><i style="height:' + Math.round(x.n / top * 100) + '%"></i><small>' + date(x.d, { weekday: 'short' }).slice(0, 1) + '</small></span>').join('') + '</span><p class="pgcap">Questions and cards each day</p>';
  }

  /* ---------- one subject, then one topic with its parts and questions ---------- */
  const startBtn = (ck, tp, n) => '<button class="btn primary" data-a="pgsmart" data-k="' + esc(ck) + '" data-v="' + esc(tp || '') + '">Smart Practice · ' + Math.min(20, n) + '</button>';
  const smartNote = '<p class="empty">Smart Practice mixes about 40% struggling, 30% learning and 20% new questions, and 10% that you mastered a while ago.</p>';
  function subject(r) {
    const ck = ckOf(r.id), d = S().cache[ck], y = r.year; if (!d) return wrap(back('Subject') + '<p class="banner">This subject could not load. Check your connection and try again.</p>');
    if (r.x) return topicPage(r, ck, d); const st = P.state(), ids = D.eligible(d), c = P.cover(ids, st), [from, to] = rangeNow(y), s = P.stats(from, to, { ck }), all = P.stats(0, to, { ck }), quiz = (D.courseRootObj(D.routeFromKey(ck)) || {}).quizzes;
    const tr = { year: D.routeFromKey(ck).year }, count = {}; ids.forEach(id => { const q = d.byId[id]; (count[q.topic] || (count[q.topic] = [])).push(id); });
    const systems = []; d.topics.forEach(t => { if (!count[t.id]) return; let g = systems.find(z => z.id === t.sys); if (!g) systems.push(g = { id: t.sys, title: t.sysTitle, topics: [] }); g.topics.push(t); });
    const strong = topicScores(all, ck).filter(x => x.n >= MIN), best = strong.filter(x => x.p >= 75).slice(0, 3), low = strong.filter(x => x.p < WEAK).slice(-3).reverse(), cards = cardsOf(ck), px = store.get('dq.pr.rec', {}), done = Object.keys(px).length;
    return wrap(back(esc(titleOf(ck))) + '<section class="pgcard">' + '<div class="pstats two">' + stat(pc(c.mastery), 'Mastered', c.by[3] + ' of ' + c.total) + stat(pc(c.coverage), 'Covered', c.seen + ' of ' + c.total) + '</div>' + masteryBar(c, true) + (c.total ? startBtn(ck, '', c.total) : '') + '</section>' + (c.seen ? '' : smartNote) +
      spanChips(y) + '<div class="pstats line">' + stat(pc(P.pct(s.ok, s.n)), 'Accuracy', s.n ? s.ok + ' of ' + s.n : 'No answers') + stat(pc(P.pct(s.fok, s.fn)), 'First attempts', s.fn ? s.fok + ' of ' + s.fn : '') + stat(s.timed ? Math.round(s.secs / s.timed) + ' s' : '–', 'Per question', s.timed ? 'Average' : '') + '</div>' +
      (best.length || low.length ? '<div class="pgtwo">' + (best.length ? '<div><h2>Strong</h2>' + best.map(x => scoreRow(x, ck)).join('') + '</div>' : '') + (low.length ? '<div><h2>Needs work</h2>' + low.map(x => scoreRow(x, ck)).join('') + '</div>' : '') + '</div>' : '') +
      '<h2>' + (quiz ? 'Quizzes' : 'Topics') + '</h2><div id="topics">' + D.tree(Object.assign(D.routeFromKey(ck), tr), systems, { q: '', note: l => { const k = P.cover([].concat(...l.map(t => count[t.id] || [])), st); return k.seen ? k.mastery + '% mastered · ' + k.coverage + '% covered' : qs(k.total); }, row: (t, n) => { const k = P.cover(count[t.id], st); return '<li><a class="pgt" href="#/progress/subject/' + code(ck) + '/' + encodeURIComponent(t.id) + '"><span class="tn">' + n + '</span><span class="txt"><b>' + esc(t.title) + '</b>' + masteryBar(k) + '<small>' + (k.seen ? k.by[3] + ' mastered, ' + k.seen + ' of ' + k.total + ' tried' : qs(k.total) + ', not started') + '</small></span>' + I.chev + '</a></li>'; } }) + '</div>' +
      (cards.total || (done && ck === 'hb2/anatomy') ? '<h2>Other study in this subject</h2><p class="empty">Kept apart: each has a rule of its own.</p><div class="tiles">' + (cards.total ? '<a class="tile" href="#/flashcards/decks">' + seal('cards', 'violet') + '<span class="txt"><b>Flashcards</b><small>' + cards.by[3] + ' of ' + cards.total + ' Locked In</small></span>' + I.chev + '</a>' : '') + (done && ck === 'hb2/anatomy' ? '<a class="tile" href="#/hb2/anatomy/sc">' + seal('microscope', 'red') + '<span class="txt"><b>Practicals</b><small>' + plural(done, 'station') + ' done</small></span>' + I.chev + '</a>' : '') + '</div>' : '')) + D.sheetHtml();
  }
  const cardsOf = ck => { const own = C.own(), on = C.active(), decks = own.decks.filter(x => x.c === ck).map(x => x.id).concat(Object.keys(on).filter(k => on[k].on && on[k].c === ck)); return C.tallyOf(decks.length ? C.scopeIds({ decks }, true) : []); };
  function topicScores(s, ck) { const by = {}; Object.keys(s.by).forEach(k => { const i = k.indexOf('|'), c = k.slice(0, i), T = c === ck && topicOf(ck, k.slice(i + 1)); if (!T) return; const o = by[T.id] || (by[T.id] = { t: T, ck, n: 0, ok: 0 }); o.n += s.by[k].n; o.ok += s.by[k].ok; }); return Object.values(by).map(o => Object.assign(o, { p: P.pct(o.ok, o.n) })).sort((a, b) => b.p - a.p || b.n - a.n); }
  const scoreRow = (x, ck) => '<a class="pgscore" href="#/progress/subject/' + code(ck) + '/' + encodeURIComponent(x.t.id) + '"><b>' + x.p + '%</b><span>' + esc(x.t.title) + '<small>' + x.ok + ' of ' + x.n + '</small></span></a>';
  function topicPage(r, ck, d) {
    const T = topicOf(ck, r.x), st = P.state(); if (!T) return wrap(back('Topic') + '<p class="empty">This topic is no longer in the bank.</p>'); const ids = D.eligible(d, T.id), c = P.cover(ids, st), f = ui().lv || 'all', part = ui().part || '', parts = {}, s = P.stats(0, dayOf(Date.now()), { ck, tp: T.id }), read = D.breakdownOf(ck, T.id);
    ids.forEach(id => { const q = d.byId[id], k = (T.includes && (T.includes.find(x => x.id === q.topic0) || {}).title) || q.sub || ''; (parts[k] || (parts[k] = [])).push(id); }); const names = Object.keys(parts), several = names.filter(Boolean).length > 1;
    const list = (several && parts[part] ? parts[part] : ids).filter(id => f === 'all' || String((st.q[id] || {}).l || 0) === f), show = ui().more || 30, k = l => P.cover(l, st);
    return wrap(D.crumbs([{ label: 'My Progress', href: '#/progress' }, { label: titleOf(ck), href: '#/progress/subject/' + code(ck) }, { label: T.title }]) + '<h1>' + esc(T.title) + '</h1><section class="pgcard"><div class="pstats two">' + stat(pc(c.mastery), 'Mastered', c.by[3] + ' of ' + c.total) + stat(pc(P.pct(s.ok, s.n)), 'Accuracy', s.n ? s.ok + ' of ' + s.n + ' answers' : 'No answers yet') + '</div>' + masteryBar(c, true) + (c.total ? startBtn(ck, T.id, c.total) : '') + (read ? '<a class="btn" data-read href="' + esc(D.readHref(ck, read)) + '">Read Breakdown</a>' : '') + '</section>' + '<p class="empty">A question is mastered after three right answers in a row, on three different days.</p>' +
      (several ? '<h2>Parts</h2><div class="pgparts">' + names.map(n => { const x = k(parts[n]); return '<button class="pgt" data-a="pgpart" data-v="' + esc(n) + '" aria-pressed="' + (n === part) + '"><span class="txt"><b>' + esc(n || 'Other') + '</b>' + masteryBar(x) + '<small>' + x.by[3] + ' mastered, ' + x.seen + ' of ' + x.total + ' tried</small></span></button>'; }).join('') + '</div>' : '') +
      '<h2>Questions</h2><div class="chips scroll" role="group" aria-label="Show">' + [['all', 'All', c.total]].concat(LAB.slice().reverse().sort((a, b) => [1, 2, 0, 3].indexOf(a[1]) - [1, 2, 0, 3].indexOf(b[1])).map(([l, i]) => [String(i), l, c.by[i]])).map(([v, l, n]) => '<button class="chip" data-a="pglevel" data-v="' + v + '" aria-pressed="' + (f === v) + '">' + l + ' <i>' + n + '</i></button>').join('') + '</div>' +
      (list.length ? '<ul class="bklist pgq">' + list.slice(0, show).map(id => { const q = d.byId[id], x = st.q[id], l = x ? x.l : 0, sm = q.sign ? 'Sign: ' + q.parts[0].answer : q.stem; return '<li><button data-a="bkopen" data-id="' + esc(id) + '" data-k="' + esc(ck) + '"><i class="m' + l + '" aria-hidden="true"></i><span class="txt"><b class="stem">' + esc(sm.length > 120 ? sm.slice(0, 117) + '…' : sm) + '</b><small>' + P.LEVELS[l] + (x && x.n ? ' · ' + x.c + ' of ' + x.n + ' right' : '') + (P.tired(x, dayOf(Date.now())) ? ' · due again' : '') + '</small></span>' + I.chev + '</button></li>'; }).join('') + '</ul>' + (list.length > show ? '<button class="btn wide" data-a="pgmore">Show ' + Math.min(30, list.length - show) + ' more</button>' : '') : '<p class="empty">Nothing here.</p>')) + D.sheetHtml();
  }

  /* ---------- the calendar and one day ---------- */
  const weight = D0 => { if (!D0) return 0; const m = Math.max((D0.secs || 0) / 60, ((D0.q || D0.oq || 0) + (D0.c || D0.oc || 0)) / 2 + (D0.s || 0) * 2 + (D0.g || 0) * 8 + (D0.b || 0) * 8); return !m ? 0 : m < 10 ? 1 : m < 25 ? 2 : m < 50 ? 3 : 4; };
  function monthGrid(mo) {
    const n0 = new Date(), at = new Date(n0.getFullYear(), n0.getMonth() + mo, 1), n = new Date(at.getFullYear(), at.getMonth() + 1, 0).getDate(), lead = (at.getDay() + 6) % 7, t = dayOf(Date.now()), days = P.state().days, saved = new Set(P.streakNow().saved); let k = 0;
    const cells = [...Array(n)].map((_, i) => { const d = Math.round(Date.UTC(at.getFullYear(), at.getMonth(), i + 1) / DAY), x = days[d], w = weight(x), ok = P.qualifies(x, d), sh = saved.has(d); if (ok) k++; const say = date(d, { day: 'numeric', month: 'long' }) + (ok ? ', study day' : sh ? ', protected by a shield' : w ? ', some study' : ', no study'); return w ? '<a href="#/progress/day/' + d + '" class="w' + w + (ok ? ' on' : '') + (d === t ? ' now' : '') + '" aria-label="' + say + '">' + (i + 1) + '</a>' : '<span class="' + (sh ? 'saved' : '') + (d === t ? ' now' : '') + (d > t ? ' later' : '') + '" aria-label="' + say + '">' + (i + 1) + (sh ? I.shield : '') + '</span>'; }).join('');
    return { k, html: '<div class="calhead"><button class="iconbtn" data-a="pgmonth" data-v="-1" aria-label="Previous month">' + I.back + '</button><b role="status">' + at.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) + '</b><button class="iconbtn" data-a="pgmonth" data-v="1"' + (mo >= 0 ? ' disabled' : '') + ' aria-label="Next month">' + I.chev + '</button></div><div class="cal heat"><i>M</i><i>T</i><i>W</i><i>T</i><i>F</i><i>S</i><i>S</i>' + '<u></u>'.repeat(lead) + cells + '</div><p class="heatkey"><span>Less</span><i class="w1"></i><i class="w2"></i><i class="w3"></i><i class="w4"></i><span>More study</span><span class="dotkey"><i></i>Study day</span>' + (saved.size ? '<span>' + I.shield + 'Protected</span>' : '') + '</p>' };
  }
  const RULE = () => { const q = P.table(dayOf(Date.now())).qualify; return 'A study day is any one of: ' + q.questions + ' different questions, ' + q.cards + ' different flashcards, ' + q.stations + ' practical stations, a sign lesson, or a Breakdown with its check. With fewer than ' + q.cards + ' cards, all of them count.'; };
  function calendar() { const s = P.streakNow(), g = monthGrid(ui().mo || 0); return wrap(back('Calendar') + '<div class="pstats line">' + stat(s.now, 'Current streak') + stat(s.best, 'Best streak') + stat(g.k, 'Study days this month') + '</div>' + g.html + '<p class="empty">' + RULE() + ' Tap a day to open its work.</p>') + D.sheetHtml(); }
  function dayPage(r) {
    const d = +r.id || 0, x = P.state().days[d], l = sessions(d, d), s = P.stats(d, d), sims = s.sims; const line = (n, t) => n ? '<li><b>' + n + '</b> ' + t + '</li>' : '';
    return wrap(D.crumbs([{ label: 'Calendar', href: '#/progress/calendar' }, { label: '' }]) + '<h1>' + longDate(d) + '</h1>' + (!x ? '<p class="empty">Nothing was recorded on this day.</p>' : '<p class="lead">' + (P.qualifies(x, d) ? 'A study day.' : 'Some study, but not enough for a study day.') + (x.secs ? ' ' + spent(x.secs) + ' in all.' : '') + '</p><ul class="pgday">' + line(x.q || x.oq, 'questions answered' + (s.n ? ', ' + s.ok + ' right' : '')) + line(x.c || x.oc, 'different cards') + line(x.s, 'stations') + line(x.g, 'sign lessons') + line(x.b, 'Breakdowns with their check') + line(sims.length, sims.length === 1 ? 'simulation' : 'simulations') + line(x.xp, P.rules().label) + '</ul>' + (l.length ? '<h2>What you did</h2><div class="tiles">' + l.map(sessionRow).join('') + '</div>' : '<p class="empty">Only the totals of this day were kept.</p>'))) + D.sheetHtml();
  }

  /* ---------- charts ----------
     One line, one scale. A point needs at least five answers, so a single lucky answer never draws a peak. The table under it
     has the same numbers. */
  function buckets(from, to, s) {
    const first = Object.keys(s.daily).map(Number).sort((a, b) => a - b)[0]; if (first == null) return []; const a = Math.max(from, first), size = to - a <= 14 ? 1 : to - a <= 120 ? 7 : 30, out = [];
    for (let e = to; e >= a; e -= size) { const o = { from: Math.max(a, e - size + 1), to: e, n: 0, ok: 0 }; for (let d = o.from; d <= e; d++) if (s.daily[d]) { o.n += s.daily[d].n; o.ok += s.daily[d].ok; } out.unshift(o); } return out.map(o => Object.assign(o, { p: o.n >= 5 ? P.pct(o.ok, o.n) : null, l: size === 1 ? date(o.to) : size === 7 ? date(o.from) : date(o.to, { month: 'short', year: '2-digit' }) }));
  }
  function lineChart(l) {
    const pts = l.map((o, i) => [i, o]).filter(x => x[1].p != null); if (pts.length < 2) return '<p class="empty">The line starts when there are two periods with five answers or more.</p>';
    const W = 320, H = 150, L = 30, R = 14, T = 14, B = 22, x = i => L + (W - L - R) * (l.length > 1 ? i / (l.length - 1) : .5), y = p => T + (H - T - B) * (1 - p / 100), last = pts[pts.length - 1], sel = pts.find(p => p[0] === ui().pt) || last;
    return '<figure class="pgline"><figcaption role="status"><b>' + sel[1].p + '%</b> ' + sel[1].l + ' · ' + sel[1].ok + ' of ' + sel[1].n + ' right</figcaption><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Accuracy over time, from ' + pts[0][1].p + '% to ' + last[1].p + '%">' + [0, 50, 100].map(p => '<path class="grid" d="M' + L + ' ' + y(p) + 'H' + (W - R) + '"/><text x="' + (L - 6) + '" y="' + (y(p) + 3.5) + '" text-anchor="end">' + p + '</text>').join('') + '<path class="ln" d="' + pts.map(([i, o], k) => (k ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(o.p).toFixed(1)).join('') + '"/>' + pts.map(([i, o]) => '<circle class="' + (i === sel[0] ? 'on' : '') + '" cx="' + x(i).toFixed(1) + '" cy="' + y(o.p).toFixed(1) + '" r="4"/>').join('') + '<text x="' + x(pts[0][0]) + '" y="' + (H - 5) + '" text-anchor="' + (pts[0][0] ? 'middle' : 'start') + '">' + pts[0][1].l + '</text><text x="' + x(last[0]) + '" y="' + (H - 5) + '" text-anchor="end">' + last[1].l + '</text>' + pts.map(([i, o]) => '<rect data-a="pgpoint" data-v="' + i + '" x="' + (x(i) - Math.max(8, (W - L - R) / l.length / 2)).toFixed(1) + '" y="0" width="' + Math.max(16, (W - L - R) / l.length).toFixed(1) + '" height="' + H + '" fill="transparent"/>').join('') + '</svg><details><summary>Show as a table</summary><table><tr><th>From</th><th>Right</th><th>Accuracy</th></tr>' + l.filter(o => o.n).map(o => '<tr><td>' + o.l + '</td><td>' + o.ok + ' of ' + o.n + '</td><td>' + (o.p == null ? 'Too few' : o.p + '%') + '</td></tr>').join('') + '</table></details></figure>';
  }
  function charts(r) {
    const y = r.year, [from, to] = rangeNow(y), cks = D.classCourses(y), f = cks.includes(ui().ck) ? { ck: ui().ck } : {}, s = P.stats(from, to, f), len = to - from + 1, was = from > 0 ? P.stats(from - len, from - 1, f) : null, up = was && s.n >= ENOUGH && was.n >= ENOUGH ? P.pct(s.ok, s.n) - P.pct(was.ok, was.n) : null, used = Object.keys(P.stats(0, to).courses).filter(ck => cks.includes(ck));
    return wrap(back('Charts and simulations') + spanChips(y) + (used.length > 1 ? '<div class="chips scroll" role="group" aria-label="Subject"><button class="chip" data-a="pgck" data-v="" aria-pressed="' + !f.ck + '">All subjects</button>' + used.map(ck => '<button class="chip" data-a="pgck" data-v="' + esc(ck) + '" aria-pressed="' + (f.ck === ck) + '">' + esc(titleOf(ck)) + '</button>').join('') + '</div>' : '') +
      (s.n ? '<section class="pgcard"><h2>Accuracy</h2>' + lineChart(buckets(from, to, s)) + (up == null ? '' : '<p class="empty">' + (up === 0 ? 'The same as the period before.' : Math.abs(up) + ' percentage point' + (Math.abs(up) === 1 ? '' : 's') + (up > 0 ? ' higher' : ' lower') + ' than the ' + (len === 1 ? 'day' : len + ' days') + ' before (' + was.ok + ' of ' + was.n + ').') + '</p>') + '</section><div class="pstats line">' + stat(pc(P.pct(s.fok, s.fn)), 'First attempts', s.fn ? s.fok + ' of ' + s.fn + ' right' : 'None in this period') + stat(pc(P.pct(s.ok - s.fok, s.n - s.fn)), 'Later attempts', s.n - s.fn ? s.ok - s.fok + ' of ' + (s.n - s.fn) + ' right' : 'None in this period') + stat(s.timed ? Math.round(s.secs / s.timed) + ' s' : '–', 'Per question', s.timed ? 'Average' : 'Not timed') + '</div>' : '<p class="empty">No questions were answered in this period.</p>') +
      '<h2>Simulations</h2><p class="empty">Scored on every mark, with nothing for a blank, so they are kept apart from practice.</p>' + (s.sims.length ? '<div class="tiles">' + s.sims.slice(0, 20).map(m => { const has = m.md === 'px' ? store.get('dq.pr.hist', []).some(h => h.id === m.id) : store.get('dq.att.' + m.id, null), inner = '<span class="pct">' + pc(P.pct(m.got, m.total)) + '</span><span class="txt"><b>' + esc(titleOf(m.ck) || 'Simulation') + (m.md === 'px' ? ' practical' : '') + '</b><small>' + m.got + ' of ' + m.total + ' marks · ' + plural(m.n, m.md === 'px' ? 'station' : 'question') + ' · ' + date(dayOf(m.t)) + '</small></span>'; return has ? '<a class="tile" href="' + (m.md === 'px' ? '#/practical/results/' : '#/results/') + esc(m.id) + '">' + inner + I.chev + '</a>' : '<div class="tile">' + inner + '</div>'; }).join('') + '</div>' : '<p class="empty">None in this period.</p>') +
      (s.cards || s.recalls ? '<h2>Your own ratings</h2><p class="empty">How you rated yourself in Flashcards. These never count as accuracy.</p><div class="fcrated">' + [['Missed', 'm'], ['Partly', 'p'], ['Struggled', 's'], ['Nailed it', 'n']].map(([l, k], i) => '<span class="r-' + k + '"><b>' + s.cardOut[i] + '</b>' + l + '</span>').join('') + '</div>' : '')) + D.sheetHtml();
  }

  /* ---------- records ---------- */
  function recordsPage() {
    const x = P.records(), row = (icon, tint, l, v, sm, href) => '<' + (href ? 'a href="' + href + '"' : 'div') + ' class="tile">' + seal(icon, tint) + '<span class="txt"><b>' + l + '</b><small>' + sm + '</small></span><span class="pgn big">' + v + '</span>' + (href ? I.chev : '') + '</' + (href ? 'a' : 'div') + '>', wk = x.week;
    return wrap(back('Records') + '<div class="tiles">' + row('flame', 'red', 'Longest streak', plural(x.streak, 'day'), x.streakEnd ? 'Up to ' + date(x.streakEnd, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Your first study day starts it') + row('check', 'green', 'Questions mastered', x.mastered, x.ever > x.mastered ? x.ever + ' at one time or another' : 'Three right in a row on three days') + row('bolt', 'gold', 'Most right in a row', x.run, x.runAt ? date(dayOf(x.runAt), { day: 'numeric', month: 'short', year: 'numeric' }) : 'Answer a few questions to start') + row('cal', 'blue', 'Busiest week', wk ? wk.secs ? spent(wk.secs) : wk.q + wk.c + ' answers' : '–', wk ? 'Week of ' + date(wk.from, { day: 'numeric', month: 'short', year: 'numeric' }) + ' · ' + qs(wk.q) + ', ' + plural(wk.c, 'card') : 'No study recorded yet') + '</div>' +
      '<h2>Best simulations</h2>' + (x.sims.length ? '<p class="empty">Only simulations of the same subject and length are compared.</p><div class="tiles">' + x.sims.map(m => { const e = m.e; return row('timer', 'violet', esc(titleOf(e.ck) || 'Simulation') + ' · ' + plural(e.x[3], e.md === 'px' ? 'station' : 'question'), Math.round(m.p * 100) + '%', e.x[0] + ' of ' + e.x[1] + ' marks · best of ' + m.n); }).join('') + '</div>' : '<p class="empty">Finish a simulation and your best score will be kept here.</p>')) + D.sheetHtml();
  }

  /* ---------- goals and the mission ---------- */
  const UNIT = { q: ['questions', 'Questions', 5, 200], c: ['cards', 'Flashcards', 5, 200], m: ['minutes', 'Study minutes', 5, 480] };
  const goalLine = () => { const g = P.goals(), x = P.goalNow(g, P.state().days[dayOf(Date.now())], dayOf(Date.now())); return !g.on ? 'Not set' : !x.on ? 'A day off today' : x.list.map(l => Math.min(l.have, l.need) + ' of ' + l.need + ' ' + l.unit).join(', '); };
  function goalsPage(r) {
    const g = P.goals(), sem = store.get(semKey(r.year), {}) || {}, sm = D.semOf(D.yearById(r.year)), m = P.missionNow(), names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], x = P.goalNow(g, P.state().days[dayOf(Date.now())], dayOf(Date.now()));
    const line = k => { const [unit, l] = UNIT[k], on = g[k] > 0, v = g[k] || P.GOALS[k]; return '<div class="goalrow"><label class="check"><input type="checkbox" data-pg="gon" data-k="' + k + '"' + (on ? ' checked' : '') + '> ' + l + '</label><span class="stepper"><button class="iconbtn" data-a="pggoal" data-k="' + k + '" data-v="-1" aria-label="Fewer ' + unit + '"' + (on ? '' : ' disabled') + '>−</button><input class="tin" type="number" inputmode="numeric" min="1" max="' + UNIT[k][3] + '" data-pg="gn" data-k="' + k + '" aria-label="' + l + ' a day" value="' + v + '"' + (on ? '' : ' disabled') + '><button class="iconbtn" data-a="pggoal" data-k="' + k + '" data-v="1" aria-label="More ' + unit + '"' + (on ? '' : ' disabled') + '>+</button></span></div>'; };
    const hint = adjust(g);
    return wrap(back('Daily goals', 'Pick what a good day looks like. Missing one costs nothing and never touches your streak.') + '<div class="swrow"><label><span><b>Daily goals</b><small>' + (g.on ? 'The first one you reach each day earns ' + P.table(dayOf(Date.now())).awards.dailyGoal + ' ' + P.rules().label : 'Off') + '</small></span><input type="checkbox" role="switch" data-pg="goals"' + (g.on ? ' checked' : '') + '></label></div>' +
      (g.on ? (x.on ? '<div class="goalbars">' + goalBars(x) + '</div>' : '') + '<div class="goalset">' + Object.keys(UNIT).map(line).join('') + '</div>' + (hint ? '<div class="banner soft">' + hint.text + ' <button class="linkbtn" data-a="pgadjust" data-k="' + hint.k + '" data-v="' + hint.to + '">Change to ' + hint.to + '</button></div>' : '') + '<div class="field"><span class="lbl">Days</span><div class="chips daypick" role="group" aria-label="Goal days">' + [1, 2, 3, 4, 5, 6, 0].map(d => '<button class="chip" data-a="pgday" data-v="' + d + '" aria-pressed="' + g.days.includes(d) + '">' + names[d] + '</button>').join('') + '</div></div>' + '<div class="swrow"><label><span><b>Include goals in my daily reminder</b><small>Part of the one message a day you can turn on in Settings</small></span><input type="checkbox" role="switch" data-pg="grem"' + (g.rem ? ' checked' : '') + '></label></div>' : '') +
      '<h2>Study mission</h2>' + missionHtml(m, r.year) +
      '<h2>Semester dates</h2><p class="empty">' + (sm ? esc(D.yearById(r.year).title + ', ' + sm.title) + '. ' : '') + 'With these you can see a whole semester in My Progress and get a semester Rewind.</p><div class="twodates"><label><span class="lbl">Starts</span><input class="tin" type="date" data-pg="sem" data-k="from" value="' + esc(sem.from || '') + '"></label><label><span class="lbl">Ends</span><input class="tin" type="date" data-pg="sem" data-k="to" value="' + esc(sem.to || '') + '"></label></div>' + (sem.from && sem.to && !semDates(r.year) ? '<p class="inline-err" role="alert">The end has to be after the start.</p>' : '')) + D.sheetHtml();
  }
  const goalBars = x => x.list.map(l => '<span class="gb' + (l.ok ? ' ok' : '') + '"><small>' + UNIT[l.k][1] + '</small><b>' + (l.ok ? I.check : '') + Math.min(l.have, 9999) + ' of ' + l.need + '</b><i class="fbar" aria-hidden="true"><i style="width:' + Math.min(100, Math.round(l.have / l.need * 100)) + '%"></i></i></span>').join('');
  // A change is only ever offered, after two weeks with a goal that was nearly always missed or passed by far.
  function adjust(g) {
    if (!g.on || !g.at || Date.now() - g.at < 14 * DAY) return null; const t = dayOf(Date.now()), days = P.state().days, use = []; for (let d = t - 14; d < t; d++) if (g.days.includes(P.weekday(d)) && days[d]) use.push(days[d]); if (use.length < 8) return null;
    for (const [k, f] of [['q', D0 => D0.uq], ['c', D0 => D0.c], ['m', D0 => D0.secs / 60]]) { if (!g[k]) continue; const v = use.map(f).sort((a, b) => a - b), mid = v[Math.floor(v.length / 2)], to = Math.max(5, Math.round(mid / 5) * 5); if (mid && mid < g[k] * .5 && to < g[k]) return { k, to, text: 'On most days you did about ' + Math.round(mid) + ' ' + UNIT[k][0] + '. A smaller goal may suit you better.' }; if (mid > g[k] * 1.75) return { k, to, text: 'You usually pass this goal: about ' + Math.round(mid) + ' ' + UNIT[k][0] + ' a day.' }; } return null;
  }
  // Offers only what can be finished with the questions and cards that are really there.
  function offers(y) {
    const st = P.state(), l = [], t = dayOf(Date.now()); D.classCourses(y).filter(ck => S().cache[ck]).forEach(ck => { const d = S().cache[ck], by = {}; D.eligible(d).forEach(id => { const q = st.q[id], tp = d.byId[id].topic, o = by[tp] || (by[tp] = { s: [], u: 0, n: 0 }); o.n++; if (!q || !q.l) o.u++; else if (q.l === 1) o.s.push(id); }); Object.keys(by).forEach(tp => { const T = topicOf(ck, tp), o = by[tp]; if (!T) return; if (o.s.length >= 5) l.push({ w: 3 + o.s.length / 100, kind: 'fix', need: 5, ck, tp, ids: o.s.slice(0, 60), title: 'Get 5 questions right that you were struggling with in ' + T.title }); else if (o.n - o.u >= 5 && o.u >= 10) l.push({ w: 1 + (o.n - o.u) / o.n, kind: 'q', need: 10, ck, tp, title: 'Answer 10 different questions in ' + T.title }); }); });
    const cards = C.dueCount(); if (cards >= 10) l.push({ w: 2, kind: 'c', need: Math.min(20, Math.floor(cards / 5) * 5), title: 'Review ' + Math.min(20, Math.floor(cards / 5) * 5) + ' flashcards' }); return l.sort((a, b) => b.w - a.w).filter(x => !(store.get('dq.mission.no', {}))[x.title + '@' + t]);
  }
  function missionHtml(m, y) {
    const xp = P.table(dayOf(Date.now())).awards.mission + ' ' + P.rules().label;
    if (m && !m.done) return '<section class="mission"><b>' + esc(m.title) + '</b><span class="gb"><small>' + m.have + ' of ' + m.need + '</small><i class="fbar" aria-hidden="true"><i style="width:' + Math.round(m.have / m.need * 100) + '%"></i></i></span><p>' + xp + ' when it is done. There is no deadline.</p><div class="acts">' + (m.kind === 'c' ? '<a class="btn primary" href="#/flashcards/due/review">Review cards</a>' : '<button class="btn primary" data-a="pgmgo">Practise</button>') + '<button class="btn" data-a="pgmdrop">Drop it</button></div></section>';
    const o = offers(y)[0], was = m && m.done && Date.now() - m.done < 2 * DAY ? '<p class="novahas">' + I.check + 'Done: ' + esc(m.title) + '</p>' : '';
    return was + (o ? '<section class="mission"><b>' + esc(o.title) + '</b><p>Optional. Worth ' + xp + ' when it is done.</p><div class="acts"><button class="btn primary" data-a="pgmtake">Take it on</button><button class="btn" data-a="pgmno">Not this one</button></div></section>' : '<p class="empty">A mission appears here when there is something worth doing and enough questions for it.</p>');
  }
  // The compact line on Home, and the one offer to set goals after the first real session.
  function homeGoals() {
    const g = P.goals(), t = dayOf(Date.now()), D0 = P.state().days[t], x = P.goalNow(g, D0, t), m = P.missionNow();
    if (g.on) return (x.on ? '<a class="goalstrip" href="#/progress/goals" aria-label="Today’s goals: ' + x.list.map(l => l.have + ' of ' + l.need + ' ' + l.unit).join(', ') + '">' + goalBars(x) + '</a>' : '') + (m && !m.done ? '<a class="goalstrip mis" href="#/progress/goals"><span class="gb"><small>' + esc(m.title) + '</small><b>' + m.have + ' of ' + m.need + '</b><i class="fbar" aria-hidden="true"><i style="width:' + Math.round(m.have / m.need * 100) + '%"></i></i></span></a>' : '');
    if (g.set || store.get('dq.goalskip', 0) || !P.events().some(e => !(e.fl & P.FLAGS.OLD)) || !(D0 && (D0.q >= 5 || D0.c >= 5 || D0.s >= 3 || D0.g))) return '';
    return '<section class="goalask"><b>Set a daily goal?</b><p>For example 20 questions, 20 cards or 30 minutes. You can change or stop it at any time.</p><div class="acts"><a class="btn primary" data-a="pgsetgoal" href="#/progress/goals">Choose goals</a><button class="btn" data-a="pgskip">Not now</button></div></section>';
  }

  /* ---------- opening pages and taps ---------- */
  async function ready(r) {
    const page = r.page || '', need = page === 'subject' ? [ckOf(r.id)].filter(ck => D.courseFromKey(ck)) : ['', 'charts', 'goals', 'rewind', 'report', 'day', 'calendar'].includes(page) ? D.classCourses(r.year) : []; // the subject bars need each bank's own list
    await Promise.all(need.map(ck => load(ck).catch(() => 0)).concat(D.loadLinks(), D.loadBank(), page === 'rewind' || page === 'report' ? D.script('recap.js', () => window.DQRecap) : 0)); if (window.DQRecap) rewinds(r.year);
  }
  function view(r) {
    const p = r.page || ''; return p === 'subject' ? subject(r) : p === 'calendar' ? calendar() : p === 'day' ? dayPage(r) : p === 'charts' ? charts(r) : p === 'records' ? recordsPage() : p === 'goals' ? goalsPage(r) : p === 'rewind' || p === 'report' ? window.DQRecap.view(r) : overview(r);
  }
  function putGoals(x) { const g = P.goals(); delete g.set; store.set('dq.goals', Object.assign(g, x, { at: Date.now() })); D.render(); }
  function startSmart(ck, tp, label) {
    load(ck).then(d => { const pool = D.eligible(d, tp || ''), x = P.smart(pool, Math.min(20, pool.length)); if (!x.ids.length) { toast('There are no questions here yet'); return; } const r = Object.assign(D.routeFromKey(ck), { coll: d.byId[x.ids[0]].src === 'past' ? 'past' : 'curated' }), T = tp && topicOf(ck, tp); D.beginAttempt(D.buildAttempt(r, x.ids, D.getSetup(), label || (T ? 'Smart Practice: ' + T.title : 'Smart Practice'), '', { scope: { kind: 'smart' } })); }, () => toast('Questions could not load. Check your connection.'));
  }
  function click(act, el) {
    const v = el.dataset.v, k = el.dataset.k, y = S().route.year;
    switch (act) {
      case 'pgspan': ui().span = v; delete ui().pt; D.render(); break;
      case 'pgck': ui().ck = v; delete ui().pt; D.render(); break;
      case 'pgpoint': ui().pt = +v; D.render(); break;
      case 'pgmonth': ui().mo = Math.min(0, (ui().mo || 0) + +v); D.render(); break;
      case 'pglevel': ui().lv = v; delete ui().more; D.render(); break;
      case 'pgpart': ui().part = ui().part === v ? '' : v; delete ui().more; D.render(); break;
      case 'pgmore': ui().more = (ui().more || 30) + 30; D.render(); break;
      case 'pgsmart': startSmart(k, v); break;
      case 'pgtopic': load(k).then(d => { const has = c => d[c].some(q => q.topic === v); D.openSetup(Object.assign(D.routeFromKey(k), { coll: has('past') ? 'past' : 'curated' }), { sel: [v] }); }, () => toast('Questions could not load. Check your connection.')); break;
      case 'pggoal': { const g = P.goals(); putGoals({ [k]: Math.max(k === 'm' ? 5 : 1, Math.min(UNIT[k][3], Math.round((g[k] + +v * 5) / 5) * 5 || 1)) }); break; }
      case 'pgadjust': putGoals({ [k]: +v }); toast('Goal changed'); break;
      case 'pgday': { const g = P.goals(), d = +v, l = g.days.includes(d) ? g.days.filter(x => x !== d) : g.days.concat(d).sort(); if (!l.length) { toast('Keep at least one day'); break; } putGoals({ days: l }); break; }
      case 'pgsetgoal': if (!P.goals().set) store.set('dq.goals', Object.assign({}, P.GOALS, { on: 1, at: Date.now() })); D.nav.go('#/progress/goals'); break;
      case 'pgskip': store.set('dq.goalskip', Date.now()); D.render(); break;
      case 'pgmtake': { const o = offers(y)[0]; if (o) { delete o.w; store.set('dq.mission', Object.assign(o, { id: C.uid('m'), at: Date.now() })); } D.render(); break; }
      case 'pgmno': { const o = offers(y)[0], n = store.get('dq.mission.no', {}), t = '@' + dayOf(Date.now()); if (o) store.set('dq.mission.no', Object.assign(Object.keys(n).filter(x => x.endsWith(t)).reduce((a, x) => Object.assign(a, { [x]: 1 }), {}), { [o.title + t]: 1 })); D.render(); break; }
      case 'pgmdrop': store.del('dq.mission'); D.render(); break;
      case 'pgmgo': { const m = P.missionNow(); if (!m) break; if (m.kind === 'fix') load(m.ck).then(() => { const left = m.ids.filter(id => (P.state().q[id] || {}).l === 1).slice(0, 10), ids = left.length ? left : m.ids.slice(0, 10); D.beginAttempt(D.buildAttempt(Object.assign(D.routeFromKey(m.ck), { coll: S().cache[m.ck].byId[ids[0]].src === 'past' ? 'past' : 'curated' }), D.shuffle(ids), D.getSetup(), 'Study mission', '', { scope: { kind: 'mission' } })); }); else click('pgtopic', { dataset: { k: m.ck, v: m.tp } }); break; }
      default: if (window.DQRecap) window.DQRecap.click(act, el);
    }
  }
  function input(t) {
    const w = t.dataset.pg, k = t.dataset.k, y = S().route.year;
    if (w === 'goals') { putGoals({ on: t.checked ? 1 : 0 }); } else if (w === 'gon') putGoals({ [k]: t.checked ? P.GOALS[k] : 0 }); else if (w === 'grem') putGoals({ rem: t.checked ? 1 : 0 });
    else if (w === 'gn') putGoals({ [k]: Math.max(1, Math.min(UNIT[k][3], Math.round(+t.value) || P.GOALS[k])) });
    else if (w === 'sem') { store.set(semKey(y), Object.assign({}, store.get(semKey(y), {}), { [k]: t.value })); D.render(); }
    else if (window.DQRecap) window.DQRecap.input(t);
  }
  window.DQProg = { ready, view, click, input, homeNext, homeGoals, suggestions, monthGrid, semDates, topicScores, topicOf, titleOf, date, longDate, spent, stat, back, masteryBar, RULE, sessions, MIN, WEAK, ENOUGH, pc, spanName };
})();
