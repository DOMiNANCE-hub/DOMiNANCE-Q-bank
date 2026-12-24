"""Flashcards and Agent NOVA. Run from the repository root. Pass widths to run only those. Set SHOTS=<folder> to save screenshots.
The decks, shared decks and pictures used here are made up for the test and never leave it. The clock is the test's own."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from shutil import which
from datetime import datetime, timedelta
import io, json, os, re, sys
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright, expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass
class Server(ThreadingHTTPServer):
    def handle_error(self, *_):  # a page closed while a file was on its way
        pass

server = Server(('127.0.0.1', 0), Quiet)
Thread(target=server.serve_forever, daemon=True).start()
root = f'http://127.0.0.1:{server.server_port}/'
SHOTS = os.environ.get('SHOTS')
START = datetime(2027, 3, 1, 9, 0)

def deck(id, topic, title, n, tier='core', sys='cvs', rev=1, **more):
    return dict({'id': id, 'c': 'hb2/physiology', 'sys': sys, 'sysTitle': 'Cardiovascular' if sys == 'cvs' else 'Renal', 'topic': topic, 'topicTitle': title, 'title': title + (' Deep Dive' if tier == 'deep' else ''), 'tier': tier, 'n': n, 'rev': rev, 'file': f'data/decks/{id}.json', 'approved': {'by': 'test', 'on': '2027-01-01'}}, **more)
def cards(id, n, make=None):
    return {'cards': [dict({'id': f'{id}.{i}', 'f': f'{id} question {i}', 'b': f'Long answer number {i} that a student has to judge without any help'}, **(make(i) if make else {})) for i in range(1, n + 1)]}
FILES = {'t.core': cards('t.core', 100), 't.deep': cards('t.deep', 12), 't.ecg': cards('t.ecg', 6), 't.short': cards('t.short', 4, lambda i: {'b': f'node {i}'}), 't.renal': cards('t.renal', 3)}
SHELF = [deck('t.core', 'cardiac-cycle', 'The Cardiac Cycle', 100), deck('t.deep', 'cardiac-cycle', 'The Cardiac Cycle', 12, 'deep'), deck('t.ecg', 'ecg', 'The ECG', 6), deck('t.short', 'pulses', 'Pulses', 4), deck('t.renal', 'gfr', 'Filtration', 3, sys='renal'),
         dict(deck('t.unapproved', 'shock', 'Shock', 5), approved=None)]
FIVE = {'mcq': {'f': 'Which chamber pumps into the aorta?', 'b': 'Left ventricle', 'o': ['Right atrium', 'Left ventricle', 'Left atrium'], 'a': 1, 'x': 'It has the thickest wall.'},
        'typed': {'f': 'Name the pacemaker of the heart', 'b': 'Sinoatrial node', 'alt': ['SA node']}, 'blank': {'k': 'cloze', 'zh': 'The P wave shows <span data-c="1">atrial</span> depolarisation', 'p': [1], 'f': 'The P wave shows _____ depolarisation', 'b': 'atrial'},
        'order': {'f': 'Order the path of an impulse', 'b': 'SA node, AV node, bundle of His', 'seq': ['SA node', 'AV node', 'Bundle of His']}, 'image': {'k': 'occ', 'n': 'n1', 't': 'a', 'f': 'Name this part', 'b': 'Aorta', 'ty': 1}}

def picture(w=900, h=600, labels=0, fmt='JPEG', orient=None):
    im = Image.new('RGB', (w, h), '#f4e3d7'); d = ImageDraw.Draw(im); d.ellipse((w * .3, h * .2, w * .7, h * .9), fill='#c85a54')
    for i in range(labels):
        x, y = w * (.04 + .19 * (i % 5)), h * (.08 + .3 * (i // 5)); d.rectangle((x, y, x + w * .12, y + h * .08), fill='#fff', outline='#333'); d.text((x + 6, y + 6), f'Part {i + 1}', fill='#111')
    o = io.BytesIO(); ex = Image.Exif()
    if orient: ex[274] = orient
    im.save(o, fmt, exif=ex); return o.getvalue()

class App:
    """One student on one device, with a clock the test moves."""
    def __init__(self, browser, width=390, scheme='light', motion='reduce', shelf=True, sw=False, text=None):
        self.b, self.w, self.scheme = browser, width, scheme
        self.ctx = browser.new_context(viewport={'width': width, 'height': 800}, is_mobile=width < 500, has_touch=width < 900, device_scale_factor=2 if SHOTS else 1, color_scheme=scheme, reduced_motion=motion, service_workers='allow' if sw else 'block', timezone_id='Africa/Accra', locale='en-GB'); self.ctx.add_init_script(path='pilot.js')  # the app keeps its records in a space of its own (pilot.js); so do these tests
        self.now = START; self.ctx.clock.install(time=START); self.shelf = list(SHELF) if shelf else []; self.files = dict(FILES); self.net = []
        self.ctx.route('**/data/decks/*.json', self.decks); self.p = self.page()
        self.p.goto(root); self.p.evaluate("t=>{localStorage.setItem('dq.year','\"hb2\"');localStorage.setItem('dq.installDismissed','true');if(t)localStorage.setItem('dq.text',JSON.stringify(t))}", text)
    def page(self):
        p = self.ctx.new_page(); p.set_default_timeout(8000); self.errors = getattr(self, 'errors', []); p.on('pageerror', lambda e: self.errors.append(str(e) + str(e.stack or '')[:300]))
        p.on('request', lambda r: self.net.append(r.method + ' ' + r.url) if r.method != 'GET' else None); return p
    def decks(self, route):
        name = route.request.url.split('/')[-1].split('?')[0][:-5]
        route.fulfill(json={'v': 1, 'decks': self.shelf} if name == 'index' else self.files[name])
    def act(self, a, x=''): return self.p.locator(f'[data-a="{a}"]{x}')
    def go(self, h=''): self.p.goto(root + '#/flashcards' + h); self.p.wait_for_function('window.DQ&&DQ.route()&&DQ.route().view==="flashcards"'); self.p.reload(); self.p.wait_for_function('window.DQCards&&document.body.dataset.fc'); return self
    def days(self, n=1, reload=True):
        self.now += timedelta(days=n); self.ctx.clock.set_system_time(self.now)
        if reload: self.p.reload()
    def get(self, k): return self.p.evaluate("k=>JSON.parse(localStorage.getItem(k))", k)
    def put(self, k, v): self.p.evaluate("([k,v])=>localStorage.setItem(k,JSON.stringify(v))", [k, v])
    def core(self, js): return self.p.evaluate('()=>{const C=DQCore;return ' + js + '}')
    def fits(self): assert self.p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'), (self.w, self.p.url, self.p.evaluate("[...document.querySelectorAll('#app *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1&&!e.closest('.chips,.fctools,.occpad,.fcghost')).slice(0,4).map(e=>e.className)"))
    def shot(self, name, full=False):
        self.fits()
        if SHOTS: self.p.wait_for_timeout(350); self.p.screenshot(path=f'{SHOTS}/{name}-{self.w}-{self.scheme}.png', full_page=full)
    def seed(self, cards, decks=None, rec=None):
        self.p.evaluate("([c,d,r])=>{localStorage.setItem('dq.cards',JSON.stringify({decks:d,cards:c,notes:{}}));if(r)localStorage.setItem('dq.cardrec',JSON.stringify(r));localStorage.setItem('dq.cardver','2')}", [cards, decks or [{'id': 'd1', 'title': 'My heart deck', 'at': 1}], rec])
    def rate(self, m): # turn the card, then choose
        self.p.locator('.fcstage>.fccard.flip').click(position={'x': 30, 'y': 30}); self.p.locator('.fcstage>.fccard.flip.open').wait_for(); self.act('fcrate', f'[data-v="{m}"]').click()
    def play(self, how=lambda i, t: 'n', stop=None): # go on until the round ends
        i = 0
        while self.p.locator('.fcround').count() == 0:
            if stop is not None and i >= stop: return i
            if self.p.locator('.fcstage>.fccard.flip').count(): self.rate(how(i, ''))
            else:
                self.p.evaluate("()=>{const x=DQCore.current(),k=DQCore.checkOf(DQCore.card(x.cur.id),x.cur.turn);window.__a=k.type==='choice'?k.a:k.type==='blanks'?k.a:k.a}")
                a = self.p.evaluate('__a'); good = how(i, 'check') in 'ns'
                if self.act('fcpickopt').count(): self.act('fcpickopt', f'[data-i="{a if good else (a + 1) % 2}"]').click()
                elif good:
                    for n, v in enumerate(a if isinstance(a, list) else [a]): self.p.locator('.fcin input').nth(n).fill(v)
                    self.act('fccheck').click()
                else: self.act('fcgive').click()
                self.act('fccontinue').click()
            i += 1
        return i
    def done(self): assert not self.errors, self.errors; self.ctx.close()

def journey(b, w, scheme):
    """Landing, decks, a long session with reloads, rounds, summary, browsing. At every size and in both colours."""
    a = App(b, w, scheme); p = a.p
    a.go(); expect(p.locator('.fchero h2')).to_have_text('Your first cards'); expect(p.locator('.novabtn.locked')).to_be_visible(); a.shot('home-empty')
    assert p.evaluate("(()=>{const n=document.querySelector('.novabtn').getBoundingClientRect();return [...document.querySelectorAll('.fcacts .btn')].every(b=>{const r=b.getBoundingClientRect();return r.right<=n.left+4||r.bottom<=n.top})})()"), 'NOVA covers a button'
    a.act('fcnova').click(); expect(p.locator('.novaneed')).to_have_count(2); expect(p.locator('.novaneed').first).to_contain_text('0 of 7'); a.shot('nova-locked'); a.act('closesheet', '.iconbtn').click()
    # Explore: only approved decks; a preview changes nothing; Core and Deep Dive are separate
    p.locator('.fcd', has_text='Explore').click(); expect(p.get_by_text('Shock')).to_have_count(0); a.shot('explore'); p.locator('[data-topic="cardiac-cycle"]').first.click()
    expect(p.locator('.fcoffer')).to_have_count(2); expect(p.locator('.fcoffer').first.locator('.fcprev li')).to_have_count(5); p.locator('.fcprev summary').first.click(); a.shot('explore-topic'); assert a.get('dq.cardrec') is None
    a.act('fcadd', '[data-id="t.core"]').click(); expect(p.locator('.fcoffer').first.get_by_text('Open Deck')).to_be_visible(); p.get_by_text('Open Deck').click()
    expect(p.locator('.fcprog')).to_contain_text('100 cards'); expect(p.locator('.fcprog')).to_contain_text('0% started'); expect(p.locator('.fcdue')).to_have_text('Nothing due today')
    assert a.core("[C.dueCount(),C.freshCount()]") == [0, 100]  # new cards are never due
    # Learn: a round of twenty, exact place after a reload
    a.act('fcgo', '[data-v="learn"]').click(); expect(p.locator('.tabbar')).to_have_count(0); expect(p.locator('.pos')).to_contain_text('1 of 20'); expect(a.act('fcrate')).to_have_count(0); a.shot('card-front')
    p.locator('.fccard').click(position={'x': 30, 'y': 30}); expect(a.act('fcrate')).to_have_count(4); assert a.act('fcrate').all_inner_texts() == ['Missed it', 'Partly', 'Struggled', 'Nailed it']; a.shot('card-back')
    p.locator('.fccard').click(position={'x': 30, 'y': 30}); expect(a.act('fcrate')).to_have_count(0)  # tapped again: the answer is hidden
    a.play(lambda i, t: 'm' if i == 2 else 'p' if i == 5 else 'n', stop=11); was = p.locator('.fccard.flip .f .fcq').inner_text(); n = p.locator('.pos').inner_text(); p.reload(); expect(p.locator('.fccard.flip .f .fcq')).to_have_text(was); assert p.locator('.pos').inner_text() == n
    p.locator('.fccard.flip').click(position={'x': 30, 'y': 30}); p.reload(); expect(p.locator('.fccard.flip.open')).to_be_visible()
    a.act('fcrate', '[data-v="s"]').click(); after = p.locator('.fccard.flip .f .fcq').inner_text(); rec = a.get('dq.cardrec'); p.reload(); expect(p.locator('.fccard.flip .f .fcq')).to_have_text(after); a.act('fcundo').click()
    expect(p.locator('.fccard.flip .f .fcq')).to_have_text(was); assert len(a.get('dq.cardrec')) == len(rec) - 1; a.act('fcrate', '[data-v="n"]').click()
    a.act('fcover').click(); expect(p.locator('.fcsum')).to_contain_text('New in this round'); a.shot('overview'); p.get_by_text('Resume Session').click()
    a.act('fcexit').click(); expect(a.act('fclater')).to_have_text('Resume Later'); expect(a.act('fcfinish')).to_have_text('Finish & View Summary'); a.shot('exit'); a.act('fclater').click()
    p.goto(root + '#/home'); expect(p.locator('.fy.go')).to_contain_text('The Cardiac Cycle'); p.locator('.fy.go').click(); expect(p.locator('.fccard')).to_be_visible(); p.go_back(); expect(p.locator('.sheet')).to_contain_text('Leaving'); a.act('fclater').click()
    a.go(); expect(p.locator('.fcres')).to_contain_text('of 20 new'); a.shot('home-resume'); p.locator('.fcres').click()
    a.play(); expect(p.locator('.fcround h1')).to_have_text('Round 1 done'); expect(a.act('fcnextround')).to_have_text('Continue · Next 20'); a.shot('round'); p.reload(); expect(p.locator('.fcround h1')).to_have_text('Round 1 done')
    assert len(a.get('dq.cardrec')) == 20
    a.act('fcfinish').click(); expect(p.locator('h1')).to_have_text('Session done'); expect(p.locator('.fcsum')).to_contain_text('20 of 100'); expect(p.locator('.fcrated')).to_be_visible(); expect(p.get_by_text('Marked by DOMiNANCE')).to_have_count(0); a.shot('summary', True)
    p.reload(); expect(p.locator('h1')).to_have_text('Session done'); p.get_by_text('Done', exact=True).click(); a.go(); expect(p.locator('.fcres')).to_have_count(0)
    a.act('fcstreak').click(); expect(p.locator('.cal .on')).to_have_count(1); a.shot('calendar'); a.act('closesheet', '.iconbtn').click()
    # browsing never grades
    before = json.dumps(a.get('dq.cardrec')); a.go('/t.core'); a.shot('deck', True); a.act('fccount', '[data-v="0"]').click(); expect(a.act('fcfilter', '[data-v="0"]')).to_have_attribute('aria-pressed', 'true'); a.act('fcfilter', '[data-v=""]').click(); a.act('fcexp').first.click(); expect(p.locator('.exb')).to_be_visible(); a.shot('browse')
    a.act('fcfull', '[data-v="1"]').click(); p.locator('.fccard.flip').click(position={'x': 30, 'y': 30}); a.act('fcbmove', '[data-v="1"]').click(); expect(p.locator('.fcnavs')).to_contain_text('2 of 100'); expect(a.act('fcrate')).to_have_count(0); a.shot('browse-card'); assert json.dumps(a.get('dq.cardrec')) == before
    a.go('/decks'); a.shot('my-decks'); a.go('/settings'); a.shot('settings'); a.done()

def rounds(b):
    """Rounds of 1, 19, 20, 21 and 100 new cards, catch-up rounds, and several decks at once."""
    for n, want in [(1, [1]), (19, [19]), (20, [20]), (21, [20, 1]), (100, [20] * 5)]:
        a = App(b, 390); a.seed({f'c{i}': {'d': 'd1', 'f': f'q{i}', 'b': f'A long answer that has to be judged, number {i}'} for i in range(n)}); a.go(); a.act('fclearn').click(); seen = []
        for k, size in enumerate(want):
            assert a.p.locator('.pos').inner_text().split('of')[-1].strip() == str(size); a.play(lambda i, t: 'n'); seen.append(size)
            left = n - sum(seen)
            if left: expect(a.act('fcnextround')).to_have_text(f'Continue · Next {min(20, left)}'); a.act('fcnextround').click()
            else: expect(a.act('fcnextround')).to_have_count(0); expect(a.p.locator('.fcround h1')).to_have_text('No new cards left')
        assert len(a.get('dq.cardrec')) == n; a.done()
    a = App(b, 390); t = a.core('C.today()'); cards_ = {f'c{i}': {'d': 'd1' if i % 2 else 'd2', 'f': f'q{i}', 'b': f'A long answer that has to be judged, number {i}'} for i in range(45)}
    a.seed(cards_, [{'id': 'd1', 'title': 'One', 'at': 1}, {'id': 'd2', 'title': 'Two', 'at': 2, 'refs': ['c1']}], {f'c{i}': {'s': 1, 'due': t - 9, 'd': t - 12, 'h': 'n', 'v': [], 'at': t - 20, 'n': 1} for i in range(40)})
    a.go(); expect(a.p.locator('.hs')).to_contain_text('Welcome back'); a.act('fcreview').click(); expect(a.p.locator('.pos')).to_contain_text('1 of 20'); a.play(); expect(a.act('fcnextround')).to_have_text('Continue · Next 20'); a.act('fcfinish').click(); expect(a.p.locator('.fcsum')).to_contain_text('Still due today20')
    a.go(); a.act('fclearn').click(); expect(a.p.locator('.fcnum')).to_have_text('2 decks · 5 different cards'); expect(a.act('fcstorder', '[data-v="deck"]')).to_have_attribute('aria-pressed', 'true'); a.act('closesheet', '.iconbtn').click()
    a.act('fcfree').click(); expect(a.p.locator('.fcnum')).to_have_text('2 decks · 45 different cards'); a.shot('start'); a.act('fcstgo').click(); before = json.dumps(a.get('dq.cardrec')); a.rate('m'); a.act('fcjump', '[data-v="-1"]').click(); a.act('fcjump', '[data-v="1"]').click(); assert json.dumps(a.get('dq.cardrec')) == before
    a.go(); a.act('fcreview').click(); expect(a.p.locator('.sheet')).to_contain_text('unfinished session'); a.act('fcfresh').click(); expect(a.p.locator('.pos')).to_contain_text('of 20'); a.done()

def schedule(b):
    """Days 1, 4, 11 and 25, then gaps of 30 and 45. Locked In after three checked days, kept after one failed check, lost after two."""
    a = App(b, 390); a.seed({'c1': {'d': 'd1', 'f': 'Name the pacemaker', 'b': 'Sinoatrial node'}}); a.go(); a.act('fclearn').click(); a.play(); day = 0
    for gap, days in [(1, 1), (3, 2), (7, 3), (14, 3), (30, 3), (45, 3), (45, 3)]:
        a.days(gap - 1); assert a.core('C.dueCount()') == (0 if gap > 1 else 0 if gap - 1 == 0 else 1), gap
        a.days(1); day += gap; assert a.core('C.dueCount()') == 1, day
        a.go(); a.act('fcreview').click(); expect(a.p.locator('.fcin input')).to_be_visible(); a.p.locator('.fcin input').fill('sinoatrial Node '); a.p.keyboard.press('Enter'); expect(a.p.locator('.fcres2')).to_contain_text('Correct')
        assert len(a.get('dq.cardrec')['c1']['v']) == days
        if day == 11: expect(a.p.locator('.fccard.gold')).to_be_visible(); expect(a.p.locator('.fcdays')).to_contain_text('Locked In'); a.shot('locked-in')
        a.act('fccontinue').click(); a.act('fcfinish').click()
    assert a.get('dq.fccredit')['n'] == 1 and len([e for e in a.get('dq.events') if e['type'] == 'card.mastered']) == 1
    for k in (1, 2): # two failed checks in a row
        a.days(45 if k == 1 else 1); a.go(); a.act('fcreview').click(); a.act('fcgive').click(); expect(a.p.locator('.fcres2')).to_contain_text('Not quite'); assert bool(a.get('dq.cardrec')['c1'].get('lk')) == (k == 1); a.act('fccontinue').click()
        while a.p.locator('.fcround').count() == 0: a.play()
        a.act('fcfinish').click()
    a.done()

def formats(b, w=390):
    """Every marked format, what may be spelled differently, and what a check must not reveal."""
    a = App(b, w); p = a.p; t = a.core('C.today()'); names = list(FIVE)
    a.seed({k: dict(v, d='d1') for k, v in FIVE.items()}, rec={k: {'s': 0, 'due': t, 'd': t - 1, 'h': 'n', 'v': [], 'at': t - 1, 'n': 1} for k in names})
    p.evaluate("""async b=>{const x=JSON.parse(localStorage.getItem('dq.cards'));x.notes={n1:{img:'pp',w:900,h:600,mode:'all',masks:[{g:'a',r:[.1,.1,.2,.1]},{g:'b',r:[.5,.5,.2,.1]}]}};localStorage.setItem('dq.cards',JSON.stringify(x));
      await new Promise((ok,no)=>{const q=indexedDB.open('dq-cards',1);q.onupgradeneeded=()=>q.result.createObjectStore('files');q.onsuccess=()=>{const t=q.result.transaction('files','readwrite');t.objectStore('files').put(new Blob([new Uint8Array(b)],{type:'image/jpeg'}),'img:pp');t.oncomplete=()=>{q.result.close();ok()}}})}""", list(picture()))
    a.go(); a.act('fcreview').click(); got = set()
    while p.locator('.fcround').count() == 0:
        id = a.get('dq.fcrun')['cur']['id']; expect(a.act('fcrate')).to_have_count(0)
        if id == 'mcq': assert 'thickest' not in p.locator('.fccard').inner_text(); a.act('fcpickopt', '[data-i="0"]').click(); expect(p.locator('.opt.ok')).to_contain_text('Left ventricle'); expect(p.locator('.opt.no')).to_contain_text('Right atrium')
        elif id == 'typed': a.act('fccheck').click(); expect(p.locator('.toast')).to_contain_text('Type an answer'); p.locator('.fcin input').fill('sa  node'); a.act('fccheck').click()
        elif id == 'blank': assert 'atrial' not in p.locator('.fccard').inner_text(); p.locator('.fcin input').fill('Atrial'); a.act('fccheck').click()
        elif id == 'order':
            for _ in range(6):
                g = a.get('dq.fcrun')['cur']['given']; i = next((i for i in range(3) if g[i] != i), None)
                if i is None: break
                a.act('fcmoveup', f'[data-i="{g.index(i)}"]').click()
            a.act('fccheck').click()
        elif id == 'image': expect(p.locator('.occ .ask')).to_have_count(1); expect(p.locator('.occ .cover')).to_have_count(1); assert 'Aorta' not in p.locator('.fccard').inner_html(); p.locator('.occ').click(); expect(p.locator('.fczoom')).to_be_visible(); p.locator('[data-z="1"]').click(); p.locator('[data-z="0"]').click(); p.locator('.fcin input').fill('aorta'); a.act('fccheck').click()
        expect(p.locator('.fcres2')).to_contain_text('Not quite' if id == 'mcq' and id not in got else 'Correct' if id != 'mcq' else 'Not quite'); got.add(id); a.shot('check-' + id); p.reload(); expect(p.locator('.fcres2')).to_be_visible(); a.act('fccontinue').click() # a marked answer waits for Continue
    assert got == set(names); a.act('fcfinish').click(); expect(p.get_by_text('Marked by DOMiNANCE')).to_be_visible(); expect(p.locator('.fcstat.three').last).to_contain_text('80%'); expect(p.locator('.fcrated')).to_have_count(0); a.shot('summary-checks', True); a.done()

def editors(b, w=390):
    """Writing cards in each format, drafts, pictures, linked cards, and what an edit does to progress."""
    a = App(b, w); p = a.p; ed = lambda k: p.locator(f'.fced[data-k="{k}"]'); mine = lambda: a.get('dq.cards')
    a.go(); a.act('fcnew', '.iconbtn').click(); a.act('fcnewcard').click(); a.act('fcsave').click(); expect(p.locator('.toast')).to_contain_text('front is empty')
    p.locator('[data-fc="nd"]').fill('Heart <b>deck</b>'); ed('fh').click(); p.keyboard.type('What is Ca2+ for?'); p.keyboard.press('Control+A'); a.act('fcstyle', '[data-v="b"]').click(); a.shot('editor')
    p.wait_for_timeout(450); a.ctx.clock.run_for(500); p.reload(); expect(p.locator('.fcrest')).to_be_visible(); expect(ed('fh')).to_have_text('What is Ca2+ for?') # an interrupted draft
    p.evaluate("document.querySelector('.fced[data-k=bh]').innerHTML='<img src=x onerror=window.bad=1><i>Contraction</i><script>window.bad=1</script>';document.querySelector('.fced[data-k=bh]').dispatchEvent(new Event('input',{bubbles:true}))"); a.act('fcpreview').click(); expect(p.locator('.fcpv').last).to_contain_text('Contraction'); a.act('closesheet', '.iconbtn').click(); a.act('fcsaveanother').click()
    expect(ed('fh')).to_have_text(''); c = list(mine()['cards'].values())[0]; assert c['fh'] == '<b>What is Ca2+ for?</b>' and c['b'] == 'Contraction' and 'img' not in c['bh'], c; assert mine()['decks'][0]['title'] == 'Heart <b>deck</b>'
    # both directions, each with its own schedule
    a.act('fcfmt', '[data-v="rev"]').click(); ed('fh').fill('Bradycardia'); ed('bh').fill('A slow heart rate'); a.act('fcrevown').click(); ed('rf').fill('What is a slow heart rate called?'); a.act('fcsaveanother').click(); r = [x for x in mine()['cards'].values() if x.get('dir')]; assert len(r) == 2 and r[0]['n'] == r[1]['n'] and {x['f'] for x in r} == {'Bradycardia', 'What is a slow heart rate called?'}
    # hidden phrases
    a.act('fcfmt', '[data-v="cloze"]').click(); ed('zh').click(); p.keyboard.type('Preload is stretch and afterload is resistance')
    for word in ('stretch', 'resistance'):
        p.evaluate("w=>{const f=document.querySelector('.fced[data-k=zh]'),k=document.createTreeWalker(f,4);let n;while(n=k.nextNode()){const i=n.data.indexOf(w);if(i>=0){const r=document.createRange();r.setStart(n,i);r.setEnd(n,i+w.length);const s=getSelection();s.removeAllRanges();s.addRange(r);break}}}", word); p.wait_for_timeout(60); a.act('fchide').click()
    expect(p.locator('.fczs li')).to_have_count(2); a.shot('editor-blanks'); p.locator('[data-fc="flag"][data-k="one"]').check(); expect(p.locator('#fczl')).to_contain_text('1 card'); p.locator('[data-fc="flag"][data-k="one"]').uncheck(); a.act('fcsave').click(); expect(p.locator('.fced')).to_have_count(0); a.go('/' + mine()['decks'][0]['id']); expect(p.locator('.fcprog')).to_contain_text('5 cards')
    z = [x for x in mine()['cards'].values() if x.get('k') == 'cloze']; assert sorted(x['b'] for x in z) == ['resistance', 'stretch'] and '_____' in z[0]['f']
    # edits: style and notes keep progress without asking, new meaning asks
    id = next(k for k, x in mine()['cards'].items() if x['b'] == 'Contraction'); t = a.core('C.today()'); a.put('dq.cardrec', {id: {'s': 3, 'due': t + 5, 'd': t - 9, 'h': 'nnn', 'v': [t - 9], 'at': t - 30, 'n': 3}})
    a.go('/edit/' + id); ed('bh').click(); p.keyboard.press('Control+A'); a.act('fcstyle', '[data-v="mark"]').click(); a.act('fcsave').click(); expect(p.locator('.fced')).to_have_count(0); assert a.get('dq.cardrec')[id]['s'] == 3 and '<mark>' in mine()['cards'][id]['bh']
    a.go('/edit/' + id); ed('bh').fill('Contraction and clotting'); a.act('fcsave').click(); expect(p.locator('.sheet h3')).to_have_text('Has the meaning of this card changed?'); a.shot('meaning'); a.act('fcmeango', '[data-v=""]').click(); expect(p.locator('.fced')).to_have_count(0); assert a.get('dq.cardrec')[id]['s'] == 3
    a.go('/edit/' + id); ed('fh').fill('What is potassium for?'); a.act('fcsave').click(); a.act('fcmeango', '[data-v="1"]').click(); expect(p.locator('.fced')).to_have_count(0); assert id not in (a.get('dq.cardrec') or {})
    # notes, bookmarks, suspension, reset and bulk changes
    deck_ = mine()['decks'][0]['id']; a.go(f'/{deck_}/browse'); a.act('fccmenu').first.click(); a.act('fcnote').click(); p.fill('#fcnt', 'only for me'); a.act('fcnotego').click(); a.act('fccselect').click(); a.act('fccall').click(); expect(p.locator('.dock')).to_contain_text('5 selected'); a.act('fcbulk').click(); a.shot('bulk'); a.act('fcbsusp', '[data-v="1"]').click(); expect(p.locator('.fclist')).to_contain_text('Suspended'); assert a.core('C.freshCount()') == 0
    a.act('fccselect').click(); a.act('fccall').click(); a.act('fcbulk').click(); a.act('fcbsusp', '[data-v=""]').click(); expect(p.locator('.fclist')).not_to_contain_text('Suspended'); a.act('fccselect').click(); a.act('fccsel').first.click(); a.act('fcbulk').click(); a.act('fcdel').click(); a.act('fcdelgo').click(); expect(p.locator('.fclist > li')).to_have_count(4); assert not a.errors, a.errors; assert not p.evaluate('window.bad'); a.done()

def pictures(b, w=390):
    """A turned photo with fifteen covers, at three sizes; and a picture that is not one."""
    a = App(b, w); p = a.p; a.go('/new'); a.act('fcfmt', '[data-v="occ"]').click()
    p.locator('[data-fc="occimg"]').first.set_input_files({'name': 'x.jpg', 'mimeType': 'image/jpeg', 'buffer': b'not a picture'}); expect(p.locator('.toast')).to_contain_text('could not be used')
    p.locator('[data-fc="occimg"]').first.set_input_files({'name': 'turned.jpg', 'mimeType': 'image/jpeg', 'buffer': picture(2400, 1600, 15, orient=6)}); p.locator('#occsvg').wait_for(); d = a.get('dq.fcdraft')['new']; assert (d['w'], d['hh']) == (1067, 1600), (d['w'], d['hh'])
    pad = p.locator('#occsvg'); 
    for i in range(15):
        p.locator('.occpad').evaluate("(e,y)=>e.scrollTop=y", 0); pad.scroll_into_view_if_needed(); s = p.evaluate("(()=>{const r=document.querySelector('#occsvg').getBoundingClientRect(),q=document.querySelector('.occpad').getBoundingClientRect();return[r.x,r.y,r.width,Math.min(r.height,q.height)]})()")
        if i < 13: x, y = s[0] + s[2] * (.05 + .3 * (i % 3)), s[1] + s[3] * (.04 + .19 * (i // 3)); p.mouse.move(x, y); p.mouse.down(); p.mouse.move(x + s[2] * .1, y + s[3] * .04); p.mouse.move(x + s[2] * .2, y + s[3] * .09); p.mouse.up()
        elif i == 13:
            a.act('fctool', '[data-v="free"]').click(); s = p.evaluate("(()=>{const r=document.querySelector('#occsvg').getBoundingClientRect(),q=document.querySelector('.occpad').getBoundingClientRect();return[r.x,r.y,r.width,Math.min(r.height,q.height)]})()"); x, y = s[0] + s[2] * .5, s[1] + s[3] * .88; p.mouse.move(x, y); p.mouse.down(); [p.mouse.move(x + dx, y + dy) for dx, dy in ((20, -8), (40, 0), (40, 12), (20, 18), (4, 10))]; p.mouse.up()
        else: a.act('fcaddbox').click()
        expect(p.locator('.occlab li')).to_have_count(i + 1)
    for i in range(15): p.locator('[data-fc="lab"]').nth(i).fill(f'Part {i + 1}')
    m0 = a.get('dq.fcdraft'); a.ctx.clock.run_for(500); m = a.get('dq.fcdraft')['new']['masks']; assert any('p' in x for x in m) and all(0 <= v <= 1 for x in m for v in (x.get('r') or [])); a.shot('editor-picture', True)
    pad.focus(); p.keyboard.press('ArrowRight'); a.act('fczoomed', '[data-v="1"]').click(); a.shot('editor-picture-zoom'); a.act('fcsave').click(); expect(p.locator('.fced')).to_have_count(0); a.go('/' + a.get('dq.cards')['decks'][0]['id']); expect(p.locator('.fcprog')).to_contain_text('15 cards'); n = list(a.get('dq.cards')['notes'].values())[0]; assert len(n['masks']) == 15
    p.get_by_text('Learn New Cards').click(); spot = "(()=>{const o=document.querySelector('.fcstage .occ'),r=o.getBoundingClientRect(),a=o.querySelector('.ask').getBoundingClientRect(),i=o.querySelector('img').getBoundingClientRect();return[(a.x-r.x)/r.width,(a.y-r.y)/r.height,i.width/r.width,i.height/r.height]})()"
    p.locator('.fcstage .occ .ask').first.wait_for(); at = p.evaluate(spot); a.shot('picture-front'); assert abs(at[2] - 1) < .01 and abs(at[3] - 1) < .01, at
    for size in ((320, 640), (820, 1100), (780, 390)): p.set_viewport_size({'width': size[0], 'height': size[1]}); p.wait_for_timeout(80); now = p.evaluate(spot); assert all(abs(x - y) < .012 for x, y in zip(at, now)), (size, at, now)
    a.done()

def sources(b, w=390):
    """Cards from a question, a chapter, a Summary, the Glossary and a link."""
    a = App(b, w); p = a.p; p.goto(root + '#/hb2/physiology/study/grp-cv-cycle'); p.locator('[data-a="topicgo"][data-v="curated"]').click(); a.act('start').click(); p.locator('.opt').first.click(); stem = p.locator('.qstem').inner_text(); rec = a.get('dq.rec.hb2/physiology'); order = p.evaluate("(()=>{const a=DQ.state().attempt,q=DQ.state().cache[a.courseKey].byId[a.qids[a.idx]];return q.opts.map(o=>o.t)})()")
    a.act('savecard').click(); expect(p.locator('.sheet h3')).to_have_text('Create Flashcard'); a.shot('from-question'); a.act('fcqas', '[data-v="mcq"]').click(); a.shot('from-question-mcq'); a.act('fcqsave').click(); expect(p.locator('.toast')).to_contain_text('Saved to Physiology questions'); expect(a.act('savecard')).to_contain_text('In your flashcards'); c = list(a.get('dq.cards')['cards'].values())[0]
    assert c['f'] == stem and c['o'] == order and c['c'] == 'hb2/physiology' and c['q'] and a.get('dq.rec.hb2/physiology') == rec
    a.act('savecard').click(); expect(p.locator('.sheet h3')).to_have_text('Already in your flashcards'); a.act('fcqview').click(); expect(p.locator('.fcpv')).to_contain_text(stem[:30]); a.act('closesheet', '.iconbtn').click(); a.act('savecard').click(); a.act('fcqmore').click(); a.act('fcqas', '[data-v="exp"]').click(); p.locator('[data-fc="qf"][data-k="f"]').fill('My own question'); a.act('fcqsave').click(); expect(p.locator('.sheet')).to_have_count(0); assert len(a.get('dq.cards')['cards']) == 2
    lean = p.evaluate("""()=>{const q=(s,o,a)=>DQEdit.alone({stem:s,ans:'k'+a,opts:o.map((t,i)=>({k:'k'+i,t}))});return [q('What is the pacemaker of the heart?',['SA node','AV node'],0),q('Which of the following is true?',['a','b'],0),q('All are causes except',['a','b'],0),q('What raises it?',['Heat','All of the above'],0),q('What raises it?',['Heat','Cold'],1)]}"""); assert lean == [True, False, False, False, True], lean
    # chapter: Core is added once and opened
    p.goto(root + '#/hb2/physiology/summary/cardiac-cycle'); p.locator('[data-a="lncards"]').first.click(); expect(p.get_by_text('Start Learning')).to_be_visible(); expect(p.get_by_text('Maybe later')).to_be_visible(); a.shot('chapter-cards'); a.act('lndeck', '[data-v="later"]').click(); expect(p.get_by_text('Continue Learning')).to_be_visible(); a.act('lndeck', '[data-v="learn"]').click(); expect(p.locator('.pos')).to_contain_text('1 of 20'); a.act('fcexit').click()
    assert a.get('dq.decks')['t.core']['on'] == 1 and not a.get('dq.decks').get('t.deep')
    # removing a deck keeps what was learnt
    a.go('/t.core'); a.act('fcgo', '[data-v="learn"]').click(); a.rate('n'); a.act('fcexit').click(); a.act('fcfinish').click(); a.go('/t.core'); a.act('fcdmenu').click(); a.act('fcoff').click(); a.go('/explore/cardiac-cycle'); assert len(a.get('dq.cardrec')) == 1 and a.core("C.scopeIds({all:1}).length") == 2; a.act('fcadd', '[data-id="t.core"]').click(); expect(p.get_by_text('Open Deck')).to_be_visible(); assert a.core("C.tallyOf(C.deckIds('t.core')).seen") == 1
    # a corrected answer is asked again, and says so
    a.shelf[0] = deck('t.core', 'cardiac-cycle', 'The Cardiac Cycle', 101, rev=2); f = cards('t.core', 101); k = next(iter(a.get('dq.cardrec'))); next(x for x in f['cards'] if x['id'] == k).update(b='A corrected answer that is long enough to be judged by hand', rv=2); a.files['t.core'] = f; a.days(2); a.go('/t.core'); expect(p.locator('.fcprog')).to_contain_text('101 cards'); assert a.core('C.dueCount()') == 1; a.act('fcgo', '[data-v="review"]').click(); p.locator('.fccard').click(position={'x': 30, 'y': 30}); expect(p.locator('.fcup')).to_be_visible(); a.shot('corrected')
    a.act('fcrate', '[data-v="n"]').click(); a.act('fcfinish').click()
    # whole system, and a choice of topics
    a.go('/explore'); a.act('fcaddsys', '[data-s="renal"]').click(); expect(p.locator('.toast')).to_contain_text('Added'); a.act('fcxsel').click(); a.act('fcxpick', '[data-id="hb2/physiology|ecg"]').click(); a.act('fcxpick', '[data-id="hb2/physiology|pulses"]').click(); a.shot('explore-select'); a.act('fcxadd').click(); expect(p.locator('.toast')).to_contain_text('2 decks added'); assert sorted(k for k, d in a.get('dq.decks').items() if d['on']) == ['t.core', 't.ecg', 't.renal', 't.short']
    a.go('/decks'); expect(p.locator('.sysbox')).to_have_count(2); a.shot('my-decks-courses'); p.locator('[data-fc="q"]').fill('renal question 2'); expect(p.locator('.fclist li')).to_have_count(1)
    # copying, keeping and reporting a DOMiNANCE card
    a.go('/t.ecg/browse'); a.act('fccmenu').first.click(); a.shot('card-menu'); a.act('fcreport').click(); expect(p.locator('.sheet h3')).to_have_text('Report card'); p.go_back(); expect(p.locator('.sheet')).to_have_count(0); a.act('fccmenu').first.click(); a.act('fccopy').click(); p.locator('.fced[data-k="bh"]').fill('My wording'); a.act('fcsave').click(); expect(p.locator('.fced')).to_have_count(0); assert any(x.get('src', '').startswith('c:t.ecg') and x['b'] == 'My wording' for x in a.get('dq.cards')['cards'].values())
    # sharing: without a server nothing pretends to be sent; with the test's own store the whole way works
    own = next(d['id'] for d in a.get('dq.cards')['decks'] if d['title'].startswith('Physiology')); a.net.clear(); a.go('/' + own); a.act('fcdmenu').click(); a.act('fcshare').click(); expect(p.locator('.sheet')).to_contain_text('Nothing has been sent'); expect(a.act('fcsharego')).to_have_count(0); expect(p.locator('.sheet .btn[disabled]')).to_have_count(1); a.shot('share'); a.act('closesheet', '.iconbtn').click()
    a.go('/shared/none'); expect(p.get_by_text('not open yet')).to_be_visible(); a.put('dq.name', 'Test Student'); a.put('dq.cardmeta', {k: {'n': 'private thought'} for k in a.get('dq.cards')['cards']}); store = {}
    a.ctx.expose_function('sharePut', lambda x: store.setdefault('tok-1', x) and 'tok-1'); a.ctx.expose_function('shareGet', lambda t: store[t]); a.ctx.add_init_script('window.DQShareAdapter={put:p=>sharePut(p),get:t=>shareGet(t)}')
    a.go('/' + own); a.act('fcdmenu').click(); a.act('fcshare').click(); a.act('fcsharego').click(); expect(p.locator('.sheet a.btn')).to_have_attribute('href', re.compile('^https://wa.me/')); assert 'private thought' not in json.dumps(store) and 'q' not in store['tok-1']['cards'][0], store
    friend = App(b, w); friend.ctx.expose_function('shareGet', lambda t: store[t]); friend.ctx.add_init_script('window.DQShareAdapter={put:0,get:t=>shareGet(t)}'); f = friend.p; friend.go('/shared/tok-1'); expect(f.locator('.lead')).to_contain_text('Made by Test Student'); expect(f.get_by_text('Community-created')).to_be_visible(); friend.shot('shared-preview'); friend.act('fcsaveshared').click(); expect(f.locator('h1')).to_have_text('Physiology questions'); friend.go('/decks'); expect(friend.act('fctab', '[data-v="shared"]')).to_be_visible(); friend.act('fctab', '[data-v="shared"]').click(); expect(f.locator('.dk')).to_contain_text('by Test Student'); friend.done()
    assert not a.net, a.net; a.done()

def nova(b, w=390):
    """Study days, both ways to unlock Agent NOVA, the Off switch, stillness, and reminders that keep to the rules."""
    a = App(b, w, motion='no-preference'); p = a.p; a.seed({f'c{i}': {'d': 'd1', 'f': f'q{i}', 'b': f'A long answer that has to be judged, number {i}'} for i in range(40)}); a.go()
    for day in range(7):
        a.act('fclearn').click() if day == 0 else a.act('fcfree').click(); a.play(lambda i, t: 'n', stop=4); assert a.core('C.cardStreak()') == day; a.play(lambda i, t: 'n', stop=1); assert a.core('C.cardStreak()') == day + 1; assert bool(a.get('dq.nova')) == (day == 6); a.act('fcexit').click(); a.act('fcfinish').click()
        if day < 6: a.days(1); a.go()
    a.go(); expect(p.locator('.novabtn.here')).to_be_visible(); p.wait_for_function("getComputedStyle(document.querySelector('.novapic')).animationName === 'nova-breathe'"); a.shot('home-nova'); a.act('fcnova').click(); expect(p.locator('.novahas')).to_be_visible(); a.shot('nova-unlocked'); a.act('closesheet', '.iconbtn').click()
    p.emulate_media(reduced_motion='reduce'); assert p.evaluate("getComputedStyle(document.querySelector('.novapic')).animationName") == 'none'
    a.days(4); a.go(); assert a.get('dq.nova'); expect(p.locator('.novabtn.here')).to_be_visible(); expect(p.locator('.hs')).to_contain_text('“') # unlocked for good; a line on return
    a.go('/settings'); p.locator('[data-fc="set"][data-k="nova"]').uncheck(); a.go(); expect(p.locator('.novapic')).to_have_count(0); a.shot('home-nova-off')
    for v in ('home', 'qbank', 'study', 'arena', 'profile'): p.goto(root + '#/' + v); p.wait_for_timeout(120); assert p.locator('[src*="nova"]').count() == 0, v
    a.done()
    a = App(b, w); a.seed({f'c{i}': {'d': 'd1', 'f': f'q{i}', 'b': f'node {i}'} for i in range(3)}, rec={}); a.go(); a.act('fclearn').click(); a.play(); assert a.core('C.cardStreak()') == 1 # three cards are all there is
    t = a.core('C.today()'); a.put('dq.fccredit', {'n': 19, 'k': {}}); r = {f'c{i}': {'s': 2, 'due': t + 1, 'd': t - 3, 'h': 'nnn', 'v': [t - 9, t - 5], 'at': t - 20, 'n': 3} for i in range(3)}; a.put('dq.cardrec', r); a.act('fcfinish').click(); a.days(1); a.go(); a.act('fcreview').click(); assert a.get('dq.nova') is None; a.play(stop=1); assert a.get('dq.nova')['by'] == 'cards'; a.done()
    # reminders, with a stand-in for the phone's notifications
    a = App(b, w); p = a.p; a.ctx.add_init_script("""window.sent=[];window.Notification=class{static permission='granted';static requestPermission(){return Promise.resolve('granted')}};Object.defineProperty(navigator,'serviceWorker',{value:{ready:Promise.resolve({showNotification:(t,o)=>{sent.push(o.body);localStorage.setItem('sent',JSON.stringify(sent));return Promise.resolve()}}),addEventListener(){},register:()=>new Promise(()=>{}),controller:null}});window.__hide=0;Object.defineProperty(document,'hidden',{get:()=>!!window.__hide})""")
    t = a.core('C.today()'); a.seed({f'c{i}': {'d': 'd1', 'f': f'q{i}', 'b': f'node {i}'} for i in range(8)}, rec={f'c{i}': {'s': 1, 'due': t, 'd': t - 3, 'h': 'nn', 'v': [t - 5, t - 3], 'at': t - 9, 'n': 2} for i in range(3)}); a.go('/settings'); a.shot('settings-reminders'); poke = lambda: (p.evaluate("window.__hide=1;document.dispatchEvent(new Event('visibilitychange'))"), p.wait_for_timeout(60), p.evaluate('sent.length'))[2]
    at = lambda h, m=0: (setattr(a, 'now', a.now.replace(hour=h, minute=m)), a.ctx.clock.set_system_time(a.now)); at(19); assert poke() == 0; p.evaluate('window.__hide=0'); p.locator('[data-fc="set"][data-k="on"]').check(); at(12); assert poke() == 0; at(23); assert poke() == 0; at(19); assert poke() == 1; assert poke() == 1; body = p.evaluate('sent[0]'); assert '3 cards are ready' in body and 'one more check' in body, body
    a.days(1); at(19); a.go('/settings'); a.put('dq.fcdays', {str(t + 1): 1}); assert poke() == 0; a.done() # today's goal is already met

def colours(b, w=390):
    """Text stays readable on the main screens in all five colour themes, light and dark."""
    js = re.search(r'CONTRAST = """(.*?)"""', Path('tests/look.py').read_text(encoding='utf8'), re.S).group(1)
    for scheme in ('light', 'dark'):
        a = App(b, w, scheme); p = a.p; t = a.core('C.today()'); a.seed({f'c{i}': {'d': 'd1', 'f': f'q{i}', 'b': f'node {i}' if i % 2 else f'A long answer that has to be judged, number {i}', 'x': 'Why'} for i in range(12)}, rec={f'c{i}': {'s': 1, 'due': t if i < 6 else t + 3, 'd': t - 3, 'h': ['nn', 'mm', 'n'][i % 3], 'v': [], 'at': t - 9, 'n': 2, **({'lk': t - 3} if i % 4 == 0 else {})} for i in range(9)}); a.put('dq.nova', {'at': 1, 'by': 'days'})
        for theme in ('', 'amethyst', 'eden', 'aurelia', 'blossom'):
            a.put('dq.colour', theme); low = []
            def look(name): r = p.evaluate(js); low.append(r[0]); assert r[0] >= 4.5, (scheme, theme, name, r)
            for h in ('', '/decks', '/d1', '/d1/browse', '/explore', '/explore/cardiac-cycle', '/new', '/settings'): a.go(h); look(h)
            a.go('/d1/browse'); a.act('fcexp').first.click(); look('open card'); a.act('fccmenu').first.click(); look('card menu'); a.act('closesheet', '.iconbtn').click()
            a.go(); a.act('fcnova').click(); look('nova'); a.act('closesheet', '.iconbtn').click(); a.act('fcstreak').click(); look('calendar'); a.act('closesheet', '.iconbtn').click()
            a.p.evaluate("localStorage.removeItem('dq.fcrun')"); a.go(); a.act('fcfree').click(); look('front'); a.p.locator('.fccard').click(position={'x': 30, 'y': 30}); look('back'); a.act('fcrate', '[data-v="n"]').click()
            a.act('fcover').click(); look('overview'); a.act('fcfinish').click(); look('summary'); a.go('/d1'); a.act('fcgo', '[data-v="review"]').click(); look('review'); a.act('fcexit').click()
            print('  ', scheme, theme or 'classic', 'lowest', min(low), flush=True)
        a.done()

def keys_and_motion(b):
    """Everything with a keyboard, larger text on a small phone, and the card's turn."""
    a = App(b, 1280); p = a.p; a.seed({f'c{i}': {'d': 'd1', 'f': f'q{i}', 'b': f'A long answer that has to be judged, number {i}', 'x': 'Because of reasons'} for i in range(5)}); a.go(); a.act('fclearn').click(); p.keyboard.press('Space'); expect(p.locator('.fccard.open')).to_be_visible(); p.locator('.face.b summary').first.click(); expect(p.locator('.fccard.open')).to_be_visible(); expect(p.locator('.fcx[open]')).to_be_visible(); p.keyboard.press('4'); expect(p.locator('.pos')).to_contain_text('2 of 5'); p.keyboard.press('u'); expect(p.locator('.pos')).to_contain_text('1 of 5'); p.keyboard.press('1'); p.keyboard.press('Escape'); expect(p.locator('.sheet')).to_contain_text('Leaving'); p.keyboard.press('Escape'); expect(p.locator('.sheet')).to_have_count(0); a.done()
    a = App(b, 390, motion='no-preference'); p = a.p; a.seed({f'c{i}': {'d': 'd1', 'f': f'q{i}', 'b': f'A long answer that has to be judged, number {i}'} for i in range(5)}); a.go(); a.act('fclearn').click(); assert p.evaluate("getComputedStyle(document.querySelector('.fccard.flip')).transitionDuration") == '0.3s'; p.locator('.fccard').click(position={'x': 30, 'y': 30}); a.act('fcrate', '[data-v="n"]').click(); expect(p.locator('.pos')).to_contain_text('2 of 5'); a.done()
    a = App(b, 320, 'dark', text='larger'); p = a.p; long = 'A long explanation that has to be scrolled inside the card. ' * 20; a.seed({'c1': {'d': 'd1', 'f': 'What happens in each phase? ' * 8, 'b': long}}); a.go(); a.act('fclearn').click(); a.shot('small-front'); p.locator('.fccard').click(position={'x': 30, 'y': 30}); a.shot('small-back'); box_ = p.locator('.fcrate').bounding_box(); assert box_['y'] + box_['height'] <= 800
    assert p.evaluate("(()=>{const i=document.querySelector('.face.b .in');return i.scrollHeight>i.clientHeight&&getComputedStyle(i).overflowY==='auto'&&i.closest('.face').getBoundingClientRect().bottom<=document.querySelector('.fcrate').getBoundingClientRect().top})()"), 'the answer runs under the buttons'
    p.locator('.face.b .in').evaluate('e=>e.scrollTop=200'); expect(p.locator('.fccard.open')).to_be_visible(); a.done()

exe = '/opt/pw-browsers/chromium' if Path('/opt/pw-browsers/chromium').exists() else which('google-chrome')
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
    only = [x for x in sys.argv[1:] if not x.isdigit()]
    for f in (rounds, schedule, formats, editors, pictures, sources, nova, colours, keys_and_motion):
        if (only and f.__name__ in only) or (not only and not sys.argv[1:]): f(b); print('cards', f.__name__, 'ok', flush=True)
    if not only or 'journey' in only:
        for w in ([int(x) for x in sys.argv[1:] if x.isdigit()] or [320, 390, 820, 1280]):
            for scheme in ('light', 'dark'): journey(b, w, scheme); print('cards journey', w, scheme, 'ok', flush=True)
    b.close()
