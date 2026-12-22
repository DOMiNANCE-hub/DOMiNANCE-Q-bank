/* Run from the Q Bank checkout with Node. No packages or network required.
   Exercise the real practice code up to the DOM event binding section. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8'), stop=app.indexOf('  let adminHold =');
assert.ok(stop>0,'Review the event binding boundary if app.js moved');
const memory=new Map(),context={window:{},navigator:{},document:{getElementById:()=>null},localStorage:{
 getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)
}};
vm.runInNewContext(app.slice(0,stop)+`
render=()=>{}; SND.play=()=>{};
window.test={getSetup,putSetup,S,buildAttempt,onPick,onTF,onCheck,onReveal,marksOnTap,viewQuiz};
})();`,context);
const {getSetup,putSetup,S,buildAttempt,onPick,onTF,onCheck,onReveal,marksOnTap,viewQuiz}=context.window.test;
const r={year:'hb2',course:'physiology',coll:'curated'};
const opts=[{k:'A',t:'alpha'},{k:'B',t:'beta'}];
const x={id:'x',type:'sba',opts,ans:'A',stem:'test',notes:{}};
const y={id:'y',type:'tf',opts,tf:{A:'T',B:'F'},stem:'test',notes:{}};
S.catalog={years:[{id:r.year,courses:[{id:r.course,title:'Physiology'}]}]};
S.route=r;S.cache['hb2/physiology']={byId:{x,y},topics:[]};
function begin(id,setup=getSetup()){return S.attempt=buildAttempt(r,[id],setup,'fixture')}
assert.equal(getSetup().markOn,'tap');
let a=begin('x');onPick('A');onPick('B');
assert.equal(a.ans.x,'A');assert.equal(a.markCount,1);
assert.equal(JSON.parse(memory.get('dq.save.hb2/physiology')).marked.x,true);
let set=begin('y');onTF('A','F');onCheck();assert.equal(set.markCount,0);
onTF('A','T');onTF('B','F');assert.equal(set.markCount,0);
assert.match(viewQuiz(),/data-a="check"/);assert.doesNotMatch(viewQuiz(),/tfmark/);
onCheck();assert.equal(set.markCount,1);assert.equal(set.streak,1);
putSetup({marking:'end',markOn:'check',timer:'auto',xpo:false});
assert.equal(getSetup().marking,'go');assert.equal(getSetup().timer,'auto');
let checked=begin('x');onPick('B');onPick('A');assert.equal(checked.markCount,0);
onCheck();assert.equal(checked.markCount,1);assert.equal(checked.settings.xpo,false);
assert.equal(begin('x',{marking:'end',markOn:'tap'}).settings.marking,'go');
let old=begin('y');old.settings={marking:'go',markOn:'tap'};onTF('A','T');onTF('A','F');onTF('B','F');
assert.equal(old.markCount,1);assert.equal(old.ans.y.A,'T');
let saved=begin('x');saved.settings={marking:'end',markOn:'tap'};onPick('A');assert.equal(saved.markCount,0);
// options stay hidden until revealed; older attempts never hide them; answers stay locked out meanwhile
putSetup({hideOpts:true});let h=begin('x');assert.match(viewQuiz(),/data-a="reveal"/);assert.doesNotMatch(viewQuiz(),/data-a="pick"/);
onPick('A');assert.equal(h.ans.x,undefined);onReveal();assert.match(viewQuiz(),/data-a="pick"/);
assert.equal(JSON.parse(memory.get('dq.save.hb2/physiology')).shown.x,true);onPick('A');assert.equal(h.markCount,1);
begin('y');assert.match(viewQuiz(),/data-a="tf"/);
let legacy=begin('x');delete legacy.settings.hideOpts;assert.match(viewQuiz(),/data-a="pick"/);
putSetup({markOn:'check'});assert.equal(getSetup().shuffle,true);assert.equal(getSetup().hideOpts,false);
console.log('PASS • new practice defaults, lock, save, editable statement sets, explicit check, hidden options, legacy attempts');
