/* Friends in Arena. The rules are here, on their own, so that the server of Batch 09 and the tests can use the same ones. The
   screen works only with window.DQAccount.friends, the service that will come with accounts. Without it the page says so: there
   is no list of real students on this device, and none is made up. docs/profile.md. */
(() => {
  'use strict';
  const D = window.DQ, { esc, I, wrap, seal, nav, toast } = D || {};
  /* state: { me, people: { id: { name, username, avatar, ... public card } }, links: { "a|b": { by, s: 'asked' | 'on', at } }, blocks: { "a|b": at }, dares: [], reports: [] }
     Every step returns { ok } or { err }. Blocking works both ways: neither person finds, asks or challenges the other. */
  const pair = (a, b) => [a, b].sort().join('|');
  function rules(st, now) {
    now = now || (() => Date.now()); ['people', 'links', 'blocks'].forEach(k => { st[k] = st[k] || {}; }); st.dares = st.dares || []; st.reports = st.reports || [];
    const blocked = (a, b) => !!(st.blocks[a + '|' + b] || st.blocks[b + '|' + a]), link = (a, b) => st.links[pair(a, b)], friends = a => Object.keys(st.links).filter(k => st.links[k].s === 'on' && k.split('|').includes(a)).map(k => k.split('|').find(x => x !== a)), clean = q => String(q || '').trim().replace(/^@/, '').toLowerCase();
    const can = (a, b) => a === b ? 'That is you' : !st.people[b] ? 'This person could not be found' : blocked(a, b) ? 'This person could not be found' : ''; // a block is never announced
    const o = {
      status: (a, b) => a === b ? 'me' : st.blocks[a + '|' + b] ? 'blocked' : (l => !l ? 'none' : l.s === 'on' ? 'friend' : l.by === a ? 'sent' : 'asked')(link(a, b)),
      search: (a, q) => { q = clean(q); return q.length < 2 ? [] : Object.keys(st.people).filter(b => b !== a && !blocked(a, b) && (clean(st.people[b].username).includes(q) || clean(st.people[b].name).includes(q))).slice(0, 20); },
      mutual: (a, b) => blocked(a, b) ? [] : friends(a).filter(x => friends(b).includes(x) && !blocked(a, x)), friends: a => friends(a).filter(b => !blocked(a, b)),
      asked: a => Object.keys(st.links).filter(k => st.links[k].s === 'asked' && st.links[k].by !== a && k.split('|').includes(a)).map(k => k.split('|').find(x => x !== a)).filter(b => !blocked(a, b)), sent: a => Object.keys(st.links).filter(k => st.links[k].s === 'asked' && st.links[k].by === a).map(k => k.split('|').find(x => x !== a)),
      ask: (a, b) => { const e = can(a, b), l = link(a, b); if (e) return { err: e }; if (l && l.s === 'on') return { err: 'You are already friends' }; if (l && l.by === a) return { err: 'You already asked' }; if (l) { l.s = 'on'; l.at = now(); return { ok: 'friend' }; } st.links[pair(a, b)] = { by: a, s: 'asked', at: now() }; return { ok: 'sent' }; },
      accept: (a, b) => { const l = link(a, b); if (can(a, b) || !l || l.s !== 'asked' || l.by === a) return { err: 'This request is no longer there' }; l.s = 'on'; l.at = now(); return { ok: 'friend' }; },
      decline: (a, b) => { const l = link(a, b); if (!l || l.s !== 'asked' || l.by === a) return { err: 'This request is no longer there' }; delete st.links[pair(a, b)]; return { ok: 'none' }; },
      cancel: (a, b) => { const l = link(a, b); if (!l || l.s !== 'asked' || l.by !== a) return { err: 'This request is no longer there' }; delete st.links[pair(a, b)]; return { ok: 'none' }; },
      remove: (a, b) => { const l = link(a, b); if (!l || l.s !== 'on') return { err: 'You are not friends' }; delete st.links[pair(a, b)]; st.dares = st.dares.filter(d => pair(d.from, d.to) !== pair(a, b)); return { ok: 'none' }; },
      block: (a, b) => { if (a === b || !st.people[b]) return { err: 'This person could not be found' }; st.blocks[a + '|' + b] = now(); delete st.links[pair(a, b)]; st.dares = st.dares.filter(d => pair(d.from, d.to) !== pair(a, b)); return { ok: 'blocked' }; },
      unblock: (a, b) => { if (!st.blocks[a + '|' + b]) return { err: 'Not blocked' }; delete st.blocks[a + '|' + b]; return { ok: 'none' }; }, blocks: a => Object.keys(st.blocks).filter(k => k.split('|')[0] === a).map(k => k.split('|')[1]),
      dare: (a, b) => { const e = can(a, b); if (e) return { err: e }; if (!link(a, b) || link(a, b).s !== 'on') return { err: 'You can challenge friends only' }; if (st.dares.some(d => d.from === a && d.to === b && d.s === 'open')) return { err: 'You already challenged them' }; st.dares.push({ id: 'd' + now() + st.dares.length, from: a, to: b, s: 'open', at: now() }); return { ok: 'sent' }; },
      report: (a, b, why) => { if (a === b || !st.people[b]) return { err: 'This person could not be found' }; if (st.reports.some(r => r.by === a && r.about === b && r.s === 'open')) return { err: 'You already reported them' }; st.reports.push({ by: a, about: b, why: String(why || '').slice(0, 200), at: now(), s: 'open' }); return { ok: 'reported' }; }
    }; return o;
  }

  const svc = () => window.DQAccount && window.DQAccount.friends || null, ui = () => nav.ui();
  const person = (s, id) => { const p = s.person(id) || {}, m = s.status(id), n = s.mutual(id).length, b = (act, l, main) => '<button class="btn small' + (main ? ' primary' : '') + '" data-a="frdo" data-v="' + act + '" data-id="' + esc(id) + '">' + l + '</button>'; return '<div class="friend"><span class="avatar">' + (p.face || I.user) + '</span><span class="txt"><b>' + esc(p.name) + '</b><small>@' + esc(p.username) + (p.level ? ' · Level ' + p.level : '') + (n ? ' · ' + D.plural(n, 'mutual friend') : '') + '</small></span><span class="fracts">' + ({ none: b('ask', 'Add', 1), sent: b('cancel', 'Cancel request'), asked: b('accept', 'Accept', 1) + b('decline', 'Decline'), friend: b('dare', 'Challenge', 1), blocked: b('unblock', 'Unblock') }[m] || '') + (m === 'blocked' ? '' : '<button class="iconbtn" data-a="frmore" data-id="' + esc(id) + '" aria-label="More about ' + esc(p.name) + '">' + I.more + '</button>') + '</span></div>'; };
  function list(s, q) { const block = (t, l) => l.length ? '<h2>' + t + '</h2>' + l.map(id => person(s, id)).join('') : ''; if (String(q || '').trim().length >= 2) { const l = s.search(q); const n = s.note ? s.note() : ''; return l.length ? l.map(id => person(s, id)).join('') : '<p class="empty">' + (esc(n) || 'Nobody found. Check the username.') + '</p>'; } return block('Requests', s.asked()) + block('Friends', s.friends()) + block('Waiting for an answer', s.sent()) + block('Blocked', s.blocks()) + (s.friends().length + s.asked().length ? '' : '<p class="empty">Search for a classmate by username to add your first friend.</p>'); }
  function view() {
    const s = svc(), A = window.DQAccount && window.DQAccount.need ? window.DQAccount : null, top = D.crumbs([{ label: 'Arena', href: '#/arena' }, { label: 'Friends' }]) + '<h1>Friends</h1>';
    if (!s) return wrap(top + '<section class="soonbox">' + seal('user', 'blue') + '<h2>Friends open with accounts</h2><p>' + (A ? 'Sign in and choose a username to find classmates and challenge them.</p><a class="btn primary" href="' + (A.need() === 'name' ? '#/account/name">Choose a username' : '#/account">Continue') + '</a>' : 'Finding classmates, requests and challenges need our server, which is not ready yet. Nothing is sent from this page.</p><a class="btn" href="#/profile/arena">See your Arena Profile</a>') + '</section>') + D.sheetHtml();
    return wrap(top + '<label class="searchbox">' + I.find + '<span class="sr">Search by username</span><input type="search" data-pf="fq" placeholder="Search by username" value="' + esc(ui().fq || '') + '"></label><div id="frout">' + list(s, ui().fq) + '</div>') + D.sheetHtml();
  }
  function sheet(sh, panel) { const s = svc(), p = s && s.person(sh.id); if (!p) return ''; const m = s.status(sh.id), row = (v, icon, tint, l, t) => '<button class="tile" data-a="frdo" data-v="' + v + '" data-id="' + esc(sh.id) + '">' + seal(icon, tint) + '<span class="txt"><b>' + l + '</b><small>' + t + '</small></span></button>'; return panel(esc(p.name), window.DQProfile.publicCard(p) + '<div class="tiles after">' + (m === 'friend' ? row('remove', 'x', 'blue', 'Remove friend', 'You can add each other again') : '') + row('report', 'flag', 'gold', 'Report', 'Tell DOMiNANCE about a name, picture or behaviour') + row('block', 'shield', 'red', 'Block', 'You will not find or challenge each other') + '</div>', 'friendsheet'); }
  const SAID = { sent: 'Request sent', friend: 'You are friends', none: 'Done', blocked: 'Blocked', reported: 'Report sent' };
  async function click(act, el) {
    const s = svc(), id = el.dataset.id, v = el.dataset.v; if (!s) return;
    if (act === 'frmore') { nav.sheet({ kind: 'frwho', id }); return; }
    if (act === 'frdo') { el.disabled = true; const x = await s[v](id); el.disabled = false; if (v === 'dare' && !x.err && !x.ok) return; toast(x.err || (v === 'dare' ? 'Challenge sent' : SAID[x.ok] || 'Done')); if (D.state().sheet && !x.err) nav.back(); else D.render(); }
  }
  function input(t) { ui().fq = t.value; document.getElementById('frout').innerHTML = list(svc(), t.value); }
  // A search answered by the server draws its results where the student is still typing.
  function show() { const o = document.getElementById('frout'); if (o && svc()) o.innerHTML = list(svc(), ui().fq); }
  window.DQFriends = { rules, view, sheet, click, input, show };
})();
