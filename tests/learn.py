"""Understanding Checks, summaries, Rapid Revision and the way to and from the reader. Run from the repository root.
Needs Python Playwright and Chromium/Chrome. Pass widths to run only those. Set SHOTS=<folder> to save screenshots.
The reader is a stand-in here (it lives in another repository). Touch is simulated by Chromium, not a real phone."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from shutil import which
import json, os, re, sys
from playwright.sync_api import sync_playwright, expect

READER = b'''<!doctype html><title>reader</title><h1>reader</h1><a id="up">back</a> <a id="sum">summary</a> <a id="check">check</a>
<script>const s=location.hash.split('?')[0].split('/').pop(),b=new URLSearchParams(location.search).get('back');up.href='/'+(b||'#/study');sum.href='/#/hb2/physiology/summary/'+s;check.href='/#/hb2/physiology/check/'+s</script>'''

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass
    def do_GET(self):
        if self.path.startswith('/breakdowns/'):
            self.send_response(200); self.send_header('Content-Type', 'text/html'); self.send_header('Content-Length', str(len(READER))); self.end_headers(); self.wfile.write(READER); return
        super().do_GET()
    def copyfile(self, source, out):
        try: super().copyfile(source, out)
        except (BrokenPipeError, ConnectionResetError): pass

server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet); Thread(target=server.serve_forever, daemon=True).start()
root = f'http://127.0.0.1:{server.server_port}/'; SHOTS = os.environ.get('SHOTS'); P = '#/hb2/physiology'
read = lambda f: json.loads(Path(f).read_text(encoding='utf8'))
SUMS, CHECKS, LEARN = read('data/physiology/cvs-summaries.json')['chapters'], read('data/physiology/cvs-checks.json')['questions'], read('data/learn.json')['hb2/physiology']
CHAPTERS, TERMS = read('data/reading.json')['chapters'], read('data/glossary.json'); TERMS = TERMS.get('terms', TERMS)
ORDER = read('data/study.json')['breakdowns']['hb2/physiology']['topics']; KEY = {q['id']: q for q in CHECKS}

# every summary section and check question points at a passage that exists, and every term at a definition
for slug, s in SUMS.items():
    have = {x[0] for x in CHAPTERS[slug]['sections']}
    assert s['title'] == CHAPTERS[slug]['title'], slug
    assert len({x['id'] for x in s['sections']}) == len(s['sections']), slug
    for x in s['sections']:
        assert x['from'] and set(x['from']) <= have, (slug, x['id'], x['from'])
        assert set(re.findall(r'data-term="([^"]+)"', x['html'])) <= set(TERMS), (slug, x['id'])
for q in CHECKS: assert q['section'] in {x[0] for x in CHAPTERS[q['topicId']]['sections']} and q['correctAnswer'] in [o['label'] for o in q['options']], q['id']
assert len(KEY) == len(CHECKS) and set(SUMS) == {k for k, v in LEARN.items() if v.get('summary')} <= set(ORDER)
for slug, v in LEARN.items(): assert (v.get('check') or {'n': 0})['n'] == sum(q['topicId'] == slug for q in CHECKS), slug

def run(browser, width):
    phone, errors = width < 700, []
    def open_(**seed):
        ctx = browser.new_context(viewport={'width': width, 'height': 800}, is_mobile=phone, has_touch=phone, reduced_motion='reduce', service_workers='block'); ctx.add_init_script(path='pilot.js')  # the app keeps its records in a space of its own (pilot.js); so do these tests
        s = dict({'dq.year': 'hb2'}, **seed)
        ctx.add_init_script('if(!sessionStorage.sd){sessionStorage.sd=1;const s=' + json.dumps(s) + ';for(const k in s)localStorage.setItem(k,JSON.stringify(s[k]))}')
        p = ctx.new_page(); p.set_default_timeout(8000); p.on('pageerror', lambda e: errors.append(str(e))); return ctx, p
    ctx, p = open_(); get = lambda k: p.evaluate('k=>JSON.parse(localStorage.getItem(k))', k)
    def at(h): p.wait_for_function('h=>location.hash===h', arg=h)
    def fits(name=''):
        wide = p.evaluate("()=>document.documentElement.scrollWidth>innerWidth+1&&[...document.querySelectorAll('#app *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,4).map(e=>e.className+' '+e.textContent.slice(0,30))")
        assert not wide, (width, p.url, wide)
        dup = p.evaluate("()=>{const i=[...document.querySelectorAll('[id]:not(svg *)')].map(e=>e.id);return i.filter((x,n)=>i.indexOf(x)!==n)}"); assert not dup, dup
        if name and SHOTS: p.wait_for_timeout(80); p.screenshot(path=f'{SHOTS}/{name}-{width}.png')
    def answer(wrong=0, stop=99):
        for n in range(stop):
            q = KEY[p.evaluate("()=>{const a=JSON.parse(localStorage.getItem([...Array(localStorage.length)].map((_,i)=>localStorage.key(i)).find(k=>k.startsWith('dq.save.')&&k.includes('~check.'))));return a.qids[a.idx]}")]
            k = q['correctAnswer']; k = next(o['label'] for o in q['options'] if o['label'] != k) if n < wrong else k
            p.locator(f'.opt[data-k="{k}"]').click(); expect(p.locator('.expl')).to_be_visible()
            last = p.locator('.qfoot, .dock, .foot').count(); b = p.get_by_role('button', name=re.compile(r'^(Next|Finish|See result|Submit)')).last
            fin = 'Next' not in b.inner_text(); b.click()
            if fin: return

    # one whole journey through the Cardiac Cycle: chapter, check, result, missed passage and back, summary, explanation and back
    p.goto(root); p.locator('h1').first.wait_for(); p.locator('.tabbar a[aria-label="Study"]').click(); p.locator('.tlist a', has_text='The Cardiac Cycle').click(); p.locator('#check').click()
    at(P + '/check/cardiac-cycle'); expect(p.locator('h1')).to_have_text('The Cardiac Cycle'); fits('check'); n = LEARN['cardiac-cycle']['check']['n']; expect(p.locator('.chkn')).to_contain_text(f'{n} questions')
    p.locator('.crumbs .back').click(); p.locator('h1', has_text='reader').wait_for(); p.locator('#check').click(); at(P + '/check/cardiac-cycle')   # Back is the chapter
    p.go_back(); p.locator('h1', has_text='reader').wait_for(); p.go_forward(); at(P + '/check/cardiac-cycle')                              # and so is the phone's Back
    p.locator('[data-a="lncheck"]').click(); expect(p.locator('.opt').first).to_be_visible(); assert not p.locator('.timer:visible').count(); answer(stop=2); fits('check-question')
    p.reload(); p.locator('h1, .qstem').first.wait_for(); p.goto(root + P + '/check/cardiac-cycle'); expect(p.locator('[data-a="lncheck"]')).to_contain_text('Continue: 2 of'); p.locator('[data-a="lncheck"]').click(); answer(wrong=2)
    expect(p.locator('.chkcard h1')).to_have_text('Not there yet' if (n - 2) * 5 < n * 4 else 'Passed'); expect(p.locator('.chkn')).to_have_text(f'{n - 2} of {n} correct'); fits('check-result')
    ev = get('dq.events'); assert len(ev) == 1 and ev[0]['type'] == 'check.completed' and (ev[0]['got'], ev[0]['total']) == (n - 2, n), ev
    miss = p.locator('.tiles').first.locator('a[data-read]'); expect(miss).to_have_count(2); miss.first.click(); p.locator('h1', has_text='reader').wait_for(); assert 'section=' in p.url
    p.go_back(); expect(p.locator('.chkcard h1')).to_be_visible(); expect(p.locator('.chkn')).to_have_text(f'{n - 2} of {n} correct'); p.reload(); expect(p.locator('.chkn')).to_have_text(f'{n - 2} of {n} correct')
    assert len(get('dq.events')) == 1 and get('dq.learn')['hb2/physiology/cardiac-cycle']['passed'] == 0
    p.locator('[data-a="lnagain"]').click(); answer(); expect(p.locator('.chkcard h1')).to_have_text('Passed'); assert len(get('dq.events')) == 2 and len({e['id'] for e in get('dq.events')}) == 2
    p.go_back(); p.wait_for_timeout(200); p.go_forward(); p.wait_for_timeout(200); assert len(get('dq.events')) == 2
    assert get('dq.learn')['hb2/physiology/cardiac-cycle']['passed'] and not get('dom-completed') # a pass is not "read" and not "mastered"
    # the pass mark uses the real marks, never a rounded percentage
    assert p.evaluate('[[4,5],[5,7],[6,7],[3,4],[8,10],[0,0]].map(x=>window.DQLearn.passes(...x))') == [True, False, True, False, True, False]
    # later instead: what comes next is still offered and nothing is recorded as done
    p.goto(root + P + '/check/heart-sounds'); p.locator('[data-a="lnlater"]').click(); expect(p.locator('.tiles .tile b')).to_have_text(['Summary', 'Practise Questions', 'Flashcards', 'Next Topic']); assert len(get('dq.events')) == 2 and not get('dq.learn')['hb2/physiology/heart-sounds'].get('done')
    for what in ('check', 'summary'): p.goto(root + P + f'/{what}/nothing-here'); expect(p.locator('.soonbox h2')).to_contain_text('for this chapter yet'); fits()

    # a summary: place, term, highlight, explanation and back to the same line
    p.goto(root + P + '/summary/cardiac-cycle'); expect(p.locator('.sumtext h1')).to_have_text('The Cardiac Cycle'); fits('summary')
    expect(p.locator('.ssec')).to_have_count(len(SUMS['cardiac-cycle']['sections'])); p.locator('.glossary-trigger').first.click(); expect(p.locator('.glossary-popup')).to_be_visible(); assert len(get('dq.terms')) == 1
    p.locator('.gl-save').click(); assert len(get('dq.cards')['cards']) == 1; p.locator('.gl-save').click(); assert len(get('dq.cards')['cards']) == 1; p.keyboard.press('Escape'); p.mouse.click(5, 400)
    p.evaluate("""()=>{const t=document.querySelectorAll('.ssec p')[0].firstChild,r=document.createRange();r.setStart(t,0);r.setEnd(t,12);const s=getSelection();s.removeAllRanges();s.addRange(r)}""")
    p.locator('.dm-bar [data-dm="mark"]').click(); expect(p.locator('.dm-mark')).to_have_count(1)
    third = p.locator('.ssec').nth(3); p.evaluate('()=>scrollTo(0,document.querySelectorAll(".ssec")[3].offsetTop+40)'); p.wait_for_timeout(500); y = p.evaluate('scrollY')
    third.locator('.srcs a').first.evaluate('e=>e.click()'); p.locator('h1', has_text='reader').wait_for(); assert SUMS['cardiac-cycle']['sections'][3]['from'][0] in p.url
    p.locator('#up').click(); third.wait_for(); p.wait_for_timeout(700); assert abs(p.evaluate('scrollY') - y) < 4, (p.evaluate('scrollY'), y)
    third.locator('.srcs a').first.evaluate('e=>e.click()'); p.locator('h1', has_text='reader').wait_for(); p.go_back(); third.wait_for(); p.wait_for_timeout(400); assert abs(p.evaluate('scrollY') - y) < 4
    p.reload(); third.wait_for(); p.wait_for_timeout(400); assert abs(p.evaluate('scrollY') - y) < 4
    q = ctx.new_page(); q.goto(root + P + '/summary/cardiac-cycle'); q.locator('.ssec').nth(3).wait_for(); q.wait_for_timeout(400); assert abs(q.evaluate('scrollY') - y) < 6; q.close() # another day: same place
    p.evaluate('scrollTo(0,99999)'); p.wait_for_timeout(500); assert get('dq.sums')['hb2/physiology/cardiac-cycle']['end']
    expect(p.locator('.rdend .tile b')).to_have_text(['Practise Questions', 'Review Flashcards', 'Next Summary']); fits('summary-end')
    p.locator('[data-a="lnnotes"]').click(); expect(p.locator('.dm-list button')).to_have_count(1); p.locator('.dm-x').click()
    p.evaluate("window.DQLearn.revise('hb2',['hb2/physiology/heart-sounds','hb2/physiology/cardiac-cycle'])"); at('#/study/revise'); expect(p.locator('#cardiac-cycle .dm-mark')).to_have_count(1); expect(p.locator('.dm-mark')).to_have_count(1) # the same highlight in a session
    p.go_back(); p.locator('.rdend').wait_for(); p.wait_for_timeout(300)
    p.locator('[data-a="lnpractise"]').click(); fits('practise'); p.locator('[data-a="lnbegin"]').first.click(); p.locator('.opt, .tfrow').first.wait_for()
    topics = p.evaluate("()=>{const k=[...Array(localStorage.length)].map((_,i)=>localStorage.key(i)).find(k=>k.startsWith('dq.save.')&&!k.includes('check.'));return JSON.parse(localStorage.getItem(k)).qids.length}"); assert topics > 0
    p.goto(root + P + '/summary/cardiac-cycle'); p.locator('.ssec').first.wait_for(); p.locator('[data-a="lncards"]').click(); p.locator('[data-a="lnterms"]').click(); expect(p.locator('[data-a="lnterms"]')).to_have_count(0); expect(p.locator('[data-a="lnopen"]')).to_be_visible(); p.locator('[data-a="lnopen"]').click(); p.wait_for_timeout(300); assert '/flashcards' in p.url or p.locator('.fcard,.flip,[class*=card]').count(); fits()
    ctx.close()

    # Rapid Revision: choose, read a whole system in order, leave from anywhere and come back
    ctx, p = open_(); p.goto(root + '#/study'); p.locator('[data-v="sum"]').click(); p.locator('.pickgo').click(); go = p.locator('[data-a="stpickgo"]'); expect(go).to_be_disabled(); fits('select')
    pick = lambda s: p.locator(f'[data-a="stpick"][data-v="hb2/physiology/{s}"]')
    pick(ORDER[4]).click(); pick(ORDER[1]).click(); expect(p.locator('.sysall').first).to_have_attribute('aria-checked', 'mixed'); expect(p.locator('.dock b')).to_have_text('2 topics')
    p.locator('.sysbox>summary').click(); expect(pick(ORDER[1])).to_be_hidden(); p.locator('.sysbox>summary').click(); expect(pick(ORDER[1])).to_have_attribute('aria-checked', 'true'); fits('select-two')
    p.locator('[data-a="stpickclear"]').click(); expect(go).to_be_disabled(); pick(ORDER[4]).click(); pick(ORDER[1]).click()
    p.reload(); expect(p.locator('.dock b')).to_have_text('2 topics'); go.click(); at('#/study/revise'); expect(p.locator('.revhead h2')).to_have_text([CHAPTERS[ORDER[1]]['title'], CHAPTERS[ORDER[4]]['title']]); fits('revise')
    p.go_back(); expect(p.locator('.dock b')).to_have_text('2 topics'); p.locator('[data-a="stpickoff"]').click(); expect(p.locator('.dock')).to_have_count(0); p.locator('.pickgo').click(); p.locator('.sysall').first.click(); expect(p.locator('.sysall').first).to_have_attribute('aria-checked', 'true')
    total = round(sum(SUMS[s]['words'] for s in ORDER if s in SUMS) / 200); expect(p.locator('.dock')).to_contain_text(f'{len(SUMS)} topics'); expect(p.locator('.dock')).to_contain_text(f'about {total} min')
    go.click(); expect(p.locator('.revhead')).to_have_count(len(SUMS)); fits(); assert p.locator('.revhead h2').all_inner_texts() == [CHAPTERS[s]['title'] for s in ORDER if s in SUMS]; assert p.locator('[data-end]').count() == 1
    p.locator('.chapnav').click(); fits('chapters'); p.locator('[data-a="lnjump"]').nth(14).click(); p.wait_for_timeout(500); expect(p.locator('#rdn')).to_have_text(f'Rapid Revision, 15 of {len(SUMS)}')
    slug = ORDER[14]; sec = p.locator(f'#{slug} .ssec').nth(2); sec.evaluate('e=>scrollTo(0,e.getBoundingClientRect().top+scrollY-60)'); p.wait_for_timeout(500); y = p.evaluate('scrollY')
    same = lambda: (sec.wait_for(), p.wait_for_timeout(600), expect(p.locator('#rdn')).to_have_text(f'Rapid Revision, 15 of {len(SUMS)}')) and abs(p.evaluate('scrollY') - y) < 6
    sec.locator('.srcs a').first.evaluate('e=>e.click()'); p.locator('h1', has_text='reader').wait_for(); assert '/' + slug + '?section=' in p.url; p.go_back(); assert same(), (p.evaluate('scrollY'), y)
    sec.locator('.srcs a').first.evaluate('e=>e.click()'); p.locator('h1', has_text='reader').wait_for(); p.locator('#up').click(); assert same()
    p.reload(); assert same(); get = lambda k: p.evaluate('k=>JSON.parse(localStorage.getItem(k))', k); assert get('dq.revise.hb2')['at']['c'] == slug and not get('dq.sums')
    p.locator('button.iconbtn[data-a="back"]').click(); at('#/study'); expect(p.locator('.dock')).to_contain_text(f'{len(SUMS)} topics'); p.locator('[data-a="stpickoff"]').click(); expect(p.locator('.contread')).to_contain_text(f'Topic 15 of {len(SUMS)}')
    p.locator('.tabbar a[aria-label="Home"]').click(); p.locator('.fy').first.wait_for(); assert p.get_by_text('Rapid Revision').count(); p.goto(root + '#/study/revise'); assert same()
    p.locator(f'#{slug} [data-a="lnpractise"]').evaluate('e=>e.click()'); expect(p.locator('.topicsheet')).to_contain_text(CHAPTERS[slug]['title']); fits(); p.locator('.topicsheet [data-a="close"], .topicsheet .x, .topicsheet [aria-label="Close"]').first.click(); assert same()
    p.evaluate('scrollTo(0,9999999)'); p.wait_for_timeout(600); assert get('dq.revise.hb2')['end']; fits('revise-end')
    assert not get('dom-completed') and not get('dq.learn') # opening is not mastering
    ctx.close()

    # damaged or older records never break the pages
    ctx, p = open_(**{'dq.sums': {'hb2/physiology/ecg': {'s': 's-gone', 'off': .4, 'at': 1}}, 'dq.revise.hb2': {'ids': ['hb2/physiology/ecg', 'hb2/physiology/gone'], 'at': {'c': 'gone', 's': 'x', 'off': 0}}, 'dom-last': {'slug': 'ecg', 'id': '3-x', 'at': 5, 'pct': 30}})
    for h in (P + '/summary/ecg', '#/study/revise', '#/study', '#/home'): p.goto(root + h); p.wait_for_timeout(300); p.locator('h1, .revhead').first.wait_for(); fits()
    ctx.close(); assert not errors, errors; print('learn ok', width)

exe = '/opt/pw-browsers/chromium' if Path('/opt/pw-browsers/chromium').exists() else which('google-chrome')
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
    for w in [int(x) for x in sys.argv[1:]] or [320, 390, 820, 1280]: run(b, w)
    b.close()
