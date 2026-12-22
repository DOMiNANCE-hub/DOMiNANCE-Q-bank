/* Progress records and spaced review. Run from the repository root with Node. No packages or network required. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8'),stop=app.indexOf('  let adminHold =');
assert.ok(stop>0,'Review the event binding boundary if app.js moved');
const memory=new Map(),clock={now:Date.UTC(2026,0,10,12)};
class FakeDate extends Date{constructor(...a){super(...(a.length?a:[clock.now]))}static now(){return clock.now}getTimezoneOffset(){return 0}}
const context={window:{DQNav:()=>({tab:()=>'home',ui:()=>({}),entry:()=>({h:'#/home'}),go(){},swap(){},back(){},ext:()=>false})},navigator:{},Date:FakeDate,setTimeout(){},location:{},document:{getElementById:()=>null,querySelectorAll:()=>[]},localStorage:{
 get length(){return memory.size},key:i=>[...memory.keys()][i],getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)}};
vm.runInNewContext(app.slice(0,stop)+`
render=()=>{}; SND.play=()=>{};
window.t={S,store,buildAttempt,onPick,finish,learn,dueIds,recordedCourses,dayStreak,dayOf,getSetup,viewProgress};
})();`,context);
const {S,store,buildAttempt,onPick,finish,learn,dueIds,recordedCourses,dayStreak,dayOf,getSetup,viewProgress}=context.window.t;
const r={year:'hb2',course:'physiology',coll:'curated'},ck='hb2/physiology',opts=[{k:'A',t:'a'},{k:'B',t:'b'}];
const byId={};for(const id of ['x','y','z'])byId[id]={id,type:'sba',opts,ans:'A',stem:'s',notes:{},topic:'t'};
S.catalog={years:[{id:'hb2',title:'HB2',status:'live',courses:[{id:'physiology',title:'Physiology',status:'live'},{id:'biochemistry',title:'Biochemistry',status:'live',semesters:[{id:'sem1'}]}]}]};
S.route=r;S.cache[ck]={byId,topics:[{id:'t',title:'Topic <b>'}],curated:Object.values(byId),past:[]};
const plain=x=>JSON.parse(JSON.stringify(x)),rec=()=>plain(store.get('dq.rec.'+ck,{})),later=d=>{clock.now+=d*864e5};
const sit=(ids,ans)=>{S.route=r;const a=S.attempt=buildAttempt(r,ids,getSetup(),'f');ids.forEach((id,i)=>{a.idx=i;onPick(ans[i])});return a};

// a right first answer is recorded and never scheduled; a miss is due the next day
let a=sit(['x','y'],['A','B']);const day=dayOf(clock.now);
assert.equal(rec().x.due,undefined);assert.deepEqual([rec().y.n,rec().y.c,rec().y.ok,rec().y.due],[1,0,0,day+1]);
// finishing, or finishing again from a stale copy, adds no second credit
const copy=plain(a);finish();assert.equal(rec().x.n,1);S.attempt=copy;finish();assert.equal(rec().x.n,1);assert.equal(store.get('dq.days',{})[day],2);
assert.equal(dueIds(ck).length,0);
// right again the same day does not move the review on
sit(['y'],['A']);assert.equal(rec().y.due,day+1);assert.equal(rec().y.ok,1);
// three passes on their days (1, then 3, then 7 days later) clear it
later(1);assert.deepEqual([...dueIds(ck)],['y']);sit(['y'],['A']);assert.equal(rec().y.due,day+4);sit(['y'],['A']);assert.equal(rec().y.due,day+4);
later(3);sit(['y'],['A']);assert.equal(rec().y.due,day+11);later(7);sit(['y'],['A']);assert.equal(rec().y.due,undefined);
// a later miss brings it back from the start
sit(['y'],['B']);assert.deepEqual([rec().y.r,rec().y.due],[0,day+12]);
// a session saved before progress existed is counted once, when it finishes
S.route=r;const old=S.attempt=buildAttempt(r,['z'],getSetup(),'old');delete old.logged;old.ans.z='A';old.marked.z=true;finish();assert.equal(rec().z.n,1);
// ordinary courses do not write the weekly-quiz mistakes list
assert.equal(store.keys('dq.miss.').length,0);
// old mixed Biochemistry sessions are kept but not listed; other years are not mixed in
store.set('dq.rec.hb2/biochemistry',{q:{n:1,c:1,ok:1}});store.set('dq.rec.hb2/biochemistry.sem1',{});store.set('dq.rec.hb1.sem1/bmc',{});
assert.deepEqual([...recordedCourses('hb2')].sort(),['hb2/biochemistry.sem1',ck]);
// study days need five answers; today does not break the run before it is over
const t=dayOf(clock.now);assert.equal(dayStreak({[t-1]:5,[t-2]:9,[t-3]:4}),2);assert.equal(dayStreak({[t]:5,[t-1]:5}),2);assert.equal(dayStreak({[t-2]:5}),0);
assert.match(viewProgress({year:'hb2',view:'progress'}),/Physiology/);assert.doesNotMatch(viewProgress({year:'hb2'}),/<b>Topic <b>/);
console.log('PASS • one credit per answer, 1-3-7 day review, old sessions, study days');
