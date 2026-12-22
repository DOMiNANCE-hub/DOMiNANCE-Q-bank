// Inject the app's Supabase JS v2 client. This module has no credentials or startup effects.
const requireValue = (ok, why = 'Invalid practice state') => { if (!ok) throw Error(why); };
const object = x => x && typeof x === 'object' && !Array.isArray(x);
const fields = (obj, names) => Object.fromEntries(names.filter(k => Object.hasOwn(obj,k)).map(k => [k,obj[k]]));
const safeId = id => typeof id === 'string' && /^[a-z0-9][a-z0-9_.:-]{0,199}$/i.test(id)
  && !['constructor','prototype','__proto__'].includes(id);
const validCourse = c => typeof c === 'string' && /^hb[1-3](\.sem[12])?\/[a-z0-9-]{1,64}(\.sem[12])?(~[a-z0-9][a-z0-9_.:-]{0,199})?$/.test(c);
const count = n => Number.isSafeInteger(n) && n >= 0;
const label = s => typeof s === 'string' && s.length <= 2048;
const cleanMap = (obj, keys, test) => {
  requireValue(object(obj));
  for (const [key,val] of Object.entries(obj)) requireValue(keys.has(key) && test(val,key));
  return structuredClone(obj);
};

// Only these existing practice fields may leave the browser. Do not scan storage.
export function practiceSnapshot(course, input) {
  requireValue(validCourse(course) && object(input) && Array.isArray(input.history));
  const [base,slot]=course.split('~');
  requireValue(!slot || input.history.length===0,'History belongs to the base course');
  const history = input.history.slice(0,30).map(h => {
    requireValue(object(h) && count(h.at) && count(h.pct) && h.pct<=100 && count(h.got) &&
      count(h.total) && h.total>=h.got && label(h.label) && ['past','curated','review','quiz'].includes(h.coll));
    return fields(h,['at','coll','label','pct','got','total']);
  });
  const a=input.attempt;
  if (a===null) return {attempt:null,history};
  requireValue(object(a) && a.courseKey===base && (a.slot ?? base)===course && object(a.route) && object(a.settings));
  const r=fields(a.route,['year','sem','course','courseSem','coll']);
  const key=r.year+(r.sem?'.'+r.sem:'')+'/'+r.course+(r.courseSem?'.'+r.courseSem:'');
  requireValue(typeof r.year==="string" && typeof r.course==="string" && key===base && /^hb[1-3]$/.test(r.year) && /^[a-z0-9-]+$/.test(r.course) &&
    [r.sem,r.courseSem].every(v=>v==null || ['sem1','sem2'].includes(v)) &&
    ['curated','past','quiz','review'].includes(r.coll) && a.coll===r.coll && label(a.label) && label(a.courseTitle));
  requireValue(Array.isArray(a.qids) && a.qids.length>0 && a.qids.length<=10000 &&
    a.qids.every(safeId) && count(a.idx) && a.idx<a.qids.length && a.finished===false);
  const ids=new Set(a.qids);
  requireValue(ids.size===a.qids.length && object(a.order));
  const order={};
  for (const id of ids) {
    const opts=a.order[id];
    requireValue(Array.isArray(opts) && opts.every(safeId) && new Set(opts).size===opts.length);
    order[id]=[...opts];
  }
  const ans=cleanMap(a.ans,ids,(value,id)=> typeof value==='string' ? order[id].includes(value) :
    object(value) && Object.entries(value).every(([k,v])=>order[id].length
      ? order[id].includes(k) && ['T','F'].includes(v)
      : /^(0|[1-9][0-9]{0,2})$/.test(k) && label(v)));
  const marked=cleanMap(a.marked,ids,v=>typeof v==='boolean');
  const flags=cleanMap(a.flags,ids,v=>typeof v==='boolean');
  const settings=fields(a.settings,['marking','checkSets','markOn','xpo','timer','hideOpts']);
  requireValue(['go','end'].includes(settings.marking) && ['check','tap'].includes(settings.markOn) &&
    ['off','auto','custom'].includes(settings.timer) && typeof settings.xpo==='boolean' &&
    (settings.hideOpts===undefined || typeof settings.hideOpts==='boolean') &&
    (settings.checkSets===undefined || typeof settings.checkSets==='boolean'));
  const nums=['elapsed','streak','best','wrongRun','markCount','started','savedAt'];
  requireValue(nums.every(k=>count(a[k])) && (a.limit===null || count(a.limit)));
  const attempt={attemptId:safeId(a.attemptId)?a.attemptId:'legacy-'+a.started,...fields(a,[...nums,'courseKey','courseTitle','coll','label','limit']),
    route:r,settings,qids:[...a.qids],idx:a.idx,order,ans,marked,flags,finished:false,
    warned:a.warned===true,timeUp:a.timeUp===true,lastComment:Number.isSafeInteger(a.lastComment)?a.lastComment:-9,
    seen:a.seen?.halfway ? {halfway:1} : {},used:[]};
  if(slot)attempt.slot=course;
  if(a.logged)attempt.logged=cleanMap(a.logged,ids,v=>v===1);
  if(a.shown)attempt.shown=cleanMap(a.shown,ids,v=>typeof v==='boolean');
  if(a.seen?.last) attempt.seen.last=1;
  return {attempt,history};
}

