/* Every file the app can open must be in the offline list, and every listed file must exist. Run from the repository root. */
const fs=require('node:fs'),assert=require('node:assert/strict');
const sw=fs.readFileSync('sw.js','utf8'),listed=new Set([...sw.slice(0,sw.indexOf("self.addEventListener('install'")).matchAll(/'\.\/([^']+)'/g)].map(m=>m[1]));
for(const f of listed)assert.ok(fs.existsSync(f),'listed but missing: '+f);
for(const f of fs.readdirSync('data/packs').filter(x=>x.startsWith('q-')))for(const x of JSON.parse(fs.readFileSync('data/packs/'+f,'utf8')).files)listed.add(x[0]); // a course's own download
const need=new Set(['data/study.json','data/reading.json','data/glossary.json','nav.js','study.js','cards.js','sc.js']);
const walk=n=>{if(typeof n==='string'){if(n.startsWith('data/'))need.add(n)}else if(n&&typeof n==='object')Object.values(n).forEach(walk)};
walk(JSON.parse(fs.readFileSync('data/catalog.json','utf8')));
for(const m of fs.readFileSync('styles.css','utf8').matchAll(/url\(["']?\.?\/?(fonts\/[^"')]+)/g))need.add(m[1]);
for(const f of fs.readdirSync('img/hb1'))need.add('img/hb1/'+f);
assert.deepEqual([...need].filter(f=>!listed.has(f)),[]);
console.log('PASS • offline list covers',need.size,'files');
