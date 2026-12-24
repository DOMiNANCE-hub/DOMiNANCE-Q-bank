"""Colour themes, text size, reduced motion, defaults and the opening screen. Run from the repository root.
Set SHOTS=<folder> to save screenshots."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from shutil import which
import os
from playwright.sync_api import sync_playwright, expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
Thread(target=server.serve_forever, daemon=True).start()
root = f'http://127.0.0.1:{server.server_port}/'
SHOTS = os.environ.get('SHOTS')
# large text needs 3:1 where small text needs 4.5:1, so its ratio is scaled to compare
# lowest contrast between visible text and the flat colour behind it, for text drawn on the page background or a plain colour
CONTRAST = """()=>{const c=document.createElement('canvas').getContext('2d',{willReadFrequently:true});c.canvas.width=c.canvas.height=1;
const px=(s,b)=>{c.fillStyle=b?`rgb(${b})`:'#fff';c.fillRect(0,0,1,1);c.fillStyle=s;c.fillRect(0,0,1,1);return [...c.getImageData(0,0,1,1).data].slice(0,3)};
const L=r=>{const f=v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4;return .2126*f(r[0])+.7152*f(r[1])+.0722*f(r[2])};
const page=px(getComputedStyle(document.documentElement).getPropertyValue('--bg2').trim());let low=[99,''];
document.querySelectorAll('#app *').forEach(e=>{if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())||!e.offsetParent||e.closest('.sr,.hhero,.brand,.tabbar,[aria-hidden=true],[disabled],.soon'))return;
let chain=[],x=e,skip=false;while(x&&x!==document.body){const s=getComputedStyle(x);if(s.backgroundImage!=='none')skip=true;chain.unshift(s.backgroundColor);x=x.parentElement}if(skip)return;
let b=page;chain.forEach(k=>{b=px(k,b)});const t=px(getComputedStyle(e).color,b),a=L(t),d=L(b);let r=(Math.max(a,d)+.05)/(Math.min(a,d)+.05);const f=getComputedStyle(e),z=parseFloat(f.fontSize);if(z>=24||z>=18.66&&+f.fontWeight>=700)r*=1.5;if(r<low[0])low=[+r.toFixed(2),e.textContent.trim().slice(0,30)]});return low}"""

exe = '/opt/pw-browsers/chromium' if Path('/opt/pw-browsers/chromium').exists() else which('google-chrome')
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
    errors = []
    def new(width=390, motion='reduce', **kw):
        cx = b.new_context(viewport={'width': width, 'height': 780}, device_scale_factor=2, service_workers='block', reduced_motion=motion, **kw); cx.add_init_script(path='pilot.js'); p = cx.new_page()
        p.set_default_timeout(8000); p.on('pageerror', lambda e: errors.append(str(e))); return p
    get = lambda p, k: p.evaluate('k=>localStorage.getItem(k)', k)

    # opening screen: shown once, gone when the page is ready, skipped on a return in the same visit
    p = new(motion='no-preference'); held = []
    p.route('**/data/catalog.json', lambda r: held.append(r)); p.goto(root)
    expect(p.locator('#splash')).to_be_visible(); p.wait_for_timeout(800)
    if SHOTS: p.screenshot(path=f'{SHOTS}/splash.png')
    held[0].continue_(); expect(p.locator('#splash')).to_have_count(0); expect(p.locator('.year').first).to_be_visible()
    p.unroute('**/data/catalog.json'); p.reload(); assert not p.locator('#splash').count()
    p = new(); p.route('**/data/catalog.json', lambda r: r.abort()); p.goto(root)
    expect(p.get_by_text('could not load')).to_be_visible(); expect(p.locator('#splash')).to_have_count(0)

    # settings are remembered, apply before the first paint and can be undone without touching progress
    p = new(320); p.goto(root + '#/hb2'); p.evaluate("localStorage.setItem('dq.hist.keep','[1]')"); p.goto(root + '#/settings/appearance')
    p.locator('[data-a="setlook"][data-v="eden"]').click(); p.locator('[data-a="setmode"][data-v="dark"]').click()
    p.locator('[data-a="setlook"][data-v="larger"]').click(); p.get_by_label('Reduce motion').check(); p.get_by_label('Sounds').uncheck()
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    if SHOTS: p.screenshot(path=f'{SHOTS}/settings-320.png')
    assert [get(p, 'dq.' + k) for k in ('colour', 'theme', 'text', 'motion', 'sound')] == ['"eden"', '"dark"', '"larger"', '"reduce"', '0']
    p.route('**/app.js', lambda r: r.abort()); p.reload()
    assert p.evaluate('({...document.documentElement.dataset})') == {'theme': 'dark', 'colour': 'eden', 'text': 'larger', 'motion': 'reduce'}
    p.unroute('**/app.js'); p.goto(root + '#/hb2/physiology/study/grp-cv-cycle'); p.reload()
    p.locator('[data-a="topicgo"][data-v="curated"]').click(); p.locator('[data-a="start"]').click()
    assert p.locator('.qstem').evaluate('e=>getComputedStyle(e).fontSize') == '22.5px'
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    p.goto(root + '#/settings/appearance'); p.locator('[data-a="resetlook"]').click()
    assert [get(p, 'dq.' + k) for k in ('colour', 'theme', 'text', 'motion', 'sound')] == [None, None, None, None, '1'] and get(p, 'dq.hist.keep') == '[1]'

    lows = []
    # every theme stays readable in both modes
    for colour in ('', 'amethyst', 'eden', 'aurelia', 'blossom'):
        for mode in ('light', 'dark'):
            p = new(); p.add_init_script(f"localStorage.setItem('dq.theme','\"{mode}\"');localStorage.setItem('dq.colour','\"{colour}\"');localStorage.setItem('dq.year','\"hb2\"');localStorage.setItem('dq.revise.hb2',JSON.stringify({{ids:['hb2/physiology/ecg','hb2/physiology/heart-sounds'],at:null}}))")
            for name, url in (('home', '#/hb2'), ('course', '#/hb2/physiology'), ('settings', '#/settings'), ('appearance', '#/settings/appearance'), ('progress', '#/progress'), ('charts', '#/progress/charts'), ('goals', '#/progress/goals'), ('profile', '#/profile/edit'), ('arena', '#/profile/arena'), ('rewards', '#/rewards'), ('medals', '#/rewards/achievements'), ('study', '#/study'), ('qbank', '#/hb2/physiology/curated'), ('check', '#/hb2/physiology/check/cardiac-cycle'), ('summary', '#/hb2/physiology/summary/heart-sounds'), ('revise', '#/study/revise'), ('quiz', '#/hb2/physiology/study/grp-cv-cycle')):
                p.goto(root + url); p.wait_for_timeout(200); expect(p.locator('h1,.revhead h2').first).to_be_visible()
                if name == 'quiz':
                    p.locator('[data-a="topicgo"][data-v="curated"]').click(); p.locator('[data-a="start"]').click(); p.locator('.opt').first.click()
                low = p.evaluate(CONTRAST); lows.append((round(low[0], 1), colour or 'classic', mode, name, low[1])); assert low[0] >= 4.5, (colour, mode, name, low)

                if SHOTS: p.wait_for_timeout(60); p.screenshot(path=f'{SHOTS}/{colour or "classic"}-{mode}-{name}.png')
                if name == 'quiz': # leaving, the result and its review
                    for step, sel in (('leave', '[data-a="exit"]'), ('confirm', '[data-a="finishnow"]'), ('result', '[data-a="submitnow"]'), ('review', '[data-a="reviewall"]')):
                        p.locator(sel).first.click(); p.wait_for_timeout(150); low = p.evaluate(CONTRAST); lows.append((round(low[0], 1), colour or 'classic', mode, step, low[1])); assert low[0] >= 4.5, (colour, mode, step, low)
            p.context.close()
    # System follows the device while the app is open, and a chosen mode does not
    p = new(color_scheme='light'); p.goto(root + '#/hb2'); mode = lambda: p.evaluate('document.documentElement.dataset.theme'); assert mode() == 'light'
    p.emulate_media(color_scheme='dark'); p.wait_for_function("document.documentElement.dataset.theme==='dark'")
    p.goto(root + '#/settings/appearance'); p.locator('[data-a="setmode"][data-v="light"]').click(); p.emulate_media(color_scheme='light'); p.emulate_media(color_scheme='dark'); assert mode() == 'light'
    assert p.locator('.themes button').all_inner_texts() == ['Classic', 'Violet', 'Emerald', 'Amber', 'Rose']
    assert not errors, errors
    print('look ok, lowest contrast:', sorted(lows)[:8]); b.close()
