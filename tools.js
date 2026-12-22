/* DOMiNANCE reading tools: glossary definitions, highlights, private notes, copying and making a flashcard.
 * One file with no other dependency, shared by the Breakdowns reader and the app's summary reader (copy it, do not
 * edit the copy). It brings its own styles and uses the page's colour variables. Call it after every render:
 *
 *   const tools = DOMMarks.attach(textElement, {
 *     kind: 'chapter' | 'summary', id: 'cardiac-cycle',
 *     scope: element,        // optional: a larger element whose terms also open (the reader's question sheet)
 *     terms: id => ({t: title, d: definition, x: do not confuse with, href, label, related: [{id, t}]}),
 *     card: c => true,       // saves {g, f, b, topic, deck, at}; return false when that card already exists
 *     toast: text => {}      // optional
 *   });
 *   tools.list()             // saved highlights and notes in reading order
 *   tools.openList()         // the "Notes and highlights" panel
 *
 * Leave out `terms` or `card` and that action is not offered. Terms are <span data-term="id">.
 * Highlights and notes stay on this device in dom-marks = {"chapter/cardiac-cycle": [{i, s, q, p, t, at}]}:
 * id, section heading id, the marked words, the words just before them, the note, time. They are found again by those
 * words, so a small edit elsewhere in the chapter does not move them. A mark whose words are gone stays in the list. */
