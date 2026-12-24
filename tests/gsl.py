"""Ghanaian Sign Language: lessons, Sign Identification, simulations, cards and progress. Run from the repository root:
python3 tests/gsl.py [widths]"""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from shutil import which
import json, re, sys, traceback
from playwright.sync_api import sync_playwright, expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet); Thread(target=server.serve_forever, daemon=True).start(); root = f'http://127.0.0.1:{server.server_port}/'; B = '#/hb1/sem1/gsl-1'; CK = 'hb1.sem1/gsl-1'
SIGNS = {s['id']: s for s in json.load(open('data/gsl/signs.json'))['signs']}; Q = {q['id']: q for f in ('signs', 'theory') for q in json.load(open(f'data/gsl/bank-{f}.json'))['questions']}
class App:
    def __init__(self, b, w, scheme='light', time=None, seed=None, motion='reduce'):
        self.ctx = b.new_context(viewport={'width': w, 'height': 780}, is_mobile=w < 500, has_touch=w < 500, color_scheme=scheme, reduced_motion=motion, service_workers='block', timezone_id='Africa/Accra'); self.ctx.add_init_script(path='pilot.js'); self.w = w
        self.p = p = self.ctx.new_page(); p.set_default_timeout(8000); self.errors = []; p.on('pageerror', lambda e: self.errors.append(str(e)))
        if time: p.clock.install(time=time)
        p.goto(root + 'manifest.webmanifest'); p.evaluate('o=>Object.keys(o).forEach(k=>localStorage.setItem(k,JSON.stringify(o[k])))', {'dq.year': 'hb1', 'dq.sem.hb1': 'sem1', 'dq.intro': True, **(seed or {})})
    def get(self, k): return self.p.evaluate('k=>JSON.parse(localStorage.getItem(k))', k)
    def go(self, h): self.p.goto(root + h); self.p.wait_for_function("window.DQ&&DQ.route()&&!document.querySelector('.loading')")
    def tap(self, a, x=''): self.p.locator(f'[data-a="{a}"]{x}:visible').first.click()
    def fits(self): over = self.p.evaluate("document.documentElement.scrollWidth-innerWidth"); assert over <= 1, f'{over}px too wide'
    def done(self): assert not self.errors, self.errors; self.ctx.close()
    def bank(self): self.go(B); self.tap('gsbank', '.gsq'); self.p.locator('.gstiles').wait_for()
    def att(self): return self.p.evaluate("(()=>{const a=DQ.state().attempt;return {qids:a.qids,idx:a.idx,ans:a.ans,sim:a.settings.marking}})()")

def lesson(b, w):
    a = App(b, w); p = a.p; a.go(B); a.fits(); assert a.get('dq.days') is None; a.tap('gslesson'); p.wait_for_function("location.hash.endsWith('/lesson')"); assert a.get('dq.gsl')['run']['n'] == 10 and a.get('dq.days') is None # opening counts for nothing
    for i in range(4): a.tap('gsnext')
    p.reload(); expect(p.locator('.pos')).to_have_text('New sign 5 of 10'); a.go('#/home'); p.locator('.fy.go', has_text='Learn 10 signs').click(); expect(p.locator('.pos')).to_have_text('New sign 5 of 10')
    for i in range(6): a.tap('gsnext')
    assert a.get('dq.days') is None and not a.get('dq.gsl')['learnt'] # nor do the signs without the check
    for i in range(10):
        x = a.get('dq.gsl')['run']; assert len(set(x['opts'])) == 4 and x['ids'][x['i']] in x['opts']; me = SIGNS[x['ids'][x['i']]]
        for o in x['opts']: assert o == me['id'] or not {t.lower() for t in SIGNS[o]['ac']} & {t.lower() for t in me['ac']}
        assert p.locator('.gscard img').get_attribute('alt') == 'Drawing of the sign'; pick = me['id'] if i else next(o for o in x['opts'] if o != me['id']); p.locator(f'[data-a=gspick][data-v="{pick}"]').click(); a.fits(); a.tap('gsnext')
    expect(p.locator('.pos')).to_have_text('Check 11 of 11'); x = a.get('dq.gsl')['run']; p.locator(f'[data-a=gspick][data-v="{x["ids"][10]}"]').click(); a.tap('gsnext'); expect(p.locator('.gsdone')).to_contain_text('9 of 10')
    day = a.get('dq.days'); assert list(day.values()) == [10] and len(a.get('dq.gsl')['learnt']) == 10; p.reload(); assert a.get('dq.days') == day
    a.tap('gslesson'); expect(p.locator('.pos')).to_have_text('New sign 1 of 10')
    for i in range(10): a.tap('gsnext')
    for i in range(10): x = a.get('dq.gsl')['run']; p.locator(f'[data-a=gspick][data-v="{x["ids"][x["i"]]}"]').click(); a.tap('gsnext')
    assert a.get('dq.days') == day and len(a.get('dq.gsl')['learnt']) == 20; a.done() # the streak is counted once a day

