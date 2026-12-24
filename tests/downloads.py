"""Downloads of the student's own courses: order, checks, Wi-Fi, consent, Data Saver, low storage, updates and a restart without a
connection. Run from the repository root: python3 tests/downloads.py [part ...]"""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from shutil import which
import json, os, sys
from playwright.sync_api import sync_playwright, expect

os.makedirs('/tmp/shots', exist_ok=True)
S = {'seen': [], 'cut': None, 'broken': None, 'swap': {}}
class Site(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
    def give(self, b, kind='application/json'): self.send_response(200); self.send_header('content-type', kind); self.send_header('content-length', str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        path = self.path.split('?')[0]
        if '?h=' in self.path:
            S['seen'].append(path)
            if S['cut'] is not None:
                if S['cut'] <= 0: self.send_error(503); return
                S['cut'] -= 1
            if S['broken'] == path: self.give(b'{"questions":[]}'); return # a proxy or a half file: valid JSON, but not the file
        if path in S['swap']: self.give(S['swap'][path]); return
        super().do_GET()
server = ThreadingHTTPServer(('127.0.0.1', 0), Site); Thread(target=server.serve_forever, daemon=True).start(); root = f'http://127.0.0.1:{server.server_port}/'
exe = '/opt/pw-browsers/chromium' if Path('/opt/pw-browsers/chromium').exists() else which('google-chrome')
NET = "(()=>{const t=%s,c=new EventTarget();c.type=t;c.saveData=false;c.effectiveType='4g';Object.defineProperty(navigator,'connection',{get:()=>c});window.__net=x=>{c.type=x;c.dispatchEvent(new Event('change'))}})();"
PHYS = 'q-hb2-physiology'; TEXT = [PHYS, 'q-hb2-anatomy', 'q-hb2-biochemistry-sem1', 'q-hb2-biochemistry-sem2']; READY = "async l=>{if(!window.DQPacks)return false;for(const i of l)if((await DQPacks.status(i)).state!=='ready')return false;return true}"
errors = []
def phone(b, net=None, extra='', year='hb2', **kw):
    S.update(seen=[], cut=None, broken=None, swap={}); ctx = b.new_context(**dict({'viewport': {'width': 390, 'height': 780}}, **kw)); ctx.add_init_script(path='pilot.js'); ctx.add_init_script((NET % json.dumps(net)) + extra)
    p = ctx.new_page(); p.set_default_timeout(20000); p.on('pageerror', lambda e: errors.append(str(e))); p.goto(root + 'manifest.webmanifest')
    p.evaluate("y=>{localStorage.setItem('dq.year',JSON.stringify(y));localStorage.setItem('dq.sem.hb1','\"sem1\"');localStorage.setItem('dq.intro','true')}", year); p.goto(root + '#/home'); p.wait_for_function('navigator.serviceWorker.controller'); return ctx, p
def until(p, js, arg=None, t=60000): # wait_for_function does not wait for a promise's value
    for _ in range(t // 250):
        if p.evaluate(js, arg): return
        p.wait_for_timeout(250)
    raise AssertionError('never became true: ' + js[:80] + ' ' + str(arg)[:80])
ready = lambda p, l, t=60000: until(p, READY, l, t)
sc = lambda: [x for x in S['seen'] if '/img/sc/' in x]

def text(b): # questions first and by themselves, on mobile data too; nothing large; every file checked
    S['broken'] = None; ctx, p = phone(b, 'cellular'); S['broken'] = '/data/anatomy/gross-past.json'; p.reload(); ready(p, [PHYS]); p.wait_for_timeout(2500)
    x = p.evaluate("DQPacks.status('q-hb2-anatomy')"); assert x['state'] == 'part', x # the wrong file was refused, the others are kept
    n = len(S['seen']); S['broken'] = None; S['seen'].clear(); p.reload(); ready(p, TEXT); assert '/data/physiology/cvs-past.json' not in S['seen']; assert not sc(), sc()[:3]
    p.goto(root + '#/settings/storage'); expect(p.locator('.packs li', has_text='Physiology')).to_contain_text('On this device'); expect(p.get_by_text('Practical pictures wait for Wi-Fi')).to_be_visible(); p.screenshot(path='/tmp/shots/dl-390.png', full_page=True)
    p.locator('.packs li', has_text='Micrographs').get_by_role('button', name='Download').click(); expect(p.get_by_text('Waiting for Wi-Fi')).to_be_visible(); assert not sc()
    assert p.evaluate("[...document.querySelectorAll('#packbox button,#packbox .swrow label')].every(e=>e.getBoundingClientRect().height>=43)"); assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    # Wi-Fi arrives: the pictures follow. It goes again: they wait, and nothing already saved is lost.
    p.evaluate("__net('wifi')"); until(p, "()=>caches.has('dq-pack-gross')"); p.wait_for_timeout(700); p.evaluate("__net('cellular')"); p.wait_for_timeout(1200); k = len(sc()); p.wait_for_timeout(1500); assert len(sc()) == k and k > 0, (k, len(sc()))
    ctx.close()
def consent(b): # an iPhone does not say what it is connected to: one question, and only then the pictures
    ctx, p = phone(b, None); ready(p, TEXT); assert not sc(); p.wait_for_timeout(500); p.goto(root + '#/library'); p.goto(root + '#/home'); card = p.locator('.goalask', has_text='practical pictures')
    if not card.count(): p.evaluate("localStorage.removeItem('dq.askday')"); p.evaluate('DQ.render()')
    expect(card).to_be_visible(); assert p.locator('.goalask').count() == 1; p.screenshot(path='/tmp/shots/dl-ask.png'); card.get_by_role('button', name='Download').click(); expect(card).to_have_count(0); ready(p, ['gross', 'micro'], 90000); ctx.close()
def saver(b): # nothing by itself, less movement, and a tap still works
    ctx, p = phone(b, 'wifi', "if(!localStorage.getItem('dq.packs'))localStorage.setItem('dq.packs',JSON.stringify({off:{},saver:1}));"); p.wait_for_timeout(9000); assert not S['seen'], S['seen'][:3]; assert p.evaluate("document.documentElement.dataset.motion") == 'reduce'
    p.goto(root + '#/settings/storage'); row = p.locator('.packs li', has_text='Physiology'); row.get_by_role('button', name='Download').click(); expect(row).to_contain_text('On this device', timeout=30000); assert not [x for x in S['seen'] if 'physiology' not in x and 'data/past' not in x and 'data/topics' not in x], S['seen']
    p.locator('[data-pk=saver]').uncheck(); assert p.evaluate("document.documentElement.dataset.motion||''") == ''; ready(p, TEXT); ctx.close()
def full(b): # no room: a clear message, no loop, and the app and its records still work
    ctx, p = phone(b, 'wifi', "(()=>{const put=Cache.prototype.put;Cache.prototype.put=function(k,r){if(String(k.url||k).includes('?h='))return Promise.reject(new DOMException('full','QuotaExceededError'));return put.call(this,k,r)}})();"); expect(p.get_by_text('There is not enough free space for that download')).to_be_visible(timeout=30000); p.wait_for_timeout(1500); n = len(S['seen']); p.wait_for_timeout(3000); assert len(S['seen']) == n and not sc()
    p.goto(root + '#/hb2/physiology'); expect(p.locator('.tlist a,button.row').first).to_be_visible(); ctx.close()
def update(b): # one changed file: only that file is fetched, an interrupted update keeps the last complete copy, open pages read the new words
    ctx, p = phone(b, 'cellular'); ready(p, TEXT); import hashlib
    f = next(x[0] for x in json.load(open(f'data/packs/{PHYS}.json'))['files'] if x[0].endswith('past.json')); raw = open(f, encoding='utf-8').read(); q = json.loads(raw); st = next(s for s in q['sets'] if s['questions']); old = st['questions'][0]['stem'] if 'stem' in st['questions'][0] else None; key = 'stem' if old else 'q'; st['questions'][0][key] = 'CORRECTED WORDS'; new = json.dumps(q, ensure_ascii=False).encode()
    m = json.load(open(f'data/packs/{PHYS}.json')); next(x for x in m['files'] if x[0] == f)[1:] = [hashlib.sha256(new).hexdigest()[:12], len(new)]; m['v'] = 'next'; S['swap'] = {'/' + f: new, f'/data/packs/{PHYS}.json': json.dumps(m).encode()}; S['cut'] = 0; S['seen'].clear(); read = lambda: p.evaluate("async f=>(await(await fetch(f)).text()).includes('CORRECTED WORDS')", f)
    assert p.evaluate('i=>DQPacks.get(i)', PHYS) is False; ctx.set_offline(True); assert read() is False; ctx.set_offline(False); S['cut'] = None; S['seen'].clear(); assert p.evaluate('i=>DQPacks.get(i)', PHYS) is True; assert S['seen'] == ['/' + f], S['seen']; assert read() is True
    # another class: the old courses stay on the device and can be removed one by one, without touching any record
    p.evaluate("localStorage.setItem('dq.year','\"hb1\"');localStorage.setItem('dq.hist.keep','[1]')"); p.goto(root + '#/home'); p.reload(); ready(p, ['q-hb1-sem1-bmc', 'q-hb1-sem1-cell-structure']); p.goto(root + '#/settings/storage'); row = p.locator('.packs li', has_text='physiology'); expect(row).to_contain_text('another class'); row.get_by_role('button', name='Remove').click(); expect(row).to_have_count(0); assert p.evaluate("localStorage.getItem('dq.hist.keep')") == '[1]'; ctx.close()
def restart(b): # everything the list promises works after a cold start without a connection, on a slow phone, and closing mid-session loses nothing
    ctx, p = phone(b, 'cellular'); ready(p, TEXT); until(p, "async()=>{const k=(await caches.keys()).find(x=>/^dq-v\\d+$/.test(x));return !!(await(await caches.open(k)).match('/data/gsl/bank-topics.json'))}")
    ctx.set_offline(True); p.close(); p = ctx.new_page(); p.set_default_timeout(20000); p.on('pageerror', lambda e: errors.append(str(e))); c = ctx.new_cdp_session(p); c.send('Emulation.setCPUThrottlingRate', {'rate': 6}); import time; t = time.time(); p.goto(root + '#/hb2/physiology'); p.locator('.tlist a,button.row').first.wait_for(); took = time.time() - t
    p.goto(root + '#/five'); p.reload(); p.locator('.qstem').first.wait_for()
    if p.locator('.opt').count(): p.locator('.opt').first.click()
    for i in range(p.locator('[data-a=tf][data-v=T]').count()): p.locator('[data-a=tf][data-v=T]').nth(i).click()
    check = p.get_by_role('button', name='Check'); check.first.click() if check.count() else None; p.wait_for_timeout(400)
    before = p.evaluate("DQP.events().length"); assert before >= 1; p.close(); p = ctx.new_page(); p.set_default_timeout(20000); p.goto(root + '#/home'); p.locator('h1,h2').first.wait_for(); assert p.evaluate("DQP.events().length") == before; expect(p.get_by_role('button', name='Recover', exact=True)).to_be_visible(); assert 'answered' in p.locator('main,#app').first.inner_text()
    for h in ['#/flashcards', '#/progress', '#/bank', '#/saved', '#/study']: p.goto(root + h); p.wait_for_timeout(500); assert not p.get_by_text('could not load').count(), h
    p.goto(root + '#/arena'); p.wait_for_timeout(500); assert p.locator('#app,main').first.inner_text().strip(); print('  cold offline start at one sixth of this computer\'s speed: %.1f s' % took); ctx.close()

parts = {f.__name__: f for f in (text, consent, saver, full, update, restart)}
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch(); bad = 0
    for n in sys.argv[1:] or parts:
        try: parts[n](b); print(n, 'ok', flush=True)
        except Exception as e: bad = 1; print(n, 'FAILED', str(e)[:900], e.__traceback__.tb_next and e.__traceback__.tb_next.tb_lineno, flush=True)
    assert not errors, errors; b.close(); sys.exit(bad)
