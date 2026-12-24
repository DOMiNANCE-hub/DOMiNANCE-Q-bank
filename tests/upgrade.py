"""A student moves from an earlier version of the app to this one. Run from the repository root.
The earlier version is taken from git (default origin/main, which is live; pass another commit to change it).
Checks that everyone starts fresh while every older record stays on the device untouched (pilot.js), that records in the older
formats still open, that the new version also opens offline, and that a version left in the cache by
another branch does not stay in use. Needs Python Playwright and Chromium/Chrome."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from shutil import which
import json, re, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright, expect

ref = sys.argv[1] if len(sys.argv) > 1 else 'origin/main'
old = tempfile.mkdtemp(); new = str(Path('.').resolve()); where = [old]
subprocess.run(f'git archive {ref} | tar x -C {old}', shell=True, check=True)
name = lambda d: re.search(r"CACHE\s*=\s*'([^']+)'", Path(d, 'sw.js').read_text(encoding='utf8')).group(1)
print('from', name(old), 'to', name(new)); assert name(old) != name(new)

class Site(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass
    def end_headers(self): # what the host sends
        self.send_header('Cache-Control', 'public, max-age=0, must-revalidate'); super().end_headers()
    def translate_path(self, path):
        self.directory = where[0]; return super().translate_path(path)

server = ThreadingHTTPServer(('127.0.0.1', 0), Site); Thread(target=server.serve_forever, daemon=True).start()
root = f'http://127.0.0.1:{server.server_port}/'
qs = [q for q in json.loads(Path('data/physiology/cvs-curated.json').read_text(encoding='utf8'))['questions'] if q['type'] == 'single-best'][:3]
exe = '/opt/pw-browsers/chromium' if Path('/opt/pw-browsers/chromium').exists() else which('google-chrome')
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 800}, is_mobile=True, has_touch=True); p = ctx.new_page(); p.set_default_timeout(15000); errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    caches = lambda: p.evaluate('caches.keys()')
    def until(js, arg): # the page may reload itself while we wait
        for _ in range(180):
            try:
                if p.evaluate(js, arg): return
            except Exception as e:
                if 'context' not in str(e): raise
            p.wait_for_timeout(500)
        raise AssertionError(('never happened', js, arg))
    def study(): # a class, a saved quiz, Steeplechase cards and flashcards, as the earlier versions wrote them
        p.evaluate("()=>{localStorage.setItem('dq.year','\"hb2\"');localStorage.setItem('dq.theme','\"dark\"');localStorage.setItem('dq.sc.deck','{\"kept\":{\"r\":\"got\",\"due\":1,\"n\":1,\"streak\":1}}')}")
        p.evaluate("""([ids])=>localStorage.setItem('dq.save.hb2/physiology',JSON.stringify({courseKey:'hb2/physiology',courseTitle:'Physiology',route:{year:'hb2',sem:null,course:'physiology',courseSem:null,coll:'curated'},coll:'curated',label:'Before the update',settings:{marking:'go',markOn:'tap',xpo:false,timer:'off'},qids:ids,order:{},ans:{[ids[0]]:'A'},marked:{},flags:{},idx:1,elapsed:42,limit:null,seen:{},used:[],finished:false,started:1,savedAt:Date.now()}))""", [[q['id'] for q in qs]])
        # flashcards as the earlier versions kept them: two decks, a question with its explanation under the answer, one card Locked In
        p.evaluate("""()=>{const t=Math.floor((Date.now()-new Date().getTimezoneOffset()*6e4)/864e5),s=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
          s('dq.cards',{decks:[{id:'dA',title:'Physiology questions',from:'Physiology',at:1},{id:'dB',title:'Glossary terms',from:'glossary',at:2}],cards:{c1:{d:'dA',f:'Old question',b:'Right\\nBecause it is',o:['Wrong','Right'],a:1,q:'old-1'},c2:{d:'dB',f:'Preload',b:'Stretch before contraction',g:'preload'},c3:{d:'dB',f:'New one',b:'Never opened by anyone at all'}}});
          s('dq.cardrec',{c1:{s:3,due:t,d:t-16,h:'nnn',v:[t-30,t-23,t-16]},c2:{s:1,due:t+2,d:t-1,h:'mna',v:[]}});s('dq.carddays',{[t-1]:6,[t-2]:5})}""")
    # the earlier version, used for real: pick the class, start a quiz, answer one question
    p.goto(root); p.wait_for_function('!!navigator.serviceWorker.controller || navigator.serviceWorker.ready.then(()=>true)')
    p.evaluate("()=>{localStorage.setItem('dq.year','\"hb2\"');localStorage.setItem('dq.theme','\"dark\"');localStorage.setItem('dq.sc.deck','{\"kept\":{\"r\":\"got\",\"due\":1,\"n\":1,\"streak\":1}}')}")
    p.goto(root + '#/hb2/physiology/curated'); p.reload(); p.locator('.folder, details').first.wait_for()
    study()
    before = p.evaluate('()=>Object.assign({},localStorage)'); assert name(old) in caches(), caches()
    p.evaluate("caches.open('dq-v187').then(c=>c.put('/app.js',new Response('broken')))") # another branch used this number

    where[0] = new
    p.goto(root + '#/home'); p.reload()
    until('n=>caches.keys().then(k=>k.includes(n))', name(new)); p.wait_for_timeout(1200)
    p.wait_for_timeout(1500); p.reload(); expect(p.locator('.years')).to_be_visible(); expect(p.locator('#app')).not_to_contain_text('Before the update') # everyone starts fresh
    raw = '()=>Object.assign({},localStorage)' # the device's own list, not the app's
    assert p.evaluate('()=>localStorage.getItem("dq.year")') is None; after = p.evaluate(raw); lost = {k for k, v in before.items() if after.get(k) != v}; assert not lost, lost # and nothing older was changed
    study(); was = json.loads(before['dq.cardrec']); p.reload(); expect(p.locator('.fy.go')).to_contain_text('Before the update')
    now, v1 = [json.loads(p.evaluate('k=>localStorage.getItem(k)', k)) for k in ('dq.cardrec', 'dq.cardrec.v1')]; assert v1 == was and {k: (r['due'], r['d']) for k, r in now.items()} == {k: (r['due'], r['d']) for k, r in was.items()} and now['c1']['lk'] and now['c2']['h'] == 'mnp', now
    assert p.evaluate('[DQCore.dueCount(),DQCore.freshCount(),DQCore.lockedCount(),DQCore.streaks(5).now]') == [1, 1, 1, 2]
    # the connection goes straight after the update, before this question file is saved again: the earlier copy answers
    assert p.evaluate("n=>caches.open(n).then(c=>c.match('./data/physiology/cvs-curated.json')).then(r=>!!r)", name(old))
    ctx.set_offline(True); p.evaluate("n=>caches.open(n).then(c=>c.delete('./data/physiology/cvs-curated.json'))", name(new))
    p.reload(); p.locator('.fy.go').click(); expect(p.locator('.qstem')).to_be_visible(); ctx.set_offline(False); p.goto(root + '#/home'); p.reload()
    until('n=>caches.keys().then(k=>k.includes(n)&&k.filter(x=>/^dq-v\\d+$/.test(x)).length===1)', name(new)) # the earlier copy goes once everything is saved
    # and with no connection at all, once the app has fetched the question files again (it starts about 6 s after opening)
    until("i=>caches.open('dq-pack-'+i).then(c=>c.match('./manifest')).then(r=>!!r)", 'q-hb2-physiology')
    ctx.set_offline(True); p.reload(); expect(p.locator('.fy.go')).to_contain_text('Before the update')
    p.locator('.fy.go').click(); expect(p.locator('.qstem')).to_be_visible()
    # flashcards with no connection: the due card is marked, its old explanation is behind it, and the answer is kept
    p.goto(root + '#/flashcards'); expect(p.locator('.fchero h2')).to_have_text('1 card due'); p.locator('[data-a="fcreview"]').click(); p.locator('.fccard .opt', has_text='Right').click(); expect(p.locator('.fcres2')).to_contain_text('Correct'); p.locator('.fcx summary').first.click(); expect(p.locator('.fcx[open]')).to_contain_text('Because it is'); p.reload(); expect(p.locator('.fcres2')).to_be_visible(); assert p.evaluate("JSON.parse(localStorage.getItem('dq.cardrec')).c1.s") == 4; p.locator('[data-a="fccontinue"]').click(); p.locator('[data-a="fcfinish"]').click()
    p.goto(root + '#/study'); expect(p.locator('.tlist a').first).to_be_visible()
    p.locator('[data-a="stcat"][data-v="gloss"]').click(); expect(p.locator('.az')).to_be_visible()
    assert not {k for k, v in before.items() if p.evaluate(raw).get(k) != v}; assert not errors, errors
    b.close(); print('upgrade ok')
