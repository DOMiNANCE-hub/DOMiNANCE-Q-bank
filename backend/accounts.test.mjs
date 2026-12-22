import test, {before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {IDBFactory} from 'fake-indexeddb';
import {createClient} from '@supabase/supabase-js';
import {accounts, guestSnapshot, openOutbox, practiceSnapshot} from './accounts.mjs';

const db=new PGlite();
const course='hb2/physiology';
const a=crypto.randomUUID(), b=crypto.randomUUID();
before(async()=>{
  await db.exec(`
    create role authenticated nologin;
    create role anon nologin;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
    $$;
    grant usage on schema auth to authenticated;
    insert into auth.users values ('${a}'), ('${b}');
  `);
  await db.exec(await readFile(new URL('./progress.sql',import.meta.url),'utf8'));
});
after(()=>db.close());
function run(id,sql,params=[]) {
  return db.transaction(async tx=>{
    await tx.exec(id?'set local role authenticated':'set local role anon');
    if(id)await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[id]);
    return (await tx.query(sql,params)).rows;
  });
}
async function rpc(id,p){
  const rows=await run(id,'select public.dq_practice_v1($1,$2,$3,$4,$5) as result',
    [p.p_owner,p.p_course,p.p_base??null,p.p_write??null,JSON.stringify(p.p_snapshot)??null]);
  return rows[0].result;
}
const history=n=>({attempt:null,history:[{at:n,label:'Topic',coll:'past',pct:50,got:1,total:2}]});
function quiz(){
  return {...history(1),attempt:{courseKey:course,courseTitle:'Physiology',label:'Topic',
    route:{year:'hb2',sem:null,course:'physiology',courseSem:null,coll:'curated'},coll:'curated',
    settings:{marking:'go',checkSets:true,markOn:'tap',xpo:true,timer:'off',hideOpts:true},
    qids:['q1','q2'],order:{q1:['B','A'],q2:['A','B']},ans:{q1:'B',q2:{A:'T',B:'F'}},
    marked:{q1:true},shown:{q1:true},flags:{q2:true},idx:1,elapsed:30,limit:null,warned:false,
    timeUp:false,streak:0,best:0,wrongRun:0,markCount:1,lastComment:-9,used:[],seen:{},
    finished:false,started:100,savedAt:200}};
}
function guest(data){
  const values=new Map([['dq.save.'+course,JSON.stringify(data.attempt)],['dq.hist.'+course,JSON.stringify(data.history)]]);
  return {getItem:k=>{assert.ok(values.has(k));return values.get(k)}};
}
// Real JS client, all HTTP replaced with deterministic test responses. No emails leave this process.
async function device(id=a,factory=new IDBFactory()){
  const box=await openOutbox(factory);
  const user={id,email:id+'@example.test',aud:'authenticated',app_metadata:{},user_metadata:{}};
  const flags={};
  const fetch=async(url,opt)=>{
    const path=new URL(url).pathname;
    const body=opt.body?JSON.parse(opt.body):{};
    if(path==='/auth/v1/otp'){assert.equal(body.email,user.email);return Response.json({})}
    if(path==='/auth/v1/verify'){
      assert.equal(body.type,'email');
      if(body.token!=='123456')return Response.json({message:'Invalid code'},{status:400});
      return Response.json({access_token:'fixture',refresh_token:'fixture',expires_in:3600,token_type:'bearer',user});
    }
    if(path==='/auth/v1/logout')return new Response(null,{status:204});
    if(path==='/auth/v1/user')return Response.json(user);
    assert.equal(path,'/rest/v1/rpc/dq_practice_v1');
    if(flags.offline)return Response.json({message:'offline'},{status:400});
    const result=await rpc(id,body);
    if(flags.lost){flags.lost=false;return Response.json({message:'response lost'},{status:400})}
    return Response.json(result);
  };
  const client=createClient('https://fixture.invalid','public-fixture',{
    global:{fetch}, auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
  });
  const api=accounts(client,box);
  const login=()=>api.verifyCode(user.email,'123456');
  return {box,api,flags,login,email:user.email,close(){api.dispose();box.close()}};
}

