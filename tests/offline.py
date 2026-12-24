"""First-year courses, Study and Flashcards open with no connection. Run from the repository root."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright, expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
Thread(target=server.serve_forever, daemon=True).start()
root = f'http://127.0.0.1:{server.server_port}/'
exe = '/opt/pw-browsers/chromium' if Path('/opt/pw-browsers/chromium').exists() else which('google-chrome')
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 780}); ctx.add_init_script(path='pilot.js'); p = ctx.new_page(); p.set_default_timeout(8000); errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    # an earlier version left a saved copy and a study record behind
    p.goto(root + 'manifest.webmanifest')
    p.evaluate("async()=>{localStorage.setItem('dq.hist.keep','[1]');const c=await caches.open('dq-v186');await c.put('/data/catalog.json',new Response('{}'))}")
    p.goto(root + '#/home'); p.wait_for_function('navigator.serviceWorker.controller', timeout=20000)
    p.evaluate("navigator.serviceWorker.controller.postMessage({type:'WARM'})")
    want = p.evaluate("""async()=>{const s=await(await fetch('sw.js')).text();return [...s.slice(0,s.indexOf("self.addEventListener('install'")).matchAll(/'\\.\\/([^']+)'/g)].map(m=>m[1])}""")
    for _ in range(120):
        if p.evaluate("""async want=>{const k=(await caches.keys()).find(x=>/^dq-v\\d+$/.test(x)&&x!=='dq-v186');if(!k)return false;const c=await caches.open(k);for(const u of want)if(!await c.match('/'+u))return false;return true}""", want): break
        p.wait_for_timeout(500)
    else: raise AssertionError('offline files were not all saved')
    assert 'dq-v186' not in p.evaluate('caches.keys()'); assert p.evaluate("localStorage.getItem('dq.hist.keep')") == '[1]'
    courses = p.evaluate("""async()=>{const c=await(await fetch('data/catalog.json')).json();const o=[];c.years.find(y=>y.id==='hb1').semesters.forEach(s=>s.courses.forEach(x=>{if(x.status==='live')o.push(s.id+'/'+x.id)}));return o}""")
    # each class and semester prepares its own courses when it is chosen
    for y, s in [('hb1', 'sem1'), ('hb1', 'sem2'), ('hb2', '')]:
        p.evaluate("([y,s])=>{localStorage.setItem('dq.year',JSON.stringify(y));if(s)localStorage.setItem('dq.sem.'+y,JSON.stringify(s))}", [y, s]); p.goto(root + '#/home'); p.reload(); p.wait_for_function('window.DQPacks', timeout=20000)
        for _ in range(240):
            if p.evaluate("async()=>{const l=DQ.classCourses(JSON.parse(localStorage.getItem('dq.year')));for(const k of l)if((await DQPacks.status(/gsl/.test(k)?'gsl':DQPacks.qpack(k))).state!=='ready')return false;return l.length>0}"): break
            p.wait_for_timeout(250)
        else: raise AssertionError('courses were not saved: ' + y + s)
    server.shutdown(); server.server_close(); ctx.set_offline(True)
    for c in courses:
        p.evaluate("s=>{localStorage.setItem('dq.year','\"hb1\"');localStorage.setItem('dq.sem.hb1',JSON.stringify(s))}", c.split('/')[0])
        p.goto(root + '#/home'); p.goto(root + '#/hb1/' + c); p.locator('.tlist a,button.row,.gshero').first.wait_for(); p.reload()
        expect(p.locator('h1')).to_be_visible(); assert not p.get_by_text('could not load').count(), c
        assert p.locator('.tlist a,button.row,.gshero').first.wait_for() is None, c
    p.evaluate("localStorage.setItem('dq.year','\"hb2\"')"); p.goto(root + '#/hb2/physiology/study/cardiac-cycle'); expect(p.locator('.topicsheet h3')).to_be_visible()
    p.goto(root + '#/study'); p.reload(); expect(p.locator('.tlist a').first).to_be_visible(); p.locator('[data-v="gloss"]').click(); expect(p.locator('.terms button').first).to_be_visible()
    p.goto(root + '#/flashcards'); p.reload(); expect(p.get_by_text('Your first cards')).to_be_visible()
    assert p.evaluate("async()=>(await fetch('img/hb1/tlc.svg')).ok")
    assert not errors, errors
    print('offline ok:', ', '.join(courses)); b.close()
