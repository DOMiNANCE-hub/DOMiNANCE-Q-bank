/* DOMiNANCE Breakdowns — the app around the reader.
 * Breakdowns opens inside the DOMiNANCE app at <app>/breakdowns/, on the app's own address, so it follows the
 * app's colour theme, light or dark mode, text size and reduced motion, shows the app's tab bar on the library
 * pages, and its back arrow returns to the topic the student came from. The app owns every dq.* key: they are
 * read here and never written. On its own address (no /breakdowns/ in the path) the site keeps its name and a theme
 * button, and has no tab bar. index.html sets the first theme before anything is painted. */
(() => {
  'use strict';
  const root = document.documentElement;
  const main = document.getElementById('main');
  const inApp = /\/breakdowns\//.test(location.pathname);
  const APP = 'https://dominance-q-bank.vercel.app';
  // Turn on when both sites are released: the old address then offers to open the app and take saved progress along.
  const MOVED = false;
  const unsaved = {};   // choices still work for this visit when the browser blocks storage
  const read = k => { try { return localStorage.getItem(k) ?? unsaved[k] ?? null; } catch { return unsaved[k] ?? null; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); } catch { unsaved[k] = v; } };
  const dq = k => { try { return JSON.parse(read('dq.' + k)); } catch { return null; } };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

  // ---------- icons (the app's set) ----------
  const svg = (d, w = 1.85) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const icons = {
    home: svg('<path d="M3 10l9-7 9 7v10H15v-7H9v7H3Z"/>'),
    study: svg('<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>'),
    qbank: svg('<path d="M5 3h14v18H5z M9 9a3 3 0 1 1 4 2.8Q12 12 12 14 M12 17h.01"/>'),
    cards: svg('<path d="M3 7l13-4 4 13-13 4Z M9 20l11 1 1-12"/>'),
    arena: svg('<path d="M7 4h10v6a5 5 0 0 1-10 0z M7 6H3q0 7 5 7m9-7h4q0 7-5 7M12 15v5m-4 0h8"/>'),
    back: svg('<path d="M15 18l-6-6 6-6"/>', 2.2),
    chev: svg('<path d="M9 18l6-6-6-6"/>', 2.2),
    arrowR: svg('<path d="M5 12h14M13 6l6 6-6 6"/>', 2.2),
    check: svg('<path d="M5 12l5 5L20 7"/>', 3),
    search: svg('<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>', 2),
    pulse: svg('<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/><path d="M3.5 12h4l2-3 3 6 2-3h6"/>', 1.8),
    lungs: svg('<path d="M12 4v9M12 11l-3 2M12 11l3 2"/><path d="M8.5 7C6 7 3 11 3 16c0 2.5 1.5 4 3.5 4S10 18.5 10 16v-4.5C10 9 9.5 7 8.5 7ZM15.5 7C18 7 21 11 21 16c0 2.5-1.5 4-3.5 4S14 18.5 14 16v-4.5C14 9 14.5 7 15.5 7Z"/>', 1.8),
    list: svg('<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', 2),
    mark: svg('<path d="M6 3h12v18l-6-4.5L6 21Z"/>'),
    more: svg('<path d="M5 12h.01M12 12h.01M19 12h.01"/>', 3.4),
    pen: svg('<path d="m9 15-4 4H3v-2l4-4M8 12l8-8 5 5-8 8zM12 20h9"/>'),
    down: svg('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', 2)
  };

  // ---------- light, dark, colour theme and the reader's own background ----------
  const osDark = matchMedia('(prefers-color-scheme: dark)');
  const BACKGROUNDS = ['paper', 'sepia', 'night'];
  const background = () => { const b = read('dom-reader-bg'); return BACKGROUNDS.includes(b) ? b : ''; };
  const setBackground = b => { write('dom-reader-bg', b); applyTheme(); };
  let reading = false;
  function theme() {
    const chosen = inApp ? dq('theme') : read('dom-theme');
    return chosen === 'light' || chosen === 'dark' ? chosen : osDark.matches ? 'dark' : 'light';
  }
  function applyTheme() {
    const bg = reading ? background() : '';
    root.dataset.theme = bg === 'night' ? 'dark' : bg ? 'light' : theme();
    if (bg) root.dataset.bg = bg; else delete root.dataset.bg;
    const colour = inApp ? dq('colour') : null;
    if (['amethyst', 'eden', 'aurelia', 'blossom'].includes(colour)) root.dataset.colour = colour; else delete root.dataset.colour;
    if (inApp && dq('motion') === 'reduce') root.dataset.motion = 'reduce'; else delete root.dataset.motion;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(root).getPropertyValue('--bg').trim();
  }
  osDark.addEventListener?.('change', applyTheme);
  window.addEventListener('storage', e => { if (!e.key || /^(dq\.|dom-theme|dom-reader-bg)/.test(e.key)) applyTheme(); });
  window.addEventListener('pageshow', e => { if (e.persisted) applyTheme(); });

  // ---------- the way back into the app ----------
  // The app opens a chapter as /breakdowns/?back=%23%2Fhb2%2Fphysiology%2Fstudy%2Fcardiac-cycle#/physiology/cvs/cardiac-cycle
  const back = (() => { const b = new URLSearchParams(location.search).get('back') || ''; return inApp && /^#\/[\w./~?=&,%-]*$/.test(b) ? b : ''; })();
  // The app's page for this chapter: chapter ids are the app's topic ids.
  function appTopic(subject, slug) {
    if (!inApp || !subject?.app) return '';
    const course = (back.match(/^#\/([\w./~-]+)\/(?:study|summary|check)(?:[/?]|$)/) || [])[1] || subject.app.course;
    return '/#/' + course + '/study' + (slug && subject.app.topics ? '/' + slug : '');
  }

  // ---------- header and tab bar ----------
  const bar = document.querySelector('.topbar');
  const TABS = [['home', 'Home', 'home'], ['study', 'Study', 'study'], ['qbank', 'Q Bank', 'qbank'], ['flashcards', 'Flashcards', 'cards'], ['arena', 'Arena', 'arena']];
  // page: {crumbs: [{label, href}], back: href, view: 'library' | 'reader' | 'test', title, sub}  (title and sub: the reader)
  function setPage(page) {
    reading = page.view === 'reader';
    applyTheme();
    root.dataset.view = page.view;
    const crumbs = (inApp ? [{label: 'Study', href: '/#/study'}] : []).concat(page.crumbs || []);
    const up = page.back || (crumbs.length ? crumbs[crumbs.length - 1].href : '');
    bar.querySelector('.topbar-lead').innerHTML = page.view === 'reader'
      ? `<a class="top-back" href="${esc(up)}" aria-label="Back">${icons.back}</a><button type="button" class="reader-title" aria-haspopup="dialog" aria-label="${esc(page.title)}. Contents"><span class="rt-name">${esc(page.title)}</span><small>${esc(page.sub)}</small></button>`
      : up
      ? `<a class="top-back" href="${esc(up)}" aria-label="Back">${icons.back}</a><nav class="breadcrumb" aria-label="Breadcrumb">${crumbs.map(c => `<a href="${esc(c.href)}">${esc(c.label)}</a>`).join('<span class="sep" aria-hidden="true">›</span>')}</nav>`
      : '<a class="brand" href="#/" aria-label="DOMiNANCE Breakdowns home"><span class="brand-word">DOM<i>i</i>NANCE</span></a>';
    let tabs = document.querySelector('.tabbar');
    if (inApp && page.view === 'library') {
      if (!tabs) {
        tabs = document.createElement('nav');
        tabs.className = 'tabbar'; tabs.setAttribute('aria-label', 'Main');
        tabs.innerHTML = TABS.map(([id, label, icon]) => `<a href="/#/${id}" aria-label="${label}"${id === 'study' ? ' aria-current="page"' : ''}>${icons[icon]}${id === 'study' ? `<span>${label}</span>` : ''}</a>`).join('');
        document.body.append(tabs);
      }
    } else tabs?.remove();
  }

  // ---------- bringing saved progress from the old address ----------
  // Browsers keep each address's saved data apart. The old address passes this site's own records in the part of
  // the link after "#", which is never sent to a server; the app's copy adds them to what it already has.
  const MOVABLE = /^dom-(completed|last|places|later|deep|depth|library-view|reader-(scale|width|space|font|bg)|last-section-[a-z0-9-]+|test-[a-z0-9-]+)$/;
  const parse = v => { try { return JSON.parse(v); } catch { return null; } };
  function pack() {
    const out = {};
    try { for (const k of Object.keys(localStorage)) if (MOVABLE.test(k)) out[k] = localStorage.getItem(k); } catch { /* storage blocked */ }
    const bytes = new TextEncoder().encode(JSON.stringify(out));
    let s = ''; for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function merge(key, value) {
    const mine = read(key);
    if (mine == null) { write(key, value); return; }
    const a = parse(mine), b = parse(value);
    if (key === 'dom-completed' && Array.isArray(b)) write(key, JSON.stringify([...new Set([...(Array.isArray(a) ? a : []), ...b])]));
    else if (key === 'dom-last' && (b?.at || 0) > (a?.at || 0)) write(key, value);
    else if ((key === 'dom-places' || key === 'dom-later') && b && typeof b === 'object') {
      const all = {...a}, when = x => Number(x?.at ?? x) || 0;   // each chapter keeps its newer record
      for (const [slug, x] of Object.entries(b)) if (!Object.hasOwn(all, slug) || when(x) > when(all[slug])) all[slug] = x;
      write(key, JSON.stringify(all));
    } else if (key.startsWith('dom-test-') && b && typeof b === 'object') {
      const best = Math.max(a?.best ?? -1, b.best ?? -1);
      write(key, JSON.stringify({...b, ...a, run: a?.run || b.run || null, ...(best >= 0 ? {best} : {})}));
    }
  }
  function receive() {
    const m = location.hash.match(/^#\/move\/([\w-]+)(?:\/(.*))?$/);
    if (!m) return;
    try {
      const bytes = Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
      const data = JSON.parse(new TextDecoder().decode(bytes));
      for (const [k, v] of Object.entries(data)) if (MOVABLE.test(k) && typeof v === 'string' && v.length < 200000) merge(k, v);
    } catch { /* a cut or altered link brings nothing over and changes nothing */ }
    history.replaceState(null, '', location.pathname + '#/' + (m[2] || ''));
  }
  receive();
  const showMove = !inApp && (MOVED || new URLSearchParams(location.search).get('move') === '1');
  function moveCard() {
    if (!showMove || root.dataset.view === 'test' || document.querySelector('.move-card')) return;
    const card = document.createElement('div');
    card.className = 'move-card';
    card.innerHTML = '<div><strong>Breakdowns now open inside the DOMiNANCE app</strong><span>Your reviewed chapters, test scores and place come with you.</span></div><a class="btn btn-primary" href="#">Open in the app</a>';
    card.querySelector('a').addEventListener('click', e => { e.currentTarget.href = APP + '/breakdowns/#/move/' + pack() + '/' + location.hash.replace(/^#\/?/, ''); });
    main.prepend(card);
  }
  window.addEventListener('dom:rendered', moveCard);

  // ---------- theme button, on the site's own address only ----------
  const toggle = document.getElementById('theme-toggle');
  if (inApp) toggle?.remove();
  else toggle?.addEventListener('click', () => {
    write('dom-theme', root.dataset.theme === 'dark' ? 'light' : 'dark');
    if (background()) write('dom-reader-bg', 'app');
    applyTheme();
    window.dispatchEvent(new CustomEvent('dom:theme'));
  });

  window.DOMShell = {inApp, icons, setPage, appTopic, background, setBackground, appBack: back, appTextSize: () => (inApp ? {large: '110', larger: '120'}[dq('text')] : '') || '100'};
  applyTheme();
})();
