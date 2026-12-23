"""Tab memory, Back, swiping, sheets and return paths. Run from the repository root.
Needs Python Playwright and Chromium/Chrome. Pass widths to run only those. Set SHOTS=<folder> to save screenshots.
Touch is simulated by Chromium; it is not a check on a real phone."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from shutil import which
import json, os, sys
from playwright.sync_api import sync_playwright, expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass
    def do_GET(self):
        if self.path.startswith('/breakdowns/'): # a stand-in for the reader, which lives in another repository
            body = b'<!doctype html><title>reader</title><h1>reader</h1><a id="up">back</a><script>up.href="/"+new URLSearchParams(location.search).get("back")</script>'
            self.send_response(200); self.send_header('Content-Type', 'text/html'); self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body); return
        super().do_GET()

server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
Thread(target=server.serve_forever, daemon=True).start()
root = f'http://127.0.0.1:{server.server_port}/'
SHOTS = os.environ.get('SHOTS')
P = '#/hb2/physiology'
OVERLAP = """()=>{const k=[...document.querySelectorAll('.wrap>*')].map(e=>({e,b:Math.max(e.getBoundingClientRect().bottom,...[...e.querySelectorAll('*')].filter(x=>!x.closest('details:not([open]),.art')).map(x=>x.getBoundingClientRect().bottom)),t:e.getBoundingClientRect().top})).filter(x=>x.e.offsetHeight&&getComputedStyle(x.e).position==='static').sort((a,b)=>a.t-b.t);
return k.slice(1).flatMap((x,i)=>x.t<k[i].b-1?[k[i].e.className+' over '+x.e.textContent.slice(0,40)]:[])}"""

def run(browser, width):
    phone = width < 700
    errors = []
    def open_(year='hb2', motion='reduce', **seed):
        ctx = browser.new_context(viewport={'width': width, 'height': 800}, is_mobile=phone, has_touch=phone, reduced_motion=motion, service_workers='block')
        s = dict({'dq.year': year}, **seed) if year else seed
        ctx.add_init_script('if(!sessionStorage.sd){sessionStorage.sd=1;const s=' + json.dumps(s) + ';for(const k in s)localStorage.setItem(k,JSON.stringify(s[k]))}')
        p = ctx.new_page(); p.set_default_timeout(8000); p.on('pageerror', lambda e: errors.append(str(e))); return ctx, p
    ctx, p = open_(); p.goto(root)
    def at(h, tab=None):
        p.wait_for_function('h=>location.hash===h', arg=h)
        if tab: expect(p.locator('.tabbar [aria-current="page"]')).to_have_attribute('aria-label', tab)
        elif tab == '': expect(p.locator('.tabbar')).to_have_count(0)
    def y(want):
        p.wait_for_function('w=>Math.abs(scrollY-w)<3', arg=want)
    tab = lambda name: p.locator(f'.tabbar a[aria-label="{name}"]').click()
    up = lambda: p.locator('.crumbs .back').click()
    system = lambda n=1: [p.evaluate('history.back()'), p.wait_for_timeout(120)] # Android's Back button
    opened = lambda: [x for x in p.locator('.sysbox[open]>summary b,.subbox[open]>summary b').all_inner_texts() if x]
    at('#/home', 'Home')

    # a course: open a section, choose a topic, practise, and come back to the same place
    p.locator('.mc', has_text='Physiology').click(); at(P, 'Home')
    p.locator('.sysbox summary', has_text='Renal').click(); row = p.locator('[data-topic]:visible', has_text='').last; row.evaluate("e=>e.scrollIntoView({block:'center'})")
    p.wait_for_timeout(80); place, topic = p.evaluate('scrollY'), p.locator('[data-topic]:visible').last.get_attribute('data-topic'); was = opened(); assert was == ['Renal'], was
    p.locator(f'[data-topic="{topic}"]').click(); at(f'{P}/study/{topic}'); y(place)
    side = p.locator('.topicsheet').bounding_box(); assert (side['x'] > width / 2 and side['height'] >= 790) if width >= 900 else side['x'] < 2 + (width >= 620) * 200, side
    p.keyboard.press('Escape'); at(P, 'Home'); y(place); assert opened() == was
    assert p.evaluate('document.activeElement.dataset.topic') == topic, 'focus returns to the topic'
    p.locator(f'[data-topic="{topic}"]').click(); p.locator('.topicsheet').wait_for(); system(); at(P, 'Home'); y(place)
    p.locator(f'[data-topic="{topic}"]').click(); p.locator('.topicsheet [data-a="topicgo"]').first.click(); p.locator('[data-a="start"]').wait_for()
    system(); expect(p.locator('.setupsheet')).to_have_count(0); at(f'{P}/study/{topic}'); system(); at(P, 'Home'); y(place); assert opened() == was
    p.locator(f'[data-topic="{topic}"]').click(); p.locator('.topicsheet [data-a="topicgo"]').first.click(); p.locator('[data-a="start"]').click(); p.locator('.qstem').wait_for()
    p.locator('[data-a="exit"]').click(); at(f'{P}/study/{topic}'); system(); at(P, 'Home'); y(place); assert opened() == was
    # the Home visit did not disturb the Q Bank, and each tab keeps its own place
    tab('Q Bank'); at('#/qbank', 'Q Bank'); p.locator('.cover', has_text='Biochemistry').click(); p.locator('[data-a="csem"][data-v="sem2"]').click(); p.locator('[data-a="bankcoll"][data-v="curated"]').click(); p.locator('.tlist button').nth(1).click(); p.locator('.setupsheet').wait_for(); system(); expect(p.locator('.setupsheet')).to_have_count(0)
    tab('Study'); at('#/study', 'Study'); p.evaluate('scrollTo(0,500)'); p.wait_for_timeout(60); s = p.evaluate('scrollY')
    tab('Home'); at(P, 'Home'); y(place); assert opened() == was
    tab('Study'); at('#/study', 'Study'); y(s); assert opened() == ['Cardiovascular', 'Heart'], opened()
    tab('Q Bank'); at('#/qbank', 'Q Bank'); expect(p.locator('.cp[aria-pressed="true"]')).to_have_text('Biochemistry'); expect(p.locator('.cseg [aria-pressed="true"]')).to_contain_text('Originals'); expect(p.locator('.semseg [aria-pressed="true"]')).to_have_text('Semester 2')
    # Back stays inside the tab, step by step, then goes to Home's own place
    p.locator('.hbtns a').last.click(); at('#/qbank/history', 'Q Bank'); system(); at('#/qbank', 'Q Bank'); system(); at(P, 'Home'); y(place); system(); at('#/home', 'Home')
    # tapping the lit tab: main screen first, then the top
    p.locator('.mc', has_text='Physiology').click(); at(P, 'Home'); tab('Home'); at('#/home', 'Home')
    p.evaluate('scrollTo(0,200)'); tab('Home'); y(0)
    # a reload keeps the tab, its Back and the other tabs
    tab('Q Bank'); p.locator('.hbtns a').nth(1).click(); at('#/qbank/saved', 'Q Bank'); p.reload(); at('#/qbank/saved', 'Q Bank'); p.locator('.reshead .iconbtn').click(); at('#/qbank', 'Q Bank')
    tab('Study'); at('#/study', 'Study'); y(s)
    # Study: category, course and place are kept; reader and back
    p.locator('[data-v="sum"]').evaluate('e=>e.click()'); expect(p.locator('.cats [aria-pressed="true"]')).to_have_text('Summaries'); y(s)
    p.locator('.tlist a', has_text='The Cardiac Cycle').click(); at(P + '/summary/cardiac-cycle'); p.go_back(); at('#/study', 'Study'); y(s)
    p.locator('.tlist a', has_text='The Cardiac Cycle').click(); p.locator('.srcs a').first.click(); p.locator('h1', has_text='reader').wait_for(); p.locator('#up').click(); p.wait_for_timeout(700); at(P + '/summary/cardiac-cycle'); system(); at('#/study', 'Study'); expect(p.locator('.cats [aria-pressed="true"]')).to_have_text('Summaries')
    system(); p.wait_for_timeout(300); assert '/breakdowns/' not in p.url; expect(p.locator('.tabbar')).to_have_count(1) # not back into the reader
    tab('Home') if p.evaluate('location.hash') != '#/home' else None; at('#/home', 'Home')
    p.goto(root + P + '/study/cardiac-cycle'); p.locator('.topicsheet a[data-read]').first.click(); p.locator('h1', has_text='reader').wait_for(); p.go_back(); at(P + '/study/cardiac-cycle', 'Home'); expect(p.locator('.topicsheet')).to_be_visible(); system(); at(P, 'Home'); expect(p.locator('.topicsheet')).to_have_count(0)
    # sheets are a step too
    tab('Home'); at('#/home'); p.locator('.bell').click(); expect(p.locator('.sheet')).to_have_count(1); system(); expect(p.locator('.sheet')).to_have_count(0); at('#/home', 'Home')
    p.locator('.avatar').click(); at('#/profile', 'Home'); p.locator('.tile', has_text='Settings').click(); at('#/settings', 'Home'); system(); at('#/profile', 'Home'); up(); at('#/home', 'Home')
    # The practicals sit inside Anatomy
    p.locator('.mc', has_text='Anatomy').click(); p.locator('.tile', has_text='Anatomy practicals').click(); at('#/hb2/anatomy/sc', 'Home'); up(); at('#/hb2/anatomy', 'Home')
    ctx.close()

    # a direct link opened cold is honoured and has a way up; a plain opening starts on Home
    ctx, p = open_(None); p.goto(root + P + '/study/cardiac-cycle'); expect(p.locator('.topicsheet h3')).to_have_text('The Cardiac Cycle')
    p.keyboard.press('Escape'); p.wait_for_function('h=>location.hash===h', arg=P); p.locator('.crumbs .back').click(); at('#/home', 'Home'); ctx.close()
    # the other class and the other semester do not open; nothing is loaded or changed
    for year, sem, link, words in (('hb1', 'sem1', 'hb2/physiology', 'This page is for HB2'), ('hb1', 'sem1', 'hb1/sem2/anatomy', 'This page is for'), ('hb2', None, 'hb1/sem1/bmc', 'This page is for HB1')):
        ctx, p = open_(year, **({'dq.sem.hb1': sem} if sem else {})); asked = []; p.on('request', lambda r: asked.append(r.url)); p.goto(root + '#/' + link); expect(p.locator('h2')).to_contain_text(words)
        assert not [u for u in asked if 'physiology' in u or 'anatomy' in u or '/bmc' in u], asked
        assert p.evaluate("JSON.parse(localStorage['dq.year'])") == year; p.locator('.btn.primary').click(); at('#/home', 'Home'); ctx.close()

    # nothing on a course page is drawn over the row above it, with normal and larger text
    for year, sem, path in (('hb2', '', 'hb2/anatomy'), ('hb2', '', 'hb2/physiology'), ('hb1', 'sem1', 'hb1/sem1/bmc'), ('hb1', 'sem2', 'hb1/sem2/anatomy')):
        ctx, p = open_(year, **({'dq.sem.hb1': sem} if sem else {})); p.goto(root + '#/' + path); p.locator('.tlist').first.wait_for()
        for size in ('', 'font-size:125%'):
            p.evaluate("s=>document.documentElement.style.cssText=s", size); assert p.evaluate(OVERLAP) == [], (width, path, size, p.evaluate(OVERLAP))
        ctx.close()
    # titles, icons and back arrows
    ctx, p = open_()
    for path, title in (('qbank', 'Q Bank'), ('study', 'Study'), ('flashcards', 'Flashcards'), ('arena', 'Arena')):
        p.goto(root + '#/' + path); expect(p.locator('.tabtitle')).to_have_text(title); expect(p.locator('.brand')).to_have_count(0)
    for path in ('progress', 'profile', 'settings', 'hb2/biochemistry', 'hb2/physiology', 'hb2/physiology/curated', 'hb2/anatomy/sc', 'hb2/anatomy/sc/mock', 'hb2/anatomy/sc/past'):
        p.goto(root + '#/' + path); expect(p.locator('.crumbs .back')).to_have_count(1); expect(p.locator('.brand')).to_have_count(0); expect(p.locator('.tabbar')).to_have_count(1)
        assert not p.evaluate("()=>[...document.querySelectorAll('.ico,.fi,.seal')].some(e=>/\\p{Extended_Pictographic}/u.test(e.textContent)||(!e.querySelector('svg')&&!e.querySelector('.qzn')))"), path
        small = p.evaluate("()=>[...document.querySelectorAll('.tabbar a,.crumbs .back,.iconbtn,.tile,.bmk')].filter(e=>e.offsetWidth&&(e.offsetWidth<40||e.offsetHeight<40)).map(e=>e.className||e.ariaLabel)"); assert not small, (path, small)
    ctx.close()

    if phone:
        for motion in ('reduce', 'no-preference'):
            ctx, p = open_(motion=motion); p.goto(root); cdp = ctx.new_cdp_session(p)
            def swipe(x0, x1, y0=300, y1=None, hold=0, look=None):
                y1 = y0 if y1 is None else y1; pt = lambda x, yy: [{'x': x, 'y': yy}]
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': pt(x0, y0)})
                for k in range(1, 13):
                    cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': pt(x0 + (x1 - x0) * k / 12, y0 + (y1 - y0) * k / 12)}); p.wait_for_timeout(12)
                got = p.evaluate(look) if look else None
                if hold: # let the finger rest, so only the distance counts
                    for _ in range(6): p.wait_for_timeout(30); cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': pt(x1 + _ % 2, y1)})
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); p.wait_for_timeout(320); return got
            L, R = width - 40, 45; at('#/home', 'Home'); p.locator('.mc').first.wait_for()
            follow = "()=>[new DOMMatrix(getComputedStyle(document.querySelector('#app>.wrap')).transform).e,new DOMMatrix(getComputedStyle(document.querySelector('.pill')).transform).e,document.querySelectorAll('.swpane').length]"
            rest = p.evaluate(follow)[1]
            x, pill, panes = swipe(L, L - 90, hold=1, look=follow); assert -95 < x < -60 and pill > rest and panes == 1, (x, pill, rest, panes); at('#/home', 'Home') # not far enough
            assert p.evaluate("document.querySelectorAll('.swpane').length") == 0 and not p.locator('#app>.wrap').get_attribute('style')
            x, _, panes = swipe(R, L, look=follow); assert 0 < x < 80 and not panes, x; at('#/home', 'Home') # first tab gives a little
            swipe(L, R); at('#/study', 'Study'); swipe(L, R); at('#/qbank', 'Q Bank'); swipe(L, R); at('#/flashcards', 'Flashcards'); swipe(L, R); at('#/arena', 'Arena'); swipe(L, R); at('#/arena', 'Arena')
            swipe(R, L); at('#/flashcards', 'Flashcards'); swipe(R, L); swipe(R, L); at('#/study', 'Study')
            swipe(5, L); at('#/study', 'Study') # the phone's own edge swipe
            before = p.evaluate('scrollY'); swipe(200, 160, 600, 250); at('#/study', 'Study'); assert p.evaluate('scrollY') > before, 'a mostly vertical drag scrolls'
            p.locator('[data-v="gloss"]').click(); p.locator('#stgq').wait_for(); b = p.locator('#stgq').bounding_box(); swipe(L - 40, R + 20, b['y'] + 10); at('#/study', 'Study') # typing box
            tab('Home'); p.locator('.mc', has_text='Physiology').click(); at(P, 'Home'); swipe(L, R); at('#/study', 'Study'); swipe(R, L); at(P, 'Home') # from a deeper page, and back to it
            p.locator('[data-topic]:visible').first.click(); p.locator('.topicsheet').wait_for(); swipe(L, R); expect(p.locator('.topicsheet')).to_have_count(1) # off while a panel is open
            p.locator('[data-a="topicgo"]').first.click(); p.locator('[data-a="start"]').click(); p.locator('.qstem').wait_for(); swipe(L, R); expect(p.locator('.qstem')).to_have_count(1); at('#/quiz')
            ctx.close()

    # slow data: the address changes, or the student leaves, before the course list has loaded
    ctx, p = open_(); p.goto(root + P); p.locator('.mc,.sysbox').first.wait_for(); tab('Study'); at('#/study', 'Study')
    held = []; p.route('**/data/catalog.json', lambda r: held.append(r))
    def wait_held(n):
        while len(held) < n: p.wait_for_timeout(30)
    p.reload(wait_until='commit'); wait_held(1); before = p.evaluate("sessionStorage.getItem('dq.nav')")
    held[0].abort(); p.reload(wait_until='commit'); wait_held(2); assert p.evaluate("sessionStorage.getItem('dq.nav')") == before, 'leaving early keeps the saved tabs'
    p.evaluate("location.hash='#/qbank'"); p.wait_for_timeout(80); held[1].continue_(); at('#/qbank', 'Q Bank'); expect(p.locator('h1')).to_have_text('Q Bank')
    tab('Home'); at(P, 'Home'); ctx.close()
    ctx, p = open_(); held = []; p.route('**/data/catalog.json', lambda r: held.append(r)) # first visit
    p.goto(root, wait_until='commit'); wait_held(1); p.evaluate("location.hash='#/hb2/physiology'"); p.wait_for_timeout(80); held[0].continue_()
    at(P, 'Home'); p.locator('.sysbox').first.wait_for(); ctx.close()
    assert not errors, errors

with sync_playwright() as pw:
    exe = '/opt/pw-browsers/chromium' if Path('/opt/pw-browsers/chromium').exists() else which('google-chrome')
    b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
    for w in [int(x) for x in sys.argv[1:]] or [320, 390, 820, 1280]:
        run(b, w); print('navigation ok', w)
    b.close()
