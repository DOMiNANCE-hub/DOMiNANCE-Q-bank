/* Flashcard rules with a clock of their own: moving old records, the schedule, Locked In, rounds, Undo, study days,
   marking, rich text and sharing. Run from the repository root with Node. */
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict'), src = fs.readFileSync('fc-core.js', 'utf8');
function device(seed) {
  const mem = new Map(Object.entries(seed || {}).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)])), dev = { day: 20000, fail: null, left: Infinity };
  const localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => { if (dev.left-- <= 0) throw Error('died'); if (dev.fail && dev.fail(k, v)) throw Error('quota'); mem.set(k, String(v)); }, removeItem: k => { if (dev.left <= 0) throw Error('died'); mem.delete(k); }, key: i => [...mem.keys()][i], get length() { return mem.size; } };
  class D extends Date { constructor(...a) { a.length ? super(...a) : super(dev.day * 864e5 + 432e5); } static now() { return dev.day * 864e5 + 432e5; } getTimezoneOffset() { return 0; } }
  dev.open = () => { const window = {}; vm.runInNewContext(src, { window, localStorage, Date: D, Math, JSON, console }); dev.C = window.DQCore; return dev.C; };
  dev.get = k => mem.has(k) ? JSON.parse(mem.get(k)) : null; dev.raw = k => mem.get(k); dev.mem = mem; dev.open(); return dev;
}
const eq = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b, m);
const deck = (n, more) => { const x = { decks: [{ id: 'd1', title: 'One', at: 1 }], cards: {} }; for (let i = 0; i < n; i++) x.cards['c' + i] = Object.assign({ d: 'd1', f: 'Q' + i, b: 'answer number ' + i + ' is long enough to judge alone' }, more ? more(i) : {}); return x; };

