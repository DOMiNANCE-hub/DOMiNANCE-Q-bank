"""Sample mode, on a private test build made by editor/sample.py. It is not part of the ordinary suite, because the draft decks and the
reader are not in this repository. Run from the repository root: TEST_BUILD=<folder> python3 tests/sample.py [widths]"""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
import functools, json, os, re, sys
from playwright.sync_api import sync_playwright, expect

BUILD = Path(os.environ['TEST_BUILD']); SHOTS = os.environ.get('SHOTS')
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass
class Server(ThreadingHTTPServer):
    def handle_error(self, *_):
        pass
server = Server(('127.0.0.1', 0), functools.partial(Quiet, directory=str(BUILD)))
Thread(target=server.serve_forever, daemon=True).start()
root = f'http://127.0.0.1:{server.server_port}/'
index = json.loads((BUILD / 'sample/decks/index.json').read_text())['decks']
checks = {q['id']: q for part in ('data', 'sample/data') for f in sorted((BUILD / part).rglob('*checks.json')) for q in json.loads(f.read_text())['questions']}   # a draft replaces the published one
own = lambda n: json.loads((BUILD / 'sample/data' / n).read_text()) if (BUILD / 'sample/data' / n).exists() else None
study, reading, learn = own('study.json'), own('reading.json'), own('learn.json')
drafts = [(ck, s, study['breakdowns'][ck]) for ck in learn for s in learn[ck] if reading['chapters'].get(s, {}).get('title', '').startswith('Draft: ')] if study else []

