"""Everything Home can open: the tab that lights up, the exact page, Back to Home's own place, and the other tabs left alone.
Run from the repository root. Pass widths and/or journey names to run only those. Set SHOTS=<folder> to save screenshots.
Android's Back button is simulated with the browser's own Back; it is not a check on a real phone."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from shutil import which
import json, os, sys, time
from playwright.sync_api import sync_playwright, expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
    def do_GET(self):
        if self.path.startswith('/breakdowns/'): # a stand-in for the reader, which lives in another repository
            body = b'<!doctype html><title>reader</title><h1>reader</h1><a id="up">back</a><script>up.href="/"+new URLSearchParams(location.search).get("back")</script>'
            self.send_response(200); self.send_header('Content-Type', 'text/html'); self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body); return
        super().do_GET()
class Server(ThreadingHTTPServer):
    def handle_error(self, *_): pass
server = Server(('127.0.0.1', 0), Quiet); Thread(target=server.serve_forever, daemon=True).start()
root = f'http://127.0.0.1:{server.server_port}/'; SHOTS = os.environ.get('SHOTS')
P, G = '#/hb2/physiology', '#/hb1/sem1/gsl-1'
# Notes every page drawn, with the tab that is active, so a page that shows for one frame is caught.
SPY = """()=>{window.seen=[];const note=()=>{const r=window.DQ&&DQ.route();if(!r)return;const t=DQ.nav.tab()+' '+r.view+(DQ.state().sheet?' '+DQ.state().sheet.kind:'');if(seen[seen.length-1]!==t)seen.push(t)};new MutationObserver(note).observe(document.getElementById('app'),{childList:true,subtree:true});note()}"""

class Phone:
    def __init__(self, b, width, year='hb2', motion='reduce', **seed):
        self.w = width; self.moves = motion != 'reduce'; self.errors = []; self.ctx = b.new_context(viewport={'width': width, 'height': 800}, is_mobile=width < 700, has_touch=width < 700, reduced_motion=motion, service_workers='block'); self.ctx.add_init_script(path='pilot.js')  # the app keeps its records in a space of its own (pilot.js); so do these tests
        s = {'dq.year': year, 'dq.intro': True, **seed}
        self.ctx.add_init_script('if(!localStorage.seeded){localStorage.seeded=1;const s=' + json.dumps(s) + ';for(const k in s)localStorage.setItem(k,JSON.stringify(s[k]))}')
        self.p = self.ctx.new_page(); self.p.set_default_timeout(8000); self.p.on('pageerror', lambda e: self.errors.append(str(e)))
    def open(self, h=''): self.p.goto(root + h); self.p.wait_for_function("()=>window.DQ&&DQ.route()&&!document.querySelector('.loading')"); return self
    def at(self, h, tab=None, lit=True):
        """The address, the active tab, and the lit tab as the eye and a screen reader get it."""
        self.p.wait_for_function('h=>location.hash===h||(h.endsWith("*")&&location.hash.startsWith(h.slice(0,-1)))', arg=h)
        if tab:
            self.p.wait_for_function('t=>DQ.nav.tab()===t', arg=tab)
            if lit:
                a = self.p.locator('.tabbar [aria-current="page"]'); expect(a).to_have_count(1); expect(a).to_have_attribute('data-tab', tab); expect(a.locator('span')).to_have_count(1)
            else: expect(self.p.locator('.tabbar')).to_have_count(0)
    def tab(self, t): self.p.locator(f'.tabbar a[data-tab="{t}"]').click()
    def act(self, a, extra=''): return self.p.locator(f'[data-a="{a}"]{extra}:visible').first
    def back(self): self.p.evaluate('history.back()'); self.p.wait_for_timeout(150)
    def spy(self): self.p.evaluate(SPY)
    def seen(self): self.p.wait_for_timeout(120); return self.p.evaluate('seen')
    def get(self, k): return self.p.evaluate('k=>JSON.parse(localStorage.getItem(k))', k)
    def saves(self): return self.p.evaluate("[...Array(localStorage.length)].map((_,i)=>localStorage.key(i)).filter(k=>k.startsWith('dq.save.')).length")
    def sections(self): return [x for x in self.p.locator('.sysbox[open]>summary b,.subbox[open]>summary b').all_inner_texts() if x]
    def shot(self, n):
        assert self.p.evaluate('document.documentElement.scrollWidth-innerWidth') <= 0, (n, self.w)
        if SHOTS: self.p.wait_for_timeout(200); self.p.screenshot(path=f'{SHOTS}/{n}-{self.w}.png')
    def done(self): assert not self.errors, self.errors; self.ctx.close()

    # Home > Physiology > Cardiovascular, scrolled to one topic
    def cardio(self, topic='cardiac-cycle'):
        p = self.p; p.locator('.mc', has_text='Physiology').click(); self.at(P, 'home')
        if self.sections()[:1] != ['Cardiovascular']: p.locator('.sysbox>summary', has_text='Cardiovascular').click()
        self.topic = topic; row = p.locator(f'[data-topic="{topic}"]')
        if not row.is_visible(): p.evaluate("t=>{for(let d=document.querySelector('[data-topic=\"'+t+'\"]').closest('details');d;d=d.parentElement.closest('details'))if(!d.open)d.querySelector('summary').click()}", topic)
        row.evaluate("e=>e.scrollIntoView({block:'center'})"); p.wait_for_timeout(700 if self.moves else 120); row.evaluate("e=>e.scrollIntoView({block:'center'})"); p.wait_for_timeout(80); self.place = p.evaluate('scrollY'); self.open_ = self.sections(); return self
    def sheet(self): self.p.locator(f'[data-topic="{self.topic}"]').click(); expect(self.p.locator('.topicsheet')).to_be_visible(); return self.p.locator('.topicsheet')
    def home(self, focus=True):
        """Home is where it was left: course, sections, scroll, and the action sheet closed."""
        self.at(P, 'home'); expect(self.p.locator('.overlay')).to_have_count(0); assert self.sections() == self.open_, (self.sections(), self.open_)
        self.p.wait_for_function('w=>Math.abs(scrollY-w)<3', arg=self.place)
        if focus: assert self.p.evaluate('document.activeElement.dataset.topic') == self.topic, 'keyboard focus returns to the topic'

# The brief's own example, and the Q Bank left as it was
def filters(b, w):
    a = Phone(b, w).open(); p = a.p
    a.tab('qbank'); p.locator('.cover', has_text='Biochemistry').click(); a.act('csem', '[data-v="sem2"]').click(); a.act('bankcoll', '[data-v="past"]').click()
    p.evaluate('scrollTo(0,240)'); p.wait_for_timeout(100); y, sec = p.evaluate('scrollY'), a.sections()
    def same():
        a.at('#/qbank', 'qbank'); expect(p.locator('.cp[aria-pressed="true"]')).to_have_text('Biochemistry'); expect(p.locator('.semseg [aria-pressed="true"]')).to_have_text('Semester 2'); expect(p.locator('.cseg [aria-pressed="true"]')).to_contain_text('Past'); assert a.sections() == sec; p.wait_for_function('w=>Math.abs(scrollY-w)<3', arg=y)
    a.tab('home'); a.cardio()
    for coll in ('past', 'curated', 'past'): # repeated trips behave the same
        a.sheet(); a.spy(); n = p.evaluate('history.length'); a.act('topicgo', f'[data-v="{coll}"]').click(); expect(p.locator('.setupsheet')).to_be_visible()
        a.at(P + '/' + coll, 'qbank'); s = p.evaluate('DQ.state().sheet'); assert s['sel'] == ['cardiac-cycle'] and s['r']['coll'] == coll and s['r']['course'] == 'physiology', s
        assert {x.split(' ')[0] + ' ' + x.split(' ')[1] for x in a.seen()} <= {'home topic', 'qbank topics'}, a.seen(); assert p.evaluate('history.length') == n, 'no extra history entry'
        assert p.evaluate("!!document.activeElement.closest('.setupsheet')"), 'keyboard focus is in the setup'
        if coll == 'past': a.shot('past-questions-from-home')
        a.back(); a.home()
    a.tab('qbank'); same(); a.back(); a.home(False)
    a.sheet(); a.act('topicgo', '[data-v="past"]').click(); p.keyboard.press('Escape'); a.home(); a.tab('qbank'); same()
    # the app's own close button, then a different semester of the same course from Home
    a.tab('home'); a.back(); a.at('#/home', 'home'); p.locator('.mc', has_text='Biochemistry').click(); a.act('csem', '[data-v="sem1"]').click();
    p.locator('[data-topic]:visible').first.click(); a.act('topicgo').click(); a.at('#/hb2/biochemistry/sem1/*', 'qbank'); p.locator('.setupsheet [data-a="closesheet"]').first.click(); a.at('#/hb2/biochemistry/sem1', 'home'); a.tab('qbank'); same(); a.done()

# A quiz from Home: save, leave, resume, reload, Back and Forward, no copies and no lost answers
def quiz(b, w):
    a = Phone(b, w).open(); p = a.p; a.cardio(); a.sheet(); a.act('topicgo', '[data-v="past"]').click(); a.act('setupprefs').click(); a.act('setuptimer', '[data-v="auto"]').click(); a.act('setupprefs').click(); a.act('start').click(); p.locator('.qstem').wait_for(); a.at('#/quiz', 'qbank', False); a.shot('quiz-from-home')
    st = lambda: p.evaluate("()=>{const x=DQ.state().attempt;return{id:x.id,n:Object.keys(x.ans).length,left:x.limit,t:x.elapsed}}")
    first = lambda: p.locator('.opt').first.click() if p.locator('.opt').count() else p.locator('[data-a="tf"]').first.click()
    first(); p.wait_for_timeout(1200); was = st(); assert was['n'] == 1
    a.back(); expect(p.locator('.overlay [data-a="leave"]')).to_be_visible(); a.at('#/quiz', 'qbank', False) # asks first
    a.back(); expect(p.locator('.overlay')).to_have_count(0); p.locator('.qstem').wait_for()
    p.reload(); p.locator('.qstem').wait_for(); now = st(); assert now['id'] == was['id'] and now['n'] == 1 and now['left'] == was['left'] and now['t'] >= was['t'] - 1, (was, now); assert a.saves() == 1
    a.act('exit').click(); box = p.locator('.overlay input[type="checkbox"]'); box.check() if box.count() and not box.is_checked() else None; a.act('leave').click(); a.home(False)
    a.tab('qbank'); a.at('#/qbank', 'qbank'); a.tab('home'); a.home(False); a.back(); a.at('#/home', 'home')
    # Continue on Home opens the saved quiz itself, in the Q Bank
    for how in ('back', 'exit', 'back'):
        a.spy(); a.act('resume').click(); p.locator('.qstem').wait_for(); a.at('#/quiz', 'qbank', False); now = st(); assert now['id'] == was['id'] and now['n'] == 1 and now['left'] == was['left'] and now['t'] >= was['t'] - 1, (was, now)
        assert {x.split(' sheet')[0] for x in a.seen()} <= {'home home', 'qbank quiz'}, a.seen(); a.back() if how == 'back' else a.act('exit').click(); a.at('#/home', 'home'); assert a.saves() == 1
    p.evaluate('history.forward()'); p.locator('.qstem').wait_for(); a.at('#/quiz', 'qbank', False); assert st()['id'] == was['id'] and a.saves() == 1; a.back(); a.at('#/home', 'home')
    # finishing: results, their review, and Done back to Home
    a.act('resume').click(); p.locator('.qstem').wait_for(); a.act('endpractice').click() if p.locator('[data-a="endpractice"]:visible').count() else None
    p.evaluate("()=>{const x=DQ.state().attempt;x.qids.length=1;x.idx=0}"); p.evaluate("()=>{DQ.state().sheet=null;DQ.render()}")
    for _ in range(4):
        if p.locator('.scorecard').count(): break
        for sel in ('[data-a="submitnow"]:visible', '.qbtns .btn.primary:visible', '[data-a="next"]:visible', '[data-a="finish"]:visible', '.overlay [data-a="finish"]:visible', '[data-a="submit"]:visible'):
            if p.locator(sel).count(): p.locator(sel).first.click(); p.wait_for_timeout(250); break
    p.locator('.scorecard').wait_for(); a.at('#/results/*', 'qbank', False); assert a.saves() == 0
    a.act('reviewall').click(); a.at('#/review/*', 'qbank', False); a.back(); p.locator('.scorecard').wait_for(); p.reload(); p.locator('.scorecard').wait_for()
    p.locator('.reshead .iconbtn').click(); a.at('#/home', 'home'); a.tab('qbank'); a.at('#/qbank', 'qbank'); a.done()

# Breakdown, Understanding Check and Summary, all in Study
def study(b, w):
    a = Phone(b, w).open(); p = a.p; a.tab('study'); a.act('stcat', '[data-v="sum"]').click() if p.locator('[data-a="stcat"][data-v="sum"]').count() else p.locator('[data-v="sum"]').first.click()
    p.evaluate('scrollTo(0,300)'); p.wait_for_timeout(100); y = p.evaluate('scrollY'); a.tab('home'); a.cardio()
    def same(): a.tab('study'); a.at('#/study', 'study'); expect(p.locator('.cats [aria-pressed="true"]')).to_have_text('Summaries'); p.wait_for_function('w=>Math.abs(scrollY-w)<3', arg=y); a.tab('home'); a.home(False)
    for name, path in (('Summary', '/summary/cardiac-cycle'), ('Understanding Check', '/check/cardiac-cycle')):
        a.sheet().locator('a.tile', has_text=name).click(); a.at(P + path, 'study', False); p.locator('h1:visible').first.wait_for()
        if name == 'Summary': # its own steps first: down the page, a reload, then the top button
            p.evaluate('scrollTo(0,600)'); p.wait_for_timeout(150); p.reload(); a.at(P + path, 'study', False); p.locator('.sumtext').first.wait_for(); a.shot('summary-from-home')
        p.locator('[data-a="back"]:visible').first.click(); a.home(); same()
        p.evaluate('history.forward()'); a.at(P + path, 'study', False); a.back(); a.home(False) # Forward opens it again, in Study
    # a check started from Home is Study's, and Continue brings it back
    a.sheet().locator('a.tile', has_text='Understanding Check').click(); a.act('lncheck').click(); p.locator('.qstem').wait_for(); a.at('#/quiz', 'study', False)
    p.locator('.opt').first.click(); a.back(); a.act('leave').wait_for(); a.act('leave').click(); a.at(P + '/check/cardiac-cycle', 'study', False); a.back(); a.home(False)
    # Breakdown: the reader, then straight back to Home with the sheet closed, by its own Back and by the browser's
    for how in ('link', 'browser'):
        a.sheet().locator('a[data-read]').first.click(); p.locator('h1', has_text='reader').wait_for(); assert 'back=%23%2Fhb2%2Fphysiology#' in p.url, p.url
        p.locator('#up').click() if how == 'link' else p.go_back(); p.wait_for_function('()=>window.DQ&&DQ.route()'); a.home(False); a.back(); a.at('#/home', 'home'); p.locator('.mc', has_text='Physiology').click(); a.at(P, 'home'); a.cardio_again()
    same(); a.done()
def cardio_again(self): # after leaving the course page it opens fresh
    self.p.evaluate('history.back()'); self.at('#/home', 'home'); self.cardio()
Phone.cardio_again = cardio_again

# Topic cards, due reviews and an unfinished round
def cards(b, w):
    a = Phone(b, w).open(P + '/past'); p = a.p; qid = p.evaluate("()=>DQ.currentData().past.find(q=>q.topic==='cardiac-cycle').id"); t = p.evaluate('DQCore.today()'); old = {'s': 1, 'due': t - 1, 'd': t - 4, 'h': 'n', 'v': [], 'at': t - 9, 'n': 1}
    p.evaluate("([c,d,r])=>{localStorage.setItem('dq.cards',JSON.stringify({decks:d,cards:c,notes:{}}));localStorage.setItem('dq.cardrec',JSON.stringify(r));localStorage.setItem('dq.cardver','2')}", [{f'c{i}': dict({'d': 'd1' if i < 4 else 'd2', 'f': f'q{i}', 'b': f'A long answer that has to be judged, number {i}'}, **({'q': qid} if i < 3 else {})) for i in range(6)}, [{'id': 'd1', 'title': 'Heart', 'at': 1}, {'id': 'd2', 'title': 'Other', 'at': 2}], {'c4': old, 'c5': old}])
    p.evaluate("sessionStorage.clear()"); p.goto(root + 'manifest.webmanifest'); a.open(); a.at('#/home', 'home')
    # the Flashcards tab is left inside a deck
    a.tab('flashcards'); a.at('#/flashcards', 'flashcards'); p.evaluate("DQ.nav.go('#/flashcards/d2')"); a.at('#/flashcards/d2', 'flashcards'); a.tab('home')
    def same(tab='home'): a.tab('flashcards'); a.at('#/flashcards/d2', 'flashcards'); a.tab('home')
    def rate(): p.locator('.fcstage>.fccard.flip').click(position={'x': 30, 'y': 30}); p.locator('.fcstage>.fccard.flip.open').wait_for(); a.act('fcrate', '[data-v="n"]').click(); p.wait_for_timeout(150)
    # due reviews, from the card on Home: the queue itself
    a.spy(); p.locator('.fy.cards').click(); a.at('#/flashcards/run', 'flashcards', False); p.locator('.fcstage').wait_for(); run = a.get('dq.fcrun'); assert run['mode'] == 'review', run; assert set(a.seen()) <= {'home home', 'flashcards flashcards'}, a.seen(); a.shot('due-cards-from-home')
    rate(); done = a.get('dq.fcrun')['n']; p.reload(); p.locator('.fcstage').wait_for(); assert a.get('dq.fcrun')['id'] == run['id'] and a.get('dq.fcrun')['n'] == done
    a.back(); a.act('fclater').click(); a.at('#/home', 'home'); same()
    # the round left unfinished is on Home and opens itself
    c = p.locator('.fy.go'); c.click(); a.at('#/flashcards/run', 'flashcards', False); assert a.get('dq.fcrun')['id'] == run['id'] and a.get('dq.fcrun')['n'] == done; a.back(); a.act('fclater').click() if p.locator('[data-a="fclater"]:visible').count() else None; a.at('#/home', 'home')
    # a topic's own cards while a round is open: the choice, then the cards, then Home as it was
    a.cardio(); a.sheet(); a.act('topiccards').click(); a.act('fcfresh').wait_for(); a.back(); expect(a.p.locator('.topicsheet')).to_be_visible(); a.act('topiccards').click(); a.act('fcfresh').click(); a.at('#/flashcards/run', 'flashcards', False)
    now = a.get('dq.fcrun'); assert sorted(now['scope']['ids']) == ['c0', 'c1', 'c2'] and now['id'] != run['id'], now; a.act('fcexit').click(); a.home(False); same(); a.home(False)
    a.sheet(); a.act('topiccards').click(); a.at('#/flashcards/run', 'flashcards', False)
    for _ in range(40): # to the end of the round, then Done
        if p.evaluate('location.hash') != '#/flashcards/run': break
        if p.locator('.fcstage>.fccard.flip:not(.open)').count(): rate()
        else: a.act('fcfinish').click() if p.locator('[data-a="fcfinish"]:visible').count() else p.locator('.btn.primary:visible').first.click(); p.wait_for_timeout(100)
    a.at('#/flashcards/done', 'flashcards'); a.shot('cards-done-from-home'); p.locator('.acts-col a', has_text='Done').click(); a.home(False); same(); a.done()

# Anatomy practicals and Sign Language
def practicals(b, w):
    a = Phone(b, w).open(); p = a.p; a.tab('qbank'); p.locator('.cover', has_text='Biochemistry').click(); a.tab('home'); p.locator('.mc', has_text='Anatomy').click(); A = '#/hb2/anatomy'; a.at(A, 'home')
    t = p.locator('.tile', has_text='Anatomy practicals'); t.scroll_into_view_if_needed(); p.wait_for_timeout(100); y = p.evaluate('scrollY')
    def home(): a.at(A, 'home'); p.wait_for_function('w=>Math.abs(scrollY-w)<3', arg=y)
    for how in ('up', 'back'): t.click(); a.at(A + '/sc', 'qbank'); a.shot('practicals-from-home'); p.locator('.crumbs .back').click() if how == 'up' else a.back(); home()
    t.click(); a.at(A + '/sc', 'qbank'); a.act('pxsheet', '[data-v="pxset"]').click(); a.act('pxstart').click(); a.at('#/practical/run', 'qbank', False); run = a.get('dq.pr.run'); p.reload(); a.at('#/practical/run', 'qbank', False); assert a.get('dq.pr.run')['id'] == run['id']
    a.back(); a.at(A + '*', None); a.at(A, 'home') if p.evaluate('DQ.nav.tab()') == 'home' else (a.back(), a.at(A, 'home')); a.back(); a.at('#/home', 'home')
    a.spy(); a.act('go', '[data-k="#/practical/run"]').click(); a.at('#/practical/run', 'qbank', False); assert a.get('dq.pr.run')['id'] == run['id']; assert set(a.seen()) <= {'home home', 'qbank px'}, a.seen(); a.back(); a.at('#/home', 'home')
    a.tab('qbank'); a.at('#/qbank', 'qbank'); expect(p.locator('.cp[aria-pressed="true"]')).to_have_text('Biochemistry'); a.done()

def signs(b, w):
    a = Phone(b, w, year='hb1', **{'dq.sem.hb1': 'sem1', 'dq.qbank.hb1': {'c': 'bmc', 'coll': 'past'}}).open(); p = a.p; p.locator('.mc', has_text='Sign').click(); a.at(G, 'home'); p.locator('.gshero').wait_for()
    def home(): a.at(G, 'home'); p.locator('.gshero').wait_for(); expect(p.locator('.overlay')).to_have_count(0)
    a.act('gslesson').click(); a.at(G + '/lesson', 'study', False); a.act('gsnext').click() if p.locator('[data-a="gsnext"]:visible').count() else None; a.shot('sign-lesson-from-home'); a.back(); home()
    a.act('gslesson').click(); a.at(G + '/lesson', 'study', False); a.act('gsquit').click(); a.act('gsleave').click() if p.locator('[data-a="gsleave"]:visible').count() else None; home()
    for h in p.evaluate("g=>[...new Set([...document.querySelectorAll('#app a[href^=\"'+g+'/\"]')].map(x=>x.getAttribute('href')))]", G): # every page linked from the course
        p.locator(f'a[href="{h}"]:visible').first.click(); a.at(h, 'study', p.locator('.tabbar').count() > 0); a.back(); home()
    for act in ('gsident', 'gstheory', 'gsbank'):
        if not p.locator(f'[data-a="{act}"]:visible').count(): continue
        a.act(act).click(); a.at(G + '/curated', 'qbank'); a.shot(act + '-from-home'); a.back(); home()
    a.back(); a.at('#/home', 'home'); row = p.locator('.fy.go'); expect(row).to_have_attribute('data-k', G + '/lesson'); row.click(); a.at(G + '/lesson', 'study', False); a.back(); a.at('#/home', 'home')
    a.tab('qbank'); expect(p.locator('.cp[aria-pressed="true"]')).to_have_count(1); assert a.get('dq.qbank.hb1')['c'] == 'bmc'; a.done()

# Pages that belong to nobody else, links from outside, a slow start and a parked visit
def edges(b, w):
    a = Phone(b, w).open(); p = a.p
    for h, how in (('#/profile', '.avatar'), ('#/progress', '.progcard')): p.locator(how).click(); a.at(h, 'home'); a.back(); a.at('#/home', 'home')
    a.tab('study'); a.at('#/study', 'study'); a.back(); a.at('#/home', 'home'); p.locator('.avatar').click(); p.locator('.tile', has_text='Settings').click(); a.at('#/settings', 'home'); a.back(); a.at('#/profile', 'home'); a.back(); a.at('#/home', 'home')
    expect(p.locator('.topicsheet', has_text='Challenge')).to_have_count(0); a.cardio(); expect(a.sheet().locator('text=Challenge')).to_have_count(0); a.back(); a.home() # Arena is not built, so the sheet does not offer it
    # sheets opened, closed, opened: Home itself, no steps left over
    a.sheet(); a.act('closesheet', '.iconbtn').click(); a.home(); a.back(); a.at('#/home', 'home')
    # a visit left through the bar: another tab, then Home. Home is as it was and the visited tab has its own page back
    a.cardio(); p.evaluate(f"DQ.nav.go('{P}/past')"); a.at(P + '/past', 'qbank'); a.tab('flashcards'); a.at('#/flashcards', 'flashcards'); a.tab('qbank'); a.at(P + '/past', 'qbank'); a.tab('home'); a.home(False); a.tab('qbank'); a.at('#/qbank', 'qbank'); a.tab('home')
    p.evaluate(f"DQ.nav.go('{P}/past')"); a.at(P + '/past', 'qbank'); a.tab('qbank'); a.at('#/qbank', 'qbank'); a.back(); a.home(False)
    # Forward after Back opens the same page in the same tab
    p.evaluate(f"DQ.nav.go('{P}/curated')"); a.at(P + '/curated', 'qbank'); a.back(); a.home(False); p.evaluate('history.forward()'); a.at(P + '/curated', 'qbank'); a.back(); a.home(False); a.done()
    # the same address opened twice from outside leaves a step with nothing new in it; a quiz from Home must still be left by one Back
    a = Phone(b, w, year='hb1', **{'dq.sem.hb1': 'sem1'}).open('#/home'); p = a.p; Q = '#/hb1/sem1/medical-genetics'
    for h in (Q, '#/home', Q, Q): p.goto(root + h); p.wait_for_timeout(120)
    a.act('qzstart').click(); p.locator('.qstem').wait_for(); a.at('#/quiz', 'qbank', False); a.act('exit').click(); a.at(Q, 'home'); a.done()
    # opened from outside: the tab it belongs to, and no Home page made up behind it
    a = Phone(b, w).open(P + '/past'); p = a.p; a.at(P + '/past', 'qbank'); assert not p.evaluate('DQ.nav.visiting()'); a.p.locator('.crumbs .back').click(); a.at('#/qbank', 'qbank'); a.done()
    a = Phone(b, w).open(P + '/study/cardiac-cycle'); p = a.p; a.act('topicgo', '[data-v="past"]').click(); a.at(P + '/past', 'qbank'); a.back(); a.at(P, 'home'); expect(p.locator('.overlay')).to_have_count(0); a.done()
    # the course list is slow: a reload inside a visit waits for it, and Back still finds Home
    a = Phone(b, w).open(); p = a.p; a.cardio(); a.sheet(); a.act('topicgo', '[data-v="past"]').click(); a.at(P + '/past', 'qbank'); held = []; p.route('**/data/catalog.json', lambda r: held.append(r)); p.reload(wait_until='commit')
    while not held: p.wait_for_timeout(30)
    p.wait_for_timeout(200); held[0].continue_(); a.at(P + '/past', 'qbank'); expect(p.locator('.setupsheet')).to_be_visible(); a.back(); a.home(False); a.done()
    # with movement on, the same places
    a = Phone(b, w, motion='no-preference').open(); a.cardio(); a.sheet(); p = a.p; a.act('topicgo', '[data-v="past"]').click(); a.at(P + '/past', 'qbank'); a.back(); a.home(); a.done()

J = {f.__name__: f for f in (filters, quiz, study, cards, practicals, signs, edges)}
if __name__ == '__main__':
    widths = [int(x) for x in sys.argv[1:] if x.isdigit()] or [320, 390, 820, 1280]; names = [x for x in sys.argv[1:] if not x.isdigit()] or list(J); bad = 0
    with sync_playwright() as pw:
        exe = '/opt/pw-browsers/chromium' if Path('/opt/pw-browsers/chromium').exists() else which('google-chrome')
        b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
        for w in widths:
            for n in names:
                try: J[n](b, w); print('home routes ok', w, n, flush=True)
                except Exception as e: # carry on, so one run reports every route
                    bad += 1; tb = e.__traceback__; at = []
                    while tb: at.append(tb.tb_lineno); tb = tb.tb_next
                    print('FAILED', w, n, 'line', at, str(e)[:700], flush=True)
        b.close()
    sys.exit(1 if bad else 0)