(() => {
  'use strict';
  const KEY = 'dom-marks', LONGEST = 1200, BEFORE = 32;
  // Text that belongs to a picture, a formula, a control or a question is not marked.
  const SKIP = 'svg,math,figure,button,input,select,textarea,script,style,.check-block,.teaching-widget,.equation-block,.sec-num,[data-nomark]';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const load = () => { try { const x = JSON.parse(localStorage.getItem(KEY)); return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; } catch { return {}; } };
  const store = x => { try { localStorage.setItem(KEY, JSON.stringify(x)); return true; } catch { return false; } };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const contexts = new Set();
  const contextOf = node => {
    const el = node && (node.nodeType === 1 ? node : node.parentElement);
    if (!el) return null;
    let wide = null;
    for (const c of contexts) {
      if (!c.root.isConnected) { contexts.delete(c); continue; }
      if (c.root.contains(el)) return c;
      if (c.opt.scope?.contains(el)) wide = c;
    }
    return wide;
  };

  // ---------- styles ----------
  const css = document.createElement('style');
  css.textContent = `
.dm-bar,.dm-dialog,.glossary-popup{--dm-line:var(--edge2,var(--line));--dm-fill:var(--primary,var(--fill));--dm-on:var(--on-primary,#fff);--dm-link:var(--accent,var(--blue))}
.glossary-trigger{cursor:help;text-decoration:underline dotted;text-decoration-color:var(--muted);text-decoration-thickness:1.5px;text-underline-offset:.22em;-webkit-tap-highlight-color:transparent}
.glossary-trigger:focus-visible{outline:2px solid var(--dm-link,var(--blue,currentColor));outline-offset:3px;border-radius:2px}
.dm-mark{background:color-mix(in srgb,#f6c453 46%,transparent);color:inherit;border-radius:3px;cursor:pointer;-webkit-box-decoration-break:clone;box-decoration-break:clone}
[data-theme="dark"] .dm-mark{background:color-mix(in srgb,#f6c453 30%,transparent)}
.dm-mark .dm-mark{background:none}.dm-mark.has-note{border-bottom:2px solid var(--gold,#b7791f)}
.dm-mark:focus-visible{outline:2px solid currentColor;outline-offset:2px}
.dm-bar{position:fixed;z-index:62;display:flex;gap:2px;padding:5px;border-radius:16px;border:1px solid var(--dm-line);background:var(--sheet);color:var(--text);box-shadow:0 12px 34px rgba(8,18,36,.28)}
.dm-bar[hidden]{display:none}
.dm-bar button{display:grid;justify-items:center;gap:2px;min-width:64px;min-height:48px;padding:6px 8px;border:0;border-radius:12px;background:none;color:inherit;font-weight:600;font-size:12px;line-height:1.2;font-family:inherit}
.dm-bar button:hover,.dm-bar button:focus-visible{background:color-mix(in srgb,var(--dm-fill) 12%,transparent)}
.dm-bar svg{width:20px;height:20px}
.dm-bar.is-low{left:10px!important;right:10px;top:auto!important;bottom:max(13px,env(safe-area-inset-bottom));max-width:460px;margin:0 auto;justify-content:space-around}
.dm-dialog{width:min(480px,100vw);max-width:none;max-height:min(80vh,640px);margin:auto;padding:18px;overflow:auto;overscroll-behavior:contain;border:1px solid var(--dm-line);border-radius:20px;background:var(--sheet);color:var(--text);font-size:15px;line-height:1.5}
.dm-dialog::backdrop{background:rgba(8,18,36,.45)}
.dm-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 10px}.dm-head h2{margin:0;font-size:18px;line-height:1.3;letter-spacing:-.02em}
.dm-x{flex:none;width:44px;height:44px;margin:-6px -8px -6px 0;border:0;border-radius:12px;background:none;color:var(--muted);font-size:22px;line-height:1}
.dm-quote{margin:0 0 12px;padding:8px 12px;border-left:3px solid var(--gold,#e0a92a);color:var(--muted);font-size:14px;max-height:30vh;overflow:auto}
.dm-dialog label{display:block;margin:0 0 5px;font-size:13px;font-weight:700;color:var(--muted)}
.dm-dialog textarea{display:block;width:100%;margin:0 0 12px;padding:10px 12px;border:1px solid var(--muted);border-radius:12px;background:var(--bg,var(--sheet));color:var(--text);font-weight:400;font-size:16px;line-height:1.5;font-family:inherit;resize:vertical}
.dm-acts{display:flex;flex-wrap:wrap;gap:8px}
.dm-btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:8px 16px;border:1px solid var(--dm-line);border-radius:12px;background:none;color:var(--text);font-weight:600;font-size:14.5px;line-height:1.3;font-family:inherit;text-decoration:none}
.dm-btn.is-main{background:var(--dm-fill);border-color:var(--dm-fill);color:var(--dm-on)}
.dm-note{margin:0 0 12px;color:var(--muted);font-size:13px}
.dm-list{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.dm-list button{display:grid;gap:4px;width:100%;padding:12px 14px;border:1px solid var(--dm-line);border-radius:14px;background:none;color:var(--text);font-weight:400;font-size:14.5px;line-height:1.45;font-family:inherit;text-align:left}
.dm-list q{color:var(--muted);quotes:none;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.glossary-popup{position:fixed;z-index:1010;width:min(320px,calc(100vw - 20px));max-height:min(64vh,420px);overflow-y:auto;overflow-wrap:anywhere;padding:14px 16px;background:var(--sheet);color:var(--text);border:1px solid var(--dm-line);border-radius:14px;box-shadow:0 14px 45px rgba(15,35,75,.22);font-size:14px;line-height:1.55}
.glossary-popup[hidden]{display:none!important}.glossary-popup:focus{outline:none}
.gl-title{display:block;font-size:15px;margin-bottom:4px}.gl-def{display:block}
.gl-confuse{display:block;margin-top:8px;padding-top:8px;border-top:1px solid var(--dm-line);color:var(--muted)}.gl-confuse b{color:var(--text)}
.gl-related{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.gl-related b{flex-basis:100%;font-size:12.5px;color:var(--muted)}
.gl-related button{min-height:36px;padding:4px 12px;border:1px solid var(--dm-line);border-radius:999px;background:none;color:var(--text);font-weight:600;font-size:13px;line-height:1.3;font-family:inherit}
.gl-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.gl-acts .dm-btn{flex:1 1 auto;font-size:13.5px}
.gl-close{display:none}
@media(max-width:560px){
 .dm-dialog{width:100vw;margin:auto 0 0;border-radius:20px 20px 0 0;padding-bottom:calc(18px + env(safe-area-inset-bottom))}
 .glossary-popup.is-sheet{left:0!important;right:0;top:auto!important;bottom:0;width:100%;max-height:72vh;border-radius:20px 20px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom));font-size:15px;box-shadow:0 -10px 40px rgba(15,35,75,.28)}
 .is-sheet .gl-title{font-size:17px;padding-right:44px}.is-sheet .gl-related button{min-height:44px}
 .is-sheet .gl-close{display:block;position:absolute;top:8px;right:8px;width:44px;height:44px;border:0;background:none;color:var(--muted);font-size:24px;line-height:1}
}`;
  document.head.append(css);

  let toastTimer;
  function say(ctx, text) {
    if (ctx?.opt.toast) { ctx.opt.toast(text); return; }
    let el = document.querySelector('.dm-toast');
    if (!el) {
      el = document.createElement('div'); el.className = 'dm-toast'; el.setAttribute('role', 'status');
      el.style.cssText = 'position:fixed;z-index:70;left:50%;transform:translateX(-50%);bottom:calc(92px + env(safe-area-inset-bottom));max-width:calc(100vw - 32px);padding:12px 18px;border-radius:14px;background:#11265c;color:#fff;font-size:14px;font-weight:600';
      document.body.append(el);
    }
    el.textContent = text; el.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
  }

  // ---------- finding text ----------
  // The readable text as one string, with where each piece of it sits and where each section starts.
  function textMap(root) {
    const nodes = [], starts = {'': 0};
    let all = '';
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: n => n.nodeType === 1 && n.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    });
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (n.nodeType === 1) { if (n.matches('h2[id]')) starts[n.id] = all.length; continue; }
      nodes.push({n, at: all.length}); all += n.data;
    }
    return {nodes, starts, all};
  }
  function sectionAt(map, at) {
    let id = '', best = -1;
    for (const [k, v] of Object.entries(map.starts)) if (v <= at && v > best) { id = k; best = v; }
    return id;
  }
  function find(map, m) {
    const hit = from => {
      let first = -1;
      for (let i = map.all.indexOf(m.q, from); i >= 0; i = map.all.indexOf(m.q, i + 1)) {
        if (first < 0) first = i;
        if (!m.p || map.all.slice(0, i).endsWith(m.p)) return {i, sure: true};
      }
      return {i: first, sure: false};
    };
    const near = hit(map.starts[m.s] || 0);
    if (near.sure || !(map.starts[m.s] > 0)) return near.i;
    const any = hit(0);   // the words moved to an earlier section
    return any.sure ? any.i : near.i;
  }
  function wrap(root, map, from, to, make) {
    for (const {n, at} of map.nodes) {
      const a = Math.max(0, from - at), b = Math.min(n.data.length, to - at);
      if (a >= b || !n.data.slice(a, b).trim()) continue;
      let part = n;
      if (b < part.data.length) part.splitText(b);
      if (a > 0) part = part.splitText(a);
      const el = make(); part.replaceWith(el); el.append(part);
    }
  }
  function unwrap(root, id) {
    root.querySelectorAll(`.dm-mark[data-mark="${id}"]`).forEach(el => { const up = el.parentNode; el.replaceWith(...el.childNodes); up.normalize(); });
  }
  function draw(ctx, m) {
    const map = textMap(ctx.root), i = find(map, m);
    if (i < 0) return -1;
    let first = true;
    wrap(ctx.root, map, i, i + m.q.length, () => {
      const el = document.createElement('mark');
      el.className = 'dm-mark' + (m.t ? ' has-note' : ''); el.dataset.mark = m.i;
      if (first) { el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', (m.t ? 'Your note on: ' : 'Highlighted: ') + m.q.slice(0, 80)); first = false; }
      return el;
    });
    return i;
  }
  const saved = ctx => load()[ctx.key] || [];
  function change(ctx, fn) {
    const all = load(), list = fn((all[ctx.key] || []).slice());
    if (list.length) all[ctx.key] = list; else delete all[ctx.key];
    if (store(all)) return true;
    say(ctx, 'This could not be saved. The device’s storage is full or switched off.');
    return false;
  }

  // ---------- the bar over selected text ----------
  const pic = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const PIC = {mark: pic('<path d="m9 15-4 4H3v-2l4-4M8 12l8-8 5 5-8 8zM12 20h9"/>'), note: pic('<path d="M4 4h16v11l-5 5H4zM15 20v-5h5M8 9h8M8 13h4"/>'),
    copy: pic('<path d="M9 9h11v11H9zM5 15H4V4h11v1"/>'), card: pic('<path d="M3 7l13-4 4 13-13 4Z M9 20l11 1 1-12"/>')};
  const bar = document.createElement('div');
  bar.className = 'dm-bar'; bar.hidden = true; bar.dataset.noswipe = '';
  bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Selected text');
  let picked = null;   // {ctx, s, q, p} for the text now selected
  function readSelection() {
    const sel = getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    const range = sel.getRangeAt(0), ctx = contextOf(range.startContainer);
    if (!ctx || !ctx.root.contains(range.startContainer) || !range.intersectsNode(ctx.root)) return null;
    const map = textMap(ctx.root);
    let from = -1, to = -1;
    for (const {n, at} of map.nodes) {
      if (!range.intersectsNode(n)) continue;
      const a = n === range.startContainer ? range.startOffset : 0, b = n === range.endContainer ? range.endOffset : n.data.length;
      if (b <= a) continue;
      if (from < 0) from = at + a;
      to = at + b;
    }
    if (from < 0) return null;
    while (from < to && /\s/.test(map.all[from])) from++;
    while (to > from && /\s/.test(map.all[to - 1])) to--;
    if (to - from < 2) return null;
    return {ctx, s: sectionAt(map, from), q: map.all.slice(from, to), p: map.all.slice(Math.max(0, from - BEFORE), from), rect: range.getBoundingClientRect()};
  }
  const touch = () => matchMedia('(pointer: coarse)').matches;
  function showBar() {
    if (dialog?.open) return;
    picked = readSelection();
    if (!picked) { bar.hidden = true; return; }
    if (!bar.isConnected) document.body.append(bar);
    bar.innerHTML = [['mark', 'Highlight'], ['note', 'Note'], ['copy', 'Copy'], ...(picked.ctx.opt.card ? [['card', 'Make card']] : [])]
      .map(([a, l]) => `<button type="button" data-dm="${a}">${PIC[a]}<span>${l}</span></button>`).join('');
    bar.hidden = false;
    // On touch screens the phone's own copy menu sits beside the words, so this bar stays at the bottom.
    bar.classList.toggle('is-low', touch());
    if (!touch()) {
      const r = picked.rect, b = bar.getBoundingClientRect();
      bar.style.left = Math.max(10, Math.min(innerWidth - b.width - 10, r.left + r.width / 2 - b.width / 2)) + 'px';
      bar.style.top = Math.min(innerHeight - b.height - 10, r.top - b.height - 10 > 70 ? r.top - b.height - 10 : Math.max(70, r.bottom + 10)) + 'px';
    } else { bar.style.left = ''; bar.style.top = ''; }
  }
  let settle, dragging = false;
  const later = () => { clearTimeout(settle); settle = setTimeout(() => { if (!dragging) showBar(); }, 180); };
  document.addEventListener('selectionchange', () => { const s = getSelection(); if (!s || s.isCollapsed) { if (!bar.contains(document.activeElement)) bar.hidden = true; clearTimeout(settle); } else later(); });
  document.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && !bar.contains(e.target)) dragging = true; });
  document.addEventListener('pointerup', () => { if (dragging) { dragging = false; later(); } });
  window.addEventListener('scroll', () => { if (!bar.hidden && !touch()) bar.hidden = true; }, {passive: true});
  bar.addEventListener('pointerdown', e => e.preventDefault());   // keep the words selected
  bar.addEventListener('keydown', e => { if (e.key === 'Escape') { bar.hidden = true; getSelection()?.removeAllRanges(); } });
  function endSelection() { bar.hidden = true; getSelection()?.removeAllRanges(); }
  const tooLong = p => { if (p.q.length <= LONGEST) return false; say(p.ctx, 'Choose a shorter passage.'); return true; };
  function add(p, note) {
    const same = saved(p.ctx).find(m => m.q === p.q && m.p === p.p && m.s === p.s);
    const m = same ? {...same, t: note || same.t} : {i: uid(), s: p.s, q: p.q, p: p.p, t: note || '', at: Date.now()};
    if (!change(p.ctx, list => same ? list.map(x => x.i === m.i ? m : x) : list.concat(m))) return;
    unwrap(p.ctx.root, m.i); draw(p.ctx, m);
  }
  bar.addEventListener('click', e => {
    const act = e.target.closest('[data-dm]')?.dataset.dm, p = picked;
    if (!act || !p) return;
    if (act === 'copy') { copy(p.ctx, p.q); endSelection(); return; }
    if (tooLong(p)) return;
    endSelection();
    if (act === 'mark') { add(p); say(p.ctx, 'Highlighted'); }
    else if (act === 'note') noteDialog(p.ctx, p);
    else cardDialog(p.ctx, p.q);
  });
  async function copy(ctx, text) {
    try { await navigator.clipboard.writeText(text); say(ctx, 'Copied'); }
    catch {
      const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch { /* not available */ }
      t.remove(); say(ctx, ok ? 'Copied' : 'Copying is not available here.');
    }
  }

  // ---------- panels ----------
  let dialog = null;
  function panel(title, html, ready) {
    if (!dialog) {
      dialog = document.createElement('dialog'); dialog.className = 'dm-dialog'; dialog.dataset.noswipe = ''; dialog.setAttribute('aria-labelledby', 'dm-title');
      dialog.addEventListener('click', e => {
        if (e.target.closest('[data-dm-close]')) dialog.close();
        else if (e.target === dialog) { const r = dialog.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close(); }
      });
      dialog.addEventListener('keydown', e => e.stopPropagation());   // the page's own shortcuts wait
    }
    if (!dialog.isConnected) document.body.append(dialog);
    dialog.innerHTML = `<div class="dm-head"><h2 id="dm-title">${title}</h2><button type="button" class="dm-x" data-dm-close aria-label="Close">×</button></div>${html}`;
    if (!dialog.open) dialog.showModal();
    ready?.(dialog);
  }
  const quote = q => `<p class="dm-quote">${esc(q)}</p>`;
  // p: a selection, or a saved mark (it has an id)
  function noteDialog(ctx, p) {
    const old = p.i ? p : null;
    panel(old?.t ? 'Your note' : old ? 'Highlight' : 'Add a note', quote(p.q) + `<label for="dm-text">${old && !old.t ? 'Add a note' : 'Note'}</label><textarea id="dm-text" rows="4" maxlength="4000">${esc(old?.t || '')}</textarea><p class="dm-note">Only you can see this. It stays on this device.</p><div class="dm-acts"><button type="button" class="dm-btn is-main" data-do="save">Save</button>` +
      (old && ctx.opt.card ? '<button type="button" class="dm-btn" data-do="card">Make card</button>' : '') + (old ? `<button type="button" class="dm-btn" data-do="remove">${old.t ? 'Delete note and highlight' : 'Remove highlight'}</button>` : '') + '</div>', d => {
      const box = d.querySelector('#dm-text');
      if (!old || old.t) box.focus();
      d.querySelector('[data-do="save"]').addEventListener('click', () => {
        const text = box.value.trim();
        if (old) { const m = {...old, t: text}; if (change(ctx, l => l.map(x => x.i === m.i ? m : x))) { unwrap(ctx.root, m.i); draw(ctx, m); } } else add(p, text);
        d.close(); say(ctx, text ? 'Note saved' : 'Highlighted');
      });
      d.querySelector('[data-do="card"]')?.addEventListener('click', () => cardDialog(ctx, p.q));
      d.querySelector('[data-do="remove"]')?.addEventListener('click', () => { if (change(ctx, l => l.filter(x => x.i !== old.i))) unwrap(ctx.root, old.i); d.close(); });
    });
  }
  function cardDialog(ctx, text) {
    panel('Make a flashcard', `<label for="dm-f">Front</label><textarea id="dm-f" rows="2" maxlength="600" placeholder="A question or a term"></textarea><label for="dm-b">Back</label><textarea id="dm-b" rows="4" maxlength="1200">${esc(text.trim())}</textarea><p class="dm-note" role="alert"></p><div class="dm-acts"><button type="button" class="dm-btn is-main" data-do="save">Save card</button><button type="button" class="dm-btn" data-dm-close>Cancel</button></div>`, d => {
      const f = d.querySelector('#dm-f'), b = d.querySelector('#dm-b'); f.focus();
      d.querySelector('[data-do="save"]').addEventListener('click', () => {
        const front = f.value.trim(), back = b.value.trim();
        if (!front || !back) { d.querySelector('[role="alert"]').textContent = 'Fill in both sides.'; (front ? b : f).focus(); return; }
        const ok = ctx.opt.card({g: 'r-' + uid(), f: front, b: back, topic: ctx.opt.id, deck: 'From reading', at: Date.now()});
        d.close(); say(ctx, ok === false ? 'Already in your flashcards' : 'Saved to your flashcards, in From reading');
      });
    });
  }
  function reading(ctx) {
    const map = textMap(ctx.root);
    return saved(ctx).map(m => ({...m, where: find(map, m)})).sort((a, b) => (a.where < 0) - (b.where < 0) || a.where - b.where);
  }
  function openList(ctx) {
    const all = reading(ctx);
    panel('Notes and highlights', all.length ? `<ol class="dm-list">${all.map(m => `<li><button type="button" data-go="${esc(m.i)}">${m.t ? `<span>${esc(m.t)}</span>` : ''}<q>${esc(m.q)}</q>${m.where < 0 ? '<small>These words are no longer in the text.</small>' : ''}</button></li>`).join('')}</ol>`
      : '<p class="dm-note">Select any words while you read to highlight them, write a note or make a flashcard.</p>', d => {
      d.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
        const m = all.find(x => x.i === b.dataset.go);
        if (m.where < 0) { noteDialog(ctx, m); return; }
        d.close(); show(ctx, m);
      }));
    });
  }
  function show(ctx, m) {
    const el = ctx.root.querySelector(`.dm-mark[data-mark="${m.i}"]`);
    if (!el) return;
    ctx.opt.reveal?.(el);
    el.scrollIntoView({block: 'center', behavior: 'instant'});
    el.focus({preventScroll: true});
  }
  function openMark(el) {
    const ctx = contextOf(el), m = ctx && saved(ctx).find(x => x.i === el.dataset.mark);
    if (m) noteDialog(ctx, m);
  }
  document.addEventListener('click', e => {
    const el = e.target.closest?.('.dm-mark');
    if (!el || e.defaultPrevented || e.target.closest('a,.glossary-trigger') || !getSelection()?.isCollapsed) return;
    openMark(el);
  });
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.dm-mark')) { e.preventDefault(); openMark(e.target); } });

  // ---------- glossary ----------
  // Hover or keyboard focus previews a definition; a click or tap pins it, as a sheet on phones.
  const popup = document.createElement('div');
  popup.id = 'dom-glossary-popup'; popup.className = 'glossary-popup'; popup.tabIndex = -1; popup.hidden = true; popup.dataset.noswipe = '';
  popup.setAttribute('role', 'dialog'); popup.setAttribute('aria-modal', 'false');
  document.body.append(popup);
  let active = null, pinned = false, restoring = false, quiet = null;   // quiet: dismissed with Escape while the pointer is still on it
  const phone = () => matchMedia('(max-width: 560px)').matches;
  const trigger = e => { const t = e.target.closest?.('.glossary-trigger'); return t && contextOf(t) ? t : null; };
  function place(t) {
    if (!t || popup.classList.contains('is-sheet')) return;
    // A term that wraps has one box per line: sit above its first line, or below its last.
    const rects = t.getClientRects(), first = rects[0] || t.getBoundingClientRect(), last = rects[rects.length - 1] || first, p = popup.getBoundingClientRect();
    const above = first.top - p.height - 10, r = above >= 8 ? first : last;
    popup.style.left = Math.max(10, Math.min(innerWidth - p.width - 10, r.left + r.width / 2 - p.width / 2)) + 'px';
    popup.style.top = Math.max(8, above >= 8 ? above : Math.min(innerHeight - p.height - 8, last.bottom + 10)) + 'px';
  }
  function hide(focus) {
    const t = active;
    if (t) { t.removeAttribute('aria-describedby'); t.setAttribute('aria-expanded', 'false'); }
    popup.hidden = true; popup.classList.remove('is-sheet'); active = null; pinned = false;
    if (focus && t?.isConnected) { restoring = true; t.focus({preventScroll: true}); restoring = false; }
  }
  function define(t, stick, id = t.dataset.term) {
    const ctx = contextOf(t), e = ctx?.opt.terms?.(id, t);
    if (!e) return;
    if (active && active !== t) { active.removeAttribute('aria-describedby'); active.setAttribute('aria-expanded', 'false'); }
    active = t; pinned = stick;
    popup.innerHTML = `<strong class="gl-title" id="dom-glossary-title">${esc(e.t)}</strong><span class="gl-def">${esc(e.d)}</span>` +
      (e.x ? `<span class="gl-confuse"><b>Don't confuse with: </b>${esc(e.x)}</span>` : '') +
      (stick && e.related?.length ? `<div class="gl-related"><b>Related terms</b>${e.related.map(r => `<button type="button" data-rel="${esc(r.id)}">${esc(r.t)}</button>`).join('')}</div>` : '') +
      (stick && (e.href || ctx.opt.card) ? `<div class="gl-acts">${e.href ? `<a class="dm-btn is-main gl-learn" href="${esc(e.href)}">Learn it fully${e.label ? ' → ' + esc(e.label) : ''}</a>` : ''}${ctx.opt.card ? '<button type="button" class="dm-btn gl-save">Save to flashcards</button>' : ''}</div>` : '') +
      '<button type="button" class="gl-close" aria-label="Close definition">×</button>';
    popup.setAttribute('aria-labelledby', 'dom-glossary-title');
    popup.querySelector('.gl-learn')?.addEventListener('click', () => hide());
    popup.querySelector('.gl-close').addEventListener('click', () => hide(true));
    popup.querySelectorAll('[data-rel]').forEach(b => b.addEventListener('click', () => define(t, true, b.dataset.rel)));
    popup.querySelector('.gl-save')?.addEventListener('click', () => { const ok = ctx.opt.card({g: id, f: e.t, b: e.d, topic: ctx.opt.id, deck: 'Glossary terms', at: Date.now()}); say(ctx, ok === false ? 'Already in your flashcards' : 'Saved to your flashcards, in Glossary terms'); });
    popup.classList.toggle('is-sheet', stick && phone());
    popup.hidden = false;
    t.setAttribute('aria-describedby', popup.id); t.setAttribute('aria-expanded', 'true');
    place(t);
    if (stick) { popup.focus({preventScroll: true}); ctx.opt.opened?.(id); }
  }
  function markTerms(ctx) {
    if (!ctx.opt.terms) return;
    (ctx.opt.scope || ctx.root).querySelectorAll('[data-term]:not(.glossary-trigger)').forEach(s => {
      if (!ctx.opt.terms(s.dataset.term, s)) return;
      s.classList.add('glossary-trigger'); s.dataset.glossary = s.dataset.term; s.tabIndex = 0;
      s.setAttribute('role', 'button'); s.setAttribute('aria-label', s.textContent + ', show glossary definition');
      s.setAttribute('aria-expanded', 'false'); s.setAttribute('aria-haspopup', 'dialog');
    });
    if (active && !active.isConnected) hide();
  }
  document.addEventListener('pointerover', e => { if (e.pointerType === 'touch') return; const t = trigger(e); if (t && !pinned && t !== quiet) define(t, false); });
  document.addEventListener('pointerout', e => { if (quiet && !quiet.contains(e.relatedTarget)) quiet = null; if (pinned || !active || e.pointerType === 'touch' || !active.contains(e.target)) return; if (!active.contains(e.relatedTarget) && !popup.contains(e.relatedTarget)) hide(); });
  popup.addEventListener('pointerleave', e => { if (!pinned && e.pointerType !== 'touch' && !active?.contains(e.relatedTarget)) hide(); });
  document.addEventListener('focusin', e => { const t = trigger(e); if (t && t === e.target && !pinned && !restoring) define(t, false); });
  document.addEventListener('focusout', e => { if (active && active === e.target && !pinned && !popup.contains(e.relatedTarget)) hide(); });
  document.addEventListener('click', e => { const t = trigger(e); if (!t || !getSelection()?.isCollapsed) return; e.preventDefault(); if (active === t && pinned) hide(); else define(t, true); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && active) { quiet = active; hide(popup.contains(document.activeElement)); return; }
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const t = trigger(e); if (!t) return;
    e.preventDefault(); if (active === t && pinned) hide(); else define(t, true);
  });
  document.addEventListener('pointerdown', e => { if (pinned && active && !active.contains(e.target) && !popup.contains(e.target)) hide(); });
  window.addEventListener('scroll', () => place(active), {passive: true});
  window.addEventListener('resize', () => place(active), {passive: true});

  function attach(root, opt) {
    for (const c of contexts) if (c.root === root || !c.root.isConnected) contexts.delete(c);
    const ctx = {root, opt, key: opt.kind + '/' + opt.id};
    contexts.add(ctx);
    root.querySelectorAll('.dm-mark').forEach(el => { const up = el.parentNode; el.replaceWith(...el.childNodes); up.normalize(); });
    markTerms(ctx);
    saved(ctx).forEach(m => draw(ctx, m));
    return {list: () => reading(ctx), openList: () => openList(ctx)};
  }
  window.DOMMarks = {attach, saved: (kind, id) => load()[kind + '/' + id] || [], close: () => { hide(); bar.hidden = true; if (dialog?.open) dialog.close(); }};
})();
