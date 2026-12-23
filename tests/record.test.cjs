/* The study record: storing events once, moving older progress, question states, statistics, XP, levels, the streak and its
   shields, achievements, goals and missions. Run from the repository root with Node. */
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict'), src = [fs.readFileSync('fc-core.js', 'utf8'), fs.readFileSync('pg-core.js', 'utf8')];
const D0 = 20440;
function device(seed, tz) {
  const mem = new Map(Object.entries(seed || {}).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)])), dev = { t: D0 * 864e5 + 432e5, tz: tz || 0, fail: null, left: Infinity };
  const localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => { if (dev.left-- <= 0) throw Error('died'); if (dev.fail && dev.fail(k, v)) throw Error('quota'); mem.set(k, String(v)); }, removeItem: k => { if (dev.left <= 0) throw Error('died'); mem.delete(k); }, key: i => [...mem.keys()][i], get length() { return mem.size; } };
  class D extends Date { constructor(...a) { a.length ? super(...a) : super(dev.t); } static now() { return dev.t; } getTimezoneOffset() { return dev.tz; } }
  dev.open = () => { const window = { dispatchEvent() { }, addEventListener() { } }; const box = vm.createContext({ window, localStorage, Date: D, Math, JSON, console, CustomEvent: class { }, Intl }); src.forEach(s => vm.runInContext(s, box)); dev.C = window.DQCore; dev.P = window.DQP; return dev.P; };
  dev.get = k => mem.has(k) ? JSON.parse(mem.get(k)) : null; dev.raw = k => mem.get(k); dev.mem = mem; dev.at = (d, h) => { dev.t = d * 864e5 + (h == null ? 12 : h) * 36e5 + dev.tz * 6e4; return dev; }; dev.open(); return dev;
}
const eq = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b, m), FX = JSON.parse(fs.readFileSync('tests/fixtures/record.json', 'utf8'));
let N = 0; const ans = (q, out, o) => Object.assign({ k: 'a', ses: 's' + (++N), q, ck: 'x/y', tp: 't1', md: 'go', out: out ? 1 : 0, secs: 20 }, o);
const fresh = seed => { const d = device(seed); return d; };

