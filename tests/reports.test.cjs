/* Question reports: what the service stores, repeats, and who may read them. Blob storage is a stand-in; no network. */
const Module=require('node:module'),assert=require('node:assert/strict'),path=require('node:path');
const files=new Map();let down=false,seenList=true;
const blob={async put(name,body,o){if(down)throw Error('storage unavailable');const p=o.addRandomSuffix?name.replace(/(\.\w+)$/,'-'+files.size+'$1'):name;if(files.has(p)&&!o.allowOverwrite)throw Error('This blob already exists');files.set(p,body);return{url:'https://blob.test/'+p,pathname:p}},
  async list({prefix}){if(down)throw Error('storage unavailable');return{blobs:[...files.keys()].filter(k=>seenList&&k.startsWith(prefix)).map(p=>({url:'https://blob.test/'+p,pathname:p,uploadedAt:new Date(0).toISOString()})),hasMore:false}}};
const load=Module._load;Module._load=(n,...a)=>n==='@vercel/blob'?blob:load(n,...a);
globalThis.fetch=async u=>({ok:true,json:async()=>JSON.parse(files.get(u.replace('https://blob.test/','')))});console.error=()=>{};
const report=require(path.resolve('api/report.js')),inbox=require(path.resolve('api/reports.js'));
const call=(fn,method,body,headers={})=>new Promise(done=>{const res={code:200,setHeader(){},status(c){this.code=c;return this},json(j){done({code:this.code,...j})}};fn({method,body,headers},res)});
(async()=>{
  const REASONS=['Incorrect answer','Incorrect explanation','Ambiguous question','Typographical error','Missing or incorrect image','Duplicate question','Other'];
  const app=require('node:fs').readFileSync('app.js','utf8');for(const r of REASONS)assert.ok(app.includes("'"+r+"'"),r+' is offered in the app');
  const body=(id,reason)=>({id,qid:'dq-cvs-001',reason,note:'n',topic:'t'});
  // nothing is called stored while storage is missing or down
  delete process.env.BLOB_READ_WRITE_TOKEN;let r=await call(report,'POST',body('rp-aaaaaaaa','Other'));assert.equal(r.code,503);assert.notEqual(r.stored,true);
  process.env.BLOB_READ_WRITE_TOKEN='x';down=true;r=await call(report,'POST',body('rp-aaaaaaaa','Other'));assert.equal(r.code,500);assert.notEqual(r.stored,true);down=false;assert.equal(files.size,0);
  // each reason is stored once, and a repeat with the same id adds nothing
  for(const [i,x] of REASONS.entries()){r=await call(report,'POST',body('rp-reason-'+i+'0',x));assert.deepEqual([r.code,r.stored],[200,true],x)}
  assert.equal(files.size,7);r=await call(report,'POST',body('rp-reason-00',REASONS[0]));assert.deepEqual([r.stored,r.duplicate,files.size],[true,true,7]);
  seenList=false;r=await call(report,'POST',body('rp-reason-00',REASONS[0]));assert.deepEqual([r.stored,files.size],[true,7],'two sends at the same moment');seenList=true;
  // the Steeplechase and phones on the old version still get through; invented reasons and ids that try to escape do not
  r=await call(report,'POST',{qid:'x',reason:'Wrong answer key'});assert.equal(r.stored,true);assert.equal(files.size,8);
  assert.equal((await call(report,'POST',{qid:'x',reason:'Nonsense'})).code,400);assert.equal((await call(report,'GET')).code,405);
  await call(report,'POST',{...body('../../secret-file','Other')});assert.ok([...files.keys()].every(k=>/^reports\/[\w-]+\.json$/.test(k)));
  // only the administrator's key opens the inbox or changes a status
  delete process.env.ADMIN_KEY;assert.equal((await call(inbox,'GET')).code,503);process.env.ADMIN_KEY='correct-horse';
  assert.equal((await call(inbox,'GET')).code,401);assert.equal((await call(inbox,'GET',null,{'x-admin-key':'wrong-horse!!'})).code,401);assert.equal((await call(inbox,'POST',{status:'resolved',urls:['a']},{'x-admin-key':'nope'})).code,401);
  const key={'x-admin-key':'correct-horse'};r=await call(inbox,'GET',null,key);assert.equal(r.items.length,9);assert.ok(REASONS.every(x=>r.items.some(i=>i.reason===x&&i.status==='pending')));
  const url=r.items.find(i=>i.reason==='Duplicate question').url;r=await call(inbox,'POST',{status:'resolved',urls:[url]},key);assert.equal(r.ok,true);
  r=await call(inbox,'GET',null,key);assert.equal(r.items.find(i=>i.url===url).status,'resolved');assert.equal(r.items.length,9);
  console.log('PASS • seven reasons, storage down, repeats stored once, old senders, admin key, status (stand-in storage)');
})().catch(e=>{console.log(e);process.exit(1)});
