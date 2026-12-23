/* Progress records and spaced review. Run from the repository root with Node. No packages or network required. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8'),stop=app.indexOf('  let adminHold =');
assert.ok(stop>0,'Review the event binding boundary if app.js moved');
const memory=new Map(),clock={now:Date.UTC(2026,0,10,12)};
class FakeDate extends Date{constructor(...a){super(...(a.length?a:[clock.now]))}static now(){return clock.now}getTimezoneOffset(){return 0}}
const context={window:{DQNav:()=>({tab:()=>'home',ui:()=>({}),entry:()=>({h:'#/home'}),go(){},swap(){},back(){},ext:()=>false})},navigator:{},Date:FakeDate,setTimeout(){},clearTimeout(){},location:{},document:{getElementById:()=>null,querySelectorAll:()=>[]},localStorage:{
 get length(){return memory.size},key:i=>[...memory.keys()][i],getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)}};
vm.createContext(context);vm.runInContext(fs.readFileSync('fc-core.js','utf8').replace(/window\.DQCore/,'window.DQCore=globalThis.DQCore'),context); // the study-day rule lives there
vm.runInContext(app.slice(0,stop)+`
render=()=>{}; SND.play=()=>{};
window.t={S,store,buildAttempt,onPick,finish,learn,dueIds,recordedCourses,dayStreak,dayOf,getSetup,viewProgress};
})();`,context);
const {S,store,buildAttempt,onPick,finish,learn,dueIds,recordedCourses,dayStreak,dayOf,getSetup,viewProgress}=context.window.t;
const r={year:'hb2',course:'physiology',coll:'curated'},ck='hb2/physiology',opts=[{k:'A',t:'a'},{k:'B',t:'b'}];
const byId={};for(const id of ['x','y','z'])byId[id]={id,type:'sba',opts,ans:'A',stem:'s',notes:{},topic:'t'};
S.catalog={years:[{id:'hb2',title:'HB2',status:'live',courses:[{id:'physiology',title:'Physiology',status:'live'},{id:'biochemistry',title:'Biochemistry',status:'live',semesters:[{id:'sem1'}]}]}]};
S.route=r;S.cache[ck]={byId,topics:[{id:'t',title:'Topic <b>'}],curated:Object.values(byId),past:[]};
const plain=x=>JSON.parse(JSON.stringify(x)),rec=()=>plain(store.get('dq.rec.'+ck,{})),later=d=>{clock.now+=d*864e5};
const sit=(ids,ans,sched)=>{S.route=r;const a=S.attempt=buildAttempt(r,ids,getSetup(),'f','',{sched});ids.forEach((id,i)=>{a.idx=i;onPick(ans[i])});return a};

// a right first answer is recorded and never scheduled; a miss is due the next day
let a=sit(['x','y'],['A','B']);const day=dayOf(clock.now);
assert.equal(rec().x.due,undefined);assert.deepEqual([rec().y.n,rec().y.c,rec().y.ok,rec().y.due],[1,0,0,day+1]);
// finishing, or finishing again from a stale copy, adds no second credit
const copy=plain(a);finish();assert.equal(rec().x.n,1);S.attempt=copy;finish();assert.equal(rec().x.n,1);assert.equal(store.get('dq.days',{})[day],2);
assert.equal(dueIds(ck).length,0);
// right in ordinary practice, or before the day, leaves the review where it is
sit(['y'],['A']);assert.equal(rec().y.due,day+1);assert.equal(rec().y.ok,1);sit(['y'],['A'],true);assert.equal(rec().y.due,day+1);
// missed on day 0, answered right in scheduled reviews on days 1, 4, 11 and 25: mastered only on day 25
const at=(n,ans,due)=>{clock.now=Date.UTC(2026,0,10+n,12);assert.deepEqual([...dueIds(ck)],['y'],'due on day '+n);const s=sit(['y'],[ans],true);assert.equal(rec().y.due,due==null?undefined:day+due,'after day '+n);return s};
const s1=plain(at(1,'A',4));assert.equal(rec().y.m,undefined);
// the same session handed in twice counts once, even from a copy that lost its own notes
const n1=rec().y.n;S.attempt=s1;finish();S.attempt=Object.assign(plain(s1),{logged:{}});finish();assert.equal(rec().y.n,n1);assert.equal(rec().y.due,day+4);
sit(['y'],['A']);assert.equal(rec().y.due,day+4); // practising it early does not hurry the plan
at(4,'A',11);at(11,'A',25);assert.equal(rec().y.m,undefined);at(25,'A',null);assert.equal(rec().y.m.length,1);assert.equal(dueIds(ck).length,0);
// a later miss starts again, wherever it is made; a missed due date waits and then moves on from the day it was done
const again=dayOf(clock.now);sit(['y'],['B']);assert.deepEqual([rec().y.r,rec().y.due],[0,again+1]);
later(9);sit(['y'],['A'],true);assert.equal(rec().y.due,again+9+3);later(3);sit(['y'],['B'],true);assert.deepEqual([rec().y.r,rec().y.due],[0,again+13]);
// the day changes at the student's own midnight, not at a 24 hour mark
clock.now=Date.UTC(2026,5,1,23,59);sit(['y'],['B']);const d0=dayOf(clock.now);assert.equal(dueIds(ck).length,0);clock.now+=60e3;assert.equal(dayOf(clock.now),d0+1);assert.deepEqual([...dueIds(ck)],['y']);
// a session saved before progress existed is counted once, when it finishes
S.route=r;const old=S.attempt=buildAttempt(r,['z'],getSetup(),'old');delete old.logged;old.ans.z='A';old.marked.z=true;finish();assert.equal(rec().z.n,1);
// ordinary courses do not write the weekly-quiz mistakes list
assert.equal(store.keys('dq.miss.').length,0);
// old mixed Biochemistry sessions are kept but not listed; other years are not mixed in
store.set('dq.rec.hb2/biochemistry',{q:{n:1,c:1,ok:1}});store.set('dq.rec.hb2/biochemistry.sem1',{});store.set('dq.rec.hb1.sem1/bmc',{});
assert.deepEqual([...recordedCourses('hb2')].sort(),['hb2/biochemistry.sem1',ck]);
// study days need five answers; today does not break the run before it is over
const t=dayOf(clock.now);const was=store.get('dq.days',{}),streak=d=>{store.set('dq.days',d);return dayStreak()};assert.equal(streak({[t-1]:5,[t-2]:9,[t-3]:4}),2);assert.equal(streak({[t]:5,[t-1]:5}),2);assert.equal(streak({[t-2]:5}),0);store.set('dq.days',was);
assert.match(viewProgress({year:'hb2',view:'progress'}),/Physiology/);assert.doesNotMatch(viewProgress({year:'hb2'}),/<b>Topic <b>/);
console.log('PASS • one credit per answer, 1-3-7-14 day review, mastery on day 25, repeats and midnight, old sessions, study days');
