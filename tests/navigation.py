"""Back arrows, the lit tab and course page layout. Run from the repository root.
Needs Python Playwright and Chromium/Chrome. Pass widths to run only those. Set SHOTS=<folder> to save screenshots."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from shutil import which
import os, sys
from playwright.sync_api import sync_playwright, expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
Thread(target=server.serve_forever, daemon=True).start()
root = f'http://127.0.0.1:{server.server_port}/'
SHOTS = os.environ.get('SHOTS')
OVERLAP = """()=>{const k=[...document.querySelectorAll('.wrap>*')].map(e=>({e,b:Math.max(e.getBoundingClientRect().bottom,...[...e.querySelectorAll('*')].map(x=>x.getBoundingClientRect().bottom)),t:e.getBoundingClientRect().top})).filter(x=>x.e.offsetHeight&&getComputedStyle(x.e).position==='static');
return k.slice(1).flatMap((x,i)=>x.t<k[i].b-1?[k[i].e.className+' over '+x.e.textContent.slice(0,40)]:[])}"""

def run(browser, width):
    ctx = browser.new_context(viewport={'width': width, 'height': 800}, is_mobile=width < 500, has_touch=width < 500, reduced_motion='reduce', service_workers='block')
    p = ctx.new_page(); p.set_default_timeout(8000); errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    def at(hash_, tab):
        p.wait_for_function('h=>location.hash===h', arg=hash_)
        if tab:
            expect(p.locator('.tabbar [aria-current="page"]')).to_have_attribute('aria-label', tab)
        else:
            expect(p.locator('.tabbar')).to_have_count(0)
    tab = lambda name: p.locator(f'.tabbar a[aria-label="{name}"]').click()
    back = lambda: p.locator('.crumbs .back').click()
    row = lambda text: p.locator('.row', has_text=text).first.click()

    # nothing on a course page is drawn over the row above it, with normal and largest text
    for path in ('hb2/anatomy', 'hb2/physiology', 'hb1/sem1/bmc', 'hb1/sem2/anatomy'):
        p.goto(root + '#/' + path); p.locator('.list .row').first.wait_for()
        for size in ('', 'font-size:125%'):
            p.evaluate("s=>document.documentElement.style.cssText=s", size)
            assert p.evaluate(OVERLAP) == [], (width, path, size, p.evaluate(OVERLAP))
        p.evaluate("document.documentElement.style.cssText=''")
        if SHOTS and path == 'hb2/anatomy':
            p.screenshot(path=f'{SHOTS}/nav-anatomy-{width}.png', full_page=True)

    # one header on every page: the wordmark and the settings button, which opens over any page
    for path in ('', 'qbank', 'study', 'flashcards', 'arena', 'progress', 'hb1/sem1/bmc', 'hb2/biochemistry', 'hb2/physiology/study', 'hb2/physiology/curated', 'hb2/anatomy/sc', 'hb2/anatomy/sc/mock', 'hb2/anatomy/sc/past'):
        p.goto(root + '#/' + (path or 'hb2')); expect(p.locator('.topbar .word')).to_have_text('DOMiNANCE'); expect(p.locator('.tabbar')).to_have_count(1)
        p.locator('.topbar [data-a="appearance"]').click(); expect(p.locator('.sheet')).to_have_count(1)
        p.locator('.sheet .iconbtn[data-a="closesheet"]').click(); expect(p.locator('.sheet')).to_have_count(0)
        assert not p.evaluate("()=>[...document.querySelectorAll('.ico,.fi,.seal')].some(e=>/\\p{Extended_Pictographic}/u.test(e.textContent)||(!e.querySelector('svg')&&!e.querySelector('.qzn')))"), path

    P = '#/hb2/physiology'
    p.goto(root + '#/hb2'); at('#/hb2', 'Home')
    # Q Bank > course > collection, and back the same way
    tab('Q Bank'); at('#/qbank', 'Q Bank'); row('Physiology'); at(P, 'Q Bank')
    row('Past questions'); at(P + '/past', 'Q Bank'); back(); at(P, 'Q Bank'); back(); at('#/qbank', 'Q Bank')
    # Home > course, also after a reload
    tab('Home'); p.locator('.ccard', has_text='Physiology').click(); at(P, 'Home')
    row('Study by topic'); at(P + '/study', 'Home'); back(); at(P, 'Home')
    p.reload(); at(P, 'Home'); back(); at('#/home', 'Home')
    # Home > Steeplechase goes back to Home; from Anatomy it goes back to Anatomy
    p.locator('a[href="#/hb2/anatomy/sc"]').first.click(); p.locator('.crumbs').wait_for(); back(); at('#/home', 'Home')
    p.locator('.ccard', has_text='Anatomy').click(); at('#/hb2/anatomy', 'Home')
    row('Steeplechase'); p.locator('.crumbs').wait_for(); back(); at('#/hb2/anatomy', 'Home')
    # Study > course topics > topic
    tab('Study'); row('Physiology'); at(P + '/study', 'Study'); back(); at('#/study', 'Study')
    row('Physiology'); p.locator('.sysbox summary', has_text='Cardiovascular').click()
    p.locator('.tlist a:visible', has_text='Cardiac Cycle and Heart Sounds').click()
    expect(p.locator('h1')).to_have_text('Cardiac Cycle and Heart Sounds'); topic = p.evaluate('location.hash'); at(topic, 'Study')
    # closing the setup sheet, and leaving a quiz, both return to the topic
    p.locator('.row', has_text='DOMiNANCE Originals').click(); p.locator('[data-a="start"]').wait_for(); expect(p.locator('.tabbar')).to_have_count(0)
    p.locator('.sheet [data-a="closesheet"]').first.click(); at(topic, 'Study')
    p.locator('.row', has_text='DOMiNANCE Originals').click(); p.locator('[data-a="start"]').click(); p.locator('.opt').first.wait_for()
    if SHOTS:
        p.screenshot(path=f'{SHOTS}/nav-quiz-{width}.png')
    p.locator('[data-a="exit"]').first.click(); p.locator('[data-a="leave"]').click(); at(topic, 'Study')
    back(); at(P + '/study', 'Study'); back(); at('#/study', 'Study')
    # a quiz started from the Q Bank list still returns to that list, not to the earlier topic
    p.goto(root + '#/qbank'); row('Physiology'); row('DOMiNANCE Originals'); at(P + '/curated', 'Q Bank')
    # a shared link opened cold still has a way up
    ctx2 = browser.new_context(viewport={'width': width, 'height': 800}, service_workers='block'); q = ctx2.new_page(); q.set_default_timeout(8000)
    q.goto(root + topic); q.locator('.crumbs .back').click(); q.wait_for_function('h=>location.hash===h', arg=P + '/study')
    expect(q.locator('.tabbar [aria-current="page"]')).to_have_attribute('aria-label', 'Study'); ctx2.close()
    assert not errors, errors; ctx.close()

with sync_playwright() as pw:
    exe = '/opt/pw-browsers/chromium' if Path('/opt/pw-browsers/chromium').exists() else which('google-chrome')
    b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
    for w in [int(x) for x in sys.argv[1:]] or [320, 390, 1280]:
        run(b, w); print('navigation ok', w)
    b.close()
