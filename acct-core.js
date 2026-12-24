/* DOMiNANCE accounts without any screen: signing in, and keeping one student's devices the same. account.js shows it.
   The server is Supabase: its sign-in service at /auth/v1 and the dq_* functions at /rest/v1/rpc. Only the publishable key is here.
   - Study is saved on the phone first, always. Sending comes later and is tried again until the server has said it has it.
   - What happened (dq.ev.*) is a list of events with fixed ids. They are only ever added, so two phones cannot disagree about them.
     Mastery, XP, streaks and achievements are worked out from that list on each phone, by pg-core.js.
   - Everything else is saved by storage key with a revision number. If two phones changed the same thing, merge() joins them item
     by item, and what cannot be joined is kept in both versions for the student to choose. docs/accounts.md */
(() => {
  'use strict';
  const X = window.DQPilot, C = window.DQCONF || {}, raw = X && X.raw, AUTH = 'dqp.auth', JSONget = k => { try { return JSON.parse(raw.get(k)); } catch (e) { return null; } }, put = (k, v) => raw.set(k, JSON.stringify(v));
  const on = () => !!(X && C.api && C.key), session = () => JSONget(AUTH), uid = () => (s => s && s.user ? s.user.id : '')(session());
  const fail = (m, x) => Object.assign(Error(m), x);

  /* ---------- signing in ---------- */
  const SAY = { invalid_credentials: 'The email or password is not right.', email_not_confirmed: 'Open the link in the email we sent you first.', user_already_exists: 'There is already an account with this email. Sign in instead.', email_exists: 'There is already an account with this email.', weak_password: 'Choose a longer password, at least 8 characters.', over_email_send_rate_limit: 'We have sent too many emails. Wait a few minutes.', over_request_rate_limit: 'Too many tries. Wait a few minutes.', same_password: 'That is already your password.', reauthentication_needed: 'Sign in again first.', validation_failed: 'Check the email address and password.', email_address_invalid: 'That email address does not look right.', session_not_found: 'You have been signed out.', refresh_token_not_found: 'You have been signed out.', provider_disabled: 'This way of signing in is not open yet.' };
  async function auth(path, body, token, method) {
    let r; try { r = await fetch(C.api + '/auth/v1' + path, { method: method || (body ? 'POST' : 'GET'), headers: { apikey: C.key, 'content-type': 'application/json', authorization: 'Bearer ' + (token || C.key) }, body: body ? JSON.stringify(body) : undefined }); } catch (e) { throw fail('No connection. Try again when you are online.', { offline: true }); }
    const j = await r.json().catch(() => ({})); if (!r.ok) throw fail(SAY[j.error_code] || SAY[j.error] || (r.status === 429 ? SAY.over_request_rate_limit : r.status >= 500 ? 'Our server did not answer. Try again in a moment.' : 'That did not work. Try again.'), { status: r.status, code: j.error_code || j.error, offline: r.status >= 500 }); return j;
  }
  const keep = j => { const s = { access_token: j.access_token, refresh_token: j.refresh_token, at: Date.now() + (j.expires_in || 3600) * 1000, user: j.user ? { id: j.user.id, email: j.user.email, made: j.user.created_at, by: ((j.user.app_metadata || {}).providers || []) } : (session() || {}).user }; put(AUTH, s); return s; };
  const home = () => location.origin + location.pathname;
  const signUp = async (email, password) => { const j = await auth('/signup?redirect_to=' + encodeURIComponent(home()), { email: email.trim(), password }); if (j.access_token) return keep(j); return { wait: true }; };
  const signIn = async (email, password) => keep(await auth('/token?grant_type=password', { email: email.trim(), password }));
  const recover = email => auth('/recover?redirect_to=' + encodeURIComponent(home()), { email: email.trim() });
  const again = email => auth('/resend', { type: 'signup', email: email.trim() });
  const b64 = a => btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  async function google() { const v = b64(crypto.getRandomValues(new Uint8Array(48))); raw.set('dqp.pkce', v); const c = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))); location.href = C.api + '/auth/v1/authorize?provider=google&redirect_to=' + encodeURIComponent(home()) + '&code_challenge=' + c + '&code_challenge_method=s256'; }
  /* The page was opened from an email link or from Google. Returns null, or { type: 'signup' | 'recovery' | 'google' | 'email_change' } or { err }. */
  async function arrived() {
    const h = new URLSearchParams(location.hash.slice(1)), q = new URLSearchParams(location.search), clean = () => history.replaceState(null, '', location.pathname);
    if (h.get('error_description') || q.get('error_description')) { clean(); return { err: /expired|invalid/i.test(h.get('error_description') || q.get('error_description')) ? 'That link has been used or is too old. Ask for a new one.' : 'Signing in did not finish. Try again.' }; }
    if (h.get('access_token')) { const t = h.get('access_token'), user = await auth('/user', null, t); clean(); keep({ access_token: t, refresh_token: h.get('refresh_token'), expires_in: +h.get('expires_in'), user }); return { type: h.get('type') || 'signup' }; }
    if (q.get('code') && raw.get('dqp.pkce')) { const v = raw.get('dqp.pkce'); raw.del('dqp.pkce'); clean(); keep(await auth('/token?grant_type=pkce', { auth_code: q.get('code'), code_verifier: v })); return { type: 'google' }; }
    return null;
  }
  // One refresh at a time over all open tabs: a refresh token works once.
  const lock = (n, fn) => navigator.locks ? navigator.locks.request(n, fn) : fn();
  async function token() {
    const s = session(); if (!s) throw fail('Sign in first.', { out: true }); if (s.at - Date.now() > 60000) return s.access_token;
    return lock('dqp-refresh', async () => { const n = session(); if (!n) throw fail('Sign in first.', { out: true }); if (n.at - Date.now() > 60000) return n.access_token; try { return keep(await auth('/token?grant_type=refresh_token', { refresh_token: n.refresh_token })).access_token; } catch (e) { if (!e.offline && e.status < 500 && e.status !== 429) { e.out = true; } throw e; } });
  }
  async function rpc(name, args, late) {
    const t = await token(); let r; try { r = await fetch(C.api + '/rest/v1/rpc/' + name, { method: 'POST', headers: { apikey: C.key, 'content-type': 'application/json', authorization: 'Bearer ' + t }, body: JSON.stringify(args || {}), keepalive: !!late }); } catch (e) { throw fail('No connection.', { offline: true }); }
    const j = await r.json().catch(() => null); if (r.ok) return j;
    if (r.status === 401 || r.status === 403) { if (/Signed out|Sign in first/.test((j || {}).message || '')) throw fail('You have been signed out.', { out: true }); if (/Account changed/.test((j || {}).message || '')) throw fail('The account changed.', { changed: true }); if (r.status === 401) { const s = session(); if (s) { s.at = 0; put(AUTH, s); } } }
    throw fail(r.status >= 500 ? 'Our server did not answer.' : 'That did not work. Try again.', { status: r.status, offline: r.status >= 500 || r.status === 401 });
  }
  const user = async body => { const j = await auth('/user?redirect_to=' + encodeURIComponent(home()), body, await token(), 'PUT'), s = session(); s.user.email = j.email; put(AUTH, s); return j; };
  const reauth = async pw => { const me = uid(), j = await auth('/token?grant_type=password', { email: session().user.email, password: pw }); if (j.user.id !== me) throw fail('The account changed.'); return keep(j); };

  /* ---------- joining two versions of a saved record ---------- */
  const hash = s => { let a = 0x811c9dc5, b = 0x1b873593; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x85ebca6b) + 7 | 0; } return (a >>> 0).toString(36) + (b >>> 8).toString(36); };
  const isMap = v => !!v && typeof v === 'object' && !Array.isArray(v), idList = v => Array.isArray(v) && v.length > 0 && v.every(x => x && typeof x === 'object' && x.id != null);
  // Which records are one thing, and which are boxes of separate things (and how deep the boxes go).
  const WHOLE = /^dq\.(save|att|fcrun|fcsum|pr\.run|sc\.run|photo|mission|gsl\.run|theme|colour|text|motion|setup|year|sem|dmc|goals|remind)\b/, DEEP = { 'dq.cards': 2, 'dq.fccredit': 2, 'dq.rewind': 2, 'dq.notes': 2, 'dq.learn': 2, 'dq.pr': 2, 'dq.sc': 2, 'dq.gsl': 2 };
  const TELL = /^dq\.save\.|^dq\.cards$|^dq\.cardmeta$/; // both versions are shown when these clash
  const depth = k => WHOLE.test(k) ? 0 : DEEP[k] || (k.indexOf('dq.sc') === 0 || k.indexOf('dq.pr') === 0 || k.indexOf('dq.gsl') === 0 ? 2 : 1), SEP = '\u0001';
  const text = v => JSON.stringify(v, (k, x) => isMap(x) ? Object.keys(x).sort().reduce((o, y) => { o[y] = x[y]; return o; }, {}) : x);
  function marks(k, v) { const o = {}, walk = (v, p, d) => { if (d > 0 && isMap(v)) Object.keys(v).forEach(x => walk(v[x], p + SEP + x, d - 1)); else if (d > 0 && idList(v)) v.forEach(x => walk(x, p + SEP + '#' + x.id, 0)); else o[p] = hash(text(v) || ''); }; walk(v, '', depth(k)); return o; }
  const when = v => isMap(v) ? Math.max(+v.savedAt || 0, +v.at || 0, +v.t || 0, +v.tick || 0, +v.later || 0, +v.ended || 0) : 0;
  function pick(k, m, t) { // both phones changed the same item: the one that was worked on last, or that holds more
    if (typeof m === 'number' && typeof t === 'number') return Math.max(m, t); if (Array.isArray(m) && Array.isArray(t)) { const s = new Set(), l = m.concat(t).filter(x => { const y = text(x); return !s.has(y) && s.add(y); }); return l; }
    const a = when(m), b = when(t); if (a !== b) return a > b ? m : t; if (isMap(m) && isMap(t) && (m.n || t.n)) return (m.n || 0) >= (t.n || 0) ? m : t; return t;
  }
  /* base: marks() of what both had. { v, clash: [[path, mine, theirs]] } A deletion on one side stands unless the other side changed nothing it could lose. */
  function merge(k, base, mine, theirs) {
    const clash = []; base = base || {};
    const had = p => p in base || Object.keys(base).some(x => x.indexOf(p + SEP) === 0), same = (v, p, d) => { const o = {}; (function walk(v, p, d) { if (d > 0 && isMap(v)) Object.keys(v).forEach(x => walk(v[x], p + SEP + x, d - 1)); else if (d > 0 && idList(v)) v.forEach(x => walk(x, p + SEP + '#' + x.id, 0)); else o[p] = hash(text(v) || ''); })(v, p, d); return Object.keys(o).every(x => base[x] === o[x]); };
    const join = (m, t, p, d) => {
      if (m === undefined && t === undefined) return undefined; if (m !== undefined && t !== undefined && text(m) === text(t)) return m;
      if (m === undefined) return had(p) ? undefined : t; if (t === undefined) return had(p) ? undefined : m;
      if (d > 0 && isMap(m) && isMap(t)) { const o = {}; [...new Set(Object.keys(t).concat(Object.keys(m)))].forEach(x => { const v = join(m[x], t[x], p + SEP + x, d - 1); if (v !== undefined) o[x] = v; }); return o; }
      if (d > 0 && (idList(m) || idList(t)) && Array.isArray(m) && Array.isArray(t)) { const M = {}, T = {}; m.forEach(x => { M[x.id] = x; }); t.forEach(x => { T[x.id] = x; }); return [...new Set(t.concat(m).map(x => x.id))].map(id => join(M[id], T[id], p + SEP + '#' + id, 0)).filter(x => x !== undefined); }
      if (had(p) && same(t, p, d)) return m; if (had(p) && same(m, p, d)) return t;
      const v = pick(k, m, t); if (TELL.test(k)) clash.push([p.split(SEP).slice(1), m, t]); return v;
    };
    return { v: join(mine, theirs, '', depth(k)), clash };
  }

  /* ---------- keeping the phones the same ----------
     dqp.s.<owner> = { since, revs: { key: revision }, at }     dqp.b.<owner>|<key> = marks of the version both sides have
     dqp.d.<owner>|<key> = changed here and not yet confirmed   dqp.x.<owner>|<event> = undone here   dqp.a.<owner>|<month> = events the server has */
  const o = () => X.who, SK = () => 'dqp.s.' + o(), st0 = () => JSONget(SK()) || { since: 0, revs: {}, at: 0 }, parse = r => { if (r == null) return undefined; try { return JSON.parse(r); } catch (e) { return { '~raw': r }; } }, unparse = v => isMap(v) && '~raw' in v ? v['~raw'] : JSON.stringify(v), here = k => raw.get(X.pre + k);
  const write = (k, v) => X.quietly(() => { if (v === undefined) localStorage.removeItem(k); else localStorage.setItem(k, unparse(v)); });
  const dirty = () => raw.keys('dqp.d.' + o() + '|').map(k => k.slice(('dqp.d.' + o() + '|').length)), clean = k => raw.del('dqp.d.' + o() + '|' + k), soil = k => raw.set('dqp.d.' + o() + '|' + k, '1');
  const EH = id => hash(id).slice(0, 11), acks = m => new Set((raw.get('dqp.a.' + o() + '|' + m) || '').split(',').filter(Boolean)), acked = (m, ids) => { const s = acks(m); ids.forEach(id => s.add(EH(id))); raw.set('dqp.a.' + o() + '|' + m, [...s].join(',')); };
  const monthOf = e => 'dq.ev.' + new Date(e.t - (e.tz || 0) * 6e4).toISOString().slice(0, 7);
  const wire = e => { const x = { id: e.id }; ['k', 't', 'tz', 'ses', 'ck', 'tp', 'q', 'cq', 'md', 'secs', 'out', 'fl', 'n', 'x'].forEach(f => { if (e[f]) x[f] = e[f]; }); return x; };
  const waiting = () => dirty().length + raw.keys('dqp.x.' + o() + '|').length;
  let busy = null, state = 'idle', last = '';
  const say = (s, m) => { state = s; last = m || ''; try { window.dispatchEvent(new CustomEvent('dq:sync', { detail: { state: s } })); } catch (e) { } };

  async function round(first, part) {
    const P = window.DQP, s = st0(), me = o(), sent = {}, docs = [], evs = [], months = [];
    if (!part) for (const k of dirty()) {
      if (k.indexOf('dq.ev.') === 0) { months.push(k); continue; } if (docs.length >= 100) continue; const r = here(k); sent[k] = r;
      const v = parse(r), d = { k, base: s.revs[k] || 0 }; if (v !== undefined) d.v = v; if (v === undefined && !s.revs[k]) { clean(k); continue; } docs.push(d);
    }
    const drops = part ? [] : raw.keys('dqp.x.' + me + '|').slice(0, 500), texts = {};
    if (months.length) { const all = P.events(); for (const m of months) { texts[m] = here(m); const a = acks(m); for (const e of all) if (monthOf(e) === m && !(e.fl & P.FLAGS.VALID) && !a.has(EH(e.id))) { if (evs.length >= 800) break; evs.push(e); } } }
    const j = await rpc('dq_sync', { p_since: s.since, p_docs_since: first, p_events: evs.map(wire), p_docs: docs, p_drop: drops.map(k => k.slice(('dqp.x.' + me + '|').length)), p_owner: me });
    if (o() !== me || uid() !== me || j.owner !== me) throw fail('The account changed.', { changed: true });
    // what the server has now
    const by = {}; evs.forEach(e => { (by[monthOf(e)] = by[monthOf(e)] || []).push(e.id); }); Object.keys(by).forEach(m => acked(m, by[m])); if (evs.length < 800) months.forEach(m => { if (here(m) === texts[m]) clean(m); }); drops.forEach(raw.del);
    const seen = new Set(j.events.map(e => e.id)), n = st0(); let changed = 0, more = evs.length >= 800 || docs.length >= 100;
    j.saved.forEach(d => { if (d.rev > (s.revs[d.k] || 0) || !(d.k in n.revs)) { n.revs[d.k] = d.rev; const v = parse(sent[d.k]); if (v === undefined || depth(d.k) === 0 && !TELL.test(d.k)) raw.set('dqp.b.' + me + '|' + d.k, JSON.stringify(v === undefined ? {} : marks(d.k, v))); else raw.set('dqp.b.' + me + '|' + d.k, JSON.stringify(marks(d.k, v))); } if (here(d.k) === sent[d.k]) clean(d.k); });
    // what other devices did
    const gone = j.events.filter(e => e.gone).map(e => e.id), add = j.events.filter(e => !e.gone).map(e => { const x = Object.assign({}, e); delete x.gone; return x; });
    if (gone.length && P.events().some(e => gone.includes(e.id))) { X.quietly(() => { const ch = {}; P.drop(gone, ch, true); window.DQCore.commit(ch); P.settle([]); }); changed++; }
    if (add.length) { const r = X.quietly(() => P.absorb(add)); if (r === false) { put(SK(), Object.assign(n, { since: 0 })); await rebuild(); return { more: false, changed: 1 }; } changed += r.length; const g = {}; add.forEach(e => { (g[monthOf(e)] = g[monthOf(e)] || []).push(e.id); }); Object.keys(g).forEach(m => acked(m, g[m])); }
    const take = d => {
      if (!X.travels(d.k)) return; const mine = parse(here(d.k)), isDirty = raw.get('dqp.d.' + me + '|' + d.k) != null, base = JSONget('dqp.b.' + me + '|' + d.k), theirs = d.gone ? undefined : d.v; let v = theirs, clash = [];
      if (isDirty && text(mine) !== text(theirs)) {
        if (d.gone) { if (mine !== undefined && Math.max(+mine.started || 0, when(mine)) > (d.at || 0) && WHOLE.test(d.k)) v = mine; } // started again after it was deleted elsewhere
        else if (mine === undefined) v = undefined; // deleted here
        else { const r = merge(d.k, base, mine, theirs); v = r.v; clash = r.clash; }
      }
      n.revs[d.k] = d.rev; raw.set('dqp.b.' + me + '|' + d.k, JSON.stringify(theirs === undefined ? {} : marks(d.k, theirs)));
      if (text(v) !== text(mine)) { write(d.k, v); changed++; } if (text(v) !== text(theirs)) { soil(d.k); more = true; } else clean(d.k);
      if (clash.length) { const l = JSONget('dqp.c.' + me) || []; clash.forEach(c => l.unshift({ id: hash(d.k + text(c)), k: d.k, p: c[0], mine: c[1], theirs: c[2], at: Date.now() })); put('dqp.c.' + me, l.filter((x, i) => l.findIndex(y => y.id === x.id) === i).slice(0, 30)); }
    };
    j.clash.forEach(take); j.docs.filter(d => d.rev > (n.revs[d.k] || 0)).forEach(take);
    n.since = j.top; n.at = Date.now(); put(SK(), n); if (seen.size) changed += settle(j.events);
    return { more: more || j.more, changed, part: j.more && !more };
  }
  // Counts that are only a view of the events are worked out again for the questions that came in.
  function settle(list) {
    const P = window.DQP, cks = new Set(list.filter(e => e.k === 'a' && e.ck).map(e => e.ck)); if (!cks.size) return 0; const n = {}, days = {}; let ch = 0;
    P.events().forEach(e => { if (e.k !== 'a') return; days[e.day] = (days[e.day] || 0) + 1; if (e.fl & P.FLAGS.PLAIN) return; const c = n[e.ck] = n[e.ck] || {}, q = c[e.q] = c[e.q] || [0, 0]; q[0]++; q[1] += e.out; });
    cks.forEach(ck => { const k = 'dq.rec.' + ck, r = parse(here(k)); if (!isMap(r)) return; let hit = 0; Object.keys(r).forEach(id => { const x = (n[ck] || {})[id]; if (x && (r[id].n !== x[0] || r[id].c !== x[1])) { r[id].n = x[0]; r[id].c = x[1]; hit++; } }); if (hit) { write(k, r); soil(k); ch++; } });
    const d = parse(here('dq.days')) || {}; let hit = 0; Object.keys(days).forEach(x => { if (d[x] !== days[x]) { d[x] = days[x]; hit++; } }); if (hit) { write('dq.days', d); soil('dq.days'); ch++; } return ch;
  }
  async function rebuild() { // study arrived from before the months this phone has already folded together
    const all = []; let s = 0; for (let i = 0; i < 100; i++) { const j = await rpc('dq_sync', { p_since: s, p_owner: o(), p_docs_since: 9e15 }); all.push(...j.events.filter(e => !e.gone)); if (!j.more) break; s = j.top; }
    const own = window.DQP.events().filter(e => !acks(monthOf(e)).has(EH(e.id))).map(wire); X.quietly(() => window.DQP.rebuild(all.concat(own)));
  }
  /* Sends and fetches until there is nothing left. Calls made meanwhile join the one that is running. */
  function sync() {
    if (!on() || !uid() || uid() !== o()) return Promise.resolve(0); if (busy) return busy;
    busy = lock('dqp-sync-' + o(), async () => { say('busy'); let changed = 0, part = false; const first = st0().since; for (let i = 0; i < 60; i++) { const r = await round(first, part); changed += r.changed; part = r.part; if (!r.more) break; } const s = st0(); s.at = Date.now(); put(SK(), s); if (changed) try { window.dispatchEvent(new CustomEvent('dq:synced', { detail: { n: changed } })); } catch (e) { } finishImport(); say('ok'); return changed; })
      .catch(e => { say(e.out ? 'out' : e.offline ? 'offline' : 'error', e.message); throw e; }).finally(() => { busy = null; });
    return busy;
  }

  /* ---------- what a guest did before signing in ----------
     copied into the account on this phone and sent. The guest's own copy goes only when the server has confirmed all of it, so an
     interruption at any point can simply be repeated: the same events and records join to the same result. */
  const guestKeys = () => raw.keys('p1.guest|').filter(k => { const n = k.slice(9); return n.indexOf('dq.ev.') === 0 || X.travels(n); });
  const guestHas = () => raw.keys('p1.guest|dq.ev.').length > 0 || raw.keys('p1.guest|dq.cards').length > 0 || raw.keys('p1.guest|dq.save.').length > 0;
  async function takeGuest() {
    if (X.guest) throw fail('Sign in first.'); put('dqp.imp', { to: o() }); const P = window.DQP; let list = [];
    for (const k of guestKeys()) { const n = k.slice(9), g = parse(raw.get(k)); if (n.indexOf('dq.ev.') === 0) { list = list.concat(P.unpack(g)); continue; } const mine = parse(here(n)), v = mine === undefined ? g : merge(n, {}, mine, g).v; if (text(v) !== text(mine)) { write(n, v); soil(n); } }
    if (list.length) { const add = P.absorb(list); (add || []).forEach(e => soil(monthOf(e))); settle(list); }
    await files('guest', o());
  }
  const files = (from, to) => new Promise(ok => { const open = (n, f) => { const q = IDBFactory.prototype.open.call(indexedDB, n, 1); q.onupgradeneeded = () => q.result.createObjectStore('files'); q.onsuccess = () => f(q.result); q.onerror = () => ok(); }; try { open(X.DB(from), a => { const tx = a.transaction('files'), S = tx.objectStore('files'), k = S.getAllKeys(), v = S.getAll(); tx.oncomplete = () => { a.close(); if (!k.result.length) return ok(); open(X.DB(to), b => { const w = b.transaction('files', 'readwrite'), T = w.objectStore('files'); k.result.forEach((x, i) => T.put(v.result[i], x)); w.oncomplete = w.onabort = () => { b.close(); ok(); }; }); }; }); } catch (e) { ok(); } });
  function finishImport() { const i = JSONget('dqp.imp'); if (!i || i.to !== o() || waiting()) return; raw.del('dqp.imp'); X.wipe('guest'); }
  const importing = () => { const i = JSONget('dqp.imp'); return !!i && i.to === X.who; };

  /* ---------- leaving ----------
     Signing out removes this account's study from the phone once the server has it. If something is still unsent it stays, out of
     sight, until this account signs in here again. */
  async function signOut(all) {
    const me = o(), s = session(); let kept = 0; if (!X.guest) { try { await sync(); } catch (e) { } kept = waiting(); }
    try { if (s) await auth('/logout?scope=' + (all ? 'global' : 'local'), {}, await token()); } catch (e) { if (all && !e.out) throw e; } // signing out everywhere must reach the server
    raw.del(AUTH); X.use('guest'); if (!kept && !X.guest) await X.wipe(me); return { kept };
  }
  async function forgetMe() { const me = o(); raw.del(AUTH); X.use('guest'); if (!X.guest) await X.wipe(me); }
  const clashes = () => JSONget('dqp.c.' + o()) || [];
  /* side 'mine' or 'theirs': the version to keep. */
  function settleClash(id, side) {
    const l = clashes(), c = l.find(x => x.id === id); if (!c) return; const v = parse(here(c.k)), want = c[side]; put('dqp.c.' + o(), l.filter(x => x.id !== id));
    if (!c.p.length) localStorage.setItem(c.k, unparse(want)); else if (isMap(v)) { let at = v; const p = c.p.slice(), z = p.pop(); p.forEach(x => { at = at && at[x]; }); if (Array.isArray(at)) { const i = at.findIndex(x => '#' + x.id === z); if (i >= 0) at[i] = want; } else if (at) at[z] = want; localStorage.setItem(c.k, unparse(v)); }
  }
  window.DQAcct = { on, conf: C, session, uid, signUp, signIn, recover, again, google, arrived, token, rpc, user, reauth, merge, marks, hash, sync, waiting, state: () => ({ state, last, at: st0().at }), guestHas, takeGuest, importing, signOut, forgetMe, clashes, settleClash, fail };
})();
