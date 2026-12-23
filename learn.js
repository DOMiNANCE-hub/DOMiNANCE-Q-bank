/* DOMiNANCE learning pages: Understanding Checks, Summaries and Rapid Revision. Loaded by app.js the first time one opens.
   data/learn.json                          which chapters have a summary or a check, with honest sizes (built by editor/learn.py)
   data/physiology/cvs-summaries.json       the summaries         cvs-checks.json  the check questions (loaded with the course)
   dq.learn  = { "<course>/<chapter>": { done, passed, got, total, later } }   done and passed are times; got of total is the latest attempt
   dq.events = [{ id, type: 'check.completed', v: 1, course, topic, got, total, passed, at }]   one per finished attempt, never rewritten
   dq.sums   = { "<course>/<chapter>": { s: section, off, at, end } }          where each ordinary summary was left
   dq.revise.<class> = { ids: ["<course>/<chapter>"], at: { c, s, off }, started, seen, end }   the Rapid Revision session
   Reading, checks, question results and flashcard mastery are separate records. Nothing here marks a topic as mastered. */
(() => {
  'use strict';
  const D = window.DQ, { esc, store, I, wrap, seal, nav, plural, readHref, toast } = D;
  const S = D.state, LATER = 'dom-later';
  const texts = {}; // course -> { chapter: summary }
  const keyOf = (ck, slug) => ck + '/' + slug, split = k => { const i = k.lastIndexOf('/'); return [k.slice(0, i), k.slice(i + 1)]; };
  const info = (ck, slug) => ((S().learn || {})[ck] || {})[slug] || {};
  const chapters = ck => ((S().links || {})[ck] || { topics: [] }).topics;
  const titleOf = slug => ((S().reading || {})[slug] || {}).title || slug;
  const here = (ck, what, slug) => D.baseHash(D.routeFromKey(ck), 'course') + '/' + what + '/' + slug;
  const mins = m => 'about ' + Math.max(1, Math.round(m)) + ' min', exact = (ck, slug) => (info(ck, slug).summary || { words: 0 }).words / 200;

  async function load(ck) {
    if (texts[ck]) return;
    const files = ((D.courseObj(D.routeFromKey(ck)) || {}).systems || []).map(s => s.summaries).filter(Boolean);
    texts[ck] = Object.assign({}, ...(await Promise.all(files.map(D.getJSON))).map(j => j.chapters));
  }
  async function ready(r) {
    // the reading tools are extras: the text still opens when one of them cannot load
    if (r.view !== 'check') await Promise.all([D.loadTools(), D.loadTerms(), D.loadCards()].map(p => p.catch(() => {})));
    if (r.view === 'summary') await load(D.courseKeyOf(r));
    if (r.view === 'revise') { const x = session(r.year); if (x) await Promise.all([...new Set(x.ids.map(k => split(k)[0]))].map(load)); }
  }

  /* ---------- Understanding Checks ---------- */
  const rec = (ck, slug) => store.get('dq.learn', {})[keyOf(ck, slug)] || {};
  function put(ck, slug, x) { const all = store.get('dq.learn', {}), k = keyOf(ck, slug); all[k] = Object.assign({}, all[k], x); store.set('dq.learn', all); }
  // The pass mark is four fifths of the real marks: 4 of 5 passes, 5 of 7 does not, however the percentage would round.
  const passes = (got, total) => total > 0 && got * 5 >= total * 4;
  const slotFor = (ck, slug) => ck + '~check.' + slug;
  const questions = (d, slug) => d.checks.filter(q => q.slug === slug);
  function startCheck(ck, slug, fresh) {
    const r = Object.assign(D.routeFromKey(ck), { coll: 'check' }), slot = slotFor(ck, slug);
    if (!fresh && store.get(D.saveKey(slot), null)) { D.resumeSaved(slot); return; }
    D.loadCourseOnce(ck, D.courseObj(r)).then(d => {
      const ids = questions(d, slug).map(q => q.id); if (!ids.length) { toast('There is no check for this chapter yet.'); return; }
      S().route = Object.assign({ view: 'setup' }, r); // buildAttempt reads the course from the route
      const a = D.buildAttempt(r, ids, { timer: 'off', markOn: 'tap', xpo: false, hideOpts: false }, titleOf(slug), slot);
      a.check = slug; a.id = 'chk-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
      D.beginAttempt(a);
    }).catch(() => toast('The check could not load. Check your connection.'));
  }
  // The reader lists the chapters the student finished, and keeps how far each one was read.
  function readThrough(slug) { const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, done = get('dom-completed'), p = (get('dom-places') || {})[slug]; return (Array.isArray(done) && done.includes(slug)) || !!(p && (p.end || p.pct >= 95)); }
  // Called once by finish(). The attempt id makes the event unique, so a refresh, a repeated save or a second tab adds nothing.
  function finished(a, got, total) {
    const now = Date.now(), ck = a.courseKey, passed = passes(got, total), was = rec(ck, a.check);
    put(ck, a.check, { done: was.done || now, passed: was.passed || (passed ? now : 0), got, total, later: 0 });
    const events = store.get('dq.events', []); if (events.some(e => e.id === a.id)) return;
    store.set('dq.events', events.concat({ id: a.id, type: 'check.completed', v: 1, course: ck, topic: a.check, got, total, passed, at: now }));
    // A chapter earns its points for reading and its check together. Read to the end, or otherwise its Summary read to the end.
    const add = [{ k: 'k', ses: a.id, q: a.check, ck, t: now, x: [got, total, passed ? 1 : 0] }], read = readThrough(a.check), sum = (store.get('dq.sums', {})[keyOf(ck, a.check)] || {}).end;
    if (read || sum) add.push({ k: 'b', ses: a.id, q: a.check, ck, md: read ? 'read' : 'sum', t: now }); window.DQP.record(add);
    try { window.dispatchEvent(new CustomEvent('dq:event', { detail: events.length })); } catch (e) { }
  }
  const tile = (attr, icon, tint, title, sub) => '<' + attr + ' class="tile">' + seal(icon, tint) + '<span class="txt"><b>' + title + '</b>' + (sub ? '<small>' + esc(sub[0].toUpperCase() + sub.slice(1)) + '</small>' : '') + '</span>' + I.chev + '</' + attr.split(' ')[0] + '>';
  const nextIn = (ck, slug, has) => { const all = chapters(ck); return all.slice(all.indexOf(slug) + 1).find(has); };
  function after(ck, slug, from) { // what to do once a chapter or its summary is behind you
    const sum = from !== 'summary' && info(ck, slug).summary, next = nextIn(ck, slug, from === 'summary' ? t => info(ck, t).summary : () => true), only = D.chapterTopic(ck, slug) === slug ? 'Only ' + titleOf(slug) : 'The whole topic this chapter belongs to';
    return '<div class="tiles">' + (sum ? tile('a href="' + here(ck, 'summary', slug) + '"', 'list', 'green', 'Summary', mins(sum.words / 200)) : '') +
      tile('button data-a="lnpractise" data-k="' + esc(keyOf(ck, slug)) + '"', 'qbank', 'gold', 'Practise Questions', only) +
      tile('button data-a="lncards" data-k="' + esc(keyOf(ck, slug)) + '"', 'cards', 'violet', from === 'summary' ? 'Review Flashcards' : 'Flashcards', only) +
      (!next ? '' : from === 'summary' ? tile('a data-a="swapto" href="' + here(ck, 'summary', next) + '"', 'list', 'blue', 'Next Summary', titleOf(next)) : tile('a data-read href="' + esc(readHref(ck, next)) + '"', 'study', 'blue', 'Next Topic', titleOf(next))) + '</div>';
  }
  function viewCheck(r) {
    const ck = D.courseKeyOf(r), slug = r.topic, c = info(ck, slug).check, x = rec(ck, slug), open = store.get(D.saveKey(slotFor(ck, slug)), null);
    const head = D.crumbs([{ label: 'Study', href: '#/study' }, { label: 'Understanding Check' }]);
    if (!c) return wrap(head + '<section class="soonbox">' + seal('check', 'green') + '<h2>No check for this chapter yet</h2><p>There are no reviewed questions to ask here, so there is nothing to complete.</p></section>' + (chapters(ck).includes(slug) ? '<h2>What next?</h2>' + after(ck, slug, 'check') : ''));
    const answered = open ? open.qids.filter(id => open.marked[id]).length : 0;
    const last = x.total ? '<p class="chklast ' + (passes(x.got, x.total) ? 'ok' : 'no') + '">Last time: ' + x.got + ' of ' + x.total + '. ' + (passes(x.got, x.total) ? 'Passed.' : x.passed ? 'You have passed this check before.' : 'Not passed yet.') + '</p>' : '';
    return wrap(head + '<section class="chkcard">' + seal('check', 'green') + '<p class="lbl">Understanding Check</p><h1>' + esc(titleOf(slug)) + '</h1><p class="chkn">' + plural(c.n, 'question') + ', ' + mins(c.min) + '</p>' + last +
      '<ul class="chkrules"><li>Each answer is marked and explained straight away.</li><li>There is no timer. Try as many times as you like.</li><li>80% or more passes.</li></ul>' +
      '<div class="acts-col"><button class="btn primary" data-a="lncheck" data-k="' + esc(keyOf(ck, slug)) + '">' + (open ? 'Continue: ' + answered + ' of ' + open.qids.length + ' answered' : x.total ? 'Try again' : 'Start check') + '</button>' +
      (x.total || nav.ui().later ? '' : '<button class="btn" data-a="lnlater" data-k="' + esc(keyOf(ck, slug)) + '">Do it later</button>') + '</div></section>' +
      (x.total || nav.ui().later ? '<h2 id="next" tabindex="-1">' + (x.total ? 'What next?' : 'Saved for later. What next?') + '</h2>' + after(ck, slug, 'check') : ''));
  }
  // A question's own passage, so a missed idea leads straight back to where it is taught.
  function passage(a, q) {
    const ck = a.courseKey, one = (href, icon, text, read) => '<a class="reportlink" ' + (read ? 'data-read ' : '') + 'href="' + esc(href) + '">' + icon + text + '</a>';
    const topic = q.topic0 || q.topic, read = !q.sec && D.breakdownOf(ck, topic); // an ordinary question leads to its chapter
    if (q.sec) return one(readHref(ck, q.slug, q.sec), I.study, 'Read this part of the Breakdown', true);
    return read ? one(readHref(ck, read), I.study, 'Read Breakdown', true) : '';
  }
  function results(L) {
    const a = L.a, ck = a.courseKey, slug = a.check, pass = passes(L.got, L.total), d = S().cache[ck], missed = a.qids.map(id => d.byId[id]).filter(q => q && a.ans[q.id] !== q.ans);
    const pct = Math.floor(L.got / L.total * 100), need = Math.ceil(L.total * 4 / 5);
    return wrap(D.crumbs([{ label: titleOf(slug), href: here(ck, 'check', slug) }, { label: 'Result' }]) +
      '<section class="chkcard"><div class="ring" style="--p:' + pct + '"><div>' + pct + '%</div></div><h1>' + (pass ? 'Passed' : 'Not there yet') + '</h1><p class="chkn">' + L.got + ' of ' + L.total + ' correct</p><p>' +
      (pass ? missed.length ? 'You understand most of this chapter. Look again at what you missed.' : 'Every answer was right.' : 'You need ' + need + ' of ' + L.total + ' to pass. Read the parts below, then try again.') + '</p></section>' + D.crossedBox(a) + D.xpBox(a.id) +
      (missed.length ? '<h2>Look at these again</h2><div class="tiles">' + missed.map(q => tile('a data-read href="' + esc(readHref(ck, q.slug, q.sec)) + '"', 'study', 'blue', esc(q.goal), 'Read this part of the Breakdown')).join('') + '</div>' : '') +
      '<div class="acts-col"><button class="btn' + (pass ? '' : ' primary') + '" data-a="lnagain" data-k="' + esc(keyOf(ck, slug)) + '">Try again</button><button class="btn" data-a="review" data-v="' + (missed.length ? 'wrong' : 'all') + '">Review answers</button></div>' +
      '<h2>What next?</h2>' + after(ck, slug, 'check')) + D.sheetHtml();
  }

  /* ---------- practice and cards for exactly one chapter, or for a revision session ---------- */
  async function bankFor(keys) {
    const out = { ck: split(keys[0])[0], slugs: keys.map(k => split(k)[1]) }; // one course at a time: a session's first course leads
    out.slugs = keys.filter(k => split(k)[0] === out.ck).map(k => split(k)[1]);
    out.d = await D.loadCourseOnce(out.ck, D.courseObj(D.routeFromKey(out.ck)));
    const about = out.slugs.map(s => D.chapterTopic(out.ck, s)), mine = q => about.includes(q.topic0 || q.topic); out.curated = out.d.curated.filter(mine); out.past = out.d.past.filter(mine);
    return out;
  }
  let menu = null; // what the open sheet offers
  async function practise(keys) { try { menu = await bankFor(keys); } catch (e) { toast('Questions could not load. Check your connection.'); return; } menu.keys = keys; nav.sheet({ kind: 'lnpractise', keys }); }
  function begin(coll) {
    const b = menu, one = b.keys.length === 1, r = Object.assign(D.routeFromKey(b.ck), { coll }), slot = b.ck + '~' + coll + '.' + (one ? b.slugs[0] : 'revision');
    if (store.get(D.saveKey(slot), null)) { D.resumeSaved(slot); return; }
    const ids = D.shuffle(b[coll].map(q => q.id)).slice(0, one ? Infinity : 20);
    S().route = Object.assign({ view: 'setup' }, r);
    D.beginAttempt(D.buildAttempt(r, ids, Object.assign(D.getSetup(), { timer: 'off' }), one ? titleOf(b.slugs[0]) : 'Rapid Revision, ' + plural(b.slugs.length, 'topic'), slot));
  }
  // Cards of a chapter: saved from its questions, from its glossary terms, or from its text in the reader.
  async function cards(keys) {
    try { menu = await bankFor(keys); menu.keys = keys; await D.loadCards(); await Promise.all([D.loadTerms(), window.DQCards.loadShelf().catch(() => {})]); } catch (e) { toast('Flashcards could not load. Check your connection.'); return; }
    menu.cards = cardsOf(menu); nav.sheet({ kind: 'lncards', keys });
  }
  function cardsOf(b) {
    const all = (store.get('dq.cards', null) || {}).cards || {}, terms = D.terms(), qids = new Set([...b.d.past, ...b.d.curated, ...b.d.checks].filter(q => b.slugs.includes(q.slug || q.topic0 || q.topic)).map(q => q.id));
    const ids = Object.keys(all).filter(id => { const c = all[id]; return qids.has(c.q) || b.slugs.includes(c.topic) || (c.g && terms[c.g] && b.slugs.includes(terms[c.g].s)); });
    const have = new Set(Object.values(all).map(c => c.g));
    return { ids, due: window.DQCore.dueCount({ ids }), fresh: window.DQCore.freshCount({ ids }), decks: window.DQCards.decksFor(b.slugs.concat(b.slugs.map(s => D.chapterTopic(b.ck, s)))), more: Object.keys(terms).filter(id => b.slugs.includes(terms[id].s) && !have.has(id)) };
  }
  async function deck(v) {
    const l = menu.cards.decks, off = l.filter(d => !d.on && d.tier !== 'deep'), what = menu.slugs.length === 1 ? titleOf(menu.slugs[0]) : 'Rapid Revision'; if (v === 'go' || v === 'later') { if (!(await window.DQCards.activate(off))) return; if (v === 'later') { toast('Added to My Decks'); D.render(); return; } }
    await window.DQCards.loadActive(); window.DQCards.start({ mode: v === 'review' ? 'review' : 'learn', scope: { decks: (v === 'go' ? off : l.filter(d => d.on)).map(d => d.id) }, label: what });
  }
  function sheet(sh, panel) {
    if (sh.kind === 'lnchapters') return panel('Topics in this session', chapterMenu(), 'revnav');
    if (!menu || String(menu.keys) !== String(sh.keys)) { setTimeout(() => (sh.kind === 'lncards' ? cards : practise)(sh.keys), 0); return panel('One moment', '<div class="loading" role="status"><span class="spin" aria-hidden="true"></span>Loading…</div>'); } // after a reload
    const what = menu.slugs.length === 1 ? titleOf(menu.slugs[0]) : plural(menu.slugs.length, 'topic'), n = l => plural(l.length, 'question');
    if (sh.kind === 'lnpractise') {
      const row = (k, icon, tint, t) => { const slot = menu.ck + '~' + k + '.' + (menu.keys.length === 1 ? menu.slugs[0] : 'revision'), open = store.get(D.saveKey(slot), null), l = menu[k];
        return l.length ? tile('button data-a="lnbegin" data-v="' + k + '"', icon, tint, t, open ? 'Continue: ' + open.qids.filter(id => open.marked[id]).length + ' of ' + open.qids.length + ' answered' : menu.keys.length > 1 && l.length > 20 ? '20 of ' + n(l) : n(l)) : ''; };
      const rows = row('curated', 'spark', 'violet', 'DOMiNANCE Originals') + row('past', 'archive', 'gold', 'Past Questions');
      return panel('Practise Questions', '<p>' + esc(what) + '</p>' + (rows ? '<div class="tiles">' + rows + '</div>' : '<p class="empty">There are no practice questions for this yet.</p>'), 'topicsheet');
    }
    const c = menu.cards = cardsOf(menu);
    // DOMiNANCE decks for this chapter. The first choice adds the Core deck and opens its first new cards.
    const off = c.decks.filter(d => !d.on && d.tier !== 'deep'), on = c.decks.filter(d => d.on), C = window.DQCore, sc = { decks: on.map(d => d.id) }, due = on.length ? C.dueCount(sc) : 0, fresh = on.length ? C.freshCount(sc) : 0;
    const decks = (off.length ? tile('button data-a="lndeck" data-v="go"', 'cards', 'violet', 'Start Learning', plural(off.reduce((n, d) => n + d.n, 0), 'Core card') + ', added to My Decks') + tile('button data-a="lndeck" data-v="later"', 'clock', 'gold', 'Activate for Later', 'Adds the deck without starting') : '') +
      (due ? tile('button data-a="lndeck" data-v="review"', 'refresh', 'red', 'Review Due Cards', plural(due, 'card') + ' due') : '') + (fresh ? tile('button data-a="lndeck" data-v="learn"', 'play', 'violet', 'Continue Learning', plural(fresh, 'new card') + ' left') : '');
    return panel('Flashcards', '<p>' + esc(what) + '</p>' + (decks || c.ids.length || c.more.length ? '<div class="tiles">' + decks + (c.ids.length ? tile('button data-a="lnopen"', 'cards', 'violet', 'Your cards', plural(c.ids.length, 'card') + (c.due ? ', ' + c.due + ' due' : c.fresh ? ', ' + c.fresh + ' new' : ', none due today')) : '') +
      (c.more.length ? tile('button data-a="lnterms"', 'spark', 'green', 'Add the key terms', plural(c.more.length, 'glossary term') + ' as cards') : '') + '</div>' + (off.length ? '<button class="btn wide" data-a="closesheet">Maybe later</button>' : '') : '<p class="empty">There are no cards for this yet. Tap Create Flashcard after any question to add one.</p>'), 'topicsheet');
  }

  /* ---------- reading: one summary, or several as one session ---------- */
  const session = y => { const x = store.get('dq.revise.' + y, null); return x && Array.isArray(x.ids) && x.ids.length ? x : null; };
  // A section keeps its own id in an ordinary summary. In a session the chapter goes in front, so no two sections share one.
  function body(ck, slug, many) {
    const t = (texts[ck] || {})[slug]; if (!t) return '';
    const pre = many ? slug + '--' : '';
    return t.sections.map(s => '<section class="ssec" id="' + pre + s.id + '" data-sid="' + s.id + '"><h' + (many ? 3 : 2) + '>' + esc(s.title) + '</h' + (many ? 3 : 2) + '>' + s.html +
      '<p class="srcs" data-nomark><a data-read href="' + esc(readHref(ck, slug, s.from[0])) + '" aria-label="View explanation of ' + esc(s.title) + '">View explanation' + I.arrowR + '</a>' +
      s.from.slice(1).map(f => { const n = f.match(/^\d+/)[0]; return '<a class="more" data-read href="' + esc(readHref(ck, slug, f)) + '" aria-label="Also explained in section ' + n + '">§' + n + '</a>'; }).join('') + '</p></section>').join('');
  }
  const bar = (title, sub, right) => '<div class="qtop rdbar"><div class="qbar"><button class="iconbtn" data-a="back" aria-label="Back">' + I.back + '</button>' + title + '<button class="iconbtn aa" data-a="appearance" aria-label="Text size and appearance">Aa</button>' + (right || '') + '</div><div class="progress" aria-hidden="true"><div id="rdp" style="width:0"></div></div></div>';
  function viewSummary(r) {
    const ck = D.courseKeyOf(r), slug = r.topic, t = (texts[ck] || {})[slug];
    if (!t) return wrap(D.crumbs([{ label: 'Study', href: '#/study' }, { label: 'Summary' }]) + '<section class="soonbox">' + seal('list', 'green') + '<h2>No summary for this chapter yet</h2><p>The full Breakdown is ready to read.</p>' + (chapters(ck).includes(slug) ? '<a class="btn primary" data-read href="' + esc(readHref(ck, slug)) + '">Open the Breakdown</a>' : '') + '</section>');
    const on = store.get('dq.marks', []).some(m => m.s === slug);
    return '<div class="wrap reader" id="main">' + bar('<div class="pos"><small>Summary</small><span>' + esc(t.title) + '</span></div>', '', '<button class="iconbtn saver" data-a="lnmark" data-k="' + esc(keyOf(ck, slug)) + '" aria-pressed="' + on + '" aria-label="Bookmark">' + I.mark + '</button>') +
      '<article class="sumtext" data-ck="' + esc(ck) + '" data-c="' + esc(slug) + '"><p class="lbl">Summary</p><h1>' + esc(t.title) + '</h1><p class="rdmin">A' + mins(t.words / 200).slice(1) + ' to read</p>' + body(ck, slug) + '</article>' +
      '<section class="rdend" data-end><h2>What next?</h2>' + after(ck, slug, 'summary') + '<button class="btn notesbtn" data-a="lnnotes">Notes and highlights</button></section></div>' + D.sheetHtml();
  }
  function viewRevise(r) {
    const x = session(r.year); if (!x) return wrap(D.crumbs([{ label: 'Study', href: '#/study' }, { label: 'Rapid Revision' }]) + '<section class="soonbox">' + seal('list', 'green') + '<h2>No revision session yet</h2><p>Open Summaries, tap Select topics, and choose what to revise.</p><a class="btn primary" href="#/study">Go to Study</a></section>');
    const parts = x.ids.map(split).filter(([ck, slug]) => (texts[ck] || {})[slug]), n = parts.length, total = parts.reduce((m, [ck, s]) => m + exact(ck, s), 0);
    return '<div class="wrap reader" id="main">' + bar('<button class="pos chapnav" data-a="sheet" data-v="lnchapters" aria-label="Topics in this session"><small id="rdn">Rapid Revision, 1 of ' + n + '</small><span id="rdt">' + esc(titleOf(parts[0][1])) + '</span></button>', '') +
      '<p class="lbl">Rapid Revision</p><p class="rdmin">' + plural(n, 'topic') + ', ' + mins(total) + '</p>' +
      parts.map(([ck, slug], i) => { const k = esc(keyOf(ck, slug)); return '<article class="sumtext" id="' + slug + '" data-ck="' + esc(ck) + '" data-c="' + slug + '"><header class="revhead"><span>' + (i + 1) + '</span><div><small>Topic ' + (i + 1) + ' of ' + n + '</small><h2 tabindex="-1">' + esc(titleOf(slug)) + '</h2></div></header>' + body(ck, slug, true) +
        '<div class="revacts"><button class="btn small" data-a="lnpractise" data-k="' + k + '" aria-label="Practise ' + esc(titleOf(slug)) + '">Practise this topic</button><button class="btn small" data-a="lncards" data-k="' + k + '" aria-label="Flashcards for ' + esc(titleOf(slug)) + '">Its flashcards</button></div></article>'; }).join('') +
      '<section class="rdend" data-end>' + seal('check', 'green') + '<h2>End of your session</h2><p>You have reached the end of ' + plural(n, 'topic') + '. Questions and cards will show you what stuck.</p><div class="tiles">' +
      tile('button data-a="lnpractise" data-k="' + esc(x.ids.join('|')) + '"', 'qbank', 'gold', 'Practise Questions', 'From the topics you just revised') + tile('button data-a="lncards" data-k="' + esc(x.ids.join('|')) + '"', 'cards', 'violet', 'Review Flashcards', 'From the topics you just revised') +
      tile('button data-a="lnpick"', 'list', 'blue', 'Choose other topics', '') + '</div></section></div>' + D.sheetHtml();
  }
  function chapterMenu() {
    const x = session(S().route.year); if (!x) return '';
    const now = spot() || x.at || {};
    return '<ol class="tlist boxed">' + x.ids.map(split).map(([ck, slug], i) => '<li><button data-a="lnjump" data-v="' + slug + '"' + (now.c === slug ? ' aria-current="true"' : '') + '><span class="tn">' + (i + 1) + '</span><span class="txt"><b>' + esc(titleOf(slug)) + '</b><small>' + mins(exact(ck, slug)) + (now.c === slug ? ', you are here' : '') + '</small></span>' + I.chev + '</button></li>').join('') + '</ol>';
  }

  /* ---------- the exact place: section and distance into it, so a different text size or screen still lands right ---------- */
  const LINE = 90; // just under the bar
  const secs = () => [...document.querySelectorAll('.sumtext .ssec')];
  function spot() {
    const l = secs(); if (!l.length) return null;
    let at = l[0]; for (const s of l) { const head = s.previousElementSibling; if ((head && head.matches('.revhead') ? head : s).getBoundingClientRect().top <= LINE + 1) at = s; else break; } // a topic starts at its heading
    const b = at.getBoundingClientRect(); return { c: at.closest('.sumtext').dataset.c, ck: at.closest('.sumtext').dataset.ck, s: at.dataset.sid, off: Math.round(Math.max(-1, (LINE - b.top) / b.height) * 1e4) / 1e4 };
  }
  const nodeAt = p => { const a = p && [...document.querySelectorAll('.sumtext')].find(x => x.dataset.c === p.c); return a && ([...a.querySelectorAll('.ssec')].find(s => s.dataset.sid === p.s) || a); };
  // Where to open: the place this page was left in this tab, or the place saved for this summary or session.
  function place(r, y, still) {
    if (still && y) return y;
    const x = r.view === 'revise' ? session(r.year) : null, saved = x ? x.at : store.get('dq.sums', {})[keyOf(D.courseKeyOf(r), r.topic)];
    const p = nav.ui().at || (saved && !saved.end && saved.s && Object.assign({ c: r.topic }, saved)), el = nodeAt(p);
    if (!el) return y || 0;
    return Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY + (p.off || 0) * el.offsetHeight - LINE));
  }
  let due = 0;
  function moved() {
    const r = S().route; if (!r || !['summary', 'revise'].includes(r.view) || S().sheet) return;
    const p = document.getElementById('rdp'), end = document.querySelector('[data-end]'); if (!p || !end) return;
    const reach = end.getBoundingClientRect().top + window.scrollY - innerHeight, y = window.scrollY; p.style.width = Math.max(0, Math.min(100, y / Math.max(1, reach) * 100)) + '%';
    if (r.view === 'revise') { const at = spot(), x = at && session(r.year), i = x ? x.ids.findIndex(k => split(k)[1] === at.c) : -1; if (i >= 0) { const t = document.getElementById('rdt'); if (t.textContent !== titleOf(at.c)) { t.textContent = titleOf(at.c); } document.getElementById('rdn').textContent = 'Rapid Revision, ' + (i + 1) + ' of ' + x.ids.length; } }
    clearTimeout(due); due = setTimeout(save, 250);
  }
  function save() {
    clearTimeout(due); const r = S().route; if (!r || !['summary', 'revise'].includes(r.view) || S().sheet) return;
    const at = spot(), end = document.querySelector('[data-end]'); if (!at || !end) return;
    nav.ui().at = at; nav.save();
    const done = end.getBoundingClientRect().top < innerHeight - 40, now = Date.now();
    if (r.view === 'revise') { const x = session(r.year); if (x) store.set('dq.revise.' + r.year, Object.assign(x, { at: { c: at.c, s: at.s, off: at.off }, seen: now, end: done ? x.end || now : x.end || 0 })); }
    else { const all = store.get('dq.sums', {}), k = keyOf(D.courseKeyOf(r), r.topic), was = all[k] || {}; if (!was.s && !done && window.scrollY < 40) return; all[k] = { s: at.s, off: at.off, at: now, end: done ? was.end || now : was.end || 0 }; store.set('dq.sums', all); }
  }
  window.addEventListener('scroll', moved, { passive: true }); window.addEventListener('resize', moved); window.addEventListener('pagehide', save);

  // A glossary term with its neighbours: terms taught in the same part of the chapter, or failing that the same chapter.
  function near(id) {
    const T = D.terms(), t = T[id], same = f => Object.keys(T).filter(x => x !== id && f(T[x])).sort((a, b) => T[a].t.localeCompare(T[b].t, 'en', { sensitivity: 'base' })), list = same(x => x.s === t.s && x.h === t.h);
    return (list.length ? list : same(x => x.s === t.s)).slice(0, 6);
  }
  function define(id) { const T = D.terms(), t = T[id]; return t && { t: t.t, d: t.d, x: t.x, href: readHref(t.c, t.s, t.h), label: t.l || titleOf(t.s), get related() { return near(id).map(x => ({ id: x, t: T[x].t })); } }; }
  let tools = null;
  // After each drawing: the reading tools (highlights, notes) find their places again, and the bar shows the right topic.
  function drawn(r) {
    if (window.DOMMarks) document.querySelectorAll('.sumtext').forEach(el => { tools = window.DOMMarks.attach(el, { kind: 'summary', id: el.dataset.c, terms: define, toast, opened: D.sawTerm, card: window.DQCards && (c => !!window.DQCards.take([c])) }); });
    moved();
  }
  /* ---------- Rapid Revision: starting a session ---------- */
  function revise(y, keys) {
    const order = Object.keys(S().links).flatMap(ck => chapters(ck).map(s => keyOf(ck, s))), ids = order.filter(k => keys.includes(k) && info(...split(k)).summary); // curriculum order, each once
    if (!ids.length) return;
    const was = session(y), same = was && !was.end && String(was.ids) === String(ids);
    if (!same) store.set('dq.revise.' + y, { ids, at: null, started: Date.now(), seen: Date.now(), end: 0 });
    D.go('#/study/revise');
  }
  function click(act, el) {
    const k = el.dataset.k || '', [ck, slug] = split(k), keys = k.split('|');
    if (act === 'lncheck') startCheck(ck, slug);
    else if (act === 'lnagain') startCheck(ck, slug, true);
    else if (act === 'lnlater') { put(ck, slug, { later: Date.now() }); let l = {}; try { l = JSON.parse(localStorage.getItem(LATER)) || {}; } catch (e) { } l[slug] = Date.now(); store.set(LATER, l); nav.ui().later = 1; D.render(); nav.save(); const h = document.getElementById('next'); if (h) { h.scrollIntoView({ block: 'start' }); h.focus({ preventScroll: true }); } }
    else if (act === 'lnpractise') practise(keys);
    else if (act === 'lncards') cards(keys);
    else if (act === 'lnbegin') begin(el.dataset.v);
    else if (act === 'lnopen') window.DQCards.openSet(menu.cards.ids, menu.slugs.length === 1 ? titleOf(menu.slugs[0]) : 'Rapid Revision');
    else if (act === 'lndeck') deck(el.dataset.v);
    else if (act === 'lnterms') { const t = D.terms(), n = menu.cards.more.length; menu.cards.more.forEach(id => window.DQCards.saveTerm(id, t[id].t, t[id].d)); toast(plural(n, 'card') + ' added to Glossary terms'); D.render(); }
    else if (act === 'lnmark') { const l = store.get('dq.marks', []), on = l.some(m => m.s === slug); store.set('dq.marks', on ? l.filter(m => m.s !== slug) : [{ c: ck, s: slug, at: Date.now() }].concat(l)); el.setAttribute('aria-pressed', !on); toast(on ? 'Bookmark removed' : 'Bookmarked'); }
    else if (act === 'lnjump') { const v = el.dataset.v; const was = S().afterRoute; S().afterRoute = () => { S().afterRoute = was; if (was) was(); const a = [...document.querySelectorAll('.sumtext')].find(x => x.dataset.c === v); if (a) { window.scrollTo(0, a.querySelector('.revhead').getBoundingClientRect().top + window.scrollY - LINE + 4); a.querySelector('h2').focus({ preventScroll: true }); save(); } }; nav.back(); }
    else if (act === 'lnnotes') { if (tools) tools.openList(); }
    else if (act === 'lnpick') { S().pickNext = true; D.go('#/study'); }
  }
  window.DQLearn = { ready, viewCheck, viewSummary, viewRevise, results, finished, passage, sheet, click, place, drawn, save, near, revise, session, info, exact, mins, here, rec, passes, keyOf, titleOf };
})();