def remainder(b, w):
    ids = list(SIGNS); a = App(b, w, seed={'dq.gsl': {'learnt': {i: 1 for i in ids[:-3]}}}); p = a.p; a.go(B); expect(p.locator('.gshero')).to_contain_text('next 3 signs'); a.tap('gslesson'); assert a.get('dq.gsl')['run']['ids'] == ids[-3:]
    for i in range(3): a.tap('gsnext')
    while not p.locator('.gsdone').count(): x = a.get('dq.gsl')['run']; p.locator(f'[data-a=gspick][data-v="{x["ids"][x["i"]]}"]').click(); a.tap('gsnext')
    assert len(a.get('dq.gsl')['learnt']) == len(ids); assert not p.locator('[data-a=gslesson]').count(); a.tap('gsclose'); expect(p.locator('.gshero')).to_contain_text('You have met every sign'); a.done()

def study(b, w):
    a = App(b, w, 'dark'); p = a.p; a.go('#/study'); p.locator('.modtile').click(); p.locator('.tile', has_text='Learn Signs').click(); expect(p.locator('.gscats a')).to_have_count(15); a.fits(); p.locator('.gscats a').nth(1).click(); a.fits(); p.locator('.gsgrid button').nth(1).click()
    pos = p.locator('#gspos'); expect(pos).to_have_text('2 of 24'); title = p.locator('#sh-t').inner_text(); p.locator('.gsswipe').evaluate("e=>e.scrollLeft=e.clientWidth*2"); expect(pos).to_have_text('3 of 24'); assert p.locator('#sh-t').inner_text() != title # a swipe
    p.locator('.gsswipe').focus(); p.keyboard.press('ArrowLeft'); expect(pos).to_have_text('2 of 24'); p.keyboard.press('Escape'); expect(p.locator('.sheet')).to_have_count(0)
    a.go(B + '/sentences'); expect(p.locator('#app')).to_contain_text('not video'); a.tap('gssent'); expect(p.locator('.gscard')).to_contain_text('Text exercise')
    for i in range(14): p.locator('[data-a=gspick]').first.click(); a.tap('gsnext')
    expect(p.locator('.gsdone')).to_contain_text('of 14 right'); a.tap('gsclose'); a.go(B + '/theory'); expect(p.locator('.tlist li')).to_have_count(13); p.locator('.tlist a').first.click(); expect(p.locator('.gsqa li')).to_have_count(13); a.fits(); a.done()

def typed(b, w):
    a = App(b, w); p = a.p; a.bank(); a.fits(); a.tap('gsident'); expect(p.locator('.avail')).to_contain_text(str(sum(1 for q in Q.values() if q.get('sign')))); a.tap('setupcount', '[data-v="20"]'); a.tap('start'); p.locator('.qfig.sign').wait_for(); at = a.att(); assert len(set(at['qids'])) == 20
    assert not p.locator('.opt').count() and not p.locator('.agent').count(); body = p.locator('#app').inner_text() # no choices outside Study
    look = {i: {SIGNS and o for o in Q} for i in ()}; groups = [set(l['ids']) for l in json.load(open('data/gsl/signs.json'))['looks']]
    for x, y in zip(at['qids'], at['qids'][1:]): assert not any(x in g and y in g for g in groups), (x, y) # similar signs are kept apart
    for i, wrong in enumerate([lambda s: '  ' + s.upper().replace(' ', '   ') + ' ', lambda s: s[:-1] + 'qz', lambda s: s + '.']):
        q = Q[a.att()['qids'][i]]; ans = (q['parts'][0]['accept'] or [q['parts'][0]['answer']])[-1] if i == 0 else q['parts'][0]['answer']; p.locator('.tin').first.fill(wrong(ans)); p.keyboard.press('Enter'); expect(p.locator('.tpart.ok' if i == 0 else '.tpart.no')).to_have_count(1); a.fits(); p.locator('.qnav .main').click()
    # another verified sign: both drawings are shown
    q = Q[a.att()['qids'][3]]; o = next(x for x in Q.values() if x.get('sign') and x['id'] != q['id'] and x['parts'][0]['answer'] in ('YESTERDAY', 'MOTHER', 'WATER') and x['parts'][0]['answer'] != q['parts'][0]['answer']); p.locator('.tin').first.fill(o['parts'][0]['answer']); p.keyboard.press('Enter'); expect(p.locator('.gscmp figure')).to_have_count(2); expect(p.locator('.gscmp')).to_contain_text(o['parts'][0]['answer']); a.fits(); a.done()

