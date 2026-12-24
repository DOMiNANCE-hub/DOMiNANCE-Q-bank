"""The Q Bank from choosing questions to keeping results: selection, papers, Quick Practice, saving and leaving, results,
review, the spaced review plan, saved questions, search, history, reports and Agent DMC. Run from the repository root.
Needs Python Playwright and Chromium/Chrome. Pass widths to run only those, or names of tests. SHOTS=<folder> keeps pictures."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from shutil import which
import datetime, json, os, re, sys
from playwright.sync_api import sync_playwright, expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet); Thread(target=server.serve_forever, daemon=True).start()
root = f'http://127.0.0.1:{server.server_port}/'; SHOTS = os.environ.get('SHOTS')
PAPERS = json.loads(Path('data/papers.json').read_text(encoding='utf8'))['papers']
P01 = PAPERS['hb2/physiology'][0]['q']; PHYS = 'hb2/physiology'

class App:
    """One student on one device."""
    def __init__(self, browser, width, scheme='dark', year='hb2', seed=None, sw=False, motion='reduce', time=None):
        self.width = width; self.ctx = browser.new_context(viewport={'width': width, 'height': 780}, is_mobile=width < 500, has_touch=width < 500, device_scale_factor=2,
            color_scheme=scheme, reduced_motion=motion, service_workers='allow' if sw else 'block', timezone_id='Africa/Accra'); self.ctx.add_init_script(path='pilot.js')  # the app keeps its records in a space of its own (pilot.js); so do these tests
        self.p = p = self.ctx.new_page(); p.set_default_timeout(8000); self.errors = []
        p.on('pageerror', lambda e: self.errors.append(str(e)))
        if time: p.clock.install(time=time)
        p.goto(root + 'manifest.webmanifest'); p.evaluate('o=>Object.keys(o).forEach(k=>localStorage.setItem(k,JSON.stringify(o[k])))', {'dq.year': year, 'dq.intro': True, **(seed or {})})
    def get(self, k): return self.p.evaluate('k=>JSON.parse(localStorage.getItem(k))', k)
    def keys(self, pre): return self.p.evaluate('q=>[...Array(localStorage.length)].map((_,i)=>localStorage.key(i)).filter(k=>k.startsWith(q))', pre)
    def go(self, h): self.p.goto(root + h); self.p.wait_for_function("h=>window.DQ&&DQ.route()&&!document.querySelector('.loading')", arg=h); return self
    def act(self, a, extra=''): return self.p.locator(f'[data-a="{a}"]{extra}:visible').first
    def tap(self, a, extra=''): self.act(a, extra).click()
    def shot(self, name):
        p = self.p; over = p.evaluate("()=>document.documentElement.scrollWidth-innerWidth"); assert over <= 0, (name, self.width, 'wider than the screen by', over)
        small = p.evaluate("""()=>[...document.querySelectorAll('button,summary,input:not([type=checkbox]),a.btn,a.tile,a.iconbtn')].filter(e=>{const r=e.getBoundingClientRect();return e.checkVisibility()&&r.width&&(r.height<43.5||r.width<34)&&!e.matches('.reportlink,.dot')}).map(e=>e.outerHTML.slice(0,90))""")
        assert not small, (name, self.width, 'small targets', small)
        if SHOTS: p.wait_for_timeout(250); p.screenshot(path=f'{SHOTS}/{name}-{self.width}.png')
    def start(self, sel=None, paper=None, coll='past', course='physiology', n=None, tick=None):
        """Through the real screens: the page, a topic or paper, the setup sheet, Start."""
        self.go(f'#/hb2/{course}/{coll}')
        if paper: self.tap('bankview', '[data-v="paper"]'); self.tap('openpaper', f'[data-id="{paper}"]')
        else:
            if self.p.locator('[data-a="bankview"][data-v="topic"][aria-pressed="false"]').count(): self.tap('bankview', '[data-v="topic"]')
            self.reveal(sel); self.tap('opentopic', f'[data-id="{sel}"]')
        expect(self.p.locator('.setupsheet')).to_be_visible()
        if n == 'custom': pass
        elif n: self.tap('setupcount', '[data-v="custom"]'); self.p.locator('#custom').fill(str(n))
        if tick: tick()
        self.tap('start'); expect(self.p.locator('.qcard')).to_be_visible(); return self
    def reveal(self, topic):
        for _ in range(5):  # a tap within milliseconds of a redraw can lose to the group that was open before
            self.p.evaluate("""t=>{const e=document.querySelector('[data-a="opentopic"][data-id="'+t+'"],[data-a="picktopic"][data-id="'+t+'"]');for(let d=e.closest('details');d;d=d.parentElement.closest('details'))if(!d.open)d.querySelector('summary').click()}""", topic)
            self.p.wait_for_timeout(120)
            if self.p.locator(f'[data-a="opentopic"][data-id="{topic}"]:visible,[data-a="picktopic"][data-id="{topic}"]:visible').count(): return
    def answer(self, right=True, then='next'):
        """Answers the question on screen through its own controls."""
        p = self.p; q = p.evaluate("()=>{const a=DQ.state().attempt,q=DQ.state().cache[a.courseKey].byId[a.qids[a.idx]];return{id:q.id,type:q.type,ans:q.ans,tf:q.tf,opts:q.opts.map(o=>o.k),parts:(q.parts||[]).map(x=>x.answer)}}")
        if q['type'] == 'sba': p.locator(f'.opt[data-k="{q["ans"] if right else next(k for k in q["opts"] if k != q["ans"])}"]').click()
        elif q['type'] == 'tf':
            for k in q['opts']:
                v = q['tf'][k]; v = v if right else ('F' if v == 'T' else 'T'); p.locator(f'[data-a="tf"][data-k="{k}"][data-v="{v}"]').click()
        else:
            for i, v in enumerate(q['parts']): p.locator('.tin').nth(i).fill(v if right else '0')
        if p.locator('.qnav [data-a="check"]').count(): self.tap('check')
        if then: p.locator('.qnav .main').click()
        return q['id']
    def attempt(self): return self.p.evaluate("()=>{const a=DQ.state().attempt;return a&&JSON.parse(JSON.stringify(a))}")
    def finish(self):
        if self.p.locator('.sheet [data-a="submitnow"]').count(): self.tap('submitnow')
        expect(self.p.locator('.scorecard')).to_be_visible(); return self
    def done(self): assert not self.errors, self.errors; self.ctx.close()

TESTS = {}
def test(f): TESTS[f.__name__] = f; return f

@test
def selection(b, w):
    a = App(b, w, 'dark' if w < 800 else 'light'); p = a.p; a.go('#/qbank'); expect(p.locator('.covers .cover')).to_have_count(3); a.shot('qb-covers')
    a.tap('bankcourse', '[data-v="physiology"]'); expect(p.locator('.cp[aria-pressed="true"]')).to_have_text('Physiology'); a.shot('qb-course')
    # the shared link opens the same list
    a.go('#/hb2/physiology/past'); expect(p.locator('.subbox summary b')).to_have_text(['Heart', 'Vessels', 'Control', 'Regional'])
    nums = lambda: p.evaluate("()=>[...document.querySelectorAll('[data-sysbox=\"cvs\"] .tlist li')].map(l=>[(l.querySelector('[data-id]')||{}).dataset?.id,l.querySelector('.tn').textContent])")
    was = nums(); assert len(was) == 27 and [int(n) for _, n in was] == list(range(1, 28)), was
    # one open at a time; the numbers never move
    p.locator('.subbox summary', has_text='Vessels').click(); expect(p.locator('.subbox[open] summary b')).to_have_text(['Vessels']); assert nums() == was
    a.tap('pickon'); a.reveal('cardiac-cycle'); a.tap('picktopic', '[data-id="cardiac-cycle"]'); renal = p.evaluate("()=>document.querySelector('[data-sysbox=\"renal\"] [data-a=\"picktopic\"]:not([disabled])').dataset.id")
    a.reveal(renal); a.tap('picktopic', f'[data-id="{renal}"]'); expect(p.locator('.dock .info')).to_contain_text('2 topics')
    count = p.evaluate("t=>new Set(DQ.state().cache['hb2/physiology'].past.filter(q=>t.includes(q.topic)).map(q=>q.id)).size", ['cardiac-cycle', renal]); expect(p.locator('.dock .info')).to_contain_text(f'{count} questions'); a.shot('qb-select')
    p.locator('.sysbox[open]>summary').click(); expect(p.locator('.sysbox[open]')).to_have_count(0); a.reveal('cardiac-cycle'); expect(a.act('picktopic', '[data-id="cardiac-cycle"]')).to_have_attribute('aria-checked', 'true'); assert nums() == was
    # the choice is still there after another tab
    p.locator('.dock [data-a="continue"]').click(); expect(p.locator('.setupsheet .avail b')).to_have_text(str(count)); a.shot('qb-setup'); a.tap('setupprefs'); a.shot('qb-prefs'); p.keyboard.press('Escape')
    expect(p.locator('.setupsheet')).to_have_count(0); expect(p.locator('.dock .info')).to_contain_text('2 topics')
    # a whole group, then a paper beside topics is a separate choice
    a.tap('pickclear'); a.tap('pickgroup', '[data-v="cvs/Heart"]'); expect(p.locator('.dock .info')).to_contain_text('6 topics'); a.tap('pickoff'); expect(p.locator('.dock')).to_have_count(0)
    a.done()

@test
def courses(b, w):
    a = App(b, w); p = a.p; a.go('#/qbank'); a.tap('bankcourse', '[data-v="biochemistry"]'); expect(p.locator('.semseg button')).to_have_count(2)
    a.tap('csem', '[data-v="sem2"]'); expect(a.act('csem', '[data-v="sem2"]')).to_have_attribute('aria-pressed', 'true'); two = p.locator('#topics').inner_text()
    a.go('#/home'); p.locator('.mycourses a', has_text='Biochemistry').click(); expect(a.act('csem', '[data-v="sem2"]')).to_have_attribute('aria-pressed', 'true'); a.shot('qb-biochem')
    a.tap('csem', '[data-v="sem1"]'); expect(a.act('csem', '[data-v="sem1"]')).to_have_attribute('aria-pressed', 'true'); p.locator('.tabbar [data-tab="qbank"]').click(); expect(a.act('csem', '[data-v="sem2"]')).to_have_attribute('aria-pressed', 'true'); assert p.locator('#topics').inner_text() == two # each tab keeps its own semester (05D)
    a.tap('csem', '[data-v="sem1"]'); expect(a.act('csem', '[data-v="sem1"]')).to_have_attribute('aria-pressed', 'true'); assert p.locator('#topics').inner_text() != two
    a.go('#/hb2/anatomy'); p.locator('a.tile', has_text='Anatomy practicals').click(); p.wait_for_function("location.hash.endsWith('/sc')"); a.done()
    a = App(b, w, year='hb1', seed={'dq.sem.hb1': 'sem1'}); p = a.p; a.go('#/hb1/sem1/medical-genetics'); expect(p.locator('.qz .row').first).to_be_visible(); assert not p.locator('[data-a="quickgo"]').count()
    p.locator('[data-a="qzstart"]').first.click(); expect(p.locator('.qcard')).to_be_visible(); a.answer(); assert a.attempt()['order']; a.tap('exit'); a.tap('leave')
    a.go('#/hb1/sem1/statistical-methods/past'); p.evaluate("()=>{const d=DQ.state().cache['hb1.sem1/statistical-methods'],q=d.past.concat(d.curated).find(x=>x.type==='typed');DQ.beginAttempt(DQ.buildAttempt(DQ.route(),[q.id],DQ.getSetup(),'typed','',{}))}")
    expect(p.locator('.tin').first).to_be_visible(); expect(p.locator('.qnav .main')).to_have_text('Finish'); p.locator('.tin').first.fill('zzz'); expect(p.locator('.qnav .main')).to_have_text('Check Answer'); a.answer(True, None); expect(p.locator('.feedback, .expl').first).to_be_visible()
    a.done()

@test
def papers(b, w):
    a = App(b, w); p = a.p; a.go('#/hb2/physiology/past'); a.tap('bankview', '[data-v="paper"]'); expect(p.locator('#topics')).to_contain_text('Paper 01'); a.shot('qb-papers')
    words = p.locator('#main').inner_text(); assert not re.search(r'\b(19|20)\d\d\b|set 0|mid-?sem|end of sem', words, re.I), words
    a.start(paper='p01'); at = a.attempt(); assert at['qids'] == P01, 'papers keep their own order'; q = at['qids'][0]; assert not at['order']
    a.tap('bookmark'); a.answer(True); a.tap('exit'); a.tap('leave')
    topic = p.evaluate("([ck,id])=>DQ.state().cache[ck].byId[id].topic", [PHYS, q]); n = a.get('dq.rec.' + PHYS)[q]['n']; assert n == 1
    # the same question by topic: the same record and the same bookmark
    a.start(sel=topic); at = a.attempt(); assert q in at['qids'] and len(set(at['qids'])) == len(at['qids'])
    p.evaluate("i=>{DQ.state().attempt.idx=i;DQ.render()}", at['qids'].index(q)); expect(p.locator('.bmk')).to_have_attribute('aria-pressed', 'true'); a.answer(True, None); assert a.get('dq.rec.' + PHYS)[q]['n'] == 2; assert list(a.get('dq.saved')) == [q]
    a.tap('exit'); a.p.locator('#keep').check(); a.tap('leave')
    # plain names wherever the paper is mentioned
    a.start(paper='p01'); a.answer(); a.tap('exit'); p.locator('#keep').check(); expect(a.act('leave')).to_have_text('Save & exit'); a.tap('leave'); a.go('#/qbank/search'); p.locator('#bk-q').fill('paper 01'); expect(p.locator('#bkout')).to_contain_text('Paper 01'); a.shot('qb-search')
    a.go('#/hb2/physiology/past'); expect(p.locator('.resumerow')).to_contain_text('Paper 01'); a.tap('sheet', '[data-v="sessions"]'); expect(p.locator('.sheet .unf')).to_have_count(2); a.shot('qb-sessions')
    a.done()

@test
def quick(b, w):
    a = App(b, w); p = a.p; a.go('#/hb2/physiology/past')
    for left, start in ((0, 0), (6, 6), (12, 10)): # the pool is cut down in memory, so the real button and rules are used
        p.evaluate("n=>{const d=DQ.state().cache['hb2/physiology'];window.all=window.all||d.past;window.all2=window.all2||d.curated;d.past=all.slice(0,n);d.curated=n?all2:[];localStorage.removeItem('dq.quick');DQ.route().coll='past';DQ.render()}", left)
        if not start: expect(p.locator('.qtile.quickgo')).to_be_disabled(); continue
        a.tap('quickgo'); expect(p.locator('.qcard')).to_be_visible(); ids = a.attempt()['qids']; assert len(ids) == start == len(set(ids)), (left, len(ids)); first = ids
        for _ in ids: a.answer()
        a.finish()
        if left == 12: expect(a.act('quickmore')).to_have_text('Next 2 Questions'); a.shot('qb-quick-result'); a.tap('quickmore'); more = a.attempt()['qids']; assert len(more) == 2 and not set(more) & set(first); a.tap('exit')
        else: a.tap('toqbank')
        p.evaluate("()=>localStorage.removeItem('dq.rec.hb2/physiology')"); a.go('#/hb2/physiology/past')
    a.done()

@test
def sessions(b, w):
    a = App(b, w, seed={'dq.setup': {'markOn': 'tap', 'shuffleOpts': True}}, sw=True); p = a.p; a.go('#/home'); p.wait_for_function('navigator.serviceWorker.controller', timeout=20000)
    def timer(): a.tap('setupprefs'); a.tap('setuptimer', '[data-v="custom"]'); p.locator('#tmin').fill('30'); a.tap('setupprefs')
    a.start(sel='cardiac-cycle', n=8, tick=timer); a.answer(); a.answer(False); p.wait_for_timeout(2200); a.tap('exit'); expect(p.locator('.sheet')).to_contain_text('Leaving practice?'); a.shot('qb-leave'); expect(p.locator('#keep')).not_to_be_checked()
    p.locator('#keep').check(); a.tap('leave'); key, = a.keys('dq.save.'); was = a.get(key); assert was['keep'] is True and was['elapsed'] >= 2 and was['limit'] == 1800
    # reload with no connection, resume: same question, same choices, same time
    a.ctx.set_offline(True); p.goto(root + '#/hb2/physiology/past'); p.reload(); a.tap('resume'); expect(p.locator('.qcard')).to_be_visible(); now = a.attempt()
    assert (now['qids'], now['order'], now['ans'], now['idx'], now['limit']) == (was['qids'], was['order'], was['ans'], was['idx'], 1800); assert was['elapsed'] <= now['elapsed'] < was['elapsed'] + 2; order = was['order'].get(was['qids'][2])
    if order: assert p.locator('.opt').evaluate_all('l=>l.map(e=>e.dataset.k)') == order
    # looking at a saved session without doing anything needs no question on the way out
    a.tap('exit'); expect(p.locator('.sheet')).to_have_count(0); expect(p.locator('.resumerow')).to_be_visible(); a.ctx.set_offline(False)
    # ending practice removes it for good, and the answers still count
    a.tap('resume'); a.answer(); a.tap('exit'); expect(p.locator('#keep')).to_be_checked(); p.locator('#keep').uncheck(); a.tap('leave'); assert not a.keys('dq.save.'); expect(p.locator('.resumerow,.recover')).to_have_count(0); assert sum(e['n'] for e in a.get('dq.rec.' + PHYS).values()) == 3
    p.evaluate("([k,v])=>localStorage.setItem(k,JSON.stringify(v))", [key, was]); p.reload(); expect(p.locator('.sysbox').first).to_be_visible(); expect(p.locator('.resumerow,.recover')).to_have_count(0); p.evaluate("k=>localStorage.removeItem(k)", key)
    # interrupted is not abandoned: a new tab finds it and offers to recover it
    a.start(sel='cardiac-cycle', n=5); a.answer(); q2 = a.ctx.new_page(); q2.goto(root + '#/qbank'); expect(q2.locator('.recover')).to_contain_text('interrupted'); q2.locator('[data-a="discard"]').click(); expect(q2.locator('.recover')).to_have_count(0); q2.close()
    # Back asks as well; Escape stays
    p.goto(root + '#/home'); a.start(sel='cardiac-cycle', n=5); a.answer(); p.go_back(); expect(p.locator('.leavesheet')).to_be_visible(); p.keyboard.press('Escape'); expect(p.locator('.leavesheet')).to_have_count(0); expect(p.locator('.qcard')).to_be_visible(); p.go_back(); a.tap('leave'); expect(p.locator('.qcard')).to_have_count(0)
    a.done()

@test
def solving(b, w):
    a = App(b, w); p = a.p
    def off(): a.tap('setupprefs'); p.locator('[data-pref="instant"]').evaluate('e=>e.click()'); p.locator('[data-pref="hideOpts"]').evaluate('e=>e.click()'); a.shot('qb-prefs2'); a.tap('setupprefs')
    a.start(sel='cardiac-cycle', n=6, tick=off); assert a.get('dq.setup')['markOn'] == 'check'
    p.evaluate("()=>{const a=DQ.state().attempt,d=DQ.state().cache[a.courseKey];a.idx=a.qids.findIndex(id=>d.byId[id].type==='sba');if(a.idx>=0)DQ.render()}")
    if a.attempt()['idx'] >= 0:
        expect(p.locator('.opt')).to_have_count(0); a.shot('qb-hidden'); a.tap('reveal'); p.locator('.opt').nth(0).click(); expect(p.locator('.opt.ok,.opt.no')).to_have_count(0); p.locator('.opt').nth(1).click(); expect(p.locator('.opt.sel')).to_have_count(1); expect(p.locator('.expl')).to_have_count(0); a.tap('check'); expect(p.locator('.opt.ok')).to_have_count(1); expect(p.locator('.expl')).to_be_visible()
    # preferences changed on the way apply at once
    a.tap('qmenu'); a.shot('qb-menu'); a.tap('qprefs'); p.locator('.sheet [data-pref="instant"]').evaluate('e=>e.click()'); p.locator('.sheet [data-pref="hideOpts"]').evaluate('e=>e.click()'); p.keyboard.press('Escape'); assert a.attempt()['settings']['markOn'] == 'tap' and not a.attempt()['settings']['hideOpts']
    a.tap('exit'); a.tap('leave')
    # a set of statements waits for every part, then Check Answer
    a.go('#/hb2/physiology/past'); p.evaluate("()=>{const d=DQ.state().cache['hb2/physiology'],q=d.past.filter(x=>x.type==='tf').slice(0,2);DQ.beginAttempt(DQ.buildAttempt(DQ.route(),q.map(x=>x.id),DQ.getSetup(),'sets','',{}))}"); expect(p.locator('.tfsw').first).to_be_visible()
    p.locator('[data-a="tf"]').first.click(); expect(p.locator('.expl')).to_have_count(0); a.answer(True, None); expect(p.locator('.expl')).to_be_visible(); a.tap('exit'); a.tap('leave')
    # swiping, and what must not swipe
    a.start(sel='cardiac-cycle', n=5)
    swipe = lambda sel, dx: p.evaluate("""([s,dx])=>{const e=document.querySelector(s),r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,t=(k,x)=>e.dispatchEvent(Object.assign(new Event(k,{bubbles:true}),{touches:k==='touchend'?[]:[{clientX:x,clientY:y}],changedTouches:[{clientX:x,clientY:y}]}));t('touchstart',x);t('touchmove',x+dx/2);t('touchend',x+dx)}""", [sel, dx])
    if w < 500:
        swipe('.qstem', -120); assert a.attempt()['idx'] == 1; swipe('.qstem', 120); assert a.attempt()['idx'] == 0; swipe('.qstem', 120); assert a.attempt()['idx'] == 0
        a.tap('navigator'); swipe('.sheet .grid', -120); assert a.attempt()['idx'] == 0; p.keyboard.press('Escape')
    # move on by itself after a correct answer; anything the student does stops it
    a.tap('qmenu'); a.tap('qprefs'); p.locator('.sheet [data-pref="advance"]').evaluate('e=>e.click()'); p.keyboard.press('Escape'); sba = lambda: p.evaluate("()=>{const a=DQ.state().attempt;return DQ.state().cache[a.courseKey].byId[a.qids[a.idx]].type==='sba'}")
    if sba(): a.answer(True, None); p.wait_for_function('DQ.state().attempt.idx===1', timeout=5000)
    i = a.attempt()['idx']
    if sba(): a.answer(False, None); p.wait_for_timeout(1800); assert a.attempt()['idx'] == i, 'a wrong answer stays'; a.tap('next')
    i = a.attempt()['idx']
    if sba(): a.answer(True, None); a.tap('navigator'); p.wait_for_timeout(1800); assert a.attempt()['idx'] == i, 'opening the list stops it'; p.keyboard.press('Escape')
    # finishing early counts only what was answered; the draw is random, so make sure something was
    if not a.attempt()['marked']: a.answer(True, None)
    a.tap('exit'); a.tap('finishnow'); a.finish(); assert a.p.evaluate('DQ.state().last.blank') > 0; a.done()
    # simulation: nothing given away, one clear way to submit
    a = App(b, w, year='hb1', seed={'dq.sem.hb1': 'sem1'}); p = a.p; a.go('#/hb1/sem1/medical-genetics'); a.tap('qzstart', '[data-v="exam"]'); expect(p.locator('.qcard')).to_be_visible(); a.answer(False, None)
    expect(p.locator('.opt.ok,.opt.no,.expl,.bubble')).to_have_count(0); a.tap('qmenu'); expect(p.locator('.sheet [data-a="qprefs"]')).to_have_count(0); p.keyboard.press('Escape'); a.tap('navigator'); expect(p.locator('.sheet .okd,.sheet .nod')).to_have_count(0); p.keyboard.press('Escape'); assert not a.get('dq.rec.hb1.sem1/medical-genetics')
    a.tap('exit'); expect(p.locator('.leavesheet')).to_contain_text('clock'); a.shot('qb-exam-leave'); a.tap('finishnow'); expect(p.locator('.sheet')).to_contain_text('399'); a.finish(); expect(p.locator('.ring')).to_contain_text('0%'); a.done()

@test
def results(b, w):
    a = App(b, w, 'light' if w == 390 else 'dark'); p = a.p; a.start(sel='cardiac-cycle', n=10); ids = a.attempt()['qids']
    plan = [1, 1, 0, 1, None, 1, 0, 1, None, 1]
    for x in plan: p.locator('.qnav .main').click() if x is None else a.answer(bool(x))
    expect(p.locator('.sheet')).to_contain_text('2'); a.finish(); expect(p.locator('.ring b')).to_have_text('75%'); assert p.locator('.stats3 b').all_inner_texts() == ['6', '2', '2']; assert not p.locator('.delta').count(); a.shot('qb-result')
    url = p.url; rid = url.split('/')[-1]; kept = a.get('dq.att.' + rid)
    wrong = [ids[2], ids[6]]
    a.tap('reviewbad'); expect(p.locator('.rv')).to_have_count(2); expect(p.locator('.rv.no')).to_have_count(2); a.shot('qb-review'); a.tap('rfilter', '[data-v="all"]'); expect(p.locator('.rv')).to_have_count(10); a.tap('rfilter', '[data-v="blank"]'); expect(p.locator('.rv')).to_have_count(2)
    a.tap('reviewgrid'); expect(p.locator('.gridsheet .dot')).to_have_count(10); a.shot('qb-grid'); a.tap('rjump', '[data-i="9"]'); expect(p.locator('#rv-9')).to_be_in_viewport(); expect(p.locator('.rv')).to_have_count(10)
    # a flashcard from the review, then a chapter and back to the same place
    card = p.locator('.rv [data-a="savecard"]')
    if card.count(): card.first.click(); p.locator('[data-a="fcqas"][data-v="mcq"]').click(); p.locator('[data-a="fcqsave"]').click(); expect(p.locator('.rv [data-a="savecard"][aria-pressed="true"]').first).to_be_visible(); assert a.get('dq.cards')
    link = p.locator('#rv-9 a[data-read]'); expect(link).to_be_visible(); link.scroll_into_view_if_needed(); y = p.evaluate('scrollY'); p.route('**/breakdowns/**', lambda r: r.fulfill(content_type='text/html', body='<h1>chapter</h1>')); link.click(); p.wait_for_url('**/breakdowns/**'); p.go_back(); expect(p.locator('#rv-9')).to_be_in_viewport(); assert abs(p.evaluate('scrollY') - y) < 60
    # retry only the two, in a session of its own
    a.go(f'#/results/{rid}'); expect(p.locator('.ring b')).to_have_text('75%'); a.tap('retrywrong'); expect(p.locator('.qcard')).to_be_visible(); assert sorted(a.attempt()['qids']) == sorted(wrong); a.answer(); a.answer(); a.finish(); expect(p.locator('.ring b')).to_have_text('100%'); assert p.url != url; assert a.get('dq.att.' + rid) == kept
    # the same ten again, all right: compared only now that nothing is skipped both times
    def ten(marks):
        a.go(f'#/results/{rid}'); a.tap('again'); expect(p.locator('.qcard')).to_be_visible()
        for x in marks: a.answer(x)
        a.finish()
    ten([True] * 5 + [False] * 5); expect(p.locator('.ring b')).to_have_text('50%'); expect(p.locator('.delta')).to_have_count(0) # the first had blanks
    ten([True] * 10); expect(p.locator('.ring b')).to_have_text('100%'); expect(p.locator('.delta')).to_contain_text('+50 percentage points'); expect(p.locator('[data-a="retrywrong"]')).to_have_count(0); a.tap('reviewall'); a.tap('rfilter', '[data-v="wrong"]'); expect(p.locator('#main')).to_contain_text('No mistakes'); a.shot('qb-perfect')
    # nothing attempted: no score, no mistakes, no progress
    before = a.get('dq.rec.' + PHYS); a.start(sel='cardiac-cycle', n=3); p.locator('.qnav .main').click(); a.tap('exit')
    if p.locator('.leavesheet').count(): a.tap('finishnow'); a.finish()
    else: a.start(sel='cardiac-cycle', n=1); p.locator('.qnav .main').click(); a.finish()
    expect(p.locator('.scorecard')).to_contain_text('No questions attempted'); expect(p.locator('.ring')).to_have_count(0); a.shot('qb-none'); assert a.get('dq.rec.' + PHYS) == before
    a.done()

@test
def schedule(b, w):
    day0 = datetime.datetime(2026, 3, 2, 10, 0); a = App(b, w, time=day0); p = a.p; a.start(sel='cardiac-cycle', n=1); q = a.answer(False); a.finish(); rec = lambda: a.get('dq.rec.' + PHYS)[q]
    a.tap('retrywrong'); a.answer(True); a.finish(); d = rec()['due']; tile = p.locator('.qtile.reviewdue')
    def on(n, h=10): p.clock.set_system_time(day0 + datetime.timedelta(days=n, hours=h - 10)); a.go('#/home'); a.go('#/hb2/physiology/past'); p.reload(); expect(p.locator('.sysbox').first).to_be_visible()
    on(0); expect(tile).to_be_disabled(); expect(tile).to_contain_text('1'); a.shot('qb-active')
    on(0, 23); expect(tile).to_be_disabled(); p.clock.set_system_time(day0.replace(hour=0) + datetime.timedelta(days=1)); p.reload(); expect(tile).to_be_enabled() # the student's own midnight
    for n, gap in ((1, 3), (4, 7), (11, 14)):
        on(n); a.go('#/home'); expect(p.locator('#main')).to_contain_text(re.compile(r'1 (question|mistake|due)|Review Mistakes|due', re.I)); a.shot(f'qb-home-day{n}') if n == 1 else None
        a.go('#/hb2/physiology/past'); expect(tile).to_be_enabled(); expect(tile).to_contain_text('1'); a.tap('reviewdue'); assert a.attempt()['qids'] == [q]; a.answer(True); a.finish(); assert rec()['due'] == d - 1 + n + gap, (n, rec()); assert 'm' not in rec()
        on(n); expect(tile).to_be_disabled(); assert rec()['due'] == d - 1 + n + gap
    on(25); a.tap('reviewdue'); a.answer(True); a.finish(); assert 'due' not in rec() and len(rec()['m']) == 1; on(25); expect(tile).to_contain_text('Nothing to review')
    a.start(sel='cardiac-cycle', n=1)
    a.tap('exit'); on(26); p.evaluate("q=>DQ.beginAttempt(DQ.buildAttempt(DQ.route(),[q],DQ.getSetup(),'lapse','',{}))", q); a.answer(False); a.finish(); assert rec()['due'] == d + 26; on(40); expect(tile).to_be_enabled(); a.tap('reviewdue'); a.answer(True); a.finish(); assert rec()['due'] == d - 1 + 40 + 3
    a.done()

@test
def saved(b, w):
    ids = P01[:4]; a = App(b, w, seed={'dq.saved': {i: {'c': PHYS, 'k': 'past', 't': '', 'at': 1} for i in ids}}); p = a.p; a.go('#/qbank/saved'); expect(p.locator('#bkout .tlist li')).to_have_count(4); a.shot('qb-saved')
    a.tap('bknew'); p.locator('#bkname').fill('Before the exam'); a.tap('bknamego'); expect(p.locator('.folderbar')).to_contain_text('Before the exam'); a.tap('bkpickon')
    a.tap('bkpick', f'[data-id="{ids[0]}"]'); a.tap('bkpick', f'[data-id="{ids[1]}"]'); expect(p.locator('.dock')).to_contain_text('2 selected'); a.shot('qb-saved-select'); a.tap('bkfile'); p.locator('.sheet label', has_text='Before the exam').click(); a.shot('qb-folder'); a.tap('closesheet', '.btn'); assert a.get('dq.folders')[0]['q'] == ids[:2]
    a.tap('bkpickoff'); p.locator('.folderbar .chip', has_text='Before the exam').click(); expect(p.locator('#bkout .tlist li')).to_have_count(2)
    # search inside the folder, open one, practise the folder
    word = max(re.findall(r'[A-Za-z]{5,}', p.locator('#bkout .tlist .stem').first.inner_text()), key=len); p.locator('#bk-sq').fill(word); expect(p.locator('#bkout .tlist li').first).to_be_visible(); p.locator('#bk-sq').fill('zzzz'); expect(p.locator('#bkout')).to_contain_text('Nothing matches'); p.locator('#bk-sq').fill('')
    a.tap('bkpractise'); expect(p.locator('.setupsheet')).to_contain_text('Before the exam'); a.tap('start'); assert sorted(a.attempt()['qids']) == sorted(ids[:2]); one = a.answer(); a.answer(); a.finish()
    # taking the bookmark away keeps the history, and the folder no longer counts it
    a.go('#/qbank/saved'); a.tap('bkopen', f'[data-id="{one}"]'); expect(p.locator('.qsheet')).to_be_visible(); a.shot('qb-question'); a.tap('bkshow'); expect(p.locator('.qsheet .opt.ok, .qsheet .tfrow').first).to_be_visible(); a.tap('bksave'); p.keyboard.press('Escape'); expect(p.locator('#bkout .tlist li')).to_have_count(3); assert one not in a.get('dq.saved'); assert a.get('dq.rec.' + PHYS)[one]['n'] == 1
    a.go('#/qbank/history'); expect(p.locator('.hrow')).to_have_count(1); expect(p.locator('.hrow')).to_contain_text('Before the exam'); a.shot('qb-history'); a.tap('bkdate', '[data-v="0"]'); expect(p.locator('.hrow')).to_have_count(1); p.locator('.hrow').click(); expect(p.locator('.ring b')).to_have_text('100%')
    a.go('#/qbank/history'); a.tap('bkclear'); a.tap('bkcleargo'); expect(p.locator('#main')).to_contain_text('No finished sessions'); assert not a.keys('dq.att.') and a.get('dq.rec.' + PHYS)[one]['n'] == 1 and len(a.get('dq.saved')) == 3
    a.go('#/qbank/saved'); p.locator('.folderbar .chip', has_text='Before the exam').click(); a.tap('bkdelete'); a.tap('bkdeletego'); assert not a.get('dq.folders') and len(a.get('dq.saved')) == 3
    a.done()

@test
def reports(b, w):
    a = App(b, w); p = a.p; mode = ['off']; got = []
    def service(r):
        if mode[0] == 'off': r.abort(); return
        body = json.loads(r.request.post_data); got.append(body); r.fulfill(status=200 if mode[0] == 'ok' else 503, content_type='application/json', body=json.dumps({'ok': mode[0] == 'ok', 'stored': mode[0] == 'ok'}))
    p.route('**/api/report', service); a.start(sel='cardiac-cycle', n=2); a.tap('qmenu'); a.tap('report'); expect(p.locator('.sheet .chip')).to_have_count(10); a.tap('rsend'); expect(p.locator('.sheet')).to_contain_text('Choose what is wrong'); a.shot('qb-report'); reasons = p.locator('.sheet .chip').all_inner_texts()
    p.locator('.sheet .chip', has_text='Incorrect answer').click(); p.locator('#rnote').fill('The key looks wrong'); a.tap('rsend'); expect(p.locator('.sheet')).to_contain_text('Saved, not sent yet'); a.shot('qb-report-offline'); assert a.get('dq.reports')[0]['state'] == 'waiting'
    mode[0] = 'bad'; a.tap('rsend'); expect(p.locator('.sheet')).to_contain_text('Not delivered'); mode[0] = 'ok'; a.tap('rsend'); expect(p.locator('.sheet')).to_contain_text('Report delivered'); x, = a.get('dq.reports'); assert x['state'] == 'sent'; assert len({g['id'] for g in got}) == 1
    a.tap('closesheet', '.btn'); expect(p.locator('.qcard')).to_be_visible()
    # the same problem again is not a second report; the other reasons all go through
    for r in reasons: a.tap('qmenu'); a.tap('report'); p.locator('.sheet .chip', has_text=r).first.click(); a.tap('rsend'); expect(p.locator('.sheet')).to_contain_text('Report delivered'); a.tap('closesheet', '.btn')
    assert len(a.get('dq.reports')) == 10 and len({g['id'] for g in got}) == 10 and {g['reason'] for g in got} == set(reasons)
    # what could not go goes when the connection is back
    mode[0] = 'off'; a.tap('next'); a.tap('qmenu'); a.tap('report'); p.locator('.sheet .chip').first.click(); a.tap('rsend'); expect(p.locator('.sheet')).to_contain_text('not sent yet'); a.tap('closesheet', '.btn'); mode[0] = 'ok'; p.evaluate("()=>dispatchEvent(new Event('online'))"); p.wait_for_function("()=>JSON.parse(localStorage.getItem('dq.reports')).every(x=>x.state==='sent')")
    a.tap('exit'); 
    if p.locator('.leavesheet').count(): a.tap('leave')
    a.go('#/settings/help'); a.tap('sheet', '[data-v="outbox"]'); expect(p.locator('.outbox li')).to_have_count(11); a.shot('qb-outbox'); a.done()

@test
def dmc(b, w):
    words = json.loads(Path('data/comments.json').read_text(encoding='utf8')); flat = lambda o: [y for v in o.values() for y in flat(v)] if isinstance(o, dict) else o if isinstance(o, list) else []
    only = set(words['offDuty']['_only'])
    for mode in ('normal', 'duty', 'off'):
        a = App(b, w, seed={'dq.setup': {'xpo': mode != 'off', 'dmc': mode if mode != 'off' else 'normal'}}, motion='no-preference'); p = a.p; a.start(sel='cardiac-cycle', n=17); said = []; seen = False
        for i in range(17):
            a.answer(i % 3 == 0, None)
            for t in p.locator('.bubble .bx').all_inner_texts(): said.append(t)
            if not seen and p.locator('.bubble').count(): seen = True; p.wait_for_timeout(1300); a.shot('qb-dmc-' + mode)
            box = p.locator('.bubble')
            if box.count(): assert p.evaluate("()=>{const b=document.querySelector('.bubble').getBoundingClientRect();return [...document.querySelectorAll('.opt,.expl')].every(e=>{const r=e.getBoundingClientRect();return r.bottom<=b.top+1||r.top>=b.bottom-1})}"), 'covers the question'
            p.locator('.qnav .main').click()
        a.finish()
        if mode == 'off': assert not said; expect(p.locator('.resay')).to_have_count(0)
        else:
            assert 1 <= len(said) <= 12, len(said); assert len(set(said)) == len(said), said; assert mode == 'duty' or not only & set(said), only & set(said)
            text = p.locator('.resay .bx').inner_text(); p.reload(); expect(p.locator('.resay .bx')).to_have_text(text) # the same words when the result is opened again
        a.done()
    a = App(b, w); p = a.p; a.start(sel='cardiac-cycle', n=2); a.answer(True, None); assert p.evaluate("()=>{const e=document.querySelector('.bubble');return !e||getComputedStyle(e).animationName==='none'}"); a.tap('exit'); a.tap('leave'); a.go('#/settings'); a.shot('qb-settings'); a.done()

@test
def held(b, w):
    """Three haem questions wait for an academic check: never asked, counted or scheduled, while everything a student did with them stays."""
    ck = 'hb2/biochemistry.sem1'; H = ['bio-327', 'bio-408', 'bio-420']; day = 86400000
    rec = {q: {'n': 2, 'c': 1, 'ok': 0, 'at': 1766000000000, 'due': 1, 'r': 0} for q in H}
    old = {'id': 'old1', 'courseKey': ck, 'route': {'year': 'hb2', 'course': 'biochemistry', 'courseSem': 'sem1', 'coll': 'past'}, 'label': 'Haem', 'qids': H, 'ans': {'bio-327': 'B'}, 'marked': {'bio-327': 1}, 'res': {'bio-327': 1, 'bio-408': 0, 'bio-420': 0}, 'finished': True, 'settings': {'marking': 'tap'}, 'submittedAt': 1766000000000, 'got': 1, 'total': 3}
    a = App(b, w, 'light', seed={'dq.rec.' + ck: rec, 'dq.miss.' + ck: {q: 1 for q in H}, 'dq.saved': {q: {'c': ck, 'k': 'past', 't': 'haem', 'at': 1} for q in H}, 'dq.att.old1': old}); p = a.p
    a.go('#/hb2/biochemistry/sem1/past'); p.wait_for_function("ck=>DQ.state().cache[ck]", arg=ck)
    got = p.evaluate("""([ck,H])=>{const d=DQ.state().cache[ck],n=l=>l.filter(x=>H.includes(x.id||x)).length;
        return {open:H.every(q=>d.byId[q]&&d.byId[q].stem),held:H.every(DQ.held),zero:[n(d.past),n(d.curated),n(d.checks),n(DQ.eligible(d)),n(DQ.mistakeIds(ck)),n(d.papers.flatMap(x=>x.q))],left:d.past.length}}""", [ck, H])
    assert got['open'] and got['held'] and not any(got['zero']) and got['left'] > 100, got
    assert not p.evaluate("ck=>DQ.dueCourses('hb2').some(x=>(x.ck||x[0]||x)===ck)", ck), 'nothing is due'
    # a session saved before the hold: the rest goes on, the held ones are not asked or marked
    ids = p.evaluate("ck=>DQ.state().cache[ck].past.filter(q=>q.type==='sba').slice(0,2).map(q=>q.id)", ck)
    mix = [ids[0], *H, ids[1]]; p.evaluate("ids=>{const r=DQ.route();DQ.beginAttempt(DQ.buildAttempt(r,ids.slice(0,1),DQ.getSetup(),'Mixed',null,{}))}", ids); expect(p.locator('.qcard')).to_be_visible()
    slot = a.keys('dq.save.') or a.keys('dq.attempt'); assert slot, a.keys('dq.')
    p.evaluate("([k,mix,H])=>{const s=JSON.parse(localStorage.getItem(k));s.qids=mix;s.idx=2;s.ans={[H[0]]:'B'};localStorage.setItem(k,JSON.stringify(s));Object.assign(DQ.state().attempt,{qids:mix,idx:2,ans:s.ans})}", [slot[0], mix, H])
    p.goto('about:blank'); a.go('#/hb2/biochemistry/sem1/past'); a.act('resume').click(); expect(p.locator('.qcard')).to_be_visible(); assert a.attempt()['qids'] == ids, a.attempt()['qids']
    # search and saved sets
    assert p.evaluate("H=>H.filter(q=>!DQ.isSaved(q)).length", H) == 0
    a.go('#/history'); assert a.get('dq.rec.' + ck) == rec and a.get('dq.att.old1') == old, 'the record and the old result are untouched'
    a.done()


@test
def eliminate(b, w):
    """Crossing out options: a note to oneself that never changes a mark, a record, points or time, and says nothing before marking."""
    a = App(b, w, 'dark' if w in (320, 820) else 'light', seed={'dq.setup': {'markOn': 'tap', 'shuffleOpts': True, 'xpo': False, 'shuffle': False}}); p = a.p; a.go('#/hb2/physiology/past')
    start = lambda n, more='{}', st='{}': p.evaluate("([n,more,st])=>{const d=DQ.state().cache['hb2/physiology'],ids=d.past.filter(q=>q.type==='sba'&&!q.lock&&q.opts.length>=4&&!(q.alts||[]).length).slice(0,n).map(q=>q.id);DQ.beginAttempt(DQ.buildAttempt(DQ.route(),ids,Object.assign(DQ.getSetup(),JSON.parse(st)),'Crossing out','',JSON.parse(more)))}", [n, more, st])
    key = lambda: p.evaluate("()=>{const a=DQ.state().attempt,q=DQ.state().cache[a.courseKey].byId[a.qids[a.idx]];return [q.ans,q.opts.map(o=>o.k).filter(k=>k!==q.ans),q.id]}")
    x = lambda k: a.act('cross', f'[data-k="{k}"]'); opt = lambda k: p.locator(f'.opt[data-k="{k}"]'); state = lambda: json.dumps([a.get('dq.rec.' + PHYS), p.evaluate('DQP.events().length'), p.evaluate('DQP.state().xp')])
    start(4); right, wrong, first = key(); before = state(); assert a.attempt()['order'], 'the options are mixed'
    expect(p.locator('.cross')).to_have_count(len(wrong) + 1); expect(a.act('uncross')).to_have_count(0); el = opt(right).bounding_box(); x(right).click(); expect(opt(right)).to_have_class(re.compile('cut')); expect(x(right)).to_have_attribute('aria-pressed', 'true'); assert abs(opt(right).bounding_box()['height'] - el['height']) < 2
    assert p.evaluate("k=>getComputedStyle(document.querySelector('.opt[data-k=\"'+k+'\"] .ot')).textDecorationLine", right) == 'line-through'
    x(wrong[0]).click(); a.shot('qb-eliminate'); same = lambda k: p.evaluate("k=>[...document.querySelector('.opt[data-k=\"'+k+'\"]').classList].sort().join()", k); assert same(right) == same(wrong[0])   # the right one looks like any other
    expect(p.locator('#app')).not_to_contain_text('You eliminated'); expect(opt(right)).to_have_attribute('aria-checked', 'false'); assert state() == before and not a.attempt()['marked'] and not a.attempt()['ans']
    x(wrong[0]).click(); expect(opt(wrong[0])).not_to_have_class(re.compile('cut')); a.tap('uncross'); expect(p.locator('.opt.cut')).to_have_count(0); expect(a.act('uncross')).to_have_count(0)
    # moving about, leaving, coming back: the same options, wherever they stand
    x(right).click(); x(wrong[1]).click(); a.tap('next'); r2, w2, second = key(); expect(p.locator('.opt.cut')).to_have_count(0); x(w2[0]).click(); a.tap('prev'); expect(p.locator('.opt.cut')).to_have_count(2)
    p.reload(); expect(p.locator('.opt.cut')).to_have_count(2); a.tap('exit'); p.locator('#keep').check(); a.tap('leave'); a.go('#/hb2/physiology/past'); p.locator('.resumerow button, button.resumerow').first.click(); expect(p.locator('.qcard')).to_be_visible(); assert {p.locator('.opt.cut').nth(i).get_attribute('data-k') for i in range(2)} == {right, wrong[1]}
    # answering stays separate: a crossed-out option can still be chosen, and is marked as usual
    opt(wrong[1]).click(); expect(p.locator('.cutnote')).to_have_text('You eliminated the correct answer.'); expect(p.locator('.cross')).to_have_count(0); expect(opt(right)).to_have_class(re.compile('ok.*cut|cut.*ok')); a.shot('qb-eliminate-marked')
    p.locator('.qnav .main').click(); opt(r2).click(); expect(p.locator('.cutnote')).to_have_count(0); p.locator('.qnav .main').click(); r3, w3, _ = key(); x(r3).click(); x(r3).click(); opt(r3).click(); p.locator('.qnav .main').click(); r4, w4, fourth = key(); x(r4).click(); opt(r4).click(); expect(p.locator('.cutnote')).to_be_visible(); p.locator('.qnav .main').click(); a.finish()
    assert p.evaluate('()=>[DQ.state().last.right,DQ.state().last.bad]') == [3, 1]; expect(a.act('reviewcross')).to_contain_text('You eliminated 2 correct answers'); a.shot('qb-eliminate-result')
    a.tap('reviewcross'); expect(p.locator('.rv')).to_have_count(2); expect(p.locator('.cutnote')).to_have_count(2); expect(a.act('rfilter', '[data-v="cross"]')).to_have_attribute('aria-pressed', 'true'); a.shot('qb-eliminate-review'); p.reload(); expect(p.locator('.cutnote').first).to_be_visible()
    a.tap('retrywrong'); expect(p.locator('.qcard')).to_be_visible(); expect(p.locator('.opt.cut')).to_have_count(0); assert not a.attempt().get('el') and a.attempt()['qids'] == [first]; a.answer(True); a.finish(); expect(p.locator('[data-a=reviewcross]')).to_have_count(0); a.tap('reviewall'); expect(p.locator('[data-a=rfilter][data-v=cross]')).to_have_count(0)
    # a simulation says nothing until it is handed in, whatever is crossed out
    a.go('#/hb2/physiology/past'); start(3); p.evaluate("()=>{const a=DQ.state().attempt;a.settings.marking='end';a.limit=a.limit0=600;DQ.render()}"); r, wr, _ = key(); x(r).click(); opt(wr[0]).click(); expect(p.locator('.opt.sel')).to_have_count(1); expect(p.locator('.cross')).to_have_count(len(wr) + 1); expect(p.locator('#app')).not_to_contain_text('You eliminated'); assert a.attempt()['limit'] == 600
    a.tap('next'); r, wr, _ = key(); x(r).click(); a.tap('qmenu'); a.tap('uncrossall'); expect(p.locator('.opt.cut')).to_have_count(0); assert not any(a.attempt()['el'].values()); a.tap('prev'); expect(p.locator('.opt.cut')).to_have_count(0); expect(p.locator('.opt.sel')).to_have_count(1); x(key()[0]).click()
    a.tap('next'); a.tap('next'); a.tap('finish'); a.finish(); expect(a.act('reviewcross')).to_contain_text('1 correct answer'); got = p.evaluate('()=>DQ.state().last.got'); assert got == 0
    # with a keyboard: Shift and the letter
    if w >= 800:
        a.go('#/hb2/physiology/past'); start(1); p.keyboard.press('Shift+B'); expect(p.locator('.opt').nth(1)).to_have_class(re.compile('cut')); assert not a.attempt()['ans']; p.locator('.cross').nth(1).focus(); p.keyboard.press('Enter'); expect(p.locator('.opt.cut')).to_have_count(0); assert p.evaluate("document.activeElement.dataset.a") == 'cross'
    a.done()
    # the same answers with and without crossing out leave the same record and the same points
    out = []
    for cut in (False, True):
        c = App(b, w, seed={'dq.setup': {'markOn': 'tap', 'xpo': False, 'shuffle': False}}); c.go('#/hb2/physiology/past'); a, p = c, c.p; start(5)
        for i in range(5):
            r, wr, _ = key()
            if cut: x(r if i % 2 else wr[0]).click()
            c.answer(i != 2)
        c.finish(); rec = c.get('dq.rec.' + PHYS); out.append([{k: [v['n'], v['c'], v['ok']] for k, v in rec.items()}, p.evaluate('DQP.state().xp'), p.evaluate("()=>{const l=DQ.state().last;return [l.pct,l.right,l.bad]}")]); c.done()
    assert out[0] == out[1], out

@test
def keyboard(b, w):
    if w < 800: return
    a = App(b, w); p = a.p; a.go('#/hb2/physiology/past'); p.locator('.subbox summary').nth(1).focus(); p.keyboard.press('Enter'); expect(p.locator('.subbox[open] summary b')).to_have_text(['Vessels']); p.locator('.subbox[open] .tlist button').first.focus(); p.keyboard.press('Enter'); expect(p.locator('.setupsheet')).to_be_visible(); p.locator('[data-a="start"]').focus(); p.keyboard.press('Enter'); expect(p.locator('.qcard')).to_be_visible()
    n = len(a.attempt()['qids']); p.evaluate("()=>{const a=DQ.state().attempt,d=DQ.state().cache[a.courseKey];a.idx=a.qids.findIndex(id=>d.byId[id].type==='sba');DQ.render()}"); i = a.attempt()['idx']; p.keyboard.press('a'); expect(p.locator('.expl')).to_be_visible(); p.keyboard.press('Enter'); assert a.attempt()['idx'] == min(i + 1, n - 1); p.keyboard.press('ArrowLeft')
    p.locator('.exptoggle').focus(); was = p.locator('.exptoggle').get_attribute('aria-expanded'); p.keyboard.press('Enter'); assert p.locator('.exptoggle').get_attribute('aria-expanded') != was; assert p.evaluate("document.activeElement.dataset.a") == 'explain'; assert a.attempt()['idx'] == i
    p.keyboard.press('Escape'); a.done()

args = sys.argv[1:]; widths = [int(x) for x in args if x.isdigit()] or [320, 390, 820, 1280]; names = [x for x in args if not x.isdigit()] or list(TESTS)
exe = '/opt/pw-browsers/chromium' if Path('/opt/pw-browsers/chromium').exists() else which('google-chrome'); failed = []
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
    for w in widths:
        for n in names:
            try: TESTS[n](b, w); print('ok  ', w, n, flush=True)
            except Exception as e:
                tb = e.__traceback__; line = None
                while tb: line = tb.tb_lineno if tb.tb_frame.f_code.co_filename == __file__ else line; tb = tb.tb_next
                failed.append((w, n)); print('FAIL', w, n, 'line', line, str(e)[:700].replace('\n', ' '), flush=True)
                for c in b.contexts:
                    if c.pages and SHOTS: c.pages[-1].screenshot(path=f'{SHOTS}/FAIL-{n}-{w}.png')
                    c.close()
    b.close()
print('qbank:', len(widths) * len(names) - len(failed), 'of', len(widths) * len(names), 'passed'); sys.exit(bool(failed))
