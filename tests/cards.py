"""Flashcards. Run from the repository root. Pass widths to run only those. Set SHOTS=<folder> to save screenshots."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from shutil import which
import os, sys
from playwright.sync_api import sync_playwright, expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
Thread(target=server.serve_forever, daemon=True).start()
root = f'http://127.0.0.1:{server.server_port}/'
SHOTS = os.environ.get('SHOTS')

def run(browser, width, scheme):
    ctx = browser.new_context(viewport={'width': width, 'height': 780}, is_mobile=width < 500, has_touch=width < 500,
                              device_scale_factor=2, color_scheme=scheme, reduced_motion='reduce', service_workers='block')
    p = ctx.new_page(); p.set_default_timeout(8000); errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    act = lambda a, x='': p.locator(f'[data-a="{a}"]{x}')
    def page(name):
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'), (width, p.url)
        if SHOTS:
            p.wait_for_timeout(80); p.screenshot(path=f'{SHOTS}/{name}-{width}-{scheme}.png', full_page=True)
    def age(days):  # move every schedule back
        p.evaluate("n=>{const r=JSON.parse(localStorage.getItem('dq.cardrec')||'{}');for(const i in r){r[i].due-=n;r[i].d-=n;r[i].v=r[i].v.map(x=>x-n)}localStorage.setItem('dq.cardrec',JSON.stringify(r))}", days)
    def add(f, b):
        act('fcnewcard').click(); p.fill('#fc-f', f); p.fill('#fc-b', b); act('fcsavecard').click(); expect(p.locator('.fcsheet')).to_have_count(0)

    p.goto(root + '#/hb2'); expect(p.locator('.ccard')).to_have_count(3)
    p.goto(root + '#/flashcards'); expect(p.get_by_text('Make your first deck')).to_be_visible(); page('cards-empty')
    act('fcnewdeck').click(); act('fcsavedeck').click(); expect(p.locator('#fc-err')).to_have_text('Give the deck a name.')
    p.fill('#fc-title', 'Heart <b>bold</b>'); page('cards-newdeck'); act('fcsavedeck').click()
    expect(p.locator('h1')).to_have_text('Heart <b>bold</b>')
    add('Which valve lies between the left atrium and the left ventricle?', 'Mitral valve')
    add('Why does the first heart sound occur?', 'The atrioventricular valves close at the start of ventricular systole, and the vibration of blood and valves makes the sound.')
    expect(p.locator('.fclist li')).to_have_count(2); page('cards-deck')

    # flip cards: miss one, nail one; the missed card is shown once more
    p.get_by_text('Smart Review').click(); expect(p.locator('.tabbar')).to_have_count(0); page('cards-front')
    first = p.locator('.qstem').inner_text(); act('fcflip', '.btn').click(); page('cards-back'); act('fcrate', '[data-v="m"]').click()
    act('fcflip', '.fccard').click(); act('fcrate', '[data-v="n"]').click()
    expect(p.locator('.qstem')).to_have_text(first); act('fcflip', '.btn').click(); act('fcrate', '[data-v="n"]').click()
    expect(p.get_by_text('Done for now')).to_be_visible(); page('cards-done')
    p.get_by_text('Back to Flashcards').or_(p.get_by_text('Back to the deck')).click(); expect(p.get_by_text('Nothing due today')).to_be_visible()

    # after a few good days a short answer is checked by typing
    for _ in range(2):
        age(5); p.goto(root + '#/flashcards/due/review')
        while p.locator('.fccard').count():
            if p.locator('#fc-a').count():
                p.fill('#fc-a', 'mitral valve'); page('cards-typed'); act('fccheck').click(); expect(p.locator('.fcmark')).to_have_text('Correct'); act('fcnext').click(); typed = True
            else:
                act('fcflip', '.btn').click(); act('fcrate', '[data-v="n"]').click()
        p.goto(root + '#/flashcards'); expect(p.get_by_text('Nothing is due today')).to_be_visible()
    assert typed
    # Free Practice leaves the schedule alone
    before = p.evaluate("localStorage.getItem('dq.cardrec')"); p.locator('a.deck', has_text='Heart').click(); p.get_by_text('Free Practice').click()
    act('fcflip', '.btn').click(); act('fcrate', '[data-v="m"]').click(); assert p.evaluate("localStorage.getItem('dq.cardrec')") == before

    # save a Q Bank question, then review it with its choices
    p.goto(root + '#/hb2/physiology/study/grp-cv-cycle'); p.locator('.row', has_text='DOMiNANCE Originals').click(); act('start').click()
    p.locator('.opt').first.click(); stem = p.locator('.qstem').inner_text(); act('savecard').click(); expect(act('savecard')).to_contain_text('Saved as flashcard'); page('cards-save')
    act('savecard').click(); assert p.evaluate("Object.keys(JSON.parse(localStorage.getItem('dq.cards')).cards).length") == 3
    p.goto(root + '#/home'); p.locator('.tile', has_text='Flashcards').click(); expect(p.locator('.qstem')).to_have_text(stem)
    p.locator('.opt').first.click(); expect(p.locator('.fcback')).to_be_visible(); page('cards-choice'); act('fcnext').click()

    # edit, delete a card, delete a deck
    # the topic page opens the cards saved from that topic, and leaving returns to the topic
    p.goto(root + '#/hb2/physiology/study/grp-cv-cycle'); p.locator('.row', has_text='Your flashcards').click()
    expect(p.locator('.fccard')).to_be_visible(); p.locator('.qtop a[aria-label="Leave"]').click()
    expect(p.locator('h1')).to_have_text('Cardiac Cycle and Heart Sounds')
    p.goto(root + '#/flashcards/topic/practice'); p.reload(); expect(p.locator('.tabtitle')).to_have_text('Flashcards')
    p.goto(root + '#/flashcards'); p.locator('a.deck', has_text='Heart').click()
    act('fceditcard').first.click(); p.fill('#fc-b', 'Bicuspid valve'); act('fcsavecard').click(); expect(p.locator('.fclist')).to_contain_text('Bicuspid valve')
    act('fcaskcard').first.click(); act('fcclose', '.btn').click(); expect(p.locator('.fclist li')).to_have_count(2)
    act('fcaskcard').first.click(); act('fcdelcard').click(); expect(p.locator('.fclist li')).to_have_count(1)
    act('fcaskdeck').click(); page('cards-delete'); act('fcdeldeck').click(); expect(p.locator('a.deck')).to_have_count(1); page('cards-home')
    p.goto(root + '#/flashcards/none'); expect(p.locator('h1')).to_have_text('Flashcards')
    assert not errors, errors
    ctx.close(); print('cards', width, scheme, 'ok')

exe = '/opt/pw-browsers/chromium' if Path('/opt/pw-browsers/chromium').exists() else which('google-chrome')
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
    for w in ([int(x) for x in sys.argv[1:]] or [320, 390, 1280]):
        run(b, w, 'dark' if w == 390 else 'light')
    b.close()
