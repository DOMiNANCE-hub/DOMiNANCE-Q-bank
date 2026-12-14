// Run: node --test tests/steeplechase-regression.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const window = { DQ: { esc: String, store: { get: (k, d) => d }, I: {} } };
vm.runInNewContext(fs.readFileSync('sc.js','utf8'), {window});
const sc = window.DQSC;
const cases = [
  [
    {
      "answer": "Posterior intercostal vein",
      "accept": [
        "intercostal vein"
      ]
    },
    "Intercostal vein",
    "exact"
  ],
  [
    {
      "answer": "Posterior intercostal vein",
      "accept": [
        "intercostal vein"
      ]
    },
    "Intercostal vessels",
    false
  ],
  [
    {
      "answer": "Right 2nd intercostal space, at the edge of the sternum"
    },
    "Right 2nd intercostal space",
    false
  ],
  [
    {
      "answer": "Right 2nd intercostal space",
      "accept": []
    },
    "Right 3rd intercostal space",
    false
  ],
  [
    {
      "answer": "Right atrium"
    },
    "Right atrium (left ventricle)",
    false
  ],
  [
    {
      "answer": "Transversus thoracis"
    },
    "Transversus thoracs",
    "close"
  ],
  [
    {
      "answer": "Oesophagus"
    },
    "Esophagus",
    "exact"
  ],
  [
    {
      "answer": "Sternocostal (anterior) surface"
    },
    "Sternocostal surface",
    "exact"
  ]
];
for (const [q,input,expected] of cases) test(input, () => assert.equal(sc._check(q,input),expected));
test('a near match needs manual confirmation', () => { assert.equal(sc._credited('close'),false); assert.equal(sc._credited('self'),true); });
test('static pointer renderer preserves label and tip', () => { const s=sc._pointersSvg({pointers:[{x:.2,y:.3,l:'A'}]},900,600); assert.match(s,/class="scp"/); assert.match(s,/>A<\/text>/); });
test('service worker syntax', () => new vm.Script(fs.readFileSync('sw.js','utf8')));

const read = name => JSON.parse(fs.readFileSync('data/steeplechase/' + name + '.json'));
const library = read('mcqopts');
const collections = ['gross','grossorig','mastery','past','originals','theory'];
const stations = collections.flatMap(name => read(name).stations);
const byId = new Map(stations.map(s => [s.id,s]));
const part = (id,k) => byId.get(id).questions.find(q => q.k === k);

test('station and question identity, visible answer coverage and linked keys', () => {
  assert.equal(byId.size, stations.length);
  for (const s of stations) {
    assert.equal(new Set(s.questions.map(q => q.k)).size, s.questions.length, s.id);
    if (s.hidden) continue;
    for (const q of s.questions) {
      assert.ok(q.text && (q.answer || q.points?.length), s.id + q.k);
      if (q.type === 'short') assert.equal(sc._check(q,q.answer),'exact',s.id+q.k);
      if (q.opts) assert.equal(new Set(q.opts).size,q.opts.length,s.id+q.k);
      if (q.multi) {
        assert.equal(q.pins.length,q.multi.length);
        assert.deepEqual(q.pins.map(p => p.c),q.multi);
        for (const option of q.opts) assert.equal(option.split(' | ').length,q.pins.length);
      }
    }
    for (const linked of s.mcq || []) {
      assert.equal(linked.options.filter(o => o.k === linked.answer).length,1,s.id);
      assert.ok(linked.why,s.id);
    }
  }
});

