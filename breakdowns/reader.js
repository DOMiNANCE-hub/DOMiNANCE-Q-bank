/* DOMiNANCE Breakdowns — the chapter reader.
 * Header (Back, title, bookmark, Aa, more), numbered contents, reading options, Deep Dives, the reading tools and
 * what is offered at the end of a chapter. place.js remembers the position; tools.js has highlights, notes and terms.
 * Runs after each render (the 'dom:rendered' event). */
(() => {
  'use strict';
  const main = document.getElementById('main'), root = document.documentElement, topbar = document.querySelector('.topbar');
  const Shell = window.DOMShell, Place = window.DOMPlace, {icons, inApp} = Shell;
  const topics = window.DOMINANCE_TOPICS || [], subjects = window.DOM_SUBJECTS || [];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, String(v)); return true; } catch { return false; } };
  const json = k => { try { return JSON.parse(get(k)); } catch { return null; } };
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || root.dataset.motion === 'reduce';
  let article = null, slug = '', topic = null, subject = null, tools = null, headings = [], activeId = '';

  // ---------- reading options ----------
  const OPTIONS = {   // name: [saved as, default, choices]
    scale: ['dom-reader-scale', Shell.appTextSize(), ['90', '100', '110', '120']],   // starts from the app's text size
    space: ['dom-reader-space', 'standard', ['compact', 'standard', 'relaxed']],
    font: ['dom-reader-font', 'sans', ['sans', 'serif']],
    width: ['dom-reader-width', 'comfortable', ['comfortable', 'wide']]
  };
  const chosen = {};
  for (const [name, [key, normal, list]] of Object.entries(OPTIONS)) { const v = get(key); chosen[name] = list.includes(v) ? v : normal; }
  const applyOptions = () => { root.dataset.readerScale = chosen.scale; root.dataset.readerSpace = chosen.space; root.dataset.readerFont = chosen.font; root.dataset.readerWidth = chosen.width; };
  applyOptions();
  const button = (cls, label, html) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'small-icon ' + cls; b.setAttribute('aria-label', label); b.innerHTML = html; b.hidden = true; return b; };
  const markBtn = button('reader-mark', 'Bookmark this chapter', icons.mark), toggle = button('reader-toggle', 'Reading options', 'Aa'), moreBtn = button('reader-more', 'More options', icons.more);
  toggle.setAttribute('aria-expanded', 'false'); toggle.setAttribute('aria-controls', 'reader-panel');
  moreBtn.setAttribute('aria-haspopup', 'dialog');
  document.querySelector('.top-actions').prepend(markBtn, toggle, moreBtn);
  const choices = (name, label, list) => `<div class="rp-row rp-${name}"><span class="rp-label" id="rp-${name}">${label}</span><div class="seg" role="group" aria-labelledby="rp-${name}">${list.map(([v, t]) => `<button type="button" data-reader-${name}="${v}">${t}</button>`).join('')}</div></div>`;
  const panel = document.createElement('div');
  panel.className = 'reader-panel'; panel.id = 'reader-panel'; panel.hidden = true;
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Reading options');
  panel.innerHTML = '<div class="rp-row"><label class="rp-label" for="reader-size">Text size</label><div class="rp-size"><span aria-hidden="true">A</span><input type="range" id="reader-size" min="90" max="120" step="10"><span aria-hidden="true">A</span></div></div>' +
    choices('font', 'Letters', [['sans', 'Sans-serif'], ['serif', 'Serif']]) +
    choices('space', 'Line spacing', [['compact', 'Compact'], ['standard', 'Standard'], ['relaxed', 'Relaxed']]) +
    choices('bg', 'Background', [['app', inApp ? 'Follow app' : 'Default'], ['paper', 'Paper'], ['sepia', 'Sepia'], ['night', 'Night']]) +
    choices('deep', 'Deep Dives', [['core', 'Start closed'], ['deep', 'Start open']]) +
    choices('width', 'Line width', [['comfortable', 'Comfortable'], ['wide', 'Wide']]);
  document.body.append(panel);
  const size = panel.querySelector('#reader-size');
  function press() {
    const now = {...chosen, bg: Shell.background() || 'app', deep: root.dataset.depth};
    for (const key of Object.keys(now)) panel.querySelectorAll(`[data-reader-${key}]`).forEach(b => b.setAttribute('aria-pressed', String(b.getAttribute('data-reader-' + key) === now[key])));
    size.value = chosen.scale;
    size.setAttribute('aria-valuetext', {90: 'Small', 100: 'Normal', 110: 'Large', 120: 'Extra large'}[chosen.scale]);
  }
  function showPanel(open) {
    if (open === !panel.hidden) return;
    panel.hidden = !open; toggle.setAttribute('aria-expanded', String(open));
    if (open) { press(); size.focus({preventScroll: true}); }
  }
  function choose(name, value) {
    Place.keep(() => {
      if (name === 'bg') Shell.setBackground(value);
      else if (name === 'deep') window.DOMDepth.set(value);
      else { chosen[name] = value; set(OPTIONS[name][0], value); applyOptions(); }
    });
    press();
  }
  toggle.addEventListener('click', () => showPanel(panel.hidden));
  document.addEventListener('pointerdown', e => { if (!panel.hidden && !e.target.closest('.reader-panel,.reader-toggle')) showPanel(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { e.stopPropagation(); showPanel(false); toggle.focus({preventScroll: true}); } }, true);
  window.addEventListener('dom:theme', press);
  size.addEventListener('input', () => choose('scale', size.value));
  panel.addEventListener('click', e => {
    const b = e.target.closest('.seg button');
    if (!b) return;
    const [name, value] = Object.entries(b.dataset)[0];
    choose(name.replace('reader', '').toLowerCase(), value);
  });

  // ---------- panels opened from the header: contents and more ----------
  const sheet = document.createElement('dialog');
  sheet.className = 'reader-sheet'; sheet.setAttribute('aria-labelledby', 'reader-sheet-title');
  sheet.addEventListener('click', e => {
    if (e.target.closest('.sheet-close')) { sheet.close(); return; }
    if (e.target !== sheet) return;
    const r = sheet.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) sheet.close();
  });
  function openSheet(title, html, kind) {
    showPanel(false); window.DOMMarks?.close();
    if (!sheet.isConnected) document.body.append(sheet);
    sheet.dataset.kind = kind;
    sheet.innerHTML = `<div class="sheet-head"><h2 id="reader-sheet-title">${title}</h2><button type="button" class="sheet-close" aria-label="Close">✕</button></div>${html}`;
    sheet.showModal();
  }
  const visibleTitle = h => (topic.sections.find(s => s.id === h.id)?.title || h.textContent).trim();
  function openContents() {
    spy();
    let n = 0;
    const row = h => {
      const title = visibleTitle(h), num = title.match(/^(\d+)\.\s+/);
      n = num ? Number(num[1]) : n + 1;
      const on = h.id === activeId, tag = h.dataset.depth === 'deep' ? `<small>Deep Dive${h.closest('.explorable')?.querySelector('.syllabus-tag') ? ' · Syllabus' : ''}</small>` : '';
      return `<li><a href="#${esc(h.id)}" data-sheet="${esc(h.id)}"${on ? ' class="is-active" aria-current="location"' : ''}><span class="tn">${n}</span><span class="txt">${esc(title.replace(/^\d+\.\s+/, ''))}${tag}</span></a></li>`;
    };
    const big = article.querySelector('#big-picture');
    openSheet('Contents', '<ol class="sheet-list">' + (big ? `<li><a href="#big-picture" data-sheet="big-picture"${activeId ? '' : ' class="is-active" aria-current="location"'}><span class="tn" aria-hidden="true">•</span><span class="txt">The big picture</span></a></li>` : '') + headings.map(row).join('') + '</ol>', 'contents');
    const on = sheet.querySelector('.is-active') || sheet.querySelector('a');
    on?.scrollIntoView({block: 'center'}); on?.focus({preventScroll: true});
  }
  sheet.addEventListener('click', e => {
    const a = e.target.closest('a[data-sheet]');
    if (a) { e.preventDefault(); sheet.close(); goTo(a.dataset.sheet); }
    const act = e.target.closest('[data-more]')?.dataset.more;
    if (act) { sheet.close(); if (act === 'notes') tools?.openList(); else if (act === 'contents') openContents(); }
  });
  function goTo(id) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({behavior: calm() ? 'instant' : 'smooth', block: 'start'});
  }

  // ---------- what the app offers for this chapter ----------
  // /data/learn.json lists the summaries and Understanding Checks that exist. Without it nothing is offered.
  let learnFile = null;
  const learn = () => learnFile || (learnFile = !inApp ? Promise.resolve({}) : fetch('/data/learn.json').then(r => r.ok ? r.json() : {}).catch(() => { learnFile = null; return {}; }));
  const link = kind => `/#/${subject.app.course}/${kind}/${slug}`;
  let offer = {};
  function offers(data) {
    const x = subject?.app?.topics ? data?.[subject.app.course]?.[slug] : null, o = {};
    if (x?.summary) o.summary = {min: Number(x.summary.min) || 0};
    if (Number(x?.check?.n) > 0) o.check = {n: Number(x.check.n), min: Number(x.check.min) || 0};
    return o;
  }
  const result = () => { const all = json('dq.learn'); return all?.[subject.app?.course + '/' + slug] || null; };
  const later = () => { const x = json('dom-later'); return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; };
  const mins = n => n ? `about ${n} min` : '';
  const row = (href, icon, tone, title, sub, more = '') => `<a class="end-row" href="${esc(href)}"${more}><span class="seal t-${tone}">${icon}</span><span class="txt"><strong>${title}</strong>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${icons.chev}</a>`;
  function renderEnd() {
    const box = article?.querySelector('.chapter-next');
    if (!box) return;
    const next = box.dataset.next ? row(box.dataset.next, icons.study, 'blue', esc(box.dataset.title), box.dataset.label, ' data-turn') : row(box.dataset.home, icons.study, 'blue', esc(box.dataset.title), box.dataset.label);
    const inside = inApp && subject.app?.topics, done = inside && result(), put = inside && later()[slug];
    if (offer.check && !done && !put) {
      box.innerHTML = `<section class="end-check"><h2>Check your understanding</h2><p>${offer.check.n} question${offer.check.n === 1 ? '' : 's'}${offer.check.min ? ' · ' + mins(offer.check.min) : ''}. Answers are explained as you go, and there is no timer.</p><div class="end-acts"><a class="btn btn-primary" href="${esc(link('check'))}">Start Understanding Check</a><button type="button" class="btn end-later">I’ll do this later</button></div></section><div class="end-rows">${next}</div>`;
      box.querySelector('.end-later').addEventListener('click', () => { set('dom-later', JSON.stringify({...later(), [slug]: Date.now()})); renderEnd(); box.querySelector('h2')?.focus({preventScroll: true}); });
      return;
    }
    const passed = done && done.passed;
    box.innerHTML = '<h2 tabindex="-1">What next</h2><div class="end-rows">' +
      (offer.summary ? row(link('summary'), icons.list, 'violet', 'Read the summary', mins(offer.summary.min)) : '') +
      (inside ? row(link('study'), icons.qbank, 'gold', 'Practise questions and flashcards', 'Past questions, DOMiNANCE Originals and your cards') : '') + next +
      (offer.check ? row(link('check'), icons.check, passed ? 'green' : 'blue', 'Understanding Check', done ? `${passed ? 'Passed' : 'Not passed yet'} · last score ${done.got} of ${done.total}` : `Saved for later · ${offer.check.n} question${offer.check.n === 1 ? '' : 's'}`) : '') + '</div>';
  }
  function openMore() {
    const inside = inApp && subject.app?.topics, item = (attrs, icon, title, sub = '') => `<li><${attrs} class="more-row">${icon}<span class="txt">${title}${sub ? `<small>${esc(sub)}</small>` : ''}</span></${attrs.split(' ')[0]}></li>`;
    const count = window.DOMMarks?.saved('chapter', slug).length || 0;
    openSheet('More', '<ul class="sheet-list">' + item('button type="button" data-more="contents"', icons.list, 'Contents') +
      item('button type="button" data-more="notes"', icons.pen, 'Notes and highlights', count ? count + ' saved' : '') +
      (offer.summary ? item(`a href="${esc(link('summary'))}"`, icons.study, 'Summary', mins(offer.summary.min)) : '') +
      (offer.check ? item(`a href="${esc(link('check'))}"`, icons.check, 'Understanding Check', offer.check.n + ' questions') : '') +
      (inside ? item(`a href="${esc(link('study'))}"`, icons.qbank, 'Practise questions and flashcards') : '') + '</ul>', 'more');
  }
  moreBtn.addEventListener('click', openMore);

  // ---------- bookmark and flashcards: the app's own records ----------
  // dq.marks = [{c: course, s: chapter, at}] is the list Study shows. New cards wait in dq.cardinbox until the app adds them.
  const marks = () => { const x = json('dq.marks'); return Array.isArray(x) ? x : []; };
  function showMark() { const on = marks().some(m => m.s === slug); markBtn.setAttribute('aria-pressed', String(on)); markBtn.setAttribute('aria-label', on ? 'Remove bookmark' : 'Bookmark this chapter'); }
  markBtn.addEventListener('click', () => {
    const on = marks().some(m => m.s === slug);
    const ok = set('dq.marks', JSON.stringify(on ? marks().filter(m => m.s !== slug) : [{c: subject.app.course, s: slug, at: Date.now()}].concat(marks())));
    showMark(); window.DOMNotify?.(!ok ? 'The bookmark could not be saved on this device.' : on ? 'Bookmark removed' : 'Bookmarked');
  });
  function saveCard(card) {
    const box = json('dq.cardinbox'), list = Array.isArray(box) ? box : [], have = Object.values(json('dq.cards')?.cards || {});
    if (list.some(c => c.g === card.g) || have.some(c => c?.g === card.g)) return false;
    return set('dq.cardinbox', JSON.stringify(list.concat(card)));
  }
  const openedTerm = id => { const x = json('dq.terms'); set('dq.terms', JSON.stringify([id].concat((Array.isArray(x) ? x : []).filter(t => t !== id)).slice(0, 12))); };

  // ---------- the section being read ----------
  function spy() {
    if (!article?.isConnected) return;
    topbar.classList.toggle('is-small', scrollY > 120);
    const line = Place.LINE + innerHeight * .22;
    let id = '';
    for (const h of headings) if (h.getBoundingClientRect().top < line) id = h.id;
    if (id === activeId) return;
    activeId = id;
    main.querySelectorAll('.toc a[data-scroll]').forEach(a => { const on = a.dataset.scroll === id; a.classList.toggle('is-active', on); if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
  }
  let queued = false;
  const look = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; spy(); }); } };
  window.addEventListener('scroll', look, {passive: true});
  if (window.ResizeObserver) new ResizeObserver(look).observe(main);   // pictures arriving move the sections
  // [ and ] move between sections.
  document.addEventListener('keydown', e => {
    if (!article?.isConnected || (e.key !== '[' && e.key !== ']') || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector('dialog[open],.check-sheet:not([hidden])')) return;
    e.preventDefault();
    const i = headings.findIndex(h => h.id === activeId), to = headings[Math.max(0, Math.min(headings.length - 1, (i < 0 ? -1 : i) + (e.key === ']' ? 1 : -1)))];
    if (to) goTo(to.id);
  });

  // ---------- a chapter opens ----------
  document.addEventListener('click', e => { if (e.target.closest?.('.reader-title')) openContents(); });
  function attachTools() {
    if (tools || !article?.isConnected || !window.DOMMarks || !window.DOMTerm) return;
    const cards = inApp && subject.app;
    tools = window.DOMMarks.attach(article.querySelector('.article-text'), {
      kind: 'chapter', id: slug, scope: main, terms: window.DOMTerm, toast: window.DOMNotify,
      card: cards ? saveCard : null, opened: cards ? openedTerm : null, reveal: el => window.DOMDepth.reveal(el)
    });
  }
  function mount() {
    const next = main.querySelector('.article-sheet:not(.is-skeleton)');
    if (next && next === article) return;
    article = next; activeId = ''; tools = null; offer = {};
    showPanel(false); if (sheet.open) sheet.close(); window.DOMMarks?.close();
    toggle.hidden = moreBtn.hidden = !article; markBtn.hidden = true;
    topbar.classList.remove('is-small');
    if (!article) return;
    slug = article.dataset.slug;
    topic = topics.find(t => t.slug === slug); subject = subjects.find(s => s.id === topic.subject) || {};
    headings = [...article.querySelectorAll('.article-text h2[id]')].filter(h => !h.closest('.check-block'));
    panel.querySelector('.rp-deep').hidden = !article.querySelector('.explorable');
    if (inApp && subject.app?.topics) { markBtn.hidden = false; showMark(); }
    attachTools(); renderEnd(); spy();
    const at = article;
    learn().then(data => { if (article === at) { offer = offers(data); renderEnd(); } });
  }
  window.addEventListener('dom:rendered', mount);
  window.addEventListener('dom:tools', attachTools);   // the reading tools have downloaded
  window.addEventListener('pageshow', e => { if (e.persisted && article) { showMark(); renderEnd(); } });
  mount();
})();
