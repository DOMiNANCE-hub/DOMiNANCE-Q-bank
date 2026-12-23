/* Sample mode, for testing only. sample.html loads this file before anything else, and neither file is part of a release
   (.vercelignore). It gives the app a store of its own, so nothing here can reach a student's real progress and nothing real can
   reach this page:
   - localStorage and sessionStorage are replaced by copies kept in this tab under "dqs:", with made-up study in them;
   - pictures and card decks go to databases named "sample-…", and offline downloads are off;
   - every request that could change something or reach a server is refused.
   If the browser does not allow the replacement, sample mode does not start. Exit removes everything it made. docs/sample.md */
(() => {
  'use strict';
  const real = window.sessionStorage, P0 = 'dqs:', stop = why => { document.documentElement.innerHTML = '<body style="font:17px/1.5 system-ui;padding:32px;max-width:40em;margin:auto"><h1>Sample mode could not start</h1><p>' + why + ' Your own progress has not been touched.</p><p><a href="./">Back to DOMiNANCE</a></p></body>'; throw Error('sample mode stopped'); };
  function shim(kind) {
    const pre = P0 + kind + ':', keys = () => Object.keys(real).filter(k => k.indexOf(pre) === 0).map(k => k.slice(pre.length));
    const o = { getItem: k => real.getItem(pre + k), setItem: (k, v) => { if (!window.DQSAMPLEOFF) real.setItem(pre + k, String(v)); }, removeItem: k => { real.removeItem(pre + k); }, key: i => { const l = keys(); return i < l.length ? l[i] : null; }, clear: () => { keys().forEach(k => real.removeItem(pre + k)); } };
    return new Proxy(o, { get: (t, k) => k === 'length' ? keys().length : k in t ? t[k] : typeof k === 'string' ? real.getItem(pre + k) || undefined : undefined, ownKeys: () => keys(), getOwnPropertyDescriptor: (t, k) => typeof k === 'string' && real.getItem(pre + k) != null ? { value: real.getItem(pre + k), enumerable: true, configurable: true, writable: true } : undefined });
  }
  const boxes = { localStorage: shim('l'), sessionStorage: shim('s') };
  try { Object.keys(boxes).forEach(k => Object.defineProperty(window, k, { value: boxes[k], configurable: false, writable: false })); } catch (e) { stop('This browser does not allow a separate store.'); }
  if (window.localStorage !== boxes.localStorage || window.sessionStorage !== boxes.sessionStorage) stop('This browser does not allow a separate store.');

  /* ---------- nothing leaves, nothing is shared ---------- */
  const idb = window.indexedDB, fetch0 = window.fetch.bind(window), DB = 'sample-dq-cards';
  try { Object.defineProperty(window, 'indexedDB', { value: { open: (n, v) => idb.open('sample-' + n, v), deleteDatabase: n => idb.deleteDatabase('sample-' + n) } }); Object.defineProperty(window, 'caches', { value: undefined }); } catch (e) { stop('This browser does not allow a separate store.'); }
  if (window.caches) stop('This browser does not allow separate downloads.');
  try { Object.defineProperty(navigator, 'serviceWorker', { value: { controller: null, addEventListener() { }, register: () => Promise.reject(Error('sample')), ready: new Promise(() => { }) } }); } catch (e) { }
  navigator.sendBeacon = () => false; window.XMLHttpRequest = undefined;
  // Draft chapters bring their own versions of a few lists. sample/files.json names them; it exists only in a private test build.
  const base = location.pathname.replace(/(breakdowns\/)?[^/]*$/, ''); // the app's folder, from its own page or from the reader's
  let list = null; const extra = () => list || (list = fetch0(base + 'sample/files.json').then(r => r.ok ? r.json() : []).catch(() => []));
  window.fetch = async (u, o) => {
    const url = new URL(typeof u === 'string' ? u : u.url, location.href), m = ((o && o.method) || 'GET').toUpperCase();
    if (url.origin !== location.origin || m !== 'GET' || url.pathname.startsWith('/api/')) throw TypeError('Sample mode does not send anything');
    const path = url.pathname.startsWith(base) ? url.pathname.slice(base.length) : '', deck = path.match(/^data\/decks\/([\w.-]+)\.json$/);
    if (!deck) return fetch0((await extra()).includes(path) ? base + 'sample/' + path : u, o);
    // The draft decks are not in the repository. They are looked for in sample/decks/, which only a private test build has.
    if (deck[1] !== 'index') return fetch0(base + 'sample/decks/' + deck[1] + '.json');
    const r = await fetch0(base + 'data/decks/index.json').then(x => x.json()).catch(() => ({ decks: [] })), d = await fetch0(base + 'sample/decks/index.json').then(x => x.ok ? x.json() : { decks: [] }).catch(() => ({ decks: [] }));
    // Cards are shown only with an approval. This one says plainly that nobody has given it, and exists in this tab alone.
    return new Response(JSON.stringify({ v: 1, decks: (r.decks || []).concat((d.decks || []).map(x => Object.assign({}, x, { title: 'Draft: ' + x.title, approved: { by: 'Nobody yet. Draft for testing' } }))) }), { headers: { 'Content-Type': 'application/json' } });
  };

  /* ---------- made-up study ---------- */
  const DAY = 864e5, set = (k, v) => localStorage.setItem(k, JSON.stringify(v)), get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const PLAN = [['hb2/physiology', 'data/physiology/cvs-curated.json', .74], ['hb2/anatomy', 'data/anatomy/gross-curated.json', .6], ['hb2/anatomy', 'data/anatomy/micro-curated.json', .48], ['hb2/biochemistry.sem1', 'data/biochem/sem1-curated.json', .55]];
  async function seed() {
    let x = 20261223; const rnd = () => (x = (x * 48271) % 2147483647) / 2147483647, now = Date.now(), ev = [], rec = {}, days = {}, P = window.DQP, F = P.FLAGS, C = window.DQCore;
    for (const [n, [ck, file, good]] of PLAN.entries()) {
      const j = await fetch0(file).then(r => r.json()).catch(() => ({ questions: [] })), by = {}; (j.questions || []).forEach(q => { const t = q.topicId || q.topic; if (t && /single|true|sba|tf/i.test(q.type || 'single')) (by[t] || (by[t] = [])).push(q.id); }); const T = Object.keys(by).filter(t => by[t].length >= 12).slice(0, 5); if (!T.length) continue;
      for (let d = 44; d >= 0; d--) { if ([6, 19, 31].includes(d) || (d > 0 && rnd() < .45)) continue; const i = Math.floor(rnd() * T.length), t = T[i], ids = by[t].slice(0, 26); for (let k = 0; k < 12; k++) { const id = ids[Math.floor(rnd() * ids.length)], at = now - d * DAY - 5e6 - n * 9e5 + k * 4e4, ok = rnd() < good - i * .07 + (44 - d) * .006 ? 1 : 0; ev.push({ k: 'a', ses: 'sample-' + n + '-' + d, q: id, ck, tp: t, md: 'go', t: at, secs: 20 + Math.floor(rnd() * 40), out: ok }); const o = (rec[ck] || (rec[ck] = {}))[id] || (rec[ck][id] = { n: 0, c: 0 }); o.n++; o.c += ok; o.ok = ok; o.at = at; days[C.dayOf(at)] = (days[C.dayOf(at)] || 0) + 1; } }
    }
    for (let d = 40; d >= 0; d--) if (![6, 19, 31].includes(d)) for (let k = 0; k < 8; k++) ev.push({ k: 'c', ses: 'sample-c' + d, q: 'sample-card-' + Math.floor(rnd() * 80), n: k + 1, md: 'review', t: now - d * DAY - 9e6 + k * 9000, secs: 9, out: rnd() < .7 ? 3 : Math.floor(rnd() * 3), fl: F.SCHED });
    [[30, 24], [16, 29], [4, 33]].forEach(([d, g]) => ev.push({ k: 'm', ses: 'sample-m' + d, q: 'sample-seed-' + d, ck: 'hb2/physiology', md: 'qb', t: now - d * DAY - 3e6, x: [g, 40, 38, 40] }));
    ev.sort((a, b) => a.t - b.t); set('dq.pg', Object.assign(get('dq.pg', {}), { at: now - 45 * DAY })); P.record(ev); Object.keys(rec).forEach(ck => set('dq.rec.' + ck, rec[ck])); set('dq.days', days);
    set('dq.name', 'Sample'); set('dq.me', { show: 'Sample Student', user: 'sample_student', av: 'sunrise', pins: ['streak-7'], hide: {} }); set('dq.goals', { on: 1, q: 20, c: 20, m: 30, days: [0, 1, 2, 3, 4, 5, 6], rem: 1, at: now - 20 * DAY });
    const st = P.state(), told = {}; P.achievements().forEach(a => { if (a.at) told[a.id] = a.at; }); set('dq.lvl', { level: P.level(st.xp).level, at: now - DAY, told });
  }

  /* ---------- made-up students and badges ---------- */
  const PEOPLE = { me: ['Sample Student', 'sample_student'], ama: ['Ama Test', 'ama_test', 7], kofi: ['Kofi Test', 'kofi_test', 12], esi: ['Esi Test', 'esi_test', 4], yaw: ['Yaw Test', 'yaw_test', 9], abena: ['Abena Test', 'abena_test', 15], blocked: ['Blocked Test', 'blocked_test', 3] };
  let R = null; const world = () => { const w = get('dq.sample.friends', null); return w || { people: Object.fromEntries(Object.keys(PEOPLE).map(k => [k, { name: PEOPLE[k][0], username: PEOPLE[k][1], level: PEOPLE[k][2] || 1, league: 'Sample league', matches: [] }])), links: { 'ama|me': { by: 'me', s: 'on', at: 1 }, 'ama|kofi': { by: 'ama', s: 'on', at: 1 }, 'esi|me': { by: 'esi', s: 'asked', at: 1 } }, blocks: { 'me|blocked': 1 } }; };
  const st0 = world(), rules = () => R || (R = window.DQFriends.rules(st0)), keep = x => { set('dq.sample.friends', st0); return x; }, two = f => id => keep(rules()[f]('me', id));
  const friends = { person: id => st0.people[id], status: id => rules().status('me', id), mutual: id => rules().mutual('me', id), search: q => rules().search('me', q), friends: () => rules().friends('me'), asked: () => rules().asked('me'), sent: () => rules().sent('me'), blocks: () => rules().blocks('me') };
  ['ask', 'accept', 'decline', 'cancel', 'remove', 'block', 'unblock', 'dare', 'report'].forEach(f => { friends[f] = two(f); });
  window.DQAccount = { sample: true, friends, line: () => 'Sample account. Nothing here is real.', grants: () => (b => b ? [{ badge: b, at: Date.now() - 9 * DAY, year: 2026, sig: 'sample' }] : [])(get('dq.sample.badge', 'pioneer')), arena: () => ({ xp: 420, league: 'Sample league', rating: 1040, matches: [{ won: true, against: 'Ama Test', at: Date.now() - 2 * DAY }, { won: false, against: 'Kofi Test', at: Date.now() - 5 * DAY }] }), notes: () => friends_asked().map(id => ({ id: 'f-' + id, kind: 'friend', title: st0.people[id].name + ' wants to be friends', sub: 'Sample request', href: '#/arena/friends' })) };
  const friends_asked = () => Object.keys(st0.links).filter(k => st0.links[k].s === 'asked' && st0.links[k].by !== 'me' && k.split('|').includes('me')).map(k => k.split('|').find(x => x !== 'me'));

  /* ---------- the bar that says so, on every page ---------- */
  const wipe = () => { Object.keys(real).filter(k => k.indexOf(P0) === 0).forEach(k => real.removeItem(k)); return new Promise(ok => { const q = idb.deleteDatabase(DB); q.onsuccess = q.onerror = q.onblocked = () => ok(); setTimeout(ok, 1500); }); };
  function bar() {
    const b = document.createElement('div'), css = document.createElement('style'); css.textContent = '#smode{position:sticky;top:0;z-index:80;display:flex;align-items:center;gap:8px;padding:6px 12px;background:#7a1fa2;color:#fff;font:600 13px/1.3 Inter,system-ui,sans-serif}#smode b{flex:1;white-space:nowrap}#smode select{min-width:0;flex:0 1 120px;font-size:13px!important}:root{--topbar:49px}#smode b span{font-weight:500}@media(max-width:560px){#smode b span{display:none}}#smode button,#smode select{min-height:36px;padding:4px 10px;border:1px solid rgba(255,255,255,.6);border-radius:9px;background:rgba(0,0,0,.18);color:#fff;font:inherit}#smode option{color:#000}'; document.head.appendChild(css);
    b.id = 'smode'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', 'Sample mode'); b.innerHTML = '<b>Sample mode<span>. Made-up study, not yours. Decks and new chapters are drafts.</span></b><select aria-label="Sample badge"><option value="">No badge</option>' + ['founder', 'team', 'official', 'pioneer', 'verified', 'distinguished', 'plus'].map(x => '<option' + (x === get('dq.sample.badge', 'pioneer') ? ' selected' : '') + '>' + x + '</option>').join('') + '</select><button data-s="reset">Reset</button><button data-s="exit">Exit</button>';
    b.addEventListener('click', async e => { const s = e.target.dataset.s; if (!s) return; e.stopPropagation(); window.DQSAMPLEOFF = true; await wipe(); if (s === 'exit') location.replace(READER ? '../' : './'); else if (READER) location.replace('../sample.html'); else { location.hash = ''; location.reload(); } }); b.addEventListener('change', e => { set('dq.sample.badge', e.target.value); if (window.DQ) window.DQ.render(); }); document.body.insertBefore(b, document.body.firstChild);
  }
  // The reader has a sample page of its own in a private test build (editor/sample.py), with this file loaded first. Links between
  // the two are pointed at their sample pages, and any other page is refused, so that a link can never leave sample mode unnoticed.
  const READER = /\/breakdowns\//.test(location.pathname), reader = READER ? Promise.resolve(true) : fetch0('breakdowns/sample.html', { method: 'HEAD' }).then(r => r.ok, () => false); let hasReader = READER; reader.then(x => { hasReader = x; });
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href]'); if (!a || a.hasAttribute('download') || /^(#|blob:|data:)/.test(a.getAttribute('href'))) return;
    const u = new URL(a.getAttribute('href'), location.href), home = location.pathname.replace(/(breakdowns\/)?[^/]*$/, ''), p = u.pathname; if (u.origin !== location.origin || p === location.pathname) return;
    if (p.startsWith(home + 'breakdowns/') && /\/(index\.html)?$/.test(p) && hasReader) { a.setAttribute('href', home + 'breakdowns/sample.html' + u.search + u.hash); return; }
    if (READER && (p === home || p === home + 'index.html' || p === home + 'sample.html')) { a.setAttribute('href', home + 'sample.html' + u.search + u.hash); return; }
    if (a.target === '_blank') return; e.preventDefault(); e.stopImmediatePropagation(); if (window.DQ) window.DQ.toast('This part opens from the app itself. Exit sample mode first.');
  }, true);

  const add = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.body.appendChild(s); });
  if (READER) document.addEventListener('DOMContentLoaded', bar);
  window.DQSAMPLE = async list => { const fresh = !get('dq.sample.on', 0); if (fresh) { set('dq.year', 'hb2'); set('dq.installDismissed', true); } bar(); for (const s of list) { await add(s); if (s.indexOf('pg-core') >= 0 && fresh) { await seed(); set('dq.sample.on', 1); } } };
})();