test('legacy end marking, option order and hidden choices survive. Extra fields stay local',()=>{
  const input=quiz();
  input.attempt.privateNote='omit';
  input.attempt.settings.report='omit';
  input.history[0].extra='omit';
  const clean=guestSnapshot(guest(input),course);
  assert.ok(!JSON.stringify(clean).includes('omit'));
  assert.deepEqual(clean.attempt.shown,{q1:true});
  assert.equal(clean.attempt.settings.hideOpts,true);
  assert.deepEqual(clean.attempt.order,input.attempt.order);
  input.attempt.settings={marking:'end',markOn:'check',timer:'off',xpo:false};
  assert.deepEqual(practiceSnapshot(course,input).attempt.settings,input.attempt.settings);
});
test('foreign questions, bad routes and invalid choices fail before upload',()=>{
  for(const change of [{idx:2},{ans:{q1:'Z'}},{flags:{unknown:true}},{courseKey:'hb2/anatomy'}])
    assert.throws(()=>practiceSnapshot(course,{...quiz(),attempt:{...quiz().attempt,...change}}));
});
test('email request, invalid code, guest consent, import and retry',async()=>{
  const d=await device();
  await d.api.requestCode(' '+d.email+' ');
  await assert.rejects(d.api.verifyCode(d.email,'000000'));
  const student=await d.login();
  const storage=guest(quiz());
  await assert.rejects(student.importGuest(course,storage,false),/Confirm/);
  assert.equal((await student.read(course)).revision,0);
  assert.equal((await student.importGuest(course,storage,true)).status,'saved');
  assert.equal((await student.importGuest(course,storage,true)).status,'unchanged');
  const result=await student.read(course);
  assert.equal(result.revision,1);
  assert.deepEqual(result.snapshot,guestSnapshot(storage,course));
  d.close();
});
test('anonymous calls, wrong owner and cross-student rows are denied',async()=>{
  const p={p_owner:a,p_course:course};
  await assert.rejects(rpc(null,p),/permission denied/);
  await assert.rejects(rpc(b,p),/Account changed/);
  assert.equal((await rpc(b,{...p,p_owner:b})).snapshot,null);
  assert.equal((await run(a,'select * from dq_private.practice')).length,1);
  assert.equal((await run(b,'select * from dq_private.practice')).length,0);
  assert.equal((await run(b,'update dq_private.practice set revision=99 returning *')).length,0);
});
test('Postgres rejects oversized and malformed saves',async()=>{
  const p={p_owner:a,p_course:'hb1.sem1/medical-genetics',p_write:crypto.randomUUID(),p_base:0};
  for(const snapshot of [{...history(1),extra:0},quiz(),{attempt:null,history:['a'.repeat(1048577)]}])
    await assert.rejects(rpc(a,{...p,p_snapshot:snapshot}),/constraint/);
});

