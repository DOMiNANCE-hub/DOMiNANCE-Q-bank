/* DOMiNANCE Study: Breakdowns, Summaries and the Glossary. Loaded by app.js the first time Study opens.
   Chapters are read at /breakdowns/ and summaries in learn.js. This page only lists what exists:
   data/study.json    which topics have a chapter        data/reading.json  titles, sections and word counts
   data/glossary.json the reader's own definitions       (the last two are built by editor/reading.py)
   data/learn.json    which chapters have a summary      (built by editor/learn.py)
   ui().sel = ["<course>/<chapter>"] while topics are being picked for Rapid Revision
   dq.marks = [{ c: course, s: chapter, at }] bookmarks   dq.terms = [term ids] looked up lately   dq.study.<class> = course */
(() => {
  'use strict';
  const D = window.DQ, { esc, store, I, wrap, seal, norm, nav, tabHead, readHref, plural } = D, L = window.DQLearn;
  const CATS = [['read', 'Breakdowns'], ['sum', 'Summaries'], ['gloss', 'Glossary']];
  let terms = null, order = [];
  const S = D.state, ui = () => nav.ui(), cat = () => ui().cat || 'read';
  const loadTerms = () => terms ? Promise.resolve() : D.loadTerms().then(() => { terms = D.terms(); order = Object.keys(terms).sort((a, b) => terms[a].t.localeCompare(terms[b].t, 'en', { sensitivity: 'base' })); });
  // Only courses of this class and semester that have something to read.
  const courses = y => Object.keys(S().links || {}).filter(ck => { const r = D.routeFromKey(ck), c = r.year === y && D.mineOnly(r) && D.courseRootObj(r); return c && c.status === 'live'; });
  const courseName = ck => D.courseRootObj(D.routeFromKey(ck)).title;
  const chosen = y => { const all = courses(y), k = store.get('dq.study.' + y, ''); return all.includes(k) ? k : all[0] || ''; };
  const done = () => { try { const d = JSON.parse(localStorage.getItem('dom-completed')); return Array.isArray(d) ? d : []; } catch (e) { return []; } };
  const marks = () => store.get('dq.marks', []), marked = s => marks().some(m => m.s === s);
  async function ready() { if (cat() === 'gloss' || ui().find || (S().sheet && S().sheet.kind === 'stterm')) await loadTerms(); }

  const hasSum = (ck, s) => !!L.info(ck, s).summary, sumAt = ck => D.baseHash(D.routeFromKey(ck), 'course') + '/summary/';
  const chapter = (ck, s, n, kind) => {
    const c = S().reading[s], sum = (kind || cat()) === 'sum'; if (!c || (sum && !hasSum(ck, s))) return '';
    return '<li><a ' + (sum ? 'href="' + esc(sumAt(ck) + s) : 'data-read href="' + esc(readHref(ck, s))) + '"><span class="tn">' + n + '</span><span class="txt"><b>' + esc(c.title) + '</b>' + (sum ? '<small>' + L.info(ck, s).summary.min + ' min</small>' : done().includes(s) ? '<small>Reviewed</small>' : '') + '</span></a>' +
      '<button class="iconbtn saver" data-a="stmark" data-c="' + esc(ck) + '" data-s="' + esc(s) + '" aria-pressed="' + marked(s) + '" aria-label="Bookmark ' + esc(c.title) + '">' + I.mark + '</button></li>';
  };
  // While picking, a row is a tick box and opens nothing, so a tap can never lose the selection.
  const pickRow = (ck, s, n) => { const k = ck + '/' + s; return !hasSum(ck, s) ? '' : '<li><button data-a="stpick" data-v="' + esc(k) + '" role="checkbox" aria-checked="' + ui().sel.includes(k) + '"><span class="tick">' + I.check + '</span><span class="tn">' + n + '</span><span class="txt"><b>' + esc(S().reading[s].title) + '</b><small>' + L.info(ck, s).summary.min + ' min</small></span></button></li>'; };
  const ready4 = ck => S().links[ck].topics.filter(s => hasSum(ck, s)).map(s => ck + '/' + s);
  // The same folding list as the Q Bank and My Courses: a long system shows its subgroups, one open at a time.
  function systems(ck) {
    const b = S().links[ck], c = D.courseObj(D.routeFromKey(ck)) || {}, group = {}, of = s => (b.sys || {})[s] || b.system;
    Object.keys(b.groups || {}).forEach(g => b.groups[g].forEach(s => { group[s] = g; }));
    return [...new Set(b.topics.map(of))].map(id => ({ id, title: ((c.systems || []).find(x => x.id === id) || { title: 'Topics' }).title, topics: b.topics.filter(s => of(s) === id).map(s => ({ id: ck + '/' + s, s, title: (S().reading[s] || {}).title || s, group: group[s] || '' })) }));
  }
  function sections(ck) {
    const sum = cat() === 'sum', sel = sum && ui().sel, have = ready4(ck), ok = t => have.includes(t.id);
    if (sum && !have.length) return '<p class="empty">There are no summaries for this course yet. The Breakdowns are ready to read.</p>';
    return D.tree({ year: D.route().year }, systems(ck), { heads: true, pick: !!sel, on: sel || [], can: ok, act: 'stpickgroup', row: (t, n) => (sel ? pickRow : chapter)(ck, t.s, n),
      note: l => { const n = l.filter(ok).length, k = sel ? l.filter(t => sel.includes(t.id)).length : 0; return sel && k ? k + ' of ' + n + ' selected' : sum ? n < l.length ? 'Summaries ready for ' + n + ' of ' + l.length + ' topics' : plural(n, 'summary').replace('summarys', 'summaries') : plural(l.length, 'topic'); } });
  }
  // Summaries: read one, or pick several for Rapid Revision.
  function revision(y) {
    const x = L.session(y); if (ui().sel) return '<div class="h2row pickbar"><h2>Select topics</h2><span><button class="linkbtn" data-a="stpickclear"' + (ui().sel.length ? '' : ' disabled') + '>Clear</button><button class="linkbtn" data-a="stpickoff">Cancel</button></span></div>';
    const open = x && !x.end && x.at, i = open ? x.ids.findIndex(k => k.endsWith('/' + x.at.c)) : -1;
    return (i >= 0 ? '<a class="contread" href="#/study/revise"><span class="seal t-green">' + I.list + '</span><span class="txt"><small>Continue Rapid Revision</small><b>' + esc(L.titleOf(x.at.c)) + '</b><small>Topic ' + (i + 1) + ' of ' + x.ids.length + '</small></span>' + I.chev + '</a>' : '') +
      '<button class="tile pickgo" data-a="stpickon">' + seal('refresh', 'gold') + '<span class="txt"><b>Rapid Revision</b><small>Select topics and read their summaries in one go</small></span>' + I.chev + '</button>';
  }
  function dock() {
    const sel = ui().sel, m = sel.reduce((n, k) => { const i = k.lastIndexOf('/'); return n + L.exact(k.slice(0, i), k.slice(i + 1)); }, 0); // added first, rounded once
    return '<div class="dock"><div class="in"><div class="info" role="status"><b>' + plural(sel.length, 'topic') + '</b>' + (sel.length ? ' · ' + L.mins(m) : '') + '</div><button class="btn primary" data-a="stpickgo"' + (sel.length ? '' : ' disabled') + '>Start revision</button></div></div>';
  }
  const picker = (all, on, any) => '<div class="chips coursepick" role="group" aria-label="Course">' + (any && all.length > 1 ? '<button class="chip" data-a="stcourse" data-v="" aria-pressed="' + !on + '">All courses</button>' : '') + all.map(ck => '<button class="chip" data-a="stcourse" data-v="' + esc(ck) + '" aria-pressed="' + (ck === on || all.length === 1) + '">' + esc(courseName(ck)) + '</button>').join('') + '</div>';
  function reading(y) {
    const b = D.readingNow(y); if (!b) return '';
    return '<a class="contread" data-read href="' + esc(b.href) + '"><span class="seal t-blue">' + I.study + '</span><span class="txt"><small>Continue reading</small><b>' + esc(b.title) + '</b><small>' + b.left + '</small><i class="fbar" role="img" aria-label="' + b.pct + '% read"><i style="width:' + Math.max(3, b.pct) + '%"></i></i></span>' + I.chev + '</a>';
  }
  function bookmarks(y) {
    const all = courses(y), list = marks().filter(m => all.includes(m.c)); let n = 0;
    return '<h2>Bookmarks</h2>' + (list.length ? '<ol class="tlist boxed">' + list.map(m => chapter(m.c, m.s, ++n, 'read')).join('') + '</ol>' : '<p class="empty">Tap the bookmark beside a topic and it will wait for you here.</p>');
  }
  const termRow = id => '<li><button data-a="stterm" data-v="' + esc(id) + '"><b>' + esc(terms[id].t) + '</b>' + I.chev + '</button></li>';
  const letter = id => { const c = norm(terms[id].t)[0] || '#'; return /[a-z]/.test(c) ? c.toUpperCase() : '#'; };
  function glossList(y) {
    const all = courses(y), q = norm(ui().gq), on = ui().gc || '', ids = order.filter(id => all.includes(terms[id].c) && (!on || terms[id].c === on) && (!q || norm(terms[id].t).includes(q)));
    if (!ids.length) return '<p class="empty">No term matches “' + esc(ui().gq || '') + '”.</p>';
    if (q) return '<ul class="terms">' + ids.map(termRow).join('') + '</ul>';
    const by = {}; ids.forEach(id => (by[letter(id)] || (by[letter(id)] = [])).push(id));
    const recent = store.get('dq.terms', []).filter(id => ids.includes(id)).slice(0, 5);
    return (recent.length ? '<h2>Recent</h2><ul class="terms">' + recent.map(termRow).join('') + '</ul>' : '') +
      '<nav class="az" aria-label="Jump to a letter">' + Object.keys(by).map(l => '<button data-a="stjump" data-v="' + l + '">' + l + '</button>').join('') + '</nav>' +
      Object.keys(by).map(l => '<h2 id="az-' + (l === '#' ? 'n' : l) + '" tabindex="-1">' + l + '</h2><ul class="terms">' + by[l].map(termRow).join('') + '</ul>').join('');
  }
  const box = (id, key, hint, v) => '<label class="searchbox">' + I.find + '<input type="search" id="' + id + '" data-st="' + key + '" placeholder="' + hint + '" aria-label="' + hint + '" autocomplete="off" value="' + esc(v || '') + '"></label>';
  // Search across every chapter, its sections and the glossary, for this class only.
  function found(y) {
    const q = norm(ui().q), R = S().reading; if (q.length < 2) return '<p class="empty">Type a topic or a term.</p>';
    const nice = id => id.replace(/^\d+-/, '').replace(/-/g, ' ').replace(/^./, c => c.toUpperCase());
    const texts = courses(y).flatMap(ck => S().links[ck].topics.map(s => ({ ck, s, c: R[s] }))).filter(x => x.c).flatMap(({ ck, s, c }) => {
      const hit = norm(c.title).includes(q), sec = hit ? null : c.sections.find(x => norm(x[0]).includes(q));
      return hit || sec ? [{ hit, html: '<li><a data-read href="' + esc(readHref(ck, s, sec ? sec[0] : '')) + '"><span class="txt"><b>' + esc(c.title) + '</b>' + (sec ? '<small>' + esc(nice(sec[0])) + '</small>' : '') + '</span>' + I.chev + '</a></li>' }] : [];
    }).sort((a, b) => b.hit - a.hit).slice(0, 12);
    const words = order.filter(id => courses(y).includes(terms[id].c) && norm(terms[id].t).includes(q)).slice(0, 12);
    return (texts.length ? '<h2>Breakdowns</h2><ol class="tlist boxed">' + texts.map(x => x.html).join('') + '</ol>' : '') + (words.length ? '<h2>Glossary</h2><ul class="terms">' + words.map(termRow).join('') + '</ul>' : '') || '<p class="empty">Nothing matches “' + esc(ui().q) + '”.</p>';
  }
  // A course with its own study pages inside the app, such as Sign Language, opens from here even when there is nothing to read.
  const modules = y => D.classCourses(y).map(D.routeFromKey).filter(r => (D.courseRootObj(r) || {}).module).map(r => '<a class="tile modtile" href="' + D.baseHash(r, 'course') + '">' + seal('hand', 'gold') + '<span class="txt"><b>' + esc(D.courseRootObj(r).title) + '</b><small>Learn signs, sentences and theory</small></span>' + I.chev + '</a>').join('');
  function nothing(y) {
    const m = modules(y); if (m) return '<div class="tiles">' + m + '</div><p class="empty">Breakdowns, Summaries and the Glossary for your other courses have not been released yet. Their questions and explanations are in the <a href="#/qbank">Q Bank</a>.</p>';
    return '<section class="soonbox">' + seal('study', 'blue') + '<h2>Nothing to read here yet</h2><p>Breakdowns, Summaries and the Glossary have not reached your class and semester. Your questions and their explanations are ready.</p><a class="btn primary" href="#/qbank">Open the Q Bank</a><a class="btn" href="#/flashcards">Open Flashcards</a></section>';
  }
  function view(r) {
    const y = r.year, all = courses(y), u = ui(), c = cat(), ck = chosen(y);
    if (!all.length || !S().reading) return wrap(tabHead('Study', '<span></span>') + (all.length ? '<p class="banner">The reading list could not load. Check your connection and refresh.</p>' : nothing(y)));
    const head = tabHead('Study', '<span class="hbtns"><button class="iconbtn" data-a="stfind" aria-pressed="' + !!u.find + '" aria-label="Search Study">' + I.find + '</button><button class="iconbtn" data-a="stmarks" aria-pressed="' + !!u.marks + '" aria-label="Bookmarks">' + I.mark + '</button></span>');
    if (u.find) return wrap(head + box('stq', 'q', 'Search topics and terms', u.q) + '<div id="stout">' + found(y) + '</div>');
    if (u.marks) return wrap(head + bookmarks(y));
    return wrap(head + '<div class="seg three cats" role="group" aria-label="Study">' + CATS.map(([v, l]) => '<button data-a="stcat" data-v="' + v + '" aria-pressed="' + (c === v) + '">' + l + '</button>').join('') + '</div>' + (c === 'read' ? modules(y) : '') +
      (c === 'gloss' ? box('stgq', 'gq', 'Search terms', u.gq) + picker(all, u.gc || '', true) + '<div id="stout">' + glossList(y) + '</div>'
        : picker(all, ck) + (c === 'read' ? reading(y) : revision(y)) + sections(ck))) + (c === 'sum' && u.sel ? dock() : '');
  }
  // One term: the reader's definition, what it is confused with, neighbours from the same part of the chapter, and where it is taught.
  function sheet(sh, panel) {
    const t = terms && terms[sh.id]; if (!t) return '';
    const rel = L.near(sh.id);
    return panel(esc(t.t), '<p class="def">' + esc(t.d) + '</p>' + (t.x ? '<p class="mix"><b>Don’t confuse with</b> ' + esc(t.x) + '</p>' : '') +
      '<div class="tiles"><a class="tile" data-read href="' + esc(readHref(t.c, t.s, t.h)) + '">' + seal('study', 'blue') + '<span class="txt"><b>Learn it fully</b><small>' + esc(t.l || S().reading[t.s].title) + '</small></span>' + I.chev + '</a>' +
      '<button class="tile" data-a="stcard" data-v="' + esc(sh.id) + '">' + seal('cards', 'violet') + '<span class="txt"><b>Save to flashcards</b><small>Kept in your Glossary terms deck</small></span>' + I.chev + '</button></div>' +
      (rel.length ? '<p class="lbl reltitle">Related terms</p><div class="chips">' + rel.map(id => '<button class="chip" data-a="stterm" data-v="' + esc(id) + '">' + esc(terms[id].t) + '</button>').join('') + '</div>' : ''), 'termsheet');
  }
  const redraw = async () => { try { await ready(); } catch (e) { D.toast('The Glossary could not load. Check your connection.'); ui().cat = 'read'; } D.render(); nav.save(); };
  async function click(act, el) {
    const u = ui(), v = el.dataset.v, y = D.route().year;
    if (act === 'stcat') { if (cat() === v) return; u.sel = null; const read = cat() !== 'gloss' && v !== 'gloss', top = window.scrollY; u.at = Object.assign({}, u.at, { [cat() === 'gloss' ? 'gloss' : 'read']: top }); u.cat = v; await redraw(); window.scrollTo(0, read ? top : (u.at || {})[v === 'gloss' ? 'gloss' : 'read'] || 0); }
    else if (act === 'stcourse') { if (cat() === 'gloss') u.gc = v; else { store.set('dq.study.' + y, v); if (v !== chosen(y)) u.open = null; } redraw(); }
    else if (act === 'stfind') { u.sel = null; u.find = !u.find; u.marks = false; await redraw(); const q = document.getElementById('stq'); if (q) q.focus(); }
    else if (act === 'stmarks') { u.marks = !u.marks; u.find = false; redraw(); }
    else if (act === 'stmark') { const s = el.dataset.s, on = marked(s); store.set('dq.marks', on ? marks().filter(m => m.s !== s) : [{ c: el.dataset.c, s, at: Date.now() }].concat(marks())); if (u.marks) D.render(); else el.setAttribute('aria-pressed', !on); D.toast(on ? 'Bookmark removed' : 'Bookmarked'); }
    else if (act === 'stterm') { D.sawTerm(v); nav.sheet({ kind: 'stterm', id: v }); }
    else if (act === 'stpickon') { u.sel = []; redraw(); }
    else if (act === 'stpickoff') { u.sel = null; redraw(); }
    else if (act === 'stpickclear') { u.sel = []; redraw(); }
    else if (act === 'stpick') { u.sel = u.sel.includes(v) ? u.sel.filter(k => k !== v) : u.sel.concat(v); redraw(); }
    else if (act === 'stpickgroup') { const have = ready4(chosen(y)), all = systems(chosen(y)).flatMap(g => g.id === v ? g.topics : (D.subgroups(g) || []).filter(x => g.id + '/' + x.title === v).flatMap(x => x.topics)).map(t => t.id).filter(k => have.includes(k)), on = all.every(k => u.sel.includes(k)); u.sel = u.sel.filter(k => !all.includes(k)).concat(on ? [] : all); redraw(); }
    else if (act === 'stpickgo') { nav.save(); L.revise(y, u.sel); }
    else if (act === 'stjump') { const h = document.getElementById('az-' + (v === '#' ? 'n' : v)); if (h) { h.scrollIntoView({ block: 'start' }); h.focus({ preventScroll: true }); } }
    else if (act === 'stcard') { const t = terms[v]; D.loadCards().then(() => { const d = window.DQCards.saveTerm(v, t.t, t.d); D.toast(d ? 'Saved to ' + d : 'Already in your flashcards'); }).catch(() => D.toast('Flashcards could not load. Check your connection.')); }
  }
  function input(t) { ui()[t.dataset.st] = t.value; const y = D.route().year, out = document.getElementById('stout'); if (out) out.innerHTML = t.dataset.st === 'gq' ? glossList(y) : found(y); }
  window.DQStudy = { ready, view, sheet, click, input };
})();
