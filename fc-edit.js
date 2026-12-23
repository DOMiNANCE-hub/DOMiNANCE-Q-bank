/* DOMiNANCE Flashcards: writing and changing cards, saving questions as cards, and sharing. Loaded with cards.js.
   Drafts are kept in dq.fcdraft { new: draft, cardId: draft } while the student types. Formats and fields: docs/flashcards.md. */
(() => {
  'use strict';
  const C = window.DQCore, D = window.DQ, F = () => window.DQCards, { esc, nl, store, I, wrap, toast, go, seal, plural, nav } = D, S = () => D.state(), render = () => D.render();
  const kinds = ['fccreate', 'fcrename', 'fcprev', 'fcmean', 'fcdrop', 'fcq', 'fcshare', 'fcstudy'];
  const btn = (a, l, more, cls) => '<button class="btn' + (cls ? ' ' + cls : '') + '" data-a="' + a + '"' + Object.keys(more || {}).map(k => ' data-' + k + '="' + esc(more[k]) + '"').join('') + '>' + l + '</button>';
  const FORMATS = [['basic', 'Basic'], ['rev', 'Reverse'], ['cloze', 'Fill in the Blank'], ['occ', 'Picture']];
  let dr = null, key = 'new', restored = false; // the draft on screen

  /* ---------- drafts ---------- */
  let kt = 0; const drafts = () => store.get('dq.fcdraft', {}) || {};
  const text = h => C.plain(C.clean(h || ''));
  const started = d => !!(text(d.fh) || text(d.bh) || text(d.xh) || text(d.zh) || d.fi || d.bi || d.img || (d.o || []).some(Boolean));
  function keep() { clearTimeout(kt); kt = 0; if (!dr) return; const all = drafts(); if (changed()) { delete all[key]; all[key] = dr; Object.keys(all).slice(0, -6).forEach(k => delete all[k]); } else delete all[key]; if (!C.commit({ 'dq.fcdraft': all })) toast('There is no room left on this device to keep this draft.'); }
  const soon = () => { clearTimeout(kt); kt = setTimeout(keep, 350); };
  const drop = () => { clearTimeout(kt); kt = 0; const all = drafts(); delete all[key]; store.set('dq.fcdraft', all); };
  window.addEventListener('pagehide', () => { if (kt) keep(); });
  function blank(deck) { const last = store.get('dq.fclast', {}), own = C.own().decks, d = own.find(x => x.id === (deck || last.d)) || own.filter(x => !x.from || x.from === 'shared')[0]; return { fmt: last.fmt || 'basic', d: d ? d.id : '', nd: '', c: (d && d.c) || last.c || '', topic: (d && d.topic) || '', fh: '', bh: '', xh: '' }; }
  const html = (c, k) => c[k + 'h'] || esc(c[k] || '').replace(/\n/g, '<br>');
  // A saved card as a draft. Linked cards (both directions, the blanks of one text, the labels of one picture) are edited together.
  function open(id) {
    const x = C.own(), c = x.cards[id]; if (!c) return null; const mates = c.n ? Object.keys(x.cards).filter(k => x.cards[k].n === c.n) : [id], d = { ids: mates, d: c.d, nd: '', c: c.c || '', topic: c.topic || '', sec: c.sec, xh: html(c, 'x'), h: c.h || '', alt: (c.alt || []).join('\n'), exact: c.exact ? 1 : 0, ty: c.ty == null ? '' : c.ty };
    if (c.k === 'cloze') return Object.assign(d, { fmt: 'cloze', zh: c.zh, one: mates.length === 1 && c.p.length > 1 ? 1 : 0 });
    if (c.k === 'occ') { const n = x.notes[c.n] || { masks: [] }; return Object.assign(d, { fmt: 'occ', fh: html(c, 'f'), img: n.img, w: n.w, hh: n.h, mode: n.mode || 'all', masks: JSON.parse(JSON.stringify(n.masks)), lab: Object.fromEntries(mates.map(k => [x.cards[k].t, x.cards[k].b])), ask: mates.some(k => x.cards[k].ty) ? 1 : 0 }); }
    if (c.dir) { const f = mates.find(k => x.cards[k].dir === 'f') || id, r = mates.find(k => x.cards[k].dir === 'r'), a = x.cards[f], b = r && x.cards[r]; return Object.assign(d, { fmt: 'rev', fh: html(a, 'f'), bh: html(a, 'b'), xh: html(a, 'x'), rf: b ? html(b, 'f') : '', rb: b ? html(b, 'b') : '', own: 1, offF: a.off ? 1 : 0, offR: b ? (b.off ? 1 : 0) : 1, fi: a.fi || '', bi: a.bi || '' }); }
    const old = (c.q || c.o) && !c.x && !c.xh && String(c.b).includes('\n'); // an older saved question has its explanation under the answer
    return Object.assign(d, { fmt: 'basic', fh: html(c, 'f'), bh: old ? esc(c.b.split('\n')[0]) : html(c, 'b'), fi: c.fi || c.img || '', bi: c.bi || '' }, old ? { xh: esc(c.b.split('\n').slice(1).join('\n')).replace(/\n/g, '<br>') } : {}, c.o ? { o: c.o.slice(), a: c.a } : {});
  }

  /* ---------- the page ---------- */
  let topicsAt = {}, shared = null;
  async function ready(r, p) {
    await D.loadLinks().catch(() => {});
    if (p === 'shared') { shared = { token: r.mode }; if (window.DQShareAdapter) { try { shared.p = C.fromShare(await window.DQShareAdapter.get(r.mode)); } catch (e) { shared.err = 1; } } return; }
    const k = p === 'edit' ? r.mode : 'new'; if (dr && key === k) return; key = k; const was = drafts()[k];
    restored = !!was; dr = was || (p === 'edit' ? open(k) : blank(nav.ui().deck)); pickd = []; past = []; zoom = 1; if (was && p === 'new' && nav.ui().deck) dr.d = nav.ui().deck;
  }
  const topicList = ck => { const L = (S().links || {})[ck]; const of = L ? L.topics.map(s => [D.chapterTopic(ck, s), ((S().reading || {})[s] || {}).title || s]) : []; return of.filter((x, i) => of.findIndex(y => y[0] === x[0]) === i); };
  const courses = () => { const y = S().route.year; return D.classCourses(y).map(k => [k, F().courseName(k)]).filter(x => x[1]); };
  const sel = (k, l, on, none, label) => '<label class="fcsel">' + label + '<select data-fc="' + k + '">' + (none == null ? '' : '<option value="">' + none + '</option>') + l.map(([v, t]) => '<option value="' + esc(v) + '"' + (on === v ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select></label>';
  const BAR = [['b', '<b>B</b>', 'Bold'], ['i', '<i>I</i>', 'Italic'], ['mark', '<mark>H</mark>', 'Highlight'], ['ul', '•', 'Bullet list'], ['ol', '1.', 'Numbered list'], ['sup', 'x<sup>2</sup>', 'Superscript'], ['sub', 'x<sub>2</sub>', 'Subscript']];
  const rich = (k, label, ph, cls) => '<div class="fcf"><span class="lbl" id="l-' + k + '">' + label + '</span><div class="fced' + (cls ? ' ' + cls : '') + '" contenteditable="true" role="textbox" aria-multiline="true" aria-labelledby="l-' + k + '" data-fc="rich" data-k="' + k + '" data-ph="' + ph + '">' + C.clean(dr[k] || '') + '</div></div>';
  const picBtn = k => dr[k] ? '<div class="fcimg">' + F().pic(dr[k]) + '<button class="linkbtn" data-a="fcunpic" data-k="' + k + '">Remove picture</button></div>' : '<label class="fcaddpic">' + I.eye + '<span>Add a picture</span><input type="file" accept="image/*" data-fc="pic" data-k="' + k + '"></label>';
  const chk = (k, l, on, s) => '<label class="check"><input type="checkbox" data-fc="flag" data-k="' + k + '"' + (on ? ' checked' : '') + '> <span>' + l + (s ? '<small>' + s + '</small>' : '') + '</span></label>';
  function view(r, p) {
    if (p === 'shared') return viewShared(r); if (!dr) return wrap('<div class="reshead"><a class="iconbtn" data-a="back" href="#/flashcards" aria-label="Back">' + I.back + '</a><div><h1>Card</h1></div></div><p class="empty">This card is no longer here.</p>');
    const edit = p === 'edit', d = dr, own = C.own().decks, mcq = !!d.o;
    const deck = '<label class="fcsel">Deck<select data-fc="deck">' + own.map(x => '<option value="' + esc(x.id) + '"' + (d.d === x.id ? ' selected' : '') + '>' + esc(x.title) + '</option>').join('') + '<option value=""' + (d.d ? '' : ' selected') + '>New deck…</option></select></label>' + (d.d ? '' : '<label class="fcsel">Name of the new deck<input class="tin" data-fc="nd" maxlength="60" autocomplete="off" value="' + esc(d.nd || '') + '" placeholder="My cards"></label>');
    const body = d.fmt === 'cloze' ? rich('zh', 'Text', 'Write the full sentence, select the words to hide, then press Hide selection', 'tall') + '<div class="fcz">' + btn('fchide', 'Hide selection') + btn('fcshow', 'Show again') + '</div><div id="fczl">' + clozeList() + '</div>' + chk('one', 'Hide them all on one card', d.one, 'Otherwise every hidden phrase becomes its own card')
      : d.fmt === 'occ' ? occEditor() : mcq ? rich('fh', 'Question', 'Question') + '<div class="fcf"><span class="lbl">Choices. Mark the right one.</span>' + d.o.map((t, i) => '<div class="fcch"><input type="radio" name="right" data-fc="right" data-i="' + i + '"' + (i === d.a ? ' checked' : '') + ' aria-label="Choice ' + 'ABCDEFGH'[i] + ' is right"><input class="tin" data-fc="opt" data-i="' + i + '" value="' + esc(t) + '" aria-label="Choice ' + 'ABCDEFGH'[i] + '"></div>').join('') + '</div>'
      : rich('fh', d.fmt === 'rev' ? 'Side one' : 'Front', d.fmt === 'rev' ? 'For example a term' : 'A question or a term') + picBtn('fi') + rich('bh', d.fmt === 'rev' ? 'Side two' : 'Back', d.fmt === 'rev' ? 'For example its meaning' : 'The answer') + picBtn('bi') + (d.fmt === 'rev' ? revFields() : '');
    const typed = d.fmt === 'cloze' || (d.fmt === 'basic' && !mcq) || d.fmt === 'rev';
    return wrap('<div class="reshead fcehead"><button class="iconbtn" data-a="fceclose" aria-label="Close">' + I.x + '</button><div><h1>' + (edit ? 'Edit card' : 'New card') + '</h1></div>' + btn('fcsave', 'Save', {}, 'primary small') + '</div>' + (restored ? '<p class="banner soft fcrest">We kept what you were writing. <button class="linkbtn" data-a="fcstartover">' + (edit ? 'Undo these changes' : 'Start fresh') + '</button></p>' : '') +
      '<div class="fctwo2">' + deck + '</div>' + (edit ? '' : '<div class="chips scroll" role="group" aria-label="Kind of card">' + FORMATS.map(([v, t]) => '<button class="chip" data-a="fcfmt" data-v="' + v + '" aria-pressed="' + (d.fmt === v) + '">' + t + '</button>').join('') + '</div>') +
      (d.fmt === 'occ' ? body : '') + '<div class="fctools" role="toolbar" aria-label="Text style">' + BAR.map(([v, l, t]) => '<button data-a="fcstyle" data-v="' + v + '" aria-label="' + t + '" title="' + t + '">' + l + '</button>').join('') + '</div>' + (d.fmt === 'occ' ? d.img ? rich('fh', 'Prompt', 'Optional, for example: Name this vessel') + '<button class="linkbtn" data-a="fcunocc">Use another picture</button>' : '' : body) +
      '<details class="fcmore"' + (nav.ui().more ? ' open' : '') + '><summary data-a="fcmoreopen">More: explanation, course, marking' + I.chev + '</summary>' + rich('xh', 'Explanation', 'Optional') + '<div class="fctwo2">' + sel('course', courses(), d.c, 'No course', 'Course') + (topicList(d.c).length ? sel('topic', topicList(d.c), d.topic, 'No topic', 'Topic') : '') + '</div>' +
      (d.fmt === 'cloze' || d.fmt === 'basic' ? '<label class="fcsel">Hint while learning<input class="tin" data-fc="h" maxlength="200" value="' + esc(d.h || '') + '" placeholder="Never shown in a check"></label>' : '') + (typed ? '<label class="fcsel">Other answers to accept, one on each line<textarea class="fcta" rows="2" data-fc="alt">' + esc(d.alt || '') + '</textarea></label>' + sel('ty', [['0', 'I judge myself'], ['1', 'I type it and DOMiNANCE marks it']], String(d.ty === '' || d.ty == null ? '' : d.ty), 'Automatic: short answers are marked', 'Checking') + chk('exact', 'Spelling must be exact', d.exact, 'For names where spelling is examined') : '') + '</details>' +
      '<div class="fcgo">' + btn('fcpreview', 'Preview') + (edit ? '' : btn('fcsaveanother', 'Save &amp; Create Another')) + '</div>');
  }
  const swap = d => [d.rf || d.bh, d.rb || d.fh];
  function revFields() { const [f, b] = swap(dr); return '<section class="fcrev"><p class="lbl">Two linked cards. Each keeps its own schedule.</p>' + chk('onF', 'Side one, then side two', !dr.offF) + chk('onR', 'Side two, then side one', !dr.offR) + (dr.own ? (dr.rf || (dr.rf = f), dr.rb || (dr.rb = b), rich('rf', 'Reverse question', '') + rich('rb', 'Reverse answer', '')) + '<button class="linkbtn" data-a="fcrevauto">Use the two sides as they are</button>' : '<button class="linkbtn" data-a="fcrevown">Change the wording of the reverse card</button>') + '</section>'; }
  function clozeList() { const l = C.blanksOf(dr.zh || ''), by = {}; l.forEach(b => (by[b.n] = by[b.n] || []).push(b.t)); const n = Object.keys(by); return n.length ? '<p class="lbl">' + (dr.one ? '1 card' : plural(n.length, 'card')) + '</p><ul class="fczs">' + n.map(k => '<li>' + esc(by[k].join('; ')) + '</li>').join('') + '</ul>' : '<p class="empty">Nothing is hidden yet.</p>'; }

  /* ---------- pictures: made smaller, and stripped of where and when they were taken ---------- */
  async function takeImage(f) {
    if (!f || !/^image\//.test(f.type)) throw Error('type'); const b = await createImageBitmap(f, { imageOrientation: 'from-image' }), k = Math.min(1, 1600 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height); b.close(); const out = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .85)); if (!out) throw Error('blob'); const id = C.uid('p'); await F().file.put('img:' + id, out); return { id, w: c.width, h: c.height };
  }

  /* ---------- hiding parts of a picture. Every cover is kept as a share of the picture, so it stays on its label at any size ---------- */
  let tool = 'move', pickd = [], past = [], zoom = 1;
  const groups = () => [...new Set(dr.masks.map(m => m.g))];
  const shape = (m, i) => { const cls = 'mk' + (pickd.includes(i) ? ' on' : ''), n = groups().indexOf(m.g) + 1, at = m.p ? [m.p.reduce((s, p) => s + p[0], 0) / m.p.length, m.p.reduce((s, p) => s + p[1], 0) / m.p.length] : [m.r[0] + m.r[2] / 2, m.r[1] + m.r[3] / 2], H = 1000 * dr.hh / dr.w;
    return (m.p ? '<path class="' + cls + '" data-m="' + i + '" d="M' + m.p.map(p => (p[0] * 1000).toFixed(1) + ' ' + (p[1] * H).toFixed(1)).join('L') + 'Z"/>' : '<rect class="' + cls + '" data-m="' + i + '" x="' + m.r[0] * 1000 + '" y="' + m.r[1] * H + '" width="' + m.r[2] * 1000 + '" height="' + m.r[3] * H + '"/>') + '<text x="' + at[0] * 1000 + '" y="' + at[1] * H + '">' + n + '</text>' + (m.r && pickd.length === 1 && pickd[0] === i ? '<circle class="gr" data-h="' + i + '" cx="' + (m.r[0] + m.r[2]) * 1000 + '" cy="' + (m.r[1] + m.r[3]) * H + '" r="' + 16 / zoom + '"/>' : ''); };
  function occEditor() {
    const d = dr; if (!d.img) return '<div class="fcdrop"><p>Use a diagram or a photo you are allowed to keep. You will cover its labels, and each one becomes a card.</p><div class="fcgo"><label class="btn primary filebtn">Choose a picture<input type="file" accept="image/*" data-fc="occimg"></label><label class="btn filebtn">Take a photo<input type="file" accept="image/*" capture="environment" data-fc="occimg"></label></div></div>';
    d.masks = d.masks || []; d.lab = d.lab || {}; d.mode = d.mode || 'all'; const H = Math.round(1000 * d.hh / d.w);
    return '<div class="occtools" role="toolbar" aria-label="Covers">' + [['move', 'Move'], ['rect', 'Box'], ['free', 'Draw']].map(([v, t]) => '<button class="chip" data-a="fctool" data-v="' + v + '" aria-pressed="' + (tool === v) + '">' + t + '</button>').join('') + '<span class="sp"></span><button class="iconbtn" data-a="fczoomed" data-v="-1" aria-label="Zoom out"' + (zoom <= 1 ? ' disabled' : '') + '>−</button><button class="iconbtn" data-a="fczoomed" data-v="1" aria-label="Zoom in"' + (zoom >= 4 ? ' disabled' : '') + '>+</button></div>' +
      '<div class="occpad" data-noswipe><div class="occ ed t-' + tool + '" style="width:' + zoom * 100 + '%"><img data-img="' + esc(d.img) + '" width="' + d.w + '" height="' + d.hh + '" alt="Your picture" draggable="false"><svg id="occsvg" viewBox="0 0 1000 ' + H + '" preserveAspectRatio="none" tabindex="0" role="application" aria-label="Covers. Arrow keys move the chosen cover, Delete removes it.">' + d.masks.map(shape).join('') + '</svg></div></div>' +
      '<div class="fcz">' + btn('fcaddbox', 'Add a box') + '<button class="btn" data-a="fcgroup"' + (pickd.length > 1 ? '' : ' disabled') + '>Group</button><button class="btn" data-a="fcungroup"' + (pickd.some(i => d.masks.filter(m => m.g === d.masks[i].g).length > 1) ? '' : ' disabled') + '>Ungroup</button><button class="btn" data-a="fcdelmask"' + (pickd.length ? '' : ' disabled') + '>Remove</button><button class="btn" data-a="fcundomask"' + (past.length ? '' : ' disabled') + '>Undo</button></div>' +
      '<p class="empty">' + (tool === 'move' ? 'Tap a cover to choose it, drag to move it. Tap several to group them.' : tool === 'rect' ? 'Drag over a label to cover it.' : 'Draw around a label to cover it.') + '</p>' +
      (groups().length ? '<ol class="occlab">' + groups().map((g, i) => '<li><span class="tn">' + (i + 1) + '</span><input class="tin" data-fc="lab" data-g="' + g + '" value="' + esc(d.lab[g] || '') + '" placeholder="What is under it" aria-label="Answer for cover ' + (i + 1) + '" autocomplete="off"></li>').join('') + '</ol>' : '') +
      '<div class="field"><span class="lbl">On each card</span><div class="seg">' + [['all', 'Hide all labels'], ['one', 'Hide only one']].map(([v, t]) => '<button data-a="fcocc" data-v="' + v + '" aria-pressed="' + (d.mode === v) + '">' + t + '</button>').join('') + '</div></div>' + chk('ask', 'Type the answer and have it marked', d.ask, 'Works for labels of up to five words');
  }
  const mark = () => { past.push(JSON.stringify([dr.masks, dr.lab])); if (past.length > 30) past.shift(); };
  function redraw() { const s = document.getElementById('occsvg'); if (s) s.innerHTML = dr.masks.map(shape).join(''); }
  function thin(p) { const out = [p[0]]; p.forEach(q => { const l = out[out.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) > .008) out.push(q); }); return out.slice(0, 160); }
  function padEvents(svg) {
    let g = null; const at = e => { const b = svg.getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)), Math.min(1, Math.max(0, (e.clientY - b.top) / b.height))]; };
    svg.addEventListener('pointerdown', e => {
      if (!e.isPrimary || (e.button && e.button > 0)) return; const p = at(e), t = e.target, m = t.dataset && t.dataset.m, h = t.dataset && t.dataset.h; if (tool === 'move' && m == null && h == null) { if (pickd.length) { pickd = []; render(); } return; } // the empty picture scrolls
      e.preventDefault(); try { svg.setPointerCapture(e.pointerId); } catch (x) { } const before = JSON.stringify([dr.masks, dr.lab]);
      if (h != null) g = { k: 'size', i: +h, p, before }; else if (tool === 'move') { const i = +m; g = { k: 'move', i, p, before, was: JSON.stringify(dr.masks), all: pickd.includes(i) ? pickd.slice() : dr.masks.map((x, j) => j).filter(j => dr.masks[j].g === dr.masks[i].g) }; } else { const id = C.uid('t'); dr.masks.push(tool === 'rect' ? { g: id, r: [p[0], p[1], 0, 0] } : { g: id, p: [p] }); g = { k: tool, i: dr.masks.length - 1, p, before }; }
    });
    svg.addEventListener('pointermove', e => {
      if (!g) return; const p = at(e), m = dr.masks[g.i]; if (g.k === 'rect') m.r = [Math.min(p[0], g.p[0]), Math.min(p[1], g.p[1]), Math.abs(p[0] - g.p[0]), Math.abs(p[1] - g.p[1])]; else if (g.k === 'free') m.p.push(p); else if (g.k === 'size') { m.r[2] = Math.max(.015, p[0] - m.r[0]); m.r[3] = Math.max(.015, p[1] - m.r[1]); g.did = 1; }
      else { let dx = p[0] - g.p[0], dy = p[1] - g.p[1]; if (!g.did && Math.hypot(dx, dy) < .008) return; g.did = 1; const w = JSON.parse(g.was); g.all.forEach(j => { dr.masks[j] = shift(w[j], dx, dy); }); } redraw();
    });
    const up = () => {
      if (!g) return; const m = dr.masks[g.i], made = g.k === 'rect' || g.k === 'free'; if (g.k === 'free') m.p = thin(m.p);
      if (made && (g.k === 'rect' ? m.r[2] < .012 || m.r[3] < .012 : m.p.length < 4)) dr.masks.pop(); else { if (made || g.did) past.push(g.before); if (made) pickd = [g.i]; else if (g.k === 'move' && !g.did) { const mate = dr.masks.map((x, j) => j).filter(j => dr.masks[j].g === m.g); pickd = pickd.includes(g.i) ? pickd.filter(j => !mate.includes(j)) : pickd.concat(mate); } }
      g = null; soon(); const y = scrollY, pad = document.querySelector('.occpad'), l = pad && [pad.scrollLeft, pad.scrollTop]; render(); scrollTo(0, y); const n = document.querySelector('.occpad'); if (n && l) { n.scrollLeft = l[0]; n.scrollTop = l[1]; }
    };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    svg.addEventListener('keydown', e => { const k = { ArrowLeft: [-.01, 0], ArrowRight: [.01, 0], ArrowUp: [0, -.01], ArrowDown: [0, .01] }[e.key]; if (!pickd.length) return; if (k) { e.preventDefault(); mark(); pickd.forEach(i => { dr.masks[i] = shift(dr.masks[i], k[0], k[1]); }); redraw(); soon(); } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); click('fcdelmask', svg); } });
  }
  function shift(m, dx, dy) { const c = (v, lo, hi) => Math.min(hi, Math.max(lo, v)); if (m.r) return Object.assign({}, m, { r: [c(m.r[0] + dx, 0, 1 - m.r[2]), c(m.r[1] + dy, 0, 1 - m.r[3]), m.r[2], m.r[3]] }); const xs = m.p.map(p => p[0]), ys = m.p.map(p => p[1]); dx = c(dx, -Math.min(...xs), 1 - Math.max(...xs)); dy = c(dy, -Math.min(...ys), 1 - Math.max(...ys)); return Object.assign({}, m, { p: m.p.map(p => [p[0] + dx, p[1] + dy]) }); }

  /* ---------- text style ---------- */
  let lastRange = null; document.addEventListener('selectionchange', () => { const s = getSelection(); if (s.rangeCount) { const r = s.getRangeAt(0), n = r.startContainer, e = n.nodeType === 1 ? n : n.parentElement; if (e && e.closest && e.closest('.fced')) lastRange = r.cloneRange(); } });
  const field = () => { const n = lastRange && lastRange.commonAncestorContainer, e = n && (n.nodeType === 1 ? n : n.parentElement); return e && e.isConnected ? e.closest('.fced') : null; };
  function back() { const f = field(); if (!f) return null; f.focus({ preventScroll: true }); const s = getSelection(); s.removeAllRanges(); s.addRange(lastRange); return f; }
  function around(tag, attrs) { const r = lastRange, el = document.createElement(tag); Object.keys(attrs || {}).forEach(k => el.setAttribute(k, attrs[k])); el.appendChild(r.extractContents()); if (tag === 'span') el.querySelectorAll('span').forEach(x => x.replaceWith(...x.childNodes)); r.insertNode(el); const s = getSelection(), n = document.createRange(); n.selectNodeContents(el); s.removeAllRanges(); s.addRange(n); return el; }
  const inside = q => { const n = lastRange && lastRange.startContainer, e = n && (n.nodeType === 1 ? n : n.parentElement); return e && e.closest(q); };
  function style(v) { const f = back(); if (!f) { toast('Select some text first'); return; } document.execCommand('styleWithCSS', false, false); if (v === 'mark') { const m = inside('.fced mark'); if (m) m.replaceWith(...m.childNodes); else if (lastRange.collapsed) { toast('Select the words to highlight'); return; } else around('mark'); } else document.execCommand({ b: 'bold', i: 'italic', ul: 'insertUnorderedList', ol: 'insertOrderedList', sup: 'superscript', sub: 'subscript' }[v]); read(f); }
  const read = f => { dr[f.dataset.k] = C.clean(f.innerHTML); soon(); if (f.dataset.k === 'zh') { const l = document.getElementById('fczl'); if (l) l.innerHTML = clozeList(); } };
  document.addEventListener('paste', e => { const f = e.target.closest && e.target.closest('.fced'); if (!f) return; e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData.getData('text/plain') || '').slice(0, 8000)); });
  document.addEventListener('drop', e => { if (e.target.closest && e.target.closest('.fced')) e.preventDefault(); });
  function drawn() { const s = document.getElementById('occsvg'); if (s) padEvents(s); }

  /* ---------- saving ---------- */
  const put = (o, k, h) => { const c = C.clean(h); o[k] = C.plain(c); if (C.isRich(c)) o[k + 'h'] = c; else delete o[k + 'h']; };
  // Every card this draft makes: [{ key: which one of the linked cards, card }] or a sentence saying what is missing.
  function build(d) {
    const base = { d: d.d }, out = []; if (d.c) base.c = d.c; if (d.topic) { base.topic = d.topic; if (d.sec) base.sec = d.sec; } if (text(d.xh)) put(base, 'x', d.xh); const alt = (d.alt || '').split('\n').map(t => t.trim()).filter(Boolean).slice(0, 10), check = o => { if (alt.length) o.alt = alt; if (d.exact) o.exact = 1; if (d.ty !== '' && d.ty != null) o.ty = +d.ty; return o; };
    if (d.fmt === 'cloze') { const zh = C.clean(d.zh), ns = [...new Set(C.blanksOf(zh).filter(b => b.t).map(b => b.n))]; if (!text(zh)) return 'Write the text first.'; if (!ns.length) return 'Select the words to hide, then press Hide selection.'; (d.one ? [ns] : ns.map(n => [n])).forEach(p => { const o = check(Object.assign({}, base, { k: 'cloze', zh, p })); Object.assign(o, C.clozeFace(o)); if (d.h) o.h = d.h; out.push({ key: d.one ? 'all' : 'z' + p[0], card: o }); }); return out; }
    if (d.fmt === 'occ') { if (!d.img) return 'Choose a picture first.'; if (!(d.masks || []).length) return 'Cover at least one label.'; [...new Set(d.masks.map(m => m.g))].forEach(g => { const o = Object.assign({}, base, { k: 'occ', t: g, b: (d.lab[g] || '').trim() || 'Shown on the picture', ty: d.ask && (d.lab[g] || '').trim() ? 1 : 0 }); put(o, 'f', d.fh || 'Name this part'); if (!o.f) o.f = 'Name this part'; out.push({ key: g, card: o }); }); return out; }
    if (!text(d.fh) && !d.fi) return d.fmt === 'rev' ? 'Side one is empty.' : 'The front is empty.';
    const o = Object.assign({}, base); put(o, 'f', d.fh); if (!o.f) o.f = 'What does this show?'; if (d.fi) o.fi = d.fi;
    if (d.o) { if (d.o.some(t => !t.trim())) return 'One of the choices is empty.'; o.o = d.o.map(t => t.trim()); o.a = d.a; o.b = o.o[d.a]; if (d.h) o.h = d.h; return [{ key: 'one', card: o }]; }
    if (!text(d.bh) && !d.bi) return d.fmt === 'rev' ? 'Side two is empty.' : 'The back is empty.'; put(o, 'b', d.bh); if (!o.b) o.b = 'Shown on the picture'; if (d.bi) o.bi = d.bi; if (d.h && d.fmt === 'basic') o.h = d.h; check(o);
    if (d.fmt !== 'rev') return [{ key: 'one', card: o }]; if (d.offF && d.offR) return 'Turn on at least one direction.';
    const r = Object.assign({}, base, { dir: 'r' }), [f, b] = d.own ? swap(d) : [d.bh, d.fh]; put(r, 'f', f); put(r, 'b', b); if (!r.f) r.f = 'What is this?'; if (!r.b) r.b = 'Shown on the picture'; if (d.bi) r.fi = d.bi; if (d.fi) r.bi = d.fi; if (d.ty !== '' && d.ty != null) r.ty = +d.ty; if (d.exact) r.exact = 1; o.dir = 'f'; if (d.offF) o.off = 1; if (d.offR) r.off = 1; return [{ key: 'f', card: o }, { key: 'r', card: r }];
  }
  const keyOf = c => c.k === 'cloze' ? c.p.length > 1 ? 'all' : 'z' + c.p[0] : c.k === 'occ' ? c.t : c.dir || 'one';
  // What a student has to know. Style, notes, course, pictures' size and spacing are not part of it.
  const meaning = (c, n) => JSON.stringify([c.f, c.b.split('\n')[0], c.o || 0, c.o ? c.a : 0, c.fi || c.img || '', c.bi || '', n ? n.img : '']);
  function plan() {
    const list = build(dr); if (typeof list === 'string') return { err: list }; if (!dr.d && !(dr.nd || '').trim() && C.own().decks.some(d => d.title === 'My cards')) dr.d = C.own().decks.find(d => d.title === 'My cards').id;
    const x = C.own(), old = (dr.ids || []).filter(id => x.cards[id]), have = Object.fromEntries(old.map(id => [keyOf(x.cards[id]), id])), rec = C.recs(), hit = []; if (old.length === 1 && list.length === 1) have[list[0].key] = old[0]; // one card stays that card, also when its blank was renumbered or a reverse is added
    if (have.one && list.some(l => l.key === 'f')) { have.f = have.one; } list.forEach(l => { l.id = have[l.key]; const was = l.id && x.cards[l.id]; if (was && rec[l.id] && meaning(was, was.k === 'occ' && x.notes[was.n]) !== meaning(l.card, l.card.k === 'occ' && { img: dr.img })) hit.push(l.id); });
    return { list, hit, gone: old.filter(id => !list.some(l => l.id === id)) };
  }
  function save(again, restart) {
    const p = plan(); if (p.err) { toast(p.err); return; } if ((p.hit.length || p.gone.length) && restart == null) { S().sheet = { kind: 'fcmean', hit: p.hit.length, gone: p.gone.length, again }; render(); return; }
    const x = C.load(), rec = C.read(C.K.rec, {}), meta = C.read(C.K.meta, {}); let deck = x.decks.find(d => d.id === dr.d); if (!deck) { deck = { id: C.uid('d'), title: (dr.nd || '').trim() || 'My cards', at: Date.now() }; if (dr.c) deck.c = dr.c; x.decks.push(deck); }
    const old = dr.ids && x.cards[dr.ids[0]], many = p.list.length > 1 || dr.fmt === 'occ' || dr.fmt === 'cloze', note = many ? (old && old.n) || C.uid('n') : old && old.n; if (dr.fmt === 'occ') x.notes[note] = { img: dr.img, w: dr.w, h: dr.hh, mode: dr.mode, masks: dr.masks };
    const ids = p.list.map(l => { const was = l.id && x.cards[l.id], id = l.id || C.uid('c'), c = Object.assign({}, l.card, { d: deck.id, at: was ? was.at || 0 : Date.now() }); if (note) c.n = note; const from = was || old || dr.from; if (from) ['q', 'g', 'src', 'seq', 'checks'].forEach(k => { if (from[k] != null && (was || dr.from)) c[k] = from[k]; }); if ((was && (was.q || was.g || was.src || was.edited)) || dr.from) { if (!was || was.edited || meaning(was) !== meaning(c)) c.edited = 1; } x.cards[id] = c; return id; });
    p.gone.forEach(id => { delete x.cards[id]; delete rec[id]; delete meta[id]; }); if (restart) p.hit.forEach(id => delete rec[id]);
    if (!C.commit({ [C.K.cards]: x, [C.K.rec]: rec, [C.K.meta]: meta, [C.K.undo]: null })) { toast('There is no room left on this device, so the card was not saved. Your draft is still here.'); return; }
    refresh(ids.concat(p.gone)); store.set('dq.fclast', { d: deck.id, fmt: dr.o ? 'basic' : dr.fmt, c: dr.c }); drop(); F().tidy(); const n = p.list.length, was = !!dr.ids; S().sheet = null; dr = null;
    toast(was ? 'Saved' : (n > 1 ? n + ' cards' : 'Card') + ' saved to ' + deck.title); if (again) { key = 'new'; restored = false; dr = blank(deck.id); pickd = []; past = []; render(); scrollTo(0, 0); const f = document.querySelector('.fced'); if (f) f.focus({ preventScroll: true }); } else nav.back('#/flashcards/' + deck.id);
  }
  // A session may be showing the card that has just changed.
  function refresh(ids) { const x = C.mine(); if (!x || !x.cur || x.cur.done || !ids.includes(x.cur.id)) return; if (!C.card(x.cur.id)) C.skip(x, x.cur.id); else C.again(x); }

  /* ---------- a question as a card ---------- */
  const PARTS = /\b(all|none|both|neither|two|any) of (the|these|those) (above|options|statements|following|answers)|\babove\b|^(a|b|c|d|e)( and | & |, ?)(a|b|c|d|e)\b/i, LEAN = /\bwhich (one )?of (the )?(following|these)|\bof the following|\bthe following (is|are|statements?)|\bexcept\b|\bnot\b|\bfalse\b|\bincorrect\b|\bleast\b|\btrue (about|of|regarding|concerning)\b|\bcorrect (statement|option|about)|\bstatements?\b|\boptions?\b|\blisted\b|\bpair(ed|ing)?\b/i;
  // Recall works only when the question still makes sense with its choices taken away.
  const alone = q => { const a = q.opts.find(o => o.k === q.ans); return !!a && !LEAN.test(q.stem) && !PARTS.test(a.t) && !q.opts.some(o => PARTS.test(o.t)) && a.t.split(/\s+/).length <= 14; };
  const whyOf = q => q.remember ? (q.remember + '\n' + q.why).replace(/\*/g, '') : C.plain(String(q.why || (q.notes || {})[q.ans] || '').replace(/</g, '&lt;'));
  const savedFrom = id => { const x = C.own().cards; return Object.keys(x).filter(k => x[k].q === id || x[k].src === 'q:' + id); };
  // Words the student had selected in the explanation go straight to that choice. The app remembers them, since the tap on the button clears them.
  // A card has one right answer, so a choice that means the same is left out.
  function fromQuestion(q, a) { const opts = q.opts.filter(o => !(q.also || []).includes(o.k)), p = S().picked, one = t => t.replace(/\s+/g, ' ').trim(), picked = p && Date.now() - p.at < 6e4 && one(whyOf(q)).includes(one(p.t)) && one(p.t).length > 2 ? p.t.trim() : ''; S().picked = null; F().openSheet({ kind: 'fcq', q: { id: q.id, stem: q.stem, o: opts.map(o => o.t), a: opts.findIndex(o => o.k === q.ans), why: whyOf(q), alone: alone(q), topic: q.topic }, c: a.courseKey, ct: a.courseTitle, picked, as: picked ? 'exp' : '' }); }
  function questionSheet(sh, panel) {
    const q = sh.q, had = savedFrom(q.id); if (had.length && !sh.more && !sh.as) return panel('Already in your flashcards', '<div class="tiles">' + had.map(id => { const c = C.card(id); return '<button class="tile" data-a="fcqview" data-id="' + esc(id) + '">' + seal('cards', 'violet') + '<span class="txt"><b>View Flashcard</b><small>' + esc((c.o ? 'Multiple choice · ' : '') + F().deckTitle(c.d)) + '</small></span>' + I.chev + '</button>'; }).join('') + '</div>' + btn('fcqmore', 'Make a different card from it', {}, 'wide'));
    if (!sh.as) return panel('Create Flashcard', '<div class="tiles">' + tile('mcq', 'list', 'Save as MCQ', 'Same question, same choices') + tile('recall', 'cards', 'Convert to Recall', q.alone ? 'Question in front, answer behind' : 'This question needs its choices to make sense', !q.alone) + tile('exp', 'spark', 'Create from Explanation', q.why ? 'Use the part you want to remember' : 'This question has no explanation', !q.why) + '</div>');
    if (!sh.f) { sh.f = sh.as === 'exp' ? ' ' : q.stem; sh.b = sh.as === 'exp' ? sh.picked || q.why : q.o[q.a]; sh.x = sh.as === 'exp' ? '' : q.why; const own = C.own().decks, d = own.find(x => x.from === sh.ct); sh.d = d ? d.id : 'q'; }
    const own = C.own().decks, area = (k, l, rows, ph) => '<label class="fcsel">' + l + '<textarea class="fcta" rows="' + rows + '" data-fc="qf" data-k="' + k + '" placeholder="' + (ph || '') + '">' + esc(String(sh[k]).trim()) + '</textarea></label>';
    return panel(({ mcq: 'Save as MCQ', recall: 'Convert to Recall', exp: 'Create from Explanation' })[sh.as], area('f', sh.as === 'exp' ? 'Your question' : 'Question', 3, 'What should this make you recall?') + (sh.as === 'mcq' ? '<ol class="fcqo">' + q.o.map((t, i) => '<li' + (i === q.a ? ' class="ok"' : '') + '>' + esc(t) + (i === q.a ? I.check : '') + '</li>').join('') + '</ol>' : area('b', sh.as === 'exp' ? 'Answer. Keep only the part you need.' : 'Answer', sh.as === 'exp' ? 5 : 2)) + (sh.as === 'exp' ? '' : area('x', 'Explanation', 3, 'Optional')) +
      '<label class="fcsel">Deck<select data-fc="qf" data-k="d">' + (own.some(d => d.from === sh.ct) ? '' : '<option value="q"' + (sh.d === 'q' ? ' selected' : '') + '>' + esc(sh.ct) + ' questions</option>') + own.map(d => '<option value="' + esc(d.id) + '"' + (sh.d === d.id ? ' selected' : '') + '>' + esc(d.title) + '</option>').join('') + '</select></label>' + (sh.err ? '<p class="inline-err" role="alert">' + esc(sh.err) + '</p>' : '') + '<div class="acts"><button class="btn" data-a="fcqback">Back</button>' + btn('fcqsave', 'Save card', {}, 'primary') + '</div>');
  }
  const tile = (v, icon, t, s, off) => '<button class="tile" data-a="fcqas" data-v="' + v + '"' + (off ? ' disabled' : '') + '>' + seal(icon, 'violet') + '<span class="txt"><b>' + t + '</b><small>' + s + '</small></span>' + I.chev + '</button>';
  function saveQ(sh) {
    const q = sh.q, f = sh.f.trim(), b = sh.as === 'mcq' ? q.o[q.a] : sh.b.trim(); if (!f || !b) { sh.err = f ? 'The answer is empty.' : 'Write the question for this card.'; render(); return; }
    const x = C.load(); let d = x.decks.find(y => y.id === sh.d); if (!d) { d = x.decks.find(y => y.from === sh.ct); if (!d) x.decks.push(d = { id: C.uid('d'), title: (sh.ct + ' questions').slice(0, 60), from: sh.ct, c: sh.c, at: Date.now() }); }
    const c = { d: d.id, f, b, q: q.id, c: sh.c, at: Date.now() }, t = readingOf(sh.c, q.topic); if (t) c.topic = t; if (sh.x && sh.x.trim()) c.x = sh.x.trim(); if (sh.as === 'mcq') { c.o = q.o; c.a = q.a; } if (sh.as === 'exp' || f !== q.stem.trim() || b !== q.o[q.a] || (sh.x || '').trim() !== q.why) c.edited = 1; x.cards[C.uid('c')] = c;
    if (!C.commit({ [C.K.cards]: x })) { sh.err = 'There is no room left on this device.'; render(); return; } F().shut(); toast('Saved to ' + d.title); document.querySelectorAll('[data-a="savecard"][data-id="' + CSS.escape(q.id) + '"]').forEach(e => { e.setAttribute('aria-pressed', 'true'); e.innerHTML = I.cards + 'In your flashcards'; });
  }
  const readingOf = (ck, topic) => (topic && D.breakdownOf(ck, topic)) || '';

  /* ---------- sharing ----------
     A link needs a server to keep the copy. window.DQShareAdapter = { put(payload) → token, get(token) → payload } is that server's place;
     without it nothing is sent and the page says so. */
  function shareSheet(sh, panel) {
    const p = C.toShare(sh.id, store.get('dq.name', '')), on = window.DQShareAdapter; if (!p) return ''; const link = sh.token && location.origin + location.pathname + '#/flashcards/shared/' + sh.token;
    if (link) return panel('Your link is ready', '<p>Anyone with this link can see the deck and save their own copy.</p><input class="tin" readonly value="' + esc(link) + '" aria-label="Link"><div class="acts-col"><a class="btn primary" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(p.title + ' on DOMiNANCE: ' + link) + '">Share on WhatsApp</a>' + btn('fccopylink', 'Copy link', { k: link }) + '</div>');
    return panel('Share “' + esc(p.title) + '”', '<ul class="fcsum"><li><span>Cards to share</span><b>' + p.n + '</b></li>' + (p.left ? '<li><span>Left out</span><b>' + p.left + '</b></li>' : '') + '<li><span>Your name on it</span><b>' + esc(p.by || 'Not set') + '</b></li></ul>' + (p.left ? '<p>Cards with pictures and DOMiNANCE cards kept in this deck cannot be shared.</p>' : '') + '<p>Your progress, bookmarks and private notes are never included.</p>' + (on ? (sh.err ? '<p class="inline-err" role="alert">' + esc(sh.err) + '</p>' : '') + '<button class="btn primary wide" data-a="fcsharego"' + (sh.busy || !p.n ? ' disabled' : '') + '>' + (sh.busy ? 'Making the link…' : 'Create link') + '</button>' : '<p class="banner soft">Sharing is not open yet. A link needs the DOMiNANCE server, which is still being set up. Nothing has been sent.</p><button class="btn wide" disabled>Create link</button>'));
  }
  function viewShared(r) {
    const s = shared || {}, p = s.p, head = t => '<div class="reshead"><a class="iconbtn" data-a="back" href="#/flashcards" aria-label="Back">' + I.back + '</a><div><h1>' + t + '</h1></div></div>', had = C.own().decks.find(d => d.share === r.mode);
    if (!p) return wrap(head('Shared deck') + '<section class="soonbox">' + seal('cards', 'gold') + '<h2>' + (window.DQShareAdapter ? 'This deck could not be opened' : 'Shared decks are not open yet') + '</h2><p>' + (window.DQShareAdapter ? 'The link may be wrong, or the deck was removed.' : 'Opening a link needs the DOMiNANCE server, which is still being set up.') + '</p></section>');
    return wrap(head(esc(p.title)) + '<p class="lead">' + esc([p.by && 'Made by ' + p.by, p.course, p.topic].filter(Boolean).join(' · ')) + '</p><p class="banner soft"><span class="ctag">Community-created</span> A student made these cards. DOMiNANCE has not checked them.</p><section class="fcoffer"><div class="oh"><div><b>' + plural(p.cards.length, 'card') + '</b><small>A look at the first ' + Math.min(5, p.cards.length) + '</small></div></div><ul class="fcprev">' + p.cards.slice(0, 5).map(c => '<li><details><summary>' + esc(c.f) + I.chev + '</summary><div>' + (c.bh ? C.clean(c.bh) : nl(c.b)) + '</div></details></li>').join('') + '</ul>' + (had ? '<a class="btn primary wide" href="#/flashcards/' + esc(had.id) + '">Open Deck</a>' : btn('fcsaveshared', 'Save to My Decks', {}, 'primary wide')) + '</section><p class="empty">You get your own copy. Changing it does not change theirs.</p>');
  }

  /* ---------- sheets and actions ---------- */
  function sheet(sh, panel) {
    if (sh.kind === 'fcq') return questionSheet(sh, panel); if (sh.kind === 'fcshare') return shareSheet(sh, panel);
    if (sh.kind === 'fccreate') return panel('Create', '<div class="tiles"><button class="tile" data-a="fcnewcard">' + seal('cards', 'violet') + '<span class="txt"><b>New card</b><small>Write it, or cover the labels of a picture</small></span>' + I.chev + '</button><button class="tile" data-a="fcrename" data-id="">' + seal('folder', 'gold') + '<span class="txt"><b>New deck</b><small>Give it a name first</small></span>' + I.chev + '</button></div>');
    if (sh.kind === 'fcstudy') { const s = { decks: sh.ids }, row = (v, icon, t, n, w) => '<button class="tile" data-a="fcstudygo" data-v="' + v + '"' + (n ? '' : ' disabled') + '>' + seal(icon, 'violet') + '<span class="txt"><b>' + t + '</b><small>' + (n ? n + w : 'Nothing here now') + '</small></span>' + I.chev + '</button>'; return panel('Study ' + plural(sh.ids.length, 'deck'), '<div class="tiles">' + row('review', 'refresh', 'Smart Review', C.dueCount(s), ' due') + row('learn', 'spark', 'Learn New Cards', C.freshCount(s), ' new') + row('free', 'cards', 'Free Practice', C.scopeIds(s).length, ' cards') + '</div>'); }
    if (sh.kind === 'fcrename') { const d = C.own().decks.find(x => x.id === sh.id) || {}; if (sh.c == null) { sh.c = d.c || ''; sh.topic = d.topic || ''; sh.t = d.title || ''; } return panel(sh.id ? 'Deck details' : 'New deck', '<label class="fcsel">Name<input id="fcdn" class="tin" data-fc="dn" maxlength="60" autocomplete="off" value="' + esc(sh.t) + '"></label>' + sel('dcourse', courses(), sh.c, 'No course', 'Course') + (topicList(sh.c).length ? sel('dtopic', topicList(sh.c), sh.topic, 'No topic', 'Topic') : '') + '<div class="acts"><button class="btn" data-a="closesheet">Cancel</button>' + btn('fcrenamego', 'Save', { id: sh.id || '' }, 'primary') + '</div>'); }
    if (sh.kind === 'fcprev') { const list = build(dr); if (typeof list === 'string') return panel('Preview', '<p>' + esc(list) + '</p>'); const i = Math.min(sh.i || 0, list.length - 1), c = list[i].card; if (c.k === 'occ') c.n = '~'; return panel('Preview', (list.length > 1 ? '<div class="fcnavs"><button class="btn icon" data-a="fcprevmove" data-v="-1" aria-label="Previous"' + (i ? '' : ' disabled') + '>' + I.arrowL + '</button><span role="status">Card ' + (i + 1) + ' of ' + list.length + (c.off ? ', turned off' : '') + '</span><button class="btn icon" data-a="fcprevmove" data-v="1" aria-label="Next"' + (i < list.length - 1 ? '' : ' disabled') + '>' + I.arrowR + '</button></div>' : '') + '<p class="lbl">Front</p><div class="fcpv">' + F().front(c, dr) + (c.o ? '<ol class="fcqo">' + c.o.map(t => '<li>' + esc(t) + '</li>').join('') + '</ol>' : '') + '</div><p class="lbl">Back</p><div class="fcpv">' + F().back(c, dr) + (F().why(c) ? '<div class="fcwhy">' + F().why(c) + '</div>' : '') + '</div>'); }
    if (sh.kind === 'fcmean') return panel(sh.hit ? 'Has the meaning of this card changed?' : 'Remove ' + plural(sh.gone, 'card') + '?', (sh.hit ? '<p>If it now asks for something different, start learning it again.</p>' : '') + (sh.gone ? '<p>' + plural(sh.gone, 'card') + ' you took out will be deleted with ' + (sh.gone === 1 ? 'its' : 'their') + ' progress.</p>' : '') + '<div class="acts-col">' + (sh.hit ? btn('fcmeango', 'Keep Progress', { v: '' }, 'primary') + btn('fcmeango', 'Restart Learning', { v: 1 }) : btn('fcmeango', 'Save', { v: '' }, 'primary')) + '</div>');
    if (sh.kind === 'fcdrop') return panel('Leave this card?', '<p>What you wrote is kept as a draft on this device.</p><div class="acts-col">' + btn('fckeep', 'Keep the draft', {}, 'primary') + btn('fcthrow', 'Throw it away', {}, 'danger') + '</div>'); return '';
  }
  const changed = () => dr && started(dr) && (key === 'new' || JSON.stringify(dr) !== JSON.stringify(open(key)));
  const leave = () => { dr = null; S().sheet = null; nav.back('#/flashcards'); };
  function hold() { if (S().sheet) { S().sheet = null; render(); return true; } if (dr) { if (changed()) keep(); else drop(); if (changed()) toast('Kept as a draft'); dr = null; } return false; }
  function click(act, el, e) {
    const sh = S().sheet, v = el.dataset.v, id = el.dataset.id, u = nav.ui();
    switch (act) {
      case 'fcnew': nav.sheet({ kind: 'fccreate' }); return true;
      case 'fcnewcard': toNew(id); return true;
      case 'fcedit': if (S().sheet && nav.entry().sheet !== S().sheet) S().sheet = null; go('#/flashcards/edit/' + id); return true;
      case 'fccopy': { const c = C.card(id); key = 'new'; dr = null; const d = Object.assign(blank(''), { fmt: c.k === 'cloze' ? 'cloze' : 'basic', fh: html(c, 'f'), bh: html(c, 'b'), xh: html(c, 'x'), zh: c.zh || '', from: { src: 'c:' + id } }, c.o ? { o: c.o.slice(), a: c.a } : {}); store.set('dq.fcdraft', Object.assign(drafts(), { new: d })); S().sheet = nav.entry().sheet || null; go('#/flashcards/new'); return true; }
      case 'fcrename': F().openSheet({ kind: 'fcrename', id }); return true;
      case 'fcrenamego': { const x = C.load(), t = document.getElementById('fcdn').value.trim(); if (!t) { toast('Give the deck a name'); return true; } let d = x.decks.find(y => y.id === id), made = !d; if (!d) x.decks.push(d = { id: C.uid('d'), title: t, at: Date.now() }); d.title = t; ['c', 'topic'].forEach(k => { if (sh[k]) d[k] = sh[k]; else delete d[k]; }); d.topicTitle = d.topic ? (topicList(d.c).find(y => y[0] === d.topic) || [])[1] : ''; d.courseTitle = d.c ? F().courseName(d.c) : ''; if (!C.commit({ [C.K.cards]: x })) toast('There is no room left on this device.'); else { toast('Saved'); if (made) go('#/flashcards/' + d.id); else F().shut(); } return true; }
      case 'fcshare': F().openSheet({ kind: 'fcshare', id }); return true;
      case 'fcsharego': (async () => { sh.busy = 1; sh.err = ''; render(); try { sh.token = String(await window.DQShareAdapter.put(C.toShare(sh.id, store.get('dq.name', '')))); if (!/^[\w-]{4,80}$/.test(sh.token)) { sh.token = ''; throw Error('token'); } } catch (x) { sh.err = 'The link could not be made. Nothing was shared.'; } sh.busy = 0; render(); })(); return true;
      case 'fccopylink': navigator.clipboard.writeText(el.dataset.k).then(() => toast('Link copied'), () => toast('Press and hold the link to copy it')); return true;
      case 'fcsaveshared': { const d = C.saveShared(shared.p, S().route.mode); if (d) { toast('Saved to My Decks'); nav.swap('#/flashcards/' + d); } else toast('There is no room left on this device.'); return true; }
      case 'fcstudygo': F().openSheet({ kind: 'fcstart', mode: v, sel: sh.ids, order: v === 'learn' ? 'deck' : 'mixed' }); return true;
      case 'fcqas': sh.as = v; sh.f = ''; render(); return true;
      case 'fcqback': sh.as = ''; sh.f = ''; sh.err = ''; sh.more = 1; render(); return true;
      case 'fcqmore': sh.more = 1; render(); return true;
      case 'fcqsave': saveQ(sh); return true;
      case 'fcqview': F().openSheet({ kind: 'fcqone', id }); return true;
      case 'fceclose': { if (changed()) { keep(); S().sheet = { kind: 'fcdrop' }; render(); } else { drop(); leave(); } return true; }
      case 'fckeep': keep(); leave(); return true;
      case 'fcthrow': drop(); F().tidy(); leave(); return true;
      case 'fcstartover': drop(); restored = false; dr = key === 'new' ? blank(u.deck) : open(key); render(); return true;
      case 'fcfmt': if (dr.fmt !== v) { if (v === 'cloze' && !text(dr.zh)) dr.zh = dr.fh; dr.fmt = v; tool = 'rect'; keep(); render(); } return true;
      case 'fcmoreopen': u.more = !u.more; return true;
      case 'fcstyle': style(v); return true;
      case 'fchide': { const f = back(); if (!f || f.dataset.k !== 'zh' || lastRange.collapsed || !lastRange.toString().trim()) { toast('Select the words to hide first'); return true; } if (inside('span[data-c]')) { toast('That is already hidden'); return true; } const n = Math.max(0, ...C.blanksOf(dr.zh || '').map(b => b.n)) + 1; if (n > 40) { toast('That is a lot of blanks. Split this text into two cards.'); return true; } around('span', { 'data-c': n }); read(f); return true; }
      case 'fcshow': { back(); const s = inside('span[data-c]'); if (!s) { toast('Tap a hidden phrase first'); return true; } const f = s.closest('.fced'); s.replaceWith(...s.childNodes); read(f); return true; }
      case 'fcrevown': dr.own = 1; [dr.rf, dr.rb] = [dr.bh, dr.fh]; keep(); render(); return true;
      case 'fcrevauto': dr.own = 0; dr.rf = dr.rb = ''; keep(); render(); return true;
      case 'fcunpic': dr[el.dataset.k] = ''; keep(); render(); return true;
      case 'fcpreview': S().sheet = { kind: 'fcprev', i: 0 }; render(); return true;
      case 'fcprevmove': sh.i = Math.max(0, (sh.i || 0) + +v); render(); return true;
      case 'fcsave': save(false); return true; case 'fcsaveanother': save(true); return true;
      case 'fcmeango': save(sh.again, v ? 1 : 0); return true;
      case 'fctool': tool = v; render(); return true;
      case 'fczoomed': zoom = Math.max(1, Math.min(4, zoom + +v)); render(); return true;
      case 'fcocc': dr.mode = v; keep(); render(); return true;
      case 'fcaddbox': { mark(); const n = dr.masks.length % 6; dr.masks.push({ g: C.uid('t'), r: [.3 + n * .04, .3 + n * .04, .2, .1] }); pickd = [dr.masks.length - 1]; tool = 'move'; keep(); render(); const s = document.getElementById('occsvg'); if (s) s.focus({ preventScroll: true }); return true; }
      case 'fcgroup': { mark(); const g = dr.masks[pickd[0]].g, lab = pickd.map(i => dr.lab[dr.masks[i].g]).find(Boolean); pickd.forEach(i => { if (dr.masks[i].g !== g) delete dr.lab[dr.masks[i].g]; dr.masks[i].g = g; }); if (lab) dr.lab[g] = lab; keep(); render(); return true; }
      case 'fcungroup': { mark(); const seen = {}; pickd.forEach(i => { const m = dr.masks[i]; if (seen[m.g]) m.g = C.uid('t'); else seen[m.g] = 1; }); keep(); render(); return true; }
      case 'fcdelmask': mark(); dr.masks = dr.masks.filter((m, i) => !pickd.includes(i)); Object.keys(dr.lab).forEach(g => { if (!dr.masks.some(m => m.g === g)) delete dr.lab[g]; }); pickd = []; keep(); render(); return true;
      case 'fcundomask': if (past.length) { [dr.masks, dr.lab] = JSON.parse(past.pop()); pickd = []; keep(); render(); } return true;
      case 'fcunocc': mark(); dr.img = ''; dr.masks = []; dr.lab = {}; pickd = []; past = []; render(); return true;
    } return false;
  }
  function toNew(deck) { dr = null; key = ''; const same = nav.entry(); if (S().sheet && same.sheet !== S().sheet) S().sheet = null; if (deck) store.set('dq.fclast', Object.assign(store.get('dq.fclast', {}), { d: deck })); go('#/flashcards/new'); if (deck) nav.ui().deck = deck; }
  function input(t, k) {
    const sh = S().sheet, v = t.value;
    if (k === 'rich') { read(t); return true; }
    if (k === 'qf') { sh[t.dataset.k] = v; return true; }
    if (k === 'dn') { sh.t = v; return true; } if (k === 'dcourse') { sh.c = v; sh.topic = ''; render(); return true; } if (k === 'dtopic') { sh.topic = v; return true; }
    if (!dr) return false;
    if (k === 'nd' || k === 'alt' || k === 'h' || k === 'ty') { dr[k] = v; soon(); return true; }
    if (k === 'deck') { dr.d = v; keep(); render(); if (!v) { const n = document.querySelector('[data-fc="nd"]'); if (n) n.focus(); } return true; }
    if (k === 'course') { dr.c = v; dr.topic = ''; keep(); render(); return true; } if (k === 'topic') { dr.topic = v; dr.sec = ''; keep(); return true; }
    if (k === 'flag') { const f = t.dataset.k; if (f === 'onF') dr.offF = t.checked ? 0 : 1; else if (f === 'onR') dr.offR = t.checked ? 0 : 1; else dr[f] = t.checked ? 1 : 0; keep(); if (f === 'one') document.getElementById('fczl').innerHTML = clozeList(); return true; }
    if (k === 'opt') { dr.o[+t.dataset.i] = v; soon(); return true; } if (k === 'right') { dr.a = +t.dataset.i; keep(); return true; }
    if (k === 'lab') { dr.lab[t.dataset.g] = v; soon(); return true; }
    if (k === 'pic' || k === 'occimg') { const f = t.files && t.files[0], d = dr; if (f) takeImage(f).then(x => { if (dr !== d) return; if (k === 'pic') d[t.dataset.k] = x.id; else { Object.assign(d, { img: x.id, w: x.w, hh: x.h, masks: [], lab: {} }); tool = 'rect'; } keep(); render(); }, () => toast('That picture could not be used. Try a JPG or PNG.')); return true; }
    return false;
  }
  window.DQEdit = { kinds, ready, view, drawn, sheet, click, input, hold, fromQuestion, savedFrom, alone };
})();
