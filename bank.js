/* DOMiNANCE Q Bank: search, Saved Questions with folders, and Practice History. Loaded by app.js the first time one opens.
   dq.saved   = { questionId: { c: course key, k: 'past' | 'curated' | 'check', t: topic, at } }   one bookmark per question
   dq.folders = [{ id, name, q: [questionId], at }]   a folder only points at bookmarks: taking a question out keeps the bookmark
   dq.hist.<course>, dq.att.<id> = finished sessions (see app.js, keepAttempt). Nothing here can change one. */
(() => {
  'use strict';
  const D = window.DQ, { esc, store, I, wrap, seal, norm, nav, plural, qs, toast } = D, S = D.state, ui = () => nav.ui();
  const saved = () => store.get('dq.saved', {}), folders = () => store.get('dq.folders', []), putFolders = f => store.set('dq.folders', f);
  const courseOf = ck => { const c = D.courseFromKey(ck); return c ? c.title : ''; }, qOf = (ck, id) => { const d = S().cache[ck]; return d && d.byId[id]; };
  const topicOf = (ck, q) => (S().cache[ck].topics.find(t => t.id === q.topic) || {}).title || '';
  const load = ck => D.loadCourseOnce(ck, D.courseObj(D.routeFromKey(ck)));
  const mine = y => Object.keys(saved()).filter(id => { const c = saved()[id].c; return D.courseFromKey(c) && D.mineOnly(D.routeFromKey(c)) && D.routeFromKey(c).year === y; });
  const page = r => r.page || '';

  let broken = []; // courses that could not be loaded, so the page can say so
  async function ready(r) {
    const need = page(r) === 'saved' ? [...new Set(mine(r.year).map(id => saved()[id].c))] : page(r) === 'search' ? D.classCourses(r.year) : []; broken = [];
    await Promise.all(need.map(ck => load(ck).catch(() => { broken.push(ck); })));
    if (need.length && broken.length === need.length) throw new Error('offline');
  }
  const head = (t, right) => '<div class="reshead"><a class="iconbtn" data-a="back" href="#/qbank" aria-label="Back to the Q Bank">' + I.back + '</a><div><h1>' + t + '</h1></div>' + (right || '') + '</div>';
  const box = (key, hint, v) => '<label class="searchbox">' + I.find + '<input type="search" id="bk-' + key + '" data-bk="' + key + '" placeholder="' + hint + '" aria-label="' + hint + '" autocomplete="off" value="' + esc(v || '') + '"></label>';
  const chips = (act, list, on, label) => '<div class="chips scroll" role="group" aria-label="' + label + '">' + list.map(([v, l]) => '<button class="chip" data-a="' + act + '" data-v="' + esc(v) + '" aria-pressed="' + (v === on) + '">' + esc(l) + '</button>').join('') + '</div>';
  const missing = () => broken.length ? '<p class="banner">' + esc(broken.map(courseOf).join(', ')) + ' could not load, so those questions are not shown.</p>' : '';
  const stem = q => q.sign ? 'Sign: ' + esc(q.parts[0].answer) : esc(q.stem.length > 150 ? q.stem.slice(0, 147) + '…' : q.stem);
  const row = (ck, q, sub) => '<li><button data-a="bkopen" data-id="' + esc(q.id) + '" data-k="' + esc(ck) + '"><span class="txt"><b class="stem">' + stem(q) + '</b><small>' + esc(sub) + '</small></span>' + I.chev + '</button></li>';

  /* ---------- search: topics and papers first, then questions ---------- */
  function found(y) {
    const q = norm(ui().q), words = q.split(' ').filter(Boolean); if (q.length < 2) return '<p class="empty">Type a topic, a paper or words from a question.</p>';
    const hit = t => { const x = norm(t); return words.every(w => x.includes(w)); }, places = [], list = []; let more = 0;
    D.classCourses(y).filter(ck => S().cache[ck]).forEach(ck => {
      const d = S().cache[ck], quiz = (D.courseRootObj(D.routeFromKey(ck)) || {}).quizzes;
      if (!quiz) ['past', 'curated'].forEach(k => {
        const n = {}; d[k].forEach(x => { n[x.topic] = (n[x.topic] || 0) + 1; });
        d.topics.filter(t => n[t.id] && hit(t.title + ' ' + (t.includes || []).map(x => x.title).join(' '))).forEach(t => places.push('<li><button data-a="bktopic" data-k="' + esc(ck) + '" data-v="' + k + '" data-id="' + esc(t.id) + '"><span class="txt"><b>' + esc(t.title) + '</b><small>' + esc(courseOf(ck)) + ' · ' + D.collName(k) + '</small></span><span class="tc">' + n[t.id] + '</span>' + I.chev + '</button></li>'));
        if (k === 'past') d.papers.filter(p => hit(p.title + ' ' + courseOf(ck))).forEach(p => places.push('<li><button data-a="bkpaper" data-k="' + esc(ck) + '" data-id="' + p.id + '"><span class="txt"><b>' + p.title + '</b><small>' + esc(courseOf(ck)) + '</small></span><span class="tc">' + p.q.length + '</span>' + I.chev + '</button></li>'));
      });
      d.past.concat(d.curated).forEach(x => { if (hit(x.stem)) { if (list.length < 30) list.push(row(ck, x, courseOf(ck) + ' · ' + topicOf(ck, x))); else more++; } });
    });
    return (places.length ? '<h2>Topics and papers</h2><ol class="tlist boxed">' + places.slice(0, 20).join('') + '</ol>' : '') + (list.length ? '<h2>Questions</h2><ol class="tlist boxed">' + list.join('') + '</ol>' + (more ? '<p class="empty">' + more + ' more. Add a word to narrow it down.</p>' : '') : '') || '<p class="empty">Nothing matches “' + esc(ui().q) + '”.</p>';
  }
  /* ---------- saved questions ---------- */
  function savedList(y) {
    const u = ui(), all = saved(), f = folders().find(x => x.id === u.folder), q = norm(u.sq);
    return mine(y).filter(id => (!f || f.q.includes(id)) && (!u.c || all[id].c === u.c) && qOf(all[id].c, id)).filter(id => { const x = qOf(all[id].c, id); return !q || norm(x.stem + ' ' + topicOf(all[id].c, x)).includes(q); });
  }
  // A session stays inside one course and one collection, so a mixed list offers one button for each.
  function sets(ids) { const all = saved(), by = {}; ids.filter(id => !D.held(id)).forEach(id => { const s = all[id], k = s.c + '|' + (s.k === 'check' ? 'check' : s.k); (by[k] || (by[k] = [])).push(id); }); return Object.keys(by).map(k => ({ ck: k.split('|')[0], coll: k.split('|')[1], ids: by[k] })); }
  function savedOut(y) {
    const u = ui(), all = saved(), ids = savedList(y), f = folders().find(x => x.id === u.folder); if (!mine(y).length) return '<section class="soonbox">' + seal('mark', 'violet') + '<h2>No saved questions yet</h2><p>Tap the bookmark on any question and it will wait for you here.</p></section>';
    if (!ids.length) return '<p class="empty">' + (u.sq ? 'Nothing matches “' + esc(u.sq) + '”.' : f ? 'This folder is empty. Go to All saved, tap Select, choose questions and add them to it.' : 'Nothing here.') + '</p>';
    const by = {}; ids.forEach(id => { const s = all[id], q = qOf(s.c, id), k = s.c + '|' + q.topic; (by[k] || (by[k] = [])).push(q); });
    const order = Object.keys(by).sort((a, b) => a.localeCompare(b)); let last = '';
    return (u.sel ? '' : '<div class="pracset">' + sets(ids).map((s, i) => '<button class="btn small' + (i ? '' : ' primary') + '" data-a="bkpractise" data-k="' + esc(s.ck) + '" data-v="' + s.coll + '">Practise ' + s.ids.length + ' · ' + esc(courseOf(s.ck)) + ', ' + D.collName(s.coll) + '</button>').join('') + '</div>') +
      order.map(k => { const ck = k.split('|')[0], h = ck !== last ? '<h2>' + esc(courseOf(ck)) + '</h2>' : ''; last = ck;
        return h + '<h3 class="grp">' + esc(topicOf(ck, by[k][0])) + '</h3><ol class="tlist boxed">' + by[k].map(q => u.sel ? '<li><button data-a="bkpick" data-id="' + esc(q.id) + '" role="checkbox" aria-checked="' + u.sel.includes(q.id) + '"><span class="tick">' + I.check + '</span><span class="txt"><b class="stem">' + stem(q) + '</b><small>' + D.collName(all[q.id].k) + '</small></span></button></li>' : row(ck, q, D.collName(all[q.id].k))).join('') + '</ol>'; }).join('');
  }
  function viewSaved(r) {
    const u = ui(), y = r.year, all = saved(), cs = [...new Set(mine(y).map(id => all[id].c))], f = folders(), on = f.find(x => x.id === u.folder);
    const dock = u.sel ? (() => { const s = sets(u.sel), one = s.length === 1; return '<div class="dock"><div class="in"><div class="info" role="status"><b>' + u.sel.length + ' selected</b>' + (s.length > 1 ? '<br>Practise one course and collection at a time' : '') + '</div><button class="btn" data-a="bkfile"' + (u.sel.length ? '' : ' disabled') + '>Folder</button><button class="btn primary" data-a="bkpracsel"' + (one ? '' : ' disabled') + '>Practise</button></div></div>'; })() : '';
    return wrap(head('Saved Questions', mine(y).length ? '<button class="linkbtn" data-a="' + (u.sel ? 'bkpickoff' : 'bkpickon') + '">' + (u.sel ? 'Cancel' : 'Select') + '</button>' : '') + missing() + (mine(y).length || f.length ? box('sq', 'Search saved questions', u.sq) +
      '<div class="folderbar"><div class="chips scroll" role="group" aria-label="Folder"><button class="chip" data-a="bkfolder" data-v="" aria-pressed="' + !on + '">All saved</button>' + f.map(x => '<button class="chip" data-a="bkfolder" data-v="' + esc(x.id) + '" aria-pressed="' + (x === on) + '">' + I.folder + esc(x.name) + ' <i>' + x.q.filter(id => all[id]).length + '</i></button>').join('') + '<button class="chip" data-a="bknew">+ New folder</button></div></div>' +
      (cs.length > 1 ? chips('bkcourse', [['', 'All courses']].concat(cs.map(c => [c, courseOf(c)])), u.c || '', 'Course') : '') + (on ? '<p class="foldacts"><button class="linkbtn" data-a="bkrename">Rename folder</button><button class="linkbtn" data-a="bkdelete">Delete folder</button></p>' : '') : '') + '<div id="bkout">' + savedOut(y) + '</div>') + dock;
  }
  /* ---------- history ---------- */
  const DATES = [['', 'Any time'], ['0', 'Today'], ['6', 'Last 7 days'], ['29', 'Last 30 days']];
  const history = y => store.keys('dq.hist.').map(k => k.slice(8)).filter(ck => { const c = D.courseFromKey(ck); return c && D.routeFromKey(ck).year === y && D.mineOnly(D.routeFromKey(ck)); }).flatMap(ck => store.get('dq.hist.' + ck, []).map(h => Object.assign({ ck }, h))).sort((a, b) => b.at - a.at);
  function viewHistory(r) {
    const u = ui(), all = history(r.year), cs = [...new Set(all.map(h => h.ck))], ks = [...new Set(all.map(h => h.coll))], today = D.dayOf(Date.now());
    const list = all.filter(h => (!u.c || h.ck === u.c) && (!u.k || h.coll === u.k) && (!u.d || today - D.dayOf(h.at) <= +u.d)), lim = u.n || 40; let day = '';
    const name = t => { const n = today - D.dayOf(t); return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : new Date(t).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); };
    const item = h => { const open = h.id && localStorage.getItem('dq.att.' + h.id) != null, tag = open ? 'a href="#/results/' + esc(h.id) + '"' : 'div', dn = name(h.at), hd = dn !== day ? '<h2>' + dn + '</h2>' : ''; day = dn;
      return hd + '<' + tag + ' class="tile hrow"><span class="pct">' + (h.pct == null ? '–' : h.pct + '%') + '</span><span class="txt"><b>' + esc(h.label) + '</b><small>' + esc(courseOf(h.ck)) + ' · ' + D.collName(h.coll) + '</small><small>' + new Date(h.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) + ' · ' + (h.n ? qs(h.n) + ' · ' : '') + D.scoreText(h) + (h.secs != null ? ' · ' + D.spent(h.secs) : '') + (open ? '' : ' · score only') + '</small></span>' + (open ? I.chev : '') + '</' + tag.split(' ')[0] + '>'; };
    return wrap(head('Practice History') + (!all.length ? '<section class="soonbox">' + seal('clock', 'blue') + '<h2>No finished sessions yet</h2><p>Every session you finish is kept here with its answers. Unfinished ones are under Resume in the Q Bank.</p></section>' :
      (cs.length > 1 ? chips('bkcourse', [['', 'All courses']].concat(cs.map(c => [c, courseOf(c)])), u.c || '', 'Course') : '') + (ks.length > 1 ? chips('bkcoll', [['', 'All collections']].concat(ks.map(k => [k, D.collName(k)])), u.k || '', 'Collection') : '') + chips('bkdate', DATES, u.d || '', 'Date') +
      (list.length ? '<div class="hlist">' + list.slice(0, lim).map(item).join('') + '</div>' + (list.length > lim ? '<button class="btn" data-a="bkmore">Show older</button>' : '') : '<p class="empty">Nothing matches these filters.</p>') + '<p class="foldacts"><button class="linkbtn" data-a="bkclear">Clear history</button></p>'));
  }
  function view(r) {
    if (page(r) === 'saved') return viewSaved(r);
    if (page(r) === 'history') return viewHistory(r);
    return wrap(head('Search') + missing() + box('q', 'Search topics and questions', ui().q) + '<div id="bkout">' + found(r.year) + '</div>');
  }
  /* ---------- sheets: one question, folders ---------- */
  function sheet(sh, panel) {
    if (sh.kind === 'bkq') {
      const q = qOf(sh.ck, sh.id); if (!q) { load(sh.ck).then(() => D.render(), () => {}); return panel('Question', '<div class="loading" role="status"><span class="spin" aria-hidden="true"></span>Loading…</div>'); }
      const a = { order: {}, ans: {}, settings: {}, courseKey: sh.ck, marked: {} }, inF = folders().filter(f => f.q.includes(q.id));
      return panel('<span class="qshead">' + esc(topicOf(sh.ck, q)) + '</span>', '<p class="qsub">' + esc(courseOf(sh.ck)) + ' · ' + D.collName(q.src) + '</p><div class="bkq"><p class="qstem">' + D.stemHtml(q) + '</p>' + D.figHtml(q, true) + D.answerHtml(a, q, { show: !!sh.show, read: true, open: !!sh.show }) + (sh.show ? D.explainHtml(a, q, sh.open !== false) : '') + '</div>' +
        '<div class="acts">' + (sh.show ? '' : '<button class="btn" data-a="bkshow">Show answer</button>') + '<button class="btn primary" data-a="bkone">Practise this</button></div>' +
        '<div class="qlinks"><button class="reportlink" data-a="bksave" data-id="' + esc(q.id) + '">' + I.mark + (D.isSaved(q.id) ? 'Remove from Saved Questions' : 'Save this question') + '</button>' + (D.isSaved(q.id) ? '<button class="reportlink" data-a="bkfileone">' + I.folder + (inF.length ? 'In ' + esc(inF.map(f => f.name).join(', ')) : 'Add to a folder') + '</button>' : '') + '<button class="reportlink" data-a="report" data-id="' + esc(q.id) + '" data-ck="' + esc(sh.ck) + '">' + I.flag + 'Report question</button></div>', 'qsheet');
    }
    if (sh.kind === 'bkfile') { const f = folders(), on = x => sh.ids.every(id => x.q.includes(id)); return panel('Folders', '<p>' + qs(sh.ids.length) + '. Taking a question out of a folder keeps it in Saved Questions.</p>' + (f.length ? '<div class="setlist">' + f.map(x => '<label class="check"><input type="checkbox" data-bk="infolder" data-v="' + esc(x.id) + '"' + (on(x) ? ' checked' : '') + '> ' + esc(x.name) + '</label>').join('') + '</div>' : '<p class="empty">You have no folders yet.</p>') + namer('New folder', '') + '<div class="acts"><button class="btn primary" data-a="closesheet">Done</button></div>'); }
    if (sh.kind === 'bkname') return panel(sh.id ? 'Rename folder' : 'New folder', namer(sh.id ? 'Folder name' : 'Folder name', sh.name || '', sh.id ? 'Save' : 'Create'));
    if (sh.kind === 'bkgone') { const f = folders().find(x => x.id === sh.id); return f ? panel('Delete “' + esc(f.name) + '”?', '<p>The questions in it stay in Saved Questions.</p><div class="acts"><button class="btn" data-a="closesheet">Keep folder</button><button class="btn primary" data-a="bkdeletego">Delete folder</button></div>') : ''; }
    if (sh.kind === 'bkclear') return panel('Clear Practice History?', '<p>This removes the finished sessions and scores of your class from this device. Progress, mistakes, saved questions and flashcards stay. It cannot be undone.</p><div class="acts"><button class="btn primary" data-a="closesheet">Keep history</button><button class="btn" data-a="bkcleargo">Clear history</button></div>');
    return '';
  }
  const namer = (label, v, go) => '<div class="namer"><label class="sr" for="bkname">' + label + '</label><input id="bkname" class="tin" maxlength="40" placeholder="' + label + '" autocomplete="off" value="' + esc(v) + '"><button class="btn" data-a="bknamego">' + (go || 'Create') + '</button></div>';
  // An explicit list keeps its own order rules: the setup sheet asks how many, as for any other choice.
  const practise = (ck, coll, ids, label) => D.openSetup(Object.assign(D.routeFromKey(ck), { coll }), { ids, label });

  function click(act, el) {
    const u = ui(), v = el.dataset.v, id = el.dataset.id, k = el.dataset.k, sh = S().sheet, y = S().route.year, all = saved();
    if (act === 'bkopen') nav.sheet({ kind: 'bkq', ck: k, id });
    else if (act === 'bkshow') { sh.show = true; D.render(); }
    else if (act === 'bkone') { const q = qOf(sh.ck, sh.id), r = Object.assign(D.routeFromKey(sh.ck), { coll: q.src === 'check' ? 'check' : q.src }); D.beginAttempt(D.buildAttempt(r, [q.id], D.getSetup(), topicOf(sh.ck, q), '', { scope: { kind: 'saved', sel: [] } })); }
    else if (act === 'bksave') { const on = D.toggleSaved(id, { courseKey: sh.ck }); toast(on ? 'Saved to Saved Questions' : 'Removed from Saved Questions'); D.render(); }
    else if (act === 'bktopic') D.openSetup(Object.assign(D.routeFromKey(k), { coll: v }), { sel: [id] });
    else if (act === 'bkpaper') D.openSetup(Object.assign(D.routeFromKey(k), { coll: 'past' }), { papers: [id] });
    else if (act === 'bkfolder') { u.folder = v; u.sel = null; D.render(); }
    else if (act === 'bkcourse') { u.c = v; u.sel = null; D.render(); }
    else if (act === 'bkcoll') { u.k = v; D.render(); }
    else if (act === 'bkdate') { u.d = v; D.render(); }
    else if (act === 'bkmore') { u.n = (u.n || 40) + 40; D.render(); }
    else if (act === 'bkpickon') { u.sel = []; D.render(); }
    else if (act === 'bkpickoff') { u.sel = null; D.render(); }
    else if (act === 'bkpick') { u.sel = u.sel.includes(id) ? u.sel.filter(x => x !== id) : u.sel.concat(id); const at = window.scrollY; D.render(); window.scrollTo(0, at); }
    else if (act === 'bkpractise') { const s = sets(savedList(y)).find(x => x.ck === k && x.coll === v), f = folders().find(x => x.id === u.folder); practise(s.ck, s.coll, s.ids, f ? f.name : 'Saved Questions'); }
    else if (act === 'bkpracsel') { const s = sets(u.sel)[0]; u.sel = null; practise(s.ck, s.coll, s.ids, 'Saved Questions'); }
    else if (act === 'bkfile') nav.sheet({ kind: 'bkfile', ids: u.sel.slice() });
    else if (act === 'bkfileone') { S().sheet = null; nav.sheet({ kind: 'bkfile', ids: [sh.id] }); }
    else if (act === 'bknew') nav.sheet({ kind: 'bkname' });
    else if (act === 'bkrename') { const f = folders().find(x => x.id === u.folder); nav.sheet({ kind: 'bkname', id: f.id, name: f.name }); }
    else if (act === 'bknamego') {
      const name = document.getElementById('bkname').value.trim().replace(/\s+/g, ' '), f = folders(); if (!name) { toast('Give the folder a name'); return; }
      if (f.some(x => x.id !== sh.id && x.name.toLowerCase() === name.toLowerCase())) { toast('You already have a folder with that name'); return; }
      if (sh.id) { f.find(x => x.id === sh.id).name = name; putFolders(f); nav.back(); return; }
      f.push({ id: D.newId().replace('at-', 'f-'), name, q: sh.kind === 'bkfile' ? sh.ids.filter(x => all[x]) : [], at: Date.now() }); putFolders(f); if (sh.kind === 'bkfile') D.render(); else nav.back();
    }
    else if (act === 'bkdelete') nav.sheet({ kind: 'bkgone', id: u.folder });
    else if (act === 'bkdeletego') { putFolders(folders().filter(x => x.id !== sh.id)); u.folder = ''; nav.back(); toast('Folder deleted. Its questions are still saved.'); }
    else if (act === 'bkclear') nav.sheet({ kind: 'bkclear' });
    else if (act === 'bkcleargo') { history(y).forEach(h => { if (h.id) store.del('dq.att.' + h.id); }); [...new Set(history(y).map(h => h.ck))].forEach(ck => store.del('dq.hist.' + ck)); nav.back(); toast('History cleared. Your progress is unchanged.'); }
  }
  function input(t) {
    const k = t.dataset.bk, y = S().route.year;
    if (k === 'infolder') { const ids = S().sheet.ids; putFolders(folders().map(f => f.id !== t.dataset.v ? f : Object.assign(f, { q: t.checked ? [...new Set(f.q.concat(ids))] : f.q.filter(x => !ids.includes(x)) }))); return; }
    ui()[k] = t.value; const out = document.getElementById('bkout'); if (out) out.innerHTML = k === 'q' ? found(y) : savedOut(y);
  }
  window.DQBank = { ready, view, sheet, click, input, history };
})();
