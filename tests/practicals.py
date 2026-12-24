"""Anatomy practicals: practice, recall, the exam bell, the specimen viewer, old links and old sessions. Run from the repository root:
python3 tests/practicals.py [widths]"""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from shutil import which
import json, re, sys, traceback
from playwright.sync_api import sync_playwright, expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet); Thread(target=server.serve_forever, daemon=True).start(); root = f'http://127.0.0.1:{server.server_port}/'; SC = '#/hb2/anatomy/sc'
D = {k: {s['id']: s for s in json.load(open(f'data/practicals/{k}.json'))['stations']} for k in ('gross', 'micro')}
class App:
    def __init__(self, b, w, scheme='light', time=None, seed=None, motion='reduce'):
        self.ctx = b.new_context(viewport={'width': w, 'height': 780}, is_mobile=w < 500, has_touch=w < 500, color_scheme=scheme, reduced_motion=motion, service_workers='block', timezone_id='Africa/Accra'); self.ctx.add_init_script(path='pilot.js'); self.w = w
        self.p = p = self.ctx.new_page(); p.set_default_timeout(8000); self.errors = []; p.on('pageerror', lambda e: self.errors.append(str(e)))
        if time: p.clock.install(time=time)
        p.goto(root + 'manifest.webmanifest'); p.evaluate('o=>Object.keys(o).forEach(k=>localStorage.setItem(k,JSON.stringify(o[k])))', {'dq.year': 'hb2', 'dq.intro': True, **(seed or {})})
    def get(self, k): return self.p.evaluate('k=>JSON.parse(localStorage.getItem(k))', k)
    def go(self, h): self.p.goto(root + h); self.p.wait_for_function("window.DQ&&DQ.route()&&!document.querySelector('.loading')")
    def tap(self, a, x=''): self.p.locator(f'[data-a="{a}"]{x}:visible').first.click()
    def fits(self): over = self.p.evaluate("document.documentElement.scrollWidth-innerWidth"); assert over <= 1, f'{over}px too wide'
    def done(self): assert not self.errors, self.errors; self.ctx.close()
    def begin(self, mode='practice', n=3, topic='heart', d='gross'):
        p = self.p; self.go(SC); p.locator('.pxtopics').wait_for(); self.tap('pxdisc', f'[data-v="{d}"]'); self.tap('pxmode', f'[data-v="{mode}"]'); self.tap('pxtopic', f'[data-v="{topic}"]'); self.tap('pxsheet', '[data-v="pxset"]')
        c = p.locator('[data-a=pxopt][data-k=n][data-v=custom]')
        if c.count(): c.click(); p.locator('.sheet input[type=number]').first.fill(str(n))
        self.tap('pxstart'); p.wait_for_function("location.hash==='#/practical/run'"); return self.get('dq.pr.run')

def viewer(b, w):
    a = App(b, w); p = a.p; sid = next(i for i, s in D['gross'].items() if len(s.get('pins', [])) == 3 and s['t'] == 'heart'); run = {'v': 1, 'id': 'v', 'route': {'year': 'hb2', 'course': 'anatomy'}, 'd': 'gross', 'mode': 'practice', 'fu': False, 'ids': [sid], 'label': 'x', 'idx': 0, 'ans': {}, 'shown': {}, 'rate': {}, 'started': 1}
    p.evaluate("r=>localStorage.setItem('dq.pr.run',JSON.stringify(r))", run); a.go('#/practical/run'); expect(p.locator('.stgin [data-pin]')).to_have_count(3); a.fits(); p.wait_for_function("[...document.querySelectorAll('.stgin img')].every(i=>i.naturalWidth)")
    # where each pin's tip falls on the photo, as a share of the photo, whatever the zoom or rotation
    at = """()=>{const im=document.querySelector('.stgin img'),W=im.offsetWidth,H=im.offsetHeight,svg=document.querySelector('.stgin svg'),vb=svg.viewBox.baseVal;return {same:im.offsetParent===svg.parentElement||im.parentElement===svg.parentElement,pts:[...document.querySelectorAll('[data-pin] .tip')].map(t=>[t.cx.baseVal.value/vb.width,t.cy.baseVal.value/vb.height]),scr:[...document.querySelectorAll('[data-pin] .tip')].map(t=>{const r=t.getBoundingClientRect(),m=new DOMMatrix(getComputedStyle(document.querySelector('.stgin')).transform);return [r.x+r.width/2,r.y+r.height/2]}),tf:document.querySelector('.stgin').style.transform}}"""
    one = p.evaluate(at); assert one['same']; assert [[round(x, 3) for x in q] for q in one['pts']] == [[round(q['x'], 3), round(q['y'], 3)] for q in D['gross'][sid]['pins']]
    p.locator('.stgbox').click(); p.locator('[data-stg=in]').click(); p.locator('[data-stg=cw]').click(); p.wait_for_timeout(300); two = p.evaluate(at); assert two['tf'] != one['tf']
    # the distance between pins grows by one factor, so the photo and its pins moved as one piece
    dist = lambda s: [((s[i][0] - s[j][0]) ** 2 + (s[i][1] - s[j][1]) ** 2) ** .5 for i, j in ((0, 1), (0, 2), (1, 2))]; r = [y / x for x, y in zip(dist(one['scr']), dist(two['scr']))]; assert max(r) - min(r) < .02 and r[0] > 1.05, r
    p.locator('[data-stg=fit]').click(); p.wait_for_timeout(300); assert p.evaluate(at)['tf'] in (one['tf'], one['tf'].strip()), p.evaluate(at)['tf']
    body = p.locator('#app').inner_text(); name = D['gross'][sid]['name']; alts = p.evaluate("[...document.querySelectorAll('img')].map(i=>i.alt+' '+i.title).join('|')")
    for q in D['gross'][sid]['q']:
        if q['t'] == 's': assert q['a'].lower() not in body.lower().replace(q['x'].lower(), '') and q['a'].lower() not in alts.lower(), q['a']
    assert name not in body and name not in alts and '.webp' not in body and not p.get_by_text(re.compile('next view|other view', re.I)).count(); a.done()