def feedback(b, w):
    a = App(b, w, seed={'dq.prefs': None}); p = a.p; a.bank(); p.evaluate("localStorage.removeItem('dq.prefs')"); a.tap('gsident'); a.tap('setupcount', '[data-v="10"]'); a.tap('start'); p.locator('.qfig.sign').wait_for(); q = Q[a.att()['qids'][0]]; txt = p.locator('#app').inner_text(); alt = p.locator('.qfig img').first.get_attribute('alt')
    ans = q['parts'][0]['answer']; assert len(ans) < 3 or not re.search(r'\b' + re.escape(ans) + r'\b', txt + ' ' + alt, re.I), (ans, alt)
    while not p.locator('[data-a=hintq]').count(): p.locator('.qnav .main').click()
    a.tap('hintq'); expect(p.locator('.gshint')).to_be_visible(); a.done()

def recall(b, w):
    a = App(b, w); p = a.p; a.bank(); a.tap('gsident'); a.tap('setuphow', '[data-v="recall"]'); a.tap('start'); p.locator('[data-a=gsreveal]').wait_for(); assert not p.locator('.tin,.opt').count()
    for i in range(10): a.tap('gsreveal'); a.tap('gsrate', f'[data-v="{i % 4 + 1}"]')
    expect(p.locator('.fcrated')).to_contain_text('Nailed it'); assert a.get('dq.rec.' + CK) is None and a.get('dq.hist.' + CK) is None and len(a.get('dq.gsl')['recall']) == 10; a.fits(); a.done()

def sim(b, w):
    a = App(b, w, time='2026-12-01T09:00:00'); p = a.p; a.bank(); a.tap('gsexam'); expect(p.locator('.sheet')).to_contain_text('video section, which is not included'); a.fits(); a.tap('gssim', '[data-v="quick"]'); p.locator('.qfig.sign').wait_for(); at = a.att(); assert len(at['qids']) == 35 and all(Q[i].get('sign') for i in at['qids'][:23]) and not any(Q[i].get('sign') for i in at['qids'][23:]); expect(p.locator('.timer')).to_have_text('23:00')
    assert not p.locator('[data-a=hintq],.agent,.bubble').count(); ans = Q[at['qids'][0]]['parts'][0]['answer']; p.locator('.tin').first.fill(ans); a.tap('flagq'); assert not p.locator('.tpart.ok,.tpart.no').count()
    a.tap('navigator'); p.locator('.sheet .dot').nth(34).click(); expect(p.locator('.pos')).to_contain_text('35 of 35'); p.locator('.opt').first.click(); assert not p.locator('.opt.ok,.opt.no').count(); p.clock.run_for(60000); p.reload(); expect(p.locator('.pos')).to_contain_text('35 of 35')
    a.tap('navigator'); p.locator('.sheet .chip', has_text='Flagged').click(); expect(p.locator('.sheet .dot')).to_have_count(1); p.locator('.sheet .dot').click(); assert p.locator('.tin').first.input_value() == ans; t = p.locator('.timer').inner_text(); assert t.startswith('21:') or t.startswith('22:0'), t
    a.tap('navigator'); p.locator('.sheet .dot').nth(34).click(); p.locator('.qnav .main').click(); p.locator('.sheet .btn.primary').click(); p.locator('.scorecard').wait_for(); expect(p.locator('.gssec')).to_contain_text('1 of 23'); expect(p.locator('.gssec')).to_contain_text('of 12'); a.fits(); assert not p.locator('.resay').count()
    a.go('#/progress'); expect(p.locator('.gstrend span')).to_have_count(1); a.fits(); a.done()

def timeout(b, w):
    for size, n, mins in (('quick', 35, 23), ('full', 138, 92)):
        a = App(b, w, time='2026-12-01T09:00:00'); p = a.p; a.bank(); a.tap('gsexam'); a.tap('gssim', f'[data-v="{size}"]'); p.locator('.qfig.sign').wait_for(); assert len(a.att()['qids']) == n; p.locator('.tin').first.fill('nothing like it'); p.clock.fast_forward(mins * 60000 + 3000); p.clock.run_for(3000)
        p.locator('.scorecard').wait_for(); h = a.get('dq.hist.' + CK); assert len(h) == 1 and h[0]['total'] == n, h; expect(p.locator('.scorecard')).to_contain_text(str(n - 1)); a.done()

