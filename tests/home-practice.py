"""First journey: Home, setup sheet, practice, resume, review. Run from the repository root.
Needs Python Playwright and Chromium/Chrome. Pass widths to run only those. Set SHOTS=<folder> to save screenshots."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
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
SAVE = 'dq.save.hb2/physiology'

def run(browser, width, scheme='light'):
    def fresh(storage=None):
        ctx = browser.new_context(viewport={'width': width, 'height': 780}, is_mobile=width < 500, has_touch=width < 500,
                                  device_scale_factor=2, color_scheme=scheme, reduced_motion='reduce', service_workers='block'); ctx.add_init_script(path='pilot.js')  # the app keeps its records in a space of its own (pilot.js); so do these tests
        if storage:
            ctx.add_init_script('if(!sessionStorage.seeded){sessionStorage.seeded=1;const s=' + json.dumps(storage) + ';for(const k in s)localStorage.setItem(k,JSON.stringify(s[k]))}')
        p = ctx.new_page()
        p.set_default_timeout(8000)
        p.on('pageerror', lambda e: errors.append(str(e)))
        return ctx, p
    errors = []
    ctx, p = fresh()
    act = lambda name, extra='': p.locator(f'[data-a="{name}"]{extra}').first
    get = lambda k: p.evaluate('k=>JSON.parse(localStorage.getItem(k))', k)
    def fits():
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'), (width, p.url)
        cut = p.evaluate("[...document.querySelectorAll('.folder,.mc,.fy,.tile,.row,.tabbar a,.chip,.btn')].filter(e=>e.getBoundingClientRect().right>innerWidth).map(e=>e.innerText)")
        assert not cut, (width, p.url, cut)
    def shot(name):
        if SHOTS:
            p.wait_for_timeout(80)
            p.screenshot(path=f'{SHOTS}/{name}-{width}-{scheme}.png')

    # fresh guest: choose a class, see an honest Home
    p.goto(root)
    expect(p.get_by_text('Choose your year')).to_be_visible()
    expect(p.locator('.tabbar')).to_have_count(0)
    shot('1-welcome')
    p.locator('#myname').fill(' Ama  Test '); p.locator('.year', has_text='HB2').click()
    expect(p.locator('.hello h1')).to_contain_text(', Ama Test'); expect(p.locator('.hello p')).to_have_text('HB2'); assert get('dq.name') == 'Ama Test'
    expect(p.locator('.pmore')).to_contain_text('your progress will show here')
    expect(p.locator('.fy')).to_have_count(3); expect(p.locator('.fy').first).to_contain_text('Get Started'); expect(p.locator('.more')).to_have_count(0)
    expect(p.locator('.fy.cards')).to_contain_text('All caught up'); expect(p.locator('.fy.arena')).to_contain_text('Challenge a friend')
    expect(p.locator('.dayrun')).to_have_text('0'); expect(p.locator('.bell .dot')).to_have_count(0)
    tops = [b.bounding_box() for b in p.locator('.fy').all()]; assert len({round(b['y']) for b in tops}) == 1 and all(b['x'] + b['width'] <= width for b in tops), tops
    for sample in ['XP', 'League', 'Recent scores', 'Steeplechase', 'challenged you']:
        assert sample not in p.locator('#app').inner_text(), sample
    fits(); shot('2-home-new')
    p.reload()
    expect(p.locator('.mc')).to_have_count(3)

    # practise from the Q Bank, save it, and carry on from Home (choosing, solving and results are covered by qbank.py)
    p.locator('.tabbar a[aria-label="Q Bank"]').click(); p.locator('.cover', has_text='Physiology').click(); act('bankcoll', '[data-v="curated"]').click()
    act('opentopic', ':visible').click(); act('setupcount', '[data-v="custom"]').click()
    n = int(p.locator('.avail b').inner_text()); p.locator('#custom').fill(str(n + 1)); act('start').click(); expect(p.locator('.err')).to_be_visible(); p.locator('#custom').fill('5'); fits(); act('start').click()
    expect(p.locator('.qstem')).to_be_visible(); act('next').click(); act('next').click()
    before = (p.locator('.pos').inner_text(), p.locator('.qstem').inner_text())
    if p.locator('.tfrow').count():
        for i in range(p.locator('.tfrow').count()): p.locator('.tfrow').nth(i).locator('[data-v="T"]').click()
        act('check').click()
    else: p.locator('.opt').first.click()
    act('exit').click(); p.locator('#keep').check(); act('leave').click(); expect(p.locator('.qstem')).to_have_count(0)
    p.goto(root + '#/home'); p.reload(); expect(p.locator('.fy.go')).to_contain_text('1 of 5 answered'); fits(); shot('8-home-resume')
    act('resume').click(); expect(p.locator('.qstem')).to_be_visible(); assert before == (p.locator('.pos').inner_text(), p.locator('.qstem').inner_text())
    p.reload(); expect(p.locator('.pos')).to_have_text(before[0]); act('exit').click()
    if p.locator('[data-a="finishnow"]').count(): act('finishnow').click()
    else: act('resume').click(); act('next').click(); act('exit').click(); act('finishnow').click()
    if p.locator('[data-a="submitnow"]').count(): act('submitnow').click()
    expect(p.locator('h1')).to_have_text('Results'); hist = get('dq.hist.hb2/physiology'); assert len(hist) == 1
    p.goto(root + '#/qbank/history'); expect(p.locator('#app')).to_contain_text(f"{hist[0]['pct']}%")
    p.goto(root + '#/home'); expect(p.locator('.fy.go')).not_to_contain_text('Get Started')

    # tabs and settings
    for tab, text in [('qbank', 'Originals'), ('study', 'Cardiovascular'), ('flashcards', 'Your first cards'), ('arena', 'not open yet')]:
        p.goto(root + '#/' + tab)
        expect(p.locator('#app')).to_contain_text(text)
        expect(p.locator('.tabbar [aria-current]')).to_have_attribute('href', '#/' + tab)
        fits(); shot('t-' + tab)
    p.goto(root + '#/settings/appearance')
    act('setmode', '[data-v="dark"]').click()
    assert get('dq.theme') == 'dark' and p.evaluate('document.documentElement.dataset.theme') == 'dark'
    act('setmode', '[data-v="system"]').click()
    assert get('dq.theme') is None and p.evaluate('document.documentElement.dataset.theme') == scheme
    shot('a-appearance')
    ctx.close()

    # existing shared links, opened by someone new
    for link, text in [('hb2/physiology', 'Physiology'), ('hb2/biochemistry', 'Semester 2'), ('hb2/biochemistry/sem1', 'Semester 1'),
                       ('hb2/biochemistry/sem2/past', 'Past Questions'), ('hb2', 'My Courses'), ('hb2/anatomy/sc', 'Anatomy practicals'), ('hb2/anatomy/sc/mock', 'Exam Simulation')]:
        ctx, p = fresh()
        p.goto(root + '#/' + link)
        expect(p.locator('#app')).to_contain_text(text)
        fits()
        assert get('dq.year') == 'hb2'
        ctx.close()

    # a save, scores and settings made by the current live version
    data = json.load(open('data/physiology/cvs-curated.json'))['questions']
    qs = [q for q in data if q['type'] == 'single-best'][:3]
    ids = [q['id'] for q in qs]
    order = {q['id']: [o['label'] for o in q['options']][::-1] for q in qs}
    old = {'courseKey': 'hb2/physiology', 'courseTitle': 'Physiology', 'route': {'year': 'hb2', 'sem': None, 'course': 'physiology', 'courseSem': None, 'coll': 'curated'},
           'coll': 'curated', 'label': 'Old save', 'settings': {'marking': 'end', 'markOn': 'check', 'xpo': False, 'timer': 'off'}, 'qids': ids, 'order': order,
           'ans': {ids[0]: 'A'}, 'marked': {}, 'flags': {ids[1]: True}, 'idx': 1, 'elapsed': 42, 'limit': None, 'warned': False, 'timeUp': False, 'streak': 0, 'best': 0,
           'wrongRun': 0, 'markCount': 0, 'lastComment': -9, 'used': [], 'seen': {}, 'finished': False, 'started': 1, 'savedAt': 2}
    seed = {'dq.year': 'hb2', 'dq.theme': 'dark', 'dq.setup': {'count': 20, 'markOn': 'check', 'timer': 'auto', 'xpo': False}, SAVE: old,
            'dq.hist.hb2/biochemistry.sem1': [{'at': 5, 'coll': 'past', 'label': 'Old score', 'pct': 70, 'got': 7, 'total': 10}], 'dq.sc.run': {'keep': 1}}
    ctx, p = fresh(seed)
    p.goto(root)
    expect(p.locator('.fy.go')).to_contain_text('Old save')
    expect(p.locator('.fy.go')).to_contain_text('1 of 3 answered')
    assert get('dq.hist.hb2/biochemistry.sem1')[0]['label'] == 'Old score'; p.goto(root + '#/progress'); expect(p.locator('h1')).to_have_text('My Progress'); p.goto(root + '#/home')
    assert p.evaluate('document.documentElement.dataset.theme') == 'dark'
    act('resume').click()
    expect(p.locator('.pos')).to_have_text('2 of 3')
    assert list(get('dq.saved')) == [ids[1]] and get(SAVE)['qids'] == ids  # a flag from the old version becomes a bookmark
    texts = {o['label']: o['text'] for o in qs[1]['options']}
    assert [t.split('\n')[-1].strip() for t in p.locator('.opt').all_inner_texts()] == [texts[k].strip() for k in order[ids[1]]]
    p.locator('.opt').first.click()
    expect(p.locator('.feedback')).to_have_count(0)  # end marking stays end marking
    for k in ['dq.theme', 'dq.setup', 'dq.hist.hb2/biochemistry.sem1', 'dq.sc.run']:
        assert get(k) == seed[k], k
    ctx.close()

    # several unfinished activities: the newest leads, the count is its own target, and the sheet lists every kind
    gen = json.load(open('data/genetics/quizzes.json'))['sets'][0]['questions'][:3]; gids = [q['id'] for q in gen]
    run_ = {'v': 2, 'route': {'year': 'hb2', 'sem': None, 'course': 'anatomy'}, 'coll': 'gross', 'label': 'Upper limb', 'settings': {}, 'keys': ['gross|a', 'gross|b'], 'idx': 1, 'started': 3}
    many = {'dq.year': 'hb2', SAVE: old, 'dq.sc.run': run_, 'dom-last': {'slug': 'shock', 'id': '2-haemorrhage-the-model-for-all-shock', 'at': 9},
            'dq.save.hb1.sem1/medical-genetics~gen-quiz-1': dict(old, courseKey='hb1.sem1/medical-genetics', slot='hb1.sem1/medical-genetics~gen-quiz-1', courseTitle='Medical Genetics', coll='quiz', label='Quiz 1',
                                                                 route={'year': 'hb1', 'sem': 'sem1', 'course': 'medical-genetics', 'courseSem': None, 'coll': 'quiz'}, qids=gids, order={q['id']: [o['label'] for o in q['options']] for q in gen}, ans={}, flags={}, idx=0)}
    ctx, p = fresh(many); p.goto(root)
    expect(p.locator('.fy.go')).to_contain_text('Circulatory Shock'); expect(p.locator('.fy.go')).to_contain_text('min left'); expect(p.locator('.more')).to_have_text('+2')
    box = p.locator('.more').bounding_box(); assert box['width'] >= 44 and box['height'] >= 44, box
    p.locator('.more').click(); expect(p.locator('.sheet .unf')).to_have_count(3); expect(p.locator('.sheet')).to_contain_text('Steeplechase'); assert 'Quiz 1' not in p.locator('.sheet').inner_text(); fits(); shot('b-unfinished')
    act('discard').click(); expect(p.locator('.sheet .unf')).to_have_count(2); assert get(SAVE) is None
    p.locator('.sheet .iconbtn[data-a="closesheet"]').click(); expect(p.locator('.more')).to_have_text('+1')
    # the other class keeps its own work, and it comes back with the class
    p.goto(root + '#/settings/account'); act('setyear', '[data-v="hb1"]').click(); expect(p.locator('.hello p')).to_contain_text('HB1'); expect(p.locator('.mc')).to_have_count(9)
    expect(p.locator('.fy.go')).to_contain_text('Quiz 1'); expect(p.locator('.more')).to_have_count(0)
    p.goto(root + '#/settings/account'); act('setsem', '[data-v="sem2"]').click(); assert 'Quiz 1' not in p.locator('.foryou').inner_text(); assert get('dq.save.hb1.sem1/medical-genetics~gen-quiz-1')['label'] == 'Quiz 1'
    p.goto(root + '#/settings/account'); act('setsem', '[data-v="sem1"]').click(); act('resume').click(); expect(p.locator('.pos')).to_have_text('1 of 3')
    act('exit').click(); expect(p.locator('.qstem')).to_have_count(0); p.goto(root + '#/settings/account'); act('setyear', '[data-v="hb2"]').click(); expect(p.locator('.fy.go')).to_contain_text('Circulatory Shock')
    ctx.close()
    assert not errors, errors
    print('PASS', width, scheme)

with sync_playwright() as pw:
    exe = os.environ.get('CHROME') or which('google-chrome') or which('chromium')
    b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
    for width, scheme in [(320, 'light'), (390, 'light'), (390, 'dark'), (820, 'light'), (1280, 'light')]:
        if sys.argv[1:] and str(width) not in sys.argv[1:]: continue  # optional widths, to run them side by side
        run(b, width, scheme)
    b.close()