def practice(b, w):
    a = App(b, w, 'dark'); p = a.p; r = a.begin(n=3); assert len(r['ids']) == 3
    key = lambda: p.locator('[data-px=ans]').first.get_attribute('data-k'); first = key(); q = next(x for x in D['gross'][r['ids'][0]]['q'] if first.endswith('|' + x['k']))
    p.locator('[data-px=ans]').first.fill('  ' + q['a'].upper() + '  '); p.locator('.stgbox').click() if p.locator('.stgbox').count() else None; a.tap('pxmove', '[data-v="1"]'); a.tap('pxmove', '[data-v="-1"]'); assert key() == first and p.locator('[data-px=ans]').first.input_value().strip() == q['a'].upper()
    assert not p.locator('.pxans,.bubble,.agent').count() # nothing is marked and nobody comments before the end
    p.reload(); assert p.locator('[data-px=ans]').first.input_value().strip() == q['a'].upper()
    a.tap('pxmove', '[data-v="1"]'); a.tap('pxmove', '[data-v="1"]'); p.locator('[data-px=ans]').first.fill('Mothr'); p.keyboard.press('Enter'); p.locator('.stgbox').click() if p.locator('.stgbox').count() else None; a.tap('pxfinish'); a.tap('pxfinish', '[data-v="now"]') if p.locator('.sheet').count() else None
    p.locator('.scorecard').wait_for(); a.fits(); h = a.get('dq.pr.hist'); assert len(h) == 1 and h[0]['got'] == 1 and h[0]['total'] == 2, h
    at = a.get('dq.pr.att.' + h[0]['id']); p.click('a:has-text("Review stations")'); p.locator('.pxrv').first.wait_for(); a.fits(); shown = p.locator('.pxrv').all_inner_texts(); assert len(shown) == 3 and D['gross'][at['ids'][0]]['q'][0]['x'] in shown[0]
    p.go_back(); a.tap('pxretry'); p.wait_for_function("location.hash==='#/practical/run'"); assert a.get('dq.pr.run')['ids'] == [at['ids'][2]]; a.done()

def recall(b, w):
    a = App(b, w); p = a.p; a.begin('recall', 2)
    for i in range(2): a.tap('pxreveal'); expect(p.locator('.pxans').first).to_be_visible(); a.tap('pxrate', f'[data-v="{1 + 3 * i}"]')
    a.tap('pxfinish'); expect(p.locator('.fcrated')).to_contain_text('Missed it'); at = a.get('dq.pr.hist')[0]; assert at['pct'] is None and a.get('dq.pr.att.' + at['id'])['rate']; a.done() # ratings never become marks

