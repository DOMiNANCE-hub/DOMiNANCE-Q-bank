/* DOMiNANCE study record: one list of what the student really did, and everything worked out from it. No screen code, so the
   rules can be tested on their own (tests/record.test.cjs). Loaded after fc-core.js, whose journal writes several keys as one.
   The list is the only thing stored. Mastery, statistics, XP, streaks and achievements are worked out from it in time order, so
   an event that arrives twice changes nothing, and one that arrives late puts right whatever was decided without it.
   Keys, kinds and rules: docs/record.md and docs/rewards.md. */
(() => {
  'use strict';
  const C = window.DQCore, K = { meta: 'dq.pg', base: 'dq.pgbase', ev: 'dq.ev.', goals: 'dq.goals', mission: 'dq.mission' };
  const VERSION = 1, DAY = 864e5, EPOCH = Date.UTC(2025, 0, 1), FOLD_AT = 9000, KEEP = 5000, REINFORCE = 21;
  const now = () => Date.now(), dayOf = C.dayOf, today = () => dayOf(now()), read = C.read, clone = x => JSON.parse(JSON.stringify(x));
  const raw = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };

  /* ---------- the reward table (data/rewards.json; this copy is used until the file has loaded) ---------- */
  let R = { label: 'XP', levelTitles: ['Scholar', 'Explorer', 'Analyst', 'Strategist', 'Specialist', 'Expert', 'Elite', 'Vanguard', 'Luminary', 'Legend'], levels: { base: 100, step: 25, max: 50, perTitle: 5 },
    tables: [{ from: '2000-01-01', awards: { correct: 3, genuineIncorrect: 1, firstMastery: 5, breakdownWithCheck: 10, summaryWithCheck: 5, twentyReviews: 15, firstLockedIn: 3, station: 3, guidedGslLesson: 10, dailyGoal: 10, mission: 20, examSimulation: 20 },
      qualify: { questions: 10, cards: 5, breakdowns: 1, gslLessons: 1, stations: 5 }, shields: { every: 7, capacity: 2 }, reviewBlock: 20, simulation: { questions: 20, stations: 10, answered: .5 } }], nova: { days: 7, cards: 20 }, nox: { matches: 5, victories: 3 } };
  const dayNo = s => Math.floor(Date.parse(s + 'T00:00:00Z') / DAY);
  let tables = null; const table = day => { if (!tables) tables = R.tables.map(t => Object.assign({ d: dayNo(t.from) }, t)).sort((a, b) => b.d - a.d); return tables.find(t => t.d <= day) || tables[tables.length - 1]; };
  function setRules(r) { if (!r || !Array.isArray(r.tables) || !r.tables.length || !r.levels) return; if (JSON.stringify(r.tables) === JSON.stringify(R.tables) && JSON.stringify(r.levels) === JSON.stringify(R.levels)) { R = Object.assign({}, R, r); return; } R = r; tables = null; memo = null; }

  /* ---------- events ----------
     { k: kind, ses: session, q: item, cq: the item it is a copy of, ck: course, tp: topic, md: mode, t, tz, secs: active seconds, out, fl: flags, n, x }
     a  a marked question      out 1 right, 0 wrong
     c  a rated flashcard      out 0 missed, 1 partly, 2 struggled, 3 passed   n: its number in the session
     k  a finished check       x [marks, total, passed]
     b  a chapter with its check done     md 'read' (Breakdown) or 'sum' (Summary)
     s  a completed station    x [marks, total, own rating]
     g  a guided sign lesson   x [signs, right first time]
     r  a self-rated sign      out 1 to 4
     m  a handed-in simulation x [marks, total, answered, asked]   q: which questions it held
     o  a daily goal reached   q: which target            i  a mission completed
     v  an Arena match         out 1 won   counts only with the VALID flag, which only the server may set (Batch 09) */
  const OLD = 1, PLAIN = 2, CHECKED = 4, SCHED = 8, LOCK = 16, APPROVED = 32, SMALL = 64, VALID = 128, FIRSTQ = 256;
  const FLAGS = { OLD, PLAIN, CHECKED, SCHED, LOCK, APPROVED, SMALL, VALID, FIRSTQ };
  const DICT = ['ses', 'ck', 'tp', 'q', 'cq', 'md'], ROW = ['t', 'tz'].concat(DICT, ['secs', 'out', 'fl', 'n']);
  const eventId = e => e.k + ':' + (e.ses || '') + ':' + (e.k === 'c' || e.k === 'r' ? e.n : e.q || '');
  const monthOf = e => new Date(e.t - e.tz * 6e4).toISOString().slice(0, 7);
  // A month is stored as rows of numbers with one shared list of words, a third of the size of plain records.
  function pack(list) {
    const words = [''], at = new Map([['', 0]]), w = s => { s = s == null ? '' : String(s); let i = at.get(s); if (i == null) { i = words.length; words.push(s); at.set(s, i); } return i; };
    const rows = list.map(e => { const r = [e.k].concat(ROW.map(f => f === 't' ? Math.round((e.t - EPOCH) / 1000) : DICT.includes(f) ? w(e[f]) : e[f] || 0)); if (e.x) r.push(e.x); else while (r[r.length - 1] === 0) r.pop(); return r; });
    return { v: VERSION, w: words, e: rows };
  }
  function unpack(m) {
    if (!m || !Array.isArray(m.e) || !Array.isArray(m.w)) return [];
    return m.e.map(r => { const e = { k: r[0] }; ROW.forEach((f, i) => { const v = r[i + 1] || 0; e[f] = f === 't' ? EPOCH + v * 1000 : DICT.includes(f) ? m.w[v] || '' : v; }); if (r[ROW.length + 1]) e.x = r[ROW.length + 1]; e.day = Math.floor((e.t - e.tz * 6e4) / DAY); e.id = eventId(e); return e; });
  }
  const make = e => { const t = e.t || now(), o = Object.assign({ ses: '', ck: '', tp: '', q: '', cq: '', md: '', secs: 0, out: 0, fl: 0, n: 0 }, e, { t: EPOCH + Math.round((t - EPOCH) / 1000) * 1000, tz: e.tz == null ? new Date(t).getTimezoneOffset() : e.tz }); o.secs = Math.max(0, Math.round(o.secs)); o.day = Math.floor((o.t - o.tz * 6e4) / DAY); o.id = eventId(o); return o; };

  /* ---------- reading and writing ---------- */
  const months = () => { const l = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf(K.ev) === 0) l.push(k); } } catch (e) { } return l.sort(); };
  const seen = {}; // month -> { r: the text it was read from, l: its events }
  const month = k => { const r = raw(k), m = seen[k]; if (m && m.r === r) return m.l; let l = []; try { l = r ? unpack(JSON.parse(r)) : []; } catch (e) { } seen[k] = { r, l }; return l; };
  const byTime = (a, b) => a.t - b.t || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); // the same order on every device and on the server, also within one second
  let logged = null; // { sig, list, ids }
  function log() {
    const ks = months(), parts = ks.map(month), sig = [raw(K.base)].concat(parts);
    if (logged && logged.sig.length === sig.length && logged.sig.every((x, i) => x === sig[i])) return logged;
    const list = [].concat(...parts); for (let i = 1; i < list.length; i++) if (byTime(list[i - 1], list[i]) > 0) { list.sort(byTime); break; }
    return logged = { sig, list, ids: new Set(list.map(e => e.id)) };
  }
  const events = () => log().list, has = id => log().ids.has(id);
  // Adds the events that are not there yet to a set of changes. commit() then writes them with everything else, or nothing.
  function plan(list, ch) {
    const have = log().ids, add = [], mine = new Set(), base = read(K.base, null), from = base ? base.to : 0;
    list.map(make).forEach(e => { if (have.has(e.id) || mine.has(e.id) || e.t < from) return; mine.add(e.id); add.push(e); });
    const by = {}; add.forEach(e => { const k = K.ev + monthOf(e); (by[k] || (by[k] = [])).push(e); });
    Object.keys(by).forEach(k => { const l = month(k).concat(by[k]); ch[k] = pack(l); next[k] = l; }); return add;
  }
  let next = {}; // what each month will hold once it is written, so that it need not be read back
  const settle = add => { Object.keys(next).forEach(k => { seen[k] = { r: raw(k), l: next[k] }; }); next = {}; if (add.length) tell(add); };
  // For a module that writes its own records: adds the events, and any goal or mission they complete, to its changes.
  function join(list, ch) { next = {}; const add = plan(list, ch); follow(add, ch); return add; }
  let waiting = []; // events the device had no room for; tried again with the next one
  /* Writes events, once each, together with any other changes. The changes are the older records of the app, so if there is no
     room for both they are still written on their own. Returns the events added, or false when nothing could be written. */
  function record(list, changes) {
    const ch = Object.assign({}, changes), add = join(waiting.concat(list), ch);
    if (!Object.keys(ch).length) return [];
    if (C.commit(ch)) { waiting = []; settle(add); return add; }
    next = {}; waiting = waiting.concat(list).slice(-2000); return changes && C.commit(changes) ? [] : false;
  }
  function drop(ids, ch, exact) { // Undo in Flashcards. A goal or mission that this answer completed goes with it.
    const gone = new Set(ids), t = Math.min(...events().filter(e => gone.has(e.id)).map(e => e.t)); next = {};
    months().forEach(k => { const l = month(k), left = l.filter(e => !gone.has(e.id) && !(!exact && ('oi').includes(e.k) && e.t >= t && e.day === dayOf(t))); if (left.length === l.length) return; ch[k] = pack(left); next[k] = left; if (window.DQPilot && !exact) window.DQPilot.dropped(l.filter(e => !left.includes(e)).map(e => e.id)); if (l.some(e => e.k === 'i' && !left.includes(e))) { const m = read(K.mission, null); if (m) { delete m.done; ch[K.mission] = m; } } });
  }
  // Events from the student's other devices. false: they are older than what is already folded, and the record must be built again.
  function absorb(list) {
    const base = read(K.base, null); if (base && list.some(e => e.t < base.to)) return false;
    const ch = {}; next = {}; const add = plan(list, ch); if (!add.length) return []; if (!C.commit(ch)) { next = {}; throw Error('No room on this device'); } settle(add); return add;
  }
  function rebuild(list) { const ch = { [K.base]: null }, by = {}, seen1 = new Set(); months().forEach(k => { ch[k] = null; }); list.map(make).sort(byTime).forEach(e => { if (seen1.has(e.id)) return; seen1.add(e.id); const k = K.ev + monthOf(e); (by[k] || (by[k] = [])).push(e); }); Object.keys(by).forEach(k => { ch[k] = pack(by[k]); }); const ok = C.commit(ch); memo = logged = firsts = null; Object.keys(seen).forEach(k => delete seen[k]); if (ok) tell(list); return ok; }
  const tell = add => { try { window.dispatchEvent(new CustomEvent('dq:record', { detail: { n: add.length } })); } catch (e) { } };

  /* ---------- question bank states ----------
     Unseen, Struggling, Learning, Mastered. Three right in a row on three different days master a question. A miss takes Mastered
     back to Learning and anything else to Struggling, and starts the days again. Time alone changes nothing. */
  const LEVELS = ['Unseen', 'Struggling', 'Learning', 'Mastered'];
  const blank = () => ({ l: 0, run: 0, ds: [], n: 0, c: 0, f: -1, t: 0, d: 0, ok: 0 });
  function step(q, ok, day) {
    q.n++; q.ok = ok ? 1 : 0; q.d = day; if (ok) q.c++;
    if (ok) { q.run++; if (!q.ds.includes(day)) q.ds = q.ds.concat(day).slice(-3); q.l = q.run >= 3 && q.ds.length >= 3 ? 3 : q.l === 3 ? 3 : 2; }
    else { q.run = 0; q.ds = []; q.l = q.l === 3 ? 2 : 1; }
    return q;
  }
  const levelNow = q => q ? q.l : 0, tired = (q, t) => !!q && q.l === 3 && t - q.d >= REINFORCE;

  /* ---------- working through the events ---------- */
  const fresh = () => ({ q: {}, days: {}, xp: 0, by: {}, ses: {}, led: [], hits: {}, first: {}, seeds: {}, locked: {}, rev: 0, mast: 0, cards: 0, run: 0, best: 0, bestAt: 0, m: 0, w: 0, topics: {}, stations: 0, last: 0, n: 0 });
  const newDay = () => ({ q: 0, ok: 0, uq: 0, c: 0, s: 0, g: 0, b: 0, k: 0, r: 0, m: 0, v: 0, secs: 0, xp: 0, small: 0, goal: 0 });
  // st.seen is what today already holds, item by item. It covers one day only, because events come in time order.
  function apply(st, e) {
    const T = table(e.day), W = T.awards, D = st.days[e.day] || (st.days[e.day] = newDay()), old = e.fl & OLD; st.n++;
    if (st.today !== e.day) { st.today = e.day; st.seen = { a: {}, c: {}, s: {} }; }
    const S = st.seen, give = (rule, xp, tag) => {
      if (old || !xp) return; st.xp += xp; D.xp += xp; const b = st.by[rule] || (st.by[rule] = [0, 0]); b[0]++; b[1] += xp;
      st.led.push([e.id + '|' + rule + (tag || ''), e.t, rule, xp]); if (st.led.length > 300) st.led.splice(0, 100);
      if (e.ses) { const s = st.ses[e.ses] || (st.ses[e.ses] = {}), r = s[rule] || (s[rule] = [0, 0]); r[0]++; r[1] += xp; }
    }, hit = id => { if (!old && !st.hits[id]) st.hits[id] = e.t; }, once = (k, v) => { const o = st.first[k] || (st.first[k] = {}); if (o[v] === e.day) return false; o[v] = e.day; return true; };
    D.secs += e.secs;
    if (e.k === 'a') {
      const id = e.cq || e.q, n = S.a[id] = (S.a[id] || 0) + 1; if (n === 1) D.uq++;
      D.q++; D.ok += e.out; if (e.fl & PLAIN) return st; // check and exercise answers are activity, never Q Bank mastery or XP
      const q = st.q[id] || (st.q[id] = blank()), was = q.l; if (q.n === 0 && q.f === -1 && !(old && !(e.fl & FIRSTQ))) q.f = e.out; if (e.ck) { q.ck = e.ck; q.tp = e.tp; } q.t = e.t; step(q, e.out, e.day);
      const base = e.out ? W.correct : W.genuineIncorrect; give(e.out ? 'correct' : 'genuineIncorrect', n === 1 ? base : n === 2 ? Math.floor(base / 2) : 0);
      if (q.l === 3 && was !== 3 && !q.m) { q.m = e.t; st.mast++; give('firstMastery', W.firstMastery); }
      if (e.out) { st.run++; if (st.run > st.best) { st.best = st.run; st.bestAt = e.t; } } else st.run = 0;
      if (e.out && was === 1 && !old) { st.fixed = (st.fixed || 0) + 1; if (st.fixed >= 25) hit('comeback'); }
      if (e.ck && e.tp) st.topics[e.ck + '|' + e.tp] = 1;
      if (st.run >= 25) hit('flawless'); if (st.mast >= 100) hit('mastery-100'); if (st.mast >= 500) hit('mastery-500'); if (st.mast >= 1000) hit('mastery-1000'); if (Object.keys(st.topics).length >= 15) hit('explorer');
    } else if (e.k === 'c') {
      if (!S.c[e.q]) { S.c[e.q] = 1; D.c++; st.rev++; if (st.rev >= T.reviewBlock) { st.rev -= T.reviewBlock; give('twentyReviews', W.twentyReviews); } }
      st.cards++; if (e.fl & SMALL) D.small = 1;
      if (e.fl & LOCK && !st.locked[e.q]) { st.locked[e.q] = 1; st.lk = (st.lk || 0) + 1; if (e.fl & APPROVED) give('firstLockedIn', W.firstLockedIn); if (st.lk >= 100) hit('locked-100'); }
    } else if (e.k === 'k') D.k++;
    else if (e.k === 'b') { if (once('b' + e.md, e.ck + '/' + e.q)) { if (e.md === 'sum') give('summaryWithCheck', W.summaryWithCheck); else { D.b++; give('breakdownWithCheck', W.breakdownWithCheck); } } }
    else if (e.k === 's') { if (!S.s[e.ck + e.q]) { S.s[e.ck + e.q] = 1; D.s++; st.stations++; give('station', W.station); } }
    else if (e.k === 'g') { if (once('g', e.q)) { D.g++; give('guidedGslLesson', W.guidedGslLesson); } }
    else if (e.k === 'r') D.r++;
    else if (e.k === 'm') { D.m++; const x = e.x || [0, 0, 0, 0], need = e.md === 'px' ? T.simulation.stations : T.simulation.questions; if (x[3] >= need && x[2] >= x[3] * T.simulation.answered && !st.seeds[e.q]) { if (!old) st.seeds[e.q] = 1; give('examSimulation', W.examSimulation); if (x[1] && x[0] / x[1] >= .8) hit('exam-ready'); } }
    else if (e.k === 'o') { if (!D.goal) { D.goal = 1; give('dailyGoal', W.dailyGoal); st.goals = (st.goals || 0) + 1; } }
    else if (e.k === 'i') { if (once('i', e.q)) give('mission', W.mission); }
    else if (e.k === 'v' && e.fl & VALID) { D.v++; st.m++; if (e.out) st.w++; give('arenaMatch', e.n); /* how much is decided by the server, once for each match */ if (st.m === 1) hit('first-match'); }
    if ((D.q ? 1 : 0) + (D.c ? 1 : 0) + (D.s ? 1 : 0) + (D.b ? 1 : 0) + (D.g ? 1 : 0) >= 3) hit('all-rounder');
    st.last = Math.max(st.last, e.t); return st;
  }
  let memo = null; // { L: the log it was worked out from, n, st }
  function state() {
    const L = log(); if (memo && memo.L === L) return memo.st;
    // Work from where we were when events were only added at the end; otherwise start again.
    const same = memo && memo.base === L.sig[0] && memo.list.length <= L.list.length && memo.list.every((e, i) => e === L.list[i] || (e.id === L.list[i].id && e.t === L.list[i].t));
    const st = same ? memo.st : (b => b ? clone(b.st) : fresh())(read(K.base, null));
    for (let i = same ? memo.list.length : 0; i < L.list.length; i++) apply(st, L.list[i]);
    memo = { L, base: L.sig[0], list: L.list, st }; return st;
  }
  const replay = (list, base) => list.map(make).sort(byTime).reduce(apply, base ? clone(base) : fresh()); // for tests and checks

  /* ---------- the study streak and its shields ----------
     A day counts when any one line of `qualify` is met. A shield is earned every seven days really studied and at most two are
     kept. A missed day uses one by itself; a day it protects keeps the streak and adds nothing to it. Never stored: worked out
     from the days, so work that arrives late gives back a shield that was spent for nothing. */
  function qualifies(D, day) { if (!D) return false; if (D.lg) return true; const Q = table(day).qualify; return D.uq >= Q.questions || D.c >= Q.cards || !!D.small || D.b >= Q.breakdowns || D.g >= Q.gslLessons || D.s >= Q.stations; }
  function streak(days, t) {
    const l = Object.keys(days).map(Number).filter(d => d <= t && qualifies(days[d], d)).sort((a, b) => a - b), o = { now: 0, best: 0, bestEnd: 0, shields: 0, credit: 0, earned: 0, spent: 0, saved: [], reach: {}, today: false, days: l.length }; if (!l.length) return o;
    const on = new Set(l), real = d => !days[d].lg; let since = 0;
    for (let d = l[0]; d <= t; d++) {
      const X = table(d).shields;
      if (on.has(d)) {
        o.now++; if (real(d)) { since++; if (since % X.every === 0) { o.earned++; if (o.shields < X.capacity) o.shields++; } [7, 30, 100, 365].forEach(n => { if (o.now >= n && !o.reach[n]) o.reach[n] = d; }); }
        if (o.now > o.best) { o.best = o.now; o.bestEnd = d; }
      } else if (d === t) break; // today is not over
      else if (o.now && o.shields) { o.shields--; o.spent++; o.saved.push(d); }
      else o.now = 0;
    }
    o.today = on.has(t); o.credit = since % table(t).shields.every; o.every = table(t).shields.every; o.capacity = table(t).shields.capacity; return o;
  }
  const streakNow = () => streak(state().days, today());

  /* ---------- levels ---------- */
  const stepFrom = l => R.levels.base + R.levels.step * (l - 1);
  function level(xp) { let l = 1, left = xp; while (l < R.levels.max && left >= stepFrom(l)) { left -= stepFrom(l); l++; } const top = l >= R.levels.max; return { level: l, into: top ? 0 : left, need: top ? 0 : stepFrom(l), xp, top, title: R.levelTitles[Math.min(R.levelTitles.length - 1, Math.floor((l - 1) / R.levels.perTitle))] }; }

  /* ---------- achievements ----------
     r: 0 Common, 1 Rare, 2 Epic, 3 Legendary, 4 Exclusive. t: the title it lets the student show. h: hidden until earned.
     off: nothing in the app can earn it yet, and the card says so. */
  const RARITY = ['Common', 'Rare', 'Epic', 'Legendary', 'Exclusive'];
  const ACH = [
    ['streak-7', 'Steady Start', 'Consistency', 0, 'Study 7 days in a row', 7, 'Dependable'], ['streak-30', 'Relentless', 'Consistency', 1, 'Study 30 days in a row', 30, 'Relentless'],
    ['streak-100', 'Hundred Days', 'Consistency', 2, 'Study 100 days in a row', 100, 'Unshaken'], ['streak-365', 'Full Circle', 'Consistency', 3, 'Study 365 days in a row', 365, 'Year Round'],
    ['mastery-100', 'Firm Ground', 'Mastery', 1, 'Master 100 questions', 100, 'Well Grounded'], ['mastery-500', 'Deep Roots', 'Mastery', 2, 'Master 500 questions', 500, 'Deep Rooted'], ['mastery-1000', 'Summit', 'Mastery', 3, 'Master 1,000 questions', 1000, 'Summit Climber'],
    ['locked-100', 'Locked and Loaded', 'Flashcards', 2, 'Lock in 100 flashcards', 100, 'Master of Recall'],
    ['comeback', 'Comeback', 'Comeback', 1, 'Get 25 questions right that you were struggling with', 25, 'Comeback Artist'],
    ['explorer', 'Wide Reader', 'Exploration', 0, 'Practise 15 different topics', 15, 'The Explorer'],
    ['exam-ready', 'Cool Under Pressure', 'Simulations', 1, 'Score 80% or more in a full simulation', 1, 'Unflappable'],
    ['all-rounder', 'All-Rounder', 'Surprise', 0, 'Do three different kinds of study in one day', 1, 'The All-Rounder', 1],
    ['flawless', 'On a Roll', 'Surprise', 1, 'Get 25 questions right in a row', 25, 'Sharp Shooter', 1],
    ['first-match', 'First Challenge', 'Arena', 0, 'Finish an Arena match', 1, 'Challenger', 0, 'Arena is not open yet'],
    ['contributor', 'Contributor', 'Contribution', 4, 'Have a contribution approved by DOMiNANCE', 1, 'Contributor', 0, 'Contributions are not open yet'],
    ['event', 'I Was There', 'Events', 4, 'Take part in a DOMiNANCE event', 1, 'Early Bird', 0, 'No event has been announced']
  ].map(a => ({ id: a[0], name: a[1], cat: a[2], r: a[3], rule: a[4], need: a[5], title: a[6], hidden: !!a[7], off: a[8] || '' }));
  function achievements(st, t) {
    st = st || state(); const s = streak(st.days, t == null ? today() : t), start = s.reach, done = { mastery: st.mast, locked: st.lk || 0, comeback: st.fixed || 0, explorer: Object.keys(st.topics).length, flawless: st.best };
    return ACH.map(a => {
      const n = +a.id.split('-')[1], at = a.cat === 'Consistency' ? start[n] ? start[n] * DAY + DAY / 2 : 0 : st.hits[a.id] || 0, have = a.cat === 'Consistency' ? s.now : a.cat === 'Mastery' ? done.mastery : a.cat === 'Flashcards' ? done.locked : done[a.id] || 0;
      return Object.assign({ at, have: at ? a.need : Math.min(a.need, have) }, a);
    });
  }

  /* ---------- agents ----------
     DMC is always there. NOVA keeps the rule and the record she has in Flashcards. NOX counts only matches the server confirmed. */
  function agents(st) {
    st = st || state(); const nova = read('dq.nova', null), days = C.cardStreak(), cards = (read('dq.fccredit', { n: 0 }) || {}).n || 0;
    return { dmc: { on: true, at: 0 }, nova: { on: !!nova || days >= R.nova.days || cards >= R.nova.cards, at: nova ? nova.at : 0, days: Math.min(days, R.nova.days), cards: Math.min(cards, R.nova.cards), need: R.nova }, nox: { on: st.m >= R.nox.matches || st.w >= R.nox.victories, matches: st.m, wins: st.w, need: R.nox } };
  }

  /* ---------- numbers for a period ----------
     from and to are day numbers, both included. Answers come one by one while they are kept; older ones as daily totals. */
  let topic = null; const topicOf = e => e.tp || (topic && e.ck ? topic(e.ck, e.q) || '' : ''); // events from older sessions do not name their topic
  const zero = () => ({ n: 0, ok: 0, fn: 0, fok: 0, secs: 0, timed: 0 });
  const plus = (o, n, ok, fn, fok, secs, timed) => { o.n += n; o.ok += ok; o.fn += fn; o.fok += fok; o.secs += secs; o.timed += timed; return o; };
  let firsts = null; // which answers were the first ever to that question
  function firstSet() { const L = log(); if (firsts && firsts.L === L) return firsts.s; const s = new Set(), had = Object.assign({}, ...[(read(K.base, null) || { st: { q: {} } }).st.q].map(q => { const o = {}; Object.keys(q).forEach(k => { if (q[k].n) o[k] = 1; }); return o; })); L.list.forEach(e => { if (e.k !== 'a' || e.fl & PLAIN) return; const id = e.cq || e.q; if (!had[id]) { had[id] = 1; if (!(e.fl & OLD) || e.fl & FIRSTQ) s.add(e.id); } }); firsts = { L, s }; return s; }
  function stats(from, to, f) {
    f = f || {}; const o = Object.assign(zero(), { cards: 0, cardOut: [0, 0, 0, 0], checks: 0, stations: 0, st: [0, 0], lessons: 0, recalls: 0, sims: [], active: 0, study: 0, by: {}, courses: {}, daily: {}, features: {} }), F = firstSet();
    const slot = (box, k) => box[k] || (box[k] = zero()), add = (day, ck, tp, n, ok, fn, fok, secs, timed) => { plus(o, n, ok, fn, fok, secs, timed); plus(slot(o.by, ck + '|' + tp), n, ok, fn, fok, secs, timed); plus(slot(o.courses, ck), n, ok, fn, fok, secs, timed); plus(slot(o.daily, day), n, ok, fn, fok, secs, timed); };
    const base = read(K.base, null); if (base && base.agg) base.agg.forEach(a => { if (a[0] >= from && a[0] <= to && (!f.ck || f.ck === a[1]) && (!f.tp || f.tp === a[2])) add(...a); });
    const days = state().days; if (!f.ck) for (const d in days) if (+d >= from && +d <= to) { o.active += days[d].secs; if (qualifies(days[d], +d)) o.study++; }
    const L = events(), cards = new Set(); for (let i = L.length - 1; i >= 0; i--) {
      const e = L[i]; if (e.day > to) continue; if (e.day < from) { if (e.day < from - 2) break; continue; } if (f.ck && e.ck !== f.ck) continue; const tp = e.k === 'a' ? topicOf(e) : e.tp; if (f.tp && tp !== f.tp) continue;
      if (e.k !== 'o' && e.k !== 'i') o.features[e.k === 'a' && e.fl & PLAIN ? 'k' : e.k] = 1; if (f.ck) o.active += e.secs;
      if (e.k === 'a') { if (e.fl & PLAIN) continue; const first = F.has(e.id) ? 1 : 0; add(e.day, e.ck, tp, 1, e.out, first, first && e.out, e.secs, e.secs ? 1 : 0); }
      else if (e.k === 'c') { cards.add(e.q + '@' + e.day); o.cardOut[e.out]++; } else if (e.k === 'k') o.checks++; else if (e.k === 's') { o.stations++; if (e.x) { o.st[0] += e.x[0]; o.st[1] += e.x[1]; } } else if (e.k === 'g') o.lessons++; else if (e.k === 'r') o.recalls++;
      else if (e.k === 'm') o.sims.push({ id: e.ses, seed: e.q, md: e.md, ck: e.ck, t: e.t, got: e.x[0], total: e.x[1], n: e.x[3], answered: e.x[2] });
    }
    o.cards = cards.size; return o;
  }
  const pct = (a, b) => b ? Math.round(a / b * 100) : null;
  const SPANS = [['today', 'Today'], ['week', '7 days'], ['month', '30 days'], ['sem', 'Semester'], ['all', 'All time']];
  function span(id, t, sem) { t = t == null ? today() : t; return id === 'today' ? [t, t] : id === 'month' ? [t - 29, t] : id === 'sem' && sem ? [sem[0], Math.min(t, sem[1])] : id === 'all' ? [0, t] : [t - 6, t]; }
  // Mastery and coverage of a set of questions. ids: the questions the student can really be asked, copies counted once.
  function cover(ids, st) { const q = (st || state()).q, by = [0, 0, 0, 0]; ids.forEach(id => { by[levelNow(q[id])]++; }); const n = ids.length; return { total: n, by, seen: n - by[0], mastery: pct(by[3], n), coverage: pct(n - by[0], n) }; }

  /* ---------- Smart Practice ----------
     40% struggling, 30% learning, 20% unseen, 10% mastered and due again. A group that runs short gives its places to the others,
     in that order, and no question comes twice. */
  function smart(ids, n, st, t, mix) {
    const q = (st || state()).q, d = t == null ? today() : t, pool = [[], [], [], [], []], order = mix || C.shuffle; [...new Set(ids)].forEach(id => { const x = q[id], l = levelNow(x); pool[l === 1 ? 0 : l === 2 ? 1 : l === 0 ? 2 : tired(x, d) ? 3 : 4].push(id); });
    const want = [.4, .3, .2, .1].map(w => Math.round(n * w)); while (want.reduce((a, b) => a + b, 0) > n) want[want.indexOf(Math.max(...want))]--; while (want.reduce((a, b) => a + b, 0) < n) want[0]++;
    const lists = pool.map(l => order(l)), take = lists.slice(0, 4).map((l, i) => l.splice(0, want[i])), short = n - take.reduce((a, l) => a + l.length, 0); let left = short;
    for (let i = 0; i < 4 && left > 0; i++) { const more = lists[i].splice(0, left); take[i] = take[i].concat(more); left -= more.length; }
    return { ids: order([].concat(...take)), counts: take.map(l => l.length) };
  }

  /* ---------- daily goals and the mission ----------
     dq.goals = { on, x, q, c, m: targets for XP, questions, cards and minutes (0 is off), days: [weekdays], rem }. The first target reached on a chosen day earns the bonus, once. */
  const SUGGEST = { x: 50, q: 20, c: 20, m: 30 }; // where each target starts when it is turned on
  const GOALS = { on: 0, x: 50, q: 0, c: 0, m: 0, days: [0, 1, 2, 3, 4, 5, 6], rem: 1 };
  const goals = () => { const own = read(K.goals, null), g = Object.assign({}, GOALS, own && { x: 0 }, own); g.set = !!own; return g; };
  const weekday = d => (d + 4) % 7; // day 0 was a Thursday
  function goalNow(g, D, d) { g = g || goals(); D = D || newDay(); const l = [['x', R.label, D.xp], ['q', 'questions', D.uq], ['c', 'cards', D.c], ['m', 'minutes', Math.floor(D.secs / 60)]].filter(x => g[x[0]] > 0).map(([k, unit, have]) => ({ k, unit, have, need: g[k], ok: have >= g[k] })); return { on: !!g.on && l.length > 0 && g.days.includes(weekday(d)), list: l, any: l.some(x => x.ok), all: l.length > 0 && l.every(x => x.ok) }; }
  /* dq.mission = { id, kind: 'q' answer | 'fix' put right | 'c' review, need, ck, tp, title, at } One at a time; done when the events say so. */
  function missionNow(m, list) {
    m = m === undefined ? read(K.mission, null) : m; if (!m || !m.id) return null; const had = new Set(); let n = 0;
    (list || events()).forEach(e => { if (e.t < m.at) return; if (m.kind === 'c') { if (e.k === 'c' && !had.has(e.q)) { had.add(e.q); n++; } return; } if (e.k !== 'a' || e.fl & PLAIN || e.ck !== m.ck || (m.tp && !(m.tps || [m.tp]).includes(e.tp)) || (m.ids && !m.ids.includes(e.cq || e.q)) || (m.kind === 'fix' && !e.out)) return; const id = e.cq || e.q; if (!had.has(id)) { had.add(id); n++; } });
    return Object.assign({}, m, { have: Math.min(n, m.need), ok: n >= m.need });
  }
  // A goal or mission reached by these events is written in the same step, so it can never be counted without them or twice.
  function follow(add, ch) {
    if (!add.length || add.every(e => e.fl & OLD)) return; const last = add[add.length - 1], st = clone1(state(), add), g = goals(), D = st.days[last.day], more = [];
    if (g.on && last.day === today() && !D.goal) { const x = goalNow(g, D, last.day), hit = x.on && x.list.find(y => y.ok); if (hit) more.push({ k: 'o', ses: String(last.day), q: 'day', md: hit.k, t: last.t, tz: last.tz }); }
    const m = missionNow(undefined, events().concat(add)); if (m && m.ok && !m.done) { more.push({ k: 'i', ses: '', q: m.id, ck: m.ck || '', tp: m.tp || '', t: last.t, tz: last.tz }); ch[K.mission] = Object.assign({}, read(K.mission, {}), { done: last.t }); }
    if (more.length) { const extra = more.map(make).filter(e => !has(e.id)); extra.forEach(e => { const k = K.ev + monthOf(e); next[k] = (next[k] || month(k)).concat(e); ch[k] = pack(next[k]); add.push(e); }); }
  }
  // Today's numbers with these events added, without copying the whole state.
  function clone1(st, add) { const day = add[add.length - 1].day, tmp = Object.assign(fresh(), { q: Object.assign(Object.create(st.q), {}), days: { [day]: clone(st.days[day] || newDay()) }, today: st.today, seen: clone(st.seen || { a: {}, c: {}, s: {} }), first: clone(st.first) }); add.forEach(e => { const id = e.cq || e.q; if (e.k === 'a' && st.q[id] && !Object.prototype.hasOwnProperty.call(tmp.q, id)) tmp.q[id] = clone(st.q[id]); apply(tmp, e); }); return tmp; }

  /* ---------- starting the record on a device that already has progress ----------
     Nothing of what the app kept before is changed or removed, so an older version still opens with everything it had. Finished
     sessions become events marked OLD: they count in mastery and charts and earn nothing. Questions known only from their totals
     start as Learning or Struggling by their last answer. Study days of before stay study days. */
  const allKeys = p => { const l = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf(p) === 0) l.push(k); } } catch (e) { } return l; };
  function fromSessions(topicOf) {
    const l = []; allKeys('dq.att.').forEach(k => { const a = read(k, null); if (!a || !a.id || !a.res || !a.courseKey || !a.ended) return; const ids = Object.keys(a.res), each = ids.length && a.elapsed ? Math.min(300, a.elapsed / ids.length) : 0, sim = a.settings && a.settings.marking === 'end' && !a.check;
      ids.forEach(id => l.push({ k: 'a', ses: a.id, q: id, ck: a.courseKey, tp: topicOf ? topicOf(a.courseKey, id) : '', md: a.check ? 'check' : sim ? 'sim' : a.sched ? 'review' : 'go', t: a.ended, secs: each, out: a.res[id] ? 1 : 0, fl: OLD | (a.check ? PLAIN : 0) }));
      if (sim && a.L) l.push({ k: 'm', ses: a.id, q: seed(a.qids || ids), ck: a.courseKey, md: 'qb', t: a.ended, fl: OLD, x: [a.L.got || 0, a.L.total || 0, ids.length, (a.qids || ids).length] }); });
    return l.sort(byTime);
  }
  const seed = ids => C.hash(ids.slice().sort().join('|'));
  function begin() {
    const t0 = now(), old = fromSessions(), base = fresh(), count = {}; old.forEach(e => { if (e.k === 'a') count[e.q] = (count[e.q] || 0) + 1; });
    allKeys('dq.rec.').forEach(k => { const rec = read(k, {}), ck = k.slice(7); if (ck.startsWith('pr.')) return; Object.keys(rec).forEach(id => { const r = rec[id]; if (!r || !r.n) return; if (count[id]) { if (r.n > count[id]) base.q[id] = Object.assign(blank(), { n: r.n - count[id], c: Math.max(0, (r.c || 0) - count[id]), f: -2, l: r.ok ? 2 : 1, ck }); return; } const d = r.at ? dayOf(r.at) : 0; base.q[id] = Object.assign(blank(), { l: r.ok ? 2 : 1, run: r.ok ? 1 : 0, ds: r.ok && d ? [d] : [], n: r.n, c: r.c || 0, f: r.n === 1 ? r.ok ? 1 : 0 : -2, t: r.at || 0, d, ok: r.ok ? 1 : 0, ck }); }); });
    old.forEach(e => { if (e.k === 'a' && !base.q[e.q]) { const all = ['dq.rec.' + e.ck].map(k => read(k, {})[e.q])[0]; if (!all || all.n === count[e.q]) e.fl |= FIRSTQ; } });
    const q = read('dq.days', {}), c = read('dq.carddays', {}), met = read('dq.fcdays', {}); [...new Set(Object.keys(q).concat(Object.keys(c), Object.keys(met)))].forEach(d => { const D = base.days[d] = newDay(); D.oq = q[d] || 0; D.oc = c[d] || 0; if (D.oq >= 5 || D.oc >= 5 || met[d]) D.lg = 1; });
    const ch = { [K.meta]: { v: VERSION, owner: C.uid('local-'), at: t0, old: old.length }, [K.base]: { v: VERSION, to: 0, st: base, agg: [] } };
    if (old.length) { const by = {}; old.map(make).forEach(e => { const k = K.ev + monthOf(e); (by[k] || (by[k] = [])).push(e); }); Object.keys(by).forEach(k => { ch[k] = pack(by[k]); }); }
    if (C.commit(ch)) return true;
    return C.commit({ [K.meta]: { v: VERSION, owner: C.uid('local-'), at: t0, old: 0, full: 1 }, [K.base]: { v: VERSION, to: 0, st: Object.assign(fresh(), { days: base.days }), agg: [] } }); // no room for the details
  }
  // Takes the record away and leaves everything older as it is. The next start builds it again from what the app kept.
  function forget() { months().concat(K.base, K.meta).forEach(k => { try { localStorage.removeItem(k); } catch (e) { } }); memo = logged = firsts = null; }

  /* The list would fill the phone in a year. Past FOLD_AT events, the oldest whole months become one starting state and daily totals. */
  function fold(limit, keep) {
    const L = events(); if (L.length <= (limit || FOLD_AT)) return false; const X = window.DQPilot; if (X && (X.guest ? L.length < 30000 && !limit : X.unsent())) return false; // study the server has not got yet is kept answer by answer
    const ks = months(), cut = []; let left = L.length;
    for (const k of ks.slice(0, -1)) { if (left - month(k).length < (keep || KEEP) && cut.length) break; cut.push(k); left -= month(k).length; if (left <= (keep || KEEP)) break; }
    if (!cut.length) return false; const gone = [].concat(...cut.map(month)).sort(byTime), b = read(K.base, null) || { st: fresh(), agg: [] }, st = clone(b.st), F = firstSet(), box = {}; gone.forEach(e => apply(st, e)); st.ses = {}; st.led = [];
    gone.forEach(e => { if (e.k !== 'a' || e.fl & PLAIN) return; const tp = topicOf(e), k = [e.day, e.ck, tp].join('|'), f = F.has(e.id) ? 1 : 0, o = box[k] || (box[k] = [e.day, e.ck, tp, 0, 0, 0, 0, 0, 0]); [1, e.out, f, f && e.out, e.secs, e.secs ? 1 : 0].forEach((v, i) => { o[i + 3] += v; }); });
    const ch = { [K.base]: { v: VERSION, to: Math.max(...gone.map(e => e.t)) + 1, st, agg: (b.agg || []).concat(Object.values(box)) } }; cut.forEach(k => { ch[k] = null; }); return C.commit(ch);
  }

  /* ---------- records ---------- */
  function records(st, t) {
    st = st || state(); const s = streak(st.days, t == null ? today() : t), sims = events().filter(e => e.k === 'm' && e.x && e.x[1]), weeks = {}; for (const d in st.days) { const w = Math.floor((+d + 3) / 7), D = st.days[d]; const o = weeks[w] || (weeks[w] = { w, secs: 0, q: 0, c: 0 }); o.secs += D.secs; o.q += D.q || D.oq || 0; o.c += D.c || D.oc || 0; }
    const like = {}; sims.forEach(e => { const k = e.ck + '|' + e.md + '|' + e.x[3], p = e.x[0] / e.x[1]; if (!like[k] || p > like[k].p) like[k] = { p, e, n: (like[k] || { n: 0 }).n + 1 }; else like[k].n++; });
    const top = Object.values(weeks).sort((a, b) => b.secs - a.secs || b.q + b.c - a.q - a.c)[0];
    return { streak: s.best, streakEnd: s.bestEnd, sims: Object.values(like).sort((a, b) => b.e.t - a.e.t), mastered: Object.values(st.q).filter(q => q.l === 3).length, ever: st.mast, run: st.best, runAt: st.bestAt, week: top && (top.secs || top.q || top.c) ? Object.assign(top, { from: top.w * 7 - 3 }) : null };
  }

  if (!read(K.meta, null)) begin(); else fold();
  window.DQP = { K, FLAGS, LEVELS, RARITY, ACH, SPANS, REINFORCE, rules: () => R, setRules, table, eventId, make, pack, unpack, events, has, plan, join, settle, record, drop, absorb, rebuild, setTopics: f => { topic = f; }, topicOf, tell, state, replay, step, blank, tired, qualifies, streak, streakNow, level, stepFrom, achievements, agents, stats, span, pct, cover, smart, goals, goalNow, GOALS, SUGGEST, weekday, missionNow, seed, begin, forget, fold, records, months, meta: () => read(K.meta, {}), waiting: () => waiting.length, DAY };
})();
