/* DOMiNANCE flashcards. Loaded by app.js the first time Flashcards opens or a question is saved as a card.
   dq.cards   = { decks: [{ id, title, at }], cards: { id: { d: deck, f: front, b: back, o: [choices], a: right choice, q: question id, g: glossary term, topic: chapter } } }
   dq.cardrec = { cardId: { s: step, due: day, d: day last scheduled, h: recent marks ('n' nailed, 'a' almost, 'm' missed), v: [days a check was passed] } }
   Cards and progress are kept apart so that a shared deck can later carry the cards only. See docs/progress.md. */
(() => {
  'use strict';
  const { esc, nl, store, I, wrap, toast, go, shuffle, snd, dayOf, wordsMatch, tabHead, tabArt } = window.DQ;
  const STEPS = [1, 3, 7, 16, 35], SESSION_MAX = 30;
  const STATUS = ['New', 'Getting There', 'Tricky Ones', 'Locked In'];
  let sheet = null, run = null, set = null; // set: the cards of one topic, opened from its page.
  // run: the session on screen. Every mark is saved at once, so leaving loses nothing.

  const load = () => { const x = store.get('dq.cards', null) || {}; return { decks: x.decks || [], cards: x.cards || {} }; };
  const save = x => store.set('dq.cards', x);
  const recs = () => store.get('dq.cardrec', {});
  const today = () => dayOf(Date.now());
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const n = (k, w) => k + ' ' + w + (k === 1 ? '' : 's');
  const cardsOf = (x, deck) => Object.keys(x.cards).filter(id => !deck || x.cards[id].d === deck);
  const isDue = r => !r || r.due <= today();
  const recent = r => (r.h || '').slice(-3).split('').filter(c => c === 'm').length;
  const statusOf = r => !r ? 0 : recent(r) >= 2 ? 2 : (r.v || []).length >= 3 ? 3 : 1;
  // A check DOMiNANCE can mark: the question's own choices, or a short answer to type. Long answers stay as flip cards.
  const checkFor = c => c.o ? 'choice' : c.b.length <= 40 && !/\n/.test(c.b) && c.b.trim().split(/\s+/).length <= 5 ? 'typed' : '';

  function mark(id, m, verified) {
    const all = recs(), r = all[id] || (all[id] = { s: -1, h: '', v: [] }), t = today();
    if (r.d === t) return; // one mark a day moves the schedule; repeats are practice
    r.d = t; r.h = (r.h + m).slice(-5);
    if (m === 'm') { r.s = 0; if (recent(r) >= 2) r.v = []; } else if (m === 'n') r.s = Math.min(r.s + 1, STEPS.length - 1); else r.s = Math.max(r.s, 0);
    if (verified && m === 'n' && !r.v.includes(t)) r.v = r.v.concat(t).slice(-3);
    r.due = t + (m === 'm' ? 1 : STEPS[r.s]);
    store.set('dq.cardrec', all);
    const days = store.get('dq.carddays', {}); days[t] = (days[t] || 0) + 1; store.set('dq.carddays', days);
  }

  /* ---------- sessions ---------- */
  function begin(r) {
    const x = load(), rec = recs(), free = r.mode === 'practice';
    let ids = (r.deck === 'topic' ? set ? set.ids.filter(id => x.cards[id]) : [] : cardsOf(x, r.deck === 'due' ? '' : r.deck)).filter(id => free || isDue(rec[id]));
    if (!free) ids = shuffle(ids).sort((a, b) => (rec[a] ? 0 : 1) - (rec[b] ? 0 : 1)).slice(0, SESSION_MAX); // earlier cards before new ones
    else ids = shuffle(ids);
    run = { key: r.deck + '/' + r.mode, free, ids, i: 0, open: false, given: null, count: { n: 0, a: 0, m: 0 }, again: {} };
    prepare();
  }
  function prepare() {
    const id = run.ids[run.i], c = load().cards[id], r = recs()[id]; run.open = false; run.given = null;
    // a question always keeps its choices, in their first order because explanations name them by letter
    run.check = !c ? '' : c.o ? 'choice' : !run.free && r && r.s >= 1 && !run.again[id] ? checkFor(c) : '';
  }
  function answer(m, verified) {
    const id = run.ids[run.i];
    if (!run.free) mark(id, m, verified);
    if (!run.again[id]) run.count[m]++;
    if (m === 'm' && !run.again[id]) { run.again[id] = 1; run.ids.push(id); } // one more look before the end
  }
  function next() { run.i++; if (run.i < run.ids.length) prepare(); window.DQ.render(); window.scrollTo(0, 0); }

  /* ---------- views ---------- */
  function overlay(inner, label) { return '<div class="overlay" data-a="fcclose"><div class="sheet fcsheet" role="dialog" aria-modal="true" aria-labelledby="fc-t"><h3 id="fc-t" tabindex="-1">' + label + '</h3>' + inner + '</div></div>'; }
  function sheetHtml() {
    if (!sheet) return '';
    const x = load(), acts = (a, l, cls) => '<p class="err" role="alert" id="fc-err"></p><div class="acts"><button class="btn" data-a="fcclose">Cancel</button><button class="btn ' + (cls || 'primary') + '" data-a="' + a + '">' + l + '</button></div>';
    if (sheet.kind === 'deck') return overlay('<label class="lbl" for="fc-title">Deck name</label><input id="fc-title" maxlength="60" autocomplete="off" value="' + esc(sheet.id ? (x.decks.find(d => d.id === sheet.id) || {}).title : '') + '">' + acts('fcsavedeck', 'Save'), sheet.id ? 'Rename deck' : 'New deck');
    if (sheet.kind === 'card') { const c = x.cards[sheet.id] || { f: '', b: '' }; return overlay('<label class="lbl" for="fc-f">Front</label><textarea id="fc-f" rows="3" maxlength="600" placeholder="A question or a term">' + esc(c.f) + '</textarea>' + (c.o ? '<p class="fcnote">This card came from a question. Changing the back turns it into an ordinary card.</p>' : '') + '<label class="lbl" for="fc-b">Back</label><textarea id="fc-b" rows="3" maxlength="1200" placeholder="The answer, as short as you can">' + esc(c.b) + '</textarea>' + acts('fcsavecard', 'Save'), sheet.id ? 'Edit card' : 'New card'); }
    if (sheet.kind === 'delcard') return overlay('<p>This removes the card and its review history from this device.</p>' + acts('fcdelcard', 'Delete', 'danger'), 'Delete this card?');
    if (sheet.kind === 'deldeck') return overlay('<p>This removes the deck, its ' + n(cardsOf(x, sheet.id).length, 'card') + ' and their review history from this device.</p>' + acts('fcdeldeck', 'Delete', 'danger'), 'Delete this deck?');
    return '';
  }
  function viewDecks() {
    const x = load(), rec = recs(), ids = cardsOf(x), due = ids.filter(id => isDue(rec[id])).length;
    const hero = (label, title, text, button) => '<section class="hhero h-cards">' + tabArt('flashcards') + '<p class="hl">' + label + '</p><h2>' + title + '</h2><p class="hs">' + text + '</p>' + (button ? '<div class="ha">' + button + '</div>' : '') + '</section>';
    return wrap(tabHead('Flashcards') +
      (!ids.length && !x.decks.length ? hero('Flashcards', 'Make your first deck', 'Write your own cards, or tap Save as flashcard after a question.', '<button class="btn" data-a="fcnewdeck">New deck</button>') + '<ol class="fchow"><li><b>Nailed it</b> moves a card further away.</li><li><b>Almost</b> keeps it at the same gap.</li><li><b>Missed it</b> brings it back tomorrow.</li></ol>'
        : due ? hero('Smart Review', n(due, 'card') + ' due today', 'Hard cards come back sooner. Easy ones wait longer.', '<a class="btn" href="#/flashcards/due/review">Start ' + I.arrowR + '</a>')
        : hero('Smart Review', ids.length ? 'Nothing is due today' : 'Your decks are empty', ids.length ? 'You can still practise any deck.' : 'Open a deck to add its first card.', '')) +
      (x.decks.length ? '<div class="h2row"><h2>My decks</h2><button class="linkbtn" data-a="fcnewdeck">New deck</button></div><div class="decks">' + x.decks.map(d => { const c = cardsOf(x, d.id), k = c.filter(id => isDue(rec[id])).length; return '<a class="deck" href="#/flashcards/' + esc(d.id) + '"><b>' + esc(d.title) + '</b><small>' + n(c.length, 'card') + '</small>' + (k ? '<em>' + k + ' due</em>' : '') + '</a>'; }).join('') + '</div><p class="empty backsoon">Your cards are saved on this device only.</p>' : '')) + sheetHtml();
  }
  function viewDeck(r) {
    const x = load(), d = x.decks.find(y => y.id === r.deck); if (!d) { setTimeout(() => go('#/flashcards'), 0); return ''; }
    const rec = recs(), ids = cardsOf(x, d.id), due = ids.filter(id => isDue(rec[id])).length, by = [0, 0, 0, 0]; ids.forEach(id => by[statusOf(rec[id])]++);
    return wrap('<nav class="crumbs" aria-label="Breadcrumb"><a class="back" data-a="back" href="#/flashcards" aria-label="Back">' + I.back + '</a><a href="#/flashcards">Flashcards</a></nav><h1>' + esc(d.title) + '</h1>' +
      (ids.length ? '<div class="fcstat">' + STATUS.map((s, i) => '<div class="metric"><span>' + s + '</span><b>' + by[i] + '</b></div>').join('') + '</div><div class="fcgo">' + (due ? '<a class="btn primary" href="#/flashcards/' + esc(d.id) + '/review">Smart Review · ' + due + ' due</a>' : '<p class="empty">Nothing due today.</p>') + '<a class="btn" href="#/flashcards/' + esc(d.id) + '/practice">Free Practice</a></div>' : '<p class="lead">This deck is empty. Add your first card.</p>') +
      '<div class="h2row"><h2>' + n(ids.length, 'card') + '</h2><button class="linkbtn" data-a="fcnewcard">Add a card</button></div>' +
      '<ul class="fclist">' + ids.map(id => { const c = x.cards[id], s = statusOf(rec[id]); return '<li><button data-a="fceditcard" data-id="' + esc(id) + '"><b>' + esc(c.f) + '</b><small>' + esc(c.b.split('\n')[0]) + '</small><em class="s' + s + '">' + STATUS[s] + '</em></button><button class="iconbtn" data-a="fcaskcard" data-id="' + esc(id) + '" aria-label="Delete card">' + I.x + '</button></li>'; }).join('') + '</ul>' +
      '<div class="fcmanage"><button class="linkbtn" data-a="fcrename">Rename deck</button><button class="linkbtn" data-a="fcaskdeck">Delete deck</button></div>') + sheetHtml();
  }
  function viewRun(r) {
    if (!run || run.key !== r.deck + '/' + r.mode) begin(r);
    if (r.deck === 'topic' && !set) { setTimeout(() => go('#/flashcards'), 0); return ''; } // a reload forgets which topic it was
    const back = r.deck === 'due' || r.deck === 'topic' ? '#/flashcards' : '#/flashcards/' + esc(r.deck);
    if (!run.ids.length || run.i >= run.ids.length) {
      const c = run.count, total = c.n + c.a + c.m, free = run.free;
      const more = !free && total && r.deck !== 'topic' && cardsOf(load(), r.deck === 'due' ? '' : r.deck).some(id => isDue(recs()[id]));
      return wrap('<section class="soonbox"><span class="seal t-green">' + I.check + '</span><h2>' + (total ? 'Done for now' : 'Nothing is due') + '</h2>' + (total ? '<div class="fcstat three"><div class="metric"><span>Nailed it</span><b>' + c.n + '</b></div><div class="metric"><span>Almost</span><b>' + c.a + '</b></div><div class="metric"><span>Missed it</span><b>' + c.m + '</b></div></div><p>' + (free ? 'Free Practice does not change your review dates.' : 'Missed cards come back tomorrow.') + '</p>' : '<p>Come back tomorrow, or use Free Practice.</p>') +
        (more ? '<button class="btn primary" data-a="fcmore">Review more</button>' : '') + '<a class="btn' + (more ? '' : ' primary') + '" data-a="back" href="' + back + '">Done</a></section>');
    }
    const id = run.ids[run.i], c = load().cards[id]; if (!c) { run.ids.splice(run.i, 1); if (run.i < run.ids.length) prepare(); return viewRun(r); }
    const top = '<div class="qtop"><div class="qbar"><a class="iconbtn" data-a="back" href="' + back + '" aria-label="Leave">' + I.x + '</a><div class="pos">' + (run.i + 1) + ' of ' + run.ids.length + '</div><span class="fcmode">' + (run.free ? 'Free Practice' : 'Smart Review') + '</span></div><div class="progress" aria-hidden="true"><div style="width:' + Math.round((run.i + 1) / run.ids.length * 100) + '%"></div></div></div>';
    let body = '', nav = '';
    if (run.check === 'choice') {
      body = '<div class="opts" role="group" aria-label="Choices">' + c.o.map((_, o) => '<button class="opt' + (run.open ? o === c.a ? ' ok' : o === run.given ? ' no' : '' : '') + '" data-a="fcpick" data-i="' + o + '"' + (run.open ? ' disabled' : '') + '><span class="L">' + 'ABCDEFGH'[o] + '</span><span>' + esc(c.o[o]) + '</span></button>').join('') + '</div>';
    } else if (run.check === 'typed') {
      const ok = run.open && run.right;
      body = '<label class="lbl" for="fc-a">Type the answer</label><input id="fc-a" class="tin" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(run.given || '') + '"' + (run.open ? ' disabled' : '') + '>' + (run.open ? '<p class="fcmark ' + (ok ? 'ok' : 'no') + '" role="status">' + (ok ? 'Correct' : 'Not quite') + '</p>' : '');
    }
    if (run.open && run.check !== 'typed' || run.open && !run.right) body += '<div class="fcback" aria-live="polite"><span class="k">Answer</span><p>' + nl(c.b) + '</p></div>';
    if (!run.open) nav = run.check === 'choice' ? '' : '<div class="fcrate one"><button class="btn primary" data-a="' + (run.check ? 'fccheck' : 'fcflip') + '">' + (run.check ? 'Check answer' : 'Show answer') + '</button></div>';
    else nav = run.check ? '<div class="fcrate one"><button class="btn primary" data-a="fcnext">Next</button></div>' : '<div class="fcrate" role="group" aria-label="How did you do?"><button class="btn m" data-a="fcrate" data-v="m">Missed it</button><button class="btn a" data-a="fcrate" data-v="a">Almost</button><button class="btn n" data-a="fcrate" data-v="n">Nailed it</button></div>';
    return '<div class="wrap" id="main">' + top + '<article class="qcard fccard"' + (!run.open && !run.check ? ' data-a="fcflip"' : '') + '><p class="qstem">' + nl(c.f) + '</p>' + body + '</article>' + nav + '</div>';
  }
  function enter() { run = null; sheet = null; }
  function view(r) { return r.mode ? viewRun(r) : r.deck ? viewDeck(r) : viewDecks(); }

  /* ---------- actions ---------- */
  const val = id => (document.getElementById(id) || { value: '' }).value.trim();
  const fail = t => { const e = document.getElementById('fc-err'); if (e) e.textContent = t; };
  const open = s => { sheet = s; window.DQ.render(); const f = document.querySelector('.fcsheet input,.fcsheet textarea,.fcsheet .btn'); if (f) f.focus(); };
  const close = () => { sheet = null; window.DQ.render(); };
  function settle(right) { run.open = true; run.right = right; answer(right ? 'n' : 'm', true); snd.play(right ? 'ok' : 'no'); window.DQ.render(); }
  function click(act, el, e) {
    const r = window.DQ.route(), x = load();
    switch (act) {
      case 'fcclose': if (el.classList.contains('overlay') && e.target !== el) return; close(); break;
      case 'fcnewdeck': open({ kind: 'deck' }); break;
      case 'fcrename': open({ kind: 'deck', id: r.deck }); break;
      case 'fcsavedeck': {
        const t = val('fc-title'); if (!t) { fail('Give the deck a name.'); return; }
        const id = sheet.id; sheet = null;
        if (id) { x.decks.find(d => d.id === id).title = t; save(x); window.DQ.render(); } else { const d = { id: uid('d'), title: t, at: Date.now() }; x.decks.push(d); save(x); go('#/flashcards/' + d.id); }
        break;
      }
      case 'fcnewcard': open({ kind: 'card' }); break;
      case 'fceditcard': open({ kind: 'card', id: el.dataset.id }); break;
      case 'fcsavecard': {
        const f = val('fc-f'), b = val('fc-b'); if (!f || !b) { fail('Fill in the front and the back.'); return; }
        const old = sheet.id && x.cards[sheet.id];
        if (old) { old.f = f; if (old.b !== b) { old.b = b; delete old.o; delete old.a; } } else x.cards[uid('c')] = { d: r.deck, f, b };
        save(x); close(); toast(old ? 'Card saved' : 'Card added'); break;
      }
      case 'fcaskcard': open({ kind: 'delcard', id: el.dataset.id }); break;
      case 'fcaskdeck': open({ kind: 'deldeck', id: r.deck }); break;
      case 'fcdelcard': case 'fcdeldeck': {
        const rec = recs(), gone = act === 'fcdelcard' ? [sheet.id] : cardsOf(x, sheet.id);
        gone.forEach(id => { delete x.cards[id]; delete rec[id]; });
        if (act === 'fcdeldeck') x.decks = x.decks.filter(d => d.id !== sheet.id);
        save(x); store.set('dq.cardrec', rec); sheet = null; if (act === 'fcdeldeck') go('#/flashcards'); else window.DQ.render(); break;
      }
      case 'fcflip': if (!run.open) { snd.play('tap'); run.open = true; window.DQ.render(); } break;
      case 'fcrate': answer(el.dataset.v); next(); break;
      case 'fcpick': if (run.open) return; run.given = +el.dataset.i; settle(run.given === load().cards[run.ids[run.i]].a); break;
      case 'fccheck': { const g = val('fc-a'); if (!g) { toast('Type an answer first'); return; } run.given = g; settle(wordsMatch(load().cards[run.ids[run.i]].b, g)); break; }
      case 'fcnext': next(); break;
      case 'fcmore': run = null; window.DQ.render(); break;
    }
  }
  function keydown(e) {
    if (sheet) { if (e.key === 'Escape') close(); else if (e.key === 'Enter' && e.target.id === 'fc-title') { e.preventDefault(); click('fcsavedeck'); } return; }
    if (!run || !window.DQ.route().mode || run.i >= run.ids.length || e.repeat || e.isComposing) return;
    const press = a => { const b = document.querySelector('.fcrate [data-a="' + a + '"]' + (a === 'fcrate' ? '[data-v="' + { 1: 'm', 2: 'a', 3: 'n' }[e.key] + '"]' : '')); if (b) { e.preventDefault(); b.click(); } };
    if (e.key === 'Enter' || e.key === ' ') { if (e.target.closest && e.target.closest('button,a')) return; if (e.key === ' ' && e.target.tagName === 'INPUT') return; press(!run.open ? run.check ? 'fccheck' : 'fcflip' : 'fcnext'); }
    else if (/^[123]$/.test(e.key) && run.open && !run.check) press('fcrate');
    else if (run.check === 'choice' && !run.open && /^[a-h]$/i.test(e.key)) { const b = document.querySelectorAll('.opt')[e.key.toLowerCase().charCodeAt(0) - 97]; if (b) b.click(); }
  }
  // From the Q Bank: one deck per course, one card per question.
  function saveQuestion(q, courseTitle) {
    const x = load(); if (Object.values(x.cards).some(c => c.q === q.id)) return false;
    const title = courseTitle + ' questions'; let d = x.decks.find(y => y.from === courseTitle);
    if (!d) x.decks.push(d = { id: uid('d'), title: title.slice(0, 60), from: courseTitle, at: Date.now() });
    const right = q.opts.findIndex(o => o.k === q.ans), why = q.why || q.notes[q.ans] || '';
    x.cards[uid('c')] = { d: d.id, f: q.stem, b: q.opts[right].t + (why ? '\n' + why : ''), o: q.opts.map(o => o.t), a: right, q: q.id };
    save(x); return d.title;
  }
  // From the Glossary: one deck for terms, one card per term.
  function saveTerm(id, front, back) {
    const x = load(); if (Object.values(x.cards).some(c => c.g === id)) return false;
    let d = x.decks.find(y => y.from === 'glossary');
    if (!d) x.decks.push(d = { id: uid('d'), title: 'Glossary terms', from: 'glossary', at: Date.now() });
    x.cards[uid('c')] = { d: d.id, f: front, b: back, g: id };
    save(x); return d.title;
  }
  // Finished cards from the reading tools: { g: term id, f, b, topic, deck }. A term or a front already saved is not added twice.
  // The inbox is emptied only after the cards are stored.
  function take(list, inbox) {
    const x = load(), KINDS = { 'Glossary terms': 'glossary', 'From reading': 'reading' }; let added = 0;
    list.filter(c => c && c.f && c.b).forEach(c => {
      if (Object.values(x.cards).some(o => c.g ? o.g === c.g : o.f === c.f && o.b === c.b)) return;
      const title = KINDS[c.deck] ? c.deck : 'From reading', from = KINDS[title]; let d = x.decks.find(y => y.from === from);
      if (!d) x.decks.push(d = { id: uid('d'), title, from, at: Date.now() });
      x.cards[uid('c')] = Object.assign({ d: d.id, f: String(c.f), b: String(c.b) }, c.g ? { g: c.g } : {}, c.topic ? { topic: c.topic } : {}); added++;
    });
    if (added) save(x); if (inbox) store.del('dq.cardinbox'); return added;
  }
  function openSet(ids, due) { set = { ids }; go('#/flashcards/topic/' + (due ? 'review' : 'practice')); }
  window.DQCards = { enter, openSet, view, click, keydown, saveQuestion, saveTerm, take, mark, statusOf, checkFor };
})();