def exam(b, w):
    T0 = '2026-12-01T09:00:00'; a = App(b, w, time=T0); p = a.p; r = a.begin('exam', 4); secs = r['secs'] * 1000; pos = p.locator('.pos'); expect(pos).to_have_text('Station 1 of 4')
    p.evaluate("()=>{window.bells=[];const x=setInterval(()=>{},1e9);new MutationObserver(()=>{const b=document.getElementById('pxbell');if(b&&b.className==='on'&&bells.at(-1)!==b.textContent)bells.push(b.textContent)}).observe(document.body,{childList:true,subtree:true,attributes:true,characterData:true})}")
    assert not p.locator('[data-a=pxmove],[data-a=pxgoto],[data-a=pxfinish]').count() # finished early: only waiting is possible
    p.locator('[data-px=ans]').first.fill('early'); p.clock.run_for(secs - 5000); expect(pos).to_have_text('Station 1 of 4'); p.clock.run_for(6000); expect(pos).to_have_text('Station 2 of 4'); assert p.locator('[data-px=ans]').first.input_value() == ''
    assert p.evaluate('bells').__len__() == 1, p.evaluate('bells')
    # locked phone: the timers stop, the clock does not. Two bells pass; one lands on station 4, once
    p.clock.fast_forward(secs * 2); p.clock.run_for(1200); expect(pos).to_have_text('Station 4 of 4'); assert len(p.evaluate('bells')) == 2, p.evaluate('bells')
    p.reload(); expect(p.locator('.pos')).to_have_text('Station 4 of 4'); p.locator('[data-px=ans]').first.fill('last'); p.clock.fast_forward(secs * 5); p.clock.run_for(2000); p.locator('.scorecard').wait_for()
    p.clock.run_for(5000); h = a.get('dq.pr.hist'); assert len(h) == 1 and a.get('dq.pr.run') is None; at = a.get('dq.pr.att.' + h[0]['id']); assert at['ended'] - at['started'] <= secs * 4 + 60000 and [k.split('|')[0] for k in at['ans']] == [at['ids'][0], at['ids'][3]], at['ans']
    p.go_back(); p.wait_for_timeout(300); assert len(a.get('dq.pr.hist')) == 1; a.done()

def links(b, w):
    a = App(b, w); p = a.p
    for old in ('', '/gross', '/gross/set/gset-1', '/grossorig/set/oset-3', '/mock', '/mock/set/mock-past', '/mock/set/mock-orig', '/mock/sys/neck', '/past', '/originals', '/originals/sys/cvs', '/theory', '/mcq', '/nothing/at/all'):
        a.go(SC + old); expect(p.locator('h1')).to_have_text('Anatomy practicals'); assert not p.locator('.banner:has-text("could not")').count(), old; a.fits()
    a.go(SC + '/theory'); expect(p.locator('#app')).to_contain_text('Stations without a photo'); a.done()
    # a session started in the old version opens where it was and can be finished
    old = {'v': 2, 'route': {'year': 'hb2', 'course': 'anatomy'}, 'coll': 'gross', 'label': 'Legacy session', 'settings': {'mode': 'practice', 'timer': 'off', 'answer': 'type', 'show': 'all'}, 'keys': ['gross|GP-OL23', 'gross|WITHDRAWN-1'], 'idx': 0, 'typed': {'gross|GP-OL23:c': {'text': 'baroreceptor'}}, 'shown': {}, 'rating': {}, 'requeued': {}, 'left': None, 'started': 1}
    a = App(b, w, seed={'dq.sc.run': old, 'dq.sc.deck': {'gross|GP-OL23': {'r': 'got', 'due': 1, 'n': 1, 'streak': 1}}}); p = a.p; a.go('#/sc/run'); expect(p.locator('input[data-key="gross|GP-OL23:c"]')).to_have_value('baroreceptor'); a.tap('screveal'); a.tap('scnext'); assert a.get('dq.sc.deck'); a.done()

def written(b, w):
    a = App(b, w); p = a.p; a.go(SC); a.tap('pxwritten'); a.tap('pxsheet', '[data-v="pxset"]'); a.tap('pxstart'); p.wait_for_function("location.hash==='#/practical/run'"); expect(p.locator('.pxlead,.pxparts').first).to_be_visible(); assert not p.locator('.stg').count(); a.fits(); a.done()

tests = [viewer, practice, recall, exam, links, written]; bad = 0
with sync_playwright() as pw:
    exe = '/opt/pw-browsers/chromium' if Path('/opt/pw-browsers/chromium').exists() else which('google-chrome'); b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
    for w in map(int, [x for x in sys.argv[1:] if x.isdigit()] or (320, 390, 820, 1280)):
        for t in tests:
            if len(sys.argv) > 1 and not sys.argv[-1].isdigit() and t.__name__ not in sys.argv: continue
            try: t(b, w); print(w, t.__name__, 'ok')
            except Exception as e: bad += 1; print('FAIL', w, t.__name__, traceback.extract_tb(e.__traceback__)[1].lineno, str(e)[:500].replace('\n', ' '))
    b.close()
sys.exit(bool(bad))
