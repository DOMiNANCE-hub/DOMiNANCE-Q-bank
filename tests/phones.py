"""Real browsers on the real local service: shared by online.py, admin.py and alerts.py."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from shutil import which
import json, os, re, subprocess, sys, time, urllib.request, urllib.parse
from playwright.sync_api import sync_playwright, expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
    def translate_path(self, path): # READER: a built copy of the Breakdowns repository, shown where the app expects it
        r = os.environ.get('READER'); return str(Path(r) / super().translate_path(path[11:] or '/')[len(os.getcwd()):].lstrip('/')) if r and path.startswith('/breakdowns/') else super().translate_path(path)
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
