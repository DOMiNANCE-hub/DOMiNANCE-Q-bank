"""Study (Breakdowns, Summaries, Glossary), the topic panel, review and My Progress. Run from the repository root.
Needs Python Playwright and Chromium/Chrome. Pass widths to run only those. Set SHOTS=<folder> to save screenshots."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from shutil import which
import json, os, re, sys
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

READING = json.loads(Path('data/reading.json').read_text(encoding='utf8'))['chapters']
LEARN = json.loads(Path('data/learn.json').read_text(encoding='utf8'))['hb2/physiology']
SHOWN = links['hb2/physiology']['topics']

def run(browser, width, scheme):
    ctx = browser.new_context(viewport={'width': width, 'height': 780}, is_mobile=width < 500, has_touch=width < 500,
                              device_scale_factor=2, color_scheme=scheme, reduced_motion='reduce', service_workers='block'); ctx.add_init_script(path='pilot.js')  # the app keeps its records in a space of its own (pilot.js); so do these tests
    p = ctx.new_page(); p.set_default_timeout(8000); errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    get = lambda k: p.evaluate('k=>JSON.parse(localStorage.getItem(k))', k)
    def page(name):
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'), (width, p.url)
        if SHOTS:
            p.wait_for_timeout(80); p.screenshot(path=f'{SHOTS}/{name}-{width}-{scheme}.png', full_page=True)
    def answer(right):
        d = p.evaluate("()=>{const a=[...Array(localStorage.length)].map((_,i)=>localStorage.key(i)).filter(k=>k.startsWith('dq.save.')).map(k=>JSON.parse(localStorage.getItem(k))).sort((x,y)=>y.savedAt-x.savedAt)[0];return a.qids[a.idx]}")
        k = KEYS[d]
        opt = p.locator(f'.opt[data-k="{k}"]') if right else p.locator(f'.opt:not([data-k="{k}"])').first
        opt.click()

    p.goto(root + '#/hb2/physiology'); expect(p.locator('h1')).to_have_text('Physiology')
    p.goto(root + '#/progress'); expect(p.get_by_text('your progress will show here')).to_be_visible(); page('progress-empty')

    # Study: three switches over one list of topics
    seg = lambda name: p.locator('[data-a="stcat"]', has_text=name).click()
    p.locator('.tabbar a[aria-label="Study"]').click()
    expect(p.locator('[data-a="stcat"]')).to_have_text(['Breakdowns', 'Summaries', 'Glossary'])
    chapters = p.locator('.sysbox .tlist a')
    expect(chapters).to_have_count(len(SHOWN)); page('study')
    first = chapters.first.get_attribute('href'); assert first == '/breakdowns/?back=%23%2Fstudy#/physiology/cvs/' + SHOWN[0], first
    assert not p.locator('a[target="_blank"]').count()
    seg('Summaries'); expect(chapters.first).to_have_attribute('href', '#/hb2/physiology/summary/' + SHOWN[0]); page('summaries')
    # nothing stands in for a missing summary
    assert chapters.count() == sum(1 for t in SHOWN if LEARN[t].get('summary'))
    seg('Breakdowns')
    # bookmarks
    b1 = p.locator('.saver').first; b1.click(); expect(b1).to_have_attribute('aria-pressed', 'true'); assert [m['s'] for m in get('dq.marks')] == [SHOWN[0]]
    p.reload(); p.locator('[data-a="stmarks"]').click(); expect(p.locator('.tlist.boxed li')).to_have_count(1); page('bookmarks')
    p.locator('.saver').first.click(); expect(p.get_by_text('Tap the bookmark')).to_be_visible(); p.locator('[data-a="stmarks"]').click()
    # search finds a chapter, a section and a term
    p.locator('[data-a="stfind"]').click(); p.locator('#stq').fill('cardiac'); expect(p.locator('#stout .tlist a').first).to_be_visible(); expect(p.locator('#stout .terms button').first).to_be_visible(); page('find')
    p.locator('#stq').fill('zzzz'); expect(p.locator('#stout')).to_contain_text('Nothing matches'); p.locator('[data-a="stfind"]').click()
    # glossary: search, one term, related term, save it once to flashcards
    seg('Glossary'); expect(p.locator('.az button').first).to_be_visible(); page('glossary')
    p.locator('#stgq').fill('preload'); p.locator('.terms button').first.click()
    expect(p.locator('.termsheet .def')).to_be_visible(); page('term'); t = get('dq.terms'); assert len(t) == 1
    p.locator('[data-a="stcard"]').click(); expect(p.locator('.toast')).to_contain_text('Saved to')
    p.locator('[data-a="stcard"]').click(); expect(p.locator('.toast')).to_contain_text('Already')
    p.keyboard.press('Escape'); expect(p.locator('.termsheet')).to_have_count(0); expect(p.locator('#stgq')).to_have_value('preload')
    seg('Breakdowns')

    # course page > topic panel; the panel offers only what exists
    p.goto(root + '#/hb2/physiology')
    topic = p.locator('.tlist a:visible', has_text='The Cardiac Cycle'); topic.wait_for(); page('course'); topic.click()
    panel = p.locator('.topicsheet'); expect(panel.locator('h3')).to_have_text('The Cardiac Cycle')
    hrefs = panel.locator('a[href*="breakdowns"]').evaluate_all('a=>a.map(x=>x.getAttribute("href"))')
    lead = '/breakdowns/?back=%23%2Fhb2%2Fphysiology%2Fstudy%2Fcardiac-cycle'
    assert [h for h in hrefs if 'section=' not in h] == [lead + '#/physiology/cvs/' + x for x in ('cardiac-cycle',)], hrefs
    assert all(h.startswith(lead) for h in hrefs) and not panel.get_by_text('Challenge a friend').count()
    page('panel')
    p.keyboard.press('Escape'); expect(panel).to_have_count(0); expect(topic).to_be_visible(); topic.click()

    # practise from the panel: one right, one wrong, then stop
    p.locator('[data-a="topicgo"][data-v="curated"]').click()
    p.locator('[data-a="start"]').click()
    answer(True); p.locator('[data-a="next"]').click(); answer(False)
    rec = get('dq.rec.hb2/physiology'); assert len(rec) == 2 and sum(e['ok'] for e in rec.values()) == 1, rec
    p.reload(); expect(p.locator('.qstem')).to_be_visible()
    p.locator('[data-a="exit"]').click()
    if not p.locator('[data-a="finishnow"]').count(): p.locator('[data-a="resume"]').first.click(); answer(True); p.locator('[data-a="exit"]').click()
    p.locator('[data-a="finishnow"]').click(); p.locator('[data-a="submitnow"]').click()
    expect(p.get_by_text('come back in Review Mistakes tomorrow')).to_be_visible(); page('results')
    assert get('dq.rec.hb2/physiology') == rec, 'finishing must not count answers twice'

    # an ordinary quiz is under way when the review comes due; the two are kept apart
    p.goto(root + '#/hb2/physiology/study/grp-cv-cycle'); expect(panel.locator('h3')).to_have_text('The Cardiac Cycle'); page('topic-used')
    p.locator('[data-a="topicgo"][data-v="curated"]').click(); p.locator('[data-a="start"]').click(); answer(True)
    p.evaluate("()=>{const k='dq.rec.hb2/physiology',r=JSON.parse(localStorage.getItem(k));for(const i in r)if(r[i].due)r[i].due-=1;localStorage.setItem(k,JSON.stringify(r))}")
    p.goto(root + '#/progress'); tile = p.locator('[data-a="reviewdue"]'); expect(tile).to_contain_text('1 question'); page('home-due')
    tile.click(); expect(p.locator('.qstem')).to_be_visible(); assert p.evaluate("()=>[...Array(localStorage.length)].map((_,i)=>localStorage.key(i)).filter(k=>k.startsWith('dq.save.')).length") == 2
    answer(True); p.locator('.qnav .main').click()
    expect(p.locator('h1')).to_have_text('Results')
    e = next(v for k, v in get('dq.rec.hb2/physiology').items() if v.get('due')); assert e['r'] == 1, e
    p.goto(root + '#/progress'); expect(p.locator('.pstats').first).to_be_visible(); page('progress')
    p.goto(root + '#/home'); expect(p.locator('[data-a="reviewdue"]')).to_have_count(0); expect(p.locator('.fy.go')).to_be_visible()

    # direct links, an old topic id, an unknown topic, and a course with weekly quizzes
    p.goto(root + '#/hb2/physiology/study/cardiac-cycle'); expect(panel.locator('h3')).to_have_text('The Cardiac Cycle')
    p.goto(root + '#/hb2/physiology/study/nothing'); expect(p.locator('.sysbox').first).to_be_visible(); expect(panel).to_have_count(0)
    p.goto(root + '#/hb2/biochemistry/sem1/study'); expect(p.locator('.tlist a').first).to_be_visible(); page('course-flat')
    # a class with nothing to read is told so, and is not shown another class's chapters
    p.evaluate("()=>{localStorage.setItem('dq.year','\"hb1\"');localStorage.setItem('dq.sem.hb1','\"sem1\"')}"); p.goto('about:blank')
    p.goto(root + '#/study'); expect(p.locator('.modtile')).to_contain_text('Ghanaian Sign Language'); expect(p.locator('#app')).to_contain_text('have not been released yet'); assert not p.locator('.tlist').count(); page('study-hb1')
    p.goto(root + '#/hb1/sem1/algebra/study'); expect(p.locator('.tlist a').first).to_be_visible()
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
