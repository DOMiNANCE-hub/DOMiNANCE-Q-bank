/* DOMiNANCE Rewind, its share picture and the progress report. Loaded by progress.js.
   dq.rewind    = { v, list: [{ id, kind, from, to, at, d }], next: { day the next weekly or fortnightly recap starts }, m, y, s, seen: { id: time } }
   dq.rewindset = { every: 'w' weekly | 'f' fortnightly | 'off', theme, name, items }
   One archive entry for each period, made once. A period nobody was here for is made at the next opening, without an alert of
   its own. Everything is worked out and drawn on the device; nothing is uploaded or posted. */
(() => {
  'use strict';
  const D = window.DQ, P = window.DQP, G = window.DQProg, { esc, store, I, wrap, seal, nav, plural, qs, toast, dayOf } = D, S = D.state, ui = () => nav.ui(), DAY = P.DAY, date = G.date, spent = G.spent;
  const box = () => Object.assign({ v: 1, list: [], seen: {} }, store.get('dq.rewind', {})), prefs = () => Object.assign({ every: 'w', theme: 'signature' }, store.get('dq.rewindset', {})), putPrefs = x => store.set('dq.rewindset', Object.assign(prefs(), x));
  const KIND = { w: 'Week', f: 'Fortnight', m: 'Month', s: 'Semester', y: 'Year' }, monday = d => d - (d + 3) % 7, EVENING = 18;
  const full = d => date(d, { day: 'numeric', month: 'short', year: 'numeric' }), nameOf = x => x.kind === 'm' ? date(x.from, { month: 'long', year: 'numeric' }) : x.kind === 'y' ? date(x.from, { year: 'numeric' }) : x.kind === 's' ? 'Your semester' : date(x.from) + ' to ' + full(x.to);

  /* ---------- making the editions ---------- */
  function snapshot(kind, from, to, y) {
    const s = P.stats(from, to), len = to - from + 1, was = P.stats(from - len, from - 1), st = P.state(), scores = [], used = {};
    Object.keys(s.courses).forEach(ck => { const T = G.titleOf(ck); if (!T) return; used[ck] = s.courses[ck].n; G.topicScores(s, ck).forEach(x => scores.push({ ck, tp: x.t.id, t: x.t.title, c: T, n: x.n, ok: x.ok })); });
    const good = scores.filter(x => x.n >= 10 && x.ok / x.n >= .7).sort((a, b) => b.ok / b.n - a.ok / a.n || b.n - a.n)[0], weak = scores.filter(x => x.n >= G.MIN && x.ok / x.n * 100 < G.WEAK).sort((a, b) => a.ok / a.n - b.ok / b.n).slice(0, 2);
    const days = []; for (let d = from; d <= to; d++) { const x = st.days[d]; days.push(P.qualifies(x, d) ? 2 : x && (x.q || x.c || x.s || x.g || x.k || x.oq || x.oc) ? 1 : 0); }
    const mast = Object.values(st.q).filter(q => q.m && dayOf(q.m) >= from && dayOf(q.m) <= to).length, won = P.achievements().filter(a => a.at && dayOf(a.at) >= from && dayOf(a.at) <= to).map(a => a.name), subj = Object.keys(used).filter(ck => used[ck] >= 10), study = days.filter(x => x === 2).length;
    const o = { active: s.active, study, n: s.n, ok: s.ok, cards: s.cards, stations: s.stations, lessons: s.lessons, checks: s.checks, sims: s.sims.length, subjects: Object.keys(used).length, good: good || null, weak, mast, won, days: len <= 31 ? days : null, most: Math.max(0, ...runs(days)) };
    if (s.n >= G.ENOUGH && was.n >= G.ENOUGH) o.was = { n: was.n, ok: was.ok, active: was.active };
    // A title is given only for work that is in the numbers, and says which.
    const list = l => l.length < 3 ? l.join(' and ') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1], T = [[subj.length >= 3, 'The All-Rounder', 'You practised ' + list(subj.slice(0, 4).map(G.titleOf)) + ', at least ten questions in each.'], [len >= 7 && study >= Math.ceil(len * .7), 'The Steady Hand', 'You studied on ' + study + ' of ' + len + ' days.'], [s.cards >= 60 * Math.max(1, len / 14), 'Keeper of Recall', 'You went through ' + s.cards + ' flashcards.'], [s.sims.length >= 2, 'The Rehearser', 'You finished ' + s.sims.length + ' simulations from start to end.'], [good && good.n >= 40, 'The Specialist', good ? 'You answered ' + good.n + ' questions on ' + good.t + ' and got ' + good.ok + ' right.' : '']].find(x => x[0]);
    if (T) o.title = { name: T[1], why: T[2] }; return o;
  }
  const runs = l => l.reduce((a, x) => (x === 2 ? a[a.length - 1]++ : a.push(0), a), [0]);
  const some = d => d.n + d.cards + d.stations + d.lessons + d.checks > 0;
  let busy = false;
  // look: only says what would be made, so that the courses behind it can be loaded first.
  function catchUp(y, look) {
    if (busy) return []; busy = true; try {
      const b = box(), p = prefs(), n0 = new Date(), t = dayOf(n0.getTime()), done = to => to < t || (to === t && n0.getHours() >= EVENING), made = [], start = dayOf(P.meta().at || Date.now()), before = JSON.stringify(b);
      const add = (kind, from, to) => { const id = kind + ':' + to; if (b.list.some(x => x.id === id)) return; const d = snapshot(kind, from, to, y); if (!some(d)) return; const e = { id, kind, from, to, at: Date.now(), d }; b.list.push(e); made.push(e); };
      b.list.forEach(x => { if (x.at < (x.to + 1) * DAY + new Date().getTimezoneOffset() * 6e4 && t > x.to && !x.end) { x.d = snapshot(x.kind, x.from, x.to, y); x.end = 1; } }); // made on Sunday evening: what was done later that night still counts
      if (p.every !== 'off') { if (b.next == null) b.next = monday(start); const len = p.every === 'f' ? 14 : 7; let guard = 0; while (done(b.next + len - 1) && guard++ < 400) { add(p.every, b.next, b.next + len - 1); b.next += len; } }
      else b.next = Math.max(b.next || 0, monday(t));
      const first = new Date((start + .5) * DAY); let m = b.m || first.getUTCFullYear() * 12 + first.getUTCMonth(); for (let g = 0; g < 60; g++, m++) { const from = Math.round(Date.UTC(Math.floor(m / 12), m % 12, 1) / DAY), to = Math.round(Date.UTC(Math.floor(m / 12), m % 12 + 1, 1) / DAY) - 1; if (!done(to)) break; add('m', from, to); } b.m = m;
      let yy = b.y || first.getUTCFullYear(); for (let g = 0; g < 10; g++, yy++) { const from = Math.round(Date.UTC(yy, 0, 1) / DAY), to = Math.round(Date.UTC(yy + 1, 0, 1) / DAY) - 1; if (!done(to)) break; add('y', from, to); } b.y = yy;
      const sem = G.semDates(y); if (sem && done(sem[1]) && sem[1] >= start) add('s', sem[0], sem[1]);
      if (!(look && made.length) && JSON.stringify(b) !== before) store.set('dq.rewind', b); return made;
    } finally { busy = false; }
  }
  // Only the newest one asks for attention, however many were made at once.
  const newest = () => { const b = box(), l = b.list.slice().sort((a, x) => x.to - a.to || 'ysmfw'.indexOf(a.kind) - 'ysmfw'.indexOf(x.kind)); return l[0] && !b.seen[l[0].id] ? l[0] : null; };
  const saw = id => { const b = box(); if (!b.seen[id]) { b.seen[id] = Date.now(); store.set('dq.rewind', b); } };

  /* ---------- the story ---------- */
  const DMC = ['Not a loud week, but it counts. Come back to it.', 'You put the work in. The numbers noticed.', 'That is a serious amount of work. Drink some water.'];
  function slides(x) {
    const d = x.d, l = [], big = (v, t) => '<p class="rwn"><b>' + v + '</b><span>' + t + '</span></p>', low = d.study <= 1 && d.n + d.cards < 25, word = { w: 'week', f: 'two weeks', m: 'month', s: 'semester', y: 'year' }[x.kind], say = D.agentOn() ? DMC[low ? 0 : d.n + d.cards > 250 ? 2 : 1] : '';
    l.push({ k: 'cover', t: 'Your ' + word, h: '<p class="rwsub">' + esc(nameOf(x)) + '</p>' + (x.kind === 's' || x.kind === 'y' ? '<p class="rwsub">A special edition</p>' : '') });
    l.push({ k: 'activity', t: low ? 'A quiet ' + word : 'What you did', h: big(spent(d.active), 'of study') + (d.n ? big(d.n, d.n === 1 ? 'question' : 'questions') : '') + (d.cards ? big(d.cards, d.cards === 1 ? 'flashcard' : 'flashcards') : '') + (d.stations ? big(d.stations, d.stations === 1 ? 'practical station' : 'practical stations') : '') + (d.lessons ? big(d.lessons, d.lessons === 1 ? 'sign lesson' : 'sign lessons') : '') + (low ? '<p>Some ' + (word === 'two weeks' ? 'weeks' : word + 's') + ' are like that. A few minutes is a good way back in.</p>' : '') + (say ? '<p class="rwsay"><b>Agent DMC</b> ' + say + '</p>' : '') });
    const dots = { k: 'days', t: plural(d.study, 'study day'), h: d.days ? '<div class="rwdays" role="img" aria-label="' + d.study + ' of ' + d.days.length + ' days">' + d.days.map((v, i) => '<i class="d' + v + '"><small>' + date(x.from + i, { weekday: 'short' }).slice(0, 1) + '</small></i>').join('') + '</div>' + (d.most > 1 ? '<p>Longest run: ' + d.most + ' days.</p>' : '<p>Every study day is one more than none.</p>') : '<p>' + (d.most > 1 ? 'Your longest run was ' + d.most + ' days.' : '') + '</p>' };
    l.push(dots);
    if (d.good) l.push({ k: 'strength', t: 'Your strongest topic', h: '<p class="rwbig">' + esc(d.good.t) + '</p><p>' + d.good.ok + ' of ' + d.good.n + ' right in ' + esc(d.good.c) + '.</p>' });
    if (d.was) { const now = P.pct(d.ok, d.n), old = P.pct(d.was.ok, d.was.n), k = now - old; l.push({ k: 'change', t: 'Compared with before', h: big(now + '%', 'accuracy, ' + d.ok + ' of ' + d.n) + '<p>' + (k > 0 ? 'Up from ' + old + '%.' : k < 0 ? 'It was ' + old + '%. That often happens when you take on harder or newer topics.' : 'The same as before.') + ' The earlier figure is from ' + d.was.n + ' answers.</p>' }); }
    if (d.weak.length) l.push({ k: 'weak', t: 'Worth another look', h: '<p class="rwpriv">' + I.shield + 'Only you can see this</p>' + d.weak.map(w => '<p class="rwbig sm">' + esc(w.t) + '<small>' + w.ok + ' of ' + w.n + ' right</small></p>').join('') + '<button class="btn" data-a="pgtopic" data-k="' + esc(d.weak[0].ck) + '" data-v="' + esc(d.weak[0].tp) + '">Practise ' + esc(d.weak[0].t) + '</button>' });
    if (d.title) l.push({ k: 'title', t: 'Your study title', h: '<p class="rwbig au">' + esc(d.title.name) + '</p><p>' + esc(d.title.why) + '</p>' + (d.won.length ? '<p>Also earned: ' + d.won.map(esc).join(', ') + '.</p>' : '') });
    else if (d.won.length || d.mast) l.push({ k: 'title', t: 'New this ' + (word === 'two weeks' ? 'time' : word), h: (d.mast ? big(d.mast, d.mast === 1 ? 'question mastered' : 'questions mastered') : '') + (d.won.length ? '<p>Earned: ' + d.won.map(esc).join(', ') + '.</p>' : '') });
    if (l.length > 6) l.splice(l.indexOf(dots), 1); while (l.length > 6) l.splice(l.findIndex(z => z.k === 'change'), 1);
    if (l.length < 4) l.push({ k: 'note', t: 'One small step', h: '<p>Ten questions or five flashcards make a study day. That is enough to start the next ' + (word === 'two weeks' ? 'one' : word) + '.</p>' });
    l.push({ k: 'end', t: 'What next?', h: '<div class="acts-col"><a class="btn primary" data-a="pgrwout" href="#/progress">See what needs attention</a><button class="btn" data-a="pgshare">Make a picture to share</button><button class="btn" data-a="pgreplay">Watch again</button></div>' }); return l;
  }
  function story(r) {
    const x = box().list.find(z => z.id === decodeURIComponent(r.id)); if (!x) return wrap(D.crumbs([{ label: 'Rewind', href: '#/progress/rewind' }, { label: '' }]) + '<p class="empty">This recap is not on this device.</p>');
    saw(x.id); const l = slides(x), i = Math.min(ui().sl || 0, l.length - 1), s = l[i];
    return '<div class="wrap rw" id="main" data-th="' + prefs().theme + '"><header class="rwtop"><div class="rwbar" aria-hidden="true">' + l.map((_, k) => '<i class="' + (k <= i ? 'on' : '') + '"></i>').join('') + '</div><p><b>DOMiNANCE Rewind</b><span>' + (i + 1) + ' of ' + l.length + '</span><a class="iconbtn" data-a="back" href="#/progress/rewind" aria-label="Close">' + I.x + '</a></p></header>' +
      '<section class="rwslide k-' + s.k + '" tabindex="-1" aria-live="polite" data-swipe><h1>' + esc(s.t) + '</h1>' + s.h + '</section><footer class="rwnav"><button class="btn" data-a="pgslide" data-v="-1"' + (i ? '' : ' disabled') + '>Back</button><button class="btn primary" data-a="pgslide" data-v="1"' + (i < l.length - 1 ? '' : ' disabled') + '>Next</button></footer></div>' + D.sheetHtml();
  }
  function archive() {
    const b = box(), p = prefs(), l = b.list.slice().sort((a, x) => x.to - a.to || x.from - a.from);
    return wrap(G.back('DOMiNANCE Rewind', 'A short look back, ready on Sunday evening. Each period is kept here.') + (l.length ? '<div class="tiles">' + l.map(x => '<a class="tile" href="#/progress/rewind/' + encodeURIComponent(x.id) + '">' + seal(x.kind === 'w' || x.kind === 'f' ? 'clock' : x.kind === 'm' ? 'cal' : 'spark', { w: 'violet', f: 'violet', m: 'blue', s: 'gold', y: 'gold' }[x.kind]) + '<span class="txt"><b>' + esc(nameOf(x)) + '</b><small>' + KIND[x.kind] + ' · ' + plural(x.d.study, 'study day') + ', ' + qs(x.d.n) + '</small></span>' + (b.seen[x.id] ? '' : '<span class="go">New</span>') + I.chev + '</a>').join('') + '</div>' : '<section class="soonbox">' + seal('clock', 'violet') + '<h2>Your first Rewind is on its way</h2><p>It appears on Sunday evening if you studied during the week.</p></section>') +
      '<h2>How often</h2><div class="seg three" role="group" aria-label="How often">' + [['w', 'Weekly'], ['f', 'Fortnightly'], ['off', 'Monthly only']].map(([v, t]) => '<button data-a="pgevery" data-v="' + v + '" aria-pressed="' + (p.every === v) + '">' + t + '</button>').join('') + '</div><p class="empty">Month, semester and year editions come in addition. A semester edition needs your semester dates in Daily goals.</p>') + D.sheetHtml();
  }

  /* ---------- the picture ----------
     Only what is ticked is drawn. Scores and weak topics start unticked, and so does the name. */
  const THEMES = { signature: { n: 'Signature', a: '#11265c', b: '#2556d6', ink: '#ffffff', dim: '#cfdcff', gold: '#f6c453', card: 'rgba(255,255,255,.12)' }, midnight: { n: 'Midnight', a: '#05070f', b: '#151b33', ink: '#ffffff', dim: '#aab4d4', gold: '#f6c453', card: 'rgba(255,255,255,.08)' }, radiance: { n: 'Radiance', a: '#fff6df', b: '#f7d58a', ink: '#33210a', dim: '#6b5230', gold: '#a35d08', card: 'rgba(255,255,255,.6)' } };
  const cur = () => box().list.find(x => x.id === decodeURIComponent(S().route.id || ''));
  function items(x) {
    const d = x.d, acc = P.pct(d.ok, d.n), run = P.streakNow().now, name = store.get('dq.name', ''), badge = window.DQProfile && window.DQProfile.shownBadge && window.DQProfile.shownBadge();
    return [['name', 'My name', name, 0], ['time', 'Study time', d.active ? spent(d.active) : '', 1], ['days', 'Study days', d.study || '', 1], ['n', 'Questions answered', d.n || '', 1], ['cards', 'Flashcards', d.cards || '', 1], ['stations', 'Practical stations', d.stations || '', 1], ['title', 'Study title', d.title ? d.title.name : '', 1], ['good', 'Strongest topic', d.good ? d.good.t : '', 0], ['streak', 'Current streak', run ? plural(run, 'day') : '', 0], ['acc', 'Accuracy', acc == null ? '' : acc + '%', 0, 1], ['weak', 'Topics to work on', d.weak.map(w => w.t).join(', '), 0, 1], ['badge', 'My badge', badge ? badge.name : '', 0]].filter(i => i[2] !== '' && i[2] != null).map(([k, l, v, on, priv]) => ({ k, l, v, on: !!on, priv }));
  }
  const ticked = (sh, x) => items(x).filter(i => sh.on ? sh.on.includes(i.k) : i.on);
  function sheet(sh, panel) {
    const x = cur(); if (!x) return ''; const all = items(x), on = ticked(sh, x).map(i => i.k), th = prefs().theme, can = !!(navigator.canShare && navigator.share);
    return panel('Make a picture', '<div class="shprev"><canvas id="pgcanvas" width="1080" height="1920" role="img" aria-label="Preview: ' + esc(ticked(sh, x).map(i => i.l + ' ' + i.v).join(', ') || 'only the title of the recap') + '"></canvas></div><div class="shopt"><div class="seg three" role="group" aria-label="Look">' + Object.keys(THEMES).map(k => '<button data-a="pgtheme" data-v="' + k + '" aria-pressed="' + (k === th) + '">' + THEMES[k].n + '</button>').join('') + '</div><p class="lbl">What it shows</p><div class="setlist">' + all.map(i => '<label class="check"><input type="checkbox" data-pg="sh" data-k="' + i.k + '"' + (on.includes(i.k) ? ' checked' : '') + '> ' + i.l + (i.priv ? '<small>Private. Others will see it if you tick it</small>' : '') + '</label>').join('') + '</div>' + (sh.err ? '<p class="inline-err" role="alert">' + sh.err + '</p>' : '') + '<div class="acts-col">' + (can ? '<button class="btn primary" data-a="pgsend">Share…</button>' : '') + '<button class="btn' + (can ? '' : ' primary') + '" data-a="pgsave">Download picture</button></div><p class="empty">Nothing is posted for you. You choose where it goes.</p></div>', 'sharesheet');
  }
  let drew = [];
  async function draw(cv, x, list, th) {
    try { await Promise.all([document.fonts.load('800 80px Inter'), document.fonts.load('80px Anton')]); } catch (e) { }
    const c = cv.getContext('2d'), T = THEMES[th] || THEMES.signature, W = 1080, H = 1920; drew = []; const g = c.createLinearGradient(0, 0, W * .6, H); g.addColorStop(0, T.a); g.addColorStop(1, T.b); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.save(); c.globalAlpha = .1; c.strokeStyle = T.gold; c.lineWidth = 3; for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(W * .92, H * .1, 160 + i * 90, 0, 7); c.stroke(); } c.restore();
    const text = (s, x0, y0, font, col, o) => { o = o || {}; c.font = font; c.fillStyle = col; c.textAlign = o.al || 'left'; s = String(s); drew.push(s); const max = o.w || W - 2 * M, words = s.split(' '), lines = ['']; words.forEach(w => { const t = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + w : w; if (c.measureText(t).width <= max || !lines[lines.length - 1]) lines[lines.length - 1] = t; else lines.push(w); }); const use = lines.slice(0, o.n || 2); if (lines.length > use.length) use[use.length - 1] += '…'; use.forEach((t, i) => c.fillText(t, x0, y0 + i * (o.lh || 0), max)); return y0 + (use.length - 1) * (o.lh || 0); }, M = 90, F = (w, s) => w + ' ' + s + 'px Inter, sans-serif', get = k => (list.find(i => i.k === k) || {}).v;
    c.font = F(850, 54); let px = M; [['DOM', T.ink], ['ı', T.gold], ['NANCE', T.ink]].forEach(([s, col]) => { c.fillStyle = col; c.textAlign = 'left'; c.fillText(s, px, 190); if (s === 'ı') { const w = c.measureText(s).width; c.beginPath(); c.arc(px + w / 2, 141, 7, 0, 7); c.fill(); } px += c.measureText(s).width + 5; }); drew.push('DOMiNANCE');
    text('REWIND', M, 420, '190px Anton, sans-serif', T.ink); let y = text(nameOf(x), M, 500, F(600, 46), T.dim); if (get('name')) y = text(get('name'), M, y + 72, F(750, 50), T.ink, { n: 1 });
    if (get('title')) { y = text(get('title'), M, y + 150, F(800, 84), T.gold, { lh: 92 }); }
    const stats = list.filter(i => ['time', 'days', 'n', 'cards', 'stations', 'streak', 'acc'].includes(i.k)), rows = Math.ceil(stats.length / 2), h = rows > 3 ? 205 : 235, gap = 28, top = y + 100;
    stats.forEach((s, i) => { const wide = i === stats.length - 1 && stats.length % 2, w = wide ? W - 2 * M : (W - 2 * M - gap) / 2, x0 = M + (i % 2) * ((W - 2 * M - gap) / 2 + gap), y0 = top + Math.floor(i / 2) * (h + gap); c.fillStyle = T.card; c.beginPath(); if (c.roundRect) c.roundRect(x0, y0, w, h, 36); else c.rect(x0, y0, w, h); c.fill(); let fs = 78; while (c.font = F(800, fs), fs > 44 && c.measureText(s.v).width > w - 80) fs -= 4; text(s.v, x0 + 40, y0 + h * .52, F(800, fs), T.ink, { w: w - 80, n: 1 }); text(s.l, x0 + 40, y0 + h * .78, F(550, 34), T.dim, { w: w - 80, n: 1 }); });
    y = top + rows * (h + gap) + (rows ? 40 : 0); if (get('good') && y < H - 260) { text('Strongest topic', M, y + 20, F(550, 34), T.dim); y = text(get('good'), M, y + 80, F(750, 50), T.ink, { lh: 58 }) + 70; } if (get('weak') && y < H - 230) { text('Working on', M, y + 20, F(550, 34), T.dim); y = text(get('weak'), M, y + 80, F(750, 46), T.ink, { lh: 54 }); }
    if (get('badge')) text(get('badge'), W - M, 190, F(700, 40), T.gold, { al: 'right', w: 420, n: 1 }); text('Understand • Practise • Master', M, H - 110, F(550, 36), T.dim); cv.dataset.ready = '1'; return cv;
  }
  function drawn() { const cv = document.getElementById('pgcanvas'), sh = S().sheet, x = cur(); if (cv && sh && x) draw(cv, x, ticked(sh, x), prefs().theme); const s = document.querySelector('.rwslide'); if (s && !S().sheet && !s.dataset.on) { s.dataset.on = 1; let a = null; s.addEventListener('touchstart', e => { a = [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true }); s.addEventListener('touchend', e => { if (!a) return; const dx = e.changedTouches[0].clientX - a[0], dy = e.changedTouches[0].clientY - a[1]; a = null; if (Math.abs(dx) > 50 && Math.abs(dy) < 60) slide(dx < 0 ? 1 : -1); }, { passive: true }); } }
  function slide(k) { const x = cur(); if (!x) return; const n = slides(x).length; ui().sl = Math.max(0, Math.min(n - 1, (ui().sl || 0) + k)); D.render(); const s = document.querySelector('.rwslide'); if (s) { s.focus({ preventScroll: true }); window.scrollTo(0, 0); } }
  const picture = async () => { const x = cur(), cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1920; await draw(cv, x, ticked(S().sheet, x), prefs().theme); const b = await new Promise(ok => cv.toBlob(ok, 'image/png')); if (!b) throw Error('no picture'); return new File([b], 'dominance-rewind-' + x.kind + '-' + new Date(x.to * DAY).toISOString().slice(0, 10) + '.png', { type: 'image/png' }); };
  function save(blob, name) { const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); }
  async function send(down) {
    const sh = S().sheet; let f; try { f = await picture(); } catch (e) { sh.err = 'The picture could not be made on this device.'; D.render(); return; }
    if (down) { save(f, f.name); toast('Picture sent to your downloads'); return; }
    if (!navigator.canShare || !navigator.canShare({ files: [f] })) { sh.err = 'This browser cannot share pictures. Download it instead.'; D.render(); return; }
    try { await navigator.share({ files: [f] }); } catch (e) { if (e && e.name === 'AbortError') return; sh.err = 'Sharing did not work. You can download the picture instead.'; D.render(); } // closed by the student: nothing to say
  }

  /* ---------- the report ----------
     A small PDF writer: two built-in fonts, text, lines and boxes. No library, and the file never leaves the device. */
  const HW = '278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584'.split(',').map(Number);
  const WIN = { '\u2013': 150, '\u2014': 151, '\u2018': 145, '\u2019': 146, '\u201c': 147, '\u201d': 148, '\u2022': 149, '\u2026': 133 }, LETTER = { 'ɛ': 'e', 'Ɛ': 'E', 'ɔ': 'o', 'Ɔ': 'O', 'ŋ': 'n', 'α': 'alpha', 'β': 'beta', 'γ': 'gamma', 'δ': 'delta', 'Δ': 'Delta', 'μ': 'µ', '₂': '2', '⁺': '+', '⁻': '-', '−': '-', '→': 'to' };
  const latin = s => [...String(s == null ? '' : s)].map(ch => { const n = ch.charCodeAt(0); if (n < 256) return n < 32 ? ' ' : ch; if (WIN[ch]) return String.fromCharCode(WIN[ch]); if (LETTER[ch]) return LETTER[ch]; const p = ch.normalize('NFKD').replace(/[^\u0020-\u007e]/g, ''); return p || '?'; }).join('');
  const wide = (s, size, bold) => [...latin(s)].reduce((a, ch) => { const n = ch.charCodeAt(0); return a + (HW[n - 32] || 556); }, 0) / 1000 * size * (bold ? 1.065 : 1);
  function Pdf() {
    const pages = []; let ops, y; const M = 48, W = 595, H = 842, o = { M, W, H, get y() { return y; }, set y(v) { y = v; } }, n = v => (+v).toFixed(2);
    o.page = () => { ops = []; pages.push(ops); y = 56; }; o.room = h => { if (y + h > H - 60) o.page(); };
    o.text = (s, x, yy, size, k) => { k = k || {}; let t = latin(s); if (k.w) { while (t.length > 1 && wide(t, size, k.b) > k.w) t = t.slice(0, -1); if (t.length < latin(s).length) t = t.slice(0, -1).trimEnd() + '\x85'; } const w = wide(t, size, k.b), x0 = k.r ? x - w : x, c = k.c || [.06, .16, .39]; ops.push('BT /F' + (k.b ? 2 : 1) + ' ' + size + ' Tf ' + c.map(n).join(' ') + ' rg 1 0 0 1 ' + n(x0) + ' ' + n(H - yy) + ' Tm (' + t.replace(/[\\()]/g, '\\$&') + ') Tj ET'); };
    o.para = (s, size, k) => { k = k || {}; const w = k.w || W - 2 * M, l = ['']; String(s).split(' ').forEach(z => { const t = l[l.length - 1] ? l[l.length - 1] + ' ' + z : z; if (wide(t, size, k.b) <= w || !l[l.length - 1]) l[l.length - 1] = t; else l.push(z); }); l.forEach(t => { o.room(size * 1.5); o.text(t, M, y, size, k); y += size * 1.45; }); };
    o.box = (x, yy, w, h, c) => { if (w > 0) ops.push(c.map(n).join(' ') + ' rg ' + n(x) + ' ' + n(H - yy - h) + ' ' + n(w) + ' ' + n(h) + ' re f'); }; o.rule = yy => ops.push('.82 .86 .93 RG .6 w ' + M + ' ' + n(H - yy) + ' m ' + (W - M) + ' ' + n(H - yy) + ' l S');
    o.head = s => { o.room(60); y += 14; o.text(s, M, y, 13.5, { b: 1 }); y += 8; o.rule(y); y += 16; };
    o.table = (cols, rows) => { const line = (r, b) => { o.room(20); cols.forEach((c, i) => { const v = r[i]; if (v == null) return; if (typeof v === 'object') { const w = c.w - 8; let x = c.x, all = v.reduce((a, z) => a + z[0], 0) || 1; v.forEach(z => { const k = z[0] / all * w; o.box(x, y - 7, Math.max(0, k - .8), 7, z[1]); x += k; }); } else o.text(v, c.r ? c.x + c.w : c.x, y, 9.5, { b, r: c.r, w: c.w - 6, c: b ? [.3, .38, .55] : undefined }); }); y += b ? 6 : 17; if (b) { o.rule(y); y += 14; } }; line(cols.map(c => c.l), 1); let at = pages.length; rows.forEach(r => { o.room(20); if (pages.length !== at) { at = pages.length; line(cols.map(c => c.l), 1); } line(r); }); y += 4; };
    o.done = foot => {
      pages.forEach((p, i) => { ops = p; o.rule(H - 44); o.text(foot, M, H - 30, 8, { c: [.35, .42, .58] }); o.text('Page ' + (i + 1) + ' of ' + pages.length, W - M, H - 30, 8, { r: 1, c: [.35, .42, .58] }); });
      const obj = ['<</Type/Catalog/Pages 2 0 R/Lang(en-GB)>>', '<</Type/Pages/Kids[' + pages.map((_, i) => 5 + i * 2 + ' 0 R').join(' ') + ']/Count ' + pages.length + '>>', '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>', '<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>']; pages.forEach((p, i) => { const s = p.join('\n'); obj.push('<</Type/Page/Parent 2 0 R/MediaBox[0 0 ' + W + ' ' + H + ']/Resources<</Font<</F1 3 0 R/F2 4 0 R>>>>/Contents ' + (6 + i * 2) + ' 0 R>>', '<</Length ' + s.length + '>>stream\n' + s + '\nendstream'); }); obj.push('<</Title(DOMiNANCE progress report)/Creator(DOMiNANCE)>>');
      let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'; const at = []; obj.forEach((s, i) => { at.push(out.length); out += (i + 1) + ' 0 obj\n' + s + '\nendobj\n'; }); const x = out.length; out += 'xref\n0 ' + (obj.length + 1) + '\n0000000000 65535 f \n' + at.map(a => String(a).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer<</Size ' + (obj.length + 1) + '/Root 1 0 R/Info ' + obj.length + ' 0 R>>\nstartxref\n' + x + '\n%%EOF'; return new Blob([Uint8Array.from(out, ch => ch.charCodeAt(0) & 255)], { type: 'application/pdf' });
    }; o.pages = pages; o.page(); return o;
  }
  const GREEN = [.082, .569, .353], BLUE = [.231, .463, .91], RUST = [.851, .384, .133], GREY = [.85, .88, .93];
  function report(y, spanId, withName) {
    const t = dayOf(Date.now()), sem = G.semDates(y), [a, to] = P.span(spanId, t, sem), firstDay = Math.min(t, ...Object.keys(P.state().days).map(Number)), from = Math.max(a, firstDay), s = P.stats(a, to), st = P.state(), run = P.streakNow(), o = Pdf(), M = o.M, R = o.W - M, name = store.get('dq.name', ''), cks = D.classCourses(y), pc = G.pc;
    o.box(0, 0, o.W, 96, [.067, .149, .361]); o.text('DOMiNANCE', M, 46, 20, { b: 1, c: [1, 1, 1] }); o.text('Progress report', M, 70, 12, { c: [.81, .86, 1] }); o.text(full(from) + ' to ' + full(to), R, 46, 11, { r: 1, c: [1, 1, 1] }); if (withName && name) o.text(name, R, 68, 11, { r: 1, c: [.81, .86, 1] }); o.y = 122;
    o.para('Private study record, made on this device on ' + full(t) + '. It describes practice in the app and does not predict an exam result.', 9.5, { c: [.35, .42, .58] });
    o.head('Summary'); const sum = [['Study time', spent(s.active)], ['Study days', String(s.study)], ['Current streak', plural(run.now, 'day')], ['Questions', s.n ? s.n + ' answered, ' + s.ok + ' right (' + pc(P.pct(s.ok, s.n)) + ')' : 'None in this period'], ['First attempts', s.fn ? s.fok + ' of ' + s.fn + ' right (' + pc(P.pct(s.fok, s.fn)) + ')' : 'None in this period'], ['Time per question', s.timed ? Math.round(s.secs / s.timed) + ' seconds on average' : 'Not timed'], ['Flashcards', s.cards ? s.cards + ' reviewed' : 'None in this period'], ['Practical stations', s.stations ? s.stations + ' done, ' + s.st[0] + ' of ' + s.st[1] + ' short answers right' : 'None in this period']]; sum.forEach(([l, v]) => { o.room(18); o.text(l, M, o.y, 10, { c: [.35, .42, .58] }); o.text(v, M + 130, o.y, 10, { b: 1 }); o.y += 17; });
    o.head('Subjects in this period'); const rows = cks.filter(ck => s.courses[ck]).map(ck => { const c = s.courses[ck]; return [G.titleOf(ck), String(c.n), c.ok + ' (' + pc(P.pct(c.ok, c.n)) + ')', c.fn ? c.fok + ' of ' + c.fn : '-']; }); if (rows.length) o.table([{ l: 'Subject', x: M, w: 230 }, { l: 'Answered', x: 270, w: 70, r: 1 }, { l: 'Right', x: 350, w: 90, r: 1 }, { l: 'First attempts', x: 450, w: 97, r: 1 }], rows); else o.para('No questions were answered in this period.', 10);
    o.head('Mastery and coverage so far'); o.para('Mastered: three right answers in a row on three different days. Covered: tried at least once. Both count every question the subject has now.', 9, { c: [.35, .42, .58] }); o.y += 6; const cov = cks.filter(ck => S().cache[ck]).map(ck => [ck, P.cover(D.eligible(S().cache[ck]), st)]).filter(x => x[1].seen);
    if (cov.length) { o.table([{ l: 'Subject', x: M, w: 190 }, { l: 'Mastered', x: 240, w: 75, r: 1 }, { l: 'Covered', x: 322, w: 80, r: 1 }, { l: 'Mastered, learning, struggling, unseen', x: 415, w: 132 }], cov.map(([ck, c]) => [G.titleOf(ck), c.by[3] + ' (' + c.mastery + '%)', c.seen + ' (' + c.coverage + '%)', [[c.by[3], GREEN], [c.by[2], BLUE], [c.by[1], RUST], [c.by[0], GREY]]])); [['Mastered', GREEN], ['Learning', BLUE], ['Struggling', RUST], ['Unseen', GREY]].forEach(([l, c], i) => { o.box(M + i * 85, o.y - 7, 8, 8, c); o.text(l, M + 12 + i * 85, o.y, 8.5); }); o.y += 14; } else o.para('Nothing to show yet.', 10);
    const sc = [].concat(...cks.map(ck => G.topicScores(s, ck).map(x => Object.assign(x, { c: G.titleOf(ck) })))).filter(x => x.n >= G.MIN), weak = sc.filter(x => x.p < G.WEAK).sort((p, q) => p.p - q.p), good = sc.filter(x => x.p >= 75).sort((p, q) => q.p - p.p).slice(0, 8), col = [{ l: 'Topic', x: M, w: 270 }, { l: 'Subject', x: 322, w: 130 }, { l: 'Right', x: 455, w: 92, r: 1 }], tr = l => l.map(x => [x.t.title, x.c, x.ok + ' of ' + x.n + ' (' + x.p + '%)']);
    o.head('Topics that need work'); if (weak.length) o.table(col, tr(weak.slice(0, 25))); else o.para(s.n ? 'No topic with ' + G.MIN + ' answers or more was under ' + G.WEAK + '% in this period.' : 'Not enough answers in this period to say.', 10);
    if (good.length) { o.head('Strongest topics'); o.table(col, tr(good)); }
    if (s.sims.length) { o.head('Simulations'); o.table([{ l: 'Date', x: M, w: 90 }, { l: 'Subject', x: 140, w: 220 }, { l: 'Length', x: 360, w: 90, r: 1 }, { l: 'Marks', x: 455, w: 92, r: 1 }], s.sims.slice(0, 30).map(m => [full(dayOf(m.t)), G.titleOf(m.ck) + (m.md === 'px' ? ' practical' : ''), plural(m.n, m.md === 'px' ? 'station' : 'question'), m.got + ' of ' + m.total + ' (' + pc(P.pct(m.got, m.total)) + ')'])); }
    o.head('Activity'); const len = to - from + 1, size = len <= 31 ? 1 : 7, act = []; for (let d = from; d <= to; d += size) { const z = { q: 0, c: 0, m: 0, s: 0 }; for (let k = d; k < d + size && k <= to; k++) { const x = st.days[k]; if (!x) continue; z.q += x.q || x.oq || 0; z.c += x.c || x.oc || 0; z.m += x.secs; if (P.qualifies(x, k)) z.s++; } if (z.q || z.c || z.m) act.push([size === 1 ? full(d) : 'Week from ' + full(d), String(z.q), String(z.c), spent(z.m), size === 1 ? z.s ? 'Study day' : '' : plural(z.s, 'study day')]); } if (act.length) o.table([{ l: size === 1 ? 'Day' : 'Week', x: M, w: 150 }, { l: 'Questions', x: 200, w: 70, r: 1 }, { l: 'Cards', x: 280, w: 60, r: 1 }, { l: 'Study time', x: 350, w: 90, r: 1 }, { l: '', x: 455, w: 92, r: 1 }], act); else o.para('No study was recorded in this period.', 10);
    return { blob: o.done('DOMiNANCE progress report. Private: share it only if you want to.'), pages: o.pages.length };
  }
  function reportPage(r) {
    const on = ui().span || 'month', sem = G.semDates(r.year), name = store.get('dq.name', '');
    return wrap(G.back('Progress report', 'A private PDF with your subjects, mastery, topics that need work and activity. It is made on this device and sent nowhere.') + '<div class="chips scroll" role="group" aria-label="Period">' + P.SPANS.filter(x => x[0] !== 'sem' || sem).map(([v, l]) => '<button class="chip" data-a="pgspan" data-v="' + v + '" aria-pressed="' + (v === on) + '">' + l + '</button>').join('') + '</div>' + (name ? '<label class="check"><input type="checkbox" data-pg="repname"' + (ui().noname ? '' : ' checked') + '> Put my name on it</label>' : '') + '<div class="acts-col"><button class="btn primary" data-a="pgreport">Download PDF</button></div>') + D.sheetHtml();
  }
  function view(r) { return r.page === 'report' ? reportPage(r) : r.id ? story(r) : archive(); }
  function click(act, el) {
    const v = el.dataset.v, sh = S().sheet;
    switch (act) {
      case 'pgslide': slide(+v); break;
      case 'pgreplay': ui().sl = 0; D.render(); break;
      case 'pgrwout': D.nav.go('#/progress'); break;
      case 'pgevery': putPrefs({ every: v }); catchUp(S().route.year); D.render(); break;
      case 'pgshare': nav.sheet({ kind: 'pgshare' }); break;
      case 'pgtheme': putPrefs({ theme: v }); D.render(); break;
      case 'pgsend': send(false); break;
      case 'pgsave': send(true); break;
      case 'pgreport': { const x = report(S().route.year, ui().span || 'month', !ui().noname); save(x.blob, 'dominance-progress-' + new Date().toISOString().slice(0, 10) + '.pdf'); toast('Report sent to your downloads'); break; }
    }
    return sh;
  }
  function input(t) {
    const w = t.dataset.pg; if (w === 'repname') { ui().noname = !t.checked; return; }
    if (w === 'sh') { const sh = S().sheet, on = ticked(sh, cur()).map(i => i.k); sh.on = t.checked ? on.concat(t.dataset.k) : on.filter(k => k !== t.dataset.k); delete sh.err; D.render(); }
  }
  window.DQRecap = { view, sheet, click, input, drawn, catchUp, newest, slide, report, slides, box, nameOf, KIND, items, prefs, putPrefs, texts: () => drew.slice() };
})();
