"""The staff portal in real browsers, with real accounts and the real local service: a student's report becomes a reviewed correction on the
student's phone, also offline. Start backend/dev/stack.sh and fill dq.bank first. SHOTS=<folder> keeps pictures.
  python3 tests/admin.py [part ...]        parts: loop content roles comms look"""
from phones import *
import tempfile

CK = 'hb2/physiology'
class Desk(Phone):
    """A member of staff at a computer. Roles are given in the database, as a founder's first one is."""
    def __init__(self, b, name, *roles, w=1360, h=900):
        super().__init__(b, w, h=h); self.p.goto(root); self.ready(); self.register(name); [sql(f"insert into dq.staff (who, role, course) values ('{self.id}', '{r}', '{c}')") for r, c in roles]
    def desk(self, page=''): self.p.goto(root + 'admin.html#' + page); self.p.locator('.main,.login').first.wait_for(); return self
    def at(self, page): self.p.evaluate("h=>{location.hash='#'+h}", page); self.p.wait_for_timeout(350); return self
    def has(self, t, **k): expect(self.p.locator('#portal')).to_contain_text(t, **k)
    def yes(self, text=None): d = self.p.locator('dialog'); d.wait_for(); (d.locator('textarea').fill(text) if text else None); d.locator('[value=yes]').click(); d.wait_for(state='detached')
    def item(self, i, ck=CK): self.at('content/item/' + urllib.parse.quote(i + '|' + ck, safe='')); self.ready_item(); return self
    def ready_item(self):
        try: self.p.locator('#diff').wait_for(timeout=20000); self.p.wait_for_timeout(300)
        except Exception: raise AssertionError((self.p.url, self.p.inner_text('body')[-300:], self.errors))
    def said(self, t): expect(self.p.locator('.toast')).to_contain_text(t, timeout=8000)
    def fits(self): assert self.p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'), ('too wide', self.p.url, self.w); small = self.p.evaluate("()=>[...document.querySelectorAll('.main button,.main a.b,.main select,.side a,.side button')].filter(e=>e.offsetParent&&getComputedStyle(e).visibility!='hidden'&&e.getBoundingClientRect().height<43).map(e=>e.outerHTML.slice(0,90))"); assert not small, small