export function guestSnapshot(storage, course) {
  requireValue(validCourse(course),'Unknown course');
  const reader=(key,empty)=>JSON.parse(storage.getItem(key+course) ?? empty);
  return practiceSnapshot(course,{attempt:reader('dq.save.','null'),history:course.includes('~')?[]:reader('dq.hist.','[]')});
}

// One pending snapshot per account and save slot. The durable row survives a lost
// response. Never replace an unacknowledged edit behind the student's back.
export async function openOutbox(factory=globalThis.indexedDB) {
  const db=await new Promise((resolve,reject)=>{
    const req=factory.open('dominance.practice.v1',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('pending');
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
  function transact(mode,fn) {
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('pending',mode);
      const request=fn(tx.objectStore('pending'));
      tx.oncomplete=()=>resolve(request.result);
      tx.onabort=()=>reject(tx.error || Error('Local save aborted'));
    });
  }
  return {
    get:key=>transact('readonly',s=>s.get(key)),
    add:(key,value)=>transact('readwrite',s=>s.add(value,key)),
    replace:(key,id,edit)=>transact('readwrite',s=>{
      const req=s.get(key);
      req.onsuccess=()=>{
        if(req.result?.id!==id || !id)return;
        if(edit)s.put(edit,key);
        else s.delete(key);
      };
      return req;
    }),
    close:()=>db.close()
  };
}
export function accounts(client, outbox) {
  const auth=client.auth;
  let generation=0, active, disposed=false;
  const listener=auth.onAuthStateChange((event,session)=>{
    const next=session?.user?.id;
    if(event==='SIGNED_OUT' || event==='USER_DELETED' || (active && active!==next)) generation++;
    active=next;
  });
  const unpack=({data,error})=>{if(error)throw error;return data};
  const bind=async ()=>{
    const start=generation;
    const {user}=unpack(await auth.getUser());
    requireValue(user?.id,'Sign in first');
    requireValue(!disposed && generation===start && (!active || active===user.id),'Account changed');
    const owner=active=user.id;
    const current=()=>requireValue(generation===start,'Account changed. Reconnect before continuing.');
    const key=course=>[owner,course];
    async function rpc(course,extra={}) {
      current();
      requireValue(validCourse(course),'Unknown course');
      const result=unpack(await client.rpc('dq_practice_v1',{p_owner:owner,p_course:course,...extra}));
      current();
      requireValue(count(result?.revision) && ['read','conflict','saved','replayed','unchanged'].includes(result.status),'Invalid sync response');
      if(result.snapshot!==null)result.snapshot=practiceSnapshot(course,result.snapshot);
      return result;
    }
    async function exchange(course,id,edit) {
      current();
      const previous=await outbox.replace(key(course),id,edit);
      current();
      requireValue(id && previous?.id===id,'Pending save changed. Refresh first.');
    }
    async function stage(course,snapshot,base,previousId) {
      current();
      requireValue(count(base),'A known revision is required');
      const edit={id:crypto.randomUUID(),base,snapshot:practiceSnapshot(course,snapshot)};
      if(previousId){
        const pending=await outbox.get(key(course));
        requireValue(pending?.base===base,'Revision changed');
        await exchange(course,previousId,edit);
        return edit.id;
      }
      try {await outbox.add(key(course),edit)}
      catch(e){if(e.name==='ConstraintError')throw Error('Pending save exists. Sync it first.');throw e}
      current();
      return edit.id;
    }
    async function flush(course){
      current();
      const edit=await outbox.get(key(course)); current();
      if(!edit)return {status:'empty'};
      const result=await rpc(course,{p_base:edit.base,p_write:edit.id,p_snapshot:edit.snapshot});
      if(result.status==='conflict')return {...result, pending:edit};
      requireValue(result.status==='unchanged' ||
        (['saved','replayed'].includes(result.status) && result.revision===edit.base+1),'Missing acknowledgement');
      const cleared=await outbox.replace(key(course),edit.id);
      current();
      if(cleared?.id!==edit.id)return {status:'refresh'};
      return result;
    }
    return {
      owner,read:course=>rpc(course),stage,flush,
      async importGuest(course,storage,confirmed) {
        current();
        requireValue(confirmed===true,'Confirm whose guest progress this is');
        const local=guestSnapshot(storage,course);
        if(!local.attempt&&!local.history.length)return {status:'empty'};
        await stage(course,local,0);
        return flush(course);
      },
      async keepCloud(course,pendingId,revision) {
        const remote=await rpc(course);
        requireValue(remote.revision===revision && revision>0,'Cloud save changed. Review again.');
        await exchange(course,pendingId);
        return remote;
      },
      async keepLocal(course,pendingId,revision) {
        current();
        const pending=await outbox.get(key(course));
        requireValue(pendingId && pending?.id===pendingId && count(revision) && revision>pending.base,
          'Review the latest conflict first');
        await exchange(course,pendingId,{...pending,id:crypto.randomUUID(),base:revision});
        return flush(course);
      }
    };
  };
  return {
    requestCode:async email=>{unpack(await auth.signInWithOtp({email:email.trim()}))},
    verifyCode:async(email,token)=>{
      unpack(await auth.verifyOtp({email:email.trim(),token:token.trim(),type:'email'}));
      return bind();
    },
    bind,
    signOut:async()=>{generation++;unpack(await auth.signOut({scope:'local'}))},
    dispose:()=>{generation++;disposed=true;listener.data.subscription.unsubscribe()}
  };
}
