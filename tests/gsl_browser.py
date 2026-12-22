"""Browser checks for the Ghanaian Sign Language module (gsl.js) on a small Android-sized screen.

Run:  python3 -m http.server 8765 &   then   python3 tests/gsl_browser.py [base_url] [--shots DIR]
Uses Playwright's Chromium, or Chrome at $CHROME if set.
"""
import json, os, sys
from playwright.sync_api import sync_playwright

BASE = next((a for a in sys.argv[1:] if a.startswith('http')), 'http://localhost:8765/')
SHOTS = sys.argv[sys.argv.index('--shots') + 1] if '--shots' in sys.argv else None
fails, errors = [], []


def ok(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg)
    if not cond:
        fails.append(msg)


def shot(page, name):
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        page.screenshot(path=os.path.join(SHOTS, name + '.png'), full_page=False)


def wait_view(page, sel):
    page.wait_for_selector(sel, timeout=20000)


with sync_playwright() as p:
    kw = {'executable_path': os.environ['CHROME']} if os.environ.get('CHROME') else {}
    b = p.chromium.launch(**kw)
    ctx = b.new_context(viewport={'width': 360, 'height': 640}, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers='block')
    page = ctx.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: m.type == 'error' and errors.append(m.text))

    page.goto(BASE + '#/gsl')
    wait_view(page, '.g-tiles')
    ok(page.locator('.g-tile').count() == 4, 'home shows four sections')
    ok(page.evaluate('document.documentElement.scrollWidth') <= 360, 'home has no sideways scroll at 360px')
    shot(page, '01-home')

    # unit checks of strict marking, using real data
    res = page.evaluate("""() => {
      const G = DQGSL._data(), m = DQGSL._mark, by = G.byId, f = a => G.signs.find(s => s.a === a);
      const out = {};
      const t = f('TOMORROW'); out.exact = m(t, 'tomorrow').code; out.stop = m(t, 'Tomorrow.').code; out.spell = m(t, 'TOMMOROW').code;
      out.spaces = m(t, '  tomorrow ').code; out.empty = m(t, '').code;
      const can = G.signs.find(s => s.acc.includes('CAN') && s.acc.length > 1);
      out.canAcc = can ? can.acc : null; out.two = can ? m(can, 'CAN/ABLE').code : 'none'; out.alt = can ? m(can, can.acc[1]).code : 'none';
      const good = f('GOOD'); out.look = m(good, 'BAD').code;
      const your = G.signs.find(s => s.a === 'YOUR'); out.twin = your && your.twin ? m(your, by[your.twin[0]].acc[0]).code : 'none';
      const fav = G.signs.find(s => (s.var || []).length); out.var = fav ? m(fav, fav.var[0]).code : 'none';
      const ap = G.signs.find(s => /'/.test(s.a)); out.apos = ap ? m(ap, ap.a.replace("'", '\u2019')).code : 'none'; out.apNo = ap ? m(ap, ap.a.replace("'", '')).code : 'none';
      out.num = m(G.signs.find(s => s.g === 'numerals' && s.acc.includes('SEVEN')) || t, '7').code;
      return out;
    }""")
    print(json.dumps(res))
    ok(res['exact'] == 'ok' and res['spaces'] == 'ok', 'lower case and stray spaces accepted')
    ok(res['stop'] == 'stop', 'full stop marked wrong with its own message')
    ok(res['spell'] == 'spell', 'near miss marked wrong as a spelling error')
    ok(res['empty'] == 'empty', 'blank answer handled')
    ok(res['two'] == 'two', 'two answers marked wrong')
    ok(res['alt'] == 'ok', 'alternative accepted answer is correct')
    ok(res['look'] == 'look', 'look-alike answer explained')
    ok(res['twin'] == 'twin', 'identical-picture twin accepted with a note')
    ok(res['var'] == 'var', 'spelling variant accepted with a warning')
    ok(res['apos'] == 'ok' and res['apNo'] == 'spell', "curly apostrophe accepted; missing apostrophe is a spelling error")
    ok(res['num'] == 'ok', 'numerals accept digits')

    # learn: browse a lesson, cover names, open a sign
    page.goto(BASE + '#/gsl/learn/lesson-2')
    wait_view(page, '.g-grid')
    n = page.locator('.g-card').count()
    ok(n > 10, 'lesson 2 grid shows %d pictures' % n)
    page.click('[data-a=gslcover]')
    wait_view(page, '.g-grid.covered')
    shot(page, '02-learn-covered')
    page.locator('.g-card').first.click()
    ok(page.evaluate('location.hash') == '#/gsl/learn/lesson-2', 'first tap on a covered card reveals, does not open')
    page.locator('.g-card').first.click()
    wait_view(page, '.g-sign')
    ok(page.evaluate('location.hash').startswith('#/gsl/sign/'), 'second tap opens the sign')
    page.click('[data-a=gslmark]')
    page.wait_for_selector('.g-star[aria-pressed=true]')
    ok(True, 'sign saved')
    shot(page, '03-sign')
    page.goto(BASE + '#/gsl/learn')
    page.fill('#g-q', 'tomor')
    page.wait_for_function("document.querySelectorAll('.g-card').length >= 1 && document.querySelectorAll('.g-card').length < 5")
    ok(page.locator('.g-card .g-name', has_text='TOMORROW').count() == 1, 'search finds TOMORROW')
    page.goto(BASE + '#/gsl/sign/gsl-p039-baby-variant')
    wait_view(page, '.g-sign')
    ok(page.locator('.g-warn', has_text='Book error').count() == 1, 'book-error note shown on the second BABY drawing')

    # practise: type the meaning, a wrong answer comes back, interrupted session resumes
    page.goto(BASE + '#/gsl/practise')
    wait_view(page, '.g-pickg')
    page.click('[data-a=gsltoggle][data-g=lesson-2]')
    page.click('[data-a=gslcount][data-c="10"]')
    page.click('[data-a=gslstart]')
    wait_view(page, '#g-in')
    shot(page, '04-type')
    page.fill('#g-in', 'zzzz')
    page.click('[data-a=gslcheck]')
    wait_view(page, '.g-fb.no')
    shot(page, '05-wrong')
    total = page.evaluate('JSON.parse(localStorage.getItem("dq.gsl.run")).items.length')
    ok(total == 11, 'missed sign is queued again (10 -> %d items)' % total)
    page.click('.g-next')
    page.wait_for_function("JSON.parse(localStorage.getItem('dq.gsl.run')).i === 1")
    # answer the second one correctly using the data
    ans = page.evaluate("(() => { const r = JSON.parse(localStorage.getItem('dq.gsl.run')); return DQGSL._data().byId[r.items[1].id].acc[0]; })()")
    page.fill('#g-in', ans.lower())
    page.keyboard.press('Enter')
    wait_view(page, '.g-fb.ok')
    ok(True, 'Enter checks a typed answer')
    page.click('.g-next')
    page.fill('#g-in', 'half typed')
    page.reload()
    wait_view(page, '#g-in')
    ok(page.input_value('#g-in') == 'half typed', 'reload keeps the session and the half-typed answer')
    page.click('[data-a=gslexit]'); page.click('[data-a=gslleave]')
    wait_view(page, '.g-resume')
    ok(page.locator('.g-resume').count() == 1, 'interrupted session offered for resume')
    page.click('.g-resume .btn.primary')
    wait_view(page, '#g-in')
    ok(page.input_value('#g-in') == 'half typed', 'resume returns to the same question')
    # finish the session quickly: leave sheet -> end now
    page.click('[data-a=gslexit]')
    wait_view(page, '.sheet')
    page.click('.sheet h3')
    ok(page.locator('.sheet').count() == 1, 'tapping inside the sheet does not close it')
    page.click('[data-a=gslend]')
    wait_view(page, '.g-score')
    shot(page, '06-results')
    ok(page.locator('[data-a=gslredo]').count() == 1, 'results offer practice of mistakes')
    page.goto(BASE + '#/gsl/review')
    wait_view(page, '.g-rev')
    ok(page.locator('.g-ri').count() >= 1, 'mistake review lists the missed sign')

    # pick the sign
    page.goto(BASE + '#/gsl/practise')
    wait_view(page, '.g-how3')
    page.click('[data-a=gslhow][data-h=pick]')
    page.click('[data-a=gslstart]')
    wait_view(page, '.g-opts')
    opts = page.evaluate("(() => { const r = JSON.parse(localStorage.getItem('dq.gsl.run')), G = DQGSL._data(); const it = r.items[0]; return it.opts.map(id => G.byId[id].c); })()")
    ok(len(opts) == 4 and len(set(opts)) == 4, 'four different signs offered')
    shot(page, '07-pick')
    page.locator('.g-opt').first.click()
    wait_view(page, '.g-fb')
    page.click('[data-a=gslexit]'); page.click('[data-a=gslleave]')
    page.click('[data-a=gsldiscard]')

    # theory
    page.goto(BASE + '#/gsl/theory')
    wait_view(page, '.list')
    ok(page.locator('.row.soon', has_text='Concept of deafness').count() == 1, 'missing Concept of deafness topic is shown as pending')
    page.click('[data-a=gslmixed]')
    wait_view(page, '.g-topts')
    page.locator('.g-topt').first.click()
    wait_view(page, '.g-fb')
    ok(page.locator('.g-fb', has_text='Why').count() == 1, 'theory feedback explains')
    shot(page, '08-theory')
    page.click('[data-a=gslexit]'); page.click('[data-a=gslleave]'); page.click('[data-a=gsldiscard]')

    # sentence reading is labelled as not video
    page.goto(BASE + '#/gsl/practise')
    page.click('[data-a=gslsent]')
    wait_view(page, '.g-gloss')
    ok('not video' in page.inner_text('.g-kind').lower(), 'sentence drill labelled as not video')
    page.click('[data-a=gslexit]'); page.click('[data-a=gslleave]'); page.click('[data-a=gsldiscard]')

    # mock exam: no feedback before submitting, timer, navigator, strict results
    page.goto(BASE + '#/gsl/exam')
    wait_view(page, '[data-a=gslexam]')
    page.click('[data-a=gslexam]')
    wait_view(page, '#g-time')
    page.fill('#g-in', 'something.')
    page.keyboard.press('Enter')
    page.wait_for_function("JSON.parse(localStorage.getItem('dq.gsl.run')).i === 1")
    ok(page.locator('.g-fb').count() == 0, 'no answer shown during the mock exam')
    t1 = page.inner_text('#g-time'); page.wait_for_timeout(2200); t2 = page.inner_text('#g-time')
    ok(t1 != t2, 'timer runs (%s -> %s)' % (t1, t2))
    shot(page, '09-exam')
    page.click('[data-a=gslnavgrid]')
    wait_view(page, '.g-navgrid')
    ok(page.locator('.g-navgrid button').count() == 35, 'short mock has 35 questions')
    page.click('.sheet [data-a=gslsubmit]')
    wait_view(page, '[data-a=gslfinish]')
    page.click('[data-a=gslfinish]')
    wait_view(page, '.g-score')
    ok(page.locator('.g-brow', has_text='Image identification').count() == 1, 'results split by exam section')
    shot(page, '10-exam-results')

    # account sync interface: merge keeps the most seen and the latest state
    merged = page.evaluate("""() => { const e = DQGSL.exportProgress(), id = Object.keys(e.s)[0];
      const remote = { v: 1, s: { [id]: Object.assign({}, e.s[id], { seen: e.s[id].seen + 5, last: Date.now() + 1000, streak: 9 }), 'gsl-x-new': { seen: 1, ok: 1, bad: 0, streak: 1, due: 0, last: 1 } }, t: {}, marks: { 'gsl-p017-good': 1 }, hist: [] };
      DQGSL.importProgress(remote); const p = DQGSL.exportProgress();
      return [p.s[id].seen === e.s[id].seen + 5, p.s[id].streak === 9, !!p.s['gsl-x-new'], !!p.marks['gsl-p017-good'], DQGSL.importProgress({ v: 2 }) === false]; }""")
    ok(all(merged), 'progress export and merge work ' + str(merged))

    # every DRS 159 picture and the JSON load
    bad = page.evaluate("""async () => { const G = DQGSL._data(); const out = [];
      for (const s of G.signs) { const r = await fetch(s.img); if (!r.ok) out.push(s.img); } return out; }""")
    ok(not bad, 'all %d sign pictures load' % page.evaluate('DQGSL._data().signs.length'))

    # light theme and the narrowest common screen
    ctx2 = b.new_context(viewport={'width': 320, 'height': 568}, is_mobile=True, has_touch=True, service_workers='block')
    p2 = ctx2.new_page()
    p2.on('pageerror', lambda e: errors.append(str(e)))
    for h in ['#/gsl', '#/gsl/learn/lesson-5', '#/gsl/practise', '#/gsl/theory', '#/gsl/exam', '#/gsl/sign/gsl-p024-tomorrow', '#/gsl/about']:
        p2.goto(BASE + h); p2.wait_for_selector('.crumbs', timeout=20000); p2.wait_for_timeout(150)
        w = p2.evaluate('document.documentElement.scrollWidth')
        ok(w <= 320, 'no sideways scroll at 320px on %s (%d)' % (h, w))
    small = p2.evaluate("""() => [...document.querySelectorAll('body *')].filter(e => e.offsetParent && !e.closest('.topbar') && e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).map(e => e.className + ':' + e.textContent.slice(0, 20))""")
    ok(not small, 'no GSL text under 12px (shared top bar excluded) ' + str(small[:5]))
    ctx2.close()

    ok(not errors, 'no page errors ' + str(errors[:3]))
    b.close()

print('\n%d failed' % len(fails))
sys.exit(1 if fails else 0)
