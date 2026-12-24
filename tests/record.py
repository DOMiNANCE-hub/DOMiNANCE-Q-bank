"""My Progress, Rewind and its picture, the report, Rewards, Profile, badges, Friends, Settings and the bell, in a browser.
Run from the repository root: python3 tests/record.py [widths] [part names]. The rules themselves are in tests/record.test.cjs."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
import base64, functools, json, os, re, struct, sys, zlib
from playwright.sync_api import sync_playwright, expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
class Server(ThreadingHTTPServer):
    def handle_error(self, *_): pass
server = Server(('127.0.0.1', 0), functools.partial(Quiet, directory='.')); Thread(target=server.serve_forever, daemon=True).start()
ROOT, SHOTS = f'http://127.0.0.1:{server.server_port}/', os.environ.get('SHOTS')
SECRET = {'full': 'Hidden Fullname', 'inst': 'Hidden Institute', 'prog': 'Hidden Programme', 'show': 'Ama Test', 'user': 'ama_test', 'av': 'sunrise', 'pins': [], 'hide': {}}

# Thirty days of made-up study on real questions of the class: mostly right in one topic, mostly wrong in another.
SEED = """async me=>{const s=(k,v)=>localStorage.setItem(k,JSON.stringify(v)),P=DQP,F=P.FLAGS,now=Date.now(),D=864e5;s('dq.year','hb2');s('dq.name','Ama');s('dq.installDismissed',true);s('dq.me',me);s('dq.pg',Object.assign(P.meta(),{at:now-40*D}));
 const j=(await (await fetch('data/physiology/cvs-curated.json')).json()).questions,by={};for(const q of j){const t=q.topicId||q.topic;(by[t]||(by[t]=[])).push(q.id)}const [good,bad]=Object.keys(by).filter(t=>by[t].length>=8).slice(0,2),ev=[];
 for(let d=30;d>=0;d--){if(d==9)continue;[good,bad].forEach((t,n)=>by[t].slice(0,8).forEach((q,k)=>ev.push({k:'a',ses:'s'+n+'-'+d,q,ck:'hb2/physiology',tp:t,md:'go',t:now-d*D-6e6+n*9e5+k*3e4,secs:20,out:n?+(k%4==0):+(k!=d%8)})));for(let k=0;k<6;k++)ev.push({k:'c',ses:'c'+d,q:'card'+(d*7+k)%50,n:k+1,md:'review',t:now-d*D-3e6+k*9e3,secs:8,out:3,fl:F.SCHED})}
 ev.push({k:'s',ses:'p1',q:'st1',ck:'hb2/anatomy',md:'px',t:now-4*D,x:[3,3,3]},{k:'g',ses:'g1',q:'l1',ck:'hb1.sem1/gsl-1',md:'go',t:now-4*D,x:[5,5]},{k:'m',ses:'m1',q:'sim1',ck:'hb2/physiology',md:'qb',t:now-3*D,x:[34,40,40,40]});localStorage.removeItem('dq.rewind');
 P.record(ev);const told={};P.achievements().forEach(a=>{if(a.at)told[a.id]=a.at});s('dq.lvl',{level:P.level(P.state().xp).level,at:now,told});return [good,bad]}"""

def text_of_pdf(b):
    assert b.startswith(b'%PDF-1.4') and b.rstrip().endswith(b'%%EOF')
    at = int(re.search(rb'startxref\s+(\d+)', b)[1]); assert b[at:at + 4] == b'xref'
    rows = re.findall(rb'(\d{10}) 00000 n ', b[at:]); assert rows and all(b[int(o):].startswith(b'%d 0 obj' % (i + 1)) for i, o in enumerate(rows))
    for m in re.finditer(rb'<</Length (\d+)>>stream\n', b): assert b[m.end() + int(m[1]):].startswith(b'\nendstream')
    return ' '.join(re.sub(rb'\\([\\()])', rb'\1', t).decode('cp1252') for t in re.findall(rb'\(((?:\\.|[^\\()])*)\) Tj', b))

class T:
    def __init__(self, b, w, **o):
        self.w, self.ctx = w, b.new_context(viewport={'width': w, 'height': 844}, is_mobile=w < 700, has_touch=w < 900, reduced_motion='reduce', locale='en-GB', timezone_id='Africa/Accra', accept_downloads=True, **o); self.ctx.add_init_script(path='pilot.js')  # the app keeps its records in a space of its own (pilot.js); so do these tests
        p = self.p = self.ctx.new_page(); p.set_default_timeout(9000); self.errors, self.sent = [], []
        p.on('pageerror', lambda e: self.errors.append(str(e))); p.on('request', lambda r: self.sent.append(r.url) if r.method not in ('GET', 'HEAD') or '/api/' in r.url else None)
        p.goto(ROOT + 'credits.html'); p.evaluate("()=>localStorage.setItem('dq.year','\"hb2\"')"); p.goto(ROOT); p.locator('.mc').first.wait_for(); self.topics = p.evaluate(SEED, SECRET); p.reload(); p.locator('.mc').first.wait_for()
    get = lambda s, k: s.p.evaluate('k=>JSON.parse(localStorage.getItem(k))', k)
    def go(s, h, title=None):
        s.p.goto(ROOT + '#/' + h)
        if title: expect(s.p.locator('h1').first).to_contain_text(title)
        s.p.wait_for_timeout(150); s.fits(h)
    def fits(s, name):
        assert s.p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'), (s.w, name, 'wider than the screen')
        if SHOTS: s.p.screenshot(path=f'{SHOTS}/rec-{re.sub("[^a-z0-9]+", "-", name.lower())}-{s.w}.png')
    def names(s, where='#app'): # every control can be named by a screen reader
        bad = s.p.evaluate("w=>[...document.querySelectorAll(w+' button,'+w+' a[href],'+w+' input,'+w+' select')].filter(e=>e.offsetParent&&!((e.getAttribute('aria-label')||e.textContent||'').trim()||e.labels&&e.labels.length)).map(e=>e.outerHTML.slice(0,120))", where); assert not bad, bad
    def end(s): assert not s.errors and not s.sent, (s.errors, s.sent); s.ctx.close()

def progress(t):
    p = t.p
    for h in ('progress', 'progress/calendar', 'progress/charts', 'progress/records', 'progress/goals', 'progress/rewind', 'progress/report'): t.go(h); assert len(p.inner_text('#app')) > 120, h; t.names()
    # the same numbers everywhere: the day page, the statistics and the list of events
    n = p.evaluate("()=>{const d=DQ.dayOf(Date.now()),s=DQP.stats(d,d);return [s.n,s.ok,DQP.events().filter(e=>e.k==='a'&&e.day===d).length]}"); assert n[0] == n[2] == 16, n
    # opening a page twice and reloading adds nothing
    before = p.evaluate("()=>[DQP.state().xp,DQP.events().length]"); p.reload(); p.wait_for_timeout(400); assert p.evaluate("()=>[DQP.state().xp,DQP.events().length]") == before
    # a daily goal: set, kept after a reload, and none is forced on anyone
    t.go('progress/goals'); assert not (t.get('dq.goals') or {}).get('on')
    p.evaluate("()=>localStorage.setItem('dq.goals',JSON.stringify({on:1,q:20,c:0,m:0,days:[0,1,2,3,4,5,6],rem:1,at:Date.now()}))"); p.reload(); p.wait_for_timeout(300); t.go('progress'); expect(p.locator('#app')).to_contain_text('16')

def rewind(t):
    p = t.p; t.go('progress/rewind', 'Rewind'); l = p.locator('a.tile[href*="/rewind/"]'); assert l.count() >= 3; l.first.click(); p.locator('.rwslide').wait_for()
    n = int(p.locator('.rwtop p span').inner_text().split(' of ')[1]); assert 4 <= n <= 7, n
    for i in range(n - 1): t.fits(f'rewind {i}'); p.locator('[data-a=pgslide][data-v="1"]').click()
    expect(p.locator('.rwtop p span')).to_have_text(f'{n} of {n}')
    # a subject that does not load leaves the recap for later instead of keeping one without it
    q = t.ctx.new_page(); q.add_init_script("(()=>{const f=window.fetch;window.fetch=(u,o)=>/data.physiology/.test(String(u&&u.url||u))?Promise.reject(Error('off')):f(u,o)})()"); q.goto(ROOT + 'credits.html'); kept = q.evaluate("()=>{const v=localStorage.getItem('dq.rewind');localStorage.removeItem('dq.rewind');return v}"); q.goto(ROOT + '#/progress/rewind'); expect(q.locator('h1')).to_contain_text('Rewind'); q.wait_for_timeout(300); assert not (q.evaluate("()=>JSON.parse(localStorage.getItem('dq.rewind')||'{}').list") or []); q.evaluate("v=>localStorage.setItem('dq.rewind',v)", kept); q.close()
    # weak topics are only for the student and say so
    p.locator('[data-a=pgshare]').click(); p.wait_for_function("()=>{const c=document.getElementById('pgcanvas');return c&&c.dataset.ready}"); t.fits('rewind picture'); t.names('.sheet')
    drawn = ' '.join(p.evaluate('()=>DQRecap.texts()')); weak = p.evaluate("()=>[].concat(...DQRecap.box().list.map(x=>x.d.weak.map(w=>w.t)))"); assert weak
    for x in ['Ama', '%', 'Working on', 'Strongest'] + weak + [SECRET[k] for k in ('full', 'inst', 'prog', 'user')]: assert x not in drawn, x
    off = {k: not p.locator(f'[data-pg=sh][data-k={k}]').is_checked() for k in ('name', 'acc', 'weak', 'good')}; assert all(off.values()), off
    with p.expect_download() as d: p.locator('[data-a=pgsave]').first.click()
    b = Path(d.value.path()).read_bytes(); assert b[:8] == b'\x89PNG\r\n\x1a\n' and struct.unpack('>II', b[16:24]) == (1080, 1920) and 'ama' not in d.value.suggested_filename.lower()
    p.locator('[data-pg=sh][data-k=name]').check(); p.wait_for_function("()=>DQRecap.texts().includes('Ama')")
    # sharing: closing the phone's own sheet says nothing, a failure offers the download, a browser without it only offers the download
    p.evaluate("()=>{window.__s=[];navigator.canShare=()=>true;navigator.share=async x=>{__s.push([Object.keys(x).join(),x.files[0].type]);const e=new Error('x');e.name=window.__e;throw e};window.__e='AbortError'}"); p.keyboard.press('Escape'); p.locator('.sheet').wait_for(state='detached'); p.locator('[data-a=pgshare]').click()
    p.locator('[data-a=pgsend]').click(); p.wait_for_function('()=>__s.length===1'); p.wait_for_timeout(200); expect(p.locator('.sheet .inline-err')).to_have_count(0); assert p.evaluate('()=>__s[0]') == ['files', 'image/png']
    p.evaluate("()=>{window.__e='NotAllowedError'}"); p.locator('[data-a=pgsend]').click(); expect(p.locator('.sheet .inline-err')).to_contain_text('download')

def report(t):
    p = t.p; t.go('progress/report', 'Progress report')
    def make():
        with p.expect_download() as d: p.locator('[data-a=pgreport]').click()
        assert d.value.suggested_filename.endswith('.pdf'); return text_of_pdf(Path(d.value.path()).read_bytes())
    s = make(); n = p.evaluate("()=>{const d=DQ.dayOf(Date.now()),[a,b]=DQP.span('month',d,null),s=DQP.stats(a,b);return s.n+' answered, '+s.ok+' right'}"); assert n in s, (n, s[:600])
    assert 'Private study record' in s and 'does not predict' in s and 'Page 1 of' in s
    for k in ('full', 'inst', 'prog', 'user'): assert SECRET[k] not in s, k
    assert ' Ama ' in s; p.locator('[data-pg=rn], [data-pg=noname], .check input, .swrow input').first.click(); assert ' Ama ' not in make()

def rewards(t):
    p = t.p; t.go('rewards'); t.names(); t.go('rewards/achievements'); won = p.evaluate("()=>DQP.achievements().filter(a=>a.at).map(a=>a.id)"); assert len(won) >= 4, won
    # nothing says what a hidden achievement is
    hidden = p.evaluate("()=>DQP.achievements().filter(a=>!a.at&&a.h).map(a=>a.name)"); assert all(x not in p.inner_text('#app') for x in hidden)
    for i, a in enumerate(won[:4]):
        p.locator(f'[data-a=rwach][data-v="{a}"]').first.click(); p.locator('.sheet [data-a=rwpin]').click()
        if i == 3: expect(p.locator('.sheet .inline-err')).to_contain_text('three')
        else: p.wait_for_function(f"()=>JSON.parse(localStorage.getItem('dq.me')).pins.length==={i + 1}")
        p.keyboard.press('Escape'); p.locator('.sheet').wait_for(state='detached')
    assert t.get('dq.me')['pins'] == won[:3]; t.go('rewards/agents'); t.names()
    # a pin that was not earned, written by hand, is not shown
    assert p.evaluate("()=>new Promise(ok=>DQ.script('profile.js',()=>window.DQProfile).then(()=>{const m=Object.assign({},DQProfile.me(),{pins:['nope','arena-1'],title:'nope'});const c=DQProfile.card(m);ok([c.pins.length,c.title||''])}))") == [0, '']

def profile(t):
    p = t.p
    for h in ('profile', 'profile/edit', 'profile/arena', 'arena/friends'): t.go(h); t.names()
    expect(p.locator('#app')).to_contain_text('Friends open with accounts'); assert p.locator('.friend').count() == 0
    # the public card holds only the listed fields
    c = p.evaluate("()=>DQProfile.card(Object.assign(DQProfile.me(),{weak:'x',goals:1}))"); assert set(c) <= {'name', 'username', 'avatar', 'level', 'xp', 'league', 'rating', 'matches', 'badge', 'title', 'pins', 'streak'}; assert not re.search('Hidden|weak|goal|accura', json.dumps(c)); assert 'streak' not in c and 'badge' not in c
    t.go('profile/arena'); s = p.inner_text('#app'); assert 'Ama Test' in s and 'Hidden' not in s
    p.locator('[data-pf=hide][data-k=level]').click(); assert 'level' not in p.evaluate('()=>DQProfile.card()'); p.reload(); p.locator('.pubcard').wait_for(); assert not p.locator('[data-pf=hide][data-k=level]').is_checked()
    # badges: only a signed record from the server, never one written on the phone
    b = p.evaluate("""()=>{const B=DQProfile.badges,g=(o)=>Object.assign({badge:'pioneer',at:1,sig:'s'},o),n=l=>B(l,1000).length;return [n([g()]),n([g({sig:''})]),n([g({revoked:1})]),n([g({until:999})]),n([g({until:1001})]),n([g({badge:'king'})]),n([g(),g()]),n(null)]}"""); assert b == [1, 0, 0, 0, 1, 0, 1, 0], b
    p.evaluate("()=>localStorage.setItem('dq.me',JSON.stringify(Object.assign(DQProfile.me(),{badge:'founder',grants:[{badge:'founder',sig:'x',at:1}]})))"); t.go('profile'); assert p.locator('.badgechip').count() == 0
    # a photo keeps only its pixels; a file that is not a picture leaves the old one
    t.go('profile/edit'); raw = p.evaluate("()=>{const c=document.createElement('canvas');c.width=600;c.height=400;const x=c.getContext('2d');x.fillStyle='#c33';x.fillRect(0,0,600,400);return c.toDataURL('image/jpeg').split(',')[1]}"); j = base64.b64decode(raw); tag = b'Exif\0\0GPS-PLACE-HERE'; j = j[:2] + b'\xff\xe1' + struct.pack('>H', len(tag) + 2) + tag + j[2:]
    f = p.locator('input[type=file]').first; f.set_input_files({'name': 'me.jpg', 'mimeType': 'image/jpeg', 'buffer': j}); p.wait_for_function("()=>localStorage.getItem('dq.photo')"); ph = t.get('dq.photo'); assert b'GPS' not in base64.b64decode(ph.split(',')[1]) and len(ph) < 60000
    p.locator('input[type=file]').first.set_input_files({'name': 'x.jpg', 'mimeType': 'image/jpeg', 'buffer': b'not a picture'}); expect(p.locator('#app')).to_contain_text('could not be read'); assert t.get('dq.photo') == ph
    # a username is only a wish
    p.locator('#pf-user').fill('no'); p.locator('#pf-user').blur(); p.wait_for_timeout(200); assert t.get('dq.me')['user'] != 'no'; expect(p.locator('#pfn-user')).to_contain_text('someone else may take it first')
    # the friends rules, the same ones the server will use
    r = p.evaluate("""async()=>{await DQ.script('friends.js',()=>window.DQFriends);const st={people:{a:{name:'A',username:'a_a'},b:{name:'B',username:'b_b'},c:{name:'C',username:'c_c'}}},R=DQFriends.rules(st,()=>1);
     return [R.ask('a','b').ok,R.ask('a','b').err,Object.keys(st.links).length,R.ask('b','a').ok,R.ask('a','b').err,R.status('a','b'),R.dare('a','b').ok,R.dare('a','b').err,R.dare('a','c').err,R.block('b','a').ok,R.search('a','b_b').length,R.search('b','a_a').length,R.ask('a','b').err,st.dares.length,R.friends('a').length,R.ask('a','a').err,R.unblock('b','a').ok,R.search('a','b_b').length]}""")
    assert r == ['sent', 'You already asked', 1, 'friend', 'You are already friends', 'friend', 'sent', 'You already challenged them', 'You can challenge friends only', 'blocked', 0, 0, 'This person could not be found', 0, 0, 'That is you', 'none', 1], r

def settings(t):
    p = t.p; t.go('settings', 'Settings'); t.names(); p.locator('input[type=search]').fill('quiet'); expect(p.locator('#app')).to_contain_text('Notifications'); p.locator('input[type=search]').fill('zzzz'); p.wait_for_timeout(100); t.fits('settings nothing found')
    for h in ('account', 'appearance', 'study', 'goals', 'notifications', 'storage', 'privacy', 'help', 'new'): t.go('settings/' + h); t.names()
    # refusing permission leaves the reminder off and says why
    p.evaluate("()=>{Object.defineProperty(Notification,'permission',{get:()=>'denied',configurable:true})}"); p.evaluate("()=>{location.hash='#/settings/notifications'}"); p.locator('[data-pf=rem][data-k=on]').click(); p.wait_for_timeout(300); assert not (t.get('dq.remind') or {}).get('on'); expect(p.locator('#app')).to_contain_text('blocked')

def bell(t):
    p = t.p; t.go('progress/rewind'); t.go('home'); ids = lambda: p.evaluate("()=>DQ.script('profile.js',()=>window.DQProfile).then(()=>DQProfile.list(DQ.yearById('hb2')).map(x=>[x.id,!!x.unread]))"); a = ids(); assert a and len({x[0] for x in a}) == len(a), a
    p.locator('[data-a=bell], [data-v=bell], .bell').first.click(); p.locator('.notes').wait_for(); t.fits('bell'); t.names('.sheet'); first = p.locator('[data-a=pfgone]').first.get_attribute('data-id'); p.locator('[data-a=pfgone]').first.click(); p.wait_for_timeout(200); assert first not in [x[0] for x in ids()]
    p.locator('[data-a=pfread]').click(); p.wait_for_timeout(200); assert not any(x[1] for x in ids()); p.reload(); p.locator('.mc').first.wait_for(); b = ids(); assert first not in [x[0] for x in b] and not any(x[1] for x in b) and len(b) == len(a) - 1, (a, b)
    # a group turned off is silent, and comes back as it was
    p.evaluate("()=>localStorage.setItem('dq.noteset',JSON.stringify({off:{mile:1}}))"); assert not any(x[0][:3] in ('ach', 'lvl') for x in ids())

def offline(t):
    p = t.p; t.go('progress'); p.wait_for_function("()=>navigator.serviceWorker&&navigator.serviceWorker.controller", timeout=30000); p.reload(); p.wait_for_timeout(2500); t.go('progress/charts'); xp = p.evaluate('()=>DQP.state().xp'); t.ctx.set_offline(True)
    for h in ('progress', 'progress/rewind', 'rewards', 'rewards/achievements', 'profile', 'profile/edit', 'settings/notifications', 'arena/friends'): p.goto(ROOT + '#/' + h); p.reload(); p.wait_for_function("()=>document.querySelector('#app h1')&&!document.querySelector('#app .spin')"); assert 'could not load' not in p.inner_text('#app'), h
    # work done without a connection is kept, and coming back twice adds nothing
    p.evaluate("()=>DQP.record([{k:'a',ses:'off',q:'off-1',ck:'hb2/physiology',tp:'x',md:'go',out:1,secs:9}])"); now = p.evaluate('()=>DQP.state().xp'); assert now == xp + 3, (xp, now)
    for _ in range(2): t.ctx.set_offline(False); p.evaluate("()=>dispatchEvent(new Event('online'))"); p.wait_for_timeout(200); t.ctx.set_offline(True); p.wait_for_timeout(100)
    t.ctx.set_offline(False); p.reload(); p.wait_for_timeout(500); assert p.evaluate('()=>DQP.state().xp') == now

PARTS = [progress, rewind, report, rewards, profile, settings, bell, offline]
if __name__ == '__main__':
    widths = [int(a) for a in sys.argv[1:] if a.isdigit()] or [320, 390, 820, 1280]; only = [a for a in sys.argv[1:] if not a.isdigit()]; bad = 0
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path='/opt/pw-browsers/chromium' if Path('/opt/pw-browsers/chromium').exists() else None)
        for w in widths:
            for f in PARTS:
                if only and f.__name__ not in only: continue
                t = T(b, w)
                try: f(t); t.end(); print('ok  ', w, f.__name__, flush=True)
                except Exception as e:
                    bad += 1; tb = e.__traceback__; ln = 0
                    while tb: ln = tb.tb_lineno if tb.tb_frame.f_code.co_filename == __file__ else ln; tb = tb.tb_next
                    print('FAIL', w, f.__name__, 'line', ln, re.sub(r'\s+', ' ', str(e))[:300], flush=True)
    sys.exit(bad > 0)
