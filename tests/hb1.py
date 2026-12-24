"""HB1: which courses open, semester memory, direct links and full sessions. Run from the repository root.
Needs Python Playwright and Chromium/Chrome. Pass widths to run only those. Set SHOTS=<folder> to save screenshots."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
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
load = lambda f: json.loads(Path(f).read_text(encoding='utf8'))
year = next(y for y in load('data/catalog.json')['years'] if y['id'] == 'hb1')
COURSES = {c['id']: c for s in year['semesters'] for c in s['courses']}
SEM1 = year['semesters'][0]['courses']
KEYS = {}   # question id -> correct label
ALSO = {}   # question id -> other labels that mean the same and count as correct
for c in SEM1:
    if c['status'] != 'live':
        assert not c.get('systems'), c['id']
        continue
    if c.get('module'): continue # Sign Language has its own test, tests/gsl.py
    for s in c.get('systems', []):
        topics = {t['id'] for t in load(s['topics'])}
        past = [q for f in s['past'] for x in load(f)['sets'] for q in x['questions']]
        extra = [q for f in s['curated'] for q in load(f)['questions']]
        for q in past + extra:
            assert q['id'] not in KEYS, q['id']
            assert q['topicId'] in topics, q['id']
            if q['type'] == 'typed':
                assert q['origin'].strip() and any(x.get('whyHtml') for x in q['parts']), q['id']
                KEYS[q['id']] = [x['answer'] for x in q['parts']]
                continue
            assert (c.get('quizzes') and q in past) or ((q.get('why') or q.get('whyHtml', '')).strip() and q['origin'].strip()), q['id']
            if c['id'] == 'medical-genetics':   # memory-first explanations: complete, short, and never naming a choice by its letter
                texts = [q['remember'], q['why'], *q.get('notes', {}).values()]
                assert all(t.strip() and t.count('*') % 2 == 0 and not re.search(r'\b(option|choice) [A-E]\b', t, re.I) for t in texts), q['id']
                assert set(q.get('notes', {})) <= {o['label'] for o in q['options']} - {q['correctAnswer']} and len(q.get('notes', {})) <= 2, q['id']
            assert q['correctAnswer'] in [o['label'] for o in q['options']] and len({o['text'] for o in q['options']}) == len(q["options"]) >= 2, q['id']
            KEYS[q['id']] = q['correctAnswer']; ALSO[q['id']] = q.get('alsoCorrect', [])
            assert set(ALSO[q['id']]) < {o['label'] for o in q['options']} - {q['correctAnswer']}, q['id']
            assert c['id'] == 'computer-appreciation' or not ('$' in q['stem'] or '\\' in q['stem'] or 'zMz' in json.dumps(q)), q['id'] + ' has raw maths markup'
        if c.get('quizzes'):
            assert all(x['origin'].strip() for f in s['past'] for x in load(f)['sets'])
        assert not any('past exam' not in q['origin'] and 'post-test topics' not in q['origin'] for q in extra), 'extra practice must say it is not a past question'

def run(browser, width, scheme):
    errors = []
    def fresh(storage=None):
        ctx = browser.new_context(viewport={'width': width, 'height': 780}, is_mobile=width < 500, has_touch=width < 500, device_scale_factor=2,
                                  color_scheme=scheme, reduced_motion='reduce', service_workers='block'); ctx.add_init_script(path='pilot.js')  # the app keeps its records in a space of its own (pilot.js); so do these tests
        if storage:
            ctx.add_init_script('if(!sessionStorage.seeded){sessionStorage.seeded=1;const s=' + json.dumps(storage) + ';for(const k in s)localStorage.setItem(k,JSON.stringify(s[k]))}')
        p = ctx.new_page(); p.set_default_timeout(8000); p.on('pageerror', lambda e: errors.append(str(e)))
        return ctx, p
    def shot(name):
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'), (width, p.url)
        if SHOTS:
            p.wait_for_timeout(80); p.screenshot(path=f'{SHOTS}/hb1-{name}-{width}-{scheme}.png')
    act = lambda name, extra='': p.locator(f'[data-a="{name}"]{extra}').first
    get = lambda k: p.evaluate('k=>JSON.parse(localStorage.getItem(k))', k)
    running = lambda: p.evaluate("()=>JSON.parse(JSON.stringify(DQ.state().attempt))")
    main = lambda: p.locator('.qnav .main').click()
    def keep(): # leave and keep the session
        act('exit').click(); p.wait_for_timeout(80)
        if p.locator('#keep').count(): p.locator('#keep').check(); act('leave').click()
        expect(p.locator('.qstem')).to_have_count(0)
    def finish():
        if not p.locator('.sheet').count(): act('qmenu').click(); act('endpractice').click(); act('finishnow').click()
        if act('submitnow').count(): act('submitnow').click()
        expect(p.locator('.scorecard')).to_be_visible()

    # normal start: welcome > HB1 > nine first-semester courses, only checked ones open
    ctx, p = fresh()
    p.goto(root)
    p.locator('.year', has_text='HB1').click(); assert get('dq.year') is None
    p.locator('.year').first.click(); expect(p.locator('.hello p')).to_contain_text('HB1')
    expect(p.locator('.mc')).to_have_count(9); expect(p.locator('[data-a="setsem"]')).to_have_count(0)
    assert len({round(b.bounding_box()['x']) for b in p.locator('.mc').all()}) == 3, 'three columns'
    live = [c['title'] for c in SEM1 if c['status'] == 'live']
    expect(p.locator('a.mc')).to_have_count(len(live))
    shot('1-home')
    p.goto(root + '#/hb1/sem2/anatomy'); expect(p.locator('h2')).to_contain_text('This page is for'); assert get('dq.sem.hb1') == 'sem1'
    p.goto(root + '#/settings/account'); act('setsem', '[data-v="sem2"]').click()
    expect(p.locator('.mc', has_text='Entomology')).to_be_visible()
    p.reload(); expect(p.locator('.mc', has_text='Entomology')).to_be_visible()
    p.goto(root + '#/qbank')
    expect(p.locator('.soonrow', has_text='Entomology')).to_be_visible()
    # Anatomy lists first-year topics only and has no Steeplechase
    p.goto(root + '#/hb1/sem2/anatomy')
    p.locator('.sysbox').first.wait_for()
    assert p.locator('.sysbox>summary b').all_inner_texts() == ['Gross anatomy', 'Microscopic anatomy', 'Developmental anatomy']
    assert not p.get_by_text('Steeplechase').count(); shot('anatomy')
    p.goto(root + '#/hb1/sem2/anatomy/study') # the earlier address of the topic list
    expect(p.get_by_text('Bones (osteology)').first).to_be_attached()
    assert not p.get_by_text('Lymphatic system').count()
    p.goto(root + '#/hb1/sem2/anatomy/past'); expect(p.locator('.cseg button', has_text='Originals')).to_contain_text('128')
    p.goto(root + '#/settings/account'); act('setsem', '[data-v="sem1"]').click(); expect(p.locator('.mc')).to_have_count(9); p.goto(root + '#/qbank'); expect(p.locator('.cover').first).to_be_visible()
    shot('2-qbank')
    # closed courses cannot be reached by link
    for cid, c in COURSES.items():
        if c['status'] != 'live':
            sem = 'sem1' if c in SEM1 else 'sem2'
            p.goto(root + f'#/hb1/{sem}/{cid}/past')
            if sem == 'sem1': p.wait_for_function('h=>!location.hash.includes(h)', arg='/' + cid)
            else: expect(p.locator('h2')).to_contain_text('This page is for')

    typed = []
    # full sessions in each open topic course
    for c in SEM1:
        if c['status'] != 'live' or c.get('quizzes') or c.get('module'):
            continue
        for coll in ('past', 'curated'):
            base = f'#/hb1/sem1/{c["id"]}'
            p.goto(root + base)
            expect(p.locator('h1')).to_have_text(c['title'])
            shot('3-' + c['id'])
            p.goto(root + base + '/' + coll)
            if act('bankview', '[data-v="topic"]').count(): act('bankview', '[data-v="topic"]').click()
            act('pickon').click(); expect(p.locator('[data-a="picktopic"]').first).to_be_visible()
            expect(p.locator('.tlist li', has_text='Other ')).to_have_count(0)
            for b in p.locator('[data-a="picktopic"]:not([disabled])').all()[:None if (c['id'], coll) == ('algebra', 'past') else 4]:   # 15 quiz questions in all
                b.click()
            shot(f'4-{c["id"]}-{coll}')
            act('continue').click(); (act('setupcount', '[data-v="10"]') if act('setupcount', '[data-v="10"]').count() else act('setupcount', '[data-v="all"]')).click(); act('start').click()
            expect(p.locator('.qstem')).to_be_visible(); a = running()
            assert a['coll'] == coll and 1 < len(a['qids']) <= 11
            for n, qid in enumerate(a['qids']):
                want = KEYS[qid]
                if isinstance(want, list):   # typed answers, one box per part
                    boxes = p.locator('.tin')
                    expect(boxes).to_have_count(len(want))
                    for i, v in enumerate(want):
                        boxes.nth(i).fill('99999' if n == 1 and i == 0 else v)
                    if n == 1:
                        p.reload(); expect(p.locator('.tin').first).to_have_value('99999')
                    act('check').click()
                    expect(p.locator('.tpart .tres')).to_have_count(len(want))
                    assert p.locator('.tpart.no').count() == (1 if n == 1 else 0), (qid, p.locator('.tpart.no').all_inner_texts())
                    typed.append(qid)
                    if len(typed) in (1, 2, 5):
                        shot(f'5t-{len(typed)}-{coll}')
                    main()
                    continue
                if n == 1:
                    want = next(k for k in p.locator('.opt').evaluate_all('l=>l.map(e=>e.dataset.k)') if k != want)
                    p.reload()   # a dropped tab reopens the same question
                p.locator(f'[data-a="pick"][data-k="{want}"]').click()
                if n != 1: expect(p.locator('.feedback')).to_have_count(0); act('explain').click() # folded after a right answer
                expect(p.locator('.feedback')).to_be_visible()
                assert not re.search(r'mid-?sem|end of sem|\b20[12]\d\b|post-test', ' '.join(p.locator('.origin').all_inner_texts()), re.I), qid
                if n == 0:
                    shot(f'5-{c["id"]}-{coll}')
                main()
            expect(p.locator('.scorecard')).to_be_visible()
            h = get(f'dq.hist.hb1.sem1/{c["id"]}')[0]
            assert h['total'] - h['got'] == 1 and (h['total'] == len(a['qids']) or c['id'] == 'statistical-methods'), h
    p.goto(root + '#/progress'); expect(p.locator('.pstats').first).to_contain_text(re.compile(r'9\d%'))
    assert typed
    ctx.close()

    # weekly quizzes: straight in, one saved session per quiz, a 400-question exam, and mistakes that clear when put right
    ctx, p = fresh()
    base, ck = '#/hb1/sem1/medical-genetics', 'hb1.sem1/medical-genetics'
    sets = load('data/genetics/quizzes.json')['sets']
    p.goto(root + base + '/past/setup')   # links to a topic list or setup still land on the quiz screen
    expect(p.locator('h1')).to_have_text('Medical Genetics')
    expect(p.locator('.resume')).to_have_count(0)
    for i, x in enumerate(sets):
        expect(act('qzstart', f'[data-v="gen-quiz-{i + 1}"]')).to_contain_text(f'{len(x["questions"])} questions')
    expect(act('qzstart', '[data-v="mistakes"]')).to_have_count(0)
    shot('6-genetics')
    boxes = [b.bounding_box() for b in p.locator('.list.qz .row, .wrap>h2').all()]
    assert all(x['y'] + x['height'] <= y['y'] for x, y in zip(boxes, boxes[1:])), 'rows and headings must not overlap'
    def answer(slot, right):
        a = running(); assert a['slot'] == f'{ck}~{slot}'; qid = a['qids'][a['idx']]
        p.locator(f'[data-a="pick"][data-k="{KEYS[qid] if right else next(k for k in a["order"][qid] if k != KEYS[qid] and k not in ALSO[qid])}"]').click()
        return qid
    act('qzstart', '[data-v="gen-quiz-3"]').click()
    answer('gen-quiz-3', True); act('explain').click(); expect(p.locator('.origin')).to_contain_text('not yet confirmed'); shot('7-genetics-quiz')
    act('next').click(); wrong = answer('gen-quiz-3', False)
    expect(p.locator('.feedback')).to_be_visible()
    q3 = next(q for q in sets[2]['questions'] if q['id'] == wrong)
    expect(p.locator('.feedback .rem')).to_have_text(q3['remember'].replace('*', '')); expect(p.locator('.feedback .ol')).to_have_count(len(q3.get('notes', {}))); assert '*' not in p.locator('.feedback').inner_text(); shot('7-genetics-missed')
    p.reload(); expect(p.locator('.pos')).to_have_text(f'2 of {len(sets[2]["questions"])}')
    keep()
    expect(p.locator('.resume')).to_contain_text('Continue: Quiz 3')
    act('qzstart', '[data-v="gen-quiz-1"]').click(); answer('gen-quiz-1', True)
    keep()
    expect(act('qzstart', '[data-v="gen-quiz-3"]')).to_contain_text('2 of ')
    expect(act('qzstart', '[data-v="gen-quiz-1"]')).to_contain_text('1 of ')
    shot('8-genetics-progress')
    assert list(get('dq.miss.' + ck)) == [wrong]
    act('qzstart', '[data-v="gen-quiz-3"]').click(); expect(p.locator('.pos')).to_contain_text('2 of')
    finish()
    assert (lambda h: (h['got'], h['total'], h['label']))(get('dq.hist.' + ck)[0]) == (1, 2, 'Quiz 3')
    shot('9-genetics-results')
    p.goto(root + base)
    act('qzstart', '[data-v="mistakes"]').click(); assert answer('mistakes', True) == wrong
    main(); expect(p.locator('.scorecard')).to_be_visible(); assert get('dq.miss.' + ck) == {}
    p.goto(root + base)
    act('qzstart', '[data-v="exam"]').click()
    expect(p.locator('.qstem')).to_be_visible(); a = running()
    assert len(set(a['qids'])) == 400 and a['limit'] == 7200 and a['settings']['marking'] == 'end' and len({q[:8] for q in a['qids']}) == 4
    first = answer('exam', True); expect(p.locator('.feedback')).to_have_count(0); act('next').click()
    miss = answer('exam', False); expect(p.locator('.feedback')).to_have_count(0); shot('10-genetics-exam')
    finish()
    h = get('dq.hist.' + ck)[0]; assert (h['got'], h['total']) == (1, 400), h
    assert list(get('dq.miss.' + ck)) == [miss]
    p.goto(root + '#/home'); expect(p.locator('.fy.go')).to_contain_text('Quiz 1'); shot('11-home-genetics')
    p.goto(root + base); act('discard').click(); assert get(f'dq.save.{ck}~gen-quiz-1') is None
    # time up hands the exam in
    p.goto(root + base); act('qzstart', '[data-v="exam"]').click(); answer('exam', True); keep()
    p.evaluate("k=>{const a=JSON.parse(localStorage.getItem(k));a.elapsed=7199;localStorage.setItem(k,JSON.stringify(a))}", f'dq.save.{ck}~exam')
    act('resume').click(); expect(p.locator('.scorecard')).to_be_visible(); assert get('dq.hist.' + ck)[0]['total'] == 400
    ctx.close()

    # an unsettled answer says so once marked, even with the explanation folded. A choice that means the same as the answer is marked correct
    ctx, p = fresh({'dq.year': 'hb1'})
    def jump(quiz, qid):
        p.goto(root + base); act('qzstart', f'[data-v="gen-quiz-{quiz}"]').click(); p.locator('.qstem').wait_for()
        p.evaluate("id=>{const a=DQ.state().attempt;a.idx=a.qids.indexOf(id)-1}", qid); act('next').click(); expect(p.locator('.checking')).to_have_count(0)
    unsure = [q['id'] for x in sets for q in x['questions'] if q.get('checking')]; assert unsure == ['gen26-q1-038', 'gen26-q1-351']
    jump(1, unsure[0]); answer('gen-quiz-1', True); expect(p.locator('.feedback')).to_have_count(0); expect(p.locator('.checking')).to_be_visible(); shot('12-genetics-checking'); keep()
    twin = [q for q in sets[1]['questions'] if q.get('alsoCorrect')]; assert len(twin) == 3
    for q in twin:
        jump(2, q['id']); p.locator(f'[data-a="pick"][data-k="{q["alsoCorrect"][0]}"]').click()
        expect(p.locator('.opt.ok')).to_have_count(2); expect(p.locator('.opt.no')).to_have_count(0)
        act('explain').click(); expect(p.locator('.feedback')).to_contain_text('Also correct'); shot('13-' + q['id']); keep()
    assert not get('dq.miss.' + ck)
    ctx.close()

    # a shared link sets the class and semester for someone new, and an HB2 student keeps their own class and session
    ctx, p = fresh()
    p.goto(root + '#/hb1/sem1/bmc/curated')
    expect(p.locator('.tlist button').first).to_be_visible()
    assert get('dq.year') == 'hb1'
    p.goto(root + '#/hb1'); expect(p.locator('.mc')).to_have_count(9)
    ctx.close()
    q = next(q for s in load('data/physiology/renal-past.json')['sets'] for q in s['questions'] if q['type'] == 'single-best')
    ks = [o['label'] for o in q['options']]
    save = dict(v=1, courseKey='hb2/physiology', courseTitle='Physiology', route=dict(year='hb2', course='physiology', coll='past'), coll='past', label='Cardiac practice',
                qids=[q['id']], order={q['id']: ks}, idx=0, ans={}, setup=dict(marking='go', timer='off'), savedAt=5, elapsed=0)
    ctx, p = fresh({'dq.year': 'hb2', 'dq.save.hb2/physiology': save})
    p.goto(root + '#/hb1/sem1/bmc')
    expect(p.locator('h2')).to_have_text('This page is for HB1')
    assert get('dq.year') == 'hb2'
    p.goto(root + '#/home')
    expect(p.locator('.fy.go')).to_contain_text('Cardiac practice')
    expect(p.locator('.mc')).to_have_count(3)
    assert get('dq.save.hb2/physiology') == save
    ctx.close()
    assert not errors, errors

with sync_playwright() as pw:
    exe = which('google-chrome') or which('chromium')
    browser = pw.chromium.launch(**({'executable_path': exe} if exe else {}))
    for w in [int(x) for x in sys.argv[1:]] or [320, 390, 1280]:
        run(browser, w, 'dark' if w == 320 else 'light')
        print('hb1', w, 'ok', flush=True)
    browser.close()
