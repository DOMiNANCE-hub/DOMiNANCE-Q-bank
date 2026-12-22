/* Flashcard scheduling and statuses. Run from the repository root with Node. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const mem={},clock={day:100},store={get:(k,d)=>k in mem?JSON.parse(mem[k]):d,set:(k,v)=>{mem[k]=JSON.stringify(v)}};
const window={DQ:{store,esc:String,nl:String,I:{},wrap:String,toast(){},go(){},shuffle:a=>a.slice(),snd:{play(){}},dayOf:()=>clock.day,wordsMatch:(a,b)=>a===b,headBar:String,render(){}}};
vm.runInNewContext(fs.readFileSync('cards.js','utf8'),{window,document:{}});
const {mark,statusOf,checkFor,saveQuestion}=window.DQCards,rec=id=>store.get('dq.cardrec',{})[id],on=(d,id,m,v)=>{clock.day=d;mark(id,m,v)};
assert.equal(statusOf(undefined),0);
on(100,'a','n');assert.equal(rec('a').due,101);assert.equal(statusOf(rec('a')),1);
on(100,'a','n');assert.equal(rec('a').s,0); // a second mark the same day changes nothing
on(101,'a','n');assert.equal(rec('a').due,104);on(104,'a','a');assert.equal(rec('a').due,107); // Almost keeps the same gap
on(107,'a','n');assert.equal(rec('a').due,114);on(114,'a','n');on(130,'a','n');on(165,'a','n');assert.equal(rec('a').due,200);
assert.equal(statusOf(rec('a')),1); // tapping Nailed it never locks a card in
on(200,'b','n',true);on(201,'b','n',true);assert.equal(statusOf(rec('b')),1);on(204,'b','n',true);assert.equal(statusOf(rec('b')),3);
on(211,'b','m',true);assert.equal(statusOf(rec('b')),3);assert.equal(rec('b').due,212);on(212,'b','m',true);assert.equal(statusOf(rec('b')),2);assert.equal(rec('b').v.length,0);
on(213,'b','n',true);on(214,'b','n',true);assert.equal(statusOf(rec('b')),1);
assert.equal(checkFor({b:'Left atrium'}),'typed');assert.equal(checkFor({b:'The pressure in the left atrium falls'}),'');assert.equal(checkFor({b:'x',o:['x','y']}),'choice');
const q={id:'q1',stem:'s',opts:[{k:'A',t:'one'},{k:'B',t:'two'}],ans:'B',why:'because',notes:{}};
assert.equal(saveQuestion(q,'Physiology'),'Physiology questions');assert.equal(saveQuestion(q,'Physiology'),false);
const x=store.get('dq.cards');assert.equal(x.decks.length,1);assert.deepEqual(Object.values(x.cards)[0],{d:x.decks[0].id,f:'s',b:'two\nbecause',o:['one','two'],a:1,q:'q1'});
console.log('PASS • card schedule, statuses, checks and saved questions');