def first(p): return p.evaluate("()=>DQ.loadCourseOnce('hb2/physiology',DQ.courseObj({coll:'past',...DQ.routeFromKey('hb2/physiology')})).then(()=>{const d=DQ.state().cache['hb2/physiology'];return Object.values(d.byId).filter(q=>q.type=='sba'&&!q.stemHtml&&!q.figs.length&&!q.parts&&!q.opts.some(o=>o.html)&&!DQ.held(q.id)).slice(0,6).map(q=>({id:q.id,stem:q.stem,ans:q.ans,opts:q.opts,topic:q.topic}))})")
def quiz(a, i): a.p.evaluate("i=>{const r={coll:'past',...DQ.routeFromKey('hb2/physiology')};return DQ.loadCourseOnce('hb2/physiology',DQ.courseObj(r)).then(()=>DQ.startWith(DQ.buildAttempt(r,[i],Object.assign(DQ.getSetup(),{mode:'practice'}),'One','',{scope:{kind:'topics',sel:[]}})))}", i); a.p.locator('.qstem').first.wait_for()
def pull(a): a.p.evaluate('DQPub.pull(true)'); a.p.wait_for_timeout(300)
def back(q): sql("update dq.bank set held = false, ans = '%s', stem = '%s', opts = '%s' where split_part(id, '@', 1) = '%s'" % (q['ans'], q['stem'].replace("'", "''"), json.dumps([{'k': o['k'], 't': o['t']} for o in q['opts']]).replace("'", "''"), q['id'])) # as an earlier run may have left it corrected
def clean(): sql('delete from dq.staff; delete from dq.content; delete from dq.feedback; delete from dq.news; delete from dq.switches')

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch(); clean()
    if want('loop'):
        a = Phone(b); a.p.goto(root); a.ready(); a.guest(); q, other = first(a.p)[:2]; back(q); back(other); writer = Desk(b, 'writer', ('creator', CK)); check = Desk(b, 'checker', ('reviewer', CK)); lead = Desk(b, 'lead', ('lead', 'hb2')); pj = Desk(b, 'pj', ('founder', '*'))
        quiz(a, q['id']); a.p.locator('.opt').first.click(); a.p.wait_for_timeout(100)
        if a.p.locator('[data-a="check"]').count(): a.act('check')
        a.act('qmenu'); a.p.locator('[data-a="report"]').first.click(); a.act('rreason', 'Incorrect answer'); a.p.fill('#rnote', 'Another choice is right'); a.shot('a1-report'); a.act('rsend'); expect(a.p.locator('.sheet')).to_contain_text('Report delivered', timeout=8000); assert sql(f"select count(*) from dq.feedback where ref = '{q['id']}' and ck = '{CK}'") == '1'; print('ok report arrived')
        writer.desk('feedback'); writer.has('Another choice is right'); writer.has('Urgent'); writer.shot('a2-feedback'); writer.p.locator('.main .b.main', has_text='Open the item').click(); writer.ready_item(); fr = writer.p.frame_locator('#stage iframe'); expect(fr.locator('.qstem')).to_contain_text(q['stem'][:40], timeout=8000)
        new = next(o['k'] for o in q['opts'] if o['k'] != q['ans']); writer.p.fill('[data-e=stem]', 'Corrected: ' + q['stem']); writer.p.check(f'[data-e=ans][value={new}]'); expect(fr.locator('.qstem')).to_contain_text('Corrected:'); writer.p.wait_for_function("()=>/^Saved/.test(document.getElementById('saved').textContent)"); writer.p.wait_for_timeout(300); writer.has('Draft, version 1'); writer.has('Students have now'); writer.shot('a3-editor'); assert not writer.p.locator('[data-a=approve],[data-a=publish],[data-a=withdraw]').count()
        writer.act('send'); writer.said('Sent for review'); writer.has('In review'); writer.has('Someone else has to review'); assert a.p.evaluate("i=>DQPub.v('q:'+i)", q['id']) == 0
        check.desk('overview'); check.has('Waiting for review'); check.item('q:' + q['id']); check.act('return'); check.yes('Say why the old key was wrong'); check.said('Sent back'); check.shot('a4-returned')
        writer.item('q:' + other['id']); writer.item('q:' + q['id']); writer.has('Say why the old key was wrong'); writer.p.fill('[data-e=why]', 'The old key was wrong because of the test.'); writer.act('send'); writer.said('Sent for review')
        lead.desk(); lead.item('q:' + q['id']); lead.shot('a5-lead'); lead.act('approve'); lead.yes(); lead.said('Approved'); lead.p.wait_for_timeout(400); lead.act('publish'); lead.yes(); lead.said('Published'); lead.said('right answer changed'); lead.at('content/impacts'); lead.has('became ' + new); lead.shot('a6-impact')
        a.p.get_by_role('button', name='Done').click(); a.p.locator('.sheet').wait_for(state='detached'); pull(a); a.p.get_by_role('button', name='Finish').click(); a.p.locator('.reshead,[data-a="submitnow"]').first.wait_for(); (a.act('submitnow') if a.p.locator('[data-a="submitnow"]').count() else None); a.p.locator('.reshead').wait_for(); a.go('home'); a.ctx.set_offline(True); quiz(a, q['id']); expect(a.p.locator('.qstem').first).to_contain_text('Corrected:'); a.p.locator('.opt').filter(has=a.p.locator(f'.L:text-is("{new}")')).first.click()
        if a.p.locator('[data-a="check"]').count(): a.act('check')
        a.p.wait_for_timeout(200); (a.act('explain') if a.p.locator('[data-a="explain"][aria-expanded="false"]').count() else None); a.see('The old key was wrong because of the test.'); a.shot('a7-corrected-offline'); assert a.p.evaluate("i=>DQ.state().cache['hb2/physiology'].byId[i].ans", q['id']) == new; assert f'"n":1' in json.dumps(a.get('dq.rec.hb2/physiology')[q['id']]).replace(' ', '') or a.get('dq.rec.hb2/physiology')[q['id']]['n'] == 2; a.ctx.set_offline(False); print('ok corrected on the phone, offline')
        check.at('feedback'); check.p.locator('[data-a=rep][data-v=fixed]').first.click(); check.yes('Thank you, you were right.'); check.p.wait_for_timeout(500); a.p.evaluate("()=>DQ.nav.go('#/settings/help')"); a.p.wait_for_timeout(300); a.p.locator('[data-v="outbox"]').click(); a.see('Corrected'); a.see('Thank you, you were right.'); a.shot('a8-reply'); print('ok the student reads the answer')
        pj.desk(); pj.item('q:' + other['id']); pj.act('withdraw'); pj.yes('The source is doubtful'); pj.said('Withdrawn'); pj.p.wait_for_timeout(500); pj.has('Hidden from students'); a.p.reload(); a.ready(); pull(a); assert a.p.evaluate("i=>DQ.held(i)", other['id']); print('ok withdrawn')
        lead.item('q:' + q['id']); lead.p.locator('[data-a=rollback][data-n="0"]').click(); lead.yes(); lead.said('Draft made'); lead.p.wait_for_timeout(500); lead.act('send'); lead.said('Sent'); assert not lead.p.locator('[data-a=approve]').count(), 'not their own'; sql(f"insert into dq.staff (who, role, course) values ('{pj.id}', 'lead', '*')"); pj.p.reload(); pj.desk(); pj.item('q:' + q['id']); pj.act('approve'); pj.yes(); pj.said('Approved'); pj.p.wait_for_timeout(500); pj.act('publish'); pj.yes(); pj.said('Published'); pull(a); a.p.reload(); a.ready(); quiz(a, q['id']); assert 'Corrected:' not in a.p.inner_text('.qstem'); print('ok original back')
        for x in (a, writer, check, lead, pj): x.close()
    if want('content'):
        w = Desk(b, 'writer', ('creator', 'hb2')); w.desk('content/find'); w.p.locator('#hits .item').first.wait_for(timeout=20000); w.shot('b1-find'); w.p.select_option('[data-i=ck]', CK); w.p.wait_for_timeout(900); s = first(w.p.frames[1])[2]; w.p.fill('[data-i=q]', s['id']); w.p.wait_for_timeout(500); assert s['stem'][:30] in w.p.inner_text('#hits'), (s, w.p.inner_text('#hits')[:200], w.p.input_value('[data-i=ck]'))
        w.p.fill('[data-i=q]', ''); w.p.wait_for_timeout(400)
        for kind in ('card', 'breakdown', 'station', 'sign'):
            w.p.select_option('[data-i=kind]', kind); w.p.wait_for_timeout(700); n = w.p.locator('#hits .item').count(); assert n or kind == 'card', kind # no reviewed deck is in the app yet
            if n: w.p.locator('#hits .item').first.click(); w.p.locator('#diff').wait_for(timeout=20000); w.p.wait_for_timeout(500); w.shot('b2-' + kind); w.at('content/find'); w.p.locator('[data-i=kind]').wait_for()
        w.at('content/import'); w.p.locator('[data-i=csv]').wait_for(state='attached'); H = 'question,option_a,option_b,option_c,option_d,correct_letter,explanation,type\n'; f = Path(tempfile.mkdtemp()) / 'x.csv'; w.p.select_option('[data-i=ck]', CK); w.p.wait_for_timeout(800)
        w.p.set_input_files('[data-i=csv]', files=[{'name': 'x.csv', 'mimeType': 'text/csv', 'buffer': (H + 'A new imported question?,1,2,3,4,B,Because,recall\nNo key?,1,2,3,4,,x,recall\n"' + s['stem'].replace('"', '""') + '",1,2,3,4,A,x,recall\n').encode()}]); w.p.wait_for_timeout(800); w.has('already in this course'); w.shot('b3-import'); w.act('imported'); w.said('1 draft made'); w.has('A new imported question?'); assert sql("select count(*) from dq.content where id like 'q:new-%'") == '1'
        w.at('content/new'); w.p.select_option('[data-i=newkind]', 'card'); w.p.wait_for_timeout(500); w.act('create'); w.p.locator('[data-e=f]').wait_for(timeout=9000); w.p.fill('[data-e=f]', 'New card front'); w.p.fill('[data-e=b]', 'New card back'); w.p.wait_for_timeout(1700); i = sql("select id from dq.content where kind='card'"); w.act('send'); w.said('Sent for review')
        L = Desk(b, 'lead', ('lead', 'hb2')); L.desk(); L.item(i); L.act('approve'); L.yes(); L.said('Approved'); L.p.wait_for_timeout(500); L.act('publish'); L.yes(); L.said('Published'); a = Phone(b); a.p.goto(root); a.ready(); a.guest(); pull(a); a.p.reload(); a.ready(); assert a.p.evaluate("()=>DQ.getJSON('data/decks/index.json').then(j=>j.decks.filter(d=>d.file.startsWith('pub:')).length)") == 1; a.go('flashcards'); a.p.wait_for_timeout(400); a.shot('b4-deck'); print('ok content')
        for x in (w, L, a): x.close()
    if want('roles'):
        for role, pages, no in (('analyst', 'Overview Analytics', 'Team'), ('moderator', 'Overview Students Feedback', 'Content Studio'), ('admin', 'Overview Content Studio Students Arena Communications Feedback Analytics Team Settings', '')):
            x = Desk(b, role, (role, '*')); x.desk(); got = ' '.join(x.p.locator('.side a span').all_inner_texts()); assert got == pages, got; x.p.wait_for_timeout(500); x.shot('c1-' + role)
            if role == 'analyst': x.at('students'); x.has('does not include'); x.at('analytics'); x.has('Not available'); x.shot('c2-analytics')
            if role == 'admin': sql(f"delete from dq.staff where who = '{x.id}'"); x.at('team'); x.p.wait_for_timeout(500); x.has('do not have access'); x.p.reload(); x.has('no staff role')
            x.close()
        s = Phone(b); s.p.goto(root); s.ready(); s.p.goto(root + 'admin.html'); s.p.locator('.login').wait_for(); s.shot('c3-signin'); s.close(); print('ok roles')
    if want('comms'):
        x = Desk(b, 'pj', ('founder', '*')); x.desk('comms'); x.p.locator('[data-i="n.title"]').wait_for(timeout=20000); x.p.fill('[data-i="n.title"]', 'Anatomy cards are ready'); x.p.fill('[data-i="n.text"]', 'Open Flashcards to try them.'); x.p.fill('[data-i="n.href"]', '#/flashcards'); x.p.fill('[data-i="n.ends"]', time.strftime('%Y-%m-%dT%H:%M', time.gmtime(time.time() + 9e4))); x.shot('d1-comms'); x.act('announce'); expect(x.p.locator('dialog')).to_contain_text('registered student'); x.yes(); x.said('Sent'); x.has('Showing')
        a = Phone(b); a.p.goto(root); a.ready(); a.guest(); pull(a); a.go('home'); a.p.locator('[data-a="bell"],[data-a="sheet"][data-v="bell"]').first.click(); a.see('Anatomy cards are ready'); a.shot('d2-bell'); x.at('settings'); x.p.select_option('[data-k=arena]', '0'); x.said('Saved'); x.shot('d3-settings'); pull(a); a.p.reload(); a.ready(); assert not a.p.evaluate('DQCONF.arena!==false'), 'switched off'; x.at('team'); x.p.locator('.main table').wait_for(); x.shot('d4-team'); x.close(); a.close(); print('ok comms')
    if want('look'):
        for w, h in ((390, 844), (820, 1180), (1360, 900)):
            x = Desk(b, 'pj', ('founder', '*'), ('lead', '*'), w=w, h=h); x.desk()
            for page in ('overview', 'content', 'content/find', 'students', 'arena', 'comms', 'feedback', 'analytics', 'team', 'settings'):
                x.at(page); x.p.wait_for_timeout(700 if page in ('content/find', 'comms', 'team') else 250); assert 'Try again' not in x.p.inner_text('.main'), (page, x.p.inner_text('.main')); x.fits()
            x.at('overview'); x.shot(f'e-{w}-light'); (x.act('menu') if w < 700 else None); x.p.locator('[data-a=look]').click(); x.p.wait_for_timeout(300); x.shot(f'e-{w}-dark'); x.close()
        print('ok look')
    clean(); b.close(); print('admin ok')
