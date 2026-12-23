// Run from the repository root with node tests/mcq-grading.cjs
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const test = require('node:test');
const read = p => fs.readFileSync(p,'utf8');
const json = p => JSON.parse(read(p));
const app = read('app.js');
function section(from,to) {
  const start=app.indexOf(from), end=app.indexOf(to,start+1);
  assert.ok(start>=0 && end>start,from);
  return app.slice(start,end);
}
// Exercise shipping functions without running page boot or depending on the network.
const quiz = vm.runInNewContext(`(() => {
  const LET='ABCDEFGH';
  ${section('function normPast(', 'function figHtml(')}
  ${section('function normCurated(', 'function currentData(')}
  ${section('function grade(', 'function tfWord(')}
  return {grade,displayMap,normPast,normCurated,remapExp};
})()`);
const window = { DQ: { esc:String, store:{get:(k,d)=>d}, I:{} } };
const moduleSource = read('sc.js').replace('window.DQSC = {',
  'window.DQSC = { check, optionsFor, rightOpt, mcqBlock, state: SC,');
vm.runInNewContext(moduleSource,{window});
const sc=window.DQSC;
const files=new Map();
JSON.stringify(json('data/catalog.json'), (k,v)=>{
  if (['past','curated'].includes(k) && Array.isArray(v)) for (const f of v) files.set(f,k);
  return v;
});
test('every regular question scores the intended original option at every display position',()=>{
  let total=0,checks=0;
  const ids=new Set();
  for (const [file,kind] of files) {
    const d=json(file);
    const rows=kind==='past' ? d.sets.flatMap(s=>s.questions) : d.questions;
    for (const raw of rows) {
      const q=kind==='past'?quiz.normPast(raw):quiz.normCurated(raw);
      assert.ok(!ids.has(q.id),q.id);
      ids.add(q.id);
      total++;
      const keys=q.opts.map(o=>o.k);
      for (let shift=0;shift<(q.lock?1:keys.length);shift++) {
        const order=keys.slice(shift).concat(keys.slice(0,shift));
        const map=quiz.displayMap({order:{[q.id]:order}},q);
        for (const [i,key] of order.entries()) {
          assert.equal(map[key],'ABCDEFGH'[i],q.id);
          if (q.type==='tf') {
            for (const v of ['T','F']) {
              assert.equal(quiz.grade(q,{[key]:v}).got,Number(raw.answerByOption[key]===v),q.id);
              checks++;
            }
          } else {
            assert.equal(quiz.grade(q,key).correct,key===(raw.correctAnswer??raw.answer)||(raw.alsoCorrect||[]).includes(key),q.id);
            checks++;
          }
        }
      }
    }
  }
  console.log({total,checks});
});
test('shuffled feedback maps grouped and individual verdicts without changing prose',()=>{
  const map={A:'E',B:'C',C:'A',D:'B',E:'D'};
  assert.equal(quiz.remapExp('A, C and D are false (B, E true). C is keyed false.',map),
    'E, A and B are false (C, D true). A is keyed false.');
  assert.equal(quiz.remapExp('A true diverticulum includes all layers. Vitamin D is required.',map),
    'A true diverticulum includes all layers. Vitamin D is required.');
});
test('each image MCQ retains its key and all distractors across seeded shuffles',()=>{
  sc.state.opts=json('data/steeplechase/mcqopts.json');
  let count=0;
  for (const coll of ['gross','grossorig','mastery']) {
    for (const s of json('data/steeplechase/'+coll+'.json').stations) {
      for (const q of s.questions.filter(q=>q.type==='short'&&!q.nomcq)) {
        const original=q.opts||sc.state.opts[q.answer];
        const id=s.id+'/'+q.k;
        assert.ok(original?.length>=2,id);
        if (q.opts) assert.equal(q.answer,q.opts[0],id);
        for (const wrong of original.slice(1)) assert.notEqual(sc.check(q,wrong),"exact",id+" accepts "+wrong);
        count++;
        for (let n=0;n<10;n++) {
          sc.state.run={seed:'case'+n};
          const choices=sc.optionsFor(s,q);
          assert.deepEqual([...choices].sort(),[...original].sort(),id);
          assert.equal(choices.filter(o=>o===sc.rightOpt(q)).length,1,id);
          assert.equal(sc.rightOpt(q),original[0],id);
        }
      }
    }
  }
  console.log({imageQuestions:count});
});
test('linked slide MCQs highlight only the keyed choice for every possible pick',()=>{
  let count=0;
  for (const s of json('data/steeplechase/originals.json').stations) {
    s.coll='originals';
    const key=s.coll+'|'+s.id;
    for (const q of s.mcq||[]) {
      count++;
      const row={...s,mcq:[q]};
      for (const o of q.options) {
        const html=sc.mcqBlock(row,{mcqOpen:key,mcqAns:{[key+':0']:o.k}});
        const matches=[...html.matchAll(/class="opt right"[^>]*data-k="([^"]+)"/g)];
        assert.deepEqual(matches.map(m=>m[1]),[q.answer],s.id);
        assert.equal(html.includes('opt wrong'),o.k!==q.answer,s.id);
      }
    }
  }
  console.log({linkedQuestions:count});
});
test('anal columns containing superior rectal vessels earn credit for true',()=>{
  const raw=json('data/anatomy/gross-past.json').sets.flatMap(s=>s.questions).find(q=>q.id==='ana-ms15-25');
  assert.match(raw.options.find(o=>o.label==='B').text,/superior rectal artery and vein/);
  const q=quiz.normPast(raw);
  assert.equal(quiz.grade(q,{B:'T'}).got,1);
  assert.equal(quiz.grade(q,{B:'F'}).got,0);
});
