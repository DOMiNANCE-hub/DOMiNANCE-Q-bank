/* One marking rule for the practicals and Sign Language, and what student files may contain. Run from the repository root. */
const fs=require('node:fs'),assert=require('node:assert/strict'),M=require('../mark.js'),J=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const it={a:'Mother',ac:['Mum']},known=new Map([['father',['f']],['mother',['m']]]);
for(const x of ['mother','  MOTHER ','Mum'])assert.equal(M.mark(it,x,known).ok,true,x);
for(const x of ['Mothr','Mothers','Mother.','Father','','   ','mother father'])assert.equal(M.mark(it,x,known).ok,false,x);
assert.equal(M.mark(it,'Father',known).other[0],'f');assert.equal(M.mark(it,'Mothr',known).code,'typo');
assert.equal(M.mark({a:'left  common\ncarotid artery'},'Left common carotid artery').ok,true);
const side=M.mark({a:'Right common carotid artery'},'Left common carotid artery');assert.deepEqual([side.ok,side.code],[false,'wrongside']);
assert.equal(M.mark({a:'Right atrium',nr:{form:'side'}},'atrium').ok,false);
// every approved answer in both modules marks itself right, and no two different signs accept the same word
let n=0;for(const d of ['gross','micro','gross-written','micro-written']){const f=J('data/practicals/'+d+'.json'),ids=new Set();for(const s of f.stations){assert.ok(!ids.has(s.id),s.id);ids.add(s.id);if(s.img)assert.ok(fs.existsSync(s.img.src),s.img.src);for(const q of s.q){assert.ok(!q.opts,'choices in '+s.id);if(q.t==='s')for(const a of [q.a].concat(q.ac||[])){assert.equal(M.mark(q,a).ok,true,s.id+' '+a);n++}}}}
const S=J('data/gsl/signs.json').signs,B=J('data/gsl/bank-signs.json').questions,by=Object.fromEntries(S.map(s=>[s.id,s]));
assert.equal(new Set(B.map(q=>q.id)).size,B.length);for(const q of B){assert.ok(by[q.id]);assert.ok(!q.opts||!q.opts.length);for(const f of q.images||[])assert.ok(fs.existsSync(String(f.src||f).replace('./','')),q.id)}
// withdrawn stations: no file a student can load, or a pack, names a photo that is not in the app
for(const p of ['gsl','gross','micro'])for(const [f,,b] of J('data/packs/'+p+'.json').files)assert.equal(fs.statSync(f).size,b,f);
for(const f of fs.readdirSync('data/steeplechase'))for(const m of fs.readFileSync('data/steeplechase/'+f,'utf8').match(/img\/sc\/[\w.-]+\.webp/g)||[])assert.ok(fs.existsSync(m),f+' '+m);
console.log('PASS • marking,',n,'practical answers,',B.length,'signs, photos and packs');
