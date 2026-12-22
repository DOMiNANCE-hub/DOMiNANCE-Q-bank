"""Study by topic, review and My Progress. Run from the repository root.
Needs Python Playwright and Chromium/Chrome. Pass widths to run only those. Set SHOTS=<folder> to save screenshots."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from shutil import which
import json, os, sys
from playwright.sync_api import sync_playwright, expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
Thread(target=server.serve_forever, daemon=True).start()
root = f'http://127.0.0.1:{server.server_port}/'
SHOTS = os.environ.get('SHOTS')

links = json.loads(Path('data/study.json').read_text(encoding='utf8'))['breakdowns']
year = next(y for y in json.loads(Path('data/catalog.json').read_text(encoding='utf8'))['years'] if y['id'] == 'hb2')
phys = next(c for c in year['courses'] if c['id'] == 'physiology')
ids = {t['id'] for s in phys['systems'] if s['id'] == 'cvs' for t in json.loads(Path(s['topics']).read_text(encoding='utf8'))}
assert set(links['hb2/physiology']['topics']) <= ids

def run(browser, width, scheme):
    ctx = browser.new_context(viewport={'width': width, 'height': 780}, is_mobile=width < 500, has_touch=width < 500,
                              device_scale_factor=2, color_scheme=scheme, reduced_motion='reduce', service_workers='block')
    p = ctx.new_page(); p.set_default_timeout(8000); errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    get = lambda k: p.evaluate('k=>JSON.parse(localStorage.getItem(k))', k)
    def page(name):
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'), (width, p.url)
        if SHOTS:
            p.wait_for_timeout(80); p.screenshot(path=f'{SHOTS}/{name}-{width}-{scheme}.png', full_page=True)
    def answer(right):
        d = p.evaluate("()=>{const a=Object.keys(localStorage).filter(k=>k.startsWith('dq.save.')).map(k=>JSON.parse(localStorage.getItem(k))).sort((x,y)=>y.savedAt-x.savedAt)[0];return a.qids[a.idx]}")
        k = KEYS[d]
        opt = p.locator(f'.opt[data-k="{k}"]') if right else p.locator(f'.opt:not([data-k="{k}"])').first
        opt.click()

    p.goto(root + '#/hb2'); expect(p.locator('.ccard')).to_have_count(3)
    p.goto(root + '#/progress'); expect(p.get_by_text('your progress will show here')).to_be_visible(); page('progress-empty')

    # Study tab > course > system > topic
    p.locator('.tabbar a', has_text='').nth(1).click()
    expect(p.locator('.book')).to_have_count(4); page('study')
    p.locator('.book', has_text='Physiology').click() # the first system is already open
    p.locator('.tlist a:visible', has_text='Cardiac Cycle and Heart Sounds').wait_for(); page('learn')
    p.locator('.tlist a:visible', has_text='Cardiac Cycle and Heart Sounds').click()
    expect(p.locator('h1')).to_have_text('Cardiac Cycle and Heart Sounds')
    # Breakdowns open in the same window and carry the way back to this topic
    tiles = p.locator('.tiles a.tile[href*="breakdowns"]'); assert not p.locator('a[target="_blank"]').count()
    hrefs = tiles.evaluate_all('a=>a.map(x=>x.getAttribute("href"))')
    assert hrefs == ['/breakdowns/?back=%23%2Fhb2%2Fphysiology%2Fstudy%2Fgrp-cv-cycle#/physiology/cvs/' + x for x in ('cardiac-cycle', 'heart-sounds', 'pulses')], hrefs
    page('topic-new')
    # back keeps the system open
    p.locator('.crumbs .back').click(); expect(p.locator('.tlist a:visible', has_text='Cardiac Cycle and Heart Sounds')).to_be_visible()
    p.locator('.tlist a:visible', has_text='Cardiac Cycle and Heart Sounds').click()

    # practise from the topic page: one right, one wrong, then stop
    p.locator('.row', has_text='DOMiNANCE Originals').click()
    p.locator('[data-a="start"]').click()
    answer(True); p.locator('[data-a="next"]').click(); answer(False)
    rec = get('dq.rec.hb2/physiology'); assert len(rec) == 2 and sum(e['ok'] for e in rec.values()) == 1, rec
    p.reload(); expect(p.locator('.qstem')).to_be_visible()
    p.locator('[data-a="exit"]').click(); p.locator('[data-a="finishnow"]').click()
    expect(p.get_by_text('come back for review tomorrow')).to_be_visible(); page('results')
    assert get('dq.rec.hb2/physiology') == rec, 'finishing must not count answers twice'

    # an ordinary quiz is under way when the review comes due; the two are kept apart
    p.goto(root + '#/hb2/physiology/study/grp-cv-cycle'); expect(p.get_by_text('2 of')).to_be_visible(); page('topic-used')
    p.locator('.row', has_text='DOMiNANCE Originals').click(); p.locator('[data-a="start"]').click(); answer(True)
    p.evaluate("()=>{const k='dq.rec.hb2/physiology',r=JSON.parse(localStorage.getItem(k));for(const i in r)if(r[i].due)r[i].due-=1;localStorage.setItem(k,JSON.stringify(r))}")
    p.goto(root + '#/home'); tile = p.locator('[data-a="reviewdue"]'); expect(tile).to_contain_text('1 question'); page('home-due')
    tile.click(); expect(p.locator('.qstem')).to_be_visible(); assert p.evaluate("()=>Object.keys(localStorage).filter(k=>k.startsWith('dq.save.')).sort().join()") == 'dq.save.hb2/physiology,dq.save.hb2/physiology~review'
    answer(True); p.locator('[data-a="next"],[data-a="finish"]').last.click()
    expect(p.locator('h1')).to_have_text('Results')
    e = next(v for k, v in get('dq.rec.hb2/physiology').items() if v.get('due')); assert e['r'] == 1, e
    p.locator('.goto a', has_text='My Progress').click(); expect(p.locator('.metric').first).to_be_visible(); page('progress')
    p.goto(root + '#/home'); expect(p.locator('[data-a="reviewdue"]')).to_have_count(0); expect(p.locator('[data-a="resume"]').first).to_be_visible()

    # direct links, an old topic id, an unknown topic, and a course with weekly quizzes
    p.goto(root + '#/hb2/physiology/study/cardiac-cycle'); expect(p.locator('h1')).to_have_text('Cardiac Cycle and Heart Sounds')
    p.goto(root + '#/hb2/physiology/study/nothing'); expect(p.locator('.sysbox').first).to_be_visible()
    p.goto(root + '#/hb2/biochemistry/sem1/study'); expect(p.locator('.tlist a').first).to_be_visible(); page('learn-flat')
    p.goto(root + '#/hb1/sem1/algebra/study'); expect(p.locator('.tlist a').first).to_be_visible()
    p.goto(root + '#/study'); p.wait_for_timeout(200); page('study-hb1')
    p.goto(root + '#/hb1/sem1/medical-genetics/study'); expect(p.locator('.list.qz').first).to_be_visible()
    assert not errors, errors
    ctx.close(); print('study', width, scheme, 'ok')

KEYS = {}
for s in phys['systems']:
    for f in s['curated']:
        for q in json.loads(Path(f).read_text(encoding='utf8'))['questions']:
            KEYS[q['id']] = q.get('correctAnswer')
exe = '/opt/pw-browsers/chromium' if Path('/opt/pw-browsers/chromium').exists() else which('google-chrome')
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
    for w in ([int(x) for x in sys.argv[1:]] or [320, 390, 1280]):
        run(b, w, 'dark' if w == 390 else 'light')
    b.close()