test('every stored photo and pin, including repeats and hidden records', () => {
  for (const s of stations) {
    if (s.image) for (const file of [s.image.src,s.image.src2x].filter(Boolean)) {
      assert.ok(fs.statSync(file).size > 0,file);
    }
    for (const row of [s,...s.questions]) for (const p of row.pins || []) {
      assert.ok(s.image,s.id);
      for (const k of ['x','y','hx','hy']) {
        if (k.startsWith('h') && p[k] == null) continue;
        assert.ok(Number.isFinite(p[k]) && p[k]>=0 && p[k]<=1,s.id+' '+k);
      }
      if (row !== s && s.pins) assert.ok(s.pins.some(t => t.c===p.c && t.x===p.x && t.y===p.y),s.id);
    }
  }
});
test('fibular head and neck stay at the knee end in every related question', () => {
  for (const q of byId.get('MP-17').questions) {
    const x = q.pins[0].x;
    assert.ok(q.k.startsWith('p3') ? x<.2 : x>.8);
  }
});
test('MP-01 ASIS pin sits on the anterior tip of the crest, not the AIIS below the notch', () => {
  const qs = byId.get('MP-01').questions.filter(q => /^p2/.test(q.k));
  assert.equal(qs.length, 3);
  for (const q of qs) { assert.ok(q.pins[0].x < .08 && q.pins[0].y < .16, q.k); }
});
test('compound answers require both requested elements', () => {
  for (const [id,k,bad,good] of [
    ['GP-OL23','c','baroreceptor','carotid sinus baroreceptor'],
    ['GO-M07','a','tricuspid','tricuspid valve 3 cusps'],
    ['GO-M03','e','cricoid','cricoid C6'],
    ['GP-OL38','d','left umbilical vein','ligamentum teres left umbilical vein'],
    ['GP-OL47','b','vomer and ethmoid','perpendicular plate of ethmoid vomer septal cartilage'],
    ['GP-G03','b','biceps tendon','long head of biceps tendon'],
    ['GP-OL09','c','pericardial cavity','serous fluid'],
    ['GP-OL45','d','levator ani','puborectalis']
  ]) {
    assert.equal(sc._credited(sc._check(part(id,k),bad)),false,id);
    assert.equal(sc._check(part(id,k),good),'exact',id);
  }
});
test('answer library keeps organ-specific options separate', async () => {
  const w = {DQ:{...window.DQ, getJSON: async path => JSON.parse(fs.readFileSync(path))}};
  vm.runInNewContext(fs.readFileSync('sc.js','utf8'),{window:w});
  await w.DQSC._load('gross');
  for (const [name,options] of Object.entries(library)) {
    assert.equal(new Set(options).size,options.length,name);
    assert.deepEqual(w.DQSC._choicesFor({answer:name}),options);
  }
  assert.equal(w.DQSC._choicesFor(part('GP-OL13','vi'))[0],library['Diaphragmatic (inferior) surface'][0]);
});
test('reverse drills keep the correct pin, do not mutate the station and restore the same letter', () => {
  for (const s of read('mastery').stations) {
    const before = JSON.stringify(s);
    const pool = sc._drillParts(s,'locate',{});
    for (const q of pool) {
      const r = sc._locate(s,q,'test');
      assert.equal(r.answer,sc._locate(s,q,'test').answer);
      assert.ok(r.display.length>=2 && r.display.length<=4);
      const selected = r.pins[r.display.indexOf(r.answer)];
      assert.equal(selected.x,q.pins[0].x);
      assert.equal(selected.y,q.pins[0].y);
    }
    assert.equal(JSON.stringify(s),before);
  }
});
test('weak structures graduate after two correct responses', () => {
  const s=byId.get('MP-17'), entry={attempts:3,right:2,streak:1};
  const scores={'head of the fibula':entry};
  assert.equal(sc._drillParts(s,'weak',scores).length,1);
  entry.streak=2;
  assert.equal(sc._drillParts(s,'weak',scores).length,0);
});
test('anatomical singulars ending in s retain the final letter', () => {
  for (const word of ['Humerus','Glans penis','Psoas major','Ductus deferens']) {
    assert.equal(sc._credited(sc._check({answer:word},word.replace(/s\b/,''))),false,word);
  }
  assert.equal(sc._check({answer:'Goblet cells'},'Goblet cell'),'exact');
});
test('faculty holds stay available for saved runs and out of new station pools', async () => {
  const w = {DQ:{...window.DQ, getJSON: async path => JSON.parse(fs.readFileSync(path))}};
  vm.runInNewContext(fs.readFileSync('sc.js','utf8'),{window:w});
  const csvRows = fs.readFileSync('docs/steeplechase-review.csv','utf8').split('\n');
  // a held station later hidden as a duplicate is no longer loaded at all
  const hiddenDup = new Set(csvRows.filter(row=>row.startsWith('Hidden as duplicate,')).map(row=>row.split(',')[1]));
  const held = csvRows.filter(row=>row.startsWith('Faculty check,')).map(row=>row.split(',')[1]).filter(id=>!hiddenDup.has(id));
  const seen = [];
  for (const coll of ['past','gross','grossorig','mastery']) {
    const d = await w.DQSC._load(coll);
    for (const id of held) if (d.byId[id]) {
      seen.push(id);
      assert.ok(!d.stations.some(s=>s.id===id),id);
    }
  }
  assert.deepEqual(seen.sort(),held.sort());
});
test('part holds keep unverified pins out while the verified parts stay live', async () => {
  const w = {DQ:{...window.DQ, getJSON: async path => JSON.parse(fs.readFileSync(path))}};
  vm.runInNewContext(fs.readFileSync('sc.js','utf8'),{window:w});
  const d = await w.DQSC._load('mastery');
  const ks = id => d.stations.find(s => s.id === id).questions.map(q => q.k);
  const want = {
    'MC-01': {live: ['p2', 'p5', 'p6', 'p8', 'p9', 'p10', 'p10a', 'p11', 'p12'], gone: ['p1', 'p1a', 'p3', 'p3a', 'p4', 'p4a', 'p7', 'p7a']},
    'MC-04': {live: ['p1', 'p2', 'p3', 'p3a'], gone: ['p4', 'p4a', 'p4b', 'p5', 'p6', 'm1']},
    'MC-05': {live: ['p2', 'p2a', 'p3', 'p3a'], gone: ['p1', 'p1a', 'm1']},
  };
  for (const [id, {live, gone}] of Object.entries(want)) {
    for (const k of live) assert.ok(ks(id).includes(k), id + ' ' + k);
    for (const k of gone) assert.ok(!ks(id).includes(k), id + ' ' + k);
  }
  const rows = fs.readFileSync('docs/steeplechase-review.csv','utf8').split('\n').filter(r => r.startsWith('Partly released after review,')).map(r => r.split(',')[1]);
  assert.deepEqual(rows.sort(), Object.keys(want).sort());
});
test('steeplechase sweep: new part holds, corrected pins and hidden duplicates', async () => {
  const w = {DQ:{...window.DQ, getJSON: async path => JSON.parse(fs.readFileSync(path))}};
  vm.runInNewContext(fs.readFileSync('sc.js','utf8'),{window:w});
  const d = await w.DQSC._load('mastery');
  const st = id => d.stations.find(s => s.id === id);
  const ks = id => st(id).questions.map(q => q.k);
  const want = {
    'MC-07': {live: ['p1', 'p2', 'p3', 'p4', 'p6'], gone: ['p5', 'p5a']},
    'MM-09': {live: ['p1', 'p2', 'm1'], gone: ['p3', 'p3a']},
    'MM-13': {live: ['p2', 'p3', 'm1', 'm2'], gone: ['p1', 'p1a', 'm3']},
  };
  for (const [id, {live, gone}] of Object.entries(want)) {
    for (const k of live) assert.ok(ks(id).includes(k), id + ' ' + k);
    for (const k of gone) assert.ok(!ks(id).includes(k), id + ' ' + k);
  }
  const csv = fs.readFileSync('docs/steeplechase-review.csv','utf8').split('\n');
  const ids = g => csv.filter(r => r.startsWith(g + ',')).map(r => r.split(',')[1]).sort();
  assert.deepEqual(ids('Part held after sweep'), [...Object.keys(want), 'GP-G08'].sort());
  // GP-G08 a (tag S keyed bladder) is held; b (urethra parts) stays
  const g = await w.DQSC._load('gross');
  const g08 = g.stations.find(s => s.id === 'GP-G08').questions.map(q => q.k);
  assert.ok(!g08.includes('a') && g08.includes('b'), 'GP-G08 part hold');
  // GO-M10 numbers are unreadable: whole station on faculty hold
  assert.ok(ids('Faculty check').includes('GO-M10'));
  // MM-04 is a posterior view; the duodenum pin sits on the duodenum, not the head of the pancreas
  assert.match(st('MM-04').view, /from behind/);
  const pin = (id, k, c) => st(id).questions.find(q => q.k === k).pins.find(p => p.c === c);
  assert.ok(pin('MM-04', 'm1', 'blue').x > 0.9, 'MM-04 duodenum pin');
  assert.ok(pin('MM-05', 'm1', 'yellow').y > 0.53, 'MM-05 common iliac pin below the bifurcation');
  // redundant past stations stay in the file but are hidden
  const past = JSON.parse(fs.readFileSync('data/steeplechase/past.json'));
  const dup = ['PQ-GYASI-11-P80', 'PQ-GYASI-5', 'PQ-GYASI-P1', 'PQ-BINDER-01', 'PQ-BINDER-07'];
  for (const id of dup) assert.ok(past.stations.find(s => s.id === id).hidden, id);
  for (const id of ['PQ-GYASI-13', 'PQ-GYASI-P13', 'PQ-GYASI-P24', 'PQ-BINDER-12', 'PQ-BINDER-18']) assert.ok(!past.stations.find(s => s.id === id).hidden, id);
  assert.deepEqual(ids('Hidden as duplicate'), dup.sort());
  // repeated originals questions are dropped; the rest of each station stays
  const orig = JSON.parse(fs.readFileSync('data/steeplechase/originals.json'));
  const n = id => orig.stations.find(s => s.id === id).questions.length;
  assert.equal(n('DOM-ORIG-PRACTICAL1-D5C'), 1);
  assert.equal(n('DOM-ORIG-18D-224'), 2);
  assert.equal(n('DOM-ORIG-17B-140'), 1);
  assert.deepEqual(ids('Questions dropped as duplicate'), ['DOM-ORIG-17B-140', 'DOM-ORIG-18D-224', 'DOM-ORIG-PRACTICAL1-D5C']);
});
test('MP-14 clavicle: sternal pin on the thick right end, acromial pin on the flat left end', () => {
  const m = JSON.parse(fs.readFileSync('data/steeplechase/mastery.json'));
  const q = k => m.stations.find(s => s.id === 'MP-14').questions.find(x => x.k === k);
  for (const k of ['p1', 'p1a']) assert.ok(q(k).pins[0].x > 0.8, k);
  assert.equal(q('p1').answer, 'Sternal end');
  assert.ok(q('p2').pins[0].x < 0.2);
  assert.equal(q('p2').answer, 'Acromial end');
});

