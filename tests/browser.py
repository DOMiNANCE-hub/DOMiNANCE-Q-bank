"""Run from repository root with Python Playwright and Chromium installed."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from shutil import which
import re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

class Quiet(SimpleHTTPRequestHandler):
    version = ''

    def do_GET(self):
        if self.path == '/sw.js':
            data = Path('sw.js').read_text()
            if self.version:
                data = re.sub(r"(const CACHE = ')([^']+)'", lambda m: m.group(1) + m.group(2) + '-' + self.version + "'", data, count=1)
            body = data.encode()
            self.send_response(200)
            self.send_header('Content-Type','text/javascript')
            self.send_header('Content-Length',str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        else:
            super().do_GET()

    def log_message(self, *_):
        pass

server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/#/'
sc = url + 'hb2/anatomy/sc/'

def check(browser, width):
    ctx = browser.new_context(viewport={'width':width,'height':812},
                              is_mobile=width<500, has_touch=width<500,
                              device_scale_factor=3 if width<500 else 1)
    p = ctx.new_page()
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.set_default_timeout(5000)
    def sel(css):
        return p.locator(css).first
    def action(name):
        sel('[data-a="'+name+'"]').click()
    def fits():
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), p.url
    def saved():
        return p.evaluate("JSON.parse(localStorage.getItem('dq.sc.run'))")
    def reset():
        p.evaluate('localStorage.clear()')
        p.goto('about:blank')
    p.goto(sc+'mcq')
    p.wait_for_function('!!navigator.serviceWorker.controller')
    sel('.scdrills summary').click()
    fits()
    sel('[data-f=mqrecall][data-v=yes]').click()
    sel('[data-f=mqminutes][data-v="5"]').click()
    sel('[data-drill=locate]').click()
    expect(sel('#scquick')).to_be_visible()
    expect(sel('[data-a=scpick]')).to_have_count(0)
    p.keyboard.press('a')
    assert not saved()['typed']
    p.keyboard.press('Enter')
    expect(sel('[data-a=scpick]')).to_be_visible()
    fits()
    lettered = p.locator('.scstage .mpin text').all_text_contents()
    assert len(lettered) in [2,3,4]
    p.keyboard.press('z')
    sel('[data-z="+"]').click()
    zoom = sel('.zlv').inner_text()
    p.keyboard.press('Escape')
    action('sczoom')
    expect(sel('.zlv')).to_have_text(zoom)
    p.keyboard.press('Escape')
    p.keyboard.press('a')
    expect(sel('.mqfb')).to_be_visible()
    assert len(saved()['typed']) == 1
    assert p.evaluate("Object.values(JSON.parse(localStorage['dq.sc.structures.v1']))[0].attempts")==1
    action('scmqflag')
    action('scmqnext')
    p.reload()
    expect(sel('.pos')).to_contain_text('2 of')
    assert saved()['flags']['0']
    action('scmqprev')
    expect(sel('.mqfb')).to_be_visible()
    assert p.locator('.scstage .mpin text').all_text_contents()==lettered
    action('screport')
    action('scrsend')
    expect(sel('.inline-err')).to_be_visible()
    action('screason')
    p.route('**/api/report',lambda route: route.fulfill(status=503,body='{}'))
    action('scrsend')
    expect(sel('.inline-err')).to_contain_text('later')
    p.route('**/api/report',lambda route: route.fulfill(json={'ok':True}))
    action('scrsend')
    expect(sel('.screpov')).to_have_count(0)
    action('scexit')
    action('scend')
    expect(sel('.scresult')).to_contain_text('of 1 correct')
    action('scretry')
    expect(sel('[data-a=scoptions]')).to_be_visible()
    assert not saved()['typed']
    print(width,'recall, reverse, timed score, zoom, restore, reports, retry')
    reset()
    p.goto(sc+'mcq')
    sel('.scdrills summary').click()
    sel('[data-drill=compare]').click()
    expect(sel('.mlist')).to_be_visible()
    assert p.locator('.scstage .mpin').count()>=3
    action('scpick')
    action('scmqnext')
    action('scexit')
    action('scend')
    action('scmqretry')
    expect(sel('.mqrun')).to_be_visible()
    assert saved()['only'] and not saved()['typed']
    print(width,'comparison and partial retry')
    reset()
    p.goto(sc+'gross/set/gset-1')
    action('scmore')
    sel('[data-f=answer][data-v=type]').click()
    action('scstart')
    sel('.scin').fill('draft answer')
    p.reload()
    expect(sel('.scin')).to_have_value('draft answer')
    action('screveal')
    expect(sel('.mine')).to_contain_text('draft answer')
    # typed stations are marked by the app: no rating buttons, a wrong answer is rated for the student
    assert p.locator('[data-a=scrate]').count()==0
    expect(sel('.ratebox.marked')).to_contain_text('Marked: 0 of')
    action('scnext')
    expect(sel('.pos')).to_contain_text('2 of')
    assert saved()['requeued']
    assert p.evaluate("Object.keys(JSON.parse(localStorage['dq.sc.deck'])).length")==1
    action('scexit')
    action('scleave')
    action('scresume')
    expect(sel('.pos')).to_contain_text('2 of')
    fits()
    print(width,'typing, reload, spaced repetition, resume')
    reset()
    p.goto(sc+'gross/set/gset-1')
    sel('[data-f=mode][data-v=exam]').click()
    action('scstart')
    expect(sel('#sctime')).to_be_visible()
    assert not p.locator('[data-a=scprev],[data-a=screveal],.sca').count()
    p.evaluate("""let r=JSON.parse(localStorage['dq.sc.run']); r.deadline=Date.now()-121000;
        localStorage['dq.sc.run']=JSON.stringify(r)""")
    p.reload()
    expect(sel('.pos')).to_contain_text('3 of')
    action('scexit')
    action('scend')
    expect(sel('.pos')).to_contain_text('Review')
    expect(sel('.sca')).to_be_visible()
    print(width,'exam wall clock, forward-only, delayed feedback')
    reset()
    p.goto(sc[:-1])
    expect(sel('.hb2mode').first).to_be_visible()
    assert not p.locator('a[href$="/sc/mock"]').count()  # the mid-semester mock is retired from the student pages
    p.goto(sc+'library')
    sel('[data-a=sctab][data-v=gross]').click()
    assert not p.locator('a[href$="/sc/mock"]').count()
    p.goto(sc+'mock')  # its route and data stay for saved sessions and checking
    expect(sel('h1')).to_contain_text('HB2 Mock', timeout=15000)
    sel('a[href$="/mock/set/mock-all"]').click()
    sel('[data-f=answer][data-v=type]').click()
    action('scmockstart')
    expect(sel('#sctime')).to_contain_text('2:00')
    expect(sel('.sctag')).to_be_visible()
    assert not p.locator('[data-a=scprev]').count()
    assert len(saved()['keys']) > 100
    action('scexit')
    action('scend')
    reset()
    p.goto(sc+'mock/set/mock-past')
    sel('[data-f=answer][data-v=reveal]').click()
    sel('[data-f=count][data-v="10"]').click()
    action('scmockstart')
    expect(sel('#sctime')).to_contain_text('0:50')
    expect(sel('.sctag.past')).to_be_visible()
    assert len(saved()['keys']) == 10
    action('scexit')
    action('scend')
    reset()
    p.goto(sc+'mock/set/mock-orig')
    sel('[data-f=answer][data-v=mcq]').click()
    sel('[data-f=count][data-v="10"]').click()
    action('scmockstart')
    expect(sel('#scquick')).to_contain_text('8:')
    expect(sel('.opt').first).to_be_visible()
    reset()
    p.goto(url+'hb2')
    expect(sel('.mockpop')).to_be_visible()
    sel('.mockpop').click()
    expect(sel('.hb2mode').first).to_be_visible()  # the year card now opens the permanent steeplechase
    p.goto(sc+'mock/sys/neck')
    sel('[data-f=answer][data-v=type]').click()
    sel('[data-f=mockPace][data-v=own]').click()
    action('scmockstart')
    expect(sel('.strun')).to_be_visible()
    assert not p.locator('#sctime').count()
    assert saved()['settings']['mode'] == 'practice'
    reset()
    print(width,'HB2 mock: timings, past/original tags, MCQ clock')
    # HB2 first semester: division switch, identify with choices, follow-ups one at a time, exam, revision, pins
    p.goto(sc[:-1]); p.evaluate('localStorage.clear()'); p.reload()
    expect(sel('.hb2mode').first).to_contain_text('Identify')
    sel('[data-a=schb2div][data-v=m]').click()
    expect(sel('[data-a=schb2div][data-v=m]')).to_have_attribute('aria-pressed', 'true')
    sel('a.hb2mode[href$="/hb2/m/id"]').click()
    sel('[data-a=schb2set][data-f=ans][data-v=mcq]').click()
    action('schb2start')
    expect(sel('.opt').first).to_be_visible()
    assert saved()['coll'] == 'mcq' and all(k.startswith('hmi|') for k in saved()['keys'])
    sel('.opt').first.click()
    expect(sel('.opt.right, .opt.ok').first).to_be_visible()
    action('scexit'); action('scend')
    p.goto(sc+'hb2/g/fu')
    sel('[data-a=schb2top][data-v=lungs]').click()
    expect(sel('[data-a=schb2top][data-v=lungs]')).to_have_attribute('aria-pressed', 'true')
    sel('[data-a=schb2set][data-f=ans][data-v=type]').click()
    action('schb2start')
    expect(sel('.scin')).to_be_visible()
    run = saved(); assert run['settings']['show'] == 'each' and all(k.startswith('hg|') for k in run['keys']), run
    action('scexit'); action('scend')
    p.goto(sc+'hb2/g/exam')
    sel('[data-a=schb2set][data-f=cnt][data-v="10"]').click()
    sel('[data-a=schb2set][data-f=min][data-v="1"]').click()
    action('schb2start')
    expect(sel('#sctime')).to_contain_text('0:')
    assert not p.locator('[data-a=scprev]').count()
    for i in range(10):
        action('scnext')
    expect(sel('.pos')).to_contain_text('Review')
    action('scexit'); action('scend')
    expect(p).to_have_url(re.compile('/sc/results'))
    p.goto(sc+'hb2/g/rev')
    expect(sel('[data-a=schb2rev][data-v=missed]')).to_be_enabled()
    # pins stay on their structures: the overlay is the photo's own box at every width, in the page and in Zoom
    p.evaluate("""localStorage.setItem('dq.sc.run', JSON.stringify({v:2, route:{year:'hb2',course:'anatomy'}, coll:'hgi', label:'pins', keys:['hgi|HG-LAB-HT01'], idx:0, typed:{}, shown:{}, qshown:{}, rating:{}, requeued:{}, left:null, started:Date.now(),
      settings:{mode:'practice', timer:'off', timerMin:2, answer:'type', count:'all', show:'all', kind:'all'}}))""")
    p.goto(url+'sc/run'); p.reload()
    expect(sel('.scpic svg .mtip').first).to_be_attached()
    def aligned(scope):
        return p.evaluate('''sc => { const pic = document.querySelector(sc + ' .scpic'), img = pic.querySelector('img'), svg = pic.querySelector('svg'), a = img.getBoundingClientRect(), b = svg.getBoundingClientRect();
          const t = svg.querySelector('.mtip').getBoundingClientRect(), vb = svg.viewBox.baseVal, cx = +svg.querySelector('.mtip').getAttribute('cx'), cy = +svg.querySelector('.mtip').getAttribute('cy');
          return [Math.abs(a.left-b.left), Math.abs(a.top-b.top), Math.abs(a.width-b.width), Math.abs(a.height-b.height),
                  Math.abs(t.left + t.width/2 - (a.left + a.width*cx/vb.width)), Math.abs(t.top + t.height/2 - (a.top + a.height*cy/vb.height))] }''', scope)
    assert max(aligned('.scstage')) < 1.5, aligned('.scstage')
    action('sczoom')
    expect(sel('.sczoom .scpic svg .mtip').first).to_be_attached()
    assert max(aligned('.sczoom')) < 1.5, aligned('.sczoom')
    p.keyboard.press('Escape')
    p.evaluate('localStorage.clear()')
    print(width,'HB2 steeplechase: division, choices, follow-ups, exam, revision, pin alignment')
    p.goto(sc+'grossorig/set/oset-3')
    action('scdownload')
    expect(sel('[data-a=scdownload]+p')).to_contain_text('Saved on this device',timeout=15000)
    ctx.set_offline(True)
    p.reload()
    action('scstart')
    expect(sel('.scpic.ok')).to_be_visible()
    action('screveal')
    expect(sel('.sca')).to_be_visible()
    p.reload()
    expect(sel('.scpic.ok')).to_be_visible()
    expect(sel('.sca')).to_be_visible()
    fits()
    print(width,'offline cold start, specimen, flashcards and restore')
    ctx.set_offline(False)
    reset()
    if width == 360:
        p.goto(sc+'gross/set/gset-1')
        action('scstart')
        expect(sel('.strun')).to_be_visible()
        before = saved()
        # Simulate a new shell release while in a station. The active session must survive.
        Quiet.version = 'test-update'
        p.evaluate("""async () => {
          const reg = await navigator.serviceWorker.getRegistration();
          const changed = new Promise(ok => navigator.serviceWorker.addEventListener('controllerchange',()=>ok(true),{once:true}));
          await reg.update();
          return Promise.race([changed,new Promise((_,fail)=>setTimeout(()=>fail(Error('update timed out')),12000))]);
        }""")
        expect(sel('.strun')).to_be_visible()
        assert saved()['keys']==before['keys']
        p.reload()
        expect(sel('.strun')).to_be_visible()
        assert saved()['keys']==before['keys']
        reset()
        print(width,'worker activation during station and saved progress')
    # Reopen a pre-upgrade v2 station with no deadline or drill metadata.
    p.goto(sc+'gross/set/gset-1')
    sel('[data-a=scstart]').wait_for()
    p.evaluate("""localStorage.setItem('dq.sc.run',JSON.stringify({
      v:2,route:{year:'hb2',course:'anatomy'},coll:'gross',label:'Legacy session',
      settings:{mode:'practice',timer:'off',answer:'type',show:'all'},
      keys:['gross|GP-OL23'],idx:0,typed:{'gross|GP-OL23:c':{text:'baroreceptor'}},
      shown:{},rating:{},requeued:{},left:null,started:Date.now()
    }))""")
    p.goto(sc+'mcq')
    action('scresume')
    expect(sel('input[data-key="gross|GP-OL23:c"]')).to_have_value('baroreceptor')
    action('screveal')
    expect(sel('.scqs li:last-child .mine.bad')).to_be_visible()
    action('scnext')
    # marked wrong, so it comes back once at the end, as a "Didn't know" flashcard does
    expect(sel('.pos')).to_contain_text('2 of 2')
    action('screveal')
    action('scnext')
    expect(sel('.scresult')).to_be_visible()
    print(width,'legacy v2 and multipart marking')
    reset()
    p.goto(sc+'theory/set/tset-all')
    action('scstart')
    expect(sel('.sctext')).to_be_visible()
    action('screveal')
    expect(sel('.sca')).to_be_visible()
    reset()
    p.goto(sc+'originals/sys/cvs')
    action('scstart')
    action('screveal')
    action('scmcq')
    action('scmcqpick')
    expect(sel('.scmcq .acard')).to_be_visible()
    p.reload()
    expect(sel('.scmcq .acard')).to_be_visible()
    print(width,'theory and linked micrograph questions')
    reset()
    for mode in ['check','tap','end']:
        p.goto(url+'hb2/anatomy/curated')
        sel('a.folder.sys').click()
        action('topic')
        action('continue')
        sel('[data-a=count][data-v=custom]').click()
        sel('#custom').fill('1')
        if mode=='end':
            sel('[data-a=marking][data-v=end]').click()
        else:
            sel(f'[data-a=markOn][data-v={mode}]').click()
        action('start')
        sel('[data-a=pick],[data-a=tf]').wait_for()
        if p.locator('[data-a=pick]').count():
            action('pick')
        else:
            for opt in p.locator('[data-a=tf][data-v=T]').all():
                opt.click()
        if mode=='check':
            action('check')
        if mode=='end':
            assert not p.locator('.feedback').count()
        action('finish')
        expect(sel('.score')).to_be_visible()
        action('review')
        p.wait_for_url('**/#/review')
        fits()
        reset()
    print(width,'general quiz check, tap, submit and review')
    assert not errors, errors
    ctx.close()

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium') or which('chromium-browser') or which('google-chrome'))
    for width in (360,1280):
        check(browser, width)
    browser.close()
server.shutdown()
