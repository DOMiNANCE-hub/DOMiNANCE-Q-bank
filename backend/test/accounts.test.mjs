// Accounts and sync against real Postgres, the real sign-in service and PostgREST. Start backend/dev/stack.sh first. node --test backend/test/
import test from 'node:test'; import assert from 'node:assert/strict'; import { Phone, address, sql, mail, linkIn, wait, URL0, KEY } from './lib.mjs';
const same = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), m), pw = 'correct horse';
const pair = async () => { const mailbox = address(), a = new Phone(), b = new Phone(); await a.register(mailbox); await b.login(mailbox); return { a, b, mailbox }; };

test('records from before the pilot stay, unseen, and are never sent', async () => {
  const p = new Phone(), old = { 'dq.rec.hb2/physiology': '{"q":{"n":5,"c":5}}', 'dq.days': '{"20000":50}', 'dq.save.hb2/physiology': '{"id":"old","qids":["x"]}', 'dom-completed': '["cardiac-cycle"]', 'dq.adminKey': 'secret' };
  Object.entries(old).forEach(([k, v]) => p.mem.set(k, v)); p.open(); assert.deepEqual([...Array(p.ls.length)].map((_, i) => p.ls.key(i)).filter(k => !/^dq\.(pg|pgbase|cardver)$/.test(k)), []); assert.equal(p.get('dq.days'), null); assert.equal(p.P.state().xp, 0); assert.equal(p.P.events().length, 0);
  p.answer('n1', 1); p.ls.setItem('dq.adminKey', '"k"'); await p.register(address()); await p.A.takeGuest(); await p.A.sync();
  Object.entries(old).forEach(([k, v]) => assert.equal(p.mem.get(k), v, k)); const sent = sql(`select string_agg(k, ',') from dq.docs where owner = '${p.X.who}'`); assert.ok(!/admin|dom-completed|dq.save/.test(sent), sent); assert.equal(sql(`select count(*) from dq.events where owner = '${p.X.who}'`), '1');
});
test('a guest registers after studying offline; the import is cut off and repeated, and nothing is doubled', async () => {
  const p = new Phone(); for (let i = 0; i < 12; i++) p.answer('q' + i, i % 3); p.set('dq.saved', { q1: { c: 'hb2/physiology', at: 5 } }).set('dq.cardrec', { c1: { n: 2, at: 7, due: 9 } }); const xp = p.P.state().xp, mailbox = address();
  await p.register(mailbox); assert.equal(p.P.events().length, 0, 'the account starts empty until the guest study is attached'); await p.A.takeGuest(); assert.equal(p.P.events().length, 12);
  p.lose = 1; await assert.rejects(p.A.sync()); assert.ok(p.X.raw.keys('p1.guest|').length, 'the guest copy waits for the confirmation'); p.open(); assert.ok(p.A.importing()); await p.A.takeGuest(); p.lose = 1; await assert.rejects(p.A.sync()); p.open(); await p.A.takeGuest(); await p.A.sync(); await p.A.sync();
  assert.equal(sql(`select count(*) || ':' || (select xp from dq.people where id = owner) from dq.events where owner = '${p.X.who}' group by owner`), `12:${xp}`); assert.equal(p.P.events().length, 12); assert.equal(p.P.state().xp, xp); assert.equal(p.get('dq.rec.hb2/physiology').q1.n, 1); assert.equal(p.X.raw.keys('p1.guest|').length, 0); assert.equal(p.A.waiting(), 0);
  const b = new Phone(); await b.login(mailbox); await b.A.sync(); assert.equal(b.P.state().xp, xp); same(b.get('dq.saved'), p.get('dq.saved')); same(b.get('dq.cardrec'), p.get('dq.cardrec')); same(b.get('dq.rec.hb2/physiology'), p.get('dq.rec.hb2/physiology')); same(b.get('dq.days'), p.get('dq.days'));
});
test('two phones work offline and are joined; nothing is lost or counted twice', async () => {
  const { a, b } = await pair(); a.answer('q1', 1); a.set('dq.saved', { s1: { at: 1 }, s2: { at: 1 } }).set('dq.folders', [{ id: 'f1', name: 'One', q: ['s1'], at: 1 }]).set('dq.setup', { shuffle: true }); await a.A.sync(); await b.A.sync();
  a.net = b.net = false; a.answer('q1', 0); a.answer('q2', 1); b.answer('q1', 1); b.answer('q3', 1);
  a.set('dq.saved', { s2: { at: 1 }, s3: { at: 2 } }); b.set('dq.saved', { s1: { at: 1 }, s2: { at: 1 }, s4: { at: 3 } }); a.set('dq.folders', [{ id: 'f1', name: 'One', q: ['s1'], at: 1 }, { id: 'f2', name: 'Two', q: [], at: 3 }]); b.set('dq.folders', []); await assert.rejects(a.A.sync());
  a.net = b.net = true; await a.A.sync(); await b.A.sync(); await a.A.sync(); await b.A.sync();
  for (const p of [a, b]) { assert.deepEqual(Object.keys(p.get('dq.saved')).sort(), ['s2', 's3', 's4'], 'the bookmark removed on one phone does not come back'); assert.deepEqual(p.get('dq.folders').map(f => f.id), ['f2']); assert.equal(p.P.events().length, 5); assert.equal(p.get('dq.rec.hb2/physiology').q1.n, 3); assert.equal(p.get('dq.rec.hb2/physiology').q1.c, 2); assert.equal(Object.values(p.get('dq.days'))[0], 5); }
  assert.equal(a.P.state().xp, b.P.state().xp); assert.equal(+sql(`select xp from dq.people where id = '${a.X.who}'`), a.P.state().xp);
});
test('a session deleted on one phone is not brought back by an old one, and a new one is not lost', async () => {
  const { a, b } = await pair(), k = 'dq.save.hb2/physiology'; a.set(k, { id: 'A', started: 1, savedAt: Date.now(), qids: ['x'], idx: 0 }); await a.A.sync(); await b.A.sync(); assert.equal(b.get(k).id, 'A');
  a.set(k); await a.A.sync(); b.set(k, { id: 'A', started: 1, savedAt: 2, qids: ['x'], idx: 0, more: 1 }); await b.A.sync(); assert.equal(b.get(k), null); await a.A.sync(); assert.equal(a.get(k), null);
  b.set(k, { id: 'B', started: Date.now() + 5000, savedAt: Date.now() + 5000, qids: ['y'], idx: 0 }); await b.A.sync(); await a.A.sync(); assert.equal(a.get(k).id, 'B');
});
test('the same session changed on two phones is shown in both versions, and the choice travels', async () => {
  const { a, b } = await pair(), k = 'dq.save.hb2/physiology', t = Date.now(), at = (idx, d) => ({ id: 'A', started: 1, savedAt: t + d, qids: ['x', 'y', 'z'], idx }); a.set(k, at(0, 0)); await a.A.sync(); await b.A.sync();
  a.set(k, at(1, 10)); b.set(k, at(2, 20)); await a.A.sync(); await b.A.sync(); assert.equal(b.get(k).idx, 2); const c = b.A.clashes(); assert.equal(c.length, 1); assert.equal(c[0].theirs.idx, 1); b.A.settleClash(c[0].id, 'theirs'); assert.equal(b.A.clashes().length, 0); await b.A.sync(); await a.A.sync(); assert.equal(a.get(k).idx, 1); assert.equal(b.get(k).idx, 1);
});
test('undo on one phone reaches the other', async () => {
  const { a, b } = await pair(); a.P.record([{ k: 'c', ses: 'r1', n: 1, q: 'card1', out: 3 }, { k: 'c', ses: 'r1', n: 2, q: 'card2', out: 3 }]); await a.A.sync(); await b.A.sync(); assert.equal(b.P.events().length, 2);
  const ch = {}; a.P.drop(['c:r1:2'], ch); a.w.DQCore.commit(ch); a.P.settle([]); await a.A.sync(); await b.A.sync(); assert.equal(b.P.events().length, 1); b.P.record([{ k: 'c', ses: 'r1', n: 2, q: 'card2', out: 3 }]); await b.A.sync(); await b.A.sync(); assert.equal(sql(`select count(*) from dq.events where owner = '${a.X.who}' and not gone`), '1');
});
test('study from before the folded months is put in its place', async () => {
  const { a, b } = await pair(); a.offset = -120 * 864e5; a.open(); a.X.use(a.A.uid()); for (let i = 0; i < 30; i++) a.answer('old' + i, 1); a.offset = 0; a.open();
  b.offset = -80 * 864e5; b.open(); for (let i = 0; i < 40; i++) b.answer('b' + i, 1); b.offset = 0; b.open(); for (let i = 0; i < 40; i++) b.answer('c' + i, 1); assert.equal(b.P.fold(30, 20), false, 'nothing unsent is folded'); await b.A.sync(); assert.ok(b.P.fold(30, 20)); b.open(); await a.A.sync(); await b.A.sync(); await a.A.sync(); await b.A.sync(); assert.equal(b.P.state().xp, a.P.state().xp); assert.equal(b.P.events().length, 110, 'built again from the whole record');
});
test('switching accounts on one phone: no reading, writing or sending across', async () => {
  const p = new Phone(), m1 = address(), m2 = address(); const one = await p.register(m1); p.answer('mine', 1); await p.A.sync(); p.net = false; p.answer('unsent', 1); p.set('dq.saved', { secret: { at: 1 } }); p.net = true; const real = p.A.rpc; p.net = false; const out = await p.A.signOut(); assert.ok(out.kept, 'unsent study is kept for its owner'); p.net = true; p.open(); assert.ok(p.X.guest); assert.equal(p.P.events().length, 0); assert.equal(p.get('dq.saved'), null);
  const two = await p.register(m2); assert.notEqual(one.id, two.id); assert.equal(p.P.events().length, 0); await p.A.sync(); assert.equal(sql(`select count(*) from dq.events where owner = '${two.id}'`), '0');
  await p.A.signOut(); assert.equal(p.X.raw.keys('p1.' + two.id).length, 0, 'signing out clears what is safe on the server'); p.open(); await p.login(m1); assert.equal(p.P.events().length, 2); await p.A.sync(); assert.equal(sql(`select count(*) from dq.events where owner = '${one.id}'`), '2');
  // a delayed request with another owner, and every table and function without a sign-in
  await p.A.token(); const tok = p.A.session().access_token, call = (path, body, t) => fetch(URL0 + '/rest/v1' + path, { method: body ? 'POST' : 'GET', headers: { apikey: KEY, 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: body && JSON.stringify(body) });
  assert.equal((await call('/rpc/dq_sync', { p_owner: two.id }, tok)).status, 403); for (const t of ['events', 'docs', 'people', 'links', 'grants', 'dq_sync']) assert.equal((await call('/' + t, null, tok)).status, 404, t);
  for (const f of sql(`select string_agg(proname, ',') from pg_proc where pronamespace = 'public'::regnamespace and proname like 'dq%'`).split(',').filter(f => !['dq_feed', 'dq_report', 'dq_report_state'].includes(f))) // corrections and reports are open to guests
    assert.ok([401, 403, 404].includes((await call('/rpc/' + f, {})).status), f + ' without signing in');
  const forged = tok.split('.'); forged[1] = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(forged[1], 'base64url')), sub: two.id })).toString('base64url'); assert.equal((await call('/rpc/dq_me', {}, forged.join('.'))).status, 401);
});
test('a phone cannot give itself Arena results, a role, a badge or XP', async () => {
  const p = new Phone(); await p.register(address()); const t = Date.now(); await p.A.rpc('dq_sync', { p_owner: p.X.who, p_events: [{ id: 'v:m1:', k: 'v', ses: 'm1', t, out: 1, fl: 128, n: 5000 }, { id: 'a:s:q', k: 'a', ses: 's', q: 'q', t, out: 1, fl: 128, n: 9 }, { id: 'a:other:name', k: 'a', ses: 's', q: 'q2', t, out: 1 }, { id: 'a:f:q', k: 'a', ses: 'f', q: 'q', t: t + 9e8, out: 1 }] });
  assert.equal(sql(`select count(*) || ':' || max((e->>'fl')::int) from dq.events where owner = '${p.X.who}'`), '1:0'); await p.A.rpc('dq_profile', { p: { name: 'A', role: 'admin', xp: 99999, grants: [{ badge: 'founder' }] } }); assert.equal(sql(`select role || xp from dq.people where id = '${p.X.who}'`), 'student3'); assert.equal((await p.A.rpc('dq_me')).grants.length, 0);
});
test('usernames are unique whatever the capitals; others see only the public card', async () => {
  const a = new Phone(), b = new Phone(), u = 'Kofi_' + Date.now().toString(36); await a.register(address()); await b.register(address()); assert.equal((await a.A.rpc('dq_profile', { p: { username: u, name: 'Kofi' } })).username, u); assert.match((await b.A.rpc('dq_profile', { p: { username: u.toUpperCase() } })).err, /taken/);
  for (const bad of ['ab', 'has space', 'DOMiNANCE_1', 'x'.repeat(21), 'emoji😀']) assert.ok((await b.A.rpc('dq_profile', { p: { username: bad } })).err, bad); assert.ok((await b.A.rpc('dq_profile', { p: { photo: 'data:text/html;base64,AAAA' } })).err);
  assert.equal((await b.A.rpc('dq_friends', { p_op: 'ask', p_who: a.X.who })).need, 'name'); await b.A.rpc('dq_profile', { p: { username: 'Ama_' + Date.now().toString(36), hide: { level: 1 } } });
  const f = (await b.A.rpc('dq_friends', { p_op: 'search', p_text: '@' + u.toLowerCase() })).found; assert.equal(f.length, 1); assert.deepEqual(Object.keys(f[0]).sort(), ['id', 'level', 'name', 'username']); assert.equal((await b.A.rpc('dq_friends', { p_op: 'search', p_text: 'example.com' })).found.length, 0);
  assert.equal((await b.A.rpc('dq_friends', { p_op: 'ask', p_who: a.X.who })).ok, 'sent'); assert.equal((await b.A.rpc('dq_friends', { p_op: 'accept', p_who: a.X.who })).err, 'This request is no longer there'); assert.equal((await a.A.rpc('dq_friends', { p_op: 'accept', p_who: b.X.who })).ok, 'friend'); assert.ok(!('level' in (await a.A.rpc('dq_friends')).people[b.X.who]));
  assert.equal((await a.A.rpc('dq_friends', { p_op: 'block', p_who: b.X.who })).ok, 'blocked'); assert.equal((await b.A.rpc('dq_friends', { p_op: 'search', p_text: u })).found.length, 0); assert.match((await b.A.rpc('dq_friends', { p_op: 'ask', p_who: a.X.who })).err, /could not be found/); assert.equal(Object.keys((await b.A.rpc('dq_friends')).links).length, 0);
});
test('password recovery, a new password, a new email, and signing out everywhere', async () => {
  const { a, b, mailbox } = await pair(); await a.A.recover(mailbox); await wait(150); const link = linkIn((await mail(mailbox)).at(-1)), back = await fetch(link, { redirect: 'manual' }); a.open(back.headers.get('location')); assert.equal((await a.A.arrived()).type, 'recovery'); await a.A.user({ password: 'another long one' });
  await assert.rejects(new Phone().login(mailbox), /not right/); await new Phone().login(mailbox, 'another long one'); await a.A.reauth('another long one'); const fresh = address('n'); await a.A.user({ email: fresh }); assert.ok((await mail(fresh)).length);
  await assert.rejects(b.A.rpc('dq_me'), e => e.out === true, 'a new password ends the other sessions'); await b.login(mailbox, 'another long one'); await b.A.rpc('dq_me'); await a.A.signOut(true); await assert.rejects(b.A.rpc('dq_me'), e => e.out === true, 'the other phone is out at once'); assert.ok(a.open().X.guest);
  const used = await fetch(link, { redirect: 'manual' }); const c = new Phone(); c.open(used.headers.get('location')); assert.match((await c.A.arrived()).err, /used or is too old/);
});
test('deleting an account needs a fresh sign-in and takes everything private with it', async () => {
  const p = new Phone(), mailbox = address(); await p.register(mailbox); p.answer('q', 1); await p.A.sync(); const id = p.X.who; assert.match((await p.A.rpc('dq_delete_me', { p_confirm: 'no' })).err, /DELETE/);
  sql(`update auth.mfa_amr_claims set updated_at = now() - interval '1 hour', created_at = now() - interval '1 hour' where session_id in (select id from auth.sessions where user_id = '${id}')`); const s = p.A.session(); s.at = 0; p.X.raw.set('dqp.auth', JSON.stringify(s)); assert.equal((await p.A.rpc('dq_delete_me', { p_confirm: 'DELETE' })).again, true);
  await p.A.reauth(pw); const all = await p.A.rpc('dq_export'); assert.equal(all.events.length, 1); assert.equal((await p.A.rpc('dq_delete_me', { p_confirm: 'DELETE' })).ok, true); await p.A.forgetMe(); assert.equal(p.X.raw.keys('p1.' + id).length, 0);
  assert.equal(sql(`select (select count(*) from dq.events where owner = '${id}') + (select count(*) from dq.docs where owner = '${id}') + (select count(*) from dq.people where id = '${id}') + (select count(*) from auth.users where id = '${id}')`), '0'); await assert.rejects(new Phone().login(mailbox), /not right/);
});
test('XP on the server is the same sum as on the phone, on random records', async () => {
  let seed = 7; const rnd = n => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648 * n | 0; const p = new Phone(); await p.register(address()); const F = p.P.FLAGS;
  for (let d = 40; d > 0; d--) { p.offset = -d * 864e5; const l = []; for (let i = 0; i < 25; i++) { const k = 'aaaaaaccccbsgmoi'[rnd(16)], ses = 's' + d + '-' + i, q = 'q' + rnd(12); l.push({ k, ses, q, ck: 'hb2/physiology', md: k === 'b' ? ['read', 'sum'][rnd(2)] : k === 'm' ? ['px', 'qb'][rnd(2)] : 'go', out: k === 'c' ? rnd(4) : rnd(3) ? 1 : 0, n: k === 'c' ? i : 0, fl: k === 'a' ? (rnd(8) ? 0 : F.PLAIN) : k === 'c' ? (rnd(4) ? 0 : F.LOCK | (rnd(2) ? F.APPROVED : 0)) : 0, cq: k === 'a' && !rnd(6) ? 'q1' : '', x: k === 'm' ? [5, 20, rnd(21), [10, 20][rnd(2)]] : undefined, t: Date.now() + p.offset + i * 60000 }); } p.P.record(l); }
  p.offset = 0; await p.A.sync(); assert.ok(p.P.state().xp > 500, p.P.state().xp); assert.equal(+sql(`select xp from dq.people where id = '${p.X.who}'`), p.P.state().xp);
});
