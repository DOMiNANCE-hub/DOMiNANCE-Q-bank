/* DOMiNANCE Flashcards: the tab, decks, browsing and the study screen. Loaded by app.js with fc-edit.js the first time it is needed.
   Records and rules are in fc-core.js, making and changing cards in fc-edit.js. Everything stored: docs/flashcards.md.
   Pages: #/flashcards, /decks, /explore, /explore/<topic>, /<deck>, /<deck>/browse, /run, /done, /new, /edit/<card>, /settings, /shared/<link>.
   #/flashcards/due/review and /<deck>/review, /learn, /practice start a session, for links made elsewhere and by older versions. */
(() => {
  'use strict';
  const C = window.DQCore, D = window.DQ, { esc, nl, store, I, wrap, toast, go, snd, seal, plural, norm, nav } = D;
  const S = () => D.state(), ui = () => nav.ui(), GOAL = 5, PAGES = ['decks', 'explore', 'run', 'done', 'new', 'edit', 'settings', 'shared'];
  const still = () => document.documentElement.dataset.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const page = r => !r.deck ? 'home' : PAGES.includes(r.deck) ? r.deck : r.mode === 'browse' ? 'browse' : 'deck';
  const render = () => D.render(), pick = l => l[Math.floor(Math.random() * l.length)];
  const attr = (a, more) => 'data-a="' + a + '"' + Object.keys(more || {}).map(k => ' data-' + k + '="' + esc(more[k]) + '"').join('');
  const btn = (a, l, more, cls) => '<button class="btn' + (cls ? ' ' + cls : '') + '" ' + attr(a, more) + '>' + l + '</button>';
  const tile = (a, more, icon, tint, t, s, off) => '<button class="tile" ' + attr(a, more) + (off ? ' disabled' : '') + '>' + seal(icon, tint) + '<span class="txt"><b>' + t + '</b>' + (s ? '<small>' + s + '</small>' : '') + '</span>' + I.chev + '</button>';

  /* ---------- pictures and deck files live in IndexedDB, because they are too big for the ordinary store ---------- */
  let dbp = null; const urls = {};
  const db = () => dbp || (dbp = new Promise((ok, no) => { const q = indexedDB.open('dq-cards', 1); q.onupgradeneeded = () => { q.result.createObjectStore('files'); }; q.onsuccess = () => ok(q.result); q.onerror = () => { dbp = null; no(q.error); }; }));
  const tx = (mode, f) => db().then(d => new Promise((ok, no) => { const t = d.transaction('files', mode), q = f(t.objectStore('files')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }));
  const file = { get: k => tx('readonly', s => s.get(k)), put: (k, v) => tx('readwrite', s => s.put(v, k)), del: k => tx('readwrite', s => s.delete(k)) };
  const imgUrl = async k => urls[k] || (urls[k] = await file.get('img:' + k).then(b => b ? URL.createObjectURL(b) : ''));
  const pic = (k, alt) => { const own = /^\.\/img\//.test(k); return '<button class="fcpic" data-a="fczoom" aria-label="Enlarge the picture"><img ' + (own ? 'src="' + esc(k) + '"' : 'data-img="' + esc(k) + '"') + ' alt="' + esc(alt || '') + '"></button>'; };
  function hydrate(root) { (root || document).querySelectorAll('img[data-img]:not([src])').forEach(async el => { let u = ''; try { u = await imgUrl(el.dataset.img); } catch (e) { } if (u) el.src = u; else { const m = document.createElement('p'); m.className = 'fcmiss'; m.textContent = 'This picture is no longer on this device.'; (el.closest('.occ,.fcpic') || el).replaceWith(m); } }); }

  /* ---------- DOMiNANCE decks: data/decks/index.json lists them, one file each ---------- */
  let shelf = null, lines = null;
  const goodDeck = d => d && d.id && d.file && d.n > 0 && d.approved && d.approved.by && D.courseFromKey(d.c);
  async function loadShelf() { if (shelf) return; const j = await D.getJSON('data/decks/index.json'); shelf = (j.decks || []).filter(goodDeck); }
  const shelfOf = y => (shelf || []).filter(d => { const r = D.routeFromKey(d.c); return r.year === y && D.mineOnly(r); });
  const broken = new Set(), got = {};
  // The words of a deck: from this device when they are here, from the site when they are not or when there is a newer edition.
  async function deckFile(d) {
    if (got[d.id] && got[d.id].rev >= (d.rev || 1)) return got[d.id]; let have = null; try { have = await file.get('deck:' + d.id); } catch (e) { }
    if (have && have.rev >= (d.rev || 1)) return got[d.id] = have;
    try { const from = d.file || ((shelf || []).find(x => x.id === d.id) || {}).file; if (!from) throw Error('gone'); const j = await D.getJSON(from), f = { rev: d.rev || 1, cards: j.cards }; return got[d.id] = f; } catch (e) { if (have) return got[d.id] = have; throw e; }
  }
  async function loadActive() {
    const on = C.active(); await Promise.all(Object.keys(on).filter(id => on[id].on).map(async id => {
      const now = (shelf || []).find(x => x.id === id), d = Object.assign({ id }, on[id], now || {});
      try { const was = got[id], f = await deckFile(d), at = (d.reads || [])[0] || d.topic; C.setCurated(id, at ? f.cards.map(c => c.topic ? c : Object.assign({ topic: at }, c)) : f.cards); // each card can open the chapter its deck goes with
        broken.delete(id); if (!was || was.rev !== f.rev) edition(id, d, f); } catch (e) { broken.add(id); }
    }));
  }
  // A newer edition: new cards join, and a card whose answer changed in meaning ("rv") is asked again today.
  function edition(id, d, f) {
    const on = C.active()[id]; file.put('deck:' + id, f).catch(() => {}); if (on.rev === f.rev) return; const ids = f.cards.map(c => c.id), rec = C.read(C.K.rec, {}), meta = C.read(C.K.meta, {}), t = C.today();
    f.cards.forEach(c => { if (c.rv > on.rev && rec[c.id]) { rec[c.id].due = Math.min(rec[c.id].due, t); if (rec[c.id].d === t) rec[c.id].d = t - 1; meta[c.id] = Object.assign({}, meta[c.id], { u: 1 }); } });
    const all = C.read(C.K.on, {}); all[id] = Object.assign({}, all[id], { rev: f.rev, title: d.title, ids }); C.commit({ [C.K.on]: all, [C.K.rec]: rec, [C.K.meta]: meta });
  }
  async function activate(list) {
    let n = 0; for (const d of list) { try { const f = await deckFile(d); C.setCurated(d.id, f.cards); await file.put('deck:' + d.id, f).catch(() => {}); if (C.activate(d, f.cards.map(c => c.id))) n++; } catch (e) { } }
    if (n < list.length) toast(n ? n + ' of ' + list.length + ' decks added. The others could not load.' : 'The deck could not load. Check your connection.'); return n;
  }
  async function ready(r) {
    await Promise.all([loadShelf().catch(() => {}), lines ? 0 : D.getJSON('data/nova.json').then(j => { lines = j; }, () => {}), D.loadLinks().catch(() => {}), D.loadTerms().catch(() => {})]); await loadActive();
    const p = page(r); if (p === 'new' || p === 'edit' || p === 'shared') await window.DQEdit.ready(r, p);
    if (r.deck && !PAGES.includes(r.deck) && ['review', 'learn', 'practice'].includes(r.mode)) { const scope = r.deck === 'due' ? { all: 1 } : { decks: [r.deck] }; if (r.deck === 'topic') { nav.swap('#/flashcards'); return false; } const mode = r.mode === 'practice' ? 'free' : r.mode; start({ mode, scope, label: r.deck === 'due' ? '' : deckTitle(r.deck) }, true); return false; }
    if (p === 'run' && !C.current()) { nav.swap('#/flashcards'); return false; }
    if (p === 'explore' && r.mode) { const l = shelfOf(r.year).filter(d => d.topic === r.mode); await Promise.all(l.map(d => deckFile(d).catch(() => {}))); }
    return true;
  }

  /* ---------- decks and cards as shown ---------- */
  const deckOf = id => { const d = C.own().decks.find(x => x.id === id); if (d) return Object.assign({ kind: d.from === 'shared' ? 'shared' : 'personal' }, d); const a = C.active()[id]; return a && a.on ? Object.assign({ id, kind: 'course' }, a) : null; };
  const deckTitle = id => (deckOf(id) || {}).title || '', courseName = ck => { const c = ck && D.courseFromKey(ck); return c ? c.title : ''; };
  const listDecks = () => C.own().decks.map(d => deckOf(d.id)).concat(Object.keys(C.active()).map(deckOf).filter(x => x && x.kind === 'course'));
  const cardsIn = d => C.deckIds(d), rich = (c, k) => c[k + 'h'] ? C.clean(c[k + 'h']) : nl(c[k] || '');
  const first = c => c.q || (c.o && !c.x) ? String(c.b).split('\n')[0] : c.b; // an older saved question kept its explanation under the answer
  const why = c => c.xh ? C.clean(c.xh) : c.x ? nl(c.x) : (c.q || c.o) && String(c.b).includes('\n') ? nl(String(c.b).split('\n').slice(1).join('\n')) : '';
  const answerHtml = c => c.bh ? C.clean(c.bh) : nl(first(c));
  const context = id => { const d = deckOf(C.deckOf(id)), c = C.card(id) || {}; return [courseName(c.c || (d && d.c)), d && d.title].filter(Boolean).join(' · '); };
  const lineOf = c => { const t = c.k === 'occ' ? c.f : c.k === 'cloze' ? C.clozeFace(c).f : c.f; return esc(t.length > 160 ? t.slice(0, 157) + '…' : t); };
  function readLink(c) { // where this card is taught, when that chapter can be opened
    const L = S().links || {}, t = c.g && D.terms()[c.g], at = k => L[k].topics.includes(c.topic) ? c.topic : D.breakdownOf(k, c.topic), own = c.topic && Object.keys(L).find(at), slug = own ? at(own) : t && t.s, ck = own || (slug && Object.keys(L).find(k => L[k].topics.includes(slug))); return ck ? '<a class="reportlink" data-read href="' + esc(D.readHref(ck, slug, c.sec || (t && t.h))) + '">' + I.study + 'Read the Breakdown</a>' : '';
  }
  // The picture with its covers. all: every label is hidden and the asked one stands out. one: only the asked one is hidden.
  function occHtml(c, shown, d) { // d: the draft being written, for its preview
    const n = d ? { img: d.img, w: d.w, h: d.hh, masks: d.masks, mode: d.mode } : C.own().notes[c.n]; if (!n) return '<p class="fcmiss">The picture of this card is missing.</p>'; const W = 1000, H = Math.round(1000 * n.h / n.w);
    const shape = (m, cls) => m.p ? '<path class="' + cls + '" d="M' + m.p.map(p => Math.round(p[0] * W) + ' ' + Math.round(p[1] * H)).join('L') + 'Z"/>' : '<rect class="' + cls + '" x="' + m.r[0] * W + '" y="' + m.r[1] * H + '" width="' + m.r[2] * W + '" height="' + m.r[3] * H + '" rx="8"/>';
    return '<div class="occ" data-a="fczoom" role="button" tabindex="0" aria-label="' + (shown ? 'Picture with the answer shown' : 'Picture with one part to name') + '. Enlarge"><img data-img="' + esc(n.img) + '" width="' + n.w + '" height="' + n.h + '" alt=""><svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' + n.masks.map(m => { const me = m.g === c.t; return me ? shape(m, shown ? 'okay' : 'ask') : n.mode === 'one' ? '' : shape(m, 'cover'); }).join('') + '</svg></div>';
  }
  const front = (c, d) => c.k === 'cloze' ? '<div class="fcq">' + C.clozeHtml(c, false) + '</div>' : c.k === 'occ' ? occHtml(c, false, d) + (c.f ? '<div class="fcq sm">' + rich(c, 'f') + '</div>' : '') : (c.fi || c.img ? pic(c.fi || c.img, 'Picture for this card') : '') + '<div class="fcq' + (c.f.length > 160 ? ' long' : '') + '">' + rich(c, 'f') + '</div>';
  const back = (c, d) => (c.k === 'cloze' ? '<div class="fcans">' + C.clozeHtml(c, true) + '</div>' : c.k === 'occ' ? occHtml(c, true, d) + '<div class="fcans">' + answerHtml(c) + '</div>' : '<div class="fcq sm">' + rich(c, 'f') + '</div><hr><div class="fcans">' + answerHtml(c) + '</div>' + (c.bi ? pic(c.bi, 'Picture for the answer') : ''));
  const extra = (id, c) => { const w = why(c), m = C.metas()[id] || {}; return (m.u ? '<p class="fcup">This answer was corrected since you last studied it.</p>' : '') + (w ? '<details class="fcx"><summary>Explanation' + I.chev + '</summary><div>' + w + '</div></details>' : '') + (m.n ? '<details class="fcx"><summary>Your note' + I.chev + '</summary><div>' + nl(m.n) + '</div></details>' : '') + readLink(c); };

  /* ---------- Agent NOVA: only here, quieter than DMC. NOVA is locked until seven flashcard days in a row or twenty Locked In cards ---------- */
  const novaOn = () => !store.get('dq.novaoff', 0), novaHere = () => !!C.peek(C.K.nova, null);
  const novaPic = (cls, face) => window.DQAgents.art('nova', face ? 'reaction' : 'landing', 'idle', 'novapic' + (cls ? ' ' + cls : ''));
  function novaSay(group, n) { if (!lines || !lines[group]) return ''; const last = store.get('dq.novalast', []), l = lines[group], f = l.filter(x => !last.includes(x)), t = pick(f.length ? f : l); store.set('dq.novalast', [t].concat(last.filter(x => x !== t)).slice(0, 12)); return t.replace('{n}', n == null ? '' : n); }
  const novaBubble = t => t ? '<div class="resay novasay">' + novaPic('face', 'wink') + '<span class="bb"><b class="bn">Agent NOVA</b><span class="bx">' + esc(t) + '</span></span></div>' : '';
  const novaProgress = () => ({ days: Math.min(C.NOVA_DAYS, C.cardStreak()), cards: Math.min(C.NOVA_CARDS, C.peek(C.K.credit, { n: 0 }).n || 0) });
  const daysAway = () => { const l = Object.keys(C.peek(C.K.days, {})).map(Number), last = l.length ? Math.max(...l) : 0; return last ? C.today() - last : 0; };

  /* ---------- starting ---------- */
  const NAMES = { learn: 'Learn New Cards', review: 'Smart Review', free: 'Free Practice' };
  const nothing = m => ({ learn: 'There are no new cards here.', review: 'Nothing is due right now.', free: 'There are no cards here yet.' })[m];
  function start(o, link) {
    const old = C.pending(); if (old && !o.sure) { if (link) nav.swap('#/flashcards'); setTimeout(() => nav.sheet({ kind: 'fcbusy', o }), 0); return; }
    const run = C.begin(Object.assign({}, o, { back: o.back || (link ? '' : nav.entry().h) })); if (!run) { toast(nothing(o.mode)); if (link) nav.swap('#/flashcards'); return; }
    prev = null; if (link) nav.swap('#/flashcards/run'); else go('#/flashcards/run');
  }
  // From a topic, a chapter or a revision session: what is due first, then what is new, and otherwise practice.
  function openSet(ids, label) { const scope = { ids }; start({ mode: C.dueCount(scope) ? 'review' : C.freshCount(scope) ? 'learn' : 'free', scope, label: label || 'Cards from this topic' }); }
  const amount = (mode, d) => { const t = C.tallyOf(cardsIn(d)); return mode === 'learn' ? t.fresh : mode === 'review' ? t.due : cardsIn(d).filter(C.live).length; };
  function choose(mode) { const l = listDecks().filter(d => amount(mode, d.id)); if (!l.length) { toast(nothing(mode)); return; } if (l.length === 1) start({ mode, scope: { decks: [l[0].id] }, label: l[0].title }); else nav.sheet({ kind: 'fcstart', mode, sel: l.map(d => d.id), order: mode === 'learn' ? 'deck' : 'mixed' }); }
  function startSheet(sh, panel) {
    const l = listDecks().filter(d => amount(sh.mode, d.id)), scope = { decks: sh.sel }, n = sh.mode === 'learn' ? C.freshCount(scope) : sh.mode === 'review' ? C.dueCount(scope) : C.scopeIds(scope).length, all = l.every(d => sh.sel.includes(d.id));
    return panel(NAMES[sh.mode], '<p>' + ({ learn: 'New cards come in rounds of ' + C.LEARN_N + '. Do as many rounds as you like.', review: 'Only cards that are due.', free: 'Go back and forth as you like. Your review dates do not change.' })[sh.mode] + '</p><ul class="fcpick">' + l.map(d => '<li><button data-a="fcstsel" data-id="' + esc(d.id) + '" role="checkbox" aria-checked="' + sh.sel.includes(d.id) + '"><span class="tick">' + I.check + '</span><span class="txt"><b>' + esc(d.title) + '</b><small>' + esc([courseName(d.c), amount(sh.mode, d.id) + ({ learn: ' new', review: ' due', free: ' cards' })[sh.mode]].filter(Boolean).join(' · ')) + '</small></span></button></li>').join('') + '</ul>' +
      '<button class="linkbtn" data-a="fcstall">' + (all ? 'Clear all' : 'Select all') + '</button><div class="field"><span class="lbl">Order</span><div class="seg">' + [['mixed', 'Mixed'], ['deck', 'By Deck']].map(([v, t]) => '<button data-a="fcstorder" data-v="' + v + '" aria-pressed="' + (sh.order === v) + '">' + t + '</button>').join('') + '</div></div><p class="fcnum" role="status">' + plural(sh.sel.length, 'deck') + ' · ' + n + ' different card' + (n === 1 ? '' : 's') + '</p><button class="btn primary wide" data-a="fcstgo"' + (n ? '' : ' disabled') + '>Start</button>');
  }

  /* ---------- the tab ---------- */
  function streakBtn() { const n = window.DQP.streakNow().now; return '<button class="dayrun' + (n ? '' : ' off') + '" data-a="fcstreak" aria-label="' + plural(n, 'day') + ' in a row. Open the calendar">' + I.flame + '<b>' + n + '</b></button>'; }
  function resumeCard() {
    const x = C.pending(); if (!x) return ''; const l = [x.mode === 'learn' ? 'Round ' + x.round + ', ' + (x.rd || 0) + ' of ' + x.rn + ' new' : x.mode === 'review' ? 'Round ' + x.round + ', ' + (x.rd || 0) + ' of ' + x.rn : 'Card ' + ((x.pos || 0) + 1) + ' of ' + x.list.length];
    return '<h2>Continue Learning</h2><button class="contread fcres" data-a="go" data-k="#/flashcards/run"><span class="seal t-gold">' + I.play + '</span><span class="txt"><small>' + NAMES[x.mode] + '</small><b>' + esc(x.label || 'All decks') + '</b><small>' + l + '</small><i class="fbar" aria-hidden="true"><i style="width:' + share(x) + '%"></i></i></span><span class="go">Resume</span></button>';
  }
  const share = x => Math.max(3, Math.min(100, Math.round((x.mode === 'free' ? (x.pos || 0) / Math.max(1, x.list.length) : (x.rd || 0) / Math.max(1, x.rn)) * 100)));
  function viewHome(r) {
    const decks = listDecks(), due = C.dueCount(), fresh = C.freshCount(), any = C.available(), from = decks.filter(d => amount('review', d.id)).length, away = daysAway(), late = due > C.CATCHUP_OVER, on = novaOn(), here = novaHere();
    const title = !any ? 'Your first cards' : due ? plural(due, 'card') + ' due' : 'All done for today', sub = !any ? 'Make a card, or save one from a question, a Summary or the Glossary.' : due ? late ? 'Welcome back. We take these ' + C.CATCHUP_N + ' at a time.' : 'From ' + plural(from, 'deck') : fresh ? plural(fresh, 'new card') + ' ready when you are' : 'Nothing is due. You can still practise.';
    const say = on && here && any && away >= 3 && !(ui().said = ui().said || 0) ? (ui().line = ui().line || novaSay('back')) : '';
    return wrap('<header class="topbar"><h1 class="tabtitle">Flashcards</h1><span class="hbtns">' + streakBtn() + '<button class="iconbtn" data-a="fcnew" aria-label="Create">' + PLUS + '</button></span></header>' +
      '<section class="hhero h-cards fchero' + (on ? ' withnova' : '') + '">' + (on ? '<button class="novabtn' + (here ? ' here' : ' locked') + '" data-a="fcnova" aria-label="Agent NOVA' + (here ? '' : ', locked') + '"><i class="glow" aria-hidden="true"></i>' + novaPic() + (here ? '' : '<span class="nlock" aria-hidden="true">' + LOCK + '</span>') + '</button>' : '') +
        '<p class="hl">Today’s Review</p><h2>' + title + '</h2><p class="hs">' + (say ? '“' + esc(say) + '”' : sub) + '</p><div class="fcacts">' +
        (any ? btn(due ? 'fcreview' : fresh ? 'fclearn' : 'fcfree', due ? 'Start Smart Review' : fresh ? 'Learn New Cards' : 'Free Practice', {}, 'main') + (due && fresh ? btn('fclearn', 'Learn New Cards', {}, 'ghost') : '') + (due || fresh ? btn('fcfree', 'Free Practice', {}, 'ghost') : '') : btn('fcnew', 'Create a card', {}, 'main')) + '</div></section>' + resumeCard() +
      '<div class="fcdest">' + dest('#/flashcards/decks', 'folders', 'My Decks', decks.length ? plural(decks.length, 'deck') : 'Courses, Personal and Shared') + dest('#/flashcards/explore', 'find', 'Explore Decks', shelfOf(r.year).length ? plural(shelfOf(r.year).length, 'deck') + ' to add' : 'Made by DOMiNANCE') + '</div>' + (C.own().decks.length ? '<p class="empty backsoon">Your cards are saved on this device only.</p>' : ''));
  }
  const dest = (h, icon, t, s) => '<a class="fcd" href="' + h + '">' + seal(icon, icon === 'find' ? 'blue' : 'violet') + '<b>' + t + '</b><small>' + s + '</small></a>';
  const PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>', LOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2.500"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>', UNDO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>';
  const top = (t, back, right) => '<div class="reshead"><a class="iconbtn" data-a="back" href="' + back + '" aria-label="Back">' + I.back + '</a><div><h1>' + t + '</h1></div>' + (right || '') + '</div>';
  const box = (key, hint) => '<label class="searchbox">' + I.find + '<input type="search" data-fc="' + key + '" placeholder="' + hint + '" aria-label="' + hint + '" autocomplete="off" value="' + esc(ui()[key] || '') + '"></label>';

  /* ---------- My Decks ---------- */
  const TABS = [['course', 'Courses'], ['personal', 'Personal'], ['shared', 'Shared']], SORTS = [['recent', 'Recently studied'], ['new', 'Recently added'], ['az', 'A to Z'], ['due', 'Most due']];
  const lastSeen = d => { const rec = C.recs(); return Math.max(0, ...cardsIn(d.id).map(id => (rec[id] || {}).d || 0)); };
  function sorted(l) { const by = ui().sort || 'recent', due = {}; l.forEach(d => { due[d.id] = by === 'due' ? amount('review', d.id) : by === 'recent' ? lastSeen(d) : 0; }); return l.sort((a, b) => by === 'az' ? a.title.localeCompare(b.title) : by === 'new' ? (b.at || 0) - (a.at || 0) : due[b.id] - due[a.id] || (b.at || 0) - (a.at || 0)); }
  function deckRow(d) {
    const u = ui(), t = C.tallyOf(cardsIn(d.id)), sub = [plural(t.total, 'card'), d.kind === 'shared' ? 'by ' + (d.by || 'another student') : courseName(d.c)].filter(Boolean).join(' · ');
    if (u.sel) return '<li><button class="dk" data-a="fcdsel" data-id="' + esc(d.id) + '" role="checkbox" aria-checked="' + u.sel.includes(d.id) + '"><span class="tick">' + I.check + '</span><span class="txt"><b>' + esc(d.title) + '</b><small>' + esc(sub) + '</small></span></button></li>';
    return '<li data-hold="' + esc(d.id) + '"><a class="dk" href="#/flashcards/' + esc(d.id) + '"><span class="txt"><b>' + esc(d.title) + '</b><small>' + esc(sub) + (broken.has(d.id) ? ' · not on this device yet' : '') + '</small></span>' + (t.due ? '<em>' + t.due + ' due</em>' : t.fresh ? '<em class="n">' + t.fresh + ' new</em>' : '') + '</a><button class="iconbtn" data-a="fcdmenu" data-id="' + esc(d.id) + '" aria-label="Manage ' + esc(d.title) + '">' + I.more + '</button></li>';
  }
  // Courses keep the same folding list of systems and topics as the Q Bank and Study.
  function courseTree(r, decks, act) {
    const by = {}; decks.forEach(d => { const k = by[d.c] || (by[d.c] = {}), s = k[d.sys || ''] || (k[d.sys || ''] = { id: d.sys || 'all', title: d.sysTitle || courseName(d.c), topics: [] }); if (!s.topics.some(t => t.id === d.topic)) s.topics.push({ id: d.topic, title: d.topicTitle || d.title, sys: s.id, sysTitle: s.title, group: d.group || '' }); });
    return Object.keys(by).map(ck => '<h2>' + esc(courseName(ck)) + '</h2>' + D.tree(Object.assign({}, D.routeFromKey(ck), { year: r.year }), Object.values(by[ck]), { note: l => plural(decks.filter(d => d.c === ck && l.some(t => t.id === d.topic)).length, 'deck'), row: (t, n) => act(decks.filter(d => d.c === ck && d.topic === t.id), t, n) })).join('');
  }
  function decksOut(r) {
    const u = ui(), q = norm(u.q), tab = u.tab || (listDecks().some(d => d.kind === 'course') ? 'course' : 'personal'), all = listDecks();
    if (q) {
      const w = q.split(' '), hit = t => { const x = norm(t); return w.every(y => x.includes(y)); }, l = sorted(all.filter(d => hit(d.title + ' ' + courseName(d.c)))), cards = C.scopeIds({ all: 1 }, true).filter(id => { const c = C.card(id); return c && hit(c.f + ' ' + c.b); });
      return (l.length ? '<h2>Decks</h2><ul class="dklist">' + l.map(deckRow).join('') + '</ul>' : '') + (cards.length ? '<h2>Cards</h2><ul class="fclist">' + cards.slice(0, 40).map(id => '<li><button data-a="fccmenu" data-id="' + esc(id) + '"><b>' + lineOf(C.card(id)) + '</b><small>' + esc(deckTitle(C.deckOf(id))) + '</small></button></li>').join('') + '</ul>' + (cards.length > 40 ? '<p class="empty">' + (cards.length - 40) + ' more. Add a word to narrow it down.</p>' : '') : '') || '<p class="empty">Nothing matches “' + esc(u.q) + '”.</p>';
    }
    const l = all.filter(d => d.kind === tab); if (!l.length) return '<section class="soonbox">' + seal(tab === 'shared' ? 'user' : 'cards', 'violet') + '<h2>' + ({ course: 'No course decks yet', personal: 'No decks of your own yet', shared: 'Nothing shared with you yet' })[tab] + '</h2><p>' + ({ course: 'Decks you add from Explore Decks are kept here.', personal: 'Write a card, or save one from a question, a Summary or the Glossary.', shared: 'Open a deck link from a classmate and save it. Your copy is yours to change.' })[tab] + '</p>' + (tab === 'course' ? '<a class="btn primary" href="#/flashcards/explore">Explore Decks</a>' : tab === 'personal' ? btn('fcnew', 'Create', {}, 'primary') : '') + '</section>';
    if (tab === 'course' && !u.sel) return courseTree(r, l, ds => ds.map(deckRow).join('')).replace(/<ol class="tlist( boxed)?/g, '<ol class="dklist');
    return '<ul class="dklist">' + sorted(l).map(deckRow).join('') + '</ul>';
  }
  function viewDecks(r) {
    const u = ui(), all = listDecks(), tab = u.tab || (all.some(d => d.kind === 'course') ? 'course' : 'personal'); const n = u.sel ? C.scopeIds({ decks: u.sel }).length : 0;
    return wrap(top('My Decks', '#/flashcards', '<span class="hbtns">' + (all.length ? '<button class="linkbtn" data-a="fcdselect">' + (u.sel ? 'Cancel' : 'Select') + '</button>' : '') + (u.sel ? '' : '<button class="iconbtn" data-a="fcnew" aria-label="Create">' + PLUS + '</button>') + '</span>') + (all.length ? box('q', 'Search decks and cards') : '') + '<div class="seg three" role="group" aria-label="Decks">' + TABS.map(([v, t]) => '<button data-a="fctab" data-v="' + v + '" aria-pressed="' + (tab === v) + '">' + t + '</button>').join('') + '</div>' +
      ((tab !== 'course' || u.sel) && all.filter(d => d.kind === tab).length > 1 ? '<label class="fcsort">Sort<select data-fc="sort">' + SORTS.map(([v, t]) => '<option value="' + v + '"' + ((u.sort || 'recent') === v ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></label>' : '') + '<div id="fcout">' + decksOut(r) + '</div>') +
      (u.sel ? '<div class="dock"><div class="in"><div class="info" role="status"><b>' + plural(u.sel.length, 'deck') + '</b><br>' + plural(n, 'different card') + '</div>' + btn('fcdmore', 'More', {}, u.sel.length ? '' : 'off') + '<button class="btn primary" data-a="fcdstudy"' + (n ? '' : ' disabled') + '>Study</button></div></div>' : '');
  }

  /* ---------- Explore Decks ---------- */
  const isOn = d => !!(C.active()[d.id] || {}).on;
  function viewExplore(r) {
    const all = shelfOf(r.year); if (r.mode) return viewTopic(r, all.filter(d => d.topic === r.mode));
    if (!all.length) return wrap(top('Explore Decks', '#/flashcards') + '<section class="soonbox">' + seal('cards', 'violet') + '<h2>' + (shelf ? 'No DOMiNANCE decks yet' : 'Decks could not load') + '</h2><p>' + (shelf ? 'A deck appears here once its cards have been checked. Until then you can make your own, or save cards from questions, Summaries and the Glossary.' : 'Check your connection and open this page again. The decks you already added still work.') + '</p>' + (shelf ? btn('fcnew', 'Create a card', {}, 'primary') : '') + '</section>');
    const xs = ui().xs, l = xs ? all.filter(d => d.tier !== 'deep' && xs.includes(d.c + '|' + d.topic) && !isOn(d)) : [];
    return wrap(top('Explore Decks', '#/flashcards', '<button class="linkbtn" data-a="fcxsel">' + (xs ? 'Cancel' : 'Select') + '</button>') + box('xq', 'Search topics') + '<div id="fcout">' + exploreOut(r) + '</div>') +
      (xs ? '<div class="dock"><div class="in"><div class="info" role="status"><b>' + plural(l.length, 'Core deck') + '</b><br>' + l.reduce((n, d) => n + d.n, 0) + ' cards</div><button class="btn primary" data-a="fcxadd"' + (l.length ? '' : ' disabled') + '>Add to My Decks</button></div></div>' : '');
  }
  function exploreOut(r) {
    const q = norm(ui().xq), all = shelfOf(r.year).filter(d => !q || norm([d.title, d.topicTitle, d.sysTitle, courseName(d.c)].join(' ')).includes(q)); if (!all.length) return '<p class="empty">Nothing matches “' + esc(ui().xq) + '”.</p>';
    const xs = ui().xs, sys = {}; all.forEach(d => { (sys[d.c + '|' + d.sys] || (sys[d.c + '|' + d.sys] = [])).push(d); });
    return courseTree(r, all, (ds, t, n) => xs ? (k => '<li><button class="dk" data-a="fcxpick" data-id="' + esc(k) + '" role="checkbox" aria-checked="' + (xs.includes(k) || ds.every(isOn)) + '"' + (ds.filter(d => d.tier !== 'deep').every(isOn) ? ' disabled' : '') + '><span class="tick">' + I.check + '</span><span class="txt"><b>' + esc(t.title) + '</b><small>' + ds.map(d => (d.tier === 'deep' ? 'Deep Dive ' : 'Core ') + d.n).join(' · ') + '</small></span></button></li>')(ds[0].c + '|' + t.id) : '<li><a href="#/flashcards/explore/' + esc(t.id) + '" data-topic="' + esc(t.id) + '"><span class="tn">' + (n || '') + '</span><span class="txt"><b>' + esc(t.title) + '</b><small>' + ds.map(d => (d.tier === 'deep' ? 'Deep Dive ' : 'Core ') + d.n).join(' · ') + '</small></span>' + (ds.some(isOn) ? '<em>Added</em>' : '') + I.chev + '</a></li>') +
      (xs ? '' : '<h2>Add a whole system</h2><div class="tiles">' + Object.values(sys).map(l => { const core = l.filter(d => d.tier !== 'deep'), left = core.filter(d => !isOn(d)); return tile('fcaddsys', { c: l[0].c, s: l[0].sys }, 'folders', 'violet', esc(l[0].sysTitle || courseName(l[0].c)), left.length ? plural(left.length, 'Core deck') + ', ' + left.reduce((n, d) => n + d.n, 0) + ' cards' : 'All Core decks added', !left.length); }).join('') + '</div>');
  }
  function viewTopic(r, l) {
    if (!l.length) { setTimeout(() => nav.swap('#/flashcards/explore'), 0); return ''; }
    return wrap(top(esc(l[0].topicTitle || l[0].title), '#/flashcards/explore') + '<p class="lead">' + esc([courseName(l[0].c), l[0].sysTitle].filter(Boolean).join(' · ')) + '</p>' + l.sort((a, b) => (a.tier === 'deep') - (b.tier === 'deep')).map(d => {
      const f = got[d.id], t = isOn(d) ? C.tallyOf(cardsIn(d.id)) : null;
      return '<section class="fcoffer"><div class="oh"><div><b>' + (d.tier === 'deep' ? 'Deep Dive' : 'Core') + '</b><small>' + plural(d.n, 'card') + (d.tier === 'deep' ? ', extra detail' : ', what everyone needs') + '</small></div>' + (t ? '<span class="on">' + I.check + 'Added</span>' : '') + '</div>' +
        (f ? '<ul class="fcprev">' + f.cards.slice(0, 5).map(c => '<li><details><summary>' + lineOf(c) + I.chev + '</summary><div>' + answerHtml(c) + '</div></details></li>').join('') + '</ul>' : '<p class="empty">Its cards could not load. Check your connection.</p>') +
        (t ? '<div class="fcgo"><a class="btn primary" href="#/flashcards/' + esc(d.id) + '">Open Deck</a>' + btn('fcoff', 'Remove', { id: d.id }) + '</div>' : f ? btn('fcadd', 'Add to My Decks', { id: d.id }, d.tier === 'deep' ? 'wide' : 'primary wide') : '') + '</section>';
    }).join('') + '<p class="empty">Removing a deck keeps your progress. Add it again and you continue where you were.</p>');
  }

  /* ---------- one deck ---------- */
  const TINT = ['new', 'mid', 'bad', 'good'];
  function chart(id) { // cards started and Locked In, by day, once there is more than one day to show
    const h = (C.peek(C.K.hist, {})[id] || []).slice(-14); if (h.length < 2) return ''; const max = Math.max(1, ...h.map(p => p[1])), day = d => new Date(d * 864e5 + 432e5).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
    return '<section class="fchart"><p class="lbl">Progress</p><div role="img" aria-label="' + day(h[0][0]) + ': ' + h[0][1] + ' started, ' + h[0][2] + ' Locked In. ' + day(h[h.length - 1][0]) + ': ' + h[h.length - 1][1] + ' started, ' + h[h.length - 1][2] + ' Locked In.">' + h.map(p => '<span title="' + day(p[0]) + '"><i style="height:' + Math.round(p[1] / max * 100) + '%"><u style="height:' + (p[1] ? Math.round(p[2] / p[1] * 100) : 0) + '%"></u></i></span>').join('') + '</div><p class="legend"><span>' + day(h[0][0]) + '</span><span><i class="s"></i>Started</span><span><i class="g"></i>Locked In</span><span>' + day(h[h.length - 1][0]) + '</span></p></section>';
  }
  function viewDeck(r) {
    const d = deckOf(r.deck); if (!d) { setTimeout(() => nav.swap('#/flashcards'), 0); return ''; }
    const ids = cardsIn(d.id), t = C.tallyOf(ids), pct = t.total ? Math.round(t.seen / t.total * 100) : 0, where = [courseName(d.c), d.sysTitle, d.topicTitle].filter(Boolean).join(' · ') || (d.kind === 'shared' ? 'Made by ' + (d.by || 'another student') : 'Personal deck');
    const menu = '<button class="iconbtn" data-a="fcdmenu" data-id="' + esc(d.id) + '" aria-label="Manage this deck">' + I.more + '</button>';
    if (broken.has(d.id)) return wrap(top(esc(d.title), '#/flashcards/decks', menu) + '<section class="soonbox">' + seal('cards', 'gold') + '<h2>These cards are not on this device</h2><p>Open this deck once with a connection and it will work offline afterwards. Your progress is safe.</p></section>');
    if (!ids.length) return wrap(top(esc(d.title), '#/flashcards/decks', menu) + '<section class="soonbox">' + seal('cards', 'violet') + '<h2>This deck is empty</h2><p>Add its first card.</p>' + btn('fcnewcard', 'Create a card', { id: d.id }, 'primary') + '</section>');
    return wrap(top(esc(d.title), '#/flashcards/decks', menu) + '<p class="lead">' + esc(where) + (d.kind === 'shared' ? ' <span class="ctag">Community-created</span>' : '') + '</p>' +
      '<section class="fcprog"><p><b>' + plural(t.total, 'card') + '</b><span>' + pct + '% started</span></p><div class="fcbar" role="img" aria-label="' + C.STATUS.map((s, i) => s + ' ' + t.by[i]).join(', ') + '">' + [3, 1, 2, 0].map(i => t.by[i] ? '<i class="' + TINT[i] + '" style="flex:' + t.by[i] + '"></i>' : '').join('') + '</div><div class="fcstat">' + C.STATUS.map((s, i) => '<button class="metric ' + TINT[i] + '" data-a="fccount" data-v="' + i + '"><span><i></i>' + s + '</span><b>' + t.by[i] + '</b></button>').join('') + '</div></section>' +
      '<p class="fcdue' + (t.due ? ' on' : '') + '">' + (t.due ? '<b>' + t.due + '</b> due today' : 'Nothing due today') + '</p><div class="fcgo col">' + btn('fcgo', t.due ? 'Start Smart Review' : 'Smart Review', { v: 'review' }, t.due ? 'primary' : 'off') + btn('fcgo', 'Learn New Cards' + (t.fresh ? ' · ' + t.fresh : ''), { v: 'learn' }, t.fresh ? t.due ? '' : 'primary' : 'off') + btn('fcgo', 'Free Practice', { v: 'free' }) + (t.by[2] ? btn('fcgo', 'Practise Tricky Ones · ' + t.by[2], { v: 'tricky' }) : '') + '</div>' + chart(d.id) +
      '<div class="tiles">' + tile('go', { k: '#/flashcards/' + d.id + '/browse' }, 'list', 'blue', 'Browse cards', 'Read them without being tested') + (d.kind === 'course' ? '' : tile('fcnewcard', { id: d.id }, 'spark', 'green', 'Add a card', '')) + '</div>');
  }

  /* ---------- browsing: a list that opens, or whole cards. Nothing here is graded ---------- */
  const FILTERS = [['', 'All'], ['0', 'New'], ['1', 'Getting There'], ['2', 'Tricky Ones'], ['3', 'Locked In'], ['b', 'Bookmarked'], ['s', 'Suspended']], CSORT = [['new', 'Recently added'], ['az', 'Alphabetical'], ['hard', 'Difficulty'], ['next', 'Next review']];
  function browseIds(r) {
    const u = ui(), q = norm(u.cq), rec = C.recs(), m = C.metas(), f = u.f || '', all = cardsIn(r.deck).filter(id => C.card(id)), at = {}; all.forEach((id, i) => { at[id] = i; });
    const hard = id => { const x = rec[id]; return !x ? -1 : (x.h.split('m').length - 1) * 2 + x.h.split('p').length - 1 + (C.statusOf(x) === 2 ? 100 : 0); }, by = u.cs || 'new';
    return all.filter(id => { const c = C.card(id), s = (m[id] || {}).s; return (f === 's' ? s : f === 'b' ? (m[id] || {}).b : f === '' || C.statusOf(rec[id]) === +f) && (!q || norm(c.f + ' ' + c.b).includes(q)); }).sort((a, b) => by === 'az' ? C.card(a).f.localeCompare(C.card(b).f) : by === 'hard' ? hard(b) - hard(a) || at[a] - at[b] : by === 'next' ? ((rec[a] || {}).due || 1e9) - ((rec[b] || {}).due || 1e9) || at[a] - at[b] : (C.card(b).at || 0) - (C.card(a).at || 0) || at[a] - at[b]);
  }
  const nextWhen = r => { if (!r) return 'Not studied yet'; const n = r.due - C.today(); return n <= 0 ? 'Due today' : n === 1 ? 'Due tomorrow' : 'Due in ' + n + ' days'; };
  function browseOut(r) {
    const u = ui(), ids = browseIds(r), rec = C.recs(), m = C.metas(), lim = u.n || 60; if (!ids.length) return '<p class="empty">' + (u.cq ? 'Nothing matches “' + esc(u.cq) + '”.' : 'No cards here.') + '</p>';
    if (u.full && !u.sel) {
      const i = Math.min(u.i || 0, ids.length - 1), id = ids[i], c = C.card(id); u.i = i;
      return '<div class="fcstage browse">' + flipCard(id, c, !!u.o) + '</div><div class="fcnavs">' + '<button class="btn icon" data-a="fcbmove" data-v="-1"' + (i ? '' : ' disabled') + ' aria-label="Previous card">' + I.arrowL + '</button><span role="status">' + (i + 1) + ' of ' + ids.length + '</span><button class="btn icon" data-a="fcbmove" data-v="1"' + (i < ids.length - 1 ? '' : ' disabled') + ' aria-label="Next card">' + I.arrowR + '</button><button class="iconbtn" data-a="fccmenu" data-id="' + esc(id) + '" aria-label="More">' + I.more + '</button></div>';
    }
    return '<ul class="fclist">' + ids.slice(0, lim).map(id => { const c = C.card(id), s = C.statusOf(rec[id]), x = m[id] || {}, tags = (x.b ? '<i class="bk">' + I.mark + '</i>' : '') + '<em class="s' + s + '">' + (x.s ? 'Suspended' : c.off ? 'Turned off' : C.STATUS[s]) + '</em>';
      if (u.sel) return '<li><button data-a="fccsel" data-id="' + esc(id) + '" role="checkbox" aria-checked="' + u.sel.includes(id) + '"><span class="tick">' + I.check + '</span><b>' + lineOf(c) + '</b>' + tags + '</button></li>';
      return '<li class="ex' + (u.x === id ? ' open' : '') + '"><button data-a="fcexp" data-id="' + esc(id) + '" aria-expanded="' + (u.x === id) + '"><b>' + lineOf(c) + '</b><span class="tg">' + tags + '<small>' + nextWhen(rec[id]) + '</small></span></button><button class="iconbtn" data-a="fccmenu" data-id="' + esc(id) + '" aria-label="More">' + I.more + '</button>' + (u.x === id ? '<div class="exb">' + (c.k === 'occ' ? occHtml(c, true) : '') + '<div class="fcans">' + (c.k === 'cloze' ? C.clozeHtml(c, true) : answerHtml(c)) + '</div>' + (c.bi ? pic(c.bi) : '') + extra(id, c) + '</div>' : '') + '</li>'; }).join('') + '</ul>' + (ids.length > lim ? btn('fcmorecards', 'Show more') : '');
  }
  function viewBrowse(r) {
    const d = deckOf(r.deck), u = ui(); if (!d) { setTimeout(() => nav.swap('#/flashcards'), 0); return ''; } const n = (u.sel || []).length;
    return wrap(top(esc(d.title), '#/flashcards/' + esc(d.id), '<button class="linkbtn" data-a="fccselect">' + (u.sel ? 'Cancel' : 'Select') + '</button>') + box('cq', 'Search this deck') + '<div class="chips scroll" role="group" aria-label="Show">' + FILTERS.map(([v, t]) => '<button class="chip" data-a="fcfilter" data-v="' + v + '" aria-pressed="' + ((u.f || '') === v) + '">' + t + '</button>').join('') + '</div><div class="fcview"><label class="fcsort"><span>Sort</span><select data-fc="cs">' + CSORT.map(([v, t]) => '<option value="' + v + '"' + ((u.cs || 'new') === v ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></label>' + (u.sel ? '<button class="linkbtn" data-a="fccall">Select all</button>' : '<div class="seg mini" role="group" aria-label="View">' + [['', 'List'], ['1', 'Cards']].map(([v, t]) => '<button data-a="fcfull" data-v="' + v + '" aria-pressed="' + (!!u.full === !!v) + '">' + t + '</button>').join('') + '</div>') + '</div><div id="fcout">' + browseOut(r) + '</div>') +
      (u.sel ? '<div class="dock"><div class="in"><div class="info" role="status"><b>' + n + ' selected</b></div><button class="btn" data-a="fcbulk"' + (n ? '' : ' disabled') + '>More</button><button class="btn primary" data-a="fcpracsel"' + (n ? '' : ' disabled') + '>Practise</button></div></div>' : '');
  }

  /* ---------- the study screen ---------- */
  let prev = null; // the card on screen, kept for the glide when it leaves
  const flipCard = (id, c, open) => '<div class="fccard flip' + (open ? ' open' : '') + '" data-a="fcflip"><div class="face f"' + (open ? ' inert' : '') + '><div class="in">' + front(c) + '</div><p class="fchint" aria-hidden="true">Tap to see the answer</p></div><div class="face b"' + (open ? '' : ' inert') + '><div class="in">' + back(c) + extra(id, c) + '</div></div></div><button class="fcsr" data-a="fcflip">' + (open ? 'Hide the answer' : 'Show the answer') + '</button>';
  const RATE = [['m', 'Missed it'], ['p', 'Partly'], ['s', 'Struggled'], ['n', 'Nailed it']];
  function checkHtml(id, c, cur) {
    const k = C.checkOf(c, cur.turn), open = cur.open, given = cur.given, L = 'ABCDEFGH', head = k.q ? '<div class="fcq">' + nl(k.q) + '</div>' : c.k === 'occ' ? occHtml(c, open) + '<div class="fcq sm">' + (rich(c, 'f') || 'Name this part') + '</div>' : c.k === 'cloze' ? '<div class="fcq">' + C.clozeHtml(c, open) + '</div>' : front(c); let body = '';
    if (k.type === 'choice') body = '<div class="opts" role="group" aria-label="Choices">' + k.o.map((t, i) => '<button class="opt' + (open ? i === k.a ? ' ok' : i === given ? ' no' : '' : '') + '" data-a="fcpickopt" data-i="' + i + '"' + (open ? ' disabled' : '') + '><span class="L">' + L[i] + '</span><span class="ot">' + esc(t) + '</span>' + (open && (i === k.a || i === given) ? '<span class="om">' + (i === k.a ? I.check : I.x) + '</span>' : '') + '</button>').join('') + '</div>';
    else if (k.type === 'order') { const now = given || k.seq.map((_, i) => i); body = '<p class="lbl">Put these in order</p><ol class="fcorder">' + now.map((x, i) => '<li class="' + (open ? k.seq[x] === k.seq[i] ? 'ok' : 'no' : '') + '"><span class="tn">' + (i + 1) + '</span><span class="txt">' + esc(k.seq[x]) + '</span>' + (open ? '' : '<button class="iconbtn up" data-a="fcmoveup" data-i="' + i + '"' + (i ? '' : ' disabled') + ' aria-label="Move ' + esc(k.seq[x]) + ' up">' + I.arrowL + '</button><button class="iconbtn down" data-a="fcmovedown" data-i="' + i + '"' + (i < now.length - 1 ? '' : ' disabled') + ' aria-label="Move ' + esc(k.seq[x]) + ' down">' + I.arrowL + '</button>') + '</li>').join('') + '</ol>' + (open && !cur.ok ? '<p class="lbl">The right order</p><ol class="fcorder">' + k.seq.map((x, i) => '<li class="ok"><span class="tn">' + (i + 1) + '</span><span class="txt">' + esc(x) + '</span></li>').join('') + '</ol>' : ''); }
    else { const a = k.type === 'blanks' ? k.a : [k.a]; body = a.map((_, i) => '<label class="fcin">' + (a.length > 1 ? 'Blank ' + (i + 1) : 'Type the answer') + '<input class="tin" data-fc="typed" data-i="' + i + '" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" value="' + esc((Array.isArray(given) ? given[i] : given) || '') + '"' + (open ? ' disabled' : '') + '></label>').join('') + (k.exact && !open ? '<p class="fcstrict">Spelling counts here.</p>' : ''); }
    const ans = k.type === 'choice' || k.type === 'order' ? '' : '<div class="fcans">' + (k.type === 'typed' ? k.q ? nl(k.a) : answerHtml(c) : esc(k.a.join('; '))) + '</div>';
    const run = C.current(), days = run.mode === 'free' || cur.fresh || !cur.sched ? '' : '<p class="fcdays">' + [1, 2, 3].map(i => '<i class="' + (i <= (cur.days || 0) ? 'on' : '') + '"></i>').join('') + (cur.lock ? 'Locked In' : (cur.days || 0) >= C.LOCK_DAYS ? 'Locked In' : 'Checked on ' + (cur.days || 0) + ' of ' + C.LOCK_DAYS + ' days') + '</p>';
    return '<div class="fccard plain' + (cur.lock ? ' gold' : '') + '"><div class="face"><div class="in">' + head + body + (open ? '<div class="fcres2 ' + (cur.ok ? 'ok' : 'no') + '" role="status"><b>' + (cur.ok ? I.check + 'Correct' : I.x + 'Not quite') + '</b>' + days + '</div>' + (cur.ok && k.type !== 'blanks' && k.type !== 'typed' ? '' : ans) + extra(id, c) + (k.q ? '<details class="fcx"><summary>The whole card' + I.chev + '</summary><div>' + rich(c, 'f') + '<hr>' + answerHtml(c) + '</div></details>' : '') : '') + '</div></div></div>';
  }
  const clock = s => { s = Math.round(s); return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min' + (s % 60 && s < 600 ? ' ' + s % 60 + ' s' : ''); };
  const place = x => x.mode === 'free' ? [x.pos + 1, x.list.length] : [Math.min(x.rn, (x.rd || 0) + (x.cur && !x.cur.repeat && !x.cur.done ? 1 : 0)) || 1, x.rn];
  function foot(x) {
    const cur = x.cur, arrows = x.mode === 'free' ? '<div class="fcarrows"><button class="btn icon" data-a="fcjump" data-v="-1"' + (x.pos ? '' : ' disabled') + ' aria-label="Previous card">' + I.arrowL + '</button><button class="linkbtn" data-a="fctomorrow" data-id="' + esc(cur.id) + '">Review tomorrow</button><button class="btn icon" data-a="fcjump" data-v="1"' + (x.pos < x.list.length - 1 ? '' : ' disabled') + ' aria-label="Next card">' + I.arrowR + '</button></div>' : '';
    if (cur.check) { const k = cur.check; return arrows + (cur.open ? btn('fccontinue', 'Continue', {}, 'primary wide') : k === 'choice' ? '' : '<div class="fctwo">' + btn('fcgive', 'I don’t know') + btn('fccheck', 'Check Answer', {}, 'primary') + '</div>'); }
    return arrows + (cur.open ? '<div class="fcrate" role="group" aria-label="How well did you know it?">' + RATE.map(([v, l]) => '<button class="r-' + v + '" data-a="fcrate" data-v="' + v + '">' + l + '</button>').join('') + '</div>' : '');
  }
  function viewRun() {
    const x = C.current(); if (!x) { setTimeout(() => nav.swap('#/flashcards'), 0); return ''; }
    if (x.stage !== 'card' || !x.cur) return viewRound(x);
    const id = x.cur.id, c = C.card(id); if (!c || !C.live(id) && x.mode !== 'free') { C.skip(C.mine(), id); return viewRun(); }
    const [at, of] = place(x), bk = (C.metas()[id] || {}).b, bar = x.mode === 'free' ? at / of : (x.rd || 0) / Math.max(1, x.rn), hint = !x.cur.open && x.mode === 'learn' && c.h && !x.cur.check ? '<details class="fchelp"><summary>Hint</summary>' + esc(c.h) + '</details>' : '';
    return '<div class="wrap fcrun" id="main"><div class="qtop"><div class="qbar"><button class="iconbtn" data-a="fcexit" aria-label="Exit">' + I.x + '</button><button class="pos" data-a="fcover" aria-label="' + (x.mode === 'free' ? '' : 'Round ' + x.round + ', ') + 'card ' + at + ' of ' + of + '. Session details"><small>' + (x.mode === 'free' ? NAMES.free : x.drill ? 'Difficult cards' : 'Round ' + x.round) + '</small><span>' + (x.drill ? plural(x.again.length + 1, 'card') + ' left' : at + ' of ' + of) + I.chev + '</span></button><button class="iconbtn saver" data-a="fcbook" data-id="' + esc(id) + '" aria-pressed="' + !!bk + '" aria-label="Bookmark">' + I.mark + '</button><button class="iconbtn" data-a="fccmenu" data-id="' + esc(id) + '" aria-label="More">' + I.more + '</button></div><div class="progress" aria-hidden="true"><div style="width:' + Math.round(bar * 100) + '%"></div></div></div>' +
      '<p class="fcctx"><span>' + esc(context(id)) + (x.cur.repeat ? ' · back again' : '') + '</span>' + (C.canUndo(x) ? '<button class="fcundo" data-a="fcundo">' + UNDO + 'Undo</button>' : '') + '</p>' + hint +
      '<div class="fcstage' + (x.cur.check ? ' ischeck' : '') + '"><i class="pile p2" aria-hidden="true"></i><i class="pile p1" aria-hidden="true"></i>' + (x.cur.check ? checkHtml(id, c, x.cur) : flipCard(id, c, x.cur.open)) + '</div></div><div class="fcfoot">' + foot(x) + '</div>';
  }
  function viewRound(x) {
    const hard = C.hardOf(x).length, next = x.mode === 'learn' ? C.freshCount(x.scope) : x.mode === 'review' ? C.dueCount(x.scope) : 0, size = x.mode === 'learn' ? C.LEARN_N : next > C.CATCHUP_OVER || x.catchup ? C.CATCHUP_N : C.REVIEW_N, marks = Object.values(x.rseen || {}), knew = marks.filter(m => m === 'n' || m === 's').length, better = Object.values(x.seen).filter(s => 'mp'.includes(s.f) && 'sn'.includes(s.l)).length;
    const head = x.mode === 'free' ? 'That was every card' : next ? 'Round ' + x.round + ' done' : x.mode === 'learn' ? 'No new cards left' : 'Everything due is done', u = ui(), key = x.id + x.round + x.n; if (u.rk !== key) { u.rk = key; u.rl = novaOn() && novaHere() ? novaSay(better ? 'improved' : hard > 3 ? 'hard' : 'round', better ? plural(better, 'card') : '') : ''; }
    return wrap('<section class="fcround"><span class="seal t-green">' + I.check + '</span><h1>' + head + '</h1><p>' + (x.mode === 'learn' ? plural(x.rn, 'new card') + ' introduced in this round.' + (hard ? ' ' + plural(hard, 'card') + ' will come back tomorrow, or practise them now.' : ' They all come back tomorrow.') : x.mode === 'review' ? knew + ' of ' + marks.length + ' cards remembered in this round.' : 'Free Practice did not change your review dates.') + '</p>' + novaBubble(u.rl) + '<div class="acts-col">' +
      (next ? btn('fcnextround', 'Continue · Next ' + Math.min(size, next), {}, 'primary') : '') + (hard ? btn('fcdrill', 'Review Difficult Cards · ' + hard, {}, next ? '' : 'primary') : '') + (x.mode === 'free' ? btn('fcagain', 'Go Again') : '') + btn('fcfinish', x.mode === 'free' || !next ? 'Finish' : 'Finish for Now', {}, next || hard ? '' : 'primary') + '</div>' + (C.canUndo(x) ? '<button class="fcundo" data-a="fcundo">' + UNDO + 'Undo the last rating</button>' : '') + '</section>');
  }
  /* ---------- the summary ---------- */
  function viewDone() {
    const s = C.peek(C.K.sum, null); if (!s || !s.total) { setTimeout(() => nav.swap('#/flashcards'), 0); return ''; } const u = ui(), self = s.self.m + s.self.p + s.self.s + s.self.n, chk = s.right + s.wrong, t = C.today(); if (u.dl == null) u.dl = novaOn() && novaHere() ? novaSay(s.locked ? 'locked' : s.improved ? 'improved' : 'round', s.improved ? plural(s.improved, 'card') : '') : '';
    const row = (l, v) => '<li><span>' + l + '</span><b>' + v + '</b></li>', st = (v, l) => '<div class="metric"><span>' + l + '</span><b>' + v + '</b></div>', when = s.next ? s.next - t : 0, hard = s.hard.filter(id => C.card(id) && C.live(id));
    return wrap('<div class="reshead"><a class="iconbtn" data-a="back" href="#/flashcards" aria-label="Close">' + I.x + '</a><div><h1>Session done</h1><p>' + esc(NAMES[s.mode] + (s.label ? ' · ' + s.label : '')) + '</p></div></div><section class="scorecard"><div class="fcstat three">' + st(s.total, s.total === 1 ? 'Card studied' : 'Cards studied') + st(clock(s.secs), 'Active time') + (s.mode === 'free' ? st(s.answers, 'Answers') : st(s.rounds, s.rounds === 1 ? 'Round' : 'Rounds')) + '</div>' + novaBubble(u.dl) + '</section>' + D.xpBox(s.id) +
      '<ul class="fcsum">' + (s.intro ? row('New cards introduced', s.intro + (s.fresh ? ' of ' + (s.intro + s.fresh) : '')) : '') + (s.reviewed ? row('Scheduled reviews done', s.reviewed) : '') + (s.improved ? row('Improved after a hard start', s.improved) : '') + (s.locked ? row('Newly Locked In', s.locked) : '') + (hard.length ? row('Need attention', hard.length) : '') + (s.due ? row('Still due today', s.due) : '') + (s.tomorrow ? row('Due tomorrow', s.tomorrow) : '') + (when > 1 ? row('Next scheduled review', 'in ' + when + ' days') : '') + (s.fresh ? row('New cards left', s.fresh) : '') + '</ul>' +
      (self ? '<h2>How you rated yourself</h2><div class="fcrated">' + RATE.map(([v, l]) => '<span class="r-' + v + '"><b>' + s.self[v] + '</b>' + l + '</span>').join('') + '</div><p class="empty">Your latest rating for each card.</p>' : '') + (chk ? '<h2>Marked by DOMiNANCE</h2><div class="fcstat three">' + st(s.right, 'Correct') + st(s.wrong, 'Incorrect') + st(Math.round(s.right / chk * 100) + '%', 'Accuracy') + '</div>' + (s.both ? '<p class="empty">' + plural(s.both, 'card') + ' ' + (s.both === 1 ? 'was' : 'were') + ' both rated and marked, and ' + (s.both === 1 ? 'is' : 'are') + ' counted in both lists.</p>' : '') : '') +
      '<div class="acts-col">' + (s.mode === 'learn' && s.fresh ? btn('fcmorelearn', 'Continue Learning', {}, 'primary') : s.mode === 'review' && s.due ? btn('fcmorelearn', 'Continue Smart Review', {}, 'primary') : '') + (hard.length ? btn('fcharddone', 'Review Difficult Cards · ' + hard.length) : '') + '<a class="btn' + ((s.mode === 'learn' && s.fresh) || (s.mode === 'review' && s.due) ? '' : ' primary') + '" data-a="back" href="#/flashcards">Done</a></div>');
  }

  /* ---------- the calendar, NOVA, reminders ---------- */
  function calendar(sh) {
    const now = new Date(), at = new Date(now.getFullYear(), now.getMonth() + (sh.mo || 0), 1), n = new Date(at.getFullYear(), at.getMonth() + 1, 0).getDate(), lead = (at.getDay() + 6) % 7, t = C.today(), P = window.DQP, list = P.state().days, s = P.streakNow(), saved = new Set(s.saved); let k = 0;
    const days = [...Array(n)].map((_, i) => { const d = C.dayOf(new Date(at.getFullYear(), at.getMonth(), i + 1, 12).getTime()), on = P.qualifies(list[d], d), sh = saved.has(d); if (on) k++; return '<span class="' + (on ? 'on' : sh ? 'saved' : '') + (d === t ? ' now' : '') + (d > t ? ' later' : '') + '"' + (on ? ' aria-label="' + (i + 1) + ', studied"' : sh ? ' aria-label="' + (i + 1) + ', protected by a shield"' : '') + '>' + (i + 1) + (sh ? I.shield : '') + '</span>'; }).join('');
    return '<div class="fcstat"><div class="metric"><span>Current streak</span><b>' + plural(s.now, 'day') + '</b></div><div class="metric"><span>Best streak</span><b>' + plural(s.best, 'day') + '</b></div></div><div class="calhead"><button class="iconbtn" data-a="fcmonth" data-v="-1" aria-label="Previous month">' + I.back + '</button><b role="status">' + at.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) + '</b><button class="iconbtn" data-a="fcmonth" data-v="1"' + ((sh.mo || 0) >= 0 ? ' disabled' : '') + ' aria-label="Next month">' + I.chev + '</button></div><div class="cal"><i>M</i><i>T</i><i>W</i><i>T</i><i>F</i><i>S</i><i>S</i>' + '<u></u>'.repeat(lead) + days + '</div><p class="empty">' + plural(k, 'study day') + ' this month. Any one of these makes a study day: ten different questions, five different flashcards, five practical stations, a sign lesson, or a Breakdown with its check. With fewer than five cards, all of them count.</p>';
  }
  function novaSheet(sh, panel) {
    const p = novaProgress(), here = novaHere(), due = C.dueCount(), bar = (v, of, l) => '<div class="novaneed"><span>' + l + '</span><b>' + v + ' of ' + of + '</b><i class="fbar" aria-hidden="true"><i style="width:' + Math.round(v / of * 100) + '%"></i></i></div>'; if (!sh.say) sh.say = here ? novaSay(due ? 'due' : 'clear', due ? plural(due, 'card') : '') : ((lines || {}).sample || [''])[0];
    return panel('Agent NOVA', '<div class="novashow' + (here ? '' : ' locked') + '"><i class="glow" aria-hidden="true"></i>' + novaPic() + (here ? '' : '<span class="nlock">' + LOCK + '</span>') + '</div>' + (sh.say ? '<blockquote>“' + esc(sh.say) + '”</blockquote>' : '') + '<p>Calm, watchful and a little dry. Good company in Flashcards, and quiet unless there is something worth saying.</p>' + (here ? '<p class="novahas">' + I.check + 'Unlocked for good</p>' : '<p class="lbl">Two ways to unlock NOVA</p>' + bar(p.days, C.NOVA_DAYS, 'Flashcard days in a row') + bar(p.cards, C.NOVA_CARDS, 'Cards Locked In') + '<p class="empty">Everything else in Flashcards is already open to you.</p>') + '<button class="linkbtn" data-a="go" data-k="#/flashcards/settings">Flashcard settings</button>', 'novasheet');
  }
  const REMIND = { on: 0, due: 1, streak: 1, near: 1, at: '18:00', from: '22:00', to: '06:00' }, reminders = () => Object.assign({}, REMIND, store.get('dq.remind', {}));
  function viewSettings() {
    const p = reminders(), can = 'Notification' in window, sw = (k, l, s, on, off) => '<label' + (off ? ' class="off"' : '') + '><span><b>' + l + '</b>' + (s ? '<small>' + s + '</small>' : '') + '</span><input type="checkbox" role="switch" data-fc="set" data-k="' + k + '"' + (on ? ' checked' : '') + (off ? ' disabled' : '') + '></label>', time = (k, l) => '<label class="tm"><span><b>' + l + '</b></span><input type="time" data-fc="time" data-k="' + k + '" value="' + p[k] + '"' + (p.on ? '' : ' disabled') + '></label>';
    return wrap(top('Flashcard settings', '#/settings') + '<div class="swrow list">' + sw('nova', 'Agent NOVA', 'Off hides NOVA everywhere. Your progress towards unlocking still counts.', novaOn()) + ('vibrate' in navigator ? sw('buzz', 'Vibration', 'A short tap when you rate a card', !store.get('dq.nobuzz', 0)) : '') + '</div><h2>Daily reminder</h2><p class="empty">One message a day at most, and none once you have reached that day’s goal.</p><div class="swrow list">' + sw('on', 'Remind me', can ? '' : 'This browser cannot show notifications', p.on, !can) + sw('due', 'Cards due', '', p.due, !p.on) + sw('streak', 'My streak', '', p.streak, !p.on) + sw('near', 'Nearly Locked In', '', p.near, !p.on) + time('at', 'Remind me from') + time('from', 'Quiet from') + time('to', 'Quiet until') + '</div><p class="banner soft">For now a reminder can only appear while DOMiNANCE is open on this phone, even in the background. Reminders to a closed app need our server, which is not ready yet.</p>' + (can && p.on && Notification.permission === 'denied' ? '<p class="banner">Notifications are blocked for this site. Allow them in your browser settings to see reminders.</p>' : ''));
  }

  /* ---------- sheets ---------- */
  const sure = (title, text, act, label, more) => ({ kind: 'fcsure', title, text, act, label, more });
  function cardMenu(sh, panel) {
    const id = sh.id, c = C.card(id); if (!c) return ''; const m = C.metas()[id] || {}, own = !C.isCurated(id), rec = C.recs()[id], more = { id }, inRun = page(S().route) === 'run';
    return panel(own ? 'Card' : 'DOMiNANCE card', '<p class="fcwhat">' + lineOf(c) + '</p><div class="tiles">' + tile('fcbook', more, 'mark', 'violet', m.b ? 'Remove bookmark' : 'Bookmark', '') + tile('fcnote', more, 'chat', 'blue', m.n ? 'Edit your note' : 'Add a private note', 'Only you can see it') + (own ? tile('fcedit', more, 'sliders', 'green', 'Edit card', '') : tile('fccopy', more, 'spark', 'green', 'Make a copy I can edit', 'Starts as a new card')) +
      (c.q && c.c ? tile('fcsource', more, 'qbank', 'gold', 'Open the question', 'From the Q Bank') : '') + (rec && rec.due > C.today() + 1 ? tile('fctomorrow', more, 'clock', 'gold', 'Review tomorrow', 'Now ' + nextWhen(rec).toLowerCase()) : '') + tile('fcadd2', more, 'folder', 'blue', own ? 'Move to another deck' : 'Also keep in my deck', '') +
      tile('fcsuspend', { id, v: m.s ? '' : 1 }, 'timer', 'gold', m.s ? 'Bring back into study' : 'Suspend', m.s ? '' : 'Leaves study until you bring it back. Progress is kept.') + (own ? '' : tile('fcreport', more, 'flag', 'gold', 'Report this card', '')) + (rec ? tile('fcreset', more, 'refresh', 'red', 'Start this card again', nextWhen(rec)) : '') + (own ? tile('fcdel', more, 'x', 'red', 'Delete card', '') : '') + '</div>');
  }
  function sheet(sh, panel) {
    if (window.DQEdit && window.DQEdit.kinds.includes(sh.kind)) return window.DQEdit.sheet(sh, panel);
    if (sh.kind === 'fcstart') return startSheet(sh, panel);
    if (sh.kind === 'fcqone') { const c = C.card(sh.id); return c ? panel('Your flashcard', '<div class="fcpv">' + front(c) + (c.o ? '<ol class="fcqo">' + c.o.map((t, i) => '<li' + (i === c.a ? ' class="ok"' : '') + '>' + esc(t) + '</li>').join('') + '</ol>' : '<hr><div class="fcans">' + answerHtml(c) + '</div>') + (why(c) ? '<div class="fcwhy">' + why(c) + '</div>' : '') + '</div><p class="empty">In ' + esc(deckTitle(c.d)) + '. ' + nextWhen(C.recs()[sh.id]) + '.</p>') : ''; }
    if (sh.kind === 'fccard') return cardMenu(sh, panel);
    if (sh.kind === 'fcnova') return novaSheet(sh, panel);
    if (sh.kind === 'fcstreak') return panel('Study streak', calendar(sh));
    if (sh.kind === 'fcbusy') { const x = C.current(); return panel('You have an unfinished session', '<p>' + esc(NAMES[x ? x.mode : 'learn'] + (x && x.label ? ' · ' + x.label : '')) + '. What you answered is saved either way.</p><div class="acts-col">' + btn('fcresume', 'Resume it', {}, 'primary') + btn('fcfresh', 'Finish it and start the new one') + '</div>'); }
    if (sh.kind === 'fcsure') return panel(esc(sh.title), '<p>' + esc(sh.text) + '</p><div class="acts"><button class="btn" data-a="closesheet">Cancel</button>' + btn(sh.act, sh.label, sh.more, 'danger') + '</div>');
    if (sh.kind === 'fcexit') { const x = C.current(); if (!x) return ''; return panel('Leaving?', '<p>' + (x.n ? 'Every answer is saved. You can come back to this exact card.' : 'You have not answered a card yet.') + '</p>' + overview(x) + '<div class="acts-col">' + btn('fclater', x.n ? 'Resume Later' : 'Leave', {}, 'primary') + (x.n ? btn('fcfinish', 'Finish &amp; View Summary') : '') + '</div>'); }
    if (sh.kind === 'fcover') { const x = C.current(); if (!x) return ''; return panel('This session', overview(x) + '<div class="acts-col"><button class="btn primary" data-a="closesheet">Resume Session</button>' + btn('fcfinish', 'Finish for Now') + '</div>'); }
    if (sh.kind === 'fcdeck') { const d = deckOf(sh.id); if (!d) return ''; const more = { id: d.id }, mine = d.kind !== 'course';
      return panel(esc(d.title), '<div class="tiles">' + (mine ? tile('fcnewcard', more, 'spark', 'green', 'Add a card', '') + tile('fcrename', more, 'sliders', 'blue', 'Name, course and topic', '') + tile('fcshare', more, 'user', 'violet', 'Share this deck', '') + tile('fcdeldeck', more, 'x', 'red', 'Delete deck', '') : tile('fcoff', more, 'x', 'red', 'Remove from My Decks', 'Your progress is kept')) + '</div>'); }
    if (sh.kind === 'fcbulk') { const n = sh.ids.length, own = sh.ids.filter(id => !C.isCurated(id)).length, m = C.metas(), more = {}; return panel(n + ' selected', '<div class="tiles">' + tile('fcbbook', more, 'mark', 'violet', sh.ids.every(id => (m[id] || {}).b) ? 'Remove bookmarks' : 'Bookmark', '') + (sh.ids.some(id => !(m[id] || {}).s) ? tile('fcbsusp', { v: 1 }, 'timer', 'gold', 'Suspend', 'Progress is kept') : '') + (sh.ids.some(id => (m[id] || {}).s) ? tile('fcbsusp', { v: '' }, 'timer', 'green', 'Bring back into study', '') : '') + tile('fcadd2', { id: '' }, 'folder', 'blue', 'Add to a deck', 'Your own cards move. DOMiNANCE cards are also kept there.') + tile('fcreset', { id: '' }, 'refresh', 'red', 'Start them again', '') + (own ? tile('fcdel', { id: '' }, 'x', 'red', own === n ? 'Delete' : 'Delete the ' + own + ' you made', '') : '') + '</div>'); }
    if (sh.kind === 'fcdbulk') { const own = sh.ids.filter(id => (deckOf(id) || {}).kind !== 'course').length; return panel(plural(sh.ids.length, 'deck'), '<div class="tiles">' + (own < sh.ids.length ? tile('fcoffsel', {}, 'x', 'gold', 'Remove course decks', 'Your progress is kept') : '') + (own ? tile('fcdeldecks', {}, 'x', 'red', 'Delete ' + plural(own, 'deck') + ' of mine', '') : '') + '</div>'); }
    if (sh.kind === 'fcnote') return panel('Private note', '<label class="sr" for="fcnt">Your note</label><textarea id="fcnt" class="fcta" rows="5" maxlength="1000" placeholder="Only you can see this">' + esc((C.metas()[sh.id] || {}).n || '') + '</textarea><div class="acts"><button class="btn" data-a="closesheet">Cancel</button>' + btn('fcnotego', 'Save', { id: sh.id }, 'primary') + '</div>');
    if (sh.kind === 'fcmove') { const l = C.own().decks; return panel('Choose a deck', '<div class="tiles">' + l.map(d => tile('fcmovego', { id: d.id }, 'folder', 'violet', esc(d.title), plural(cardsIn(d.id).length, 'card'))).join('') + '</div><div class="namer"><label class="sr" for="fcnd">New deck</label><input id="fcnd" class="tin" maxlength="60" placeholder="New deck" autocomplete="off">' + btn('fcmovego', 'Add', { id: '' }) + '</div>'); }
    return '';
  }
  const overview = x => { const pend = x.again.length, chk = Object.values(x.seen).filter(s => s.chk != null).length, row = (l, v) => '<li><span>' + l + '</span><b>' + v + '</b></li>', [at, of] = x.cur ? place(x) : [x.rd, x.rn]; return '<ul class="fcsum">' + row('Studying', esc(x.label || 'All decks')) + (x.mode === 'free' ? row('Card', at + ' of ' + of) : row('Round', x.round) + (x.mode === 'learn' ? row('New cards introduced', x.intro) + row('New in this round', (x.rd || 0) + ' of ' + x.rn) : row('Scheduled reviews in this round', (x.rd || 0) + ' of ' + x.rn)) + row('Coming back', plural(pend, 'card'))) + (chk ? row('Checks completed', chk) : '') + row('Active time', clock(x.secs)) + '</ul>'; };

  /* ---------- drawing ---------- */
  function view(r) { const p = page(r); return p === 'home' ? viewHome(r) : p === 'decks' ? viewDecks(r) : p === 'explore' ? viewExplore(r) : p === 'run' ? viewRun() : p === 'done' ? viewDone() : p === 'settings' ? viewSettings() : p === 'browse' ? viewBrowse(r) : p === 'deck' ? viewDeck(r) : window.DQEdit.view(r, p); }
  function drawn(r) {
    hydrate(); document.body.dataset.fc = page(r); const p = page(r); if (p === 'new' || p === 'edit') window.DQEdit.drawn(); if (p !== 'run') { prev = null; return; }
    const x = C.current(), key = x && x.cur ? x.id + ':' + x.n + ':' + x.cur.id + ':' + (x.pos || 0) : ''; const el = document.querySelector('.fcstage .fccard');
    if (prev && el && prev.key !== key && !still()) { // the answered card glides off while the next one is already there to use
      const g = prev.html, box2 = document.createElement('div'); box2.className = 'fcghost ' + prev.way; box2.setAttribute('aria-hidden', 'true'); box2.inert = true; box2.innerHTML = g; box2.querySelectorAll('[data-a],[id]').forEach(e => { e.removeAttribute('data-a'); e.removeAttribute('id'); }); el.parentNode.appendChild(box2); hydrate(box2); setTimeout(() => box2.remove(), 260); el.classList.add('rise');
    }
    if (el) prev = { key, html: el.outerHTML, way: '' };
    if (x && x.cur && x.cur.lock && !store.get('dq.fcshown', '').includes(x.id + x.n)) { store.set('dq.fcshown', x.id + x.n); snd.play('streak'); D.confetti(18, el); }
    const t = document.querySelector('.fcin input:not([disabled])'); if (t && !S().sheet && matchMedia('(hover:hover)').matches) t.focus({ preventScroll: true });
  }
  const buzz = () => { try { if (navigator.vibrate && !store.get('dq.nobuzz', 0) && !still()) navigator.vibrate(8); } catch (e) { } };
  function outcome(a) { if (a.error === 'moved') { toast('This session moved on in another tab.'); render(); return false; } if (a.error === 'full') { toast('There is no room left on this device, so that answer was not saved. Free some space and try again.'); return false; } if (a.nova) setTimeout(() => { if (novaOn()) { toast('Agent NOVA is here. ' + novaSay('unlock')); if (!still()) D.confetti(30); } }, 700); return true; }
  function rate(v) { const x = C.mine(); if (!x || !x.cur || !x.cur.open || x.cur.check) return; if (prev) { const el = document.querySelector('.fcstage .fccard'); prev = { key: prev.key, html: el ? el.outerHTML : prev.html, way: v === 'm' || v === 'p' ? 'left' : 'right' }; } buzz(); if (outcome(C.answer(x, v, false))) { snd.play('tap'); seen(x.cur && x.cur.id); render(); window.scrollTo(0, 0); } }
  function seen(id) { const m = C.metas()[id]; if (m && m.u) C.setMeta([id], { u: 0 }); }
  function settle(given, know) {
    const x = C.mine(); if (!x || !x.cur || !x.cur.check || x.cur.open) return; const id = x.cur.id, k = C.checkOf(C.card(id), x.cur.turn); x.cur.given = given; const ok = know !== false && C.markCheck(k, given), a = C.answer(x, ok ? 'n' : 'm', true); if (!outcome(a)) return;
    seen(id); snd.play(ok ? 'ok' : 'no'); buzz(); render(); const el = document.querySelector('.fcres2'); if (el) el.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' });
  }
  // Turning the card only changes the card: no new drawing, so the 300 ms turn is smooth and scrolling stays put.
  function flip() {
    const r = S().route, p = page(r), el = document.querySelector('.fccard.flip'); if (!el) return; const open = !el.classList.contains('open');
    if (p === 'run') { const x = C.mine(); if (!x || !x.cur || x.cur.check || !C.flip(x, open)) return; document.querySelector('.fcfoot').innerHTML = foot(C.current()); const h = document.querySelector('.fchelp'); if (h) h.hidden = open; } else ui().o = open;
    el.classList.toggle('open', open); el.querySelector('.f').inert = open; el.querySelector('.b').inert = !open; const s = document.querySelector('.fcsr'); if (s) s.textContent = open ? 'Hide the answer' : 'Show the answer'; snd.play('tap'); if (prev && p === 'run') prev.html = el.outerHTML;
  }
  function finish() { const x = C.mine(); if (!x) { nav.swap('#/flashcards'); return; } S().sheet = null; const any = x.n, s = C.finish(x); if (any && !s) { toast('There is no room left on this device to save this.'); return; } if (any) nav.swap('#/flashcards/done'); else nav.back('#/flashcards'); }
  function zoom(el) { // the picture with its covers, larger. Scroll to move, buttons to go closer.
    const z = document.createElement('div'); z.className = 'zoom fczoom'; z.setAttribute('role', 'dialog'); z.setAttribute('aria-label', 'Picture'); const c = el.cloneNode(true); c.removeAttribute('data-a'); c.removeAttribute('role'); c.removeAttribute('tabindex'); let k = 1;
    z.innerHTML = '<div class="zs"></div><div class="zb"><button class="btn icon" data-z="-1" aria-label="Smaller">−</button><button class="btn icon" data-z="1" aria-label="Larger">+</button><button class="btn primary" data-z="0">Close</button></div>'; const s = z.firstChild; s.appendChild(c); const set = () => { c.style.width = 100 * k + '%'; }; set();
    z.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('[data-z]'); if (b && b.dataset.z !== '0') { const x = (s.scrollLeft + s.clientWidth / 2) / s.scrollWidth, y = (s.scrollTop + s.clientHeight / 2) / s.scrollHeight; k = Math.max(1, Math.min(4, k + .5 * +b.dataset.z)); set(); s.scrollLeft = x * s.scrollWidth - s.clientWidth / 2; s.scrollTop = y * s.scrollHeight - s.clientHeight / 2; } else if (b || e.target === s) { z.remove(); el.focus(); } }); document.body.appendChild(z); z.querySelector('.primary').focus();
  }
  // Back on the phone during a session: close what is open, or ask.
  let going = 0; // the student has already said they are leaving
  function hold() { if (Date.now() - going < 600) { going = 0; return false; } const r = S().route; if (!r || r.view !== 'flashcards') return false; const z = document.querySelector('.fczoom'); if (z) { z.remove(); return true; } if (page(r) === 'new' || page(r) === 'edit') return window.DQEdit.hold(); if (page(r) !== 'run') return false; if (S().sheet) { S().sheet = null; render(); return true; } const x = C.current(); if (!x || x.stage !== 'card' || !x.n) { if (x && !x.n) C.commit({ [C.K.run]: null }); return false; } S().sheet = { kind: 'fcexit' }; render(); return true; }

  /* ---------- actions ---------- */
  const mini = sh => { S().sheet = sh; render(); }; // over the study screen a sheet is not a step in the tab
  const openSheet = sh => { if (page(S().route) === 'run' || S().route.view !== 'flashcards') mini(sh); else if (S().sheet && nav.entry().sheet === S().sheet) { nav.sheet(sh); S().sheet = sh; render(); } else nav.sheet(sh); };
  const shut = () => { if (S().sheet && nav.entry().sheet !== S().sheet) { S().sheet = nav.entry().sheet || null; render(); } else if (S().sheet) nav.back(); else render(); };
  const chosen = () => { const u = ui(); return u.sel || []; };
  async function click(act, el, e) {
    const r = S().route, sh = S().sheet, id = el.dataset.id, v = el.dataset.v, u = ui(); if (window.DQEdit.click(act, el, e)) return;
    switch (act) {
      case 'fcflip': { if (e && e.target.closest('button,a,summary,details,input,.occ') && !e.target.closest('.fcsr')) return; const sel = getSelection(); if (sel && !sel.isCollapsed) return; flip(); break; }
      case 'fcrate': rate(v); break;
      case 'fcpickopt': settle(+el.dataset.i); break;
      case 'fccheck': { const x = C.current(); if (x.cur.check === 'order') { settle(x.cur.given); break; } const g = [...document.querySelectorAll('.fcin input')].map(i => i.value.trim()); if (g.every(t => !t)) { toast('Type an answer first'); const i = document.querySelector('.fcin input'); if (i) i.focus(); return; } settle(x.cur.check === 'blanks' ? g : g[0]); break; }
      case 'fcgive': { const x = C.current(); settle(x.cur.check === 'order' ? x.cur.given : x.cur.check === 'blanks' ? [] : '', false); break; }
      case 'fcmoveup': case 'fcmovedown': { const x = C.mine(), i = +el.dataset.i, j = act === 'fcmoveup' ? i - 1 : i + 1, g = x.cur.given; [g[i], g[j]] = [g[j], g[i]]; C.save(x); render(); const b = document.querySelector('[data-a="' + act + '"][data-i="' + j + '"]'); if (b) (b.disabled ? document.querySelector('.fcorder .iconbtn:not([disabled])') : b).focus(); break; }
      case 'fccontinue': { if (prev) prev.way = 'right'; if (outcome(C.carryOn(C.mine()))) { render(); window.scrollTo(0, 0); } break; }
      case 'fcundo': { if (C.undo(C.mine())) { prev = null; render(); toast('Rating undone'); } break; }
      case 'fcjump': { const x = C.mine(); prev = null; C.jump(x, +v); render(); break; }
      case 'fcexit': { const x = C.current(); if (x && !x.n) { C.commit({ [C.K.run]: null }); nav.back('#/flashcards'); } else mini({ kind: 'fcexit' }); break; }
      case 'fcover': mini({ kind: 'fcover' }); break;
      case 'fclater': { const x = C.current(); S().sheet = null; if (x && !x.n) C.commit({ [C.K.run]: null }); else toast('Saved. Resume it from Home or Flashcards.'); going = Date.now(); nav.back('#/flashcards'); break; }
      case 'fcfinish': finish(); break;
      case 'fcnextround': { prev = null; C.nextRound(C.mine()); render(); window.scrollTo(0, 0); break; }
      case 'fcdrill': { prev = null; C.drill(C.mine()); render(); window.scrollTo(0, 0); break; }
      case 'fcagain': { const x = C.mine(); C.finish(x); C.begin({ mode: 'free', scope: x.scope, order: x.order, label: x.label, back: x.back }); prev = null; render(); break; }
      case 'fcmorelearn': { const s = C.peek(C.K.sum, {}); replaceRun({ mode: s.mode, scope: s.scope, order: s.order, label: s.label }); break; }
      case 'fcharddone': { const s = C.peek(C.K.sum, {}); replaceRun({ mode: 'free', scope: { ids: s.hard }, label: 'Difficult cards' }); break; }
      case 'fcresume': S().sheet = null; if (nav.entry().sheet) nav.swap('#/flashcards/run'); else go('#/flashcards/run'); break;
      case 'fcfresh': { const o = Object.assign({}, sh.o, { sure: 1 }); C.finish(C.mine()); const run = C.begin(Object.assign({}, o)); if (!run) { shut(); toast(nothing(o.mode)); break; } prev = null; nav.swap('#/flashcards/run'); break; }
      case 'fcreview': start({ mode: 'review', scope: { all: 1 } }); break;
      case 'fclearn': choose('learn'); break;
      case 'fcfree': choose('free'); break;
      case 'fcstsel': sh.sel = sh.sel.includes(id) ? sh.sel.filter(x => x !== id) : sh.sel.concat(id); render(); break;
      case 'fcstall': { const l = listDecks().filter(d => amount(sh.mode, d.id)).map(d => d.id); sh.sel = l.every(x => sh.sel.includes(x)) ? [] : l; render(); break; }
      case 'fcstorder': sh.order = v; render(); break;
      case 'fcstgo': { const l = listDecks().filter(d => sh.sel.includes(d.id)).map(d => d.id), o = { mode: sh.mode, scope: { decks: l }, order: sh.order, label: l.length === 1 ? deckTitle(l[0]) : plural(l.length, 'deck') }; fromSheet(o); break; }
      case 'fcstreak': nav.sheet({ kind: 'fcstreak', mo: 0 }); break;
      case 'fcmonth': sh.mo = Math.min(0, (sh.mo || 0) + +v); render(); break;
      case 'fcnova': nav.sheet({ kind: 'fcnova' }); break;
      case 'fctab': u.tab = v; if (u.sel) u.sel = []; render(); break;
      case 'fcdselect': u.sel = u.sel ? null : []; render(); break;
      case 'fcdsel': case 'fccsel': u.sel = u.sel.includes(id) ? u.sel.filter(x => x !== id) : u.sel.concat(id); { const y = scrollY; render(); scrollTo(0, y); } break;
      case 'fcdstudy': nav.sheet({ kind: 'fcstudy', ids: chosen() }); break;
      case 'fcdmore': if (chosen().length) nav.sheet({ kind: 'fcdbulk', ids: chosen() }); break;
      case 'fcdmenu': nav.sheet({ kind: 'fcdeck', id }); break;
      case 'fcoff': case 'fcoffsel': { (id ? [id] : sh.ids.filter(x => (deckOf(x) || {}).kind === 'course')).forEach(C.deactivate); toast('Removed. Your progress is kept.'); u.sel = null; if (sh) shut(); else render(); break; }
      case 'fcxsel': u.xs = u.xs ? null : []; render(); break;
      case 'fcxpick': u.xs = u.xs.includes(id) ? u.xs.filter(x => x !== id) : u.xs.concat(id); render(); break;
      case 'fcxadd': { const l = shelfOf(r.year).filter(d => d.tier !== 'deep' && u.xs.includes(d.c + '|' + d.topic) && !isOn(d)); el.disabled = true; const n = await activate(l); if (n) { u.xs = null; toast(n === 1 ? 'Added to My Decks' : n + ' decks added'); } render(); break; }
      case 'fcadd': case 'fcaddsys': { const l = act === 'fcadd' ? shelf.filter(d => d.id === id) : shelfOf(r.year).filter(d => d.c === el.dataset.c && String(d.sys) === el.dataset.s && d.tier !== 'deep' && !isOn(d)); el.disabled = true; const n = await activate(l); if (n) toast(n === 1 ? 'Added to My Decks' : n + ' decks added'); render(); break; }
      case 'fccount': go('#/flashcards/' + r.deck + '/browse'); ui().f = v; render(); break;
      case 'fcgo': { const t = v === 'tricky'; if (el.classList.contains('off')) { toast(nothing(v)); break; } const rec = C.recs(); start({ mode: t ? 'free' : v, scope: t ? { ids: cardsIn(r.deck).filter(x => C.statusOf(rec[x]) === 2) } : { decks: [r.deck] }, label: deckTitle(r.deck) + (t ? ', Tricky Ones' : '') }); break; }
      case 'fcfilter': u.f = v; u.i = 0; u.o = false; render(); break;
      case 'fcfull': u.full = !!v; u.i = 0; u.o = false; render(); break;
      case 'fcbmove': u.i = Math.max(0, (u.i || 0) + +v); u.o = false; render(); break;
      case 'fcmorecards': u.n = (u.n || 60) + 60; render(); break;
      case 'fcexp': u.x = u.x === id ? '' : id; render(); break;
      case 'fccselect': u.sel = u.sel ? null : []; render(); break;
      case 'fccall': { const l = browseIds(r); u.sel = l.every(x => u.sel.includes(x)) ? [] : l; render(); break; }
      case 'fcpracsel': { const l = chosen(); u.sel = null; start({ mode: 'free', scope: { ids: l }, order: 'mixed', label: plural(l.length, 'chosen card') }); break; }
      case 'fcbulk': nav.sheet({ kind: 'fcbulk', ids: chosen() }); break;
      case 'fcbbook': { const m = C.metas(), on = !sh.ids.every(x => (m[x] || {}).b); C.setMeta(sh.ids, { b: on ? 1 : 0 }); u.sel = null; shut(); break; }
      case 'fcbsusp': C.setMeta(sh.ids, { s: v ? 1 : 0 }); u.sel = null; shut(); toast(v ? 'Suspended' : 'Back in study'); break;
      case 'fccmenu': openSheet({ kind: 'fccard', id }); break;
      case 'fcbook': { const on = !(C.metas()[id] || {}).b; C.setMeta([id], { b: on ? 1 : 0 }); if (sh) shut(); else render(); toast(on ? 'Bookmarked' : 'Bookmark removed'); break; }
      case 'fcnote': openSheet({ kind: 'fcnote', id }); break;
      case 'fcnotego': C.setMeta([id], { n: document.getElementById('fcnt').value.trim() }); shut(); toast('Note saved'); break;
      case 'fcsuspend': C.setMeta([id], { s: v ? 1 : 0 }); shut(); toast(v ? 'Suspended. Find it under Suspended in its deck.' : 'Back in study'); break;
      case 'fctomorrow': { const rec = C.recs()[id]; toast(!rec ? 'This card is new. Learn it first.' : C.bringForward(id) ? 'It will come back tomorrow' : 'It is already due by tomorrow'); if (sh) shut(); break; }
      case 'fcreset': { const ids = id ? [id] : sh.ids; openSheet(sure(ids.length === 1 ? 'Start this card again?' : 'Start ' + ids.length + ' cards again?', 'The schedule, checked days and Locked In status are removed. The card itself, bookmarks and notes stay.', 'fcresetgo', 'Start again', { ids: ids.join('|') })); break; }
      case 'fcresetgo': C.reset(el.dataset.ids.split('|')); u.sel = null; shut(); toast('Back to New'); break;
      case 'fcdel': { const ids = (id ? [id] : sh.ids).filter(x => !C.isCurated(x)), c = C.card(ids[0]) || {}, pair = ids.length === 1 && c.dir; openSheet(sure(ids.length === 1 ? 'Delete this card?' : 'Delete ' + ids.length + ' cards?', 'This also removes ' + (ids.length === 1 ? 'its' : 'their') + ' progress and notes from this device.' + (pair ? ' The linked card in the other direction stays.' : ''), 'fcdelgo', 'Delete', { ids: ids.join('|') })); break; }
      case 'fcdelgo': { const ids = el.dataset.ids.split('|'); C.remove(ids); tidy(); const x = C.mine(); if (x) ids.forEach(i => { if (C.current()) C.skip(C.mine(), i); }); u.sel = null; shut(); toast('Deleted'); break; }
      case 'fcdeldeck': openSheet(sure('Delete this deck?', 'Its ' + plural(cardsIn(id).filter(x => !C.isCurated(x)).length, 'card') + ' and their progress are removed from this device.', 'fcdeldeckgo', 'Delete', { ids: id })); break;
      case 'fcdeldecks': { const l = sh.ids.filter(x => (deckOf(x) || {}).kind !== 'course'); openSheet(sure('Delete ' + plural(l.length, 'deck') + '?', 'All their cards and progress are removed from this device.', 'fcdeldeckgo', 'Delete', { ids: l.join('|') })); break; }
      case 'fcdeldeckgo': { const ids = el.dataset.ids.split('|'), own = C.own().cards; C.remove(Object.keys(own).filter(x => ids.includes(own[x].d))); const x = C.load(); x.decks = x.decks.filter(d => !ids.includes(d.id)); C.commit({ [C.K.cards]: x }); tidy(); u.sel = null; if (ids.includes(r.deck)) nav.swap('#/flashcards/decks'); else shut(); toast('Deleted'); break; }
      case 'fcadd2': openSheet({ kind: 'fcmove', ids: id ? [id] : sh.ids }); break;
      case 'fcmovego': { const x = C.load(); let d = id; if (!d) { const t = document.getElementById('fcnd').value.trim(); if (!t) { toast('Give the deck a name'); return; } d = C.uid('d'); x.decks.push({ id: d, title: t, at: Date.now() }); } const to = x.decks.find(y => y.id === d); sh.ids.forEach(c => { if (x.cards[c]) x.cards[c].d = d; else to.refs = [...new Set((to.refs || []).concat(c))]; }); C.commit({ [C.K.cards]: x }); u.sel = null; shut(); toast('Added to ' + to.title); break; }
      case 'fcsource': { const c = C.card(id); if (page(r) === 'run') S().sheet = null; try { await D.loadBank(); await D.loadCourseOnce(c.c, D.courseObj(D.routeFromKey(c.c))); } catch (x) { toast('The question could not load. Check your connection.'); return; } if (!S().cache[c.c].byId[c.q]) { toast('This question is no longer in the Q Bank. Your card still works.'); return; } openSheet({ kind: 'bkq', ck: c.c, id: c.q }); break; }
      case 'fcreport': { const c = C.card(id), d = deckOf(C.deckOf(id)) || {}; openSheet({ kind: 'report', id, ctx: { qid: id, kind: 'card', ck: d.c || '', v: window.DQPub ? window.DQPub.v('c:' + id) : 0, course: courseName(d.c), topic: d.topicTitle || d.title || '', stem: (c.f + ' / ' + c.b).slice(0, 400), collection: 'Flashcard' } }); break; }
      case 'fczoom': zoom(el); break;
    }
  }
  function tidy() { const x = C.own(), used = new Set(Object.values(x.notes).map(n => n.img).concat(Object.values(x.cards).flatMap(c => [c.fi, c.bi]))); tx('readonly', s => s.getAllKeys()).then(l => l.filter(k => /^img:/.test(k) && !used.has(k.slice(4)) && !(store.get('dq.fcdraft', null) && JSON.stringify(store.get('dq.fcdraft')).includes(k.slice(4)))).forEach(k => file.del(k))).catch(() => {}); }
  function replaceRun(o) { const run = C.begin(o); if (!run) { toast(nothing(o.mode)); return; } prev = null; nav.swap('#/flashcards/run'); }
  function fromSheet(o) { if (C.pending()) { nav.sheet({ kind: 'fcbusy', o }); return; } S().sheet = null; const run = C.begin(Object.assign({}, o)); if (!run) { shut(); toast(nothing(o.mode)); return; } prev = null; nav.swap('#/flashcards/run'); }
  async function input(t) {
    const k = t.dataset.fc, r = S().route, u = ui(), out = document.getElementById('fcout'); if (window.DQEdit.input(t, k)) return;
    if (k === 'q') { u.q = t.value; out.innerHTML = decksOut(r); } else if (k === 'xq') { u.xq = t.value; out.innerHTML = exploreOut(r); } else if (k === 'cq') { u.cq = t.value; u.i = 0; out.innerHTML = browseOut(r); hydrate(out); } else if (k === 'sort' || k === 'cs') { u[k] = t.value; render(); }
    else if (k === 'typed') { const x = C.mine(); if (x && x.cur && !x.cur.open) { const g = [...document.querySelectorAll('.fcin input')].map(i => i.value); x.cur.given = x.cur.check === 'blanks' ? g : g[0]; C.save(x); } }
    else if (k === 'time') store.set('dq.remind', Object.assign(reminders(), { [t.dataset.k]: t.value || REMIND[t.dataset.k] }));
    else if (k === 'set') { const s = t.dataset.k; if (s === 'nova') store.set('dq.novaoff', t.checked ? 0 : 1); else if (s === 'buzz') store.set('dq.nobuzz', t.checked ? 0 : 1); else { let on = t.checked; if (s === 'on' && on) { let ok = Notification.permission; if (ok === 'default') try { ok = await Notification.requestPermission(); } catch (e) { } if (ok !== 'granted') toast('Reminders need permission to show notifications.'); on = ok === 'granted'; } store.set('dq.remind', Object.assign(reminders(), { [s]: on ? 1 : 0 })); } render(); }
  }
  function keydown(e) {
    const r = S().route, p = page(r), typing = /input|textarea|select/i.test(e.target.tagName) || e.target.isContentEditable; if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.isComposing) return;
    const z = document.querySelector('.fczoom'); if (z) { if (e.key === 'Escape') z.remove(); return; }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.occ')) { e.preventDefault(); zoom(e.target); return; }
    if (p === 'browse' && ui().full && !typing) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const b = document.querySelector('[data-a="fcbmove"][data-v="' + (e.key === 'ArrowRight' ? 1 : -1) + '"]'); if (b && !b.disabled) b.click(); } else if (e.key === ' ' && !e.target.closest('button,a,summary')) { e.preventDefault(); flip(); } return; }
    if (p !== 'run') return; const x = C.current(); if (!x || x.stage !== 'card' || !x.cur) return; if (e.key === 'Escape') { click('fcexit', document.body, e); return; }
    if (e.key === 'Enter' && typing) { e.preventDefault(); const l = [...document.querySelectorAll('.fcin input')], n = l[l.indexOf(e.target) + 1]; if (n) n.focus(); else click('fccheck', e.target, e); return; }
    if (typing) return; const own = e.target.closest && e.target.closest('button,a,summary');
    if (e.key === 'Enter' || e.key === ' ') { if (own) return; e.preventDefault(); if (x.cur.check) { if (x.cur.open) click('fccontinue', document.body, e); } else flip(); }
    else if (/^[1-4]$/.test(e.key) && !x.cur.check && x.cur.open) rate('mpsn'[+e.key - 1]);
    else if (x.cur.check === 'choice' && !x.cur.open && /^[a-h]$/i.test(e.key)) { const b = document.querySelectorAll('.fccard .opt')[e.key.toLowerCase().charCodeAt(0) - 97]; if (b) b.click(); }
    else if (x.mode === 'free' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { prev = null; C.jump(C.mine(), e.key === 'ArrowRight' ? 1 : -1); render(); }
    else if (e.key.toLowerCase() === 'u' && C.canUndo(x)) click('fcundo', document.body, e);
  }
  // Press and hold a deck for its menu.
  let hp = null; document.addEventListener('pointerdown', e => { const li = e.target.closest && e.target.closest('[data-hold]'); clearTimeout(hp); if (!li || ui().sel) return; hp = setTimeout(() => { hp = null; const stop = c => { c.preventDefault(); c.stopPropagation(); }; document.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => document.removeEventListener('click', stop, true), 700); nav.sheet({ kind: 'fcdeck', id: li.dataset.hold }); }, 550); }, { passive: true });
  ['pointerup', 'pointercancel', 'pointermove', 'scroll'].forEach(n => document.addEventListener(n, e => { if (n !== 'pointermove' || Math.abs(e.movementX) + Math.abs(e.movementY) > 6) clearTimeout(hp); }, { passive: true, capture: true }));
  document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('[data-hold]')) e.preventDefault(); });

  /* ---------- cards made elsewhere: the Glossary, Summaries and the reader ---------- */
  const deckFor = (x, from, title) => { let d = x.decks.find(y => y.from === from); if (!d) x.decks.push(d = { id: C.uid('d'), title: title.slice(0, 60), from, at: Date.now() }); return d; };
  function saveTerm(id, f, b) {
    const x = C.load(); if (Object.values(x.cards).some(c => c.g === id)) return false; const d = deckFor(x, 'glossary', 'Glossary terms'), t = D.terms()[id] || {};
    x.cards[C.uid('c')] = Object.assign({ d: d.id, f, b, g: id, at: Date.now() }, t.s ? { topic: t.s, sec: t.h, c: t.c } : {}); return C.commit({ [C.K.cards]: x }) ? d.title : false;
  }
  // Finished cards from the reading tools: { g: term id, f, b, topic, deck }. A term or a card already saved is not added twice.
  // The inbox is emptied only after the cards are stored.
  function take(list, inbox) {
    const x = C.load(), KINDS = { 'Glossary terms': 'glossary', 'From reading': 'reading' }; let added = 0;
    list.filter(c => c && c.f && c.b).forEach(c => { if (Object.values(x.cards).some(o => c.g ? o.g === c.g : o.f === c.f && o.b === c.b)) return; const title = KINDS[c.deck] ? c.deck : 'From reading', d = deckFor(x, KINDS[title], title); x.cards[C.uid('c')] = Object.assign({ d: d.id, f: String(c.f), b: String(c.b), at: Date.now() }, c.g ? { g: c.g } : {}, c.topic ? { topic: c.topic } : {}); added++; });
    if (added && !C.commit({ [C.K.cards]: x })) return 0; if (inbox) store.del('dq.cardinbox'); return added;
  }
  // For a chapter: DOMiNANCE decks that belong to it. slugs are chapter ids; a deck names its chapters in "reads", or shares the topic's id.
  const decksFor = slugs => (shelf || []).filter(d => slugs.includes(d.topic) || (d.reads || []).some(s => slugs.includes(s))).map(d => Object.assign({ on: isOn(d) }, d));
  window.DQCards = { ready, view, drawn, sheet, click, input, keydown, hold, openSet, start, take, saveTerm, decksFor, activate, loadShelf, loadActive, page, full: r => ['run', 'new', 'edit'].includes(page(r)) || !!ui().sel || !!ui().xs, file, imgUrl, hydrate, pic, deckOf, deckFor, openSheet, shut, courseName, tidy, PLUS, front, back, occHtml, first, why, deckTitle, rich, fresh: () => { shelf = null; Object.keys(got).forEach(k => delete got[k]); } };
})();