test('photo credits stay off quiz screens and are listed on credits.html', () => {
  assert.ok(!fs.readFileSync('sc.js', 'utf8').includes('class="sccredit"'), 'credit line must not render beside quiz photos');
  const page = fs.readFileSync('credits.html', 'utf8');
  for (const f of ['mastery', 'gross', 'grossorig']) assert.ok(page.includes('data/steeplechase/' + f + '.json'), f);
  assert.ok(fs.readFileSync('app.js', 'utf8').includes('./credits.html'), 'the install help sheet links the credits page');
  // every credited photo has the fields the credits page prints
  for (const f of ['mastery', 'gross', 'grossorig']) JSON.stringify(read(f), (k, v) => { if (v && v.credit && v.src) assert.ok(v.credit.by && v.credit.lic, f + ' ' + v.src); return v; });
});

test('HB2 mock: identification only, at most three structures a station, no digestive, holds respected', () => {
  const m = read('mock'), js = fs.readFileSync('sc.js', 'utf8');
  const holds = new Set(js.match(/const facultyHolds = new Set\(\[(.*?)\]\)/)[1].match(/'([^']+)'/g).map(x => x.slice(1, -1)));
  const src = Object.fromEntries(['gross', 'grossorig', 'mastery'].map(c => [c, read(c)]));
  assert.ok(m.stations.length > 100);
  for (const s of m.stations) {
    assert.ok(['bones', 'resp', 'cvs', 'neck'].includes(s.system), s.id);
    assert.ok(s.questions.length >= 1 && s.questions.length <= 3, s.id);
    assert.ok(!holds.has(s.from), s.id);
    assert.equal(s.tag, s.src === 'gross' ? 'Past station' : 'DOMiNANCE Original', s.id);
    if (s.src !== 'lab') { const orig = src[s.src].stations.find(x => x.id === s.from);
      assert.ok(orig && orig.prac !== 'pr-s15' && orig.prac !== 'pr-s16', s.id); }
    for (const q of s.questions) {
      assert.match(q.text, /^(\[?Identif|Name |Part labelled|Which chamber of the heart has been opened)/, s.id + ' ' + q.text);
      assert.doesNotMatch(q.text, /reason|function|suppl|clinical/i, s.id);
      if (s.src === 'mastery' || (s.src === 'lab' && q.pins)) { assert.equal(q.pins.length, 1); assert.ok(q.text.endsWith(q.pins[0].c + ' pin'), s.id); }
    }
    if (s.src === 'mastery') assert.equal(new Set(s.pins.map(p => p.c)).size, s.pins.length, s.id + ' one colour per pin');
  }
  // timings: 2 min typing, 50 s flashcard and MCQ
  assert.match(js, /MOCK_SECS = \{ type: 120, reveal: 50, mcq: 50 \}/);
  assert.ok(fs.readFileSync('sw.js', 'utf8').includes('./data/steeplechase/mock.json'));
});

test('HB2 mock MCQs: misspelt versions of the answer sit beside it, never an accepted spelling', () => {
  const m = read('mock'), n = t => String(t).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  let withMiss = 0;
  for (const s of m.stations) for (const q of s.questions) {
    if (!q.opts) continue;
    assert.ok(q.opts.length <= 6 && new Set(q.opts).size === q.opts.length, s.id);
    const ok = new Set([q.answer, q.opts[0]].concat(q.accept || []).map(n));
    q.opts.slice(1).forEach(o => assert.ok(!ok.has(n(o)), s.id + ' ' + o));
    if (q.opts.slice(1).some(o => o.length === q.opts[0].length || Math.abs(o.length - q.opts[0].length) <= 2 && o[0] === q.opts[0][0])) withMiss++;
  }
  assert.ok(withMiss > 250, 'most mock MCQs carry a misspelt answer: ' + withMiss);
  const js = fs.readFileSync('sc.js', 'utf8');
  assert.ok(js.includes("const LET = 'ABCDEF'"));
  assert.ok(js.includes("const SAME_AS = { 'trachea': ['tracheal cartilage'"), 'trachea and tracheal cartilage count for each other in practice too');
  assert.ok(!js.includes('Means the same? Count it'), 'no self-credit: a near-miss or half answer is never upgraded by the student');
});

test('HB2 mock laterality: a paired structure without its side gets half; MCQs offer the other side', () => {
  const m = read('mock'), qs = m.stations.flatMap(s => s.questions).filter(q => q.side);
  assert.ok(qs.length >= 20);
  for (const q of qs) {
    // half marks: the name without its side, or a less specific name on the same side (never the other side)
    assert.ok(q.half.length && q.half.some(h => !/\b(right|left)\b/.test(h)) && q.half.every(h => !new RegExp('\\b' + (q.side === 'right' ? 'left' : 'right') + '\\b').test(h)), q.answer);
    assert.ok((q.accept || []).every(a => new RegExp('\\b' + q.side + '\\b', 'i').test(a)), q.answer + ': every full-mark spelling carries the side');
    if (q.opts) assert.ok(q.opts.some(o => new RegExp('\\b' + (q.side === 'right' ? 'left' : 'right') + '\\b', 'i').test(o) && o.toLowerCase().replace(/\b(left|right) /, '') === q.opts[0].toLowerCase().replace(/\b(left|right) /, '')), q.answer + ': other side offered');
  }
  const js = fs.readFileSync('sc.js', 'utf8');
  assert.ok(js.includes("return 'half'") && js.includes("res(q) === 'half' ? 0.5"));
  // chambers and lobes are not laterality: no half marks there
  assert.ok(!qs.some(q => /atrium|ventricle|auricle|lobe|coronary|border/i.test(q.answer)));
});

test('HB2 mock: sides from the station itself, structure-specific misspellings, no "what passes" questions', () => {
  const m = read('mock'), q = (id, a) => m.stations.filter(s => s.from === id).flatMap(s => s.questions).find(x => x.answer === a);
  // MC-04 is "the right side of the neck"; MP-02 is "a left foot"; GP-G17 is the left clavicle
  assert.ok(q('MC-04', 'Right sternohyoid muscle') && q('MC-04', 'Right sternohyoid muscle').half.includes('sternohyoid'));
  assert.ok(q('MP-02', 'Left calcaneus') && q('GP-G17', 'Left clavicle'));
  assert.ok(q('MP-02', 'Head of the talus'), 'parts of a bone keep no side');
  assert.ok(!m.stations.some(s => s.questions.some(x => /passes/i.test(x.text))));
  // misspellings chosen for the structure, with the classic real-word trap
  const all = m.stations.flatMap(s => s.questions).filter(x => x.opts);
  const has = t => all.some(x => x.opts.includes(t));
  // misspellings only for structures spotted at a glance, and then for close distractors too,
  // so a look-alike pair never points at the answer; harder structures get real distractors only
  const clav = q('GP-G12', 'Clavicle').opts;
  assert.ok(clav.includes('Clavical') && clav.length === 6 && clav.filter(o => !all.some(x => x.answer === o || (x.accept || []).includes(o.toLowerCase()))).length >= 2);
  assert.ok(!has('Olecrenon fossa'), 'a hard structure gets no misspelt twin');
  // never letters swapped round (thyriod, nasopharnyx): those fool nobody
  const sw = (a, b) => a.length === b.length && a.toLowerCase() !== b.toLowerCase() && [...a.toLowerCase()].sort().join() === [...b.toLowerCase()].sort().join();
  assert.ok(!all.some(x => x.opts.slice(1).some(o => sw(x.opts[0], o))), 'no swapped-letter misspellings');
  assert.ok(!has('Nasopharnyx') && !has('Thyriod cartilage'));
  // everyday words are never the misspelt part
  assert.ok(!all.some(x => x.opts.some(o => /\b(lwoer|Frist|uppre)\b/.test(o))));
});

test('HB2 mock: upper/superior lobe mean the same; a muscle needs the word "muscle" for full marks; reviewer-set pin direction', () => {
  const qs = read('mock').stations.flatMap(s => s.questions);
  const names = q => [q.answer.toLowerCase(), ...(q.accept || [])];
  const lobe = qs.filter(q => names(q).some(a => /upper lobe/.test(a)));
  assert.ok(lobe.length && lobe.every(q => names(q).some(a => /superior lobe/.test(a))));
  // the lecturer requires "muscle" (14 Dec 2026): without it, half a mark, like a missing side
  const gg = qs.find(q => q.answer === 'Genioglossus muscle');
  assert.ok(gg && gg.half.includes('genioglossus') && !(gg.accept || []).includes('genioglossus'));
  const mus = qs.filter(q => / muscle$/.test(q.answer));
  assert.ok(mus.length >= 40 && mus.every(q => (q.accept || []).every(a => /\bmuscles?\b/.test(a)) && (q.half || []).length));
  assert.ok(mus.filter(q => q.opts).every(q => q.opts[0] === q.answer));
  assert.ok(!qs.some(q => /diaphragm muscle|fissure muscle|bone muscle/i.test(q.answer)));
  assert.ok(fs.readFileSync('sc.js', 'utf8').includes('The word \"muscle\" is missing'));
  assert.ok(!qs.some(q => q.answer === 'Hyoid bone' && q.accept.includes('hyoid muscle')));
  assert.ok(fs.readFileSync('sc.js', 'utf8').includes('else if (p.a != null)'));
});

test('HB2 mock lab models: owner-checked pins with directions, no repeated name in a station, held septum pins left out', () => {
  const m = read('mock'), lp = JSON.parse(fs.readFileSync('editor/lab-pins.json', 'utf8'));
  const st = m.stations.filter(s => /^LAB-(HT|LG|TO|CW|BA|BP|AL|LP|LO|HF|HL|SK)\d\d$/.test(s.id));
  assert.equal(st.flatMap(s => s.questions).length, lp.pins.length);
  for (const s of st) {
    const names = s.questions.map(q => q.answer);
    assert.equal(new Set(names).size, names.length, s.id);
    assert.ok(s.questions.length <= 3 && s.pins.every(p => typeof p.a === 'number'), s.id);
    assert.ok(fs.existsSync(s.image.src), s.image.src);
  }
  assert.ok(!lp.pins.some(p => /interlobular|interalveolar/i.test(p.n)), 'septum pins are dropped');
  const pd = st.flatMap(s => s.questions).find(q => q.answer === 'Right parotid duct');
  assert.ok(pd.accept.includes("right stensen's duct") && pd.half.includes('parotid duct'));
});