test('reopening the browser and replaying a lost reply does not double count',async()=>{
  const factory=new IDBFactory();
  const d=await device(a,factory), st=await d.login();
  const base=(await st.read(course)).revision;
  await st.stage(course,history(10),base);
  d.flags.lost=true;
  await assert.rejects(st.flush(course));
  d.close();
  const again=await device(a,factory), resumed=await again.login();
  assert.equal((await resumed.flush(course)).status,'replayed');
  assert.equal((await resumed.flush(course)).status,'empty');
  assert.equal((await resumed.read(course)).revision,base+1);
  again.close();
});
test('two offline edits replace only their own pending copy',async()=>{
  const d=await device(), st=await d.login();
  const base=(await st.read(course)).revision;
  const id=await st.stage(course,history(11),base);
  d.flags.offline=true;
  await assert.rejects(st.flush(course));
  await assert.rejects(st.stage(course,history(15),base),/Pending/);
  await st.stage(course,history(12),base,id);
  await assert.rejects(st.stage(course,history(13),base,id),/changed/);
  d.flags.offline=false;
  assert.deepEqual((await st.flush(course)).snapshot,history(12));
  d.close();
});
test('stale device never overwrites a newer save, and either choice checks revision',async()=>{
  const left=await device(),right=await device();
  const one=await left.login(),two=await right.login();
  const v=(await one.read(course)).revision;
  await one.stage(course,history(20),v);
  const pending=await two.stage(course,history(21),v);
  await one.flush(course);
  const conflict=await two.flush(course);
  assert.equal(conflict.status,'conflict');
  assert.deepEqual(conflict.pending.snapshot,history(21));
  assert.deepEqual(conflict.snapshot,history(20));
  await one.stage(course,history(22),v+1);
  await one.flush(course);
  await assert.rejects(two.keepCloud(course,pending,v+1),/changed/);
  const next=await two.keepLocal(course,pending,v+1);
  assert.equal(next.status,'conflict');
  assert.deepEqual(next.snapshot,history(22));
  const remote=await two.keepCloud(course,next.pending.id,next.revision);
  assert.equal((await two.flush(course)).status,'empty');
  assert.deepEqual(remote.snapshot,history(22));
  const fresh=await two.importGuest(course,guest(quiz()),true);
  assert.equal(fresh.status,'conflict');
  const saved=await two.keepLocal(course,fresh.pending.id,fresh.revision);
  assert.deepEqual(saved.snapshot,practiceSnapshot(course,quiz()));
  left.close();right.close();
});
test('sign-out invalidates old handlers and a second user cannot flush the first queue',async()=>{
  const factory=new IDBFactory();
  const d=await device(a,factory), first=await d.login();
  await first.stage(course,history(30),(await first.read(course)).revision);
  await d.api.signOut();
  await assert.rejects(first.flush(course),/Account changed/);
  const other=await device(b,factory), second=await other.login();
  assert.equal((await second.flush(course)).status,'empty');
  assert.equal((await second.read(course)).revision,0);
  const back=await d.login();
  assert.deepEqual((await back.flush(course)).snapshot,history(30));
  await assert.rejects(first.read(course),/Account changed/);
  d.close();other.close();
});
test('account deletion removes associated cloud records',async()=>{
  await db.query('delete from auth.users where id=$1',[a]);
  assert.equal((await db.query('select * from dq_private.practice where owner=$1',[a])).rows.length,0);
});

test('typed answers and prior credit survive a topic review without copying course history',()=>{
  const input=quiz(), attempt=input.attempt;
  const slot=course+'~review.cvs';
  attempt.slot=slot;
  attempt.coll=attempt.route.coll='review';
  attempt.logged={q1:1};
  attempt.order.q2=[];
  attempt.ans.q2={0:'-2.5',1:'37%'};
  const restored=guestSnapshot({getItem(key){
    assert.equal(key,'dq.save.'+slot);
    return JSON.stringify(attempt);
  }},slot);
  assert.deepEqual(restored.attempt.ans,attempt.ans);
  assert.deepEqual(restored.attempt.logged,{q1:1});
  assert.deepEqual(restored.history,[]);
  assert.throws(()=>practiceSnapshot(course,input));
  assert.throws(()=>practiceSnapshot(slot,input));
});

test('Genetics quizzes and 400-question simulation occupy separate slots',async()=>{
  const base='hb1.sem1/medical-genetics';
  for(const name of ['gen-quiz-1','gen-quiz-3','exam']){
    const slot=base+'~'+name, attempt=quiz().attempt;
    Object.assign(attempt,{slot,courseKey:base,courseTitle:'Genetics',label:name,coll:'quiz',
      route:{year:'hb1',sem:'sem1',course:'medical-genetics',coll:'quiz'}});
    if(name==='exam'){
      attempt.settings.marking='end';
      attempt.settings.timer='custom';
      attempt.limit=7200;
      for(let i=3;i<=400;i++){attempt.qids.push('q'+i);attempt.order['q'+i]=['A','B']}
    }
    const p_snapshot=practiceSnapshot(slot,{attempt,history:[]});
    const result=await rpc(b,{p_owner:b,p_course:slot,p_base:0,p_write:crypto.randomUUID(),p_snapshot});
    assert.equal(result.status,'saved');
    assert.deepEqual(result.snapshot,p_snapshot);
  }
  assert.equal((await rpc(b,{p_owner:b,p_course:base+'~gen-quiz-1'})).snapshot.attempt.label,'gen-quiz-1');
  assert.equal((await rpc(b,{p_owner:b,p_course:base+'~exam'})).snapshot.attempt.qids.length,400);
  assert.equal((await rpc(b,{p_owner:b,p_course:base})).revision,0);
});