/* 1. question states, from the agreed fixture: Monday three times, then one a day */
{
  const d = fresh(), P = d.P, plan = FX.mastery.days, seen = [];
  plan.forEach((day, i) => { d.at(D0 + i); day.forEach(r => P.record([ans('q1', r === 'correct')])); seen.push(P.LEVELS[P.state().q.q1.l]); });
  eq(seen, FX.mastery.states);
  // three days with a miss between them do not master, and a correct answer after Struggling is Learning again
  const e = fresh(); [1, 0, 1, 1].forEach((r, i) => { e.at(D0 + i); e.P.record([ans('q', r)]); }); assert.equal(e.P.state().q.q.l, 2); e.at(D0 + 4); e.P.record([ans('q', 1)]); assert.equal(e.P.state().q.q.l, 3);
  const f = fresh(); f.P.record([ans('q', 0)]); assert.equal(f.P.state().q.q.l, 1); f.P.record([ans('q', 1)]); assert.equal(f.P.state().q.q.l, 2); f.P.record([ans('q', 0)]); assert.equal(f.P.state().q.q.l, 1);
  // time alone changes nothing; it only becomes due again
  e.at(D0 + 200); assert.equal(e.P.state().q.q.l, 3); assert.equal(e.P.tired(e.P.state().q.q, D0 + 200), true); assert.equal(e.P.tired(e.P.state().q.q, D0 + 10), false);
}
/* 2. mastery and coverage, and Smart Practice */
{
  const { P } = fresh(), F = FX.bank, st = { q: {} }, ids = []; [['m', 3, F.masteredDue], ['l', 2, F.learning], ['s', 1, F.struggling], ['u', 0, F.unseen]].forEach(([p, l, n]) => { for (let i = 0; i < n; i++) { ids.push(p + i); if (l) st.q[p + i] = Object.assign(P.blank(), { l, d: 1, n: 1 }); } });
  const c = P.cover(ids, st); assert.equal(c.coverage, F.coverage); assert.equal(c.mastery, F.mastery); eq(c.by, [200, 150, 250, 400]);
  const s = P.smart(ids, 20, st, 1000); eq(s.counts, F.smart); assert.equal(new Set(s.ids).size, 20); eq(['s', 'l', 'u', 'm'].map(p => s.ids.filter(x => x[0] === p).length), F.smart);
  assert.equal(P.smart(['u1', 'u2', 'u2', 'u3'], 20, st, 1000).ids.length, 3); assert.equal(P.smart([], 20, st, 1000).ids.length, 0); // sparse and empty
  const few = P.smart(ids.filter(x => x[0] !== 's' || +x.slice(1) < 2), 20, st, 1000); assert.equal(few.ids.length, 20); eq(few.counts, [2, 12, 4, 2]); assert.equal(new Set(few.ids).size, 20);
  const notDue = P.smart(ids, 20, st, 5); eq(notDue.counts, [10, 6, 4, 0]); // mastered and not due again are left alone
  const none = P.cover([], st); assert.equal(none.mastery, null); assert.equal(none.coverage, null);
}
/* 3. XP: exact table, replay, repeats on one day, copies, mastery once for life, nothing for checks */
{
  const d = fresh(), P = d.P, F = FX.xp, l = []; for (let i = 0; i < F.correct; i++) l.push(ans('r' + i, 1, { ses: 'A' })); for (let i = 0; i < F.wrong; i++) l.push(ans('w' + i, 0, { ses: 'A' }));
  P.record(l); assert.equal(P.state().xp, F.xp); assert.equal(P.record(l).length, 0); assert.equal(P.state().xp, F.xp); d.open(); d.P.record(l); assert.equal(d.P.state().xp, F.xp); assert.equal(d.P.streakNow().now, 1); eq(d.P.state().ses.A, { correct: [8, 24], genuineIncorrect: [2, 2] });
  const e = fresh(); e.P.record([ans('a', 1), ans('a', 1), ans('a', 1)]); assert.equal(e.P.state().xp, 4); e.P.record([ans('b', 0), ans('b', 0)]); assert.equal(e.P.state().xp, 5); e.at(D0 + 1); e.P.record([ans('a', 1)]); assert.equal(e.P.state().xp, 8);
  e.P.record([ans('copy', 1, { cq: 'a' })]); assert.equal(e.P.state().xp, 9); assert.ok(!e.P.state().q.copy); // a copy is the same question again
  e.at(D0 + 2); e.P.record([ans('a', 1)]); assert.equal(e.P.state().xp, 17); assert.equal(e.P.state().by.firstMastery[1], 5); // 3 and 5 for the first mastery
  e.at(D0 + 3); e.P.record([ans('a', 0)]); [4, 5, 6].forEach(k => { e.at(D0 + k); e.P.record([ans('a', 1)]); }); assert.equal(e.P.state().q.a.l, 3); assert.equal(e.P.state().by.firstMastery[0], 1);
  const f = fresh(); f.P.record([ans('c', 1, { fl: f.P.FLAGS.PLAIN, md: 'check' })]); assert.equal(f.P.state().xp, 0); assert.ok(!f.P.state().q.c); assert.equal(f.P.state().days[D0].uq, 1);
}
/* 4. other awards, each once */
{
  const d = fresh(), P = d.P, F = P.FLAGS, xp = () => P.state().xp; let was = 0; const got = (l, n, m) => { P.record(l); assert.equal(xp() - was, n, m); was = xp(); };
  got([{ k: 'b', md: 'read', q: 'ch1', ck: 'x', ses: 'k1' }], 10); got([{ k: 'b', md: 'read', q: 'ch1', ck: 'x', ses: 'k2' }], 0, 'the same chapter again today'); got([{ k: 'b', md: 'sum', q: 'ch2', ck: 'x', ses: 'k3' }], 5);
  got([{ k: 's', q: 'st1', ck: 'x', ses: 'p1', x: [2, 3] }], 3); got([{ k: 's', q: 'st1', ck: 'x', ses: 'p2', x: [3, 3] }], 0); got([{ k: 'g', q: 'l1', ses: 'g1', x: [8, 6] }], 10); got([{ k: 'g', q: 'l1', ses: 'g2', x: [8, 8] }], 0);
  got([{ k: 'm', q: 'seed', md: 'qb', ses: 'e1', x: [10, 20, 9, 20] }], 0, 'less than half answered'); got([{ k: 'm', q: 'seed', md: 'qb', ses: 'e2', x: [10, 20, 20, 20] }], 20); got([{ k: 'm', q: 'seed', md: 'qb', ses: 'e3', x: [20, 20, 20, 20] }], 0, 'the same questions again');
  got([{ k: 'v', ses: 'v1', q: 'm1', md: 'ranked', out: 1 }], 0, 'an Arena win that no server confirmed'); assert.equal(P.agents().nox.on, false);
  const card = (i, o) => Object.assign({ k: 'c', ses: 'f1', q: 'c' + i, n: i, out: 3 }, o); got(Array.from({ length: 13 }, (_, i) => card(i)), 0); assert.equal(P.state().rev, 13); d.at(D0 + 1); got(Array.from({ length: 6 }, (_, i) => card(i, { ses: 'f2' })), 0); got([card(50, { ses: 'f3' })], 15, 'carried over to the twentieth'); got([card(50, { ses: 'f4' })], 0, 'the same card again today'); assert.equal(P.state().rev, 0);
  got([card(60, { ses: 'f5', fl: F.LOCK | F.APPROVED })], 3); got([card(60, { ses: 'f6', n: 61, fl: F.LOCK | F.APPROVED })], 0); got([card(61, { ses: 'f5', fl: F.LOCK })], 0, 'a card nobody approved');
}
/* 5. Arena: matches count only when confirmed */
for (const x of FX.arena) { const { P } = fresh(), real = P.state().xp; const l = []; for (let i = 0; i < x.matches; i++) l.push({ k: 'v', ses: 'v', q: 'm' + i, out: i < x.wins ? 1 : 0, md: 'friendly', fl: P.FLAGS.VALID }); const st = P.replay(l); assert.equal(P.agents(st).nox.on, x.nox); assert.equal(st.xp, x.awards); assert.equal(P.state().xp, real); }
/* 6. levels */
{
  const { P } = fresh(), at = x => { const l = P.level(x); return [l.level, l.into, l.need, l.title]; }; eq(at(0), [1, 0, 100, 'Scholar']); eq(at(99), [1, 99, 100, 'Scholar']); eq(at(100), [2, 0, 125, 'Scholar']); eq(at(224), [2, 124, 125, 'Scholar']); eq(at(225), [3, 0, 150, 'Scholar']);
  let all = 0; for (let l = 1; l < 50; l++) all += P.stepFrom(l); assert.equal(P.level(all - 1).level, 49); assert.equal(P.level(all).level, 50); eq([P.level(all + 9e6).level, P.level(all + 9e6).xp, P.level(all).title], [50, all + 9e6, 'Legend']); assert.equal(P.level(all - 1).title, 'Legend'); let six = 0; for (let l = 1; l < 6; l++) six += P.stepFrom(l); assert.equal(P.level(six - 1).title, 'Scholar'); assert.equal(P.level(six).title, 'Explorer');
}
/* 7. the streak and its shields */
{
  const { P } = fresh(), F = FX.shield, day = () => ({ uq: 10, c: 0, s: 0, g: 0, b: 0 }), days = {}; for (let i = 0; i < F.days; i++) days[1000 + i] = day();
  const at = k => P.streak(days, 1000 + F.days - 1 + k); assert.equal(at(0).shields, 2); eq([1, 2, 3].map(k => at(k + 1).shields), F.shields); eq([1, 2, 3].map(k => at(k + 1).now), F.streak); assert.equal(at(4).best, 14); eq(at(3).saved, [1014, 1015]); assert.equal(at(1).shields, 2, 'today is not over');
  days[1014] = day(); assert.equal(at(3).shields, 1, 'work from the first missed day arrived late'); assert.equal(at(3).now, 15); assert.equal(at(4).now, 15); // and the streak it broke is whole again
  const one = D => P.qualifies(Object.assign({ uq: 0, c: 0, s: 0, g: 0, b: 0 }, D), 1000); eq([{ uq: 9 }, { uq: 10 }, { c: 4 }, { c: 5 }, { c: 2, small: 1 }, { b: 1 }, { g: 1 }, { s: 4 }, { s: 5 }, { goal: 1, secs: 9999 }, { k: 1 }].map(one), [false, true, false, true, true, true, true, false, true, false, false]);
  const more = {}; for (let i = 0; i < 40; i++) more[i + 10] = day(); assert.equal(P.streak(more, 49).shields, 2); assert.equal(P.streak(more, 49).earned, 5); assert.ok(P.streak(more, 49).reach[30] === 39); assert.equal(P.streak({}, 5).now, 0);
}
/* 8. midnight, time zones and events that arrive late or twice */
{
  const d = device(null, -330), P = d.P; d.at(D0, 23.99); P.record([ans('a', 1)]); d.at(D0 + 1, 0.01); P.record([ans('a', 1)]); assert.equal(P.state().q.a.ds.length, 2); eq(Object.keys(P.state().days), [String(D0), String(D0 + 1)]);
  d.tz = 480; d.P.record([ans('a', 1, { t: d.t + 36e5 })]); assert.equal(P.state().q.a.ds.length, 2, 'moving to another time zone does not add a day: each answer keeps its own'); d.open(); assert.equal(d.P.state().q.a.ds.length, 2);
  const e = fresh(), Q = e.P; e.at(D0 + 5); const late = Array.from({ length: 10 }, (_, i) => ans('l' + i, 1, { ses: 'late', t: (D0 + 3) * 864e5 + 432e5 + i * 1000 })), now = Array.from({ length: 10 }, (_, i) => ans('n' + i, 1, { ses: 'now' })), first = Array.from({ length: 10 }, (_, i) => ans('f' + i, 0, { ses: 'first', t: (D0 + 4) * 864e5 + 432e5 + i * 1000 })); Q.record(now); Q.record(first); assert.equal(Q.streakNow().now, 2); Q.record(late); assert.equal(Q.streakNow().now, 3);
  const xp = Q.state().xp, raw = JSON.stringify([...e.mem]); Q.record(late); Q.record(now.concat(first)); assert.equal(Q.state().xp, xp); assert.equal(JSON.stringify([...e.mem]), raw, 'a second sync writes nothing');
  const all = Q.events().slice(), mixed = Q.replay(all.slice().reverse()); assert.equal(mixed.xp, xp); eq(mixed.days, JSON.parse(JSON.stringify(Q.state().days)));
}
/* 9. writing: an interrupted phone, a full phone */
{
  const l = Array.from({ length: 10 }, (_, i) => ans('z' + i, 1, { ses: 'Z' }));
  for (let n = 0; n < 6; n++) { const d = fresh(); d.left = n; let kept; try { kept = d.P.record(l, { 'dq.days': { [D0]: 10 } }); } catch (x) { } d.left = Infinity; d.open(); const got = d.P.state().n, days = d.get('dq.days'); assert.ok((got === 10 && days[D0] === 10) || (got === 0 && !days), 'died after ' + n + ' writes: ' + got); d.P.record(l, { 'dq.days': { [D0]: 10 } }); assert.equal(d.P.state().xp, 30); }
  const d = fresh(); d.fail = k => k.startsWith('dq.ev.') || k === 'dq.fcjournal' && false; const r = d.P.record(l, { 'dq.days': { [D0]: 10 } }); eq(r, []); assert.equal(d.get('dq.days')[D0], 10, 'the older records are still written'); assert.equal(d.P.waiting(), 10); d.fail = null; d.P.record([ans('later', 1)]); assert.equal(d.P.state().n, 11); assert.equal(d.P.waiting(), 0);
}
/* 10. starting on a device that already has progress */
{
  const at = d => d * 864e5 + 432e5, seed = { 'dq.rec.x/y': { a: { n: 1, c: 1, ok: 1, at: at(D0 - 9), ev: ['s1'] }, b: { n: 3, c: 1, ok: 0, at: at(D0 - 2), due: D0 - 1, ev: ['s1'] }, c: { n: 4, c: 4, ok: 1, at: at(D0 - 30) } }, 'dq.days': { [D0 - 1]: 6, [D0 - 2]: 5, [D0 - 3]: 2 }, 'dq.carddays': { [D0 - 3]: 5 },
    'dq.att.s1': { id: 's1', courseKey: 'x/y', res: { a: 1, b: 0 }, qids: ['a', 'b'], ended: at(D0 - 9), elapsed: 60, settings: { marking: 'go' } }, 'dq.hist.x/y': [{ id: 's1' }] };
  const d = fresh(seed), P = d.P, st = P.state(); Object.keys(seed).forEach(k => eq(d.get(k), JSON.parse(JSON.stringify(seed[k])), k + ' is untouched'));
  assert.equal(st.xp, 0, 'nothing is awarded for the past'); eq(['a', 'b', 'c'].map(k => st.q[k].l), [2, 1, 2]); assert.equal(st.q.b.n, 3); assert.equal(P.streakNow().now, 3, 'study days of before stay'); assert.equal(P.streakNow().shields, 0);
  const s = P.stats(D0 - 30, D0); assert.equal(s.n, 2); assert.equal(s.fn, 1, 'b was answered before, so only a is known to be a first attempt'); assert.equal(s.ok, 1);
  const snap = JSON.stringify([...d.mem]); d.open(); assert.equal(JSON.stringify([...d.mem]), snap, 'opening again changes nothing');
  for (let n = 0; n < 6; n++) { const e = device(); Object.entries(seed).forEach(([k, v]) => e.mem.set(k, JSON.stringify(v))); [...e.mem.keys()].filter(k => /^dq\.(pg|ev)/.test(k)).forEach(k => e.mem.delete(k)); e.left = n; try { e.open(); } catch (x) { } e.left = Infinity; e.open(); assert.equal(e.P.state().q.b.l, 1, 'died after ' + n); assert.equal(e.P.stats(0, D0).n, 2); }
  P.record([ans('a', 1)]); assert.equal(P.state().xp, 3); P.forget(); assert.equal([...d.mem.keys()].filter(k => /^dq\.(pg|ev)/.test(k)).length, 0); Object.keys(seed).forEach(k => assert.ok(d.get(k))); d.open(); assert.equal(d.P.state().q.b.l, 1);
}
/* 11. periods, first attempts, time and unanswered */
{
  const d = fresh(), P = d.P; [[D0 - 40, 0], [D0 - 20, 0], [D0 - 3, 1], [D0, 1]].forEach(([x, r]) => { d.at(x); P.record([ans('p', r, { secs: 30 }), ans('q' + x, 1, { secs: 0 })]); }); d.at(D0); const n = id => { const [a, b] = P.span(id, D0, [D0 - 25, D0 + 60]); return P.stats(a, b).n; };
  eq(['today', 'week', 'month', 'sem', 'all'].map(n), [2, 4, 6, 6, 8]); const s = P.stats(...P.span('all', D0)); eq([s.n, s.ok, s.fn, s.fok, s.timed, s.secs], [8, 6, 5, 4, 4, 120]); assert.equal(P.stats(0, D0, { ck: 'no' }).n, 0); eq(P.span('week', D0), [D0 - 6, D0]);
}
/* 12. goals and a mission: once a day, only when reached, undone with the answer that reached them */
{
  const d = fresh({ 'dq.goals': { on: 1, q: 3, c: 2, m: 0, days: [0, 1, 2, 3, 4, 5, 6] } }), P = d.P; P.record([ans('a', 1), ans('b', 1)]); assert.equal(P.state().days[D0].goal, 0); P.record([ans('b', 1)]); assert.equal(P.state().days[D0].goal, 0, 'the same question twice is one'); P.record([ans('c', 1)]); assert.equal(P.state().by.dailyGoal[1], 10); P.record([{ k: 'c', ses: 'f', q: '1', n: 1 }, { k: 'c', ses: 'f', q: '2', n: 2 }]); assert.equal(P.state().by.dailyGoal[0], 1); assert.equal(P.streakNow().now, 0, 'a goal alone is not a study day');
  d.at(D0 + 1); P.record([{ k: 'c', ses: 'g', q: '1', n: 1 }]); P.record([{ k: 'c', ses: 'g', q: '2', n: 2 }]); assert.equal(P.state().by.dailyGoal[0], 2); const ch = {}; P.drop(['c:g:2'], ch); d.C.commit(ch); P.settle([]); assert.equal(P.state().by.dailyGoal[0], 1); P.record([{ k: 'c', ses: 'g', q: '3', n: 3 }]); assert.equal(P.state().by.dailyGoal[0], 2);
  const off = fresh({ 'dq.goals': { on: 1, q: 1, days: [(D0 + 5) % 7] } }); off.P.record([ans('a', 1)]); assert.ok(!off.P.state().days[D0].goal, 'not one of the chosen days');
  const m = fresh(); m.mem.set('dq.mission', JSON.stringify({ id: 'M1', kind: 'q', need: 2, ck: 'x/y', tp: 't1', at: m.t })); m.P.record([ans('a', 0), ans('other', 1, { tp: 't2' })]); assert.equal(m.P.missionNow().have, 1); assert.ok(!m.P.state().by.mission); m.P.record([ans('b', 0)]); assert.equal(m.P.state().by.mission[1], 20); assert.ok(m.get('dq.mission').done); m.P.record([ans('c', 0)]); assert.equal(m.P.state().by.mission[0], 1);
}
/* 13. a long history is folded without changing any number */
{
  const d = fresh(), P = d.P, l = []; for (let i = 0; i < 900; i++) l.push(ans('q' + (i % 260), i % 3 ? 1 : 0, { ses: 'S' + i, t: (D0 - 90 + Math.floor(i / 10)) * 864e5 + 3e7 + (i % 10) * 60000, tp: 't' + (i % 7) })); P.record(l); const a = [P.state(), P.stats(0, D0), P.streakNow(), P.stats(D0 - 29, D0)].map(x => JSON.parse(JSON.stringify(x)));
  assert.equal(P.fold(500, 200), true); d.open(); const Q = d.P, b = [Q.state(), Q.stats(0, D0), Q.streakNow(), Q.stats(D0 - 29, D0)].map(x => JSON.parse(JSON.stringify(x))); assert.ok(Q.events().length < 500); ['q', 'days', 'xp', 'by', 'hits', 'mast', 'best', 'topics'].forEach(k => eq(b[0][k], a[0][k], k)); [1, 3].forEach(i => ['n', 'ok', 'fn', 'fok', 'secs', 'by', 'daily'].forEach(k => eq(b[i][k], a[i][k], k))); eq(b[2], a[2]);
  const xp = Q.state().xp; Q.record(l); assert.equal(Q.state().xp, xp, 'folded events are not counted again');
}
/* 14. achievements */
{
  const d = fresh(), P = d.P, A = id => P.achievements().find(a => a.id === id); for (let i = 0; i < 7; i++) { d.at(D0 + i); P.record(Array.from({ length: 10 }, (_, k) => ans('d' + i + k, 1, { tp: 't' + k }))); } assert.ok(A('streak-7').at); assert.equal(A('streak-30').have, 7); assert.ok(A('flawless').at); assert.equal(A('explorer').have, 10); assert.equal(A('mastery-100').at, 0); assert.ok(P.ACH.filter(a => a.off).length === 3);
  d.at(D0 + 30); assert.ok(A('streak-7').at, 'kept after the streak ends'); const ids = P.ACH.map(a => a.id); assert.equal(new Set(ids).size, ids.length);
}
/* 15. size and speed: a heavy half year */
{
  const d = fresh(), P = d.P, l = []; for (let i = 0; i < 15000; i++) l.push(ans('dq-phys-' + (i % 5000), i % 4 ? 1 : 0, { ses: 'at-mhq' + Math.floor(i / 20), t: (D0 - 100 + Math.floor(i / 150)) * 864e5 + 3e7 + (i % 150) * 60000, tp: 'topic-' + (i % 80) })); P.record(l); let size = 0; d.mem.forEach((v, k) => { if (/^dq\.(ev|pg)/.test(k)) size += v.length; }); d.open(); let t = process.hrtime.bigint(); d.P.state(); const full = Number(process.hrtime.bigint() - t) / 1e6; t = process.hrtime.bigint(); d.P.record([ans('one', 1)]); d.P.state(); const one = Number(process.hrtime.bigint() - t) / 1e6;
  assert.ok(size < 11e5, 'size ' + size); console.log('15,000 events: ' + Math.round(size / 1024) + ' KB, opened in ' + Math.round(full) + ' ms, one more in ' + Math.round(one) + ' ms');
}
console.log('record: all passed');
