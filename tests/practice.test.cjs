/* Run from the Q Bank checkout with Node. No packages or network required.
   Exercise the real practice code up to the DOM event binding section. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8'), stop=app.indexOf('  let adminHold =');
assert.ok(stop>0,'Review the event binding boundary if app.js moved');
const memory=new Map(),context={window:{addEventListener(){},dispatchEvent(){},DQNav:()=>({tab:()=>'home',ui:()=>({}),entry:()=>({h:'#/home'}),go(){},swap(){},back(){}})},navigator:{},CustomEvent:class{},setTimeout(){},clearTimeout(){},location:{},document:{getElementById:()=>null,querySelector:()=>null},localStorage:{
 getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)
}};
vm.createContext(context);vm.runInContext(fs.readFileSync('fc-core.js','utf8').replace(/window\.DQCore/,'window.DQCore=globalThis.DQCore'),context);vm.runInContext(fs.readFileSync('pg-core.js','utf8'),context); // study days and the record of answers live there
vm.runInContext(app.slice(0,stop)+`
render=()=>{}; SND.play=()=>{};
window.test={getSetup,putSetup:o=>{store.set('dq.setup',o)},S,buildAttempt,onPick,onTF,onCheck,onReveal,marksOnTap,viewQuiz,grade,partOk};
})();`,context);
const {getSetup,putSetup,S,buildAttempt,onPick,onTF,onCheck,onReveal,marksOnTap,viewQuiz,grade,partOk}=context.window.test;
const r={year:'hb2',course:'physiology',coll:'curated'};
const opts=[{k:'A',t:'alpha'},{k:'B',t:'beta'}];
const x={id:'x',type:'sba',opts,ans:'A',stem:'test',notes:{}};
const y={id:'y',type:'tf',opts,tf:{A:'T',B:'F'},stem:'test',notes:{}};
S.catalog={years:[{id:r.year,courses:[{id:r.course,title:'Physiology'}]}]};
S.route=r;S.cache['hb2/physiology']={byId:{x,y},topics:[],past:[],curated:[]};
function begin(id,setup=getSetup()){return S.attempt=buildAttempt(r,[id],setup,'fixture')}
assert.equal(getSetup().markOn,'tap');
let a=begin('x');onPick('A');onPick('B');
assert.equal(a.ans.x,'A');assert.equal(a.markCount,1);
assert.equal(JSON.parse(memory.get('dq.save.'+a.slot)).marked.x,true);
let set=begin('y');onTF('A','F');onCheck();assert.equal(set.markCount,0);
onTF('A','T');onTF('B','F');assert.equal(set.markCount,0);
assert.match(viewQuiz(),/data-a="check"/);assert.doesNotMatch(viewQuiz(),/tfmark/);
onCheck();assert.equal(set.markCount,1);assert.equal(set.streak,1);
putSetup({marking:'end',markOn:'check',timer:'auto',xpo:false});
assert.equal(getSetup().timer,'off'); // a timer is chosen for one session, never carried to the next

let checked=begin('x');onPick('B');onPick('A');assert.equal(checked.markCount,0);
onCheck();assert.equal(checked.markCount,1);assert.equal(checked.settings.xpo,false);
assert.equal(begin('x',{marking:'end',markOn:'tap'}).settings.marking,'go');
let old=begin('y');old.settings={marking:'go',markOn:'tap'};onTF('A','T');onTF('A','F');onTF('B','F');
assert.equal(old.markCount,1);assert.equal(old.ans.y.A,'T');
let saved=begin('x');saved.settings={marking:'end',markOn:'tap'};onPick('A');assert.equal(saved.markCount,0);
// options stay hidden until revealed; older attempts never hide them; answers stay locked out meanwhile
putSetup({hideOpts:true});let h=begin('x');assert.match(viewQuiz(),/data-a="reveal"/);assert.doesNotMatch(viewQuiz(),/data-a="pick"/);
onPick('A');assert.equal(h.ans.x,undefined);onReveal();assert.match(viewQuiz(),/data-a="pick"/);
assert.equal(JSON.parse(memory.get('dq.save.'+h.slot)).shown.x,true);onPick('A');assert.equal(h.markCount,1);
begin('y');assert.match(viewQuiz(),/data-a="tf"/);
let legacy=begin('x');delete legacy.settings.hideOpts;assert.match(viewQuiz(),/data-a="pick"/);
putSetup({markOn:'check'});assert.equal(getSetup().shuffle,true);assert.equal(getSetup().hideOpts,false);
// typed answers: numbers by rounding, words by meaning, formulas by value
const num=(answer,dp,o)=>Object.assign({kind:'number',answer,dp},o),yes=(p,...v)=>v.forEach(g=>assert.ok(partOk(p,g),p.answer+' should accept '+g)),no=(p,...v)=>v.forEach(g=>assert.ok(!partOk(p,g),p.answer+' should reject '+g));
yes(num('0.479',3),'0.479','.479','0.4787',' 0.479 ','47.9%','0,479');no(num('0.479',3),'0.48','0.478','-0.479','abc','','0.479 or 0.5','1/0');
yes(num('0.50',2),'0.5','1/2','50%','.5');no(num('0.50',2),'0.51','2');yes(num('4320',0),'4320','4,320','4320.0');no(num('4320',0),'4320.4','432');
yes(num('95.45',2,{tol:0.5,pct:true}),'95%','95.45','0.9545','95.5%');no(num('95.45',2,{tol:0.5,pct:true}),'99.7','68%');
const f=(answer,vars,accept)=>({kind:'expr',answer,vars,accept});
yes(f('(x + z) / (x + y + z + w)','xyzw'),'(x+z)/(x+y+z+w)','(z+x)/(w+x+y+z)','(X + Z) ÷ (X+Y+Z+W)','[x+z]/[x+y+z+w]');no(f('(x + z) / (x + y + z + w)','xyzw'),'x+z/x+y+z+w','x/(x+z)','constructor','((x','');
yes(f('(X − μ) / σ','xμσ'),'(x-μ)/σ','(X - mu)/sigma','x/σ-μ/σ');no(f('(X − μ) / σ','xμσ'),'(μ-x)/σ','x-μ/σ');yes(f('z²/2','z',['x²/2']),'z^2/2','½z²'.replace('½','0.5'),'x²/2','(1/2)z^2');
const w={kind:'text',answer:'Interquartile Range',accept:['iqr']};yes(w,'interquartile range','Inter-quartile range','IQR','the interquartile range');no(w,'range','','quartile');
const ty={id:'t',type:'typed',opts:[],stem:'test',notes:{},parts:[num('0.5',1,{whyHtml:'<math></math>'}),w]};S.cache['hb2/physiology'].byId.t=ty;
let tq=begin('t');assert.doesNotMatch(viewQuiz(),/data-a="check"/);onCheck();assert.equal(tq.markCount,0);tq.ans.t={0:'0.5'};assert.match(viewQuiz(),/data-a="check"/);onCheck();assert.equal(tq.markCount,1);
assert.deepEqual({...grade(ty,tq.ans.t)},{total:2,got:1,answered:1,correct:false,wrongMarks:0,missing:1});assert.match(viewQuiz(),/Left blank[^]*Interquartile Range/);
tq.ans.t={0:'"><img src=x>'};assert.doesNotMatch(viewQuiz(),/<img/);
console.log('PASS • typed answers, new practice defaults, lock, save, editable statement sets, explicit check, hidden options, legacy attempts');