def cards(b, w):
    a = App(b, w); p = a.p; a.go(B + '/learn/alphabet'); g = p.locator('.gsgrid button'); g.first.wait_for() if g.count() else a.go(B + '/learn'); 
    if not g.count(): p.locator('.gscats a').nth(1).click()
    g.nth(2).click(); add = lambda v: p.locator(f'[data-a=gsadd][data-v={v}]'); add('r').click(); expect(add('r')).to_be_disabled(); one = a.get('dq.cards')['cards']; assert len(one) == 1; cid, c = next(iter(one.items())); sid = c['src'].split(':')[1]
    # rated once, then added again by every route: the card and its schedule stay as they were
    p.evaluate("id=>{const C=DQCore,r={};localStorage.setItem('dq.fcrec',JSON.stringify({[id]:{keep:1}}))}", cid); p.evaluate("id=>DQGSL.addCards(DQGSL.signs().filter(s=>s.id===id),'r')", sid); assert a.get('dq.cards')['cards'] == one
    add('p').click(); expect(add('p')).to_be_disabled(); two = a.get('dq.cards')['cards']; assert len(two) == 2 and two[cid] == c and {x['src'][-1] for x in two.values()} == {'r', 'p'}; assert a.get('dq.fcrec')[cid] == {'keep': 1}; p.evaluate("localStorage.removeItem('dq.fcrec')")
    a.go('#/flashcards/decks'); expect(p.locator('#app')).to_contain_text('Sign Language'); a.done()

def companions(b, w):
    for mode in ('normal', 'duty', 'off'):
        a = App(b, w); p = a.p; a.go('#/qbank'); a.go('#/settings/study'); 
        if mode == 'off': p.locator('[data-pref=xpo]').evaluate('e=>e.click()')
        else: a.tap('setdmc', f'[data-v="{mode}"]')
        a.go('#/qbank'); expect(p.locator('.ag-landing')).to_have_count(0 if mode == 'off' else 1); a.fits(); assert mode == 'off' or p.locator('.ag-landing').get_attribute('aria-hidden') == 'true'; a.done()
    # new art changes the picture and nothing else on the page
    box = "()=>[...document.querySelectorAll('.qland,.cover,.tabbar')].map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round)})"; a = App(b, w); a.go('#/qbank'); before = a.p.evaluate(box); im = a.p.locator('.ag-landing img'); expect(im).to_have_attribute('src', './img/agents/dmc/landing.webp'); a.p.wait_for_function("()=>document.querySelector('.ag-landing img').naturalWidth===495"); expect(a.p.locator('.agbadge')).to_have_count(0); a.done()
    m = json.load(open('data/agents.json')); m['agents']['dmc']['art'] = {'landing': {'idle': './img/nova/nova.webp', 'blink': './img/nova/nova.webp?b'}, 'reaction': {'idle': './img/nova/wink.webp'}}
    for body, img in ((m, 1), ({**m, 'agents': {**m['agents'], 'dmc': {**m['agents']['dmc'], 'art': {'landing': {'idle': './img/none.webp'}, 'reaction': {}}}}}, 0)):
        a = App(b, w); a.p.route('**/data/agents.json', lambda r, _q, b=body: r.fulfill(json=b)); a.go('#/qbank'); a.p.wait_for_timeout(400); expect(a.p.locator('.ag-landing img')).to_have_count(img); expect(a.p.locator('.agbadge')).to_have_count(1 - img); assert a.p.evaluate(box) == before; a.done()

tests = [lesson, remainder, study, typed, feedback, recall, sim, timeout, cards, companions]; bad = 0
with sync_playwright() as pw:
    exe = '/opt/pw-browsers/chromium' if Path('/opt/pw-browsers/chromium').exists() else which('google-chrome'); b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
    for w in map(int, [x for x in sys.argv[1:] if x.isdigit()] or (320, 390, 820, 1280)):
        for t in tests:
            if len(sys.argv) > 1 and not sys.argv[-1].isdigit() and t.__name__ not in sys.argv: continue
            try: t(b, w); print(w, t.__name__, 'ok')
            except Exception as e: bad += 1; print('FAIL', w, t.__name__, traceback.extract_tb(e.__traceback__)[1].lineno, str(e)[:500].replace('\n', ' '))
    b.close()
sys.exit(bool(bad))