# the page that starts sample mode loads the same scripts as the app
scripts = re.findall(r'src="(\./[\w-]+\.js)"', Path('index.html').read_text())
assert json.loads(re.search(r'DQSAMPLE\((\[.*?\])\)', Path('sample.html').read_text())[1]) == [s for s in scripts if s not in ('./sample.js', './pilot.js')], 'sample.html and index.html load different scripts'
ignored = Path('.vercelignore').read_text().split('\n'); assert all(x in ignored for x in ('sample.html', 'sample.js', 'sample/')), 'a release must leave sample mode out'

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/opt/pw-browsers/chromium' if Path('/opt/pw-browsers/chromium').exists() else None)
    for w in ([int(x) for x in sys.argv[1:]] or [390, 1280]):
        ctx = b.new_context(viewport={'width': w, 'height': 844}, is_mobile=w < 700, has_touch=w < 900, reduced_motion='reduce', locale='en-GB', timezone_id='Africa/Accra')
        p = ctx.new_page(); p.set_default_timeout(9000); errors, sent = [], []
        p.on('pageerror', lambda e: errors.append(str(e))); p.on('request', lambda r: sent.append(r.url) if r.method not in ('GET', 'HEAD') or '/api/' in r.url or r.url.startswith('http') and not r.url.startswith((root, 'https://upload.wikimedia.org/', 'https://thumb.wikimedia.org/', 'https://commons.wikimedia.org/w')) else None)   # published chapters load their credited pictures from Wikimedia, which passes them between its own addresses
        def shot(name):
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'), (w, name)
            if SHOTS: p.wait_for_timeout(350); p.screenshot(path=f'{SHOTS}/{name}-{w}.png')
        def at(js): p.wait_for_function('()=>' + js)
        get = lambda k: p.evaluate("k=>JSON.parse(localStorage.getItem(k))", k)

        # a real student has used this device: every byte of their record must be the same at the end
        p.goto(root); p.evaluate("()=>{const s=(k,v)=>localStorage.setItem(k,JSON.stringify(v));s('dq.year','hb2');s('dq.name','Real');s('dq.installDismissed',true);s('dq.rec.hb2/physiology',{'x':{n:1,c:1,ok:1}})}"); p.goto(root + 'credits.html')
        REAL = "()=>JSON.stringify([Object.entries(localStorage).sort(),Object.keys(sessionStorage).filter(k=>k.startsWith('dqs:')).length])"; real = p.evaluate(REAL)
        dbs = p.evaluate("async()=>indexedDB.databases?(await indexedDB.databases()).map(d=>d.name).sort():[]")

        # Home > Physiology > Cardiovascular > Cardiac Cycle > the real Breakdown
        p.goto(root + 'sample.html'); expect(p.locator('#smode')).to_contain_text('Sample mode'); p.locator('.mc', has_text='Physiology').wait_for(timeout=30000); shot('path-01-home')
        before = p.evaluate('DQP.state().xp'); assert before > 0
        p.locator('.mc', has_text='Physiology').click(); p.locator('.sysbox>summary').first.wait_for()
        p.evaluate("()=>{for(let d=document.querySelector('[data-topic=\"cardiac-cycle\"]').closest('details');d;d=d.parentElement.closest('details'))if(!d.open)d.querySelector('summary').click()}"); shot('path-02-physiology')
        p.locator('[data-topic="cardiac-cycle"]').click(); expect(p.locator('.topicsheet .tile b')).to_have_text(['Breakdown', 'Understanding Check', 'Summary', 'Past Questions', 'DOMiNANCE Originals', 'Flashcards']); expect(p.locator('.topicsheet .tile', has_text='Flashcards')).to_contain_text('30 cards'); shot('path-03-topic')
        p.locator('.topicsheet a[data-read]').first.click(); p.locator('.top-back').wait_for(); assert '/breakdowns/sample.html' in p.url; expect(p.locator('#smode')).to_be_visible(); p.wait_for_timeout(500); shot('path-04-breakdown')
        p.locator('.top-back').click(); at("window.DQ&&location.hash==='#/hb2/physiology'"); assert '/sample.html' in p.url and '/breakdowns/' not in p.url   # Back is the topic list again
        p.locator('[data-topic="cardiac-cycle"]').click(); p.locator('.topicsheet a[data-read]').first.click(); p.locator('.top-back').wait_for(); p.wait_for_timeout(500)
        p.evaluate('scrollTo(0,document.body.scrollHeight)'); p.wait_for_timeout(600)

        # > its check > the deck that goes with it
        p.locator('a[href*="/check/cardiac-cycle"]').first.click(); p.locator('[data-a=lncheck]').click()
        for i in range(8):
            p.locator('.opt').first.wait_for(); q = checks[p.evaluate("()=>{const a=DQ.state().attempt;return a.qids[a.idx]}")]; right = next(o['text'] for o in q['options'] if o['label'] == q['correctAnswer'])
            p.locator('.opt', has_text=right).first.click(); expect(p.locator('.expl')).to_be_visible()
            if i == 0: shot('path-05-check')
            p.locator('[data-a=next],[data-a=finish]').last.click(); p.wait_for_timeout(60)
        p.locator('[data-a=lncards]').wait_for(); shot('path-06-result'); assert get('dq.learn')['hb2/physiology/cardiac-cycle']['passed']
        p.locator('[data-a=lncards]').click(); p.locator('.sheet').wait_for(); shot('path-07-cards-offer')
        def play(stop=999, ways='n'):   # answer until the round ends; each due check is answered correctly
            i = 0
            while not p.locator('.fcround').count() and i < stop:
                if p.locator('.fcstage>.fccard.flip').count():
                    p.locator('.fcstage>.fccard.flip').click(position={'x': 30, 'y': 30}); p.locator('.fcstage>.fccard.flip.open').wait_for()
                    if i == 0: expect(p.locator('.fccard a[data-read]')).to_have_count(1)
                    p.locator(f'[data-a=fcrate][data-v={ways[i % len(ways)]}]').click()
                else:
                    a, kind = p.evaluate("()=>{const x=DQCore.current(),k=DQCore.checkOf(DQCore.card(x.cur.id),x.cur.turn);return [k.a,k.type]}")
                    if kind == 'choice': p.locator(f'[data-a=fcpickopt][data-i="{a}"]').click()
                    else:
                        for n, v in enumerate(a if isinstance(a, list) else [a]): p.locator('.fcin input').nth(n).fill(v)
                        p.locator('[data-a=fccheck]').click()
                    p.locator('[data-a=fccontinue]').click()
                i += 1
            return i

        # 24 new cards: 20, then the 4 that are left, with the session closed half way and between the rounds
        p.locator('.sheet').get_by_text('Start Learning').click(); expect(p.locator('.pos')).to_contain_text('1 of 20'); play(stop=7, ways='npsm'); shot('path-08-card')
        p.reload(); p.locator('.fccard').wait_for(timeout=20000); play(); expect(p.locator('[data-a=fcnextround]')).to_have_text('Continue · Next 4'); shot('path-09-round')
        p.goto(root + 'sample.html#/home'); p.reload(); p.locator('.fy.go').first.wait_for(timeout=20000); p.goto(root + 'sample.html#/flashcards'); p.locator('.fcres').click(); p.locator('[data-a=fcnextround]').click(); expect(p.locator('.pos')).to_contain_text('1 of 4'); play()
        assert sum(1 for k in get('dq.cardrec') if k.startswith('cvs-cycle-core')) == 24; expect(p.locator('[data-a=fcnextround]')).to_have_count(0); p.locator('[data-a=fcfinish]').click(); expect(p.locator('h1')).to_have_text('Session done'); shot('path-10-done')

        # > Q Bank > Progress, which has counted all of it
        p.goto(root + 'sample.html#/qbank'); p.locator('.tabbar').wait_for(); shot('path-11-qbank')
        p.goto(root + 'sample.html#/hb2/physiology/t/cardiac-cycle'); p.wait_for_timeout(800)
        now = p.evaluate("()=>{const t=DQP.stats(0,1e9,{});return [DQP.state().xp,t.checks]}"); assert now[0] > before and now[1] >= 1, now
        p.goto(root + 'sample.html#/progress'); p.locator('.pstats').first.wait_for(); shot('path-12-progress')
        for h in ('progress/calendar', 'progress/charts', 'progress/records', 'progress/goals', 'progress/rewind', 'rewards/achievements', 'profile', 'settings', 'arena/friends'):
            p.goto(root + 'sample.html#/' + h); p.wait_for_timeout(500); shot('sample-' + h.replace('/', '-')); assert len(p.inner_text('#app')) > 80, h
        expect(p.locator('#app')).to_contain_text('Ama Test')

        # every draft deck opens under a real topic, and every card accepts its own answers
        shelf = {}
        for d in index: shelf.setdefault(d['topic'], []).append(d)
        for topic, l in shelf.items():
            p.goto(root + 'sample.html#/flashcards/explore/' + topic); expect(p.locator('.fcoffer')).to_have_count(len(l)); expect(p.locator('.fcprev li').first).to_be_visible()
            for d in l: expect(p.locator('.fcoffer', has=p.locator(f'[data-id="{d["id"]}"], [href$="/{d["id"]}"]'))).to_contain_text(f'{d["n"]} card')
        bad = p.evaluate("""async l=>{const C=DQCore,bad=[];for(const d of l){const f=await (await fetch(d.file)).json();for(const c of f.cards)for(const t of [0,1,2]){const k=C.checkOf(c,t);if(!k)continue;if(k.type==='choice'&&!(k.a>=0&&k.a<k.o.length&&new Set(k.o).size===k.o.length))bad.push(c.id);if(k.type==='typed')for(const v of [].concat(k.a,c.alt||[]))if(typeof v==='string'&&!C.markCheck(k,v))bad.push(c.id+' '+v)}}return bad}""", index); assert not bad, bad
        # every draft chapter: its topic lists it, it opens in the reader, and its summary and check open from there and lead back
        for ck, slug, book in drafts:
            year, title, topic = ck.split('/')[0], reading['chapters'][slug]['title'], (book.get('of') or {}).get(slug, slug)
            p.goto(root + 'sample.html#/home'); p.evaluate("y=>{localStorage.setItem('dq.year',JSON.stringify(y[0]));if(y[1])localStorage.setItem('dq.sem.'+y[0],JSON.stringify(y[1]))}", (year + '.').split('.')[:2]); p.reload(); p.locator('.mc').first.wait_for(timeout=20000); base = p.evaluate("ck=>DQ.baseHash(DQ.routeFromKey(ck),'course')", ck)
            p.goto(root + 'sample.html#/study'); p.locator('.tabbar').wait_for(); p.wait_for_timeout(500); link = p.evaluate("([ck,s])=>DQ.readHref(ck,s)", [ck, slug]); assert (book.get('sites') or {}).get(slug, book['site']).split('#')[1] in link, link
            p.goto(root + 'sample.html' + base + '/summary/' + slug); expect(p.locator('h1')).to_have_text(title); assert len(p.inner_text('#app')) > 900, slug; shot('draft-summary-' + slug)
            p.goto(root + 'sample.html' + base + '/check/' + slug); expect(p.locator('h1')).to_have_text(title); p.locator('[data-a=lncheck]').click(); p.locator('.opt').first.wait_for(); q = checks[p.evaluate("()=>{const a=DQ.state().attempt;return a.qids[a.idx]}")]; assert q['id'].startswith('uc-' + slug); assert q['stem'][:25] in p.inner_text('#app')
            p.goto(root + 'breakdowns/sample.html?back=' + base.replace('#', '%23').replace('/', '%2F') + '#' + link.split('#')[1]); expect(p.locator('main h1').first).to_contain_text(title[7:]); expect(p.locator('main')).to_contain_text(re.compile('[Nn]o academic has reviewed')); p.wait_for_timeout(400); shot('draft-chapter-' + slug)
            hop = p.locator(f'a[href*="/check/{slug}"], a[href*="/check/{topic}"]').first; hop.click(); p.wait_for_function("()=>window.DQ&&location.pathname.endsWith('/sample.html')&&location.hash.includes('/check/')"); expect(p.locator('h1')).to_have_text(title)
        if drafts: p.evaluate("()=>localStorage.setItem('dq.year','\"hb2\"')"); p.goto(root + 'sample.html#/home'); p.reload(); p.locator('.mc').first.wait_for(timeout=20000)
        # Digestive Histology: added twice, still one deck of 32; then its Deep Dive
        p.goto(root + 'sample.html#/flashcards/explore/m-gi'); p.locator('[data-a=fcadd][data-id="hb2-m-gi-core"]').click(); p.locator('.fcoffer').first.get_by_text('Open Deck').wait_for(); p.evaluate("()=>DQCards.activate([{id:'hb2-m-gi-core'}].map(x=>Object.assign(DQCards.decksFor(['m-gi']).find(d=>d.id===x.id))))"); n = p.evaluate("()=>[DQCore.freshCount({decks:['hb2-m-gi-core']}),DQCore.dueCount({decks:['hb2-m-gi-core']})]"); assert n == [32, 0], n
        shot('sample-digestive'); p.locator('[data-a=fcadd][data-id="hb2-m-gi-deep"]').click(); p.wait_for_timeout(400); assert p.evaluate("DQCore.freshCount({decks:['hb2-m-gi-core','hb2-m-gi-deep']})") == 40

        # nothing left the page, and the real record has not moved
        assert not errors and not sent, (errors, sent)
        q = ctx.new_page(); q.goto(root + 'credits.html'); assert q.evaluate(REAL) == real, 'sample mode changed the real record'
        p.locator('#smode [data-s=reset]').click(); p.locator('.mc').first.wait_for(timeout=30000); assert not get('dq.learn') and p.evaluate('DQP.state().xp') == before
        p.locator('#smode [data-s=exit]').click(); p.wait_for_url(root); p.locator('.mc').first.wait_for(timeout=30000); expect(p.locator('#smode')).to_have_count(0); expect(p.locator('h1')).to_contain_text('Real'); assert p.evaluate("Object.keys(sessionStorage).filter(k=>k.startsWith('dqs:')).length") == 0
        left = [x for x in p.evaluate("async()=>indexedDB.databases?(await indexedDB.databases()).map(d=>d.name):[]") if x.startswith('sample-')]; assert not left, left
        assert not p.evaluate("()=>JSON.stringify(localStorage).includes('Draft')"); p.goto(root + '#/flashcards/explore'); p.wait_for_timeout(700); expect(p.locator('#app')).not_to_contain_text('Haem Synthesis')   # drafts never show in the app itself
        ctx.close(); print('ok', w, len(index), 'decks', sum(d['n'] for d in index), 'cards', len(drafts), 'draft chapters')