/* ---- 1. moving an earlier version's records ---- */
{
  const old = { a: { s: 3, due: 20005, d: 19989, h: 'nanma', v: [19980] }, b: { s: 4, due: 19999, d: 19964, h: 'nnnnn', v: [19900, 19910, 19964] }, c: { s: 0, due: 20001, d: 20000, h: 'mm', v: [] }, bad: { s: 'x', h: null }, none: null };
  const dev = device({ 'dq.cardrec': old, 'dq.cards': deck(2) }), C = dev.C, r = dev.get('dq.cardrec');
  assert.equal(r.a.h, 'npnmp'); assert.equal(r.a.s, 3); assert.equal(r.a.due, 20005); assert.equal(C.statusOf(r.a), 1); assert.equal(C.GAPS[r.a.s], 14); assert.equal(C.GAPS[r.b.s], 30);
  assert.equal(C.statusOf(r.b), 3); assert.equal(r.b.lk, 19964); eq(r.b.v, [19900, 19910, 19964]); assert.equal(C.statusOf(r.c), 2); assert.equal(r.bad.due, 20000); assert.ok(!('none' in r));
  eq(dev.get('dq.cardrec.v1'), JSON.parse(JSON.stringify(old))); assert.equal(dev.get('dq.cardver'), 2);
  const same = dev.raw('dq.cardrec'); dev.open(); assert.equal(dev.raw('dq.cardrec'), same); // opening again changes nothing
  for (let n = 0; n < 7; n++) { // the phone dies after each write in turn; the next start finishes the move
    const e = device({ 'dq.cards': deck(2) }); e.mem.set('dq.cardrec', JSON.stringify(old)); e.left = n; try { e.open(); } catch (x) { } e.left = Infinity; e.open(); assert.equal(e.raw('dq.cardrec'), same, 'died after ' + n); assert.equal(e.get('dq.fcjournal'), null); eq(e.get('dq.cardrec.v1'), JSON.parse(JSON.stringify(old)));
  }
  const guest = device(); assert.equal(guest.mem.size, 0); assert.equal(guest.C.dueCount(), 0); assert.equal(guest.C.begin({ mode: 'learn' }), null);
  assert.equal(device({ 'dq.cardrec': '{broken', 'dq.cards': '{broken' }).C.dueCount(), 0);
}
/* ---- 5. the schedule ---- */
{
  const { grade, statusOf, counts } = device().C, go = (r, plan) => plan.reduce((x, [d, m, v]) => grade(x, m, d, v), r);
  let r = grade(null, 'n', 0, false); assert.equal(r.due, 1); for (const m of 'mpsn') assert.equal(grade(null, m, 0).due, 1);
  r = grade(r, 'n', 1, true); assert.equal(r.due, 4); r = grade(r, 'n', 4, true); assert.equal(r.due, 11); assert.equal(statusOf(r), 1);
  r = grade(r, 'n', 11, true); assert.equal(statusOf(r), 3); assert.equal(r.lk, 11); assert.equal(r.due, 25);
  let x = grade(r, 'n', 25, true); assert.equal(x.due, 55); x = grade(x, 'n', 55, true); assert.equal(x.due, 100); x = grade(x, 'n', 100, true); assert.equal(x.due, 145); // 30, 45, 45
  // one failure, then a pass: Locked In stays and the gaps are built again
  x = grade(r, 'm', 25, true); assert.equal(statusOf(x), 3); assert.equal(x.due, 26); x = grade(x, 'n', 26, true); assert.equal(statusOf(x), 3); assert.equal(x.due, 29); assert.equal(x.vf, 0);
  x = grade(x, 'm', 29, true); assert.equal(statusOf(x), 3); // not in a row
  // two in a row: Tricky, and three new days are needed
  x = go(r, [[25, 'm', true], [26, 'm', true]]); assert.equal(statusOf(x), 2); eq(x.v, []); eq(x.was, [11]); x = go(x, [[27, 'n', true], [30, 'n', true]]); assert.equal(statusOf(x), 1); x = grade(x, 'n', 37, true); assert.equal(statusOf(x), 3); assert.equal(x.lk, 37);
  // a second answer on the same day, an early answer and self-ratings never add a checked day
  x = go(null, [[0, 'n'], [1, 'n', true], [1, 'n', true], [1, 'n', true]]); eq(x.v, [1]); assert.equal(x.due, 4); assert.equal(counts(x, 2), false); eq(grade(x, 'n', 2, true).v, [1]);
  x = go(null, [[0, 'n'], [1, 'n'], [4, 'n'], [11, 'n'], [25, 'n']]); assert.equal(statusOf(x), 1); eq(x.v, []); assert.equal(x.due, 55);
  // Struggled holds, Partly steps back one and returns tomorrow, Missed starts again
  x = go(null, [[0, 'n'], [1, 'n'], [4, 'n']]); assert.equal(grade(x, 's', 11).due, 18); assert.equal(grade(x, 'p', 11).due, 12); assert.equal(grade(x, 'p', 11).s, 1); assert.equal(grade(x, 'm', 11).s, 0); assert.equal(grade(null, 's', 0).due, 1); assert.equal(grade(x, 'n', 20).due, 34); // late: from the day it is done
  // unmastered: two misses in three reviews make it tricky and clear the checked days
  x = go(null, [[0, 'n'], [1, 'n', true], [4, 'm', true], [5, 'm', true]]); assert.equal(statusOf(x), 2); eq(x.v, []);
}
{ // Review Tomorrow
  const dev = device({ 'dq.cards': deck(1), 'dq.cardrec': { c0: { s: 3, due: 20010, d: 19996, h: 'nnn', v: [1, 2, 3], lk: 3 } }, 'dq.cardver': 2 }), C = dev.C; assert.equal(C.bringForward('c0'), true); let r = dev.get('dq.cardrec').c0; assert.equal(r.due, 20001); assert.equal(C.statusOf(r), 3); assert.equal(C.bringForward('c0'), false); // never later
  assert.equal(C.grade(r, 'n', 20001, true).due, 20010); eq(C.grade(Object.assign({}, r, { lk: 0, v: [1] }), 'n', 20001, true).v, [1]); assert.equal(C.grade(r, 'm', 20001, true).due, 20002); assert.equal(C.grade(r, 'n', 20011, true).due, 20041);
}
/* ---- 3. rounds ---- */
const learnAll = (dev, C, mark) => { let run = C.current(), guard = 0; const order = []; while (run.stage === 'card') { assert.ok(++guard < 500, 'endless'); order.push(run.cur.id); const a = C.answer(run, mark(run.cur.id, order), false); assert.ok(!a.error, a.error); run = a.run; } return order; };
for (const n of [1, 19, 20, 21, 100]) {
  const dev = device({ 'dq.cards': deck(n) }), C = dev.C; assert.equal(C.dueCount(), 0); assert.equal(C.freshCount(), n); C.begin({ mode: 'learn' }); let left = n, rounds = 0;
  while (left) { const o = learnAll(dev, C, () => 'n'), k = Math.min(20, left); assert.equal(o.length, k); left -= k; rounds++; assert.equal(C.freshCount(), left); assert.equal(C.current().stage, 'round'); if (left) C.nextRound(C.mine()); }
  assert.equal(rounds, Math.ceil(n / 20)); const run = C.nextRound(C.mine()); assert.equal(run.stage, 'round'); const s = C.finish(C.mine()); assert.equal(s.intro, n); assert.equal(s.total, n); assert.equal(s.tomorrow, n); assert.equal(C.current(), null);
}
for (let turn = 0; turn < 60; turn++) { // miss an early one, half remember a later one, miss the twentieth
  const dev = device({ 'dq.cards': deck(45) }), C = dev.C; C.begin({ mode: 'learn', order: 'mixed' }); const fresh = [];
  const o = learnAll(dev, C, id => { if (!fresh.includes(id)) fresh.push(id); const k = fresh.indexOf(id); return k === 1 ? 'm' : k === 4 ? 'p' : k === 19 ? 'm' : 'n'; });
  assert.equal(new Set(o).size, 20); assert.equal(o[o.length - 1], fresh[19]); const at = o.map((id, i) => id === fresh[1] ? i : -1).filter(i => i >= 0); assert.ok(at.length > 1 && at.length <= 3); at.slice(1).forEach((x, i) => { const g = x - at[i] - 1; assert.ok(g >= 3 && g <= 5, 'missed after ' + g); });
  const pa = o.map((id, i) => id === fresh[4] ? i : -1).filter(i => i >= 0); if (pa.length > 1) assert.ok(pa[1] - pa[0] - 1 >= 8 && pa[1] - pa[0] - 1 <= 13);
  const run = C.mine(); assert.ok(run.again.some(a => a.id === fresh[19])); assert.equal(run.intro, 20); assert.ok(C.hardOf(run).includes(fresh[19])); assert.equal(dev.get('dq.cardrec')[fresh[19]].due, 20001);
  const next = C.nextRound(run); assert.equal(next.round, 2); const o2 = learnAll(dev, C, () => 'n'); { const i = o2.indexOf(fresh[19]); assert.ok(i >= 3 && i <= 7, 'came back at ' + i); } // carried on with its remaining gap (another repeat may go first)
  assert.equal(new Set(o2).size - o2.filter(id => fresh.includes(id)).length, 20); assert.equal(C.mine().intro, 40);
}
{ // Smart Review 30, catch-up 20, and nothing left unanswered is marked done
  const due = n => { const rec = {}; for (let i = 0; i < n; i++) rec['c' + i] = { s: i % 4, due: 20000 - i % 9, d: 19990, h: i === 7 ? 'mm' : 'n', v: [] }; return device({ 'dq.cards': deck(n + 5), 'dq.cardrec': rec, 'dq.cardver': 2 }); };
  for (const [n, size] of [[1, 1], [30, 30], [31, 20], [80, 20]]) { const dev = due(n), C = dev.C, run = C.begin({ mode: 'review' }); assert.equal(run.rn, size); assert.equal(!!run.catchup, n > 30); if (n > 7) assert.equal(run.cur.id, 'c7'); const first = learnAll(dev, C, () => 'n'); assert.equal(first.length, size); assert.equal(C.dueCount(), n - size); if (n === 80) { const s = C.nextRound(C.mine()); assert.equal(s.rn, 20); C.answer(s, 'n', false); C.finish(C.mine()); assert.equal(C.dueCount(), 59); } }
  const dev = due(1), C = dev.C; C.begin({ mode: 'review' }); assert.equal(learnAll(dev, C, () => 'm').length, 3); assert.equal(C.mine().stage, 'round'); assert.equal(dev.get('dq.cardrec').c0.h, 'nm'); // one card missed again and again: three looks, one miss
  // every tricky card first, then the latest for its gap
  const d2 = device({ 'dq.cards': deck(3), 'dq.cardver': 2, 'dq.cardrec': { c0: { s: 4, due: 19997, d: 1, h: 'n', v: [] }, c1: { s: 0, due: 19998, d: 1, h: 'n', v: [] }, c2: { s: 4, due: 20000, d: 1, h: 'mm', v: [] } } }); eq(d2.C.poolFor({ mode: 'review', scope: { all: 1 } }), ['c2', 'c1', 'c0']);
}
{ // Free Practice: forwards, backwards, no change to any record
  const dev = device({ 'dq.cards': deck(120) }), C = dev.C, run = C.begin({ mode: 'free' }); assert.equal(run.list.length, 120); let r = C.answer(run, 'm').run; assert.equal(r.pos, 1); r = C.jump(r, -1); assert.equal(r.pos, 0); assert.equal(dev.get('dq.cardrec'), null); assert.equal(dev.get('dq.carddays')[20000], 1); assert.equal(C.jump(r, -1).pos, 0);
}
/* ---- 4. Undo, a dead phone and a second tab ---- */
{
  const dev = device({ 'dq.cards': deck(8) }), C = dev.C; C.begin({ mode: 'learn' }); C.answer(C.mine(), 'n'); C.flip(C.mine(), true); const keys = ['dq.cardrec', 'dq.carddays', 'dq.fcday', 'dq.fcdays', 'dq.fchist', 'dq.nova'], before = keys.map(k => dev.raw(k)), run0 = C.mine();
  C.answer(C.mine(), 'm'); assert.ok(C.canUndo(C.current())); const back = C.undo(C.mine()); eq(keys.map(k => JSON.parse(dev.raw(k) || 'null')), before.map(k => JSON.parse(k || 'null'))); eq(Object.assign({}, back, { secs: 0, tick: 0 }), Object.assign(JSON.parse(JSON.stringify(run0)), { secs: 0, tick: 0 })); assert.equal(C.canUndo(C.current()), false);
  const total = 14; for (let n = 0; n < total; n++) { // power lost after each write of one answer: afterwards it counts once or not at all
    const e = device({ 'dq.cards': deck(8) }); e.C.begin({ mode: 'learn' }); const id = e.C.mine().cur.id; e.left = n; try { e.C.answer(e.C.mine(), 'm'); } catch (x) { } e.left = Infinity; e.open(); const r = (e.get('dq.cardrec') || {})[id], run = e.C.mine();
    if (r) { assert.equal(r.n, 1); assert.equal(run.n, 1); assert.equal(run.again.length, 1); assert.equal(e.get('dq.carddays')[20000], 1); } else { assert.equal(run.n, 0); assert.equal(run.cur.id, id); assert.equal(e.get('dq.carddays'), null); }
  }
  const e = device({ 'dq.cards': deck(8) }); e.C.begin({ mode: 'learn' }); const stale = e.C.mine(); e.C.answer(e.C.mine(), 'n'); assert.equal(e.C.answer(stale, 'n').error, 'moved'); // the same answer from an old copy
  const f = device({ 'dq.cards': deck(8) }); f.C.begin({ mode: 'learn' }); f.fail = k => k === 'dq.fcrun'; assert.equal(f.C.answer(f.C.mine(), 'n').error, 'full'); f.fail = null; assert.equal(f.get('dq.cardrec'), null); assert.equal(f.C.mine().n, 0);
}
{ // a card seen three times is one card in the totals; the first and the last answer are kept apart
  const dev = device({ 'dq.cards': deck(12) }), C = dev.C; C.begin({ mode: 'learn' }); let hard = ''; const o = learnAll(dev, C, (id, l) => { if (!hard) hard = id; return id === hard && l.filter(x => x === id).length < 3 ? 'm' : 'n'; }); assert.ok(o.filter(x => x === hard).length >= 2); const s = C.finish(C.mine()); assert.equal(s.total, 12); assert.equal(s.improved, o.filter(x => x === hard).length === 3 ? 1 : 0); assert.equal(s.answers, o.length); assert.equal(s.self.n + s.self.m, 12);
}
/* ---- checks, credit and NOVA ---- */
{
  const dev = device({ 'dq.cards': { decks: [{ id: 'd1', title: 'x' }], cards: { a: { d: 'd1', f: 'Valve?', b: 'Mitral valve' } } } }), C = dev.C, day = (d, m) => { dev.day = d; C.begin({ mode: d === 20000 ? 'learn' : 'review' }); const run = C.mine(), k = run.cur.check; const a = C.answer(run, m, !!k); let r = a.run; if (k) r = C.carryOn(r).run; while (r.stage === 'card') { a.again = 1; r = C.answer(r, 'n', false).run; } C.finish(r); return k; };
  assert.equal(day(20000, 'n'), ''); assert.equal(day(20001, 'n'), 'typed'); day(20004, 'n'); day(20011, 'n'); let r = dev.get('dq.cardrec').a; assert.equal(C.statusOf(r), 3); assert.equal(r.due, 20025); assert.equal(C.dueCount(), 0); dev.day = 20025; assert.equal(C.dueCount(), 1); assert.equal(dev.get('dq.fccredit').n, 1); assert.equal(dev.get('dq.events').length, 1); assert.equal(dev.get('dq.events')[0].approved, false);
  // start again, and a copy of the same card: Locked In again, but no second credit
  C.reset(['a']); assert.equal(C.freshCount(), 1); const x = C.load(); x.cards.copy = { d: 'd1', f: 'valve', b: 'The mitral valve' }; C.commit({ 'dq.cards': x });
  for (const d of [20030, 20031, 20034, 20041]) { dev.day = d; for (;;) { const run = C.begin({ mode: d === 20030 ? 'learn' : 'review' }); if (!run) break; let q = run; while (q.stage === 'card') { const k = !!q.cur.check; q = C.answer(q, 'n', k).run; if (k) q = C.carryOn(q).run; } C.finish(q); } }
  assert.equal(C.lockedCount(), 2); assert.equal(dev.get('dq.fccredit').n, 1); assert.equal(dev.get('dq.events').length, 1);
}
{ // seven flashcard days in a row, or twenty cards; once unlocked it stays
  const dev = device({ 'dq.cards': deck(60) }), C = dev.C; let got = null; for (let d = 0; d < 7; d++) { dev.day = 20000 + d; assert.equal(dev.get('dq.nova'), null, 'day ' + d); C.begin({ mode: 'free' }); for (let i = 0; i < 5; i++) got = C.answer(C.mine(), 'n').nova || got; C.finish(C.mine()); } assert.equal(dev.get('dq.nova').by, 'days'); assert.equal(got.by, 'days'); dev.day = 20050; assert.equal(C.cardStreak(), 0); assert.ok(dev.get('dq.nova'));
  const cards = deck(20, i => ({ b: 'Term ' + i })), rec = {}; for (let i = 0; i < 20; i++) rec['c' + i] = { s: 2, due: 20000, d: 19993, h: 'nnn', v: [19990, 19993], n: 3 }; const e = device({ 'dq.cards': cards, 'dq.cardrec': rec, 'dq.cardver': 2 }); e.C.begin({ mode: 'review' });
  for (let i = 0; i < 20; i++) { const a = e.C.answer(e.C.mine(), 'n', true); assert.equal(!!a.nova, i === 19); assert.ok(a.locked); e.C.carryOn(a.run); } assert.equal(e.get('dq.nova').by, 'cards');
}
/* ---- 9. study days ---- */
{
  const dev = device({ 'dq.cards': deck(5) }), C = dev.C, run = () => C.mine(); C.begin({ mode: 'free' }); for (let i = 0; i < 5; i++) { C.answer(run(), 'n'); C.jump(run(), -1); } assert.equal(dev.get('dq.fcdays')[20000], undefined); assert.equal(C.streaks(5).now, 0); for (let i = 0; i < 5; i++) C.answer(run(), 'n'); assert.equal(dev.get('dq.fcdays')[20000], 1); eq(C.streaks(5), { now: 1, best: 1 });
  dev.day = 20001; dev.open(); assert.equal(dev.C.cardStreak(), 1); assert.equal(dev.C.streaks(5).now, 1); dev.day = 20002; assert.equal(dev.C.streaks(5).now, 0);
  const t = device({ 'dq.cards': deck(3) }); t.C.begin({ mode: 'learn' }); for (let i = 0; i < 3; i++) { t.open(); t.C.answer(t.C.mine(), 'n'); assert.equal(!!(t.get('dq.fcdays') || {})[20000], i === 2); }
}
/* ---- 2. DOMiNANCE decks ---- */
{
  const rec = {}, x = deck(12); Object.keys(x.cards).forEach(id => { rec[id] = { s: 1, due: 20000, d: 19990, h: 'n', v: [] }; }); const dev = device({ 'dq.cards': x, 'dq.cardrec': rec, 'dq.cardver': 2 }), C = dev.C, ids = p => [...Array(100)].map((_, i) => p + i), core = { id: 'core1', title: 'Core', c: 'hb2/physiology' };
  C.setCurated('core1', ids('cur.a').map(id => ({ id, f: id, b: 'x' }))); C.activate(core, ids('cur.a')); C.activate(core, ids('cur.a')); assert.equal(C.dueCount(), 12); assert.equal(C.freshCount(), 100); assert.equal(C.deckIds('core1').length, 100);
  C.begin({ mode: 'learn', scope: { decks: ['core1'] } }); C.answer(C.mine(), 'n'); C.finish(C.mine()); const was = dev.raw('dq.cardrec'); C.deactivate('core1'); assert.equal(C.freshCount(), 0); assert.equal(C.dueCount(), 12); assert.equal(dev.raw('dq.cardrec'), was); C.activate(core); assert.equal(C.freshCount(), 99); assert.equal(C.tallyOf(C.deckIds('core1')).seen, 1);
  C.activate({ id: 'deep1', title: 'Deep', tier: 'deep' }, ids('cur.b').concat('cur.a0')); assert.equal(C.scopeIds({ decks: ['core1', 'deep1', 'core1'] }).length, 200);
  const mixed = C.poolFor({ mode: 'learn', order: 'mixed', scope: { decks: ['core1', 'deep1'] } }), by = C.poolFor({ mode: 'learn', order: 'deck', scope: { decks: ['deep1', 'core1'] } }); assert.equal(new Set(mixed).size, mixed.length); assert.notEqual(mixed[0][4], mixed[1][4]); assert.ok(by.slice(0, 99).every(id => id.startsWith('cur.b'))); C.setMeta(['c0'], { s: 1 }); assert.equal(C.dueCount(), 11); C.setMeta(['c0'], { s: 0 }); assert.equal(C.dueCount(), 12); assert.equal(dev.get('dq.cardmeta').c0, undefined);
}
{ // linked cards are kept apart while another card can go between them
  const dev = device({ 'dq.cards': deck(10, i => ({ n: 'n' + (i >> 1) })) }), C = dev.C; for (let k = 0; k < 40; k++) { const l = C.poolFor({ mode: 'free', order: k % 2 ? 'deck' : 'mixed', scope: { all: 1 } }); l.slice(1, 8).forEach((id, i) => assert.ok(C.card(id).n !== C.card(l[i]).n)); }
}
/* ---- 6. marking ---- */
{
  const { matches, markCheck, checkOf, blanksOf } = device().C, ok = (a, g, alt, ex) => assert.ok(matches(a, g, alt, ex), a + ' = ' + g), no = (a, g, alt, ex) => assert.ok(!matches(a, g, alt, ex), a + ' ≠ ' + g);
  ok('Mitral valve', ' the  mitral VALVE. '); ok('Mitral valve', 'bicuspid valve', ['Bicuspid valve']); no('Mitral valve', 'tricuspid valve'); no('Mitral valve', ''); no('Mitral valve', 'mitral'); ok('haemoglobin', 'Hemoglobin'); ok('Oedema', 'edema'); ok('co-transport', 'cotransport'); ok('Ca²⁺', 'Ca2+'); no('Ca2+', 'Ca2-'); no('1.5', '15'); ok('1,200', '1200'); ok('Fallot’s tetralogy', "Fallot's tetralogy"); no('-70 mV', '70 mV'); ok('−70 mV', '-70mV'); no('ileum', 'ilium');
  ok('Flexor carpi ulnaris', 'flexor carpi  ulnaris', [], 1); no('Flexor carpi ulnaris', 'flexor carpi ulnaris.', [], 1); no('Flexor carpi ulnaris', 'flexor capri ulnaris', [], 1); no('Haemorrhoidal', 'hemorrhoidal', [], 1);
  assert.equal(checkOf({ f: 'q', b: 'Left atrium' }).type, 'typed'); assert.equal(checkOf({ f: 'q', b: 'The pressure in the left atrium falls' }), null); assert.equal(checkOf({ f: 'q', b: 'Left atrium', ty: 0 }), null); assert.equal(checkOf({ o: ['x', 'y'], a: 1, b: 'y' }).type, 'choice');
  const long = { f: 'Explain', b: 'A very long answer that no machine should mark for the student', checks: [{ f: 'Which valve?', b: 'Mitral' }, { f: 'Which side?', o: ['Left', 'Right'], a: 0 }] }; assert.equal(checkOf(long, 0).q, 'Which valve?'); assert.equal(checkOf(long, 1).type, 'choice'); assert.equal(checkOf(Object.assign({}, long, { checks: null }), 0), null);
  const cz = { k: 'cloze', zh: 'The <span data-c="1">SA node</span> starts and the <span data-c="2">AV node</span> delays', p: [1, 2] }; eq(blanksOf(cz.zh, [2]), [{ n: 2, t: 'AV node' }]); const k = checkOf(cz); eq(k.a, ['SA node', 'AV node']); assert.ok(markCheck(k, ['sa node', 'AV Node'])); assert.ok(!markCheck(k, ['av node', 'sa node'])); const s = checkOf({ seq: ['a', 'b', 'c'] }); assert.ok(markCheck(s, [0, 1, 2])); assert.ok(!markCheck(s, [1, 0, 2]));
}
/* ---- rich text and sharing ---- */
{
  const dev = device(), { clean, plain, fromShare } = dev.C; const t = (a, b) => assert.equal(clean(a), b);
  t('<b>Bold</b> <i>x', '<b>Bold</b> <i>x</i>'); t('<script>alert(1)</script>hi<img src=x onerror=alert(1)>', 'hi'); t('<b onclick="x()">a</b><a href="javascript:x">l</a>', '<b>a</b>l'); t('5 < 6 & 7', '5 &lt; 6 &amp; 7'); t('<div>one</div><div>two</div>', 'one<br>two'); t('Ca<sup>2+</sup><u>x</u>', 'Ca<sup>2+</sup>x'); t('&lt;img src=x&gt;', '&lt;img src=x&gt;'); t('<span data-c="3" onmouseover=x>a</span><span style=x>b</span>', '<span data-c="3">a</span>b'); t('<scr<script>ipt>x', '&lt;scr'); t('</b><i><b>x</i>', '<i><b>x</b></i>'); assert.equal(clean(clean('<b>a &amp; b</b>')), clean('<b>a &amp; b</b>')); assert.equal(plain('<ul><li>a</li><li>b &lt; c</li></ul>'), 'a\nb < c');
  const x = { decks: [{ id: 'd', title: 'Mine', courseTitle: 'Physiology' }], cards: { a: { d: 'd', f: 'F', b: 'B', q: 'secret-q', n: 'n1', dir: 'f' }, b: { d: 'd', f: 'B', b: 'F', n: 'n1', dir: 'r' }, p: { d: 'd', f: 'pic', b: 'x', k: 'occ' } }, notes: {} };
  const e = device({ 'dq.cards': x, 'dq.cardmeta': { a: { n: 'private words', b: 1 } }, 'dq.cardrec': { a: { s: 1, due: 1, h: 'n', v: [] } }, 'dq.cardver': 2 }), out = e.C.toShare('d', 'Ama'), json = JSON.stringify(out); assert.equal(out.n, 2); assert.equal(out.left, 1); for (const w of ['private words', 'secret-q', '"due"', '"d1"']) assert.ok(!json.includes(w), w);
  const got = e.C.fromShare(JSON.parse(json)), id = e.C.saveShared(got, 'tok'); assert.equal(e.C.saveShared(got, 'tok'), id); const y = e.get('dq.cards'), mine = Object.values(y.cards).filter(c => c.d === id); assert.equal(mine.length, 2); assert.equal(mine[0].n, mine[1].n); assert.notEqual(mine[0].n, 'n1'); assert.equal(e.C.freshCount({ decks: [id] }), 2); assert.equal(y.cards.a.f, 'F');
  assert.equal(fromShare({ v: 1, title: 'x', cards: [{ f: 1, b: {} }] }), null); assert.equal(fromShare('x'), null); const bad = fromShare({ v: 1, title: 'T<b>', cards: [{ f: 'a', b: 'b', fh: '<img src=x onerror=1><b>a</b>', d: 'other', n: 'n9', o: ['x'], evil: 1 }] }); eq(bad.cards[0], { f: 'a', b: 'b', fh: '<b>a</b>' });
}
/* ---- reminders ---- */
{
  const { reminder } = device().C, p = { on: 1, due: 1, streak: 1, near: 1, at: '18:00', from: '22:00', to: '07:00' }, s = { due: 4, streak: 6, near: 1 }, at = (h, m) => { const d = new Date(2026, 2, 3, h, m || 0); return { getHours: () => d.getHours(), getMinutes: () => d.getMinutes(), getTime: () => 20000 * 864e5 }; };
  assert.equal(reminder(p, s, at(17, 59)), null); const r = reminder(p, s, at(18)); assert.match(r.body, /4 cards are ready.*1 card needs.*6-day streak/); assert.equal(reminder(p, s, at(18), 20000), null); assert.equal(reminder(p, s, at(22, 5)), null); assert.equal(reminder(p, Object.assign({ met: 1 }, s), at(18)), null); assert.equal(reminder(Object.assign({}, p, { on: 0 }), s, at(18)), null); assert.equal(reminder(p, { due: 0, streak: 0, near: 0 }, at(18)), null); assert.equal(reminder(Object.assign({}, p, { at: '06:00' }), s, at(6, 30)), null);
}
console.log('PASS • flashcard records, schedule, rounds, Undo, credit, study days, marking, text, sharing and reminders');

// The deck list that ships: every deck approved, unique, and exactly as many cards as it says.
{
  const fs = require('fs'), path = require('path'), assert = require('assert'), root = path.join(__dirname, '..');
  const list = JSON.parse(fs.readFileSync(path.join(root, 'data/decks/index.json'), 'utf8')).decks, decks = new Set(), cards = new Set();
  for (const d of list) {
    assert(d.id && !decks.has(d.id), 'deck id repeated or missing: ' + d.id); decks.add(d.id);
    assert(d.approved && d.approved.by && d.approved.on, 'not approved: ' + d.id); assert(['core', 'deep'].includes(d.tier), 'tier: ' + d.id);
    const inside = JSON.parse(fs.readFileSync(path.join(root, d.file), 'utf8')).cards; assert.strictEqual(inside.length, d.n, 'card count: ' + d.id);
    for (const c of inside) { assert(c.id && !cards.has(c.id), 'card id repeated or missing: ' + c.id); cards.add(c.id); }
  }
  console.log('deck list ok, ' + list.length + ' decks');
}
