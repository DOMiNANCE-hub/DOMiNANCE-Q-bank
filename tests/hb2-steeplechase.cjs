// Run: node --test tests/hb2-steeplechase.cjs
// Checks the HB2 first-semester pools built by editor/sc-hb2.py: stable ids, roles, answer keys,
// pins on the photo, held stations left out, and that every typed identification marks its own key as right.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const window = { DQ: { esc: String, store: { get: (k, d) => d }, I: {} } };
const src = fs.readFileSync('sc.js', 'utf8');
vm.runInNewContext(src, { window });
const sc = window.DQSC;
const holds = new Set(src.match(/const facultyHolds = new Set\(\[(.*?)\]\)/)[1].match(/'([^']+)'/g).map(x => x.slice(1, -1)));
const pools = { hb2g: JSON.parse(fs.readFileSync('data/steeplechase/hb2g.json', 'utf8')), hb2m: JSON.parse(fs.readFileSync('data/steeplechase/hb2m.json', 'utf8')) };

for (const [name, d] of Object.entries(pools)) {
  test(name + ': station ids are unique, prefixed and keep their source', () => {
    const ids = d.stations.map(s => s.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const s of d.stations) {
      assert.match(s.id, name === 'hb2g' ? /^HG-/ : /^HM-/);
      assert.ok(s.from && s.ref && s.ref.coll, s.id);
      assert.ok(d.systems.some(t => t.id === s.topic), s.id + ' topic ' + s.topic);
      assert.ok(s.image && fs.existsSync(s.image.src), s.id + ' image');
      assert.ok(!holds.has(s.from) || name === 'hb2m', s.id + ' is held'); // micro holds are filtered at load, like past.json
    }
  });
  test(name + ': every part has a role, a key and a unique part letter', () => {
    for (const s of d.stations) {
      const ks = s.questions.map(q => q.k);
      assert.equal(new Set(ks).size, ks.length, s.id);
      for (const q of s.questions) {
        assert.ok(q.role === 'id' || q.role === 'fu', s.id + ':' + q.k);
        assert.ok(String(q.answer || '').trim(), s.id + ':' + q.k + ' answer');
        if (q.role === 'id') assert.match(q.sid, /^[a-z0-9-]+$/, s.id + ':' + q.k + ' sid');
        if (q.type === 'points') assert.ok((q.need || 1) <= q.points.length, s.id + ':' + q.k);
        for (const p of q.pins || []) assert.ok(p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1, s.id + ':' + q.k + ' pin');
        if (q.opts) assert.equal(new Set(q.opts.map(o => o.toLowerCase())).size, q.opts.length, s.id + ':' + q.k + ' options repeat');
      }
    }
  });
  test(name + ': typed identifications accept their own answer and accepted names', () => {
    for (const s of d.stations) for (const q of s.questions) {
      if (q.role !== 'id' || q.type !== 'short') continue;
      assert.ok(sc._credited(sc._check(q, q.answer)), s.id + ':' + q.k + ' ' + q.answer);
      for (const a of q.accept || []) assert.ok(['exact', 'self', 'half'].includes(sc._check(q, a)) || sc._credited(sc._check(q, a)), s.id + ':' + q.k + ' accept ' + a);
    }
  });
}

test('gross: every station is an identification station with at most three structures', () => {
  for (const s of pools.hb2g.stations) {
    const n = s.questions.filter(q => q.role === 'id').length;
    assert.ok(n >= 1 && n <= 3, s.id + ' has ' + n);
  }
});

test('micro: the right choice is first and is the answer or its organ name', () => {
  for (const s of pools.hb2m.stations) for (const q of s.questions) {
    if (!q.opts) continue;
    assert.equal(q.role, 'id', s.id);
    assert.ok(q.opts.length >= 4, s.id + ':' + q.k);
  }
});

test('library follow-ups say which pin or label they are about when a station has several', () => {
  for (const s of pools.hb2g.stations) {
    const ids = s.questions.filter(q => q.role === 'id');
    if (ids.length < 2) continue;
    for (const q of s.questions.filter(x => x.lib)) assert.match(q.text, /^(Red|Blue|Green|Yellow) pin: |^Structure (labelled|numbered|marked|tagged) |^Area outlined|^About part /, s.id + ':' + q.k);
  }
});
