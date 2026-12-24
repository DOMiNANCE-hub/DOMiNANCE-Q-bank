"""Reports in context, the pages under About, maintenance notices, and the Breakdowns reader with published corrections.
Needs backend/dev/stack.sh; the reader part also needs READER=<built copy of the Breakdowns repository>.
  python3 tests/release.py [part ...]        parts: pages reports notice reader"""
from phones import *

def start(b, **k): a = Phone(b, **k); a.p.goto(root); a.ready(); a.guest(); return a
last = lambda: json.loads(sql("select row_to_json(f) from dq.feedback f order by at desc limit 1") or '{}')
def news(a, items='{}', extra='[]'): a.p.evaluate("([i,n])=>{const t=Date.now();DQPilot.raw.set('dqp.pub',JSON.stringify({seq:0,at:t,full:t,items:JSON.parse(i),switches:{},news:JSON.parse(n)}))}", [items, extra])
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
    if want('pages'):
        for w, h, theme in ((390, 844, 'light'), (820, 1180, 'dark'), (1360, 900, 'light')):
            a = start(b, w=w, h=h); a.p.evaluate("t=>localStorage.setItem('dq.theme',JSON.stringify(t))", theme); a.p.reload(); a.ready(); a.go('settings/about'); a.fits(); a.shot(f'r-about-{w}')
            for page, words in (('team', 'graceledsystems'), ('policy', 'If you study as a guest'), ('terms', 'study aid'), ('academic', 'not an official product'), ('contact', 'from inside the app'), ('thanks', 'SIL Open Font License')): a.go('settings/' + page); a.see(words); a.see('waiting for final approval'); a.fits(); a.shot(f'r-{page}-{w}')
            a.go('settings'); assert 'Terms of Use' not in a.text(); a.p.locator('[data-pf=q]').fill('terms'); a.see('Terms of Use'); a.close()
        print('ok pages')
    if want('reports'):
        a = start(b); n = int(sql('select count(*) from dq.feedback')); a.go('settings/help'); a.p.locator('[data-a=pfreport][data-v="Technical problem"]').click(); a.p.fill('#rnote', 'The page jumped'); a.act('rsend'); a.see('Report delivered'); x = last(); assert x['kind'] == 'app' and x['route'] == 'settings/help' and x['app'], x; a.act('closesheet')
        a = start(b, w=390); a.p.evaluate("()=>{localStorage.setItem('dq.year','\"hb1\"');localStorage.setItem('dq.sem.hb1','\"sem1\"')}"); a.p.goto(root + '#/hb1/sem1/gsl-1/learn'); a.p.reload(); a.p.locator('.gscats a').first.click(); a.p.locator('[data-a=gsopen]').first.click(); a.p.locator('[data-a=gsreport]').click(); a.see('Report sign'); a.p.locator('[data-a=rreason]', has_text='Missing or incorrect image').click(); a.shot('r-sign'); a.act('rsend'); a.see('Report delivered'); x = last(); assert x['kind'] == 'sign' and x['ck'] == 'hb1.sem1/gsl-1' and x['ref'], x
        # without a connection it is kept, and goes by itself later, once
        a.act('closesheet'); a.ctx.set_offline(True); assert a.p.evaluate("()=>DQ.report({qid:'sc:T1:a',kind:'station',ck:'hb2/anatomy',stem:'x'},'Typo or wording','kept')") == 'waiting'; a.ctx.set_offline(False); a.p.wait_for_timeout(2500); assert sql("select count(*) from dq.feedback where note='kept'") == '1'; a.p.evaluate("()=>window.dispatchEvent(new Event('online'))"); a.p.wait_for_timeout(800); assert sql("select count(*) from dq.feedback where note='kept'") == '1'; assert int(sql('select count(*) from dq.feedback')) == n + 3
        print('ok reports')
    if want('notice'):
        a = start(b); news(a, extra=json.dumps([{'id': 's1', 'kind': 'service', 'title': 'Short pause tonight', 'text': 'Arena rests from 22:00 to 23:00. Studying is not affected.', 'starts': 1, 'ends': 9e12}, {'id': 's2', 'kind': 'service', 'title': 'For the other class', 'level': 'hb1', 'starts': 1, 'ends': 9e12}])); a.p.reload(); a.ready(); a.go('home'); a.see('Short pause tonight'); assert 'other class' not in a.text(); a.fits(); a.shot('r-notice'); a.close(); print('ok notice')
    if want('reader') and os.environ.get('READER'):
        a = start(b); ch = root + 'breakdowns/#/physiology/cvs/cardiac-cycle'; a.p.goto(ch); s = a.p.locator('.article-text p').nth(1); s.wait_for(); words = s.inner_text()[:40]; a.p.locator('.cf-report').click(); a.p.fill('#fb-text', 'The second figure is unclear'); a.p.locator('.fb-send').click(); expect(a.p.locator('.fb-form')).to_contain_text('Thank you'); x = last(); assert (x['kind'], x['ref'], x['ck']) == ('breakdown', 'cardiac-cycle', 'hb2/physiology'), x
        a.p.goto(root + '#/settings/help'); a.ready(); a.p.locator('[data-v="outbox"]').click(); a.see('Received')
        find = a.p.evaluate("()=>1") and words; news(a, json.dumps({'b:cardiac-cycle': {'id': 'b:cardiac-cycle', 'v': 2, 'body': {'edits': [{'find': find, 'put': 'THIS SENTENCE WAS CORRECTED'}]}}})); a.p.goto(ch); a.p.reload(); expect(a.p.locator('.article-text')).to_contain_text('THIS SENTENCE WAS CORRECTED'); a.shot('r-reader')
        news(a, json.dumps({'b:cardiac-cycle': {'id': 'b:cardiac-cycle', 'v': 2, 'gone': True}})); a.p.reload(); expect(a.p.locator('.article-sheet')).to_contain_text('is being corrected'); a.shot('r-reader-gone'); a.close(); print('ok reader')
    b.close()
