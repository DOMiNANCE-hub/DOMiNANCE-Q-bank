"""Accounts and Arena in the real app: real browsers, real accounts, the real sign-in service and database on this machine.
Start backend/dev/stack.sh and fill dq.bank first (backend/README.md). SHOTS=<folder> keeps pictures. Phone sizes are emulated in Chromium.
  python3 tests/online.py [part ...]        parts: guest account sync arena rooms ranked sets"""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from shutil import which
import json, os, re, subprocess, sys, time, urllib.request, urllib.parse
from playwright.sync_api import sync_playwright, expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
try: server = ThreadingHTTPServer(('127.0.0.1', int(os.environ.get('PORT', 0))), Quiet)
except OSError: server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
Thread(target=server.serve_forever, daemon=True).start()
root = f'http://127.0.0.1:{server.server_port}/'; API = 'http://127.0.0.1:54331'; SHOTS = os.environ.get('SHOTS'); parts = sys.argv[1:]
want = lambda n: not parts or n in parts
exe = '/opt/pw-browsers/chromium' if Path('/opt/pw-browsers/chromium').exists() else which('google-chrome')
sql = lambda q: subprocess.run(['psql', '-h', '127.0.0.1', '-p', '54330', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-Atc', q], check=True, capture_output=True, text=True).stdout.strip()
CONF = json.dumps({'api': API, 'key': 'local-publishable-key'}); count = [0]; PW = 'correct horse'
def mailbox(p='u'): count[0] += 1; return f'{p}{int(time.time() * 1000):x}{count[0]}@example.com'
def link(to, n=1):
    for _ in range(60):
        l = json.load(urllib.request.urlopen(API + '/mail?to=' + urllib.parse.quote(to)))
        if len(l) >= n: return re.search(r'https?://[^\s"<>]+/verify\?[^\s"<>]+', l[-1]['text'])[0]
        time.sleep(.1)
    raise AssertionError('no mail for ' + to)

class Phone:
    """One device: its own browser profile."""
    def __init__(self, b, w=390, **kw):
        self.w = w; self.ctx = b.new_context(viewport={'width': w, 'height': kw.pop('h', 844)}, is_mobile=w < 700, has_touch=w < 900, device_scale_factor=2 if SHOTS else 1, reduced_motion=kw.pop('motion', 'reduce'), locale='en-GB', timezone_id='Africa/Accra', service_workers=kw.pop('sw', 'block'), accept_downloads=True, **kw)
        self.ctx.add_init_script('window.DQCONF=' + CONF); self.p = self.ctx.new_page(); self.p.set_default_timeout(12000); self.errors = []; self.p.on('pageerror', lambda e: self.errors.append(str(e)))
    def open(self, h=''): self.p.goto(root + (('#/' + h) if h else '')); self.ready(); return self
    def ready(self): self.p.wait_for_function("()=>window.DQ&&!document.getElementById('splash')&&!document.querySelector('.loading')")
    def go(self, h): self.p.evaluate("h=>DQ.nav.go('#/'+h)", h); self.p.wait_for_timeout(250); self.ready()
    def act(self, a, v=None): self.p.locator(f'[data-a="{a}"]' + (f'[data-v="{v}"]' if v is not None else '')).first.click()
    def text(self): return self.p.inner_text('#app')
    def see(self, t, **k): expect(self.p.locator('#app')).to_contain_text(t, **k)
    def get(self, k): return self.p.evaluate('k=>JSON.parse(localStorage.getItem(k))', k)
    def shot(self, n):
        if SHOTS: self.p.wait_for_timeout(200); self.p.screenshot(path=f'{SHOTS}/{n}.png')
    def fits(self): assert self.p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'), ('too wide', self.p.url); small = self.p.evaluate("""()=>[...document.querySelectorAll('#app button,#app a.btn,#app .tile,#app select')].filter(e=>e.offsetParent&&!e.closest('.empty,.backsoon,.crumbs')&&!e.classList.contains('linkbtn')).map(e=>[e.getBoundingClientRect().height,e.getAttribute('data-a')||e.textContent.slice(0,30)]).filter(x=>x[0]<43)"""); assert not small, (self.p.url, small)
    def guest(self, y='hb2', sem=None):
        self.act('acc-guest'); self.act('pickyear', y)
        if sem: self.act('picksem', sem)
        self.p.locator('.mc').first.wait_for()
    def study(self, n=3, right=True): # ten questions in the app's own quiz, n of them answered
        self.go('home'); self.p.evaluate("()=>{const r={coll:'past',...DQ.routeFromKey('hb2/physiology')};return DQ.loadCourseOnce('hb2/physiology',DQ.courseObj(r)).then(()=>{const d=DQ.state().cache['hb2/physiology'];DQ.startWith(DQ.buildAttempt(r,DQ.shuffle(DQ.eligible(d,'')).filter(i=>d.byId[i].type==='sba').slice(0,10),DQ.getSetup(),'Mixed','',{scope:{kind:'topics',sel:[]}}))})}"); self.p.locator('.qstem').wait_for()
        for i in range(n):
            ans = self.p.evaluate("()=>{const a=DQ.state().attempt;return DQ.state().cache[a.courseKey].byId[a.qids[a.idx]].ans}"); self.p.locator('.opt').filter(has=self.p.locator(f'.L:text-is("{ans}")')).first.click(); self.p.wait_for_timeout(80)
            if self.p.locator('[data-a="check"]').count(): self.p.locator('[data-a="check"]').first.click()
            self.p.locator('[data-a="next"]').first.click()
        self.p.locator('[data-a="exit"]').click(); self.p.locator('[data-a="finishnow"]').click(); self.p.locator('[data-a="submitnow"]').click(); self.p.locator('.reshead').wait_for()
    def register(self, name=None, y='hb2'):
        self.mail = mailbox(); self.go('account/new'); self.p.fill('#ac-email', self.mail); self.p.fill('#ac-pass', PW); self.act('acc-up'); self.see('Check your email'); self.p.goto(link(self.mail)); self.ready(); self.p.wait_for_function('()=>DQAccount.signed()')
        if self.p.locator('.years').count(): self.act('pickyear', y); self.p.locator('.mc').first.wait_for()
        if name: self.name(name)
        return self
    def name(self, name): self.user = name + format(int(time.time() * 1000) % 10**7, 'x') + str(count[0]); self.go('account/name'); self.p.fill('#ac-show', name.title()); self.p.fill('#ac-user', self.user); self.act('acc-name'); self.p.wait_for_function('()=>DQAccount.me().username'); self.id = self.p.evaluate('DQPilot.who')
    def login(self, m): self.go('account/in'); self.p.fill('#ac-email', m); self.p.fill('#ac-pass', PW); self.act('acc-in'); self.p.wait_for_function('()=>window.DQAccount&&DQAccount.signed()&&!document.getElementById("splash")'); self.ready(); self.mail = m; return self
    def sync(self): self.p.evaluate('DQAcct.sync()')
    def close(self): assert not self.errors, self.errors; self.ctx.close()
def friends(a, b): sql(f"insert into dq.links (a, b, asker, s) values (least('{a.id}'::uuid, '{b.id}'), greatest('{a.id}'::uuid, '{b.id}'), '{a.id}', 'on')"); [x.p.evaluate('DQAccount.about(true)') for x in (a, b)]
def key(m, n): return sql(f"select ans from dq.items where match = '{m}' and n = {n}")

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
    if want('guest'):
        a = Phone(b); a.p.goto(root); a.ready(); a.p.evaluate("()=>{const s=DQPilot.raw;s.set('dq.year','\"hb1\"');s.set('dq.rec.hb2/physiology','{\"old\":{\"n\":9}}');s.set('dom-completed','[\"x\"]')}"); a.p.reload(); a.ready()
        a.see('Explore as Guest'); a.see('Continue with Email'); assert 'Google' not in a.text(), 'Google shows only when it is set up'; assert not re.search('index number.*required|phone number:|Choose your year', a.text()); a.fits(); a.shot('01-welcome')
        a.act('acc-guest'); a.see('Choose your year'); a.shot('02-class'); a.act('pickyear', 'hb1'); a.see('Which semester'); a.p.reload(); a.ready(); a.guest('hb1', 'sem1'); a.go('settings/account'); a.see('Saved on this device'); a.see('Semester'); a.fits(); a.act('setyear', 'hb2'); a.p.locator('.mc').first.wait_for(); a.go('settings/account'); assert 'Semester' not in a.text()
        a.study(3); a.go('home'); a.see('Keep what you just did'); assert 'daily goal' not in a.text().lower(); a.fits(); a.shot('03-save-offer'); a.act('acc-later'); a.study(2); a.go('home'); assert 'Keep what you just did' not in a.text(), 'offered once'
        for h in ('study', 'qbank', 'flashcards', 'progress', 'profile', 'rewards', 'progress/goals', 'hb2/anatomy/sc'): a.go(h); assert not re.search('sign in to (study|continue)', a.text(), re.I), h
        a.go('arena'); a.see('need an account'); a.fits(); a.go('arena/friends'); a.see('Sign in'); a.p.reload(); a.ready(); assert a.p.evaluate("DQPilot.raw.get('dq.year')+DQPilot.raw.get('dom-completed')") == '"hb1"["x"]', 'the older records are as they were'; a.close(); print('ok guest')
        # the semester question, once
        t = Phone(b); t.ctx.route('**/data/academic.json', lambda r: r.fulfill(json={'terms': [{'id': 'x2', 'kind': 'semester', 'title': 'Second semester', 'semester': 'sem2', 'years': ['hb1'], 'starts': time.strftime('%Y-%m-%d', time.gmtime(time.time() + 86400 * 2))}]})); t.open(); t.guest('hb1', 'sem1'); t.study(1); t.go('home'); t.p.reload(); t.ready(); t.p.wait_for_timeout(300); assert 'has started' not in t.text()
        t.p.clock.install(time=time.time() + 86400 * 3); t.p.reload(); t.see('Second semester has started'); t.act('termsem'); t.p.wait_for_timeout(300); assert t.get('dq.sem.hb1') == 'sem2' and t.p.evaluate('DQP.events().length'); t.p.reload(); t.p.wait_for_timeout(800); assert 'has started' not in t.text(); t.close(); print('ok semester question')
    if want('account'):
        a = Phone(b).open(); a.guest(); a.study(4); xp = a.p.evaluate('DQP.state().xp'); assert xp; a.go('account/new'); a.shot('04-create-account'); a.act('acc-up'); a.see('Type your email'); a.fits(); a.register(); a.see('now in your account'); a.p.wait_for_function('()=>!DQAcct.waiting()'); assert a.p.evaluate('DQP.state().xp') == xp; assert int(sql(f"select xp from dq.people p join auth.users u on u.id = p.id where email = '{a.mail}'")) == xp
        a.go('settings/account'); a.see('Everything is saved'); a.see(a.mail); a.fits(); a.shot('05-account'); b1 = Phone(b).open(); b1.login(a.mail); b1.p.locator('.mc').first.wait_for(); assert b1.p.evaluate('DQP.state().xp') == xp; b1.study(1); b1.p.wait_for_function('()=>!DQAcct.waiting()&&DQAcct.state().state==="ok"', timeout=20000)
        # someone else studies on this phone as a guest, then the owner signs in: asked first
        g = Phone(b).open(); g.guest(); g.study(2); g.login(a.mail); g.see('Is this study yours?'); g.fits(); g.shot('06-is-this-yours'); g.act('acc-nojoin'); g.p.wait_for_timeout(300); n = g.p.evaluate('DQP.events().length'); g.go('settings/account'); g.act('acc-out'); g.shot('07-sign-out'); g.act('acc-outyes'); g.p.wait_for_function('()=>window.DQPilot&&DQPilot.guest'); g.ready(); assert g.p.evaluate('DQP.events().length') < n and 'Your study is in your account' in g.text(); g.close()
        # recovery ends the other sessions; the other phone notices, says so and hides the account's study
        r = Phone(b).open('account/forgot'); r.p.fill('#ac-email', a.mail); r.act('acc-forgot'); r.see('a link is on its way'); r.p.goto(link(a.mail, 2)); r.p.wait_for_function('()=>window.DQAccount&&DQAccount.signed()'); r.see('Choose a new password'); r.p.fill('#ac-pass', 'another long one'); r.act('acc-newpass'); r.p.wait_for_timeout(600); b1.go('settings/account'); b1.act('acc-sync'); b1.p.wait_for_function('()=>window.DQPilot&&DQPilot.guest', timeout=15000); b1.see('You were signed out'); assert b1.p.evaluate('DQP.events().length') == 0; b1.close()
        # deletion
        r.go('account/delete'); r.fits(); r.p.fill('#ac-pass', 'another long one'); r.p.fill('#ac-word', 'delete'); r.act('acc-delete'); r.see('Type DELETE'); r.p.fill('#ac-pass', 'another long one'); r.p.fill('#ac-word', 'DELETE'); r.act('acc-delete'); r.p.wait_for_function('()=>window.DQPilot&&DQPilot.guest'); r.see('Your account was deleted'); assert sql(f"select count(*) from auth.users where email = '{a.mail}'") == '0'; r.close(); a.close(); print('ok account')
    if want('sync'):
        a = Phone(b).open(); a.guest(); a.register(); a.study(1); a.ctx.set_offline(True); a.study(2); a.go('settings/account'); a.see('Saved on this device'); a.ctx.set_offline(False); a.p.wait_for_function('()=>!DQAcct.waiting()&&DQAcct.state().state==="ok"', timeout=20000); b1 = Phone(b).open(); b1.login(a.mail); b1.p.locator('.mc').first.wait_for()
        for x, t in ((a, 'Mine'), (b1, 'Other')): x.ctx.set_offline(True); x.p.evaluate("t=>localStorage.setItem('dq.cards',JSON.stringify({decks:[{id:'d',title:'D',at:1}],cards:{c1:{d:'d',f:t,b:'Back',tick:Date.now()}}}))", t)
        a.ctx.set_offline(False); a.sync(); b1.ctx.set_offline(False); b1.p.wait_for_function('()=>DQAcct.clashes().length===1', timeout=15000); b1.go('home'); b1.see('changed on two devices'); b1.go('account/clash'); b1.see('Mine'); b1.see('Other'); b1.fits(); b1.shot('08-two-versions'); b1.act('acc-keep', 'theirs'); assert b1.get('dq.cards')['cards']['c1']['f'] == 'Mine'; b1.see('Nothing to choose'); b1.close(); a.close(); print('ok sync')
    if want('arena') or want('rooms'):
        a = Phone(b).open(); a.guest(); a.register('ama'); c = Phone(b, 360, color_scheme='dark').open(); c.guest(); c.register('kojo')
    if want('arena'):
        a.go('arena'); a.see('Unranked'); a.see('Ranked play opens when'); a.fits(); a.shot('10-arena'); c.go('arena/friends'); c.p.fill('[data-pf="fq"]', a.user.upper()); c.see('Ama'); c.p.locator('[data-v="ask"]').click(); c.see('Cancel request'); a.p.evaluate('DQAccount.about(true)'); a.go('arena/friends'); a.see('Requests'); a.shot('11-friends'); a.p.locator('[data-v="accept"]').click(); a.see('Challenge'); a.p.locator('[data-v="dare"]').click(); a.see('Within 24 hours'); a.fits(); a.act('ar-set', '5'); a.shot('12-challenge'); a.act('ar-make'); a.see('to accept'); m = a.p.url.split('/')[-1]
        c.p.evaluate('DQAccount.about(true)'); c.p.wait_for_timeout(400); c.go('home'); c.see('challenges you'); c.go('arena/m/' + m); c.see('challenges you'); c.fits(); c.shot('13-invitation'); c.act('ar-op', 'accept'); a.p.locator('.big3').wait_for(); a.shot('14-countdown')
        for i in range(1, 6):
            for x in (a, c): expect(x.p.locator('.arqh')).to_contain_text(f'Question {i} of 5', timeout=15000); expect(x.p.locator('#artime')).to_be_visible()
            k = key(m, i); x1, x2 = a.p.locator('.qstem').inner_text(), c.p.locator('.qstem').inner_text(); assert x1 == x2, (i, x1, x2); a.fits(); bad = next(o for o in 'ABCDE' if o != k)
            if i == 1: a.shot('15-question')
            if i == 3: # the connection drops in the middle and comes back to the same match
                c.ctx.set_offline(True); c.p.locator(f'[data-a="ar-pick"][data-v="{k}"]').click(); expect(c.p.locator('#arlost')).to_be_visible(timeout=8000); c.shot('16-reconnecting'); c.ctx.set_offline(False); c.see('Answer locked', timeout=8000)
            elif i == 4: c.p.reload(); c.ready(); c.p.locator('.opt').first.wait_for(); c.p.locator(f'[data-a="ar-pick"][data-v="{bad}"]').click()
            else: c.p.locator(f'[data-a="ar-pick"][data-v="{bad}"]').click()
            if i == 2: a.see('Your opponent has answered'); a.shot('17-opponent-answered')
            a.p.locator(f'[data-a="ar-pick"][data-v="{k}"]').click(); expect(a.p.locator('.arres')).to_contain_text('Correct'); expect(c.p.locator('.arres')).to_contain_text('Correct' if i == 3 else 'Not this time')
            if i == 2: a.fits(); a.shot('18-answer-shown'); a.act('ar-react', '2'); c.see('Well played')
        a.see('You won', timeout=15000); c.see('You lost', timeout=15000); a.fits(); c.fits(); a.shot('19-results'); c.shot('20-results-dark'); a.p.wait_for_function("()=>DQP.state().xp===2")
        a.act('ar-share', 'match'); a.p.locator('#arcanvas').wait_for(); assert a.p.locator('[data-ar="share"][data-k="who"]').is_checked() is False; a.shot('21-share')
        with a.p.expect_download() as d: a.act('ar-sharesave')
        assert d.value.suggested_filename.endswith('.png'); a.p.locator('.sheet [data-a="closesheet"]').first.click()
        c.p.locator('a', has_text='Review Answers').click(); c.p.locator('.rv').first.wait_for(); assert c.p.locator('.rv').count() == 5; c.fits(); c.shot('22-review'); c.act('ar-f', 'bad'); assert c.p.locator('.rv').count() == 4; c.act('ar-retry'); c.p.locator('.qstem').wait_for(); assert c.p.evaluate('DQ.state().attempt.qids.length') >= 3; c.p.locator('.opt').first.wait_for(); c.go('arena/m/' + m); c.act("ar-rematch")
        a.act('ar-rematch'); a.p.locator('.big3').wait_for(timeout=10000); a.p.locator('.opt').first.wait_for(timeout=10000); a.p.go_back(); a.see('Leave this match?'); a.act('ar-exityes'); a.p.locator('.arq').wait_for(state='detached'); c.see('You won', timeout=25000); a.go('arena'); a.see('Recent matches'); a.shot('23-arena-after')
        # Quick Match: the wait, the other ways, then a real pairing
        a.go('arena/quick'); a.fits(); a.shot('24-quick'); a.act('ar-find'); a.see('Finding an opponent'); sql("update dq.queue set since = now() - interval '25 seconds'"); a.see('Nobody yet', timeout=8000); a.see('Timed practice alone'); a.fits(); a.shot('25-nobody-yet'); a.act('ar-keep'); c.go('arena/quick'); sql("update dq.players set at = at - interval '4 hours'"); c.act('ar-find'); a.p.locator('.opt').first.wait_for(timeout=15000); c.p.locator('.opt').first.wait_for(timeout=15000); a.act('ar-exit'); a.act('ar-exityes'); c.see('You won', timeout=25000)
        # in your own time
        a.go('arena/new/' + c.id); a.act('ar-set', '0'); a.act('ar-set', '5'); a.act('ar-make'); a.see('Play when you are ready'); a.fits(); m = a.p.url.split('/')[-1]; a.act('ar-op', 'begin')
        for i in range(1, 6): expect(a.p.locator('.arqh')).to_contain_text(f'Question {i} of 5'); a.p.locator(f'[data-a="ar-pick"][data-v="{key(m, i)}"]').click()
        a.see('Your turn is done'); a.shot('26-own-time'); a.close(); c.go('arena/m/' + m); c.act('ar-op', 'accept'); c.see('Play when you are ready'); c.act('ar-op', 'begin')
        for i in range(1, 6): expect(c.p.locator('.arqh')).to_contain_text(f'Question {i} of 5'); c.p.locator('[data-a="ar-pick"][data-v=""]').click()
        c.see('You lost'); c.close(); print('ok arena')
    if want('rooms'):
        if want('arena'): a = Phone(b).open(); a.guest(); a.register('host'); c = Phone(b).open(); c.guest(); c.register('guest')
        w = Phone(b, 1280, h=800).open(); w.guest(); w.register('wide'); a.go('arena/new'); a.fits(); a.act('ar-set', '5'); a.shot('30-new-room'); a.act('ar-make'); a.see('Room code'); a.p.locator('.qr').wait_for(); a.fits(); a.shot('31-room'); code = a.p.locator('.arcodebox>b').inner_text().replace(' ', ''); m = a.p.url.split('/')[-1]
        c.go('arena/join'); c.p.fill('#arcode', '000000'); c.p.keyboard.press('Enter'); c.see('No open room'); c.fits(); c.p.fill('#arcode', code); c.p.keyboard.press('Enter'); c.see('Waiting for the host'); w.p.goto(root + '#/arena/join/' + code); w.see('Waiting for the host'); a.see('3 players', timeout=8000); a.act('ar-op', 'start')
        for i in range(1, 6):
            for x in (a, c, w): expect(x.p.locator('.arqh')).to_contain_text(f'Question {i} of 5', timeout=15000)
            for x in (a, c, w): x.p.locator(f'[data-a="ar-pick"][data-v="{key(m, i)}"]').click()
            if i == 1: a.see('Pause after this'); a.act('ar-op', 'pause'); c.see('Paused by the host', timeout=12000); a.see('Next question', timeout=12000); w.shot('32-room-wide'); a.act('ar-op', 'resume')
        a.see('Export results', timeout=15000); a.shot('33-room-results')
        with a.p.expect_download() as d: a.act('ar-export')
        t = Path(d.value.path()).read_text('utf-8-sig'); assert t.splitlines()[0] == 'place,name,username,points,right,questions' and len(t.splitlines()) == 4; [x.close() for x in (a, c, w)]; print('ok rooms')
    if want('ranked'): # approved questions that are not in the app exist only in this database, and only for this test
        sql("insert into dq.bank select 'ui-ranked-' || i, 'hb2', 'hb2/test', 't1', 'Test course', 'Topic', 'recall', 1, 'Ranked test question ' || i, '[{\"k\":\"A\",\"t\":\"one\"},{\"k\":\"B\",\"t\":\"two\"},{\"k\":\"C\",\"t\":\"three\"}]', 'B', 'Because', false, false, true, false from generate_series(1, 24) i on conflict do nothing")
        try:
            a = Phone(b, 320, h=640).open(); a.guest(); a.register('rana'); c = Phone(b).open(); c.guest(); c.register('rob'); a.go('arena'); a.see('5 placement matches'); a.go('arena/quick'); a.p.select_option('#arcourse', 'hb2/test'); a.act('ar-set', '1'); a.see('costs 25 points'); a.fits(); a.shot('27-ranked'); a.act('ar-find'); c.go('arena/quick'); c.p.select_option('#arcourse', 'hb2/test'); c.act('ar-set', '1'); c.act('ar-find'); a.p.locator('.opt').first.wait_for(timeout=20000)
            for i in range(1, 11):
                m = a.p.url.split('/')[-1]; good = key(m, i)
                for x, k in ((a, good), (c, 'B' if good == 'A' else 'A')): expect(x.p.locator('.arqh')).to_contain_text(f'Question {i} of 10', timeout=15000); x.p.locator(f'[data-a="ar-pick"][data-v="{k}"]').click()
                if i == 1: expect(c.p.locator('.arres')).to_contain_text('−25'); a.fits(); a.shot('28-small-phone')
            a.see('Your rank shows after five', timeout=15000); a.see('Flawless'); a.shot('29-placement'); a.go('arena'); a.see('4 placement matches'); a.close(); c.close(); print('ok ranked')
        finally: sql("delete from dq.bank where id like 'ui-ranked-%'")
    if want('sets'):
        a = Phone(b).open(); a.guest(); a.register('writer'); a.go('arena/sets'); a.fits(); f = Path('/tmp/dq-set.csv'); H = 'question,option_a,option_b,option_c,option_d,correct_letter,explanation,type\n'
        def give(t, raw=False): f.write_bytes(t if raw else t.encode()); a.go('arena/sets'); a.p.set_input_files('#arcsv', str(f)); a.p.wait_for_timeout(300)
        give(H.replace('correct_letter', 'letter') + 'x\n'); a.see('Missing: correct_letter'); give('caf\xe9'.encode('latin-1'), True); a.see('CSV UTF-8'); give(H + '"open,1,2,3,4,A,,recall\n'); a.see('never closed'); give(''); a.see('empty')
        give(H + '"Which, of ""these"", is first?",one,two,,,A,"Line one\nline two",recall\nWhat is two?,1,2,3,4,E,,recall\nWhat is two?,1,1,3,4,A,,recall\n=1+1 <b>x</b>,1,2,3,4,B,,odd\nGood one?,1,2,3,4,B,,clinical\nSix?,5,6,7,8,B,,calculation\n'); a.see('3 questions to put right'); a.see('Line 4: The correct letter'); a.see('Two choices are the same'); a.see('Unknown type'); assert a.p.locator('.arqrow b:has(b)').count() == 0, 'text, not page code'; a.fits(); a.shot('40-import-errors'); assert a.p.locator('[data-a="ar-saveset"]').is_disabled()
        a.act('ar-edit', '1'); a.p.check('[data-ar="ans"][value="B"]'); a.shot('41-edit-question'); a.act('ar-edit', '-1'); a.act('ar-edit', '2'); a.act('ar-delq', '2'); a.act('ar-edit', '2'); a.p.select_option('#arq2', 'recall'); a.act('ar-edit', '-1'); a.act('ar-saveset'); a.see('Private', timeout=8000)
        with a.p.expect_download() as d: a.act('ar-csvout')
        t = Path(d.value.path()).read_text('utf-8-sig'); assert "'=1+1 <b>x</b>" in t and '"Which, of ""these"", is first?"' in t; a.act('ar-sendset'); a.see('Send for review?'); a.act('ar-consent'); a.p.locator('.sheet').wait_for(state='detached'); a.p.wait_for_timeout(300); a.go('arena/sets'); a.see('With a reviewer'); a.p.locator('.tile', has_text='dq-set').click(); a.p.wait_for_timeout(500); a.act('ar-play'); a.see('My Questions'); a.act('ar-make'); a.see('Room code'); a.close(); print('ok sets')
    b.close(); print('online ok')
