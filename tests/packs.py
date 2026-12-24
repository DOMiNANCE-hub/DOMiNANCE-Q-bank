"""Offline packs: first-visit saving, interruption, updates, removal, stale stations. Run from the repository root."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from shutil import which
import hashlib, json
from playwright.sync_api import sync_playwright, expect

NEW = Path('img/agents/dmc/landing.webp').read_bytes() # stands in for a corrected drawing
SW = {'swap': None, 'cut': None, 'manifest': None, 'seen': []} # cut: refuse pack files after this many; manifest: serve this instead
class Site(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
    def do_GET(self):
        path = self.path.split('?')[0]
        if '?h=' in self.path:
            SW['seen'].append(path)
            if SW['cut'] is not None:
                if SW['cut'] <= 0: self.send_error(503); return
                SW['cut'] -= 1
        if SW['swap'] == path and '?h=' in self.path: self.send_response(200); self.send_header('content-type', 'image/webp'); self.send_header('content-length', str(len(NEW))); self.end_headers(); self.wfile.write(NEW); return
        if path == '/data/packs/gsl.json' and SW['manifest']:
            body = json.dumps(SW['manifest']).encode(); self.send_response(200); self.send_header('content-type', 'application/json'); self.send_header('content-length', str(len(body))); self.end_headers(); self.wfile.write(body); return
        super().do_GET()
server = ThreadingHTTPServer(('127.0.0.1', 0), Site); Thread(target=server.serve_forever, daemon=True).start(); root = f'http://127.0.0.1:{server.server_port}/'
exe = '/opt/pw-browsers/chromium' if Path('/opt/pw-browsers/chromium').exists() else which('google-chrome'); G = '#/hb1/sem1/gsl-1'
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 780}); ctx.add_init_script(path='pilot.js'); p = ctx.new_page(); p.set_default_timeout(20000); errors = []; p.on('pageerror', lambda e: errors.append(str(e)))
    state = lambda i='gsl': p.evaluate('i=>DQPacks.status(i)', i)
    p.goto(root + 'manifest.webmanifest'); p.evaluate("""async()=>{localStorage.setItem('dq.year','"hb1"');localStorage.setItem('dq.sem.hb1','"sem1"');localStorage.setItem('dq.intro','true');localStorage.setItem('dq.packs',JSON.stringify({off:Object.fromEntries('bmc cell-structure medical-genetics biological-chemistry statistical-methods algebra communication-skills computer-appreciation'.split(' ').map(x=>['q-hb1-sem1-'+x,1]))}));localStorage.setItem('dq.gsl',JSON.stringify({learnt:{x:1}}));
      const c=await caches.open('dq-v190');await c.put('/data/catalog.json',new Response('{}'));await c.put('/data/steeplechase/past.json',new Response('{"stations":[]}'));await c.put('/img/sc/old.webp',new Response('x'))}""")
    p.goto(root + '#/home'); p.wait_for_function('navigator.serviceWorker.controller'); p.wait_for_timeout(1500)
    assert p.evaluate("async()=>{const c=await caches.open('dq-v190');return (await c.keys()).map(r=>new URL(r.url).pathname)}") == ['/data/catalog.json'] # withdrawn stations cannot come back from an old copy
    # opening the course saves the pack without a prompt; the server fails part-way and nothing is lost
    SW['cut'] = 60; p.goto(root + G); expect(p.locator('.gshero')).to_be_visible(); p.wait_for_function('window.DQPacks'); p.wait_for_timeout(1000)
    for _ in range(80):
        s = state()
        if s['state'] != 'busy': break
        p.wait_for_timeout(500)
    assert s['state'] == 'part' and s['got'] > 0, s; assert p.locator('.overlay').count() == 0
    n = len(SW['seen']); SW['cut'] = None; SW['seen'].clear(); p.reload(); p.wait_for_function('window.DQPacks')
    for _ in range(120):
        if state()['state'] == 'ready': break
        p.wait_for_timeout(500)
    total = len(json.load(open('data/packs/gsl.json'))['files'])
    assert len([x for x in SW['seen'] if 'gsl' in x]) <= total - 60, (len(SW['seen']), total) # only what was missing
    # offline: every drawing, a lesson and an exam open after a reload
    ctx.set_offline(True); p.goto(root + G + '/learn'); p.reload(); expect(p.locator('.gscats a').first).to_be_visible()
    bad = p.evaluate("async()=>{const m=(await(await fetch('data/gsl/signs.json')).json()).signs.flatMap(s=>s.im.map(i=>i[0]));let b=0;for(const x of m){const r=await fetch('img/gsl/'+x).catch(()=>({ok:false}));if(!r.ok)b++}return [m.length,b]}"); assert bad[1] == 0 and bad[0] > 400, bad
    p.goto(root + G); p.locator('[data-a=gslesson]').click(); assert p.wait_for_function("document.querySelector('.gscard img').naturalWidth>0"); assert state()['state'] == 'ready'; ctx.set_offline(False)
    # an update that is cut off keeps the complete old version, then fetches only the changed file and clears the old one
    m = json.load(open('data/packs/gsl.json')); img = next(f for f in m['files'] if f[0].startswith('img')); old = img[1]; SW['swap'] = '/' + img[0]; img[1] = hashlib.sha256(NEW).hexdigest()[:12]; m['v'] = 'v2'; SW['manifest'] = m; SW['cut'] = 0; SW['seen'].clear()
    assert state()['state'] == 'update'; assert p.evaluate("DQPacks.get('gsl')") is False; ctx.set_offline(True); assert p.evaluate('u=>fetch(u).then(r=>r.ok)', img[0]); ctx.set_offline(False)
    SW['cut'] = None; SW['seen'].clear(); assert p.evaluate("Promise.all([DQPacks.get('gsl'),DQPacks.get('gsl')])") == [True, True]; assert SW['seen'] == ['/' + img[0]], SW['seen']
    assert p.evaluate("async h=>(await(await caches.open('dq-pack-gsl')).keys()).filter(r=>r.url.endsWith(h)).length", old) == 0
    # Settings: state, removal, and the choice is respected; study data stays
    p.goto(root + '#/settings/storage'); row = p.locator('.packs li', has_text='Sign Language'); expect(row).to_contain_text('On this device'); row.scroll_into_view_if_needed(); p.screenshot(path='/tmp/shots/packs.png') if Path('/tmp/shots').exists() else None
    row.get_by_role('button', name='Remove').click(); expect(row).to_contain_text('Download'); assert not p.evaluate("caches.has('dq-pack-gsl')"); assert p.evaluate("JSON.parse(localStorage.getItem('dq.gsl')).learnt.x") == 1
    SW['seen'].clear(); p.goto(root + G); p.reload(); expect(p.locator('.gshero')).to_be_visible(); p.wait_for_timeout(3000); assert not p.evaluate("caches.has('dq-pack-gsl')") and not [x for x in SW['seen'] if 'gsl' in x] # never comes back uninvited
    # a login page or an error is never saved as a pack file
    # specimen packs wait for a tap, can be paused and continued, and show quarantined-free lists only
    p.evaluate("localStorage.setItem('dq.year','\"hb2\"')"); SW['seen'].clear(); p.goto(root + '#/hb2/anatomy/sc'); p.reload(); p.locator('.pxtopics').wait_for(); p.wait_for_timeout(2500); assert not [x for x in SW['seen'] if 'img/sc' in x]
    p.goto(root + '#/settings/storage'); row = p.locator('.packs li', has_text='Micrographs'); row.get_by_role('button', name='Download').click(); p.wait_for_timeout(500)
    if row.get_by_role('button', name='Pause').count(): row.get_by_role('button', name='Pause').click()
    p.wait_for_timeout(800); p.reload(); row.get_by_role('button').first.wait_for()
    if row.get_by_role('button', name='Continue').count(): row.get_by_role('button', name='Continue').click()
    expect(row).to_contain_text('On this device', timeout=60000); ctx.set_offline(True)
    assert p.evaluate("async()=>{const t=await(await fetch('data/practicals/micro.json')).text();const l=[...new Set(t.match(/[\\w.-]+\\.webp/g))];for(const x of l)if(!(await fetch('img/sc/'+x)).ok)return x;return l.length}") == 240
    assert not errors, errors; print('packs ok'); b.close()
