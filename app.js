/* DOMiNANCE Q Bank — single-page app (no build step).
   Flow: Q Bank (course, semester and collection remembered) → topics or papers → setup sheet → question screen → results → review.
   Saved questions, folders, history and search are in bank.js. Records and rules: docs/progress.md. */
(function () {
  'use strict';

  /* ---------- tiny helpers ---------- */
  const $app = document.getElementById('app');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nl = s => esc(s).replace(/\n/g, '<br>');
  const LET = 'ABCDEFGH';
  const reduceMotion = () => document.documentElement.dataset.motion === 'reduce' || window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const fmtTime = s => { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60), r = s % 60; return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r; };
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {
      if (!this.warned && (k === 'dq.sc.run' || k === 'dq.pr.run' || k.startsWith('dq.save.') || k === 'dq.saved' || k === 'dq.reports')) {
        this.warned = true;
        toast('Progress could not be saved. Check browser storage before leaving.');
      }
    } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { } },
    keys(prefix) { const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf(prefix) === 0) out.push(k); } } catch (e) { } return out; }
  };

  const I = {
    soundOn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>',
    soundOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="m22 9-6 6M16 9l6 6"/></svg>',
    microscope: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 18h8M3 22h18M14 22a7 7 0 1 0 0-14h-1"/><path d="M9 14h2M9 12a2 2 0 0 1-2-2V6h6v4a2 2 0 0 1-2 2Z"/><path d="M12 6V3a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3"/></svg>',
    embryo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21a9 9 0 1 0-9-9"/><path d="M13.5 15.5a4 4 0 1 0-4-4c0 1.5.8 2.6 2 3.3"/><circle cx="13" cy="11" r="1"/><path d="M3 12c0 2 1 4 3 5"/></svg>',
    body: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="4.5" r="2"/><path d="M5 9h14M12 9v6M9 22l3-7 3 7"/></svg>',
    lungs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v9M12 11l-3 2M12 11l3 2"/><path d="M8.5 7C6 7 3 11 3 16c0 2.5 1.5 4 3.5 4S10 18.5 10 16v-4.5C10 9 9.5 7 8.5 7ZM15.5 7C18 7 21 11 21 16c0 2.5-1.5 4-3.5 4S14 18.5 14 16v-4.5C14 9 14.5 7 15.5 7Z"/></svg>',
    kidney: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3C5 3 3 7 3 11.5S5.5 21 9 21c2.5 0 3.5-2 3-4-.4-1.6-2-2.4-2-5s1.6-3.3 2-5c.5-2-.5-4-3-4Z"/><path d="M15 5c3.5 0 6 3 6 7.5S18.5 20 15 20c-1.5 0-2.3-1-2-2.3.3-1.4 1.7-2.4 1.7-5.2S13.3 8.6 13 7.2C12.7 6 13.5 5 15 5Z"/></svg>',
    stomach: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2v4c0 2 1 3 3 3 4 0 8 2 8 7 0 4-3 6-7 6-3 0-5-1.5-6-3.5-.6-1.2.3-2.5 1.6-2.5H10c1.5 0 2-1 2-2"/></svg>',
    drop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5s-6 6.6-6 11a6 6 0 0 0 12 0c0-4.4-6-11-6-11Z"/><path d="M9.5 14a2.5 2.5 0 0 0 2.5 2.5"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
    brain: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5a3 3 0 0 0-5.8-1A3 3 0 0 0 4 9a3 3 0 0 0 0 5 3 3 0 0 0 3 4.5A3 3 0 0 0 12 20Z"/><path d="M12 5a3 3 0 0 1 5.8-1A3 3 0 0 1 20 9a3 3 0 0 1 0 5 3 3 0 0 1-3 4.5A3 3 0 0 1 12 20Z"/><path d="M12 5v15"/></svg>',
    pulse: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/><path d="M3.5 12h4l2-3 3 6 2-3h6"/></svg>',
    dna: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9"/><path d="M8.5 6.5h7M8.5 17.5h7M10 9.5h4M10 14.5h4"/></svg>',
    arrowR: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    arrowL: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
    folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
    folders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M7 9a2 2 0 0 1 2-2h3l2 2h5a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z"/><path d="M17 7V6a2 2 0 0 0-2-2h-4l-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/><path d="M5 12h3l2-3 3 6 2-3h4"/></svg>',
    flask: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/><path d="M7.5 15h9"/></svg>',
    bone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M17 3a3 3 0 0 0-2.8 4L7 14.2A3 3 0 1 0 4.2 17 3 3 0 1 0 7 19.8 3 3 0 0 0 9.8 17L17 9.8A3 3 0 1 0 19.8 7 3 3 0 0 0 17 3z"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5"/></svg>',
    archive: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3M11 8v6M8 11h6"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14.9-4M4 4v4h4M4 13a8 8 0 0 0 14.9 4M20 20v-4h-4"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10l9-7 9 7v10H15v-7H9v7H3Z"/></svg>',
    study: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/></svg>',
    qbank: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h14v18H5z M9 9a3 3 0 1 1 4 2.8Q12 12 12 14 M12 17h.01"/></svg>',
    cards: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7l13-4 4 13-13 4Z M9 20l11 1 1-12"/></svg>',
    arena: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4h10v6a5 5 0 0 1-10 0z M7 6H3q0 7 5 7m9-7h4q0 7-5 7M12 15v5m-4 0h8"/></svg>',
    sliders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h5m4 0h7M4 17h10m4 0h2 M9 4h4v6H9z M14 14h4v6h-4Z"/></svg>',
    find: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.5-4.5"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9.5a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4s2-1.5 2-6.5M10 19.5a2.2 2.2 0 0 0 4 0"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4.5 20c.8-3.8 3.7-6 7.5-6s6.7 2.2 7.5 6"/></svg>',
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>',
    mark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 4h11v16.5l-5.5-4-5.5 4z"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M12 7v7M9.5 11.5 12 14l2.5-2.5M11 18.5h2"/></svg>',
    timer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M9.5 2.5h5M12 2.5V6"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4v16h16M8.5 16v-4M12.5 16V8M16.5 16v-6"/></svg>',
    math: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7h5M7.5 4.5v5M14.5 7h5M5 15l5 5M10 15l-5 5M14.5 17.5h5M17 14.8h.01M17 20.2h.01"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H11l-5 4v-4H4zM8.5 9h7M8.5 12h4.5"/></svg>',
    computer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4" width="17" height="11.5" rx="1.8"/><path d="M12 15.5V20M8 20h8"/></svg>',
    hand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 12.5V6.2a1.5 1.5 0 0 1 3 0V11M11 10.5V4.7a1.5 1.5 0 0 1 3 0V11M14 11V6.2a1.5 1.5 0 0 1 3 0V14c0 4.2-2.2 7-5.8 7-2.7 0-4.2-1.3-5.4-3.5L4 14.2a1.5 1.5 0 0 1 2.6-1.4L8 14.8"/></svg>',
    bug: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="13.5" rx="4" ry="6"/><path d="M9 8.5a3 3 0 0 1 6 0M8 12H4M8 16l-3.5 2M16 12h4M16 16l3.5 2M12 11v8M9.5 5 8 3M14.5 5 16 3"/></svg>',
    molecule: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="16.5" r="2.7"/><circle cx="17.5" cy="17" r="2.2"/><circle cx="12.5" cy="6.5" r="3"/><path d="m7.4 14.2 3.6-5M13.6 9.3l3 5.6M8.7 16.6h6.6"/></svg>',
    ear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 9.5a5 5 0 0 1 10 0c0 4-4 4.5-4 8a3 3 0 0 1-5.5 1.6"/><path d="M10 10a2 2 0 0 1 4 0c0 1.6-1.6 1.8-1.6 3.4"/></svg>',
    mouth: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11c3-4.5 6-5 9-3 3-2 6-1.5 9 3-2.5 5-5.5 7-9 7s-6.5-2-9-7Z"/><path d="M3 11c4 1.6 14 1.6 18 0M9.5 17.4c.8-2 4.2-2 5 0"/></svg>',
    liver: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9c0-3 2.5-4 6-4h9c2.5 0 3.5 2 2.5 4-1.5 3-5 3.5-7 6-1.5 2-3 4-6 4-3.5 0-4.5-5-4.5-10Z"/><path d="M12 5c.5 3 0 5-1.5 7"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 5 5.5v6c0 4.5 3 7.5 7 9.5 4-2 7-5 7-9.5v-6zM12 8.5v6M9 11.5h6"/></svg>',
    cells: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v14H4zM4 12h16M10 5v7M15 12v7M7 8.5h.01M15 8.5h.01M9.5 15.5h.01M17.5 15.5h.01"/></svg>',
    fibres: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7c4-4 6 4 10 0s5 0 8-1M3 12.5c4-4 6 4 10 0s5 0 8-1M3 18c4-4 6 4 10 0s5 0 8-1"/></svg>',
    muscle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11"/></svg>',
    leg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3c-.5 4 0 6 .5 8.5.4 2-.5 5-.5 7.5V21h9.5c0-1.8-1.5-2.5-3-3-1-.3-1.5-1-1.3-2.2.5-2.5 1.3-4.3 1.3-7.3L15 3"/></svg>',
    female: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="5"/><path d="M12 13.5V21M8.5 17.5h7"/></svg>',
    male: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="14" r="5"/><path d="m13.6 10.4 6-6M14.5 4H20v5.5"/></svg>',
    gland: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 8C9 4 4.5 5 4.5 9.5c0 4 2.5 7.5 4.5 7.5 1.5 0 2-1.5 2-3M13 8c2-4 6.5-3 6.5 1.5 0 4-2.5 7.5-4.5 7.5-1.5 0-2-1.5-2-3M11 11h2v3h-2zM12 3v5M12 14v7"/></svg>',
    torso: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3c0 3 1.5 5 1.5 8S6 17 6 21M18 3c0 3-1.5 5-1.5 8s1.5 6 1.5 10M12 14.5h.01M8 8.5c2.5 1.5 5.5 1.5 8 0M8 19c2.5-1.5 5.5-1.5 8 0"/></svg>',
    neck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v6c0 3-1 4-4.5 5.5V20M16 3v6c0 3 1 4 4.5 5.5V20M10 12.5c1.2 1 2.8 1 4 0M12 4v5"/></svg>',
    flame: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21c4 0 6.5-2.5 6.5-6.5 0-4-3-5.5-4-11.5-3 2-4.5 5-4 8-1-.5-1.7-1.3-2-2.5-2 2-3 4-3 6C5.5 18.5 8 21 12 21Z"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.4M3.5 4v4.4H8M12 7.5V12l3 2"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2.5 5 13.5h6l-1 8 8-11h-6z"/></svg>',
    strike: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="7"/><path d="M2.5 12h19"/></svg>',
    flag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4M5 4.5c4-2.500 8 2.500 14 0v9c-6 2.500-10-2.500-14 0"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>'
  };

  /* ---------- state ---------- */
  const S = { tmap: {},
    catalog: null, comments: {}, cache: {}, route: null,
    attempt: null, last: null, reviewFilter: 'all', sheet: null, fx: null, timerId: null, inlineErr: ''
  };
  // Practice preferences. They last until changed, here or in Settings. How many questions, the filter and the timer belong
  // to one session and always start again at All, All questions and Off.
  const PREFS = { shuffle: true, markOn: 'tap', shuffleOpts: false, hideOpts: false, advance: false, xpo: true, dmc: 'normal', showCat: false };
  function getPrefs() { const s = store.get('dq.setup', {}) || {}, o = {}; Object.keys(PREFS).forEach(k => { o[k] = typeof s[k] === typeof PREFS[k] ? s[k] : PREFS[k]; }); return o; }
  const setPref = (k, v) => store.set('dq.setup', Object.assign({}, store.get('dq.setup', {}), { [k]: v }));
  const getSetup = () => Object.assign({ timer: 'off', timerMin: 30 }, getPrefs());

  /* ---------- theme ---------- */
  // No saved choice means System: follow the device. Choosing Light or Dark saves it.
  const osDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const themeMode = () => { const t = store.get('dq.theme', null); return t === 'light' || t === 'dark' ? t : 'system'; };
  const themeNow = () => { const m = themeMode(); return m === 'system' ? (osDark && osDark.matches ? 'dark' : 'light') : m; };
  function setTheme(m) { if (m === 'system') store.del('dq.theme'); else store.set('dq.theme', m); applyTheme(); }
  // Colour theme, question text size and reduced motion. Each is saved only when it differs from the default.
  const LOOK = { colour: ['dq.colour', ['amethyst', 'eden', 'aurelia', 'blossom']], text: ['dq.text', ['large', 'larger']], motion: ['dq.motion', ['reduce']] };
  const look = k => { const v = store.get(LOOK[k][0], ''); return LOOK[k][1].includes(v) ? v : ''; };
  function setLook(k, v) { if (LOOK[k][1].includes(v)) store.set(LOOK[k][0], v); else store.del(LOOK[k][0]); applyTheme(); }
  const BAR = { '': ['#f8fafd', '#1b3678'], amethyst: ['#faf8fe', '#35206e'], eden: ['#f6fcf9', '#13432f'], aurelia: ['#fdfaf3', '#402a17'], blossom: ['#fef8f9', '#52183a'] };
  function applyTheme() { const t = themeNow(), root = document.documentElement; root.dataset.theme = t; Object.keys(LOOK).forEach(k => { const v = look(k) || (k === 'motion' && (store.get('dq.packs', {}) || {}).saver ? 'reduce' : ''); if (v) root.dataset[k] = v; else delete root.dataset[k]; }); const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = BAR[look('colour')][t === 'dark' ? 1 : 0]; }

  /* ---------- catalog lookups ---------- */
  function yearById(id) { return S.catalog.years.find(y => y.id === id); }
  function coursesFor(year, sem) { return sem ? (sem.courses || []) : (year.courses || []); }
  function courseKeyOf(r) { return r.year + (r.sem ? '.' + r.sem : '') + '/' + r.course + (r.courseSem ? '.' + r.courseSem : ''); }
  function baseHash(r, upto) {
    const parts = [r.year]; if (r.sem) parts.push(r.sem);
    if (upto === 'year') return '#/' + parts.join('/');
    parts.push(r.course);
    if (r.courseSem) parts.push(r.courseSem);
    if (upto === 'course') return '#/' + parts.join('/');
    parts.push(r.coll); if (upto === 'topics') return '#/' + parts.join('/');
    if (r.sys) parts.push(r.sys);
    return '#/' + parts.join('/');
  }
  const COLL = { past: 'Past Questions', curated: 'DOMiNANCE Originals', quiz: 'Weekly quizzes', review: 'Review', check: 'Understanding Check' };
  const COLL_SUB = { past: 'The questions they actually set', curated: 'Every slide covered. Every answer explained.' };
  const collName = c => COLL[c] || 'Practice';

  /* ---------- main tabs ---------- */
  const TABS = [{ id: 'home', label: 'Home', icon: 'home' }, { id: 'study', label: 'Study', icon: 'study' }, { id: 'qbank', label: 'Q Bank', icon: 'qbank' }, { id: 'flashcards', label: 'Flashcards', icon: 'cards' }, { id: 'arena', label: 'Arena', icon: 'arena' }];
  // The lit tab, or '' where the bar stays out of the way (quiz, results, Steeplechase stations, while picking topics).
  function navTab(r) {
    if (r.view === 'home') return r.year ? 'home' : '';
    if (r.view === 'account' && !myYear() || r.view === 'arena' && r.page === 'm') return '';
    if (r.view === 'flashcards') return window.DQCards && window.DQCards.full(r) ? '' : 'flashcards';
    if (['quiz', 'results', 'review', 'check', 'summary', 'revise'].includes(r.view) || (r.view === 'sc' && r.scTop) || (r.view === 'px' && r.pr) || (r.view === 'gs' && ['lesson', 'recall'].includes(r.gs)) || (r.view === 'gs' && r.gs === 'sentences' && r.id) || (['topics', 'qbank'].includes(r.view) && nav.ui().picking) || (r.view === 'bank' && nav.ui().sel) || (r.view === 'study' && nav.ui().sel)) return '';
    return nav.tab();
  }
  function navHtml(tab) {
    return tab ? '<nav class="tabbar" aria-label="Main"><i class="pill" aria-hidden="true"></i>' + TABS.map(t => '<a href="#/' + t.id + '" data-tab="' + t.id + '" aria-label="' + t.label + '"' + (t.id === tab ? ' aria-current="page"' : '') + '>' + I[t.icon] + (t.id === tab ? '<span>' + t.label + '</span>' : '') + '</a>').join('') + '</nav>' : '';
  }
  // Tabs, Back, swiping and what each page had open live in nav.js.
  const snaps = {};
  const nav = window.DQNav({
    tabs: TABS.map(t => t.id), still: () => reduceMotion(),
    covers: h => parseHash(h).view === 'topic', base: h => h.replace(/\/study\/[^/]+$/, ''),
    hold: () => holdQuiz() || !!(window.DQArenaUI && window.DQArenaUI.hold()) || !!(window.DQCards && window.DQCards.hold()),
    // the tab an address belongs to when it is opened from outside; '' keeps the tab in use
    tabFor: h => { const v = parseHash(h).view; if (/^#\/arena\//.test(h)) return 'arena'; return TABS.some(t => t.id === v) ? v : ['check', 'summary', 'revise', 'gs'].includes(v) ? 'study' : ['topics', 'bank'].includes(v) ? 'qbank' : ['quiz', 'results', 'review', 'sc', 'px'].includes(v) ? '' : 'home'; },
    // the tab that owns a page Home can open. Home keeps course browsing, the topic panel, Profile, Settings and My Progress
    owner: h => { const r = parseHash(h), v = r.view; if (/^#\/arena\//.test(h)) return 'arena'; return TABS.some(t => t.id === v) ? v : ['check', 'summary', 'revise'].includes(v) || (v === 'gs' && r.gs !== 'recall') || (v === 'quiz' && S.attempt && S.attempt.check) ? 'study' : ['topics', 'bank', 'gs', 'quiz', 'results', 'review', 'sc', 'px'].includes(v) ? 'qbank' : 'home'; },
    preview: t => snaps[t] || wrap(t === 'home' ? '<div class="topbar"></div>' : '<header class="topbar"><h1 class="tabtitle">' + TABS.find(x => x.id === t).label + '</h1></header>'),
    show: how => route(how)
  });

  /* ---------- routing ---------- */
  function parseHash(from) {
    const h = ((from != null ? from : location.hash) || '').replace(/^#\/?/, '');
    const seg = h ? h.split('/').filter(Boolean) : [];
    if (!seg.length) return { view: 'init' };
    if (seg[0] === 'flashcards') return { view: 'flashcards', deck: seg[1] || '', mode: seg[2] || '' };
    if (seg[0] === 'study' && seg[1] === 'revise') return { view: 'revise' };
    if (seg[0] === 'qbank' && ['search', 'saved', 'history'].includes(seg[1])) return { view: 'bank', page: seg[1] };
    if (seg[0] === 'account') return { view: 'account', page: seg[1] || '' };
    if (seg[0] === 'arena' && seg[1] === 'friends') return { view: 'profile', page: 'friends' };
    if (seg[0] === 'arena' && seg[1]) return { view: 'arena', page: seg[1], id: seg[2] || '', x: seg[3] || '', y: seg[4] || '' };
    if (TABS.some(t => t.id === seg[0])) return { view: seg[0] };
    if (['progress', 'profile', 'settings', 'rewards'].includes(seg[0])) return { view: seg[0], page: seg[1] || '', id: seg[2] || '', x: seg[3] ? decodeURIComponent(seg[3]) : '' };
    if (seg[0] === 'quiz') return { view: 'quiz' };
    if (seg[0] === 'results') return { view: 'results', att: seg[1] || '' };
    if (seg[0] === 'review') return { view: 'review', att: seg[1] || '' };
    if (seg[0] === 'sc') return { view: 'sc', scTop: seg[1] || 'run', sc: seg.slice(2) };
    if (seg[0] === 'practical') return { view: 'px', pr: ['results', 'review'].includes(seg[1]) ? seg[1] : 'run', att: seg[2] || '' };
    // The reader names a course as its records do, hb1.sem1/cell-structure or hb2/biochemistry.sem1; here each part is a step of its own.
    if (yearById((seg[0] || '').split('.')[0])) seg.splice(0, 2, ...seg.slice(0, 2).flatMap(x => x.split('.')));
    const year = yearById(seg[0]); if (!year) return { view: 'home' };
    const r = { year: year.id, view: 'year' };
    let i = 1;
    if (year.semesters) { if (!seg[1]) return r; r.sem = seg[1]; i = 2; r.view = 'sem'; }
    if (seg[i]) {
      r.course = seg[i++]; r.view = 'course';
      const sem = r.sem ? (year.semesters || []).find(s => s.id === r.sem) : null;
      const course = coursesFor(year, sem).find(c => c.id === r.course);
      if (course && course.semesters) { // the semester of a course is remembered, so an address without one still opens
        const courseSem = (course.semesters || []).find(s => s.id === seg[i]);
        if (!courseSem) { r.view = 'courseSemesters'; return r; }
        r.courseSem = courseSem.id; i++;
      }
    }
    if (r.course && (courseRootObj(r) || {}).module && ['learn', 'lesson', 'sentences', 'theory', 'recall'].includes(seg[i])) { r.view = 'gs'; r.gs = seg[i]; r.id = seg[i + 1] || ''; return r; }
    if (r.course && (courseRootObj(r) || {}).quizzes) return r; // weekly-quiz courses have one screen, no topic list or setup
    if (seg[i] === 'study') { if (seg[i + 1]) { r.view = 'topic'; r.topic = seg[i + 1]; } return r; } // .../study was the topic list, now the course page itself
    if ((seg[i] === 'check' || seg[i] === 'summary') && seg[i + 1]) { r.view = seg[i]; r.topic = seg[i + 1]; return r; }
    // practicals are practical.js; the older sc.js only finishes a run that was started in it (#/sc/run)
    if (seg[i] === 'sc') { r.view = 'px'; r.sc = seg.slice(i + 1); return r; }
    if (seg[i]) { r.coll = seg[i] === 'curated' ? 'curated' : 'past'; r.view = 'topics'; }
    if (seg[i + 1] && seg[i + 1] !== 'setup') r.sys = seg[i + 1]; // .../setup was a page of its own; the setup sheet opens over the topics now
    return r;
  }
  const go = (hash, opt) => nav.go(hash, opt), swap = hash => nav.swap(hash);
  // Which class and semester a page belongs to. This keeps the app tidy for students; it is not a lock, because the
  // question files themselves can be downloaded by anyone who knows their address.
  function mineOnly(r) { const y = myYear(); return !y || !r.year || (r.year === y && (!r.sem || r.sem === semOf(yearById(y)).id)); }
  /* ---------- sound (Web Audio, no files) ---------- */
  const SND = (() => {
    let ctx = null;
    const on = () => { try { return localStorage.getItem('dq.sound') !== '0'; } catch (e) { return true; } };
    const set = v => { try { localStorage.setItem('dq.sound', v ? '1' : '0'); } catch (e) { } };
    const ac = () => { if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); } if (ctx.state === 'suspended') ctx.resume(); return ctx; };
    function tone(f, t0, dur, type, vol, f2) {
      const c = ac(); if (!c) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + t0;
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
    }
    const fx = {
      tap: () => tone(1250, 0, 0.05, 'sine', 0.035),
      ok: () => { tone(880, 0, 0.16, 'sine', 0.12); tone(1320, 0.09, 0.26, 'sine', 0.11); },
      no: () => { tone(220, 0, 0.22, 'triangle', 0.13, 150); tone(165, 0.09, 0.26, 'triangle', 0.09, 120); },
      streak: () => [660, 880, 1100, 1320].forEach((f, i) => tone(f, i * 0.07, 0.18, 'sine', 0.09)),
      pop: () => tone(520, 0, 0.12, 'sine', 0.07, 900),
      bell: () => [0, 0.42].forEach(t => { tone(1568, t, 0.9, 'sine', 0.16); tone(3136, t, 0.5, 'sine', 0.05); tone(2093, t, 0.35, 'triangle', 0.05); }),
      finish: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.11, 0.35, 'triangle', 0.1))
    };
    return { on, set, play: k => { if (on() && fx[k]) try { fx[k](); } catch (e) { } }, unlock: () => { try { ac(); } catch (e) { } } };
  })();
  async function route(how) {
    if (!S.catalog) return; // still loading; boot starts navigation when ready
    stopTimer(); stopAdvance(); if (window.DQArenaUI) window.DQArenaUI.stop(); if (window.DQSC) window.DQSC.stop(); if (window.DQPrac) window.DQPrac.stop(); if (window.DOMMarks) window.DOMMarks.close();
    const was = S.route, entry = nav.entry(), r = parseHash(entry.h), shown = $app.querySelector(':scope > .wrap'), under = shown || $app.querySelector(':scope > [inert] > .wrap');
    if ((how === 'tab' || how === 'visit') && was && under && S.shownTab && !S.shownVisit) snaps[S.shownTab] = under.outerHTML.replace(/ id="[^"]*"/g, '');
    S.shownTab = nav.tab(); S.shownVisit = nav.visiting();
    S.sheet = entry.sheet || null; S.inlineErr = '';
    const mine = myYear();
    if (['progress', 'profile', 'settings', 'rewards', 'revise', 'bank'].includes(r.view) || TABS.some(t => t.id === r.view)) {
      if (mine) r.year = mine;
      else if (r.view !== 'home') { swap('#/home'); return; } // choose a class first
    }
    if (r.year && (!yearById(r.year) || yearById(r.year).status !== 'live')) { swap('#/home'); return; } // years marked 'soon' cannot be opened
    // a shared link also settles the class and semester of someone who has not chosen yet
    if (r.year && !mine) { store.set('dq.year', r.year); if (r.sem) store.set('dq.sem.' + r.year, r.sem); }
    const scRun = r.view === 'sc' && r.scTop === 'run' ? (store.get('dq.sc.run', null) || {}).route : r.pr === 'run' ? (store.get('dq.pr.run', null) || {}).route : null;
    if (!mineOnly(r) || (scRun && !mineOnly(scRun))) { S.route = { view: 'other', year: mine, to: scRun || r }; render(); nav.settled(0); return; }
    if (r.view === 'year' || r.view === 'sem') { swap('#/home'); return; } // the old class and semester pages are Home now
    if (r.view === 'courseSemesters') { swap(baseHash(Object.assign({}, r, { courseSem: courseSemOf(r) }), 'course')); return; }
    if (r.view === 'qbank') lastBank(r);
    if (r.course && r.courseSem) store.set(semKey(r), r.courseSem);
    if (r.view === 'topics' && !nav.visiting()) putBank(r.year, { c: r.course, coll: r.coll, cs: r.courseSem }); // a page Home opened leaves the Q Bank's own filters alone
    // a sheet or panel slides over its page, so the page keeps its place underneath
    const base = v => v === 'course' || v === 'topic';
    S.still = how === 'stay' || (!!was && ((base(was.view) && base(r.view) && courseKeyOf(was) === courseKeyOf(r)) || (S.curHash === entry.h && how !== 'tab')));
    S.focusBack = r.view !== 'course' ? '' : was && was.view === 'topic' ? was.topic : how === 'back' && entry.from ? parseHash(entry.from).topic || '' : ''; if (r.view === 'course') delete entry.from;
    S.curHash = entry.h;
    S.route = r;
    if (r.course) {
      const year = yearById(r.year), sem = r.sem ? (year.semesters || []).find(s => s.id === r.sem) : null;
      const course = coursesFor(year, sem).find(c => c.id === r.course);
      if (!course || course.status !== 'live') { swap('#/home'); return; }
      if (!['sc', 'px', 'summary'].includes(r.view)) {
        if (!S.cache[courseKeyOf(r)] && !S_loading[courseKeyOf(r)] && S.prefetchTok) { S.prefetchTok.abort(); S.prefetchTok = null; } // your tap beats background preloading
        if (!S.cache[courseKeyOf(r)]) $app.innerHTML = wrap((r.view === 'qbank' ? tabHead('Q Bank') : '') + '<div class="loading" role="status"><span class="spin" aria-hidden="true"></span>Loading ' + esc(course.title) + ' questions…</div>');
        const selectedCourse = r.courseSem ? courseObj(r) : course;
        try { await loadCourseOnce(courseKeyOf(r), selectedCourse); } catch (e) { if (S.route === r) { $app.innerHTML = wrap((r.view === 'qbank' ? tabHead('Q Bank') : '') + '<p class="banner">Questions could not load. Check your connection and refresh.</p>') + (r.view === 'qbank' ? navHtml('qbank') : ''); nav.lit(); } return; }
        if (S.route !== r) return;
      }
    }
    if (['course', 'topic'].includes(r.view) || (r.view === 'home' && (localStorage.getItem('dom-last') || localStorage.getItem('dom-places') || localStorage.getItem('dq.revise.' + r.year)))) { // Home needs it only for a chapter already started
      await loadStudyLinks(); if (S.route !== r) return; }
    if (['check', 'summary', 'revise'].includes(r.view)) {
      if (!window.DQLearn && !shown) $app.innerHTML = wrap('<div class="loading" role="status"><span class="spin" aria-hidden="true"></span>Loading…</div>');
      try { await Promise.all([loadStudyLinks(), loadLearn()]); await window.DQLearn.ready(r); } catch (e) { if (S.route === r) $app.innerHTML = wrap(crumbs([{ label: 'Study', href: '#/study' }, { label: '' }]) + '<p class="banner">This page could not load. Check your connection and try again.</p>'); return; }
      if (S.route !== r) return;
    }
    if (r.view === 'study') { try { await Promise.all([loadStudyLinks(), loadLearn()]); await loadStudy(); if (S.pickNext) { S.pickNext = false; Object.assign(nav.ui(), { cat: 'sum', sel: [], find: false, marks: false }); } if (S.route === r) await window.DQStudy.ready(r); } catch (e) { if (S.route === r) { $app.innerHTML = wrap(tabHead('Study') + '<p class="banner">Study could not load. Check your connection and refresh.</p>') + navHtml('study'); nav.lit(); } return; } if (S.route !== r) return; }
    if (r.view === 'bank' || (r.view === 'qbank' && S.sheet && S.sheet.kind.indexOf('bk') === 0)) {
      if (!window.DQBank) $app.innerHTML = wrap('<div class="loading" role="status"><span class="spin" aria-hidden="true"></span>Loading…</div>');
      try { await loadBank(); await window.DQBank.ready(r); } catch (e) { if (S.route === r) $app.innerHTML = wrap(crumbs([{ label: 'Q Bank', href: '#/qbank' }, { label: '' }]) + '<p class="banner">This page could not load. Check your connection and try again.</p>'); return; }
      if (S.route !== r) return;
    }
    if (r.view === 'flashcards') { let ok = false; try { await loadCards(); if (S.route === r) ok = await window.DQCards.ready(r); } catch (e) { $app.innerHTML = wrap(tabHead('Flashcards') + '<p class="banner">Flashcards could not load. Check your connection and refresh.</p>') + navHtml('flashcards'); nav.lit(); return; } if (!ok || S.route !== r) return; }
    if (['progress', 'profile', 'settings', 'rewards'].includes(r.view)) {
      if (!shown || !window[MODS[r.view][1]]) $app.innerHTML = wrap(progressHead(r) + '<div class="loading" role="status"><span class="spin" aria-hidden="true"></span>Loading…</div>');
      try { await loadPage(r.view); await window[MODS[r.view][1]].ready(r); } catch (e) { if (S.route === r) $app.innerHTML = wrap(progressHead(r) + '<p class="banner">This page could not load. Check your connection and try again.</p>'); return; }
      if (S.route !== r) return;
    }
    if ((r.course && (courseRootObj(r) || {}).module) || (r.view === 'progress' && !r.page && (store.get('dq.gsl', null) || store.keys('dq.rec.').some(k => /\/gsl-1$/.test(k))))) {
      try { await loadGSL(); await window.DQGSL.ready(r); } catch (e) { if (S.route === r && r.view !== 'progress') $app.innerHTML = wrap(crumbs([{ label: 'Study', href: '#/study' }, { label: '' }]) + '<p class="banner">Sign Language could not load. Check your connection and try again.</p>'); if (r.view !== 'progress') return; }
      if (S.route !== r) return;
    }
    if (r.view === 'account' && !account()) { swap('#/home'); return; }
    if (r.view === 'arena' && arenaOn()) {
      if (!window.DQArenaUI) $app.innerHTML = wrap(tabHead('Arena') + '<div class="loading" role="status"><span class="spin" aria-hidden="true"></span>Loading…</div>') + navHtml(navTab(r));
      try { await loadArena(); await window.DQArenaUI.ready(r); } catch (e) { if (S.route === r) { $app.innerHTML = wrap(tabHead('Arena') + '<p class="banner">Arena could not load. Check your connection and try again.</p>') + navHtml('arena'); nav.lit(); } return; }
      if (S.route !== r) return;
    }
    if (r.view === 'px') {
      let ok = false; if (!window.DQPrac) $app.innerHTML = wrap('<div class="loading" role="status"><span class="spin" aria-hidden="true"></span>Loading practicals…</div>');
      try { await loadPrac(); ok = await window.DQPrac.ready(r); } catch (e) { if (S.route === r) { $app.innerHTML = wrap(crumbs([{ label: 'Q Bank', href: '#/qbank' }, { label: '' }]) + '<p class="banner">Practicals could not load. Check your connection and try again.</p>'); } return; }
      if (S.route !== r) return; if (!ok) { nav.back('#/qbank'); return; }
    }
    if (r.view === 'sc') { if (!(await scRefresh(true)) || S.route !== r) return; nav.settled(entry.y); return; }
    if (r.view === 'quiz' && !S.attempt) {
      // the page was reloaded or dropped in the middle of a session: open that session again, not Home
      const list = savedAttempts().filter(a => mineOnly(a.route)); let live = ''; try { live = sessionStorage.getItem('dq.live') || ''; } catch (e) { }
      const last = list.find(a => slotOf(a) === live) || list.filter(a => a.keep !== true).sort((x, y) => (y.savedAt || 0) - (x.savedAt || 0))[0];
      if (last && !S.autoResumed) { S.autoResumed = true; resumeSaved(slotOf(last)); return; }
      nav.back(); return;
    }
    if ((r.view === 'results' || r.view === 'review') && !(await lastResult(r.att))) { if (S.route === r) nav.back('#/qbank'); return; }
    if (S.route !== r) return;
    if (r.view === 'results' || r.view === 'review') { await Promise.all([loadStudyLinks(), loadLearn(), dataForAttempt(S.last.a).tells ? loadGSL() : 0]).catch(() => {}); if (S.route !== r) return; }
    render();
    nav.settled(['summary', 'revise'].includes(r.view) ? window.DQLearn.place(r, entry.y, S.still || !!entry.sheet) : entry.y);
    if (S.focusBack) { const el = document.querySelector('[data-topic="' + CSS.escape(S.focusBack) + '"]'); if (el) el.focus({ preventScroll: true }); }
    if (S.afterRoute) S.afterRoute();
    if (S.cheer) setTimeout(cheer, 700);
    if (r.year && (r.view === 'home' || r.view === 'qbank')) prefetchCourses(r);
    if (r.view === 'quiz') { S.autoResumed = false; try { sessionStorage.setItem('dq.live', slotOf(S.attempt)); } catch (e) { } Promise.all([loadStudyLinks(), loadLearn()]).catch(() => {}); startTimer(); }
  }

  /* ---------- data loading + normalisation ---------- */
  async function getJSON(url, low) { const pubd = PUB() && PUB().file(url); if (pubd) return pubd; const res = await fetch(url, low ? { cache: 'no-cache', priority: 'low', signal: low } : { cache: 'no-cache' }); if (!res.ok) throw new Error(url); return PUB() ? PUB().patch(url, await res.json()) : res.json(); }
  const S_loading = {};
  function loadCourseOnce(key, course, low) {
    const old = S.stale === key && !(S.route && ['quiz', 'results', 'review'].includes(S.route.view)); // corrected while a session on it was open: read again now
    if (S.cache[key] && !old) return Promise.resolve(S.cache[key]);
    if (!S_loading[key]) S_loading[key] = loadCourse(key, course, low).then(d => { if (S.stale === key) S.stale = ''; return d; }, e => { if (S.cache[key]) return S.cache[key]; throw e; }).finally(() => { delete S_loading[key]; });
    return S_loading[key];
  }
  function conserveData() {
    const c = navigator.connection;
    return (store.get('dq.packs', {}) || {}).saver || c && (c.saveData || /^(slow-)?2g$/.test(c.effectiveType));
  }
  function prefetchCourses(r) {
    if (conserveData()) return;
    const year = yearById(r.year); if (!year) return;
    const sems = r.sem ? [(year.semesters || []).find(s => s.id === r.sem)] : [semOf(year)];
    // warm the cache quietly, one course at a time and at low priority, so a tap opens instantly
    const todo = [];
    sems.forEach(sem => coursesFor(year, sem).filter(c => c.status === 'live' && !c.semesters).forEach(c => todo.push([courseKeyOf(Object.assign({}, r, { sem: sem ? sem.id : undefined, course: c.id })), c])));
    const tok = S.prefetchTok = new AbortController();
    const next = () => { if (S.prefetchTok !== tok || tok.signal.aborted || !todo.length) return; const [k, c] = todo.shift(); loadCourseOnce(k, c, tok.signal).catch(() => {}).then(next); };
    setTimeout(() => ('caches' in window && navigator.serviceWorker && navigator.serviceWorker.controller ? loadPacks().then(() => window.DQPacks.prepare()).catch(() => {}) : Promise.resolve()).then(next), 600); // saved for offline use first (packs.js), then read from there
  }
  async function loadCourse(key, course, low) {
    const get = u => getJSON(u, low);
    if (S.cache[key] && S.stale !== key) return S.cache[key];
    const data = { key, course, topics: [], past: [], curated: [], checks: [] }, hidden = new Set();
    // fetch every file of the course at once (was one after another: slow on mobile data)
    const groupsP = get('data/topic-groups.json').catch(() => ({ systems: {} })), papersP = get('data/papers.json').catch(() => ({ papers: {} }));
    const files = await Promise.all((course.systems || []).map(sys => Promise.all([
      sys.topics ? get(sys.topics) : Promise.resolve([]),
      Promise.all((sys.past || []).map(get)),
      Promise.all((sys.curated || []).map(get)),
      Promise.all((sys.checks || []).map(u => get(u).catch(() => ({})))) // practice still opens if only the checks fail
    ])));
    (course.systems || []).forEach((sys, si) => {
      const [topics, pastFiles, curFiles, checkFiles] = files[si];
      topics.sort((a, b) => (a.order || 0) - (b.order || 0)).forEach(t => { if (course.onlyTag ? t.tag !== course.onlyTag : t.tag) { if (!course.onlyTag) hidden.add(t.id); return; } data.topics.push({ id: t.id, title: t.title, short: t.short || t.title, subtitle: t.subtitle || '', tag: course.onlyTag ? '' : (t.tag || ''), sys: sys.id, sysTitle: sys.title, group: t.group || '' }); });
      pastFiles.forEach(j => (j.sets || []).forEach(set => (set.questions || []).forEach(q => data.past.push(normPast(set.origin ? Object.assign({ origin: set.origin }, q) : q, sys.id)))));
      curFiles.forEach(j => { if (j.tells) data.tells = j.tells; }); curFiles.forEach(j => (j.questions || []).forEach(q => data.curated.push(normCurated(q, sys.id))));
      checkFiles.forEach(j => (j.questions || []).forEach(q => data.checks.push(Object.assign(normPast(q, sys.id), { src: 'check', slug: q.chapter || q.topicId, sec: q.section, goal: q.objective }))));
    });
    const known = new Set(data.topics.map(t => t.id));
    if (course.onlyTag) { data.past = data.past.filter(q => known.has(q.topic)); data.curated = data.curated.filter(q => known.has(q.topic)); }
    // a later year does not list the earlier year's topics (e.g. HB1 osteology in HB2 anatomy)
    else if (hidden.size) { data.past = data.past.filter(q => !hidden.has(q.topic)); data.curated = data.curated.filter(q => !hidden.has(q.topic)); }
    [...data.past, ...data.curated].forEach(q => { if (!known.has(q.topic)) { q.topic = 'other-' + q.sys; } });
    (course.systems || []).forEach(sys => {
      if ([...data.past, ...data.curated].some(q => q.topic === 'other-' + sys.id)) data.topics.push({ id: 'other-' + sys.id, title: 'Other ' + sys.title + ' questions', short: 'Other', sys: sys.id, sysTitle: sys.title });
    });
    // merge small related subtopics for display (data/topic-groups.json); questions keep their original topic in q.topic0
    const G = await groupsP; Object.assign(S.tmap, G.was || {}); // topics that were merged once and are separate again
    const groups = G.systems || {}, toGroup = {}, made = {}, merged = [];
    Object.keys(groups).forEach(sid => groups[sid].forEach(g => g.members.forEach(m => { toGroup[sid + '|' + m] = g; })));
    data.topics.forEach(t => {
      const g = toGroup[t.sys + '|' + t.id];
      if (!g) { merged.push(t); return; }
      const k = t.sys + '|' + g.id;
      if (!made[k]) { made[k] = { id: g.id, title: g.title, short: g.title, tag: t.tag, sys: t.sys, sysTitle: t.sysTitle, includes: [] }; merged.push(made[k]); }
      made[k].includes.push({ id: t.id, title: t.title });
      S.tmap[t.id] = g.id;
    });
    data.topics = merged;
    [...data.past, ...data.curated, ...data.checks].forEach(q => { const g = toGroup[q.sys + '|' + q.topic]; if (g) { q.topic0 = q.topic; q.topic = g.id; } });
    data.byId = {}; if (course.module) curKnown(data);
    [...data.past, ...data.curated, ...data.checks].forEach(q => { data.byId[q.id] = q; });
    if (PUB()) PUB().course(data); // published corrections and new questions, before anything is counted
    // Keep historical attempts readable in byId while excluding faculty holds from new pools.
    data.past = data.past.filter(q => !isHeld(q.id));
    const has = new Set(data.past.map(q => q.id));
    data.papers = ((await papersP).papers[key] || []).map(p => ({ id: p.id, title: 'Paper ' + p.id.replace(/\D/g, ''), q: p.q.filter(id => has.has(id)) })).filter(p => p.q.length);
    S.cache[key] = data;
    return data;
  }
  // Held in the files, unless staff have published a checked version since; or withdrawn by staff after this release.
  const PUB = () => window.DQPub, isHeld = id => PUB() ? PUB().gone('q:' + id) || (facultyHolds.has(id) && !PUB().live('q:' + id)) : facultyHolds.has(id);
  const facultyHolds = new Set(['ana-gpq-23', 'ana-gpq-74', 'ana-gpq-156', 'ana-gpq-147', 'bio-025', 'bio-057', 'bio-908', 'ana-ms15-39', 'ana-ms15-56', 'ana-osa-98', 'ana-gpq-169', 'ana-mic-sa-j-39', 'bio-215', 'bio-259', 'bio-029', 'bio-913', 'bio-440', 'bio-365', 'bio-428', 'bio-327', 'bio-408', 'bio-420', 'phy-renal-344', 'phy-senses-496']);
  // Sign Language: every approved answer with the signs it can stand for, so a wrong answer can be matched to the sign it does mean.
  function curKnown(data) { const m = new Map(); data.curated.filter(q => q.sign).forEach(q => { q.known = m; q.of = data; q.parts[0].accept.concat(q.parts[0].answer).forEach(a => { const k = window.DQMark.norm(a); if (!m.has(k)) m.set(k, []); if (!m.get(k).includes(q.id)) m.get(k).push(q.id); }); }); }
  function normPast(q, sys) {
    const tf = q.type === 'true-false';
    return {
      id: q.id, src: 'past', sys, type: tf ? 'tf' : q.type === 'typed' ? 'typed' : 'sba', stem: q.stem, stemHtml: q.stemHtml || '', parts: q.parts || null, whyHtml: q.whyHtml || '',
      opts: (q.options || []).map((o, i) => ({ k: o.label || LET[i], t: o.text != null ? o.text : String(o), html: o.html || '' })),
      ans: q.correctAnswer, tf: q.answerByOption || null, note: answerNote(q.origin),
      why: q.why || '', remember: q.remember || '', checking: !!q.checking, also: q.alsoCorrect || [], notes: q.notes || {}, topic: q.topicId, sub: q.subtopic || '',
      diff: q.difficulty || 'medium', lock: lockedOrder(q), figs: normFigs(q), sign: !!q.sign, hint: q.hint || '', look: q.look || null,
    };
  }
  // "None of the above" only makes sense last, so those choices never move, whatever the question file says.
  const lockedOrder = q => !!q.lockOrder || (q.options || []).some(o => /^\s*(all|none|both|neither|any)\s+of\b/i.test(typeof o === 'string' ? o : o.text || ''));
  // Where a question came from stays in the data for review. Students see only how its answer was reached.
  const answerNote = o => { const at = String(o || '').search(/\. /); return at < 0 ? '' : o.slice(at + 2); };
  // Maths questions carry MathML built with the data; the plain text stays for reports and older attempts.
  function stemHtml(q) { return q.stemHtml || esc(q.stem); }
  function optHtml(o) { return o.html || esc(o.t); }
  function normFigs(q) { return [].concat(q.images || q.image || []).map(x => typeof x === 'string' ? { src: x } : x).filter(x => x && x.src); }
  // Some signs are drawn more than once in the book. A session shows one drawing, and always the same one.
  const figsOf = (q, a) => !q.sign || q.figs.length < 2 ? q.figs : [q.figs[[...((a && a.id) || '') + q.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % q.figs.length]];
  function figHtml(q, small, a) {
    if (!q.figs || !q.figs.length) return '';
    return figsOf(q, a).map(f => '<figure class="qfig' + (small ? ' sm' : '') + (q.sign ? ' sign' : '') + '"><button class="figbtn" data-a="zoom" data-src="' + esc(f.src) + '" aria-label="Enlarge image"><img src="' + esc(f.src) + '" alt="' + esc(f.alt || 'Question image') + '" decoding="async"' + (f.w ? ' width="' + f.w + '" height="' + f.h + '"' : '') + '></button>' + (f.caption ? '<figcaption>' + esc(f.caption) + '</figcaption>' : '') + '</figure>').join('');
  }
  function prefetchFigs(a) {
    if (!a) return;
    for (let j = 1; j <= 2; j++) { const id = a.qids[a.idx + j]; if (!id) break; const q = qOf(id); (q && figsOf(q, a) || []).forEach(f => { const im = new Image(); im.decoding = 'async'; im.src = f.src; }); }
  }
  function normCurated(q, sys) {
    if (q.type === 'true-false' || q.type === 'single-best' || q.type === 'typed') return Object.assign(normPast(q, sys), { src: 'curated' });
    return {
      id: q.id, src: 'curated', sys, type: 'sba', stem: q.stem,
      opts: (q.options || []).map((o, i) => ({ k: LET[i], t: typeof o === 'string' ? o : o.text })),
      ans: q.answer, tf: null, why: q.why || '', notes: q.notes || {},
      topic: q.topicId, sub: q.subtopic || '', diff: q.difficulty || 'medium', lock: lockedOrder(q), figs: normFigs(q),
    };
  }
  function currentData() { return S.route && S.route.course ? S.cache[courseKeyOf(S.route)] : null; }
  function dataForAttempt(a) { return S.cache[a.courseKey]; }

  /* ---------- what each student last used in the Q Bank ----------
     dq.qbank.<class> = { c: course, coll: collection, view: 'topic' or 'paper' }   dq.csem.<course> = semester of a course that has two */
  const bankOf = y => store.get('dq.qbank.' + y, null) || {}, putBank = (y, x) => store.set('dq.qbank.' + y, Object.assign(bankOf(y), x));
  const semKey = r => 'dq.csem.' + r.year + (r.sem ? '.' + r.sem : '') + '/' + r.course;
  function courseSemOf(r) { const list = (courseRootObj(r) || {}).semesters || [], k = store.get(semKey(r), ''); return (list.find(s => s.id === k) || list[0] || {}).id; }
  // The Q Bank tab opens on the course used last. Without one it shows the course covers.
  function lastBank(r) {
    const y = yearById(r.year), sem = semOf(y), b = bankOf(r.year), c = coursesFor(y, sem).find(x => x.id === b.c && x.status === 'live'); if (!c) return;
    Object.assign(r, { sem: sem ? sem.id : undefined, course: c.id, coll: c.quizzes ? undefined : b.coll === 'curated' ? 'curated' : 'past' });
    if (c.semesters) { const own = c.semesters.find(s => s.id === b.cs); r.courseSem = own ? own.id : courseSemOf(r); if (!own) putBank(r.year, { cs: r.courseSem }); }
  }

  /* ---------- shared chrome ---------- */
  // This is a convenience flag, not authorization. The reports API validates ADMIN_KEY.
  function adminUnlocked() { try { return localStorage.getItem('dq.adminVerified') === '1' && !!localStorage.getItem('dq.adminKey'); } catch { return false; } }
  function syncAdminShortcut() { const el = document.getElementById('adminShortcut'); if (el) { el.hidden = !adminUnlocked(); el.style.display = el.hidden ? 'none' : ''; } }
  function openAdminReports() { location.assign('./reports.html'); }
  function adminMenuAvailable() { return !!S.route && !['quiz','sc'].includes(S.route.view) && !S.sheet; }
  // The logo is on Home only. Each main tab has its own title (tabHead); pages inside a tab start with the back arrow.
  const SETBTN = '<button class="iconbtn" data-a="appearance" aria-label="Appearance">' + I.sliders + '</button>';
  function topbar() {
    if (S.route && S.route.view !== 'home') return '';
    return '<header class="topbar"><a class="brand" href="#/home" style="-webkit-touch-callout:none;user-select:none;-webkit-user-select:none" aria-label="DOMiNANCE home"><span class="word" aria-hidden="true">DOM<i>i</i>NANCE</span></a>' + SETBTN + '</header>';
  }
  function tabHead(title, right) { return '<header class="topbar"><h1 class="tabtitle">' + title + '</h1>' + (right || SETBTN) + '</header>'; }
  function crumbs(items) {
    const parent = items.length > 1 ? items[items.length - 2].href : '#/home';
    if (nav.ext()) return '<nav class="crumbs" aria-label="Breadcrumb"><a class="back" data-a="back" href="' + parent + '" aria-label="Back to the Breakdown">' + I.back + '</a><a data-a="back" href="' + parent + '">Breakdown</a></nav>';
    const up = items.slice(0, -1);
    return '<nav class="crumbs" aria-label="Breadcrumb"><a class="back" data-a="back" href="' + parent + '" aria-label="Back">' + I.back + '</a>' +
      up.map((it, i) => '<a href="' + it.href + '">' + esc(it.label) + '</a>' + (i < up.length - 1 ? '<span class="sep">›</span>' : '')).join('') + '</nav>';
  }
  function trail(r, upto) {
    const year = yearById(r.year), tab = TABS.find(t => t.id === nav.tab()) || TABS[0], out = [{ label: tab.label, href: '#/' + tab.id }];
    if (upto === 'year') return out;
    if (upto === 'sem') { const sem = year.semesters.find(s => s.id === r.sem); return out.concat({ label: sem ? sem.title : r.sem, href: '#/' + year.id + '/' + r.sem }); }
    const root = courseRootObj(r);
    // in the Q Bank a course opens on its questions, so there is no course page in between
    const direct = nav.tab() === 'qbank' && upto !== 'course';
    if (!direct) out.push({ label: root.title, href: baseHash(r, 'course') });
    if (upto === 'course') return out;
    out.push({ label: COLL[r.coll], href: baseHash(r, 'topics') });
    if (upto === 'topics') return out;
    return out;
  }
  function courseRootObj(r) { const y = yearById(r.year), sem = r.sem ? y.semesters.find(s => s.id === r.sem) : null; return coursesFor(y, sem).find(c => c.id === r.course); }
  function courseObj(r) {
    const c = courseRootObj(r);
    if (c && c.semesters && r.courseSem) {
      const s = c.semesters.find(x => x.id === r.courseSem);
      return s ? Object.assign({}, c, s, { title: c.title + ' · ' + s.title }) : c;
    }
    return c;
  }
  function wrap(inner, foot) { return '<div class="wrap" id="main">' + inner + (foot ? '<p class="foot">DOMiNANCE · Understand • Practise • Master</p>' : '') + '</div>'; }

  /* ---------- unfinished sessions ----------
     dq.save.<slot> holds a session while it is open. keep: true means the student ticked "Save session for later"; keep: false
     means it is open now, or was cut off (a closed tab, a dead battery) and can be recovered; no keep at all is a session from
     an older version, which counts as saved. Leaving without saving deletes it and lists its id in dq.left, so that a copy
     still open in another tab cannot bring it back. */
  const saveKey = slot => 'dq.save.' + slot;
  const slotOf = a => a.slot || a.courseKey;
  const newId = () => 'at-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
  const hasLeft = a => !!a.id && store.get('dq.left', []).includes(a.id);
  function persistAttempt() { const a = S.attempt; if (a && !a.finished && !hasLeft(a)) { a.savedAt = Date.now(); store.set(saveKey(slotOf(a)), a); } }
  function abandon(slot) { const a = store.get(saveKey(slot), null); store.del(saveKey(slot)); if (a && a.id) store.set('dq.left', [a.id].concat(store.get('dq.left', [])).slice(0, 60)); }
  function savedAttempts() { return store.keys('dq.save.').map(k => store.get(k, null)).filter(a => a && a.qids && !a.finished && !hasLeft(a) && courseFromKey(a.courseKey || '')); }
  const answeredIn = a => a.qids.filter(id => isAnswered(id, a)).length;
  function myYear() { const y = store.get('dq.year', null); return y && yearLive(y) ? y : null; }
  function semOf(y) { return y.semesters ? y.semesters.find(s => s.id === store.get('dq.sem.' + y.id, '')) || y.semesters[0] : null; }
  function yearLive(id) { const y = yearById(id); return !!y && y.status === 'live'; }
  // A session that was cut off is offered on its own, apart from the sessions the student chose to save.
  function recoverStrip(year, ck) {
    const a = savedAttempts().filter(x => x.keep === false && mineOnly(x.route) && x.route.year === year && (!ck || x.courseKey === ck) && x.qids.some(id => isAnswered(id, x))).sort((x, y) => y.savedAt - x.savedAt)[0];
    return a ? '<section class="recover"><span class="txt"><b>Your last session was interrupted</b><small>' + esc(a.label) + ' · ' + answeredIn(a) + ' of ' + a.qids.length + ' answered</small></span><button class="btn primary small" data-a="resume" data-k="' + esc(slotOf(a)) + '">Recover</button><button class="iconbtn" data-a="discard" data-k="' + esc(slotOf(a)) + '" aria-label="Do not recover it">' + I.x + '</button></section>' : '';
  }

  /* ---------- views: home / year / semester / course ---------- */
  function installRow() { return window.DQI && !window.DQI.standalone() ? '<button class="installrow" data-a="install"><span class="ii">' + I.phone + '</span><span><b>Install the DOMiNANCE app</b><small>Opens from your home screen, full screen, and works offline</small></span></button>' : ''; }
  function adminFoot() { return '<p class="foot" id="adminShortcut"' + (adminUnlocked() ? '' : ' hidden style="display:none"') + '><a href="./reports.html" style="color:inherit">Reports centre · Admin</a></p>'; }
  // First visit: class, then semester where the class has two. The name is optional.
  function viewWelcome() {
    if (account() && !window.DQAccount.signed() && !S.acctGuest && !S.pickYear) return wrap(topbar() + '<section class="hero"><h1>Study, Practise, <span>Excel.</span></h1><p class="lead">Past questions and DOMiNANCE Originals, sorted by topic, with every answer explained.</p></section>' + window.DQAccount.card() + window.DQAccount.ways(true) + installRow() + adminFoot(), true);
    const y = S.pickYear && yearById(S.pickYear), name = store.get('dq.name', '');
    const choices = y ? y.semesters.map(s => '<button class="year" data-a="picksem" data-v="' + esc(s.id) + '"><b>' + esc(s.title.replace(/ semester/i, '')) + '</b><span>semester</span></button>').join('')
      : S.catalog.years.map(x => x.status === 'live'
        ? '<button class="year" data-a="pickyear" data-v="' + x.id + '"><b>' + esc(x.title) + '</b><span>' + esc(x.subtitle) + '</span></button>'
        : '<div class="year soon" aria-disabled="true"><b>' + esc(x.title) + '</b><span>' + esc(x.subtitle) + '</span><span class="badge" style="margin-top:6px;align-self:flex-start">Soon</span></div>').join('');
    return wrap(topbar() + '<section class="hero"><h1>Study, Practise, <span>Excel.</span></h1><p class="lead">Past questions and DOMiNANCE Originals, sorted by topic, with every answer explained.</p></section>' +
      (y ? '' : '<label class="lbl" for="myname">First name (optional)</label><input id="myname" class="tin namein" maxlength="24" autocomplete="given-name" value="' + esc(name) + '">') +
      '<h2>' + (y ? 'Which semester are you in?' : 'Choose your year') + '</h2><div class="years' + (y ? ' two' : '') + '">' + choices + '</div><p class="empty backsoon">' + (y ? 'You can change this in Settings.' : 'Your name stays on this device.') + '</p>' + installRow() + adminFoot(), true);
  }
  // Suggested first session for each class. Every id here must exist in the catalogue and topic groups.
  const QUICK = { hb2: { course: 'physiology', courseTitle: 'Physiology', coll: 'curated', sys: 'cvs', topic: 'cardiac-cycle', title: 'The Cardiac Cycle' },
    hb1: { sem: 'sem1', course: 'bmc', courseTitle: 'Basic Medical Chemistry', coll: 'curated', topic: 'bmc-alkenes', title: 'Alkenes' } };
  const HEART = '<svg class="art" viewBox="0 0 180 180" aria-hidden="true"><defs><linearGradient id="hh-red" x1="0" x2="1" y2=".4"><stop stop-color="#ffb098"/><stop offset=".42" stop-color="#fa5d65"/><stop offset="1" stop-color="#ae213f"/></linearGradient><linearGradient id="hh-blue"><stop stop-color="#c7f1ff"/><stop offset=".5" stop-color="#62b5ff"/><stop offset="1" stop-color="#315ad7"/></linearGradient></defs><circle cx="95" cy="90" r="77" stroke="#ffffff33" fill="none" stroke-dasharray="2 5"/><circle cx="95" cy="90" r="67" fill="#e0edff0a" stroke="#ffffff22"/><path d="M2 95h19l5-10 6 28 6-45 6 26h86l5-12 6 26 6-45 5 32h28" fill="none" stroke="#ffdb77" stroke-width="2"/><g transform="rotate(-12 93 93)"><path d="M60 84V37h15v44" fill="url(#hh-blue)"/><path d="M78 81Q65 25 108 38q21 6 14 43m-28-41-2-17m14 18 4-16m6 21 11-13" stroke="#e94e60" fill="none" stroke-width="10"/><path d="M78 78Q66 25 105 38q22 4 16 43" stroke="url(#hh-red)" fill="none" stroke-width="19"/><path d="M75 70C45 47 37 97 60 115C77 131 107 159 124 146C147 127 143 86 120 70Q102 51 75 70Z" fill="url(#hh-red)"/><path d="M74 78Q63 45 81 55L95 76C107 80 119 110 123 146Q93 119 75 105Q57 98 74 78" fill="#f85466"/><path d="M67 90Q101 95 106 71Q108 57 139 59L141 71Q122 70 120 79Q105 103 72 106Z" fill="#b82143"/><path d="M82 84Q102 50 133 54L138 66Q108 65 102 96Z" fill="url(#hh-blue)"/><path d="M68 86Q89 74 109 99T125 144M107 98L89 103 84 114M112 112L109 124M91 87Q74 104 63 98M120 130L128 122" stroke="#ffd6b3" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M58 75Q45 87 58 102M75 48Q77 40 87 38" stroke="#ffd5c9" stroke-width="4" stroke-linecap="round" fill="none"/></g></svg>';
  function courseGrid(y) {
    const sem = semOf(y), list = coursesFor(y, sem);
    return '<div class="mycourses">' + list.map(c => {
      const inner = artOf(c) + '<span class="ct">' + esc(c.title) + '</span>', cls = 'mc c-' + tintOf(c, list);
      return c.status === 'live' ? '<a class="' + cls + '" href="' + courseLink(y, sem, c) + '">' + inner + '</a>' : '<div class="' + cls + ' soon" aria-disabled="true">' + inner + '<span class="cs">Soon</span></div>';
    }).join('') + '</div>';
  }
  // 'hb2/biochemistry.sem1' → { title, href }
  function courseFromKey(ck) {
    const [ys, cs] = String(ck).split('/').map(x => x.split('.')), y = yearById(ys[0]); if (!y || !cs) return null;
    const r = { year: ys[0], sem: ys[1], course: cs[0], courseSem: cs[1] };
    const root = courseRootObj(r); return root && root.status === 'live' && yearLive(ys[0]) ? { title: courseObj(r).title, href: baseHash(r, 'course') } : null;
  }
  /* Everything the student started and has not finished, newest first. Only real records count:
     saved quizzes and checks, a Steeplechase run, Breakdowns left partway and a Rapid Revision session. */
  function unfinished(year, ck) {
    const out = savedAttempts().filter(a => a.keep !== false && mineOnly(a.route) && a.route.year === year && (!ck || a.courseKey === ck)).map(a => {
      const c = courseRootObj(a.route), done = a.qids.filter(id => isAnswered(id, a)).length;
      return { icon: I[c && c.icon] ? c.icon : 'book', title: a.label, sub: a.check ? COLL.check : a.courseTitle + ' · ' + collName(a.coll), done, total: a.qids.length, text: done + ' of ' + a.qids.length + ' answered', at: a.savedAt || 0, act: 'resume', k: slotOf(a), drop: true };
    });
    const R = store.get('dq.sc.run', null);
    if (R && R.v === 2 && R.route && R.keys && mineOnly(R.route) && R.route.year === year && (!ck || courseKeyOf(R.route) === ck)) {
      const total = R.flat ? R.flat.length : R.keys.length, at = Math.min(total, (R.flat ? R.pos : R.idx) || 0);
      out.push({ icon: 'microscope', title: R.label, sub: 'Steeplechase', done: at, total, text: (R.flat ? 'Question ' : 'Station ') + Math.min(total, at + 1) + ' of ' + total, at: R.started || 0, act: 'scgo', k: '' });
    }
    const X = store.get('dq.pr.run', null); // a practical; in a simulation the clock says which station it is
    if (X && X.ids && X.route && mineOnly(X.route) && X.route.year === year && (!ck || courseKeyOf(X.route) === ck)) {
      const total = X.ids.length, at = X.mode === 'exam' ? Math.min(total, Math.floor((Date.now() - X.t0) / (X.secs * 1000))) : X.idx;
      out.push({ icon: 'microscope', title: X.label, sub: X.mode === 'exam' ? 'Practical simulation' : 'Practical', done: at, total, text: at >= total ? 'Time is up. See your result' : 'Station ' + (at + 1) + ' of ' + total + (X.mode === 'exam' ? ', clock running' : ''), at: X.started || 0, act: 'go', k: '#/practical/run' });
    }
    const G = (store.get('dq.gsl', null) || {}).run; // a sign lesson, a recall round or the sentence exercises
    if (G && G.route && mineOnly(G.route) && G.route.year === year && (!ck || courseKeyOf(G.route) === ck)) out.push({ icon: 'hand', title: G.label, sub: 'Sign Language', done: G.i, total: G.n, text: (G.phase === 'check' ? 'Check ' : '') + (G.i + 1) + ' of ' + G.n, at: G.at || 0, act: 'go', k: baseHash(G.route, 'course') + '/' + G.page });
    const F = window.DQCore.pending(); // a flashcard session, kept card by card
    if (F && !ck) { const free = F.mode === 'free', total = free ? F.list.length : F.rn || 1, done = free ? F.pos : F.rd || 0; out.push({ icon: 'cards', title: F.label || (F.mode === 'learn' ? 'New cards' : 'Smart Review'), sub: 'Flashcards', done, total, text: F.stage === 'round' ? 'Round ' + F.round + ' done' : 'Card ' + Math.min(total, done + 1) + ' of ' + total, at: F.tick || F.at, act: 'go', k: '#/flashcards/run' }); }
    readingAll(year).filter(b => !ck || b.ck === ck).forEach(b => out.push({ icon: 'study', title: b.title, sub: 'Breakdown', done: b.pct, total: 100, text: b.left, at: b.at, act: 'read', k: b.href }));
    const v = store.get('dq.revise.' + year, null); // a Rapid Revision session that was read into and not finished
    if (v && !v.end && v.at && Array.isArray(v.ids) && (!ck || v.ids.some(k => k.startsWith(ck + '/')))) {
      const i = Math.max(0, v.ids.findIndex(k => k.endsWith('/' + v.at.c)));
      out.push({ icon: 'list', title: 'Rapid Revision', sub: ((S.reading || {})[v.at.c] || {}).title || 'Summaries', done: i, total: v.ids.length, text: 'Topic ' + (i + 1) + ' of ' + v.ids.length, at: v.seen || v.started || 0, act: 'go', k: '#/study/revise' });
    }
    return out.sort((a, b) => b.at - a.at);
  }
  /* Chapters started and not finished, newest first. The reader keeps a place for every chapter in dom-places
     { chapter: { id: section, off, at, pct, end } }; before that it kept only the last one, in dom-last, which still counts. */
  function readingAll(year) {
    const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
    const places = Object.assign({}, get('dom-places')), last = get('dom-last'), seen = get('dom-completed') || [], had = !!Object.keys(places).length;
    if (last && last.slug && !places[last.slug]) places[last.slug] = { id: last.id, at: last.at };
    return Object.keys(places).map(slug => {
      const p = places[slug] || {}, ch = S.reading && S.reading[slug], ck = ch && Object.keys(S.links || {}).find(k => S.links[k].topics.includes(slug));
      if (!ck || p.end || routeFromKey(ck).year !== year || !mineOnly(routeFromKey(ck)) || (Array.isArray(seen) && seen.includes(slug))) return null;
      const at = ch.sections.findIndex(x => x[0] === p.id); if (at < 0 || at === ch.sections.length - 1 || (at === 0 && p.pct != null && p.pct < 2)) return null; // finished, or not really started
      // the reader's own percentage when it has one; otherwise worked out from the words after that section
      const words = l => l.reduce((n, x) => n + x[1], 0), all = words(ch.sections), pct = p.pct != null ? Math.min(99, Math.round(p.pct)) : Math.round((all - words(ch.sections.slice(at))) / all * 100);
      return { ck, slug, title: ch.title, pct, left: 'About ' + Math.max(1, Math.round(all * (100 - pct) / 100 / 200)) + ' min left', at: p.at || 0, href: readHref(ck, slug, had && p.off != null ? '' : p.id) }; // the reader opens a saved chapter at its exact place
    }).filter(Boolean).sort((a, b) => b.at - a.at);
  }
  const readingNow = year => readingAll(year)[0] || null;
  // Most chapters carry their topic's id. A large topic can have several: data/study.json then gives each one's topic (of), system (sys) and address (sites).
  const chapterTopic = (ck, s) => (S.links[ck].of || {})[s] || s, siteOf = (ck, s) => (S.links[ck].sites || {})[s] || S.links[ck].site;
  const readHref = (ck, slug, sec) => siteOf(ck, slug).replace('#', '?back=' + encodeURIComponent(location.hash) + '#') + slug + (sec ? '?section=' + encodeURIComponent(sec) : '');
  const dueCourses = year => recordedCourses(year).filter(ck => mineOnly(routeFromKey(ck))).map(ck => ({ ck, n: dueIds(ck).length, c: courseFromKey(ck) })).filter(x => x.n).sort((a, b) => b.n - a.n);
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  // arena.js sets window.DQArena.home() to { title, sub, href } while a challenge or a match is waiting.
  function arenaNow() { try { const a = window.DQArena && window.DQArena.home && window.DQArena.home(); if (a && a.title && a.href) return a; } catch (e) { } return { title: 'Challenge a friend', sub: arenaOn() ? 'Live or in your own time' : 'Opening later', href: '#/arena' }; }
  function forYou(y) {
    const open = unfinished(y.id), now = open[0], due = dueCourses(y.id), n = due.reduce((k, x) => k + x.n, 0), cards = cardsDue(), any = recordedCourses(y.id).length, arena = arenaNow();
    const card = (cls, attr, icon, label, title, sub, bar) => '<button class="fy ' + cls + '" ' + attr + '><span class="fi">' + icon + '</span><span class="fl">' + label + '</span><b>' + esc(title) + '</b><small>' + esc(sub) + '</small>' + (bar == null ? '' : '<i class="fbar" aria-hidden="true"><i style="width:' + Math.max(3, bar) + '%"></i></i>') + '</button>';
    const first = now ? card('go', 'data-a="' + now.act + '" data-k="' + esc(now.k) + '"', I.play, 'Continue', now.title, now.text, Math.round(now.done / Math.max(1, now.total) * 100))
      : n ? card('go', due.length === 1 ? 'data-a="reviewdue" data-k="' + esc(due[0].ck) + '"' : 'data-a="sheet" data-v="due"', I.refresh, 'Review', 'Review mistakes', qs(n) + ' due')
      : any || !QUICK[y.id] ? card('go', 'data-a="go" data-k="#/qbank"', I.play, 'Practise', 'Pick a topic', 'Nothing unfinished')
      : card('go', 'data-a="quick"', I.play, 'Start', 'Get Started', QUICK[y.id].title);
    return '<div class="foryou"><div class="fywrap">' + first + (open.length > 1 ? '<button class="more" data-a="sheet" data-v="unfinished" aria-label="' + plural(open.length - 1, 'more unfinished activity').replace('activitys', 'activities') + '. Show all">+' + (open.length - 1) + '</button>' : '') + '</div>' +
      card('cards', 'data-a="go" data-k="' + (cards ? '#/flashcards/due/review' : '#/flashcards') + '"', I.cards, 'Flashcards', cards ? plural(cards, 'card') + ' due' : 'All caught up', cards ? 'Review now' : 'Open your decks') +
      card('arena', 'data-a="go" data-k="' + esc(arena.href) + '"', I.arena, 'Arena', arena.title, arena.sub) + '</div>';
  }
  function unfinishedRows(list) {
    return '<div class="tiles">' + list.map(x => '<div class="unf"><button class="tile" data-a="' + x.act + '" data-k="' + esc(x.k) + '">' + seal(x.icon) + '<span class="txt"><b>' + esc(x.title) + '</b><small>' + esc(x.sub) + ' · ' + esc(x.text) + '</small></span>' + I.chev + '</button>' + (x.drop ? '<button class="iconbtn" data-a="discard" data-k="' + esc(x.k) + '" aria-label="Discard ' + esc(x.title) + '">' + I.x + '</button>' : '') + '</div>').join('') + '</div>';
  }
  // The rules of Flashcards are in fc-core.js, which is always there. A new card is not a due card.
  const lockedCards = () => window.DQCore.lockedCount();
  function progressCard(y) {
    const all = recordedCourses(y.id).reduce((s, ck) => { const rec = recOf(ck), k = tally(rec, Object.keys(rec)); return { seen: s.seen + k.seen, ok: s.ok + k.ok }; }, { seen: 0, ok: 0 });
    const q = store.get('dq.days', {}), c = store.get('dq.carddays', {}), t = dayOf(Date.now()), week = [6, 5, 4, 3, 2, 1, 0].map(k => ({ d: t - k, n: (q[t - k] || 0) + (c[t - k] || 0) })), top = Math.max(DAY_GOAL, ...week.map(x => x.n));
    const day = d => new Date(d * DAY + 432e5).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' });
    const stat = (v, l) => '<span><b>' + v + '</b><small>' + l + '</small></span>';
    return '<a class="progcard" href="#/progress" aria-label="My Progress. ' + qs(all.seen) + ' answered. See details"><span class="pstats">' + stat(all.seen, 'Questions answered') + stat(all.seen ? Math.round(all.ok / all.seen * 100) + '%' : '–', 'Accuracy') + stat(lockedCards(), 'Mastered cards') + '</span>' +
      '<span class="pweek" role="img" aria-label="Last 7 days: ' + week.map(x => day(x.d) + ' ' + x.n).join(', ') + '">' + week.map(x => '<span><i style="height:' + Math.round(x.n / top * 100) + '%"></i><small>' + day(x.d).slice(0, 1) + '</small></span>').join('') + '</span><span class="pmore">' + (all.seen ? 'See details' : 'Answer some questions and your progress will show here') + I.chev + '</span></a>';
  }
  // The bell and the suggestion need files that Home does not wait for, so they are filled in just after it is drawn.
  const bellDot = () => !!window.DQProfile && (window.DQProfile.newsNew() || window.DQProfile.list(myYear()).some(x => x.fresh));
  function bellNow() { const b = document.querySelector('.bell'); if (b && bellDot() && !b.querySelector('.dot')) { b.insertAdjacentHTML('beforeend', '<i class="dot" aria-hidden="true"></i>'); b.setAttribute('aria-label', 'Notifications, new'); } }
  async function homeExtras(r) {
    if (!S.terms0) { S.terms0 = await getJSON('data/academic.json').catch(() => ({ terms: [] })); if (S.route === r && r.view === 'home' && !S.sheet && termCard(yearById(r.year))) { render(); return; } }
    try { await Promise.all([loadPage('progress'), loadPage('profile'), loadNews()]); } catch (e) { return; } if (S.route !== r || r.view !== 'home') return;
    const g = document.getElementById('homegoals'); if (g) g.innerHTML = window.DQProg.homeGoals(); bellNow(); window.DQProg.homeNext(r.year);
  }
  /* Asked once when a semester or an academic year starts (data/academic.json), for a class that may have changed. Whatever the
     student answers, earlier work and lifetime progress stay, and Settings can change the class at any time. */
  function termCard(y) {
    const now = new Date().toISOString().slice(0, 10), t = ((S.terms0 || {}).terms || []).filter(t => t.starts <= now && (!t.years || t.years.includes(y.id))).sort((a, b) => a.starts < b.starts ? 1 : -1)[0]; if (!t || (store.get('dq.termsaid', {}))[t.id]) return '';
    const since = window.DQP.events()[0]; if (!since || new Date(since.t).toISOString().slice(0, 10) >= t.starts) return ''; // they chose their class after it began
    if (t.kind === 'year') return '<section class="goalask term"><b>' + esc(t.title) + ' has started</b><p>Which class are you in now? Your earlier work and progress stay.</p><div class="acts">' + S.catalog.years.filter(x => x.status === 'live').map(x => '<button class="btn' + (x.id === y.id ? '' : ' primary') + '" data-a="termyear" data-id="' + esc(t.id) + '" data-v="' + esc(x.id) + '">' + (x.id === y.id ? 'Still ' : '') + esc(x.title) + '</button>').join('') + '</div></section>';
    const s = (y.semesters || []).find(x => x.id === t.semester); if (!s || semOf(y).id === s.id) return '';
    return '<section class="goalask term"><b>' + esc(s.title) + ' has started</b><p>Show ' + esc(s.title.toLowerCase()) + ' courses? Your earlier work and progress stay, and you can switch back in Settings.</p><div class="acts"><button class="btn primary" data-a="termsem" data-id="' + esc(t.id) + '" data-v="' + esc(s.id) + '">Switch</button><button class="btn" data-a="termno" data-id="' + esc(t.id) + '">Not now</button></div></section>';
  }
  // The picture itself is drawn by profile.js; until that file is here the first letter of the name stands in for it.
  function homeFace() { const m = store.get('dq.me', null), name = store.get('dq.name', ''); if (m && m.av && m.av !== 'i') { if (window.DQProfile) return window.DQProfile.face(); const ph = m.av === 'photo' && store.get('dq.photo', ''); if (ph) return '<img src="' + esc(ph) + '" alt="">'; } return name ? esc([...name][0].toUpperCase()) : I.user; }
  function homeBar(y) {
    const days = dayStreak(), unread = bellDot();
    return '<header class="topbar homebar"><a class="brand" href="#/home" style="-webkit-touch-callout:none;user-select:none;-webkit-user-select:none" aria-label="DOMiNANCE home"><span class="word" aria-hidden="true">DOM<i>i</i>NANCE</span></a><span class="hbtns">' +
      '<a class="dayrun' + (days ? '' : ' off') + '" href="#/rewards" aria-label="' + plural(days, 'day') + ' in a row">' + I.flame + '<b>' + days + '</b></a>' +
      '<button class="iconbtn bell" data-a="sheet" data-v="bell" aria-label="Notifications' + (unread ? ', new' : '') + '">' + I.bell + (unread ? '<i class="dot" aria-hidden="true"></i>' : '') + '</button>' +
      '<a class="avatar" href="#/profile" aria-label="Profile">' + homeFace() + '</a></span></header>';
  }
  function greeting() { const h = new Date().getHours(), name = store.get('dq.name', ''); return (h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening') + (name ? ', ' + name : ''); }
  const classLabel = y => esc(y.title) + (y.semesters ? ' · ' + esc(semOf(y).title) : '');
  /* One question at a time, and at most one new kind of question a day: keep your work in an account, a new term, install, reminders. */
  function mayAsk(kind) { const t = dayOf(Date.now()), x = store.get('dq.askday', {}); if (x.day === t && x.kind !== kind) return false; if (x.day !== t) store.set('dq.askday', { day: t, kind }); return true; }
  const asks = y => { const a = account() ? window.DQAccount.card() : '', t = termCard(y); if (/class="goalask/.test(a)) mayAsk('account'); return a + t || (window.DQPacks && window.DQPacks.card(y.id) && mayAsk('pictures') ? window.DQPacks.card(y.id) : '') || (window.DQAlerts ? window.DQAlerts.card() : ''); };
  // A maintenance notice stands on Home while it is running. Everything else waits in the bell.
  const serviceNote = y => { const x = PUB() && PUB().news(y.id, window.DQ.classCourses(y.id)).find(n => n.kind === 'service'); return x ? '<p class="svcnote" role="status">' + I.timer + '<span><b>' + esc(x.title) + '</b> ' + esc(x.text || '') + '</span></p>' : ''; };
  // Five questions from what was missed, or from the course studied last. Where a reminder after some days away leads.
  function five() {
    const y = myYear(); if (!y) return; const due = dueCourses(y)[0], cks = window.DQ.classCourses(y), last = window.DQP.events().slice().reverse().find(e => e.k === 'a' && cks.includes(e.ck)), ck = due ? due.ck : last ? last.ck : cks[0]; if (!ck) return;
    const to = Object.assign(routeFromKey(ck), { coll: 'past' }); loadCourseOnce(ck, courseObj(to)).then(d => {
      if (!d.past.length) to.coll = 'curated'; const missed = shuffle(dueIds(ck).filter(id => d.byId[id])).slice(0, 5), topic = last && last.ck === ck ? window.DQP.topicOf(last) : '', near = shuffle(d[to.coll].filter(q => q.topic === topic)).concat(shuffle(d[to.coll])).map(q => q.id), ids = Array.from(new Set(missed.concat(near))).filter(id => !isHeld(id)).slice(0, 5);
      if (ids.length) beginAttempt(buildAttempt(to, ids, getSetup(), 'Five questions', '', { scope: { kind: 'quick', had: ids } }));
    }).catch(() => toast('Questions could not load. Check your connection.'));
  }
  // A notification was tapped. Only pages of this app open.
  function openFrom(to) { if (!/^#\/[A-Za-z0-9_./~%-]{0,160}$/.test(to || '')) return; if (to === '#/five') { go('#/home'); setTimeout(five, 50); } else go(to); }
  function viewHome(r) {
    const y = r.year && yearById(r.year); if (!y) return viewWelcome();
    return wrap(homeBar(y) + '<div class="hello"><h1>' + esc(greeting()) + '</h1><p>' + classLabel(y) + '</p></div>' + serviceNote(y) + recoverStrip(y.id) + asks(y) +
      '<div class="dash"><div class="dmain"><h2>For You</h2>' + forYou(y) + '<h2>My Courses</h2>' + courseGrid(y) + '<div id="nextstep"></div></div><div class="dside"><h2>My Progress</h2><div id="homegoals">' + (window.DQProg ? window.DQProg.homeGoals() : '') + '</div>' + progressCard(y) + installRow() + adminFoot() + '</div></div>') + sheetHtml();
  }
  // A link to another class or semester. Honest about why it does not open, with the way to change it.
  function viewOther(r) {
    const to = yearById(r.to.year), mine = yearById(r.year), sem = to.semesters && to.semesters.find(s => s.id === r.to.sem), same = to.id === mine.id;
    return wrap('<section class="soonbox">' + seal('book', 'blue') + '<h2>This page is for ' + esc(same ? sem.title : to.title) + '</h2><p>You are set to ' + classLabel(mine) + '. You can change this in Settings.</p><a class="btn primary" href="#/home">Go to Home</a><a class="btn" href="#/settings">Open Settings</a></section>');
  }
  // Artwork is decoration: without it the cards still work.
  function courseArt(icon) { return window.DQART ? window.DQART.course(icon) || '' : ''; }
  function tabArt(id) { return window.DQART ? window.DQART.tab(id) : ''; }
  const artOf = c => c.icon === 'heart' ? HEART : courseArt(c.icon); // the heart is also Home's picture
  const courseLink = (y, sem, c) => '#/' + y.id + (sem ? '/' + sem.id : '') + '/' + c.id;
  const bankIcon = (page, icon, label) => '<a class="iconbtn" href="#/qbank/' + page + '" aria-label="' + label + '">' + I[icon] + '</a>';
  const BANKHEAD = '<span class="hbtns">' + bankIcon('search', 'find', 'Search the Q Bank') + bankIcon('saved', 'mark', 'Saved Questions') + bankIcon('history', 'clock', 'Practice History') + '</span>';
  // The first visit shows the covers. After that the tab opens on the course used last, with the others beside it.
  function viewQBank(r) {
    const y = yearById(r.year), sem = semOf(y), all = coursesFor(y, sem), live = all.filter(c => c.status === 'live'), soon = all.filter(c => c.status !== 'live'), at = c => courseKeyOf({ year: y.id, sem: sem ? sem.id : '', course: c.id });
    if (r.course) return wrap(tabHead('Q Bank', BANKHEAD) + (live.length > 1 ? '<div class="cpick" role="group" aria-label="Course">' + live.map(c => '<button class="cp c-' + tintOf(c, all) + '" data-a="bankcourse" data-v="' + esc(c.id) + '" aria-pressed="' + (c.id === r.course) + '">' + artOf(c) + '<span>' + esc(c.title) + '</span></button>').join('') + '</div>' : '<h2>' + esc(live[0].title) + '</h2>') + semPick(r) +
      (courseObj(r).quizzes ? quizCourse(r, currentData(), courseKeyOf(r)) : (courseObj(r).module && !nav.ui().picking ? window.DQGSL.bank(r) : '') + bankBody(r))) + bankDock(r) + sheetHtml();
    const card = c => {
      const count = k => Object.keys(recOf(k)).length, seen = count(at(c)) + (c.semesters || []).reduce((n, s) => n + count(at(c) + '.' + s.id), 0), sys = c.quizzes ? 'Weekly quizzes and an exam simulation' : c.semesters ? c.semesters.map(s => s.title).join(', ') : (c.systems || []).map(s => s.title).join(', ');
      return '<button class="cover c-' + tintOf(c, all) + '" data-a="bankcourse" data-v="' + esc(c.id) + '">' + artOf(c) + '<span class="at">' + esc(c.title) + '</span><span class="as">' + esc(sys) + '</span><span class="an">' + (seen ? qs(seen) + ' answered' : 'Start') + I.arrowR + '</span></button>';
    };
    return wrap(tabHead('Q Bank', BANKHEAD) + recoverStrip(y.id) + withDMC('<p class="lead">Past questions and DOMiNANCE Originals. Pick a course.</p>' + resumeRow(r)) +
      (live.length ? '<div class="covers' + (live.length > 4 ? ' many' : '') + '">' + live.map(card).join('') + '</div>' : '<p class="empty">Courses for this semester are coming soon.</p>') +
      (soon.length ? '<h2>Coming soon</h2><div class="soonrow">' + soon.map(c => '<span>' + seal(I[c.icon] ? c.icon : 'book', tintOf(c, all)) + esc(c.title) + '</span>').join('') + '</div>' : '')) + sheetHtml();
  }
  // The first card of the Q Bank. Agent DMC has his own column in it; with him off, the same content takes the whole width.
  const withDMC = html => dmcMode() === 'off' ? html : '<section class="qland"><div class="qlandin">' + html + '</div>' + window.DQAgents.art('dmc', 'landing', 'idle') + '</section>';
  // The newest saved session of this course, and a count of the others.
  function resumeRow(r) {
    const ck = r.course ? courseKeyOf(r) : '', list = unfinished(r.year, ck).filter(x => x.act === 'resume'), x = list[0]; if (!x) return '';
    return '<div class="resumerow"><button class="contread" data-a="resume" data-k="' + esc(x.k) + '"><span class="seal t-gold">' + I.play + '</span><span class="txt"><small>Resume</small><b>' + esc(x.title) + '</b><small>' + esc(x.text) + '</small></span>' + I.chev + '</button>' +
      (list.length > 1 ? '<button class="more" data-a="sheet" data-v="sessions" data-k="' + esc(ck) + '" aria-label="' + plural(list.length - 1, 'more saved session') + '. Show all">+' + (list.length - 1) + '</button>' : '') + '</div>';
  }
  // Only a course with two semesters of its own has this, wherever the course is opened.
  function semPick(r) {
    const list = (courseRootObj(r) || {}).semesters; if (!list) return '';
    return '<div class="seg semseg" role="group" aria-label="Semester">' + list.map((s, i) => '<button data-a="csem" data-v="' + esc(s.id) + '" aria-pressed="' + (s.id === r.courseSem) + '">Semester ' + (i + 1) + '</button>').join('') + '</div>';
  }
  const mistakeIds = ck => { const rec = recOf(ck), d = S.cache[ck]; return Object.keys(rec).filter(id => rec[id].due != null && !isHeld(id) && (!d || d.byId[id])); };
  const inDays = n => n <= 0 ? 'today' : n === 1 ? 'tomorrow' : 'in ' + n + ' days';
  // Everything about one course and collection: resume, Quick Practice, mistakes, then topics or papers.
  function bankBody(r) {
    const d = currentData(), ck = courseKeyOf(r), ui = nav.ui(), b = bankOf(r.year); if (!d[r.coll].length) r.coll = r.coll === 'past' ? 'curated' : 'past';
    const coll = r.coll, papers = coll === 'past' ? d.papers : [], byPaper = papers.length > 0 && b.view === 'paper', pick = !!ui.picking, counts = {}; d[coll].forEach(q => { counts[q.topic] = (counts[q.topic] || 0) + 1; });
    const due = dueIds(ck).filter(id => d.byId[id]).length, active = mistakeIds(ck), rec = recOf(ck), quick = Math.min(QUICK_N, d[coll].length), fresh = d[coll].filter(q => !rec[q.id]).length;
    const tile = (act, off, icon, t, s) => '<button class="qtile ' + act + '" data-a="' + act + '"' + (act === 'reviewdue' ? ' data-k="' + esc(ck) + '"' : '') + (off ? ' disabled' : '') + '>' + seal(icon, act === 'quickgo' ? 'gold' : 'red') + '<b>' + t + '</b><small>' + s + '</small></button>';
    const next = active.length ? Math.min(...active.map(id => rec[id].due)) - dayOf(Date.now()) : 0;
    const seen = ids => ids.filter(id => rec[id]).length;
    const list = byPaper ? '<ol class="tlist boxed">' + papers.map(p => pick
      ? '<li><button data-a="pickpaper" data-id="' + p.id + '" role="checkbox" aria-checked="' + (ui.selp || []).includes(p.id) + '"><span class="tick">' + I.check + '</span><span class="txt"><b>' + p.title + '</b></span><span class="tc">' + p.q.length + '<i class="sr"> questions</i></span></button></li>'
      : '<li><button data-a="openpaper" data-id="' + p.id + '">' + seal('archive', 'gold') + '<span class="txt"><b>' + p.title + '</b><small>' + (seen(p.q) ? seen(p.q) + ' of ' + p.q.length + ' answered' : 'Not started') + '</small></span><span class="tc">' + p.q.length + '<i class="sr"> questions</i></span>' + I.chev + '</button></li>').join('') + '</ol><p class="empty backsoon">Questions that are not tied to one paper are under By Topic.</p>'
      : tree(r, courseSystems(r), { q: '', count: l => l.reduce((n, t) => n + (counts[t.id] || 0), 0), pick, row: (t, n) => {
        const k = counts[t.id] || 0, tail = '<span class="tn">' + n + '</span><span class="txt"><b>' + esc(t.title) + '</b></span><span class="tc">' + (k || '0') + '<i class="sr"> question' + (k === 1 ? '' : 's') + '</i></span>';
        return pick ? '<li><button data-a="picktopic" data-id="' + esc(t.id) + '" role="checkbox" aria-checked="' + (ui.sel || []).includes(t.id) + '"' + (k ? '' : ' disabled') + '><span class="tick">' + I.check + '</span>' + tail + '</button></li>' : '<li><button data-a="opentopic" data-id="' + esc(t.id) + '"' + (k ? '' : ' disabled') + '>' + tail + I.chev + '</button></li>';
      } });
    return recoverStrip(r.year, ck) + resumeRow(r) +
      (pick ? x => x : withDMC)('<div class="qtiles">' + tile('quickgo', !quick, 'bolt', 'Quick Practice', !quick ? 'No questions yet' : quick < QUICK_N ? qs(quick) : fresh ? QUICK_N + ' questions, new ones first' : QUICK_N + ' questions') +
      tile('reviewdue', !due, 'refresh', 'Review Mistakes', due ? '<strong>' + due + ' due</strong> of ' + active.length : active.length ? active.length + ' active, next due ' + inDays(next) : 'Nothing to review') + '</div>') +
      (active.length ? '<button class="linkbtn allmiss" data-a="allmistakes" data-k="' + esc(ck) + '">Practise ' + (active.length > 1 ? 'all ' : '') + plural(active.length, 'mistake') + ' now</button>' : '') +
      (d.past.length && d.curated.length ? '<div class="seg cseg" role="group" aria-label="Collection">' + ['past', 'curated'].map(x => '<button data-a="bankcoll" data-v="' + x + '" aria-pressed="' + (x === coll) + '">' + (x === 'past' ? 'Past Questions' : 'Originals') + '<small>' + d[x].length + '</small></button>').join('') + '</div>' : '<h2>' + collName(coll) + '</h2>') +
      '<div class="bankbar">' + (papers.length ? '<div class="seg mini" role="group" aria-label="View">' + [['topic', 'By Topic'], ['paper', 'By Paper']].map(([v, l]) => '<button data-a="bankview" data-v="' + v + '" aria-pressed="' + ((v === 'paper') === byPaper) + '">' + l + '</button>').join('') + '</div>' : '<h2>Topics</h2>') +
      (pick ? '<span><button class="linkbtn" data-a="pickclear">Clear</button><button class="linkbtn" data-a="pickoff">Cancel</button></span>' : '<button class="linkbtn" data-a="pickon">Select</button>') + '</div><div id="topics">' + list + '</div>' +
      (pick ? '' : steepleTile(r));
  }
  const picked = (d, r) => { const ui = nav.ui(), papers = r.coll === 'past' && d.papers.length && bankOf(r.year).view === 'paper'; return papers ? { papers: ui.selp || [], sel: [] } : { papers: [], sel: (ui.sel || []).map(id => S.tmap[id] || id) }; };
  function bankDock(r) {
    const d = r.course && currentData(); if (!d || !nav.ui().picking) return '';
    const p = picked(d, r), n = scopePool(d, Object.assign({ r }, p)).length, has = new Set(d[r.coll].map(q => q.topic)), k = p.papers.length || p.sel.filter(id => has.has(id)).length;
    return '<div class="dock"><div class="in"><div class="info" role="status"><b>' + plural(k, p.papers.length ? 'paper' : 'topic') + '</b> · ' + qs(n) + '</div><button class="btn primary" data-a="continue"' + (n ? '' : ' disabled') + '>Continue</button></div></div>';
  }
  // Without a service in pilot.js there is no Arena: it says so plainly and points to what works today.
  function viewArena() {
    return wrap(tabHead('Arena') + '<section class="stage">' + tabArt('arena') + '<h2>Arena is not open yet</h2><p>Challenges, leagues and friends will live here.</p><a class="btn" href="#/qbank">Practise in the Q Bank</a></section><div class="tiles after"><a class="tile" href="#/profile/arena">' + seal('user', 'gold') + '<span class="txt"><b>Arena Profile</b><small>Choose what others will see</small></span>' + I.chev + '</a><a class="tile" href="#/arena/friends">' + seal('hand', 'blue') + '<span class="txt"><b>Friends</b><small>' + (window.DQAccount ? 'Find classmates and challenge them' : 'Opens with accounts') + '</small></span>' + I.chev + '</a></div>') + sheetHtml();
  }

  /* ---------- one icon set for courses, systems and regions: a line icon on a tinted tile ---------- */
  const ICON_RULES = [
    [/fetal|embry|develop|placenta/, 'embryo'], [/female/, 'female'], [/male/, 'male'], [/genital|reproduc|genetic|molecular/, 'dna'],
    [/eye|vision|senses/, 'eye'], [/hearing|ear\b/, 'ear'], [/skin/, 'hand'], [/brain|cns|nerv/, 'brain'], [/respir|lung/, 'lungs'],
    [/mouth|oral/, 'mouth'], [/digest|gi tract|stomach|intestin/, 'stomach'], [/liver|hepatic/, 'liver'], [/urin|kidney|renal/, 'kidney'],
    [/endocrin|hormon/, 'gland'], [/lymph|immun/, 'shield'], [/blood|haem/, 'drop'], [/metabolism|energy/, 'flame'], [/muscle/, 'muscle'], [/bone|osteo/, 'bone'],
    [/heart|cardi|circul|vessel/, 'heart'], [/chem|acid/, 'flask'], [/statistic|data/, 'chart'], [/algebra|equation/, 'math'], [/introduction|overview/, 'book']
  ];
  const SYSICO = { signs: 'hand', theory: 'book', gross: 'body', micro: 'microscope', embryo: 'embryo', cvs: 'heart', gi: 'stomach', renal: 'kidney', resp: 'lungs', endocrine: 'gland', senses: 'eye', cns: 'brain', biochem: 'dna' };
  // Steeplechase data names its regions with an emoji; each one stands for an icon here.
  const EMOICO = { '🦴': 'bone', '🔬': 'microscope', '🫀': 'heart', '🍔': 'stomach', '🍽️': 'stomach', '🫘': 'kidney', '🫁': 'lungs', '🧪': 'gland', '👁️': 'eye', '🧠': 'brain', '🧬': 'dna', '🧵': 'fibres', '🧱': 'cells', '🧫': 'cells',
    '♀️': 'female', '♂️': 'male', '🟤': 'liver', '🛡️': 'shield', '💪': 'muscle', '👅': 'mouth', '✋': 'hand', '🫃': 'torso', '🦵': 'leg', '🧣': 'neck' };
  const ICOTINT = { heart: 'red', drop: 'red', muscle: 'red', flame: 'red', mouth: 'red', stomach: 'gold', liver: 'gold', leg: 'gold', hand: 'gold', torso: 'gold', gland: 'green', flask: 'green', shield: 'green', cells: 'green', brain: 'violet', eye: 'violet', dna: 'violet', embryo: 'violet', female: 'violet', kidney: 'violet', fibres: 'violet' };
  const seal = (icon, tint) => '<span class="seal t-' + (tint || ICOTINT[icon] || 'blue') + '" aria-hidden="true">' + (I[icon] || I.folder) + '</span>';
  const emo = ch => seal(EMOICO[ch] || 'folder');
  const sysIcon = g => { const t = String(g.title || '').toLowerCase(), hit = ICON_RULES.find(([re]) => re.test(t)); return seal(SYSICO[g.id] || (hit ? hit[1] : 'folder')); };
  // A course keeps the same icon and colour on Home, Study and Q Bank: its place in the class list decides the colour.
  const TINTS = ['blue', 'red', 'green', 'gold', 'violet'];
  const tintOf = (c, list) => TINTS[Math.max(0, list.findIndex(x => x.id === c.id)) % TINTS.length];
  const courseSeal = (c, list) => seal(I[c.icon] ? c.icon : 'book', tintOf(c, list));
  /* ---------- progress: what this device remembers about each question ----------
     dq.rec.<courseKey> = { questionId: { n: times marked, c: times right, ok: right last time, at, due: day to review, r: reviews passed,
       ev: the last sessions that counted, m: [times it was mastered] } }
     dq.days = { dayNumber: questions marked that day }. Contract and open points: docs/progress.md */
  // A miss is due tomorrow. Each scheduled review passed on or after its day moves it on 3, 7, then 14 days; the fourth masters it.
  const DAY = 864e5, GAPS = [1, 3, 7, 14], REVIEW_MAX = 20, DAY_GOAL = 5, QUICK_N = 10;
  const dayOf = t => Math.floor((t - new Date(t).getTimezoneOffset() * 6e4) / DAY);
  const recOf = ck => store.get('dq.rec.' + ck, {});
  // Each answer in a session counts once, however often it is redrawn, resumed or finished again. Only a session opened as a
  // scheduled review (a.sched) moves the schedule, and only for a question that is due; anything else leaves the date alone.
  function learn(a, marks) {
    const seen = a.logged || (a.logged = {}), id0 = a.id || 'old-' + a.started, now = Date.now(), today = dayOf(now), rec = recOf(a.courseKey), days = store.get('dq.days', {});
    const fresh = marks.filter(m => !seen[m[0]] && !((rec[m[0]] || {}).ev || []).includes(id0)); marks.forEach(m => { seen[m[0]] = 1; }); if (!fresh.length) return;
    fresh.forEach(([id, right]) => {
      const e = rec[id] || (rec[id] = { n: 0, c: 0 });
      e.n++; e.ok = right ? 1 : 0; e.at = now; e.ev = [id0].concat(e.ev || []).slice(0, 4);
      if (right) e.c++;
      if (!right) { e.r = 0; e.due = today + GAPS[0]; }
      else if (a.sched && e.due != null && today >= e.due) {
        e.r = (e.r || 0) + 1;
        if (e.r >= GAPS.length) { delete e.due; delete e.r; e.m = (e.m || []).concat(now); } else e.due = today + GAPS[e.r];
      }
    });
    days[today] = (days[today] || 0) + fresh.length;
    // The study record (pg-core.js) gets one event for each answer, written in the same step as the totals above.
    const d = dataForAttempt(a), P = window.DQP, spent = Math.max(0, (a.active || 0) - (a.spent || 0)), each = Math.min(600, spent / fresh.length); a.spent = a.active || 0;
    P.record(fresh.map(([id, right]) => { const q = (d && d.byId[id]) || {}, same = canonOf(d, id); return { k: 'a', ses: id0, q: id, cq: same === id ? '' : same, ck: a.courseKey, tp: a.check ? a.check : q.topic || '', md: a.check ? 'check' : sim(a) ? 'sim' : a.sched ? 'review' : 'go', out: right ? 1 : 0, n: q.v || 0, secs: each, fl: a.check ? P.FLAGS.PLAIN : 0, t: now }; }),
      { ['dq.rec.' + a.courseKey]: rec, 'dq.days': days });
  }
  // The same question can be in the bank twice, in a past paper and in a collection. Both copies then count as the one with the
  // first id: the wording, the choices and the answer have to be the same, and a question with a picture is never a copy.
  function canonOf(d, id) {
    if (!d) return id; if (!d.canon) { const by = {}; d.canon = {}; [...d.past, ...d.curated].forEach(q => { if (q.sign || q.figs.length) return; const right = q.tf ? JSON.stringify(q.tf) : q.parts ? JSON.stringify(q.parts) : norm((q.opts.find(o => o.k === q.ans) || {}).t), k = [norm(q.stem), q.opts.map(o => norm(o.t)).sort().join('|'), right].join('#'); (by[k] || (by[k] = [])).push(q.id); }); Object.values(by).forEach(l => { if (l.length > 1) { const first = l.slice().sort()[0]; l.forEach(x => { d.canon[x] = first; }); } }); }
    return d.canon[id] || id;
  }
  // The questions a student can be asked in a course, copies once: what mastery and coverage are shares of.
  const eligible = (d, topic) => d.past.concat(d.curated).filter(q => (!topic || q.topic === topic) && !isHeld(q.id) && canonOf(d, q.id) === q.id).map(q => q.id);
  function routeFromKey(ck) { const [y, c] = String(ck).split('/').map(x => x.split('.')); return { year: y[0], sem: y[1], course: c[0], courseSem: c[1] }; }
  // Older mixed Biochemistry sessions sit under a key with no semester; they have no course page to return to.
  function recordedCourses(year) {
    return store.keys('dq.rec.').map(k => k.slice(7)).filter(ck => { const r = ck.includes('/') && routeFromKey(ck); return r && r.year === year && courseFromKey(ck) && (!courseRootObj(r).semesters || r.courseSem); });
  }
  function dueIds(ck) { const rec = recOf(ck), today = dayOf(Date.now()); return Object.keys(rec).filter(id => rec[id].due != null && rec[id].due <= today && !isHeld(id)).sort((a, b) => rec[a].due - rec[b].due); }
  function tally(rec, ids) { const seen = ids.filter(id => rec[id]), ok = seen.filter(id => rec[id].ok).length; return { seen: seen.length, ok, pct: seen.length ? Math.round(ok / seen.length * 100) : 0 }; }
  // What makes a study day, and the shields that protect a streak, are in pg-core.js.
  const dayStreak = () => window.DQP.streakNow().now;
  const qs = n => n + ' question' + (n === 1 ? '' : 's');
  // Due questions open straight away, oldest first. "All mistakes" is extra practice: it does not touch the dates.
  function startReview(ck, all) {
    const slot = ck + (all ? '~mistakes' : '~review'), old = store.get(saveKey(slot), null);
    if (old && !old.finished) { resumeSaved(slot); return; }
    const r = Object.assign(routeFromKey(ck), { coll: 'review' });
    loadCourseOnce(ck, courseObj(r)).then(d => {
      const ids = (all ? shuffle(mistakeIds(ck)) : dueIds(ck).filter(id => d.byId[id])).slice(0, all ? Infinity : REVIEW_MAX);
      if (!ids.length) { toast('Nothing is due right now'); return; }
      beginAttempt(buildAttempt(r, shuffle(ids), getSetup(), all ? 'All mistakes' : 'Review Mistakes', slot, { sched: !all, scope: { kind: all ? 'mistakes' : 'due' } }));
    }).catch(() => toast('Review could not load. Check your connection.'));
  }

  /* ---------- views: Study (course, then topic, then activity) and My Progress ---------- */
  function loadStudyLinks() { return Promise.all([loadReading(), S.links ? 0 : getJSON('data/study.json').then(j => { S.links = j.breakdowns || {}; }, () => {}), S.learn ? 0 : getJSON('data/learn.json').then(j => { S.learn = j; }, () => {}), S.shelf ? 0 : getJSON('data/decks/index.json').then(j => { S.shelf = (j.decks || []).filter(d => d.approved && d.approved.by); }, () => {})]); }
  // Approved decks that go with a topic: one entry for each deck topic, with its card count.
  function decksOf(ck, ids) { const out = []; (S.shelf || []).filter(d => d.c === ck && [d.topic].concat(d.reads || []).some(x => ids.includes(x))).forEach(d => { const o = out.find(x => x.id === d.topic); if (o) o.n += d.n; else out.push({ id: d.topic, title: d.topicTitle || d.title, n: d.n }); }); return out; }
  const loadTerms = () => S.terms ? Promise.resolve() : getJSON('data/glossary.json').then(j => { S.terms = j.terms; });
  const sawTerm = id => store.set('dq.terms', [id].concat(store.get('dq.terms', []).filter(x => x !== id)).slice(0, 12)); // the last 12 looked up
  const loadReading = () => S.reading ? Promise.resolve() : getJSON('data/reading.json').then(j => { S.reading = j.chapters; }, () => {});
  // A page's own code loads the first time it is opened.
  const loading = {};
  function script(name, there) { return there() ? Promise.resolve() : loading[name] || (loading[name] = new Promise((ok, no) => { const t = document.createElement('script'); t.src = './' + name; t.onload = ok; t.onerror = () => { delete loading[name]; no(); }; document.head.appendChild(t); })); }
  const loadArena = () => { if (!document.getElementById('arcss')) { const l = document.createElement('link'); l.id = 'arcss'; l.rel = 'stylesheet'; l.href = './arena.css'; document.head.appendChild(l); } return Promise.all([script('csv.js', () => window.DQCsv).then(() => script('arena.js', () => window.DQArenaUI)), loadPage('profile')]); };
  const loadStudy = () => script('study.js', () => window.DQStudy), loadLearn = () => script('learn.js', () => window.DQLearn);
  const checkState = (ck, slug) => { const x = store.get('dq.learn', {})[ck + '/' + slug] || {}; return x.passed ? ' · Passed' : x.total ? ' · Last time ' + x.got + ' of ' + x.total : x.later ? ' · Saved for later' : ''; };
  function readingFor(ck, t) {
    const b = (S.links || {})[ck]; if (!b) return [];
    return (t.includes || [t]).flatMap(x => b.topics.filter(s => chapterTopic(ck, s) === x.id && !(PUB() && PUB().gone('b:' + s))).map(s => ({ id: s, title: ((S.reading || {})[s] || x).title, learn: ((S.learn || {})[ck] || {})[s] || {} })));
  }
  // Every topic of a course that has something to open, grouped by system and numbered. The page remembers what is open.
  function courseSystems(r) {
    const d = currentData(), ck = courseKeyOf(r), has = new Set([...d.curated, ...d.past].map(q => q.topic)), systems = [];
    d.topics.forEach(t => { if (!has.has(t.id) && !readingFor(ck, t).length) return; let g = systems.find(x => x.id === t.sys); if (!g) systems.push(g = { id: t.sys, title: t.sysTitle, topics: [] }); g.topics.push(t); });
    return systems;
  }
  /* One topic list for the Q Bank, Study and My Courses. A course with several systems folds them away, and a long system folds
     away its subgroups. Only topics have numbers; they run on through a system's subgroups and are the same on every page.
     o: { q: search text, row(topic, number), count(topics), pick: showing tick boxes, on: ids ticked, act: action of a group's box, can(topic) } */
  const LONG = 12;
  function subgroups(g) { const by = []; g.topics.forEach(t => { let s = by.find(x => x.title === (t.group || '')); if (!s) by.push(s = { title: t.group || '', topics: [] }); s.topics.push(t); }); return g.topics.length > LONG && by.length > 1 && by.every(s => s.title) ? by : null; }
  function tree(r, systems, o) {
    const ui = nav.ui(), q = norm(o.q), last = store.get('dq.last.' + r.year, null) || {}, lt = S.tmap[last.t] || last.t, first = systems.find(x => x.id === r.sys) || systems.find(x => x.topics.some(t => t.id === lt)) || systems[0];
    if (!ui.open) ui.open = first ? [first.id] : [];
    if (ui.sub == null) { const s = first && subgroups(first); ui.sub = s ? first.id + '/' + (s.find(x => x.topics.some(t => t.id === lt)) || s[0]).title : ''; }
    const on = o.on || ui.sel || [], can = o.can || (t => o.count([t]) > 0), note = o.note || (l => o.count ? qs(o.count(l)) : plural(l.length, 'topic'));
    const box = (id, l, title) => { if (!o.pick) return ''; const all = l.filter(can), k = all.filter(t => on.includes(t.id)).length; return all.length ? '<button class="sysall" data-a="' + (o.act || 'pickgroup') + '" data-v="' + esc(id) + '" role="checkbox" aria-checked="' + (k === all.length ? 'true' : k ? 'mixed' : 'false') + '" aria-label="All of ' + esc(title) + '"><span class="tick">' + (k && k < all.length ? '<i></i>' : I.check) + '</span></button>' : '<span class="sysall" aria-hidden="true"></span>'; };
    const out = systems.map(g => {
      let n = 0; const num = {}; g.topics.forEach(t => { num[t.id] = t.id.indexOf('other-') === 0 ? '' : ++n; });
      const rows = l => l.filter(t => !q || norm(t.title + ' ' + (t.includes || []).map(x => x.title).join(' ')).includes(q)).map(t => o.row(t, num[t.id])).join(''), subs = !q && subgroups(g);
      const fold = (cls, data, id, title, icon, l, open, inner) => '<div class="sysrow' + (o.pick ? ' picking' : '') + (cls === 'subbox' ? ' sub' : '') + '">' + box(id, l, title) + '<details class="' + cls + '"' + (open ? ' open' : '') + ' ' + data + '="' + esc(id) + '"><summary>' + icon + '<span class="txt"><b>' + esc(title) + '</b><small>' + note(l) + '</small></span>' + I.chev + '</summary>' + inner + '</details></div>';
      const body = subs ? '<div class="sublist">' + subs.map(s => fold('subbox', 'data-subbox', g.id + '/' + s.title, s.title, '', s.topics, ui.sub === g.id + '/' + s.title, '<ol class="tlist">' + rows(s.topics) + '</ol>')).join('') + '</div>' : (x => x && '<ol class="tlist' + (systems.length > 1 || o.heads ? '' : ' boxed') + '">' + x + '</ol>')(rows(g.topics));
      return !body ? '' : systems.length > 1 || o.heads ? fold('sysbox', 'data-sysbox', g.id, g.title, '<span class="fi">' + sysIcon(g) + '</span>', g.topics, q || ui.open.includes(g.id), body) : body;
    }).join('');
    return out || '<p class="empty">No topic matches “' + esc(o.q || '') + '”.</p>';
  }
  // The topics a group's tick box stands for: a whole system, or "system/subgroup".
  const groupOf = (systems, v) => systems.flatMap(g => g.id === v ? g.topics : (subgroups(g) || []).filter(s => g.id + '/' + s.title === v).flatMap(s => s.topics));
  const topicList = r => tree(r, courseSystems(r), { q: nav.ui().q, row: (t, n) => '<li><a href="' + baseHash(r, 'course') + '/study/' + esc(t.id) + '" data-topic="' + esc(t.id) + '"><span class="tn">' + n + '</span><span class="txt"><b>' + esc(t.title) + '</b></span>' + I.chev + '</a></li>' });
  const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  // The course banner, with the semester beside it for a course that has two.
  function courseHead(r) {
    const root = courseRootObj(r), y = yearById(r.year), list = coursesFor(y, r.sem ? y.semesters.find(s => s.id === r.sem) : null);
    return '<section class="cband c-' + tintOf(root, list) + '">' + artOf(root) + '<h1>' + esc(root.title) + '</h1></section>' + semPick(r);
  }
  const ids0 = (d, topic) => [...d.past, ...d.curated].filter(q => q.topic === topic).map(q => q.id);
  function topicCards(ids) { // flashcards the student saved from these questions
    const c = (store.get('dq.cards', null) || {}).cards || {}, mine = Object.keys(c).filter(id => ids.includes(c[id].q));
    return { ids: mine };
  }
  // A topic opens over its course: a bottom sheet on phones, a side panel on computers. Only what can be opened is listed.
  function viewTopic(r) {
    const d = currentData(), ck = courseKeyOf(r); if (S.tmap[r.topic]) r.topic = S.tmap[r.topic];
    const t = d.topics.find(x => x.id === r.topic); if (!t) { setTimeout(() => swap(baseHash(r, 'course')), 0); return ''; }
    const ui = nav.ui(); if (!ui.open || !ui.open.includes(t.sys)) { ui.open = [t.sys]; ui.sub = t.sys + '/' + (t.group || ''); }
    store.set('dq.last.' + r.year, { ck, t: t.id, title: t.title });
    const cards = topicCards(ids0(d, t.id)), read = readingFor(ck, t), many = read.length > 1, at = baseHash(r, 'course'), has = k => d[k].some(q => q.topic === t.id);
    const row = (tag, icon, title, sub) => '<' + tag + ' class="tile">' + icon + '<span class="txt"><b>' + title + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>' + I.chev + '</' + tag.split(' ')[0] + '>';
    const link = x => 'a data-read href="' + esc(readHref(ck, x.id)) + '"';
    if (S.sheet) return '<div inert>' + viewCourse(r) + '</div>' + sheetHtml(); // practice setup, opened from this topic
    return '<div inert>' + viewCourse(r) + '</div><div class="overlay flush side" data-a="closesheet"><div class="sheet topicsheet" role="dialog" aria-modal="true" aria-labelledby="sh-t" data-stop="1"><div class="sshead"><div><h3 id="sh-t" tabindex="-1">' + esc(t.title) + '</h3><p>' + esc(t.sysTitle) + '</p></div><button class="iconbtn" data-a="closesheet" aria-label="Close">' + I.x + '</button></div><div class="tiles">' +
      (many ? read.map(x => '<div class="chap"><b>' + esc(x.title) + '</b><span><' + link(x) + '>' + I.study + 'Breakdown</a>' + (x.learn.check ? '<a href="' + at + '/check/' + x.id + '" aria-label="Understanding Check' + checkState(ck, x.id) + '">' + (((store.get('dq.learn', {})[ck + '/' + x.id]) || {}).passed ? I.check : I.pulse) + 'Check</a>' : '') + (x.learn.summary ? '<a href="' + at + '/summary/' + x.id + '">' + I.list + 'Summary</a>' : '') + '</span></div>').join('')
        : read.map(x => row(link(x), seal('study', 'blue'), 'Breakdown', 'Explained step by step') + (x.learn.check ? row('a href="' + at + '/check/' + x.id + '"', seal('check', 'green'), 'Understanding Check', qs(x.learn.check.n) + checkState(ck, x.id)) : '') + (x.learn.summary ? row('a href="' + at + '/summary/' + x.id + '"', seal('list', 'green'), 'Summary', 'About ' + x.learn.summary.min + ' min') : '')).join('')) +
      ['past', 'curated'].filter(has).map(x => row('button data-a="topicgo" data-v="' + x + '"', seal(x === 'past' ? 'archive' : 'spark', x === 'past' ? 'gold' : 'violet'), x === 'past' ? 'Past Questions' : COLL[x], (courseObj(r).collSub || {})[x] || COLL_SUB[x])).join('') +
      decksOf(ck, [t.id].concat((t.includes || []).map(x => x.id))).map((x, i, l) => row('a href="#/flashcards/explore/' + esc(x.id) + '"', seal('cards', 'red'), l.length > 1 ? esc(x.title) : 'Flashcards', (l.length > 1 ? 'Flashcards, ' : '') + plural(x.n, 'card'))).join('') +
      (cards.ids.length ? row('button data-a="topiccards" data-t="' + esc(t.id) + '"', seal('cards', 'red'), 'My Flashcards', 'Cards you saved from this topic') : '') +
      (window.DQArena && window.DQArena.challenge ? row('a href="' + esc(window.DQArena.challenge(ck, t.id)) + '"', seal('arena', 'gold'), 'Challenge a friend', '') : '') + '</div></div></div>';
  }
  // Pages in files of their own, fetched the first time they are opened.
  const MODS = { progress: ['progress.js', 'DQProg', 'My Progress'], profile: ['profile.js', 'DQProfile', 'Profile'], settings: ['profile.js', 'DQProfile', 'Settings'], rewards: ['rewards.js', 'DQRewards', 'Rewards'] };
  const online = () => { const c = window.DQCONF; return !!(c && c.api && c.key && window.DQPilot); }, account = () => online() && window.DQAccount || null; // a service is named in pilot.js and its files are here
  const arenaOn = () => !!account() && !!window.DQCONF.arena;
  const loadPage = v => script(MODS[v][0], () => window[MODS[v][1]]);
  function progressHead(r) { return crumbs([{ label: r.view === 'profile' || r.view === 'rewards' ? 'Home' : 'Profile', href: r.view === 'profile' || r.view === 'rewards' ? '#/home' : '#/profile' }, { label: MODS[r.view][2] }]) + '<h1>' + MODS[r.view][2] + '</h1>'; }
  // What's New and announcements. A device that has never been used has nothing old to compare with, so it starts as read.
  async function loadNews() { if (S.news) return S.news; try { S.news = await getJSON('data/news.json'); } catch (e) { return null; } const n = store.get('dq.notes', {}); if (!n.v && !window.DQP.events().length && !window.DQP.state().n && !Object.keys(window.DQP.state().q).length) store.set('dq.notes', Object.assign(n, { v: S.news.releases[0].v })); return S.news; }
  const scoreText = h => h.v === 3 && !h.sim ? h.total ? h.got + ' of ' + h.total + ' right' : 'No questions attempted' : h.got + '/' + h.total + ' marks';
  /* A course made of numbered weekly quizzes: tap one and it starts, or carries on where it stopped. */
  const EXAM = { n: 400, min: 120 };
  function quizMisses(d, ck) { const m = store.get('dq.miss.' + ck, {}); return Object.keys(m).filter(id => d.byId[id] && !isHeld(id)); }
  function quizCourse(r, d, ck) {
    const saved = savedAttempts().filter(a => a.courseKey === ck).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
    const miss = quizMisses(d, ck).length;
    const row = (v, ico, title, sub, n) => {
      const a = saved.find(x => x.slot === ck + '~' + v);
      const s = a ? a.qids.filter(id => isAnswered(id, a)).length + ' of ' + a.qids.length + ' answered' : n;
      return '<button class="row" data-a="qzstart" data-v="' + v + '"><span class="ico">' + ico + '</span><span class="txt"><span class="t">' + esc(title) + '</span><span class="s">' + esc(sub) + '</span><span class="s n">' + s + '</span></span><span class="chev">' + I.chev + '</span></button>';
    };
    const last = saved.filter(a => a.keep !== false)[0], due = dueIds(ck).length, done = last ? last.qids.filter(id => isAnswered(id, last)).length : 0;
    return recoverStrip(r.year, ck) + (last ? '<div class="resume"><div class="txt"><span class="t">Continue: ' + esc(last.label) + '</span><span class="s">' + done + ' of ' + last.qids.length + ' answered</span></div><button class="btn small" data-a="discard" data-k="' + esc(slotOf(last)) + '">Discard</button><button class="btn primary small" data-a="resume" data-k="' + esc(slotOf(last)) + '">' + I.play + 'Resume</button></div>' : '') +
      '<div class="list qz">' + d.topics.map((t, i) => row(t.id, '<b class="qzn">' + (i + 1) + '</b>', t.title, t.subtitle, d.past.filter(q => q.topic === t.id).length + ' questions')).join('') + '</div>' +
      '<h2>Exam and review</h2><div class="list qz">' +
      (d.past.length >= EXAM.n ? row('exam', I.timer, 'Exam simulation', EXAM.n + ' random questions from every quiz', '2 hours · marked at the end') : '') +
      (due ? '<button class="row" data-a="reviewdue" data-k="' + esc(ck) + '"><span class="ico">' + I.refresh + '</span><span class="txt"><span class="t">Due for review</span><span class="s">Mistakes whose day has come</span><span class="s n">' + qs(due) + '</span></span><span class="chev">' + I.chev + '</span></button>' : '') +
      (miss || saved.some(x => x.slot === ck + '~mistakes') ? row('mistakes', I.archive, 'Review mistakes', 'Questions you last got wrong', miss + ' question' + (miss === 1 ? '' : 's'))
        : '<div class="row soon" aria-disabled="true"><span class="ico">' + I.archive + '</span><span class="txt"><span class="t">Review mistakes</span><span class="s">Questions you get wrong will collect here</span></span></div>') + '</div>';
  }
  function startQuizCourse(r, v) {
    const d = currentData(), ck = courseKeyOf(r), slot = ck + '~' + v;
    const old = store.get(saveKey(slot), null);
    if (old && !old.finished) { resumeSaved(slot); return; }
    const to = { year: r.year, sem: r.sem, course: r.course, courseSem: r.courseSem, coll: 'quiz' }, base = Object.assign(getSetup(), { markOn: 'tap', shuffleOpts: true, hideOpts: false }); // choices are mixed here, as they always were
    if (v === 'exam') {
      const a = buildAttempt(to, shuffle(d.past.map(q => q.id)).slice(0, EXAM.n), Object.assign(base, { timer: 'custom', timerMin: EXAM.min, xpo: false }), 'Exam simulation', slot, { scope: { kind: 'exam' } });
      a.settings.marking = 'end'; beginAttempt(a); return;
    }
    if (v === 'mistakes') { const ids = quizMisses(d, ck); if (ids.length) beginAttempt(buildAttempt(to, shuffle(ids), base, 'Review mistakes', slot)); return; }
    const t = d.topics.find(x => x.id === v); if (t) beginAttempt(buildAttempt(to, d.past.filter(q => q.topic === v).map(q => q.id), base, t.title, slot));
  }
  function continueRow(ck, year) {
    const open = unfinished(year, ck); if (!open.length) return '';
    return '<section class="contin"><h2>Continue</h2>' + unfinishedRows(open) + '</section>';
  }
  const steepleTile = r => courseObj(r).steeplechase === 'live' ? '<h2>Practical exam</h2><a class="tile" href="' + baseHash(r, 'course') + '/sc">' + seal('microscope', 'blue') + '<span class="txt"><b>Anatomy practicals</b><small>Gross and Micro stations, with an exam simulation</small></span>' + I.chev + '</a>' : '';
  function viewCourse(r) {
    const d = currentData(), c = courseObj(r), ck = courseKeyOf(r);
    if (c.quizzes) return wrap(crumbs(trail(r, 'course')) + courseHead(r) + quizCourse(r, d, ck)) + sheetHtml();
    if (c.module) return wrap(crumbs(trail(r, 'course')) + courseHead(r) + recoverStrip(r.year, ck) + window.DQGSL.study(r)) + (r.view === 'course' ? sheetHtml() : '');
    return wrap(crumbs(trail(r, 'course')) + courseHead(r) + '<label class="searchbox">' + I.find + '<input type="search" id="cq" placeholder="Search topics" aria-label="Search topics in ' + esc(c.title) + '" autocomplete="off" value="' + esc(nav.ui().q || '') + '"></label>' +
      recoverStrip(r.year, ck) + continueRow(ck, r.year) + '<h2 class="sr">Topics</h2><div id="topics">' + topicList(r) + '</div>' + steepleTile(r)) + (r.view === 'course' ? sheetHtml() : '');
  }

  /* ---------- a course's questions at one address (#/hb2/physiology/past), for links from outside ---------- */
  function viewTopics(r) { return wrap(crumbs(trail(r, 'topics')) + courseHead(r) + (courseObj(r).module && !nav.ui().picking ? window.DQGSL.bank(r) : '') + bankBody(r)) + bankDock(r) + sheetHtml(); }

  /* ---------- practice setup: a short sheet over the page it was opened from ----------
     { kind: 'setup', r: course and collection, sel: topics, papers, ids: a list picked by hand, label, count, custom, filter, timer, timerMin,
       shuffle: for papers only, prefs: true while the second panel shows } */
  const uniq = l => [...new Set(l)];
  function scopePool(d, sh) { // each question once, in the order of its paper or of the bank
    const ids = sh.ids || (sh.papers && sh.papers.length ? d.papers.filter(p => sh.papers.includes(p.id)).flatMap(p => p.q) : null);
    if (ids) return uniq(ids).map(id => d.byId[id]).filter(q => q && !isHeld(q.id));
    const set = new Set(sh.sel); return d[sh.r.coll].filter(q => set.has(q.topic));
  }
  const FILTERS = [['all', 'All questions'], ['unseen', 'Unseen'], ['wrong', 'Previously incorrect'], ['saved', 'Saved'], ['alike', 'Easily confused']], filtersFor = l => FILTERS.filter(x => x[0] !== 'alike' || l.some(q => q.look));
  function filterPool(list, f, ck) { const rec = f === 'unseen' || f === 'wrong' ? recOf(ck) : null; return f === 'unseen' ? list.filter(q => !rec[q.id]) : f === 'wrong' ? list.filter(q => rec[q.id] && rec[q.id].n > rec[q.id].c) : f === 'saved' ? list.filter(q => isSaved(q.id)) : f === 'alike' ? list.filter(q => q.look) : list; }
  // Signs that look alike are kept apart in a session wherever there is another sign to put between them.
  function spread(ids, d) {
    const at = id => (d.byId[id] || {}).look, near = (a, b) => { const x = at(a), y = at(b); return x && y && x.some(n => y.includes(n)); }, left = ids.slice(), out = [];
    while (left.length) { let k = left.findIndex(id => !out.slice(-2).some(o => near(o, id))); if (k < 0) k = left.findIndex(id => !near(out[out.length - 1], id)); out.push(left.splice(Math.max(0, k), 1)[0]); }
    return out;
  }
  /* Fewer questions than there are: take them evenly from the topics, so a short session over four topics is not all from one.
     mix: random picks in random order. Without it the first ones are taken and the bank's order is kept. */
  function choose(list, want, mix, even) {
    if (want < list.length) {
      let left = [list];
      if (even) { const by = {}; list.forEach(q => (by[q.topic] || (by[q.topic] = [])).push(q)); left = Object.values(by); }
      if (mix) left = shuffle(left).map(shuffle);
      const take = new Set(); left = left.map(l => l.slice());
      for (let i = 0; take.size < want; i++) { const l = left[i % left.length]; if (l.length) take.add(l.shift()); }
      list = list.filter(q => take.has(q));
    }
    return (mix ? shuffle(list) : list).map(q => q.id);
  }
  // Opens the sheet over whatever is showing. The course may not be loaded yet, for example from Home.
  // From Home it opens in the Q Bank, over that course's questions.
  function openSetup(r, what) {
    const to = { year: r.year, sem: r.sem, course: r.course, courseSem: r.courseSem, coll: r.coll };
    loadCourseOnce(courseKeyOf(to), courseObj(to)).then(() => {
      const sheet = Object.assign({ kind: 'setup', r: to, sel: [], papers: [], count: 'all', custom: '', filter: 'all', timer: 'off', timerMin: 30 }, what);
      if (nav.tab() === 'home') nav.visit('qbank', { h: baseHash(to, 'topics'), over: true, sheet }); else nav.sheet(sheet);
    }).catch(() => toast('Questions could not load. Check your connection.'));
  }
  const setupMix = sh => sh.papers.length ? !!sh.shuffle : getPrefs().shuffle;
  function setupCount(sh, n) { const v = sh.count === 'all' ? n : sh.count === 'custom' ? /^\d+$/.test(String(sh.custom).trim()) ? +sh.custom : NaN : sh.count; return v >= 1 && v <= n ? v : 0; }
  const startLabel = (sh, n) => { const k = setupCount(sh, n); return 'Start practice' + (k ? ' · ' + k : ''); };
  const countOptions = (n, sign) => (sign ? [10, 20, 50] : [10, 20, 30]).filter(v => v < n);
  const sw = (key, on, label, note) => '<div class="swrow"><label><span><b>' + label + '</b>' + (note ? '<small>' + note + '</small>' : '') + '</span><input type="checkbox" role="switch" data-pref="' + key + '"' + (on ? ' checked' : '') + '></label></div>';
  // Off keeps the style in mind, so turning him on again brings back the one used last.
  const dmcPick = () => { const p = getPrefs(); return sw('xpo', p.xpo, 'Agent DMC', p.xpo ? '' : 'No comments at all, results included') + (p.xpo ? '<div class="seg dmcseg" role="group" aria-label="Agent DMC style">' + [['normal', 'Normal', 'Warm and witty'], ['duty', 'Off Duty', 'Sharper, more pidgin']].map(([v, l, s]) => '<button data-a="setdmc" data-v="' + v + '" aria-pressed="' + (v === p.dmc) + '">' + l + '<small>' + s + '</small></button>').join('') + '</div>' : ''); };
  // The same preferences, in Settings, in the setup sheet and during a session.
  function prefFields(during, paper) {
    const p = getPrefs(), a = during ? S.attempt.settings : p;
    return dmcPick() + (during ? '' : paper ? sw('papershuffle', paper.shuffle, 'Shuffle questions', 'Papers keep their own order unless you turn this on') : sw('shuffle', p.shuffle, 'Shuffle questions', 'Mix the order each time')) +
      sw('instant', a.markOn === 'tap', 'Instant marking', 'Marks single answers the moment you tap. Off gives you Check Answer') + (during ? '' : sw('shuffleOpts', p.shuffleOpts, 'Shuffle options', 'Choices that depend on their order stay put')) +
      sw('hideOpts', a.hideOpts, 'Hide options', 'Recall first, then show the choices') + sw('advance', p.advance, 'Move on by itself', 'Goes to the next question after a correct answer');
  }
  function setupSheet(sh) {
    const ck = courseKeyOf(sh.r), d = S.cache[ck], frame = (head, body, foot) => '<div class="overlay flush" data-a="closesheet"><div class="sheet setupsheet" role="dialog" aria-modal="true" aria-labelledby="sh-t" data-stop="1">' + head + body + (foot ? '<div class="ssgo">' + foot + '</div>' : '') + '</div></div>';
    if (!d) { loadCourseOnce(ck, courseObj(sh.r)).then(() => { if (S.sheet === sh) render(); }, () => {}); return frame('<div class="sshead"><h3 id="sh-t" tabindex="-1">Practice</h3><button class="iconbtn" data-a="closesheet" aria-label="Close">' + I.x + '</button></div>', '<div class="loading" role="status"><span class="spin" aria-hidden="true"></span>Loading…</div>'); }
    const pool = scopePool(d, sh), list = filterPool(pool, sh.filter, ck), n = list.length, sign = pool.length > 0 && pool.every(q => q.sign); if (typeof sh.count === 'number' && sh.count >= n) sh.count = 'all';
    const chip = (act, v, l, on, off) => '<button class="chip" data-a="' + act + '" data-v="' + v + '" aria-pressed="' + on + '"' + (off ? ' disabled' : '') + '>' + l + '</button>', p = getPrefs();
    const go = '<button class="btn primary" data-a="start"' + (n ? '' : ' disabled') + '>' + startLabel(sh, n) + '</button>', t = sh.sel.length === 1 && d.topics.find(x => x.id === sh.sel[0]);
    if (sh.prefs) return frame('<div class="sshead"><button class="iconbtn" data-a="setupprefs" aria-label="Back to practice setup">' + I.back + '</button><h3 id="sh-t" tabindex="-1">Practice preferences</h3><button class="iconbtn" data-a="closesheet" aria-label="Close">' + I.x + '</button></div>',
      '<div class="field"><span class="lbl">Questions</span><div class="chips" role="group" aria-label="Questions">' + filtersFor(pool).map(([v, l]) => { const k = filterPool(pool, v, ck).length; return chip('setupfilter', v, l + ' <i>' + k + '</i>', sh.filter === v, !k); }).join('') + '</div></div>' +
      '<div class="field"><span class="lbl">Timer</span><div class="chips" role="group" aria-label="Timer">' + chip('setuptimer', 'off', 'Off', sh.timer === 'off') + chip('setuptimer', 'auto', '1 min per question', sh.timer === 'auto') + chip('setuptimer', 'custom', 'Custom', sh.timer === 'custom') + '</div>' +
      (sh.timer === 'custom' ? '<div class="inline"><label for="tmin" class="sr">Minutes</label><input id="tmin" class="num" type="number" inputmode="numeric" min="1" max="300" step="1" value="' + esc(sh.timerMin) + '"><span class="empty">minutes</span></div>' : '') + '</div>' + prefFields(false, sh.papers.length ? sh : null), go);
    const bits = [sh.filter === 'all' ? 'All questions' : FILTERS.find(x => x[0] === sh.filter)[1], sh.timer === 'off' ? 'No timer' : sh.timer === 'auto' ? '1 min per question' : 'Custom timer', p.markOn === 'tap' ? 'Instant marking' : 'Check Answer', setupMix(sh) ? 'Shuffled' : 'In order'].concat(p.hideOpts ? 'Options hidden' : []);
    return frame('<div class="sshead"><div><h3 id="sh-t" tabindex="-1">' + esc(sh.label || setupLabel(d, sh)) + '</h3><p>' + esc(courseObj(sh.r).title) + ' · ' + collName(sh.r.coll) + '</p></div><button class="iconbtn" data-a="closesheet" aria-label="Close">' + I.x + '</button></div>',
      (t && t.includes ? '<p class="incl">Includes ' + esc(t.includes.map(x => x.title).join(', ')) + '</p>' : '') +
      '<p class="avail"><b>' + n + '</b> question' + (n === 1 ? '' : 's') + ' available</p>' +
      '<div class="field"><span class="lbl" id="ss-n">How many?</span><div class="chips" role="group" aria-labelledby="ss-n">' + chip('setupcount', 'all', 'All', sh.count === 'all') + countOptions(n, sign).map(v => chip('setupcount', v, v, sh.count === v)).join('') + (n > 1 ? chip('setupcount', 'custom', 'Custom', sh.count === 'custom') : '') + '</div>' +
      (sh.count === 'custom' ? '<div class="inline"><label for="custom" class="sr">Number of questions</label><input id="custom" class="num" type="number" inputmode="numeric" min="1" max="' + n + '" step="1" value="' + esc(sh.custom) + '" placeholder="' + Math.min(15, n) + '"><span class="empty">of ' + n + '</span></div>' : '') +
      (S.inlineErr ? '<p class="err" role="alert">' + esc(S.inlineErr) + '</p>' : '') + '</div>' +
      (sign ? '<div class="field"><span class="lbl">Which signs?</span><div class="chips" role="group" aria-label="Which signs">' + [['all', 'Any'], ['unseen', 'Unseen'], ['wrong', 'Missed before'], ['alike', 'Easily confused']].map(([v, l]) => { const k = filterPool(pool, v, ck).length; return chip('setupfilter', v, l + ' <i>' + k + '</i>', sh.filter === v, !k); }).join('') + '</div></div><div class="field"><span class="lbl">How?</span><div class="chips" role="group" aria-label="How">' + chip('setuphow', 'type', 'Type Answer', sh.how !== 'recall') + chip('setuphow', 'recall', 'Active Recall', sh.how === 'recall') + '</div><p class="empty">' + (sh.how === 'recall' ? 'Tap to see the meaning, then rate yourself. Ratings are never exam marks.' : 'Spelling must be exact. Capital letters do not matter.') + '</p></div>' + sw('showCat', p.showCat, 'Show the category', 'A small clue above the drawing') : '') +
      '<button class="moreopts" data-a="setupprefs"><span><b>Practice preferences</b><small>' + bits.join(' · ') + '</small></span>' + I.chev + '</button>', go);
  }
  /* ---------- building an attempt ---------- */
  function buildAttempt(r, qids, st, label, slot, more) {
    const ck = courseKeyOf(r), d = S.cache[ck], c = courseObj(r), order = {}, id = newId(); more = more || {};
    if (st.shuffleOpts) qids.forEach(k => { const q = d.byId[k]; if (!q.lock && q.type === 'sba') order[k] = shuffle(q.opts.map(o => o.k)); }); // no entry: the choices keep the bank's order
    const limit = st.timer === 'auto' ? qids.length * 60 : st.timer === 'custom' ? Math.max(1, parseInt(st.timerMin, 10) || 30) * 60 : null;
    return {
      id, keep: false, slot: slot || ck + '~' + id, courseKey: ck, courseTitle: c.title, route: { year: r.year, sem: r.sem || null, course: r.course, courseSem: r.courseSem || null, coll: r.coll },
      coll: r.coll, label, scope: more.scope || null, sched: !!more.sched, settings: { marking: 'go', checkSets: true, markOn: st.markOn, xpo: !!st.xpo, timer: st.timer, hideOpts: !!st.hideOpts },
      qids, order, ans: {}, marked: {}, exp: {}, idx: 0, elapsed: 0, limit, limit0: limit, warned: false, timeUp: false,
      logged: {}, streak: 0, best: 0, wrongRun: 0, markCount: 0, lastComment: -9, used: [], seen: {}, finished: false, started: Date.now()
    };
  }
  function setupLabel(d, sh) {
    if (sh.papers.length) { const t = d.papers.filter(p => sh.papers.includes(p.id)).map(p => p.title); return t.length <= 2 ? t.join(' + ') : t[0] + ' + ' + (t.length - 1) + ' more'; }
    const t = d.topics.filter(x => sh.sel.includes(x.id)).map(x => x.title); return t.length <= 2 ? t.join(' + ') : t[0] + ' + ' + (t.length - 1) + ' more';
  }
  function startFromSetup() {
    const sh = S.sheet, d = S.cache[courseKeyOf(sh.r)], list = filterPool(scopePool(d, sh), sh.filter, courseKeyOf(sh.r)), n = list.length, want = setupCount(sh, n);
    if (!want) { S.inlineErr = 'Enter a number from 1 to ' + n + '.'; sh.prefs = false; render(); const el = document.getElementById('custom'); if (el) el.focus(); return; }
    if (sh.timer === 'custom' && !(+sh.timerMin >= 1 && +sh.timerMin <= 300)) { sh.prefs = true; render(); toast('Enter timer minutes from 1 to 300'); return; }
    let qids = choose(list, want, setupMix(sh), !sh.papers.length); if (d.tells && setupMix(sh)) qids = spread(qids, d); const label = sh.label || setupLabel(d, sh);
    if (sh.sel.length === 1 && !sh.ids) store.set('dq.last.' + sh.r.year, { ck: courseKeyOf(sh.r), t: sh.sel[0], title: label });
    Object.assign(nav.ui(), { picking: false, sel: [], selp: [] });
    if (sh.how === 'recall') { loadGSL().then(() => window.DQGSL.recall(sh.r, qids, label)); return; }
    beginAttempt(buildAttempt(sh.r, qids, Object.assign(getSetup(), { timer: sh.timer, timerMin: sh.timerMin }), label, '', { scope: { kind: sh.ids ? 'saved' : sh.papers.length ? 'paper' : 'topics', sel: sh.papers.length ? sh.papers : sh.sel, filter: sh.filter } }));
  }
  /* Quick Practice: ten questions at once. New questions first; then those met longest ago. dq.quick remembers the last 120
     served, so a question that was skipped does not come straight back. had: what this chain of sessions already used. */
  function quickNext(r, had) {
    const d = S.cache[courseKeyOf(r)], ck = courseKeyOf(r), rec = recOf(ck), served = (store.get('dq.quick', {})[ck + '.' + r.coll] || []), used = new Set(had || []);
    const rank = q => (rec[q.id] ? 1e13 + rec[q.id].at : 0) + (served.includes(q.id) ? 1e12 * (1 + served.length - served.indexOf(q.id)) / 200 : 0);
    return shuffle(d[r.coll].filter(q => !used.has(q.id))).map(q => [rank(q), q.id]).sort((a, b) => a[0] - b[0]).slice(0, QUICK_N).map(x => x[1]);
  }
  function startQuick(r, had) {
    const to = { year: r.year, sem: r.sem, course: r.course, courseSem: r.courseSem, coll: r.coll };
    loadCourseOnce(courseKeyOf(to), courseObj(to)).then(() => {
      const ids = quickNext(to, had), k = courseKeyOf(to) + '.' + to.coll, all = store.get('dq.quick', {}); if (!ids.length) { toast('No more questions here yet'); return; }
      all[k] = ids.concat((all[k] || []).filter(id => !ids.includes(id))).slice(0, 120); store.set('dq.quick', all);
      beginAttempt(buildAttempt(to, getPrefs().shuffle ? ids : S.cache[courseKeyOf(to)][to.coll].filter(q => ids.includes(q.id)).map(q => q.id), getSetup(), 'Quick Practice', '', { scope: { kind: 'quick', had: (had || []).concat(ids) } }));
    }).catch(() => toast('Questions could not load. Check your connection.'));
  }
  function resumeSaved(key) {
    const a = store.get(saveKey(key), null); if (!a || hasLeft(a)) { toast('That session is no longer saved'); render(); return; }
    const oldBioQuiz = a.route.course === 'biochemistry' && !a.route.courseSem;
    // Older mixed Biochemistry quizzes remain resumable using the unchanged archive files.
    const course = oldBioQuiz ? { title: 'Biochemistry', systems: [{
      id: 'biochem', title: 'Metabolism, genetics and immunology',
      topics: 'data/biochem/topics.json', past: ['data/biochem/past-questions.json'],
      curated: ['data/biochem/biochem-curated.json']
    }] } : courseObj(a.route);
    loadCourse(a.courseKey, course).then(() => {
      // A question held back since the session was saved is neither asked nor marked in it. The answers stay in the saved copy.
      const at = a.qids[a.idx], kept = a.qids.filter(id => S.cache[a.courseKey].byId[id] && !isHeld(id)); if (!kept.length) { toast('These questions are being checked. Your saved session is kept.'); if (S.route.view === 'quiz') go('#/home', { replace: true }); return; }
      a.idx = kept.includes(at) ? kept.indexOf(at) : Math.min(a.idx, kept.length - 1); a.qids = kept;
      if (!a.id) a.id = 'old-' + a.started; // sessions from an older version
      if (!a.exp) a.exp = {};
      if (a.flags) { Object.keys(a.flags).filter(id => a.flags[id]).forEach(id => { if (!isSaved(id)) toggleSaved(id, a); }); delete a.flags; } // stars are bookmarks now
      a.asOpened = answeredIn(a) + ':' + a.idx; S.attempt = a; S.sheet = null; openQuiz();
    }).catch(() => toast('Saved session could not load. Check your connection.'));
  }
  function openQuiz() { go('#/quiz', { replace: /^#\/(results|review)\b/.test(nav.entry().h) }); } // the session takes the place of the sheet or result it came from
  function beginAttempt(a) { S.attempt = a; persistAttempt(); openQuiz(); }

  /* ---------- saved questions: one bookmark per question, whichever page or paper it was saved from ----------
     dq.saved = { questionId: { c: course key, k: collection, t: topic, at } }     dq.folders = [{ id, name, q: [question ids], at }] */
  const savedAll = () => store.get('dq.saved', {}), isSaved = id => !!savedAll()[id];
  function toggleSaved(id, a) {
    const all = savedAll(), q = S.cache[a.courseKey].byId[id];
    if (all[id]) { delete all[id]; store.set('dq.folders', store.get('dq.folders', []).map(x => Object.assign(x, { q: x.q.filter(k => k !== id) }))); }
    else all[id] = { c: a.courseKey, k: q.src, t: q.topic0 || q.topic, at: Date.now() };
    store.set('dq.saved', all); return !!all[id];
  }
  const saveBtn = id => { const on = isSaved(id); return '<button class="iconbtn bmk" data-a="bookmark" data-id="' + esc(id) + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Remove from Saved Questions' : 'Save this question') + '">' + I.mark + '</button>'; };

  /* ---------- grading ---------- */
  function qOf(id, a) { const d = dataForAttempt(a || S.attempt); return d && d.byId[id]; }
  function isAnswered(id, a) {
    const ans = a.ans[id]; if (ans == null) return false;
    const q = S.cache[a.courseKey] && S.cache[a.courseKey].byId[id];
    if (q && q.type === 'tf') return q.opts.every(o => ans[o.k]);
    if (q && q.type === 'typed') return !!a.marked[id] || q.parts.every((p, i) => String(ans[i] || '').trim());
    return true;
  }
  function grade(q, ans) {
    if (q.type === 'tf') {
      const total = q.opts.length; let got = 0, answered = 0;
      q.opts.forEach(o => { const v = ans && ans[o.k]; if (v) { answered++; if (v === q.tf[o.k]) got++; } });
      return { total, got, answered, correct: got === total, wrongMarks: answered - got, missing: total - answered };
    }
    if (q.type === 'typed') {
      const total = q.parts.length; let got = 0, answered = 0;
      q.parts.forEach((p, i) => { const v = ans && ans[i]; if (v && String(v).trim()) { answered++; if (partOk(p, v)) got++; } });
      return { total, got, answered, correct: got === total, wrongMarks: answered - got, missing: total - answered };
    }
    const answered = ans ? 1 : 0, got = accepts(q, ans) ? 1 : 0;
    return { total: 1, got, answered, correct: !!got, wrongMarks: answered - got, missing: 1 - answered };
  }
  // A choice that means the same as the keyed answer counts as correct too.
  function accepts(q, k) { return !!k && (k === q.ans || (q.also || []).includes(k)); }
  /* typed answers: numbers (rounded, with fractions or a % sign allowed), words, and simple formulas */
  const plainMaths = s => String(s).toLowerCase().replace(/[−–—]/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/²/g, '^2').replace(/\bmu\b/g, 'μ').replace(/\bsigma\b/g, 'σ').replace(/µ/g, 'μ');
  function typedNumber(s) {
    let t = plainMaths(s).replace(/\s+/g, '');
    t = /^[+-]?[1-9]\d{0,2}(,\d{3})+(\D|$)/.test(t) ? t.replace(/,/g, '') : t.replace(',', '.'); // 4,320 is a thousand separator, 0,479 a decimal comma
    const m = t.match(/^=?([+-]?(?:\d+\.?\d*|\.\d+))(?:\/(\d+\.?\d*|\.\d+))?(%?)$/);
    if (!m || (m[2] && !+m[2])) return null;
    return { v: m[2] ? m[1] / m[2] : +m[1], pct: !!m[3] };
  }
  // Value of a formula in single-letter variables, or NaN. Letters side by side multiply.
  function formulaValue(s, vars) {
    const t = plainMaths(s).replace(/\s+/g, '').replace(/[\[{]/g, '(').replace(/[\]}]/g, ')'); let i = 0;
    const sum = () => { let v = product(); while (t[i] === '+' || t[i] === '-') v = t[i++] === '+' ? v + product() : v - product(); return v; };
    const product = () => { let v = power(); while (i < t.length && !'+-)'.includes(t[i])) { if (t[i] === '/') { i++; v /= power(); } else { if (t[i] === '*') i++; v *= power(); } } return v; };
    const power = () => { const v = atom(); if (t[i] === '^') { i++; return Math.pow(v, power()); } return v; };
    const atom = () => {
      const c = t[i];
      if (c === '-') { i++; return -power(); }
      if (c === '(') { i++; const v = sum(); if (t[i++] !== ')') throw 0; return v; }
      if (c in vars) { i++; return vars[c]; }
      const m = /^(\d+\.?\d*|\.\d+)/.exec(t.slice(i)); if (!m) throw 0; i += m[0].length; return +m[0];
    };
    try { const v = sum(); return i === t.length ? v : NaN; } catch (e) { return NaN; }
  }
  const plainWords = s => String(s).toLowerCase().replace(/^\s*(the|an?)\s+/, '').replace(/[^\p{L}\p{N}]+/gu, '');
  const strictMark = (p, given, known) => window.DQMark.mark({ a: p.answer, ac: p.accept }, given, known);
  function partOk(p, given) {
    if (p.kind === 'strict') return strictMark(p, given).ok;
    if (p.kind === 'number') {
      const n = typedNumber(given); if (!n) return false;
      const ans = +p.answer, v = p.pct ? (n.pct || n.v > 1 ? n.v : n.v * 100) : n.pct ? n.v / 100 : n.v;
      return Math.abs(v - ans) <= (p.tol || 0.5 * Math.pow(10, -(p.dp || 0))) + 1e-9 && (p.dp || Number.isInteger(v));
    }
    if (p.kind === 'expr') {
      const same = [2.3, 3.7, 5.9].every((k, j) => {
        const vars = {}; [...p.vars].forEach((c, i) => { vars[c] = k + 1.7 * i * (j + 1) + i * i; });
        const x = formulaValue(p.answer, vars), y = formulaValue(given, vars); return Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(x));
      });
      return same || (p.accept || []).some(x => plainMaths(x).replace(/\s+/g, '') === plainMaths(given).replace(/\s+/g, ''));
    }
    return [p.answer].concat(p.accept || []).some(x => plainWords(x) && plainWords(x) === plainWords(given));
  }
  const dpHint = p => p.kind === 'number' && p.dp ? 'to ' + p.dp + ' decimal place' + (p.dp > 1 ? 's' : '') : p.kind === 'number' ? 'whole number' : p.kind === 'expr' ? 'formula' : '';
  // Why a strict answer earned nothing. When it names one other checked sign, both drawings are shown side by side.
  function strictNote(q, p, v, a) {
    const m = strictMark(p, v, q.known); if (m.ok || m.code === 'blank') return ''; const o = m.other && m.other.length === 1 && q.of.byId[m.other[0]]; if (!o) return m.text ? '<p class="pxwhy">' + esc(m.text) + '</p>' : '';
    const pic = (x, l, f) => '<figure><img src="' + esc(f.src) + '" alt="' + esc(l) + '" width="' + f.w + '" height="' + f.h + '" loading="lazy"><figcaption>' + esc(l) + '</figcaption></figure>', k = (q.look || []).find(n => (o.look || []).includes(n));
    return '<div class="gscmp">' + pic(q, 'This sign: ' + p.answer, figsOf(q, a)[0]) + pic(o, 'You wrote: ' + o.parts[0].answer, o.figs[0]) + '</div>' + (k != null ? '<p class="pxwhy">' + esc(q.of.tells[k]) + '</p>' : '');
  }
  // One box per part. After checking, each part shows the right answer and its working.
  function typedHtml(q, ans, marked, open, a) {
    return '<div class="typed">' + q.parts.map((p, i) => {
      const v = (ans && ans[i]) || '', ok = marked && partOk(p, v), id = 'tp-' + i, hint = dpHint(p);
      return '<div class="tpart' + (marked ? ok ? ' ok' : ' no' : '') + '"><label for="' + id + '">' + esc(p.label || 'Your answer') + (hint ? ' <small>' + hint + '</small>' : '') + '</label>' +
        '<input id="' + id + '" class="tin" data-part="' + i + '" type="text"' + (p.kind === 'number' ? ' inputmode="decimal"' : '') + ' enterkeyhint="done" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="80" value="' + esc(v) + '"' + (marked ? ' disabled' : '') + '>' +
        (marked ? '<p class="tres">' + (ok ? 'Correct' : v ? 'Not quite' : 'Left blank') + '. Answer: <b>' + esc(p.kind === 'strict' ? [p.answer].concat(p.accept).join(' or ') : p.answer) + (p.pct ? '%' : '') + '</b></p>' + (p.kind === 'strict' ? strictNote(q, p, v, a) : '') + (p.whyHtml && open !== false ? '<div class="working">' + p.whyHtml + '</div>' : '') : '') + '</div>';
    }).join('') + '</div>';
  }
  // The shuffled order of the choices, unless a published correction has added or removed one since the session began.
  const orderOf = (a, q) => { const o = (a.order || {})[q.id], k = q.opts.map(x => x.k); return o && o.length === k.length && o.every(x => k.includes(x)) ? o : k; };
  function displayMap(a, q) { const map = {}; orderOf(a, q).forEach((k, i) => { map[k] = LET[i]; }); return map; }
  function remapExp(text, map) {
    if (!text) return '';
    // Match the full group once so a permutation cannot remap a letter twice.
    const labels = /\b[A-E](?:(?:, and |, | or | and )[A-E])*(?= (?:is (?:keyed )?|are )(?:true|correct|the exception|the false statement|therefore correct|wrong|false|also correct|the intended answer|only partly true)\b)|\b[A-E](?:(?:, and |, | or | and )[A-E])+(?= (?:true|false)\b)/g;
    const translate = group => group.replace(/[A-E]/g, letter => map[letter] || letter);
    let t = text.replace(labels, translate);
    t = t.replace(/(^|\n)([A-E]) (?=True|False|Disputed)/g, (m, p, l) => p + (map[l] || l) + ' ');
    t = t.replace(/\bNot ([A-E](?:(?:, and |, | or | and )[A-E])*)(?=:)/g, (m, g) => 'Not ' + translate(g));
    return t;
  }
  function tfWord(v) { return v === 'T' ? 'True' : 'False'; }
  // Memory-first explanations (Genetics): one line to remember, why, then only the choices that are easy to mix up.
  // *word* in the data is emphasis. These texts never name a choice by its letter, so nothing is remapped.
  const rich = t => nl(t).replace(/\*([^*]+)\*/g, '<b>$1</b>');
  function explainMemory(q, ans, map, order) {
    const list = (title, ks) => ks.length ? '<span class="k">' + title + '</span><ul class="oth">' + ks.map(k => '<li><b class="ol">' + map[k] + (k === ans ? ' · your pick' : '') + '</b>' + rich(q.notes[k]) + '</li>').join('') + '</ul>' : '';
    const noted = order.filter(k => k !== q.ans && q.notes[k]).sort((x, y) => (y === ans) - (x === ans));
    return '<span class="k">Remember</span><p class="rem">' + rich(q.remember) + '</p><span class="k">Why ' + map[q.ans] + '</span><p>' + rich(q.why) + '</p>' +
      list('Also correct', noted.filter(k => accepts(q, k))) + list('Don\'t confuse with', noted.filter(k => !accepts(q, k))) +
      (q.note ? '<p class="origin">' + esc(q.note) + '</p>' : '');
  }
  function explainSBA(a, q, ans, openOthers) {
    const map = displayMap(a, q), order = orderOf(a, q);
    if (q.remember) return explainMemory(q, ans, map, order);
    let h = '';
    if (ans && ans !== q.ans && q.notes[ans]) h += '<span class="k">Your pick · ' + map[ans] + '</span><p>' + nl(remapExp(q.notes[ans], map)) + '</p>';
    if (q.whyHtml) h += '<div class="working">' + q.whyHtml + '</div>';
    if (q.why) h += '<span class="k">Why ' + map[q.ans] + '</span><p>' + nl(remapExp(q.why, map)) + '</p>';
    const rest = order.filter(k => k !== q.ans && k !== ans && q.notes[k]);
    if (rest.length) {
      const groups = []; rest.forEach(k => { const t = q.notes[k]; const g = groups.find(x => x.t === t); if (g) g.ks.push(map[k]); else groups.push({ t, ks: [map[k]] }); });
      h += '<details' + (openOthers ? ' open' : '') + '><summary>Why not the others (' + rest.length + ')</summary><ul class="oth">' + groups.map(g => '<li><b>' + g.ks.join(', ') + '</b>' + esc(remapExp(g.t, map)) + '</li>').join('') + '</ul></details>';
    }
    if (q.note) h += '<p class="origin">' + esc(q.note) + '</p>';
    return h;
  }

  /* ---------- view: quiz ---------- */
  // Older in-progress attempts keep the behaviour saved when they began.
  function marksOnTap(a, q) {
    return a.settings.marking === 'go' && a.settings.markOn === 'tap' && q.type !== 'typed' &&
      !(q.type === 'tf' && a.settings.checkSets);
  }
  // "Hide options initially": recall first, then reveal. Statement sets always show, since the statements are the question.
  function optionsHidden(a, q) { return !!a.settings.hideOpts && q.type === 'sba' && a.ans[q.id] == null && !a.marked[q.id] && !(a.shown && a.shown[q.id]); }
  function onReveal() { const a = S.attempt, id = a.qids[a.idx]; a.shown = Object.assign({}, a.shown, { [id]: true }); S.inlineErr = ''; persistAttempt(); render(); }
  const sim = a => a.settings.marking === 'end'; // the timed simulation: nothing is marked until it is handed in
  const hasExplain = q => !!(q.why || q.whyHtml || q.note || Object.keys(q.notes || {}).length || (q.parts || []).some(p => p.whyHtml));
  const isRight = (a, q) => a.res ? a.res[q.id] === 1 : grade(q, a.ans[q.id]).correct;
  // Open after a miss, folded away after a right answer, and the student's own choice wins.
  const expOpen = (a, q, right) => a.exp && a.exp[q.id] != null ? !!a.exp[q.id] : !right;
  const said = t => '<span class="sr"> (' + t + ')</span>';
  /* Crossing out options, as many students do on paper. a.el = { question id: [option keys] } holds the bank's own keys, so it survives
     mixed options, moving about, saving and handing in. It is only ever a note to oneself: nothing that marks, counts, times or
     rewards an answer reads it, and nothing is said about it until the question has been marked. */
  const crossed = (a, id) => (a.el || {})[id] || [];
  const crossedAny = a => Object.keys(a.el || {}).some(id => a.el[id].length);
  const crossedRight = (a, q) => { const l = crossed(a, q.id); return q.type === 'sba' && !!l.length && q.opts.filter(o => accepts(q, o.k)).every(o => l.includes(o.k)); }; // every option that would have been right
  function onCross(k) {
    const a = S.attempt, q = qOf(a.qids[a.idx]); if (q.type !== 'sba' || optionsHidden(a, q) || (!sim(a) && a.marked[q.id]) || !q.opts.some(o => o.k === k)) return;
    const l = crossed(a, q.id); a.el = Object.assign({}, a.el, { [q.id]: l.includes(k) ? l.filter(x => x !== k) : l.concat(k) }); persistAttempt(); render();
  }
  // What a marked question shows is part of its answer, so clearing leaves that alone.
  function uncross(all) { const a = S.attempt, id = a.qids[a.idx], el = {}; Object.keys(a.el || {}).forEach(k => { if (all ? a.marked[k] && !sim(a) : k !== id) el[k] = a.el[k]; }); a.el = el; persistAttempt(); }
  const crossedList = a => { const d = dataForAttempt(a); return a.qids.filter(id => d.byId[id] && crossedRight(a, d.byId[id])); };
  // On the results of a session: only when it happened, and one tap from the questions themselves.
  function crossedBox(a) { const n = crossedList(a).length; return n ? '<button class="tile elimbox" data-a="reviewcross">' + seal('strike', 'gold') + '<span class="txt"><b>You eliminated ' + n + ' correct answer' + (n === 1 ? '' : 's') + '</b><small>See ' + (n === 1 ? 'that question' : 'those questions') + ' again</small></span>' + I.chev + '</button>' : ''; }
  /* The choices of one question, with its explanation. Used by the question screen and, read-only, by the review list.
     o: { show: marking is showing, read: nothing can be tapped, open: explanation open } */
  function answerHtml(a, q, o) {
    const map = displayMap(a, q), order = orderOf(a, q), ans = a.ans[q.id], byKey = {}; q.opts.forEach(x => { byKey[x.k] = x; });
    let body;
    if (q.type === 'tf') body = '<div role="list">' + order.map(k => {
      const v = ans && ans[k], show = o.show || (!o.read && !sim(a) && marksOnTap(a, q) && v), ok = v === q.tf[k];
      const dis = show || o.read ? ' disabled' : '', hint = w => show && !ok && q.tf[k] === w ? ' class="right"' : '';
      return '<div class="tfrow" role="listitem"><span class="st"><b>' + map[k] + '.</b>' + esc(byKey[k].t) + '</span>' + (show ? '<span class="tfmark ' + (ok ? 'c' : 'y') + '">' + (ok ? I.check + said('correct') : I.x + said(v ? 'incorrect' : 'not answered')) + '</span>' : '') +
        '<span class="tfsw' + (show ? ok ? ' ok' : ' no' : '') + '" role="group" aria-label="Statement ' + map[k] + '">' + ['T', 'F'].map(w => '<button' + hint(w) + ' data-a="tf" data-k="' + k + '" data-v="' + w + '" aria-pressed="' + (v === w) + '"' + dis + '>' + tfWord(w) + '</button>').join('') + '</span>' +
        (show && (o.open || !o.show) ? '<p class="tfwhy"><b>' + tfWord(q.tf[k]) + '.</b> ' + esc(remapExp(q.notes[k] || '', map)) + '</p>' : '') + '</div>';
    }).join('') + '</div>';
    else if (q.type === 'typed') { body = typedHtml(q, ans, o.show, o.open, a); if (o.read) body = body.replace(/ id="tp-\d+"| for="tp-\d+"/g, ''); }
    else { const cut = crossed(a, q.id), solving = !o.show && !o.read; body = '<div class="opts" role="' + (o.read ? 'list' : 'radiogroup') + '" aria-label="Options">' + order.map(k => {
      const right = o.show && accepts(q, k), wrong = o.show && k === ans && !right, off = cut.includes(k), inner = '<span class="L">' + map[k] + '</span><span class="ot">' + optHtml(byKey[k]) + (off ? said('eliminated') : '') + '</span>' + (right ? '<span class="om">' + I.check + said(k === ans ? 'your answer, correct' : 'correct answer') + '</span>' : wrong ? '<span class="om">' + I.x + said('your answer, incorrect') + '</span>' : '');
      const cls = 'opt' + (right ? ' ok' : wrong ? ' no' : !o.show && ans === k ? ' sel' : '') + (o.show && k === ans ? ' picked' : '') + (off ? ' cut' : '');
      const cell = o.read ? '<div class="' + cls + '" role="listitem">' + inner + '</div>' : '<button class="' + cls + '" data-a="pick" data-k="' + k + '" role="radio" aria-checked="' + (ans === k) + '"' + (o.show ? ' disabled' : '') + '>' + inner + '</button>';
      return solving ? '<div class="optrow" role="presentation">' + cell + '<button class="cross" data-a="cross" data-k="' + k + '" aria-pressed="' + off + '" aria-label="Eliminate option ' + map[k] + '">' + I.strike + '</button></div>' : cell;
    }).join('') + '</div>' + (solving && cut.length ? '<button class="linkbtn uncross" data-a="uncross">Reset Eliminations</button>' : o.show && crossedRight(a, q) ? '<p class="cutnote">' + I.strike + 'You eliminated the correct answer.</p>' : ''); }
    return body;
  }
  function explainHtml(a, q, open) {
    if (!hasExplain(q)) return '';
    const map = displayMap(a, q), ans = a.ans[q.id];
    const inner = q.type === 'tf' ? (q.why ? '<p>' + nl(remapExp(q.why, map)) + '</p>' : '') + (q.note ? '<p class="origin">' + esc(q.note) + '</p>' : '') : q.type === 'typed' ? (q.note ? '<p class="origin">' + esc(q.note) + '</p>' : '') : explainSBA(a, q, ans, false);
    // Shown even while the explanation is folded: the lecturer has still to settle this answer.
    return (q.checking ? '<p class="origin checking"><b>Answer being checked.</b> It may change once the lecturer confirms it.</p>' : '') + '<div class="expl"><button class="exptoggle" data-a="explain" data-id="' + esc(q.id) + '" aria-expanded="' + open + '">Explanation' + I.chev + '</button>' + (open && inner ? '<div class="feedback" aria-live="polite">' + inner + '</div>' : '') + '</div>';
  }
  // What the footer's main button does now: a question that is not answered can be skipped, never blocked.
  function footer(a, q) {
    const last = a.idx === a.qids.length - 1, marked = !!a.marked[q.id], ans = a.ans[q.id], b = (act, l, main) => '<button class="btn main' + (main ? ' primary' : '') + '" data-a="' + act + '">' + l + '</button>', nx = 'Next <span class="bi">' + I.arrowR + '</span>';
    const ready = q.type === 'typed' ? Object.values(ans || {}).some(v => String(v).trim()) : isAnswered(q.id, a);
    return '<button class="btn icon" data-a="prev"' + (a.idx ? '' : ' disabled') + ' aria-label="Previous question">' + I.arrowL + '</button>' +
      (sim(a) ? b(last ? 'finish' : 'next', last ? 'Submit' : nx, true) : marked ? b(last ? 'finish' : 'next', last ? 'Finish' : nx, true) : optionsHidden(a, q) ? b('reveal', 'Show Options', true) + (last ? '' : '<button class="btn icon" data-a="next" aria-label="Skip this question">' + I.arrowR + '</button>') :
        ready ? b('check', 'Check Answer', true) : last ? b('finish', 'Finish', false) : b('next', 'Skip', false));
  }
  function viewQuiz() {
    const a = S.attempt, q = qOf(a.qids[a.idx]), n = a.qids.length, show = !sim(a) && !!a.marked[q.id], right = show && isRight(a, q), open = show && expOpen(a, q, right);
    const top = '<div class="qtop"><div class="qbar"><button class="iconbtn" data-a="exit" aria-label="Exit practice">' + I.x + '</button><button class="pos" data-a="navigator" aria-label="Question ' + (a.idx + 1) + ' of ' + n + '. Show all questions">' + (a.idx + 1) + ' of ' + n + I.chev + '</button>' +
      (a.limit ? '<span class="timer' + (a.limit - a.elapsed <= 60 ? ' low' : '') + '" id="timer" role="timer" aria-live="off">' + fmtTime(a.limit - a.elapsed) + '</span>' : '') + (sim(a) ? '<button class="iconbtn bmk" data-a="flagq" aria-pressed="' + !!(a.fl || {})[q.id] + '" aria-label="' + ((a.fl || {})[q.id] ? 'Remove the flag' : 'Flag to come back to') + '">' + I.flag + '</button>' : saveBtn(q.id)) + '<button class="iconbtn" data-a="qmenu" aria-label="More">' + I.more + '</button></div>' +
      '<div class="progress" aria-hidden="true"><div style="width:' + Math.round((a.idx + 1) / n * 100) + '%"></div></div></div>';
    const topic = (dataForAttempt(a).topics.find(t => t.id === q.topic) || {}).short || '';
    const line = a.say && a.say.id === q.id && dmcFor(a) !== 'off' ? bubbleHtml(a.say) : '';
    const kbd = '<p class="kbd" aria-hidden="true">' + (q.type === 'sba' ? '<kbd>A</kbd>–<kbd>' + LET[Math.max(0, q.opts.length - 1)] + '</kbd> choose · <kbd>Shift</kbd> + letter eliminate · ' : q.type === 'typed' ? '' : '<kbd>T</kbd>/<kbd>F</kbd> mark next statement · ') + '<kbd>Enter</kbd> ' + (sim(a) ? 'next' : 'check / next') + ' · <kbd>←</kbd><kbd>→</kbd> move</p>';
    return '<div class="wrap" id="main">' + top + (a.timeUp && !sim(a) ? '<p class="banner">Time\'s up. You can keep going at your own pace.</p>' : '') + '<article class="qcard" id="qcard"><p class="qtag"><span>' + esc(dataForAttempt(a).tells ? sim(a) ? q.sign ? 'Section 1 · Signs' : 'Section 2 · Theory' : q.sign && !getPrefs().showCat ? 'Sign' : topic : topic) + (q.type === 'tf' ? ' · True or false' : '') + '</span>' + (show ? qXp(a, q.id) : '') + '</p><p class="qstem">' + stemHtml(q) + '</p>' + figHtml(q, false, a) +
      (optionsHidden(a, q) ? '<p class="recall">Recall the answer first, then show the options.</p>' : (q.hint && !sim(a) && !show ? (a.hinted || {})[q.id] ? '<p class="gshint"><b>Hint</b> ' + esc(q.hint) + '</p>' : '<button class="linkbtn gshintb" data-a="hintq">' + I.spark + 'Show a hint</button>' : '') + answerHtml(a, q, { show, open })) + '<div id="say">' + line + '</div>' + (show ? explainHtml(a, q, open) : '') + '</article>' +
      (show ? '<div class="qlinks">' + passageLink(a, q) + cardLink(q) + '</div>' : '') + (S.inlineErr ? '<p class="inline-err" role="alert">' + esc(S.inlineErr) + '</p>' : '') + kbd + '</div><div class="qnav">' + footer(a, q) + '</div>' + sheetHtml();
  }

  /* ---------- question reports ---------- */
  const REPORT_REASONS = ['Incorrect answer', 'Incorrect explanation', 'Unclear explanation', 'Ambiguous question', 'Typographical error', 'Missing or incorrect image', 'Duplicate question', 'Technical problem', 'Suggestion', 'Other'];
  /* dq.reports = [{ id, qid, reason, body, at, state, tries, sentAt }]   state: 'waiting' (this device could not reach the internet),
     'failed' (the service answered and did not take it), 'sent' (the service confirmed it is in the administrators' queue).
     Only the service's own answer makes a report 'sent'. It is sent again with the same id, so a repeat is never stored twice. */
  const outbox = () => store.get('dq.reports', []), sendingNow = new Set();
  const putReport = x => store.set('dq.reports', [x].concat(outbox().filter(y => y.id !== x.id)).sort((a, b) => b.at - a.at).slice(0, 200));
  async function deliver(x) {
    if (sendingNow.has(x.id) || x.state === 'sent') return x; sendingNow.add(x.id); x.tries = (x.tries || 0) + 1;
    try {
      const C = window.DQCONF || {}, own = C.api && C.key, b = x.body, res = own ? await fetch(C.api + '/rest/v1/rpc/dq_report', { method: 'POST', headers: { apikey: C.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p: { id: x.id, kind: b.kind || (b.qid === 'app' ? 'app' : 'question'), ref: b.qid, ck: b.ck || '', v: b.v || 0, app: b.version, route: b.route, reason: b.reason, note: b.note, stem: b.stem } }) })
        : await fetch('/api/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({}, x.body, { id: x.id, website: '' })) }), j = await res.json().catch(() => ({}));
      if (res.ok && j.ok === true && j.stored === true) { x.state = 'sent'; x.sentAt = Date.now(); } else x.state = 'failed';
    } catch (e) { x.state = 'waiting'; }
    sendingNow.delete(x.id); putReport(x); return x;
  }
  let flushing = false;
  async function flushReports() { if (flushing) return; flushing = true; try { for (const x of outbox().filter(y => y.state !== 'sent' && (y.tries || 0) < 12)) if ((await deliver(x)).state === 'waiting') break; } finally { flushing = false; } if (S.sheet && S.sheet.kind === 'outbox') render(); }
  // What became of the reports of this device: asked when the list is opened. The answer names no one.
  const LATER = { new: 'Received', looking: 'Being checked', fixed: 'Corrected', closed: 'Closed' };
  async function reportNews() { const C = window.DQCONF || {}, l = outbox().filter(x => x.state === 'sent' && !/fixed|closed/.test(x.now || '')).slice(0, 50); if (!C.api || !C.key || !l.length) return; try { const r = await fetch(C.api + '/rest/v1/rpc/dq_report_state', { method: 'POST', headers: { apikey: C.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_ids: l.map(x => x.id) }) }), j = await r.json(); if (!r.ok) return; l.forEach(x => { const n = j[x.id]; if (n && (n.state !== x.now || n.reply !== (x.reply || ''))) putReport(Object.assign(x, { now: n.state, reply: n.reply })); }); if (S.sheet && S.sheet.kind === 'outbox') render(); } catch (e) { } }
  const REPORTSTATE = { waiting: 'Waiting for a connection', failed: 'Not delivered', sent: 'Delivered' };
  function outboxRow() { const l = outbox(); if (!l.length) return ''; const open = l.filter(x => x.state !== 'sent').length; return '<button class="tile" data-a="sheet" data-v="outbox">' + seal('flag', open ? 'gold' : 'green') + '<span class="txt"><b>Question reports</b><small>' + (open ? open + ' not delivered yet' : plural(l.length, 'report') + ' delivered') + '</small></span>' + I.chev + '</button>'; }
  // Single-answer questions in plain text can become flashcards. Pictures and maths would not survive as text.
  function cardLink(q) {
    if (q.sign) { const c = (store.get('dq.cards', null) || {}).cards || {}, on = Object.keys(c).some(k => c[k].src === 'sign:' + q.id + ':r'); return '<button class="reportlink" data-a="gscard" data-id="' + esc(q.id) + '"' + (on ? ' aria-pressed="true"' : '') + '>' + I.cards + (on ? 'In your flashcards' : 'Add to Flashcards') + '</button>'; }
    if (q.type !== 'sba' || q.stemHtml || q.opts.some(o => o.html) || figHtml(q)) return '';
    const c = (store.get('dq.cards', null) || {}).cards || {}, on = Object.keys(c).some(k => c[k].q === q.id || c[k].src === 'q:' + q.id);
    return '<button class="reportlink" data-a="savecard" data-id="' + esc(q.id) + '"' + (on ? ' aria-pressed="true"' : '') + '>' + I.cards + (on ? 'In your flashcards' : 'Create Flashcard') + '</button>';
  }
  const passageLink = (a, q) => window.DQLearn && S.links && S.learn ? window.DQLearn.passage(a, q) : '';
  const nowAttempt = () => S.attempt || (S.last && S.last.a);
  function saveCard(id) {
    const a = nowAttempt(), q = a && qOf(id, a); if (!q) return;
    loadCards().then(() => window.DQEdit.fromQuestion(q, a), () => toast('Flashcards could not load. Check your connection.'));
  }
  // The reader leaves finished cards in dq.cardinbox; the app puts them in its decks.
  function cardInbox() { const box = store.get('dq.cardinbox', null); if (Array.isArray(box) && box.length) loadCards().then(() => window.DQCards.take(store.get('dq.cardinbox', []), true)).then(() => { if (S.route && S.route.view === 'home') route('stay'); }).catch(() => {}); }
  const loadBank = () => script('bank.js', () => window.DQBank);
  const loadCards = () => Promise.all([script('cards.js', () => window.DQCards), script('fc-edit.js', () => window.DQEdit)]);
  const cardsDue = () => window.DQCore.dueCount();
  // An unsent note is kept, also through a reload or with no connection, until it is sent or emptied.
  const DRAFT = 'dq.reportdraft', keepDraft = sh => { if ((sh.note || '').trim()) store.set(DRAFT, { id: sh.id, reason: sh.reason, note: sh.note }); else if ((store.get(DRAFT, null) || {}).id === sh.id) store.del(DRAFT); };
  const withDraft = sh => { const d = store.get(DRAFT, null); return d && d.id === sh.id ? Object.assign(sh, { note: d.note, reason: sh.reason || d.reason }) : sh; };
  function reportCtx(id) {
    if (id === 'app') return { qid: 'app', kind: 'app', course: '', topic: 'The app', stem: '', collection: '' };
    if (S.sheet && S.sheet.ctx) return S.sheet.ctx; // a card from a DOMiNANCE deck
    const ck = S.sheet && S.sheet.ck, a = nowAttempt(), d = S.cache[ck || (a && a.courseKey)], q = d && d.byId[id], t = q && d.topics.find(x => x.id === q.topic);
    return { qid: id, kind: 'question', ck: ck || (a && a.courseKey) || '', v: (q && q.v) || 0, course: ck ? courseObj(routeFromKey(ck)).title : a ? a.courseTitle : '', topic: t ? (t.sysTitle ? t.sysTitle + ' › ' : '') + t.title : '', stem: q ? q.stem.slice(0, 400) : '', collection: q ? collName(q.src) : '' };
  }
  // One report from another page of the app (sc.js): kept first, then sent, and sent again later when that fails.
  async function report(ctx, reason, note) { const x = { id: newId().replace('at-', 'rp-'), qid: ctx.qid, reason, at: Date.now(), state: 'waiting', body: Object.assign({}, ctx, { reason, note, page: location.origin + location.pathname, route: S.route.view, version: ((S.news || {}).releases || [{ v: '' }])[0].v }) }; putReport(x); return (await deliver(x)).state; }
  async function sendReport() {
    const sh = S.sheet; if (!sh || sh.sending) return;
    const box = document.getElementById('rnote'); sh.note = box ? box.value.trim() : (sh.note || '');
    if (!sh.reason) { sh.err = 'Choose what is wrong first.'; render(); return; }
    if (sh.app && !sh.note) { sh.err = 'Write a few words so that we know what to look for.'; render(); return; }
    const same = !sh.app && outbox().find(x => x.qid === sh.id && x.reason === sh.reason), x = same || { id: newId().replace('at-', 'rp-'), qid: sh.id, reason: sh.reason, at: Date.now(), state: 'waiting', body: Object.assign(reportCtx(sh.id), { reason: sh.reason, note: sh.note, page: location.origin + location.pathname, route: S.route.view + (S.route.page ? '/' + S.route.page : ''), version: ((S.news || {}).releases || [{ v: '' }])[0].v }) };
    sh.sending = true; sh.err = ''; if (!same) putReport(x); store.del(DRAFT); await loadNews(); if (!x.body.version && S.news) x.body.version = S.news.releases[0].v; render();
    await deliver(x); sh.sending = false; sh.done = x.state; if (S.sheet === sh) render();
  }

  const dueRows = list => list.map(x => '<button class="tile" data-a="reviewdue" data-k="' + esc(x.ck) + '"><span class="seal t-red">' + I.refresh + '</span><span class="txt"><b>' + esc(x.c.title) + '</b><small>' + qs(x.n) + ' you missed before</small></span>' + I.chev + '</button>').join('');
  // Names on screen, saved value, and the two swatch colours. The saved values are older than the names and must stay.
  const THEMES = [['', 'Classic', '#2556d6', '#11265c'], ['amethyst', 'Violet', '#e2d6fb', '#472d8a'], ['eden', 'Emerald', '#cdeedd', '#155041'], ['aurelia', 'Amber', '#f2dfb8', '#573716'], ['blossom', 'Rose', '#f9d3de', '#6a2347']];
  function lookFields() {
    const mode = themeMode(), three = (list, attr, on) => '<div class="seg three">' + list.map(([v, l]) => '<button ' + attr + ' data-v="' + v + '" aria-pressed="' + (on === v) + '">' + l + '</button>').join('') + '</div>';
    return '<div class="field"><span class="lbl">Appearance</span>' + three([['light', 'Light'], ['dark', 'Dark'], ['system', 'System']], 'data-a="setmode"', mode) + '</div>' +
      '<div class="field"><span class="lbl">Colour theme</span><div class="themes">' + THEMES.map(([v, l, x, y]) => '<button data-a="setlook" data-k="colour" data-v="' + v + '" aria-pressed="' + (look('colour') === v) + '"><i style="--a:' + x + ';--b:' + y + '" aria-hidden="true"></i>' + l + '</button>').join('') + '</div></div>' +
      '<div class="field"><span class="lbl">Question text size</span>' + three([['', 'Standard'], ['large', 'Large'], ['larger', 'Larger']], 'data-a="setlook" data-k="text"', look('text')) + '</div>' +
      '<div class="setlist"><label class="check"><input type="checkbox" data-a="setsound"' + (SND.on() ? ' checked' : '') + '> Sounds</label><label class="check"><input type="checkbox" data-a="setmotion"' + (look('motion') ? ' checked' : '') + '> Reduce motion</label></div>' +
      '<button class="linkbtn" data-a="resetlook">Restore default look and sound</button>';
  }

  /* ---------- sheets (exit, navigator, submit, replace) ---------- */
  function sheetHtml() {
    const sh = S.sheet; if (!sh) return '';
    const a = S.attempt || {};
    const panel = (title, inner, cls) => '<div class="overlay flush" data-a="closesheet"><div class="sheet' + (cls ? ' ' + cls : '') + '" role="dialog" aria-modal="true" aria-labelledby="sh-t" data-stop="1"><div class="sshead"><h3 id="sh-t" tabindex="-1">' + title + '</h3><button class="iconbtn" data-a="closesheet" aria-label="Close">' + I.x + '</button></div>' + inner + '</div></div>';
    if (sh.kind === 'appearance') return panel('Appearance', lookFields());
    if (sh.kind === 'unfinished') { const list = unfinished(myYear()); return panel('Unfinished', list.length ? unfinishedRows(list) : '<p class="empty">Nothing is waiting for you.</p>'); }
    if (sh.kind === 'due') return panel('Review mistakes', '<div class="tiles">' + dueRows(dueCourses(myYear())) + '</div>');
    const own = sh.kind === 'bell' ? ['profile', 'bellSheet'] : /^pf/.test(sh.kind) ? ['profile', 'sheet'] : /^fr/.test(sh.kind) ? ['friends', 'sheet'] : /^rw/.test(sh.kind) ? ['rewards', 'sheet'] : sh.kind === 'pgshare' ? ['recap', 'sheet'] : null;
    if (own) { const M = own[0] === 'recap' ? window.DQRecap : own[0] === 'friends' ? window.DQFriends : window[MODS[own[0]][1]]; if (M) return M[own[1]](sh, panel); if (MODS[own[0]]) loadPage(own[0]).then(() => { if (S.sheet === sh) render(); }, () => { closeTop(); toast('This could not load. Check your connection.'); }); return panel('', '<div class="loading" role="status"><span class="spin" aria-hidden="true"></span>Loading…</div>'); }
    if (sh.kind === 'acout') return window.DQAccount.sheet(sh, panel);
    if (/^ar-/.test(sh.kind)) return window.DQArenaUI ? window.DQArenaUI.sheet(sh, panel) : '';
    if (sh.kind === 'setup') return setupSheet(sh);
    if (sh.kind === 'sessions') { const l = unfinished(myYear(), sh.ck).filter(x => x.act === 'resume'); return panel('Saved sessions', l.length ? unfinishedRows(l) : '<p class="empty">Nothing is saved for later.</p>'); }
    if (sh.kind === 'outbox') return panel('Question reports', '<ul class="outbox">' + outbox().map(x => '<li><span class="txt"><b>' + esc(x.reason) + '</b><small>' + esc((x.body.topic || x.body.course || '').split(' › ').pop()) + ' · ' + new Date(x.at).toLocaleDateString('en-GB') + (x.reply ? '</small><small>' + esc(x.reply) : '') + '</small></span><span class="st ' + x.state + '">' + (x.state === 'sent' && LATER[x.now] || REPORTSTATE[x.state]) + '</span></li>').join('') + '</ul>' + (outbox().some(x => x.state !== 'sent') ? '<p class="empty">These are kept on this device and sent again when it is online.</p><button class="btn primary" data-a="flushreports">Try again now</button>' : ''));
    if (sh.kind.indexOf('fc') === 0) return window.DQCards ? window.DQCards.sheet(sh, panel) : '';
    if (sh.kind.indexOf('bk') === 0) return window.DQBank ? window.DQBank.sheet(sh, panel) : '';
    if (sh.kind.indexOf('ln') === 0) return window.DQLearn ? window.DQLearn.sheet(sh, panel) : '';
    if (sh.kind.indexOf('st') === 0) return window.DQStudy ? window.DQStudy.sheet(sh, panel) : '';
    if (sh.kind.indexOf('gs') === 0) return window.DQGSL ? window.DQGSL.sheet(sh, panel) : '';
    if (sh.kind.indexOf('px') === 0) return window.DQPrac ? window.DQPrac.sheet(sh, panel) : '';
    if (sh.kind === 'exit') {
      const n = a.qids.length, done = answeredIn(a), marked = a.qids.filter(id => a.marked[id]), ok = marked.filter(id => isRight(a, qOf(id))).length, stat = (v, l, c) => '<span class="' + c + '"><b>' + v + '</b><small>' + l + '</small></span>';
      return panel('Leaving practice?', '<p class="leavewhat"><b>' + esc(a.label) + '</b>' + esc(a.courseTitle) + ' · ' + collName(a.coll) + '</p><div class="leavebar"><span>' + done + ' of ' + n + ' answered</span><i class="fbar" aria-hidden="true"><i style="width:' + Math.round(done / n * 100) + '%"></i></i></div>' +
        (sim(a) ? '<p class="leavenote">The clock is still running. If you leave without saving, this simulation ends and no score is kept. If you save it, the clock stops until you come back.</p>' : '<div class="leavestats">' + stat(ok, 'Correct', 'c') + stat(marked.length - ok, 'Incorrect', 'y') + stat(n - done, 'Remaining', '') + '</div>') +
        '<label class="check"><input type="checkbox" id="keep"' + (sh.keep ? ' checked' : '') + '> Save session for later</label>' +
        '<div class="acts-col"><button class="btn primary" data-a="leave">' + (sh.keep ? 'Save &amp; exit' : 'Exit practice') + '</button><button class="btn" data-a="finishnow">Finish &amp; view results</button></div>', 'leavesheet');
    }
    if (sh.kind === 'nav' || sh.kind === 'rnav') {
      const rv = sh.kind === 'rnav', A = rv ? S.last.a : a, hide = !rv && sim(A), f = sh.f || 'all', saved = savedAll();
      const st = A.qids.map((id, i) => { const q = qOf(id, A), m = rv ? A.res[id] != null : !hide && A.marked[id]; return { id, i, ok: m && isRight(A, q), bad: m && !isRight(A, q), done: rv ? m : isAnswered(id, A), cur: !rv && i === A.idx, sv: !!saved[id], fl: !!(A.fl || {})[id], sign: q.sign }; });
      const FL = [['all', 'All', st], ['none', 'Unanswered', st.filter(x => !x.done)]].concat(hide ? [] : [['bad', 'Incorrect', st.filter(x => x.bad)]], rv || !sim(A) ? [['saved', 'Saved', st.filter(x => x.sv)]] : [['flag', 'Flagged', st.filter(x => x.fl)]], dataForAttempt(A).tells && st.some(x => x.sign) && st.some(x => !x.sign) ? [['s1', 'Signs', st.filter(x => x.sign)], ['s2', 'Theory', st.filter(x => !x.sign)]] : []), now = (FL.find(x => x[0] === f) || FL[0])[2];
      return panel('Questions', '<div class="chips gfilter" role="group" aria-label="Show">' + FL.map(([v, l, x]) => '<button class="chip" data-a="gridfilter" data-v="' + v + '" aria-pressed="' + (f === v) + '">' + l + ' <i>' + x.length + '</i></button>').join('') + '</div>' +
        (now.length ? '<div class="grid">' + now.map(x => '<button class="dot' + (x.ok ? ' okd' : x.bad ? ' nod' : x.done ? ' done' : '') + (x.cur ? ' cur' : '') + '" data-a="' + (rv ? 'rjump' : 'jump') + '" data-i="' + x.i + '"' + (x.cur ? ' aria-current="true"' : '') + ' aria-label="Question ' + (x.i + 1) + ', ' + (x.ok ? 'correct' : x.bad ? 'incorrect' : x.done ? 'answered' : 'unanswered') + (hide ? x.fl ? ', flagged' : '' : x.sv ? ', saved' : '') + '">' + (x.i + 1) + (x.ok ? '<i class="ds">' + I.check + '</i>' : x.bad ? '<i class="ds">' + I.x + '</i>' : '') + ((hide ? x.fl : x.sv) ? '<span class="fl" aria-hidden="true"></span>' : '') + '</button>').join('') + '</div>' : '<p class="empty">Nothing here.</p>') +
        '<p class="legend">' + (hide ? '<span><i class="done"></i>Answered</span>' : '<span><i class="ok"></i>Correct</span><span><i class="no"></i>Incorrect</span>') + '<span><i></i>Unanswered</span><span><i class="fl"></i>' + (hide ? 'Flagged' : 'Saved') + '</span></p>', 'gridsheet');
    }
    if (sh.kind === 'qmenu') {
      const id = a.qids[a.idx], q = qOf(id), row = (act, icon, tint, t, s, more) => '<button class="tile" data-a="' + act + '"' + (more || '') + '>' + seal(icon, tint) + '<span class="txt"><b>' + t + '</b>' + (s ? '<small>' + s + '</small>' : '') + '</span>' + I.chev + '</button>', p = getPrefs();
      return panel('Options', '<div class="tiles">' + (sim(a) ? '' : row('qprefs', 'sliders', 'blue', 'Practice preferences', (a.settings.markOn === 'tap' ? 'Instant marking' : 'Check Answer') + ' · Agent DMC ' + ({ normal: 'Normal', duty: 'Off Duty' }[p.xpo ? p.dmc : ''] || 'Off'))) +
        row('bookmark', 'mark', 'violet', isSaved(id) ? 'Remove from Saved Questions' : 'Save this question', '', ' data-id="' + esc(id) + '"') + (Object.keys(a.el || {}).some(k => a.el[k].length && (sim(a) || !a.marked[k])) ? row('uncrossall', 'strike', 'blue', 'Reset Eliminations', 'In every question not marked yet') : '') + row('report', 'flag', 'gold', 'Report question', '', ' data-id="' + esc(id) + '"') + row('endpractice', 'archive', 'red', sim(a) ? 'End simulation' : 'End practice', '') + '</div>' +
        '<div class="field"><span class="lbl">Question text size</span><div class="seg three">' + [['', 'Standard'], ['large', 'Large'], ['larger', 'Larger']].map(([v, l]) => '<button data-a="setlook" data-k="text" data-v="' + v + '" aria-pressed="' + (look('text') === v) + '">' + l + '</button>').join('') + '</div></div>' + '<div class="swrow"><label><span><b>Sounds</b></span><input type="checkbox" role="switch" data-a="setsound"' + (SND.on() ? ' checked' : '') + '></label></div>');
    }
    if (sh.kind === 'qprefs') return panel('Practice preferences', prefFields(true) + '<p class="empty">These also become your settings for new sessions.</p>');
    if (sh.kind === 'submit') {
      const missing = a.qids.map((id, i) => isAnswered(id, a) ? null : i).filter(i => i !== null);
      return panel(missing.length + ' question' + (missing.length === 1 ? '' : 's') + ' not answered', '<p>' + (sim(a) ? 'Unanswered questions score zero in a simulation.' : 'Your score counts only the questions you answered. The rest are shown separately.') + ' Choose a number to go back to it.</p><div class="grid">' +
        missing.map(i => '<button class="dot" data-a="jump" data-i="' + i + '">' + (i + 1) + '</button>').join('') + '</div><div class="acts"><button class="btn" data-a="jump" data-i="' + missing[0] + '">Go to first</button><button class="btn primary" data-a="submitnow">' + (sim(a) ? 'Submit' : 'Finish') + '</button></div>');
    }
    if (sh.kind === 'report') {
      const legacy = store.get('dq.reported', {})[sh.id], past = outbox().filter(x => x.qid === sh.id);
      if (sh.done) return panel(({ sent: 'Report delivered', waiting: 'Saved, not sent yet', failed: 'Not delivered' })[sh.done], '<p>' + ({ sent: 'It is in the administrators’ queue now. Thank you for checking.', waiting: 'This device could not connect. The report is kept here and goes by itself when you are back online.', failed: 'The report service did not accept it, so no administrator has seen it. It is kept on this device and will be tried again.' })[sh.done] + '</p><div class="acts">' + (sh.done === 'sent' ? '' : '<button class="btn" data-a="rsend">Try again</button>') + '<button class="btn primary" data-a="closesheet">Done</button></div>', 'report');
      return panel(sh.app ? 'Tell us' : sh.ctx ? { breakdown: 'Report this Breakdown', station: 'Report station', sign: 'Report sign' }[sh.ctx.kind] || 'Report card' : 'Report question', (sh.app ? '<p>We see only what you write here, the page you were on and the app’s version.</p>' : '<p>What is wrong with it?</p>') + '<div class="chips" role="group" aria-label="Reason">' + (sh.app ? ['Technical problem', 'Suggestion'] : sh.ctx && sh.ctx.kind === 'breakdown' ? ['Incorrect information', 'Hard to understand', 'Typographical error', 'Missing or incorrect image', 'Suggestion', 'Other'] : REPORT_REASONS).map(l => '<button class="chip" data-a="rreason" data-v="' + l + '" aria-pressed="' + (sh.reason === l) + '">' + l + '</button>').join('') + '</div>' +
        (past.length && !sh.app ? '<p class="empty">You already reported: ' + past.map(x => esc(x.reason) + ' (' + REPORTSTATE[x.state].toLowerCase() + ')').join(', ') + '.</p>' : legacy ? '<p class="empty">You reported this question before.</p>' : '') +
        '<label for="rnote" class="sr">Details, optional</label><textarea id="rnote" maxlength="500" rows="3" placeholder="' + (sh.app ? 'What happened, or what would you like?' : 'Optional: tell us more') + '">' + esc(sh.note || '') + '</textarea>' +
        (sh.err ? '<p class="inline-err" role="alert">' + esc(sh.err) + '</p>' : '') +
        '<div class="acts"><button class="btn" data-a="closesheet">Cancel</button><button class="btn primary" data-a="rsend"' + (sh.sending ? ' aria-disabled="true"' : '') + '>' + (sh.sending ? 'Sending…' : 'Send report') + '</button></div>', 'report');
    }
    return '';
  }

  /* ---------- answering + Agent DMC (setting key: xpo) ---------- */
  // Weekly-quiz courses remember which questions were last answered wrong, for Review mistakes.
  function noteMiss(a, id, right) {
    if (!a.slot || !(courseRootObj(a.route) || {}).quizzes) return;
    const k = 'dq.miss.' + a.courseKey, m = store.get(k, {});
    if (right ? !m[id] : false) return;
    if (right) delete m[id]; else m[id] = Date.now();
    store.set(k, m);
  }
  function markQuestion(q) {
    const a = S.attempt; if (a.marked[q.id]) return;
    a.marked[q.id] = true; a.markCount++;
    const g = grade(q, a.ans[q.id]), was = recOf(a.courseKey)[q.id];
    noteMiss(a, q.id, g.correct); learn(a, [[q.id, g.correct]]);
    S.fx = { kind: g.correct ? 'ok' : 'no', hard: g.correct && q.diff === 'hard' };
    if (g.correct) {
      a.streak++; a.best = Math.max(a.best, a.streak); a.wrongRun = 0;
      if (a.streak === 3) comment('streak3', true); else if (a.streak === 5) comment('streak5', true); else if (a.streak >= 10 && a.streak % 5 === 0) comment('streak10', true);
      else if (was && was.ok === 0) comment('corrected', true); else if (q.diff === 'hard' && Math.random() < .5) comment('hardCorrect');
      if (getPrefs().advance && a.idx < a.qids.length - 1) advanceSoon(a);
    } else {
      a.streak = 0; a.wrongRun++; // from the second miss in a row he only encourages
      if (a.wrongRun >= 3 && a.wrongRun % 3 === 0) comment('wrongRun', true); else if (a.wrongRun < 2 && q.diff === 'easy' && Math.random() < .5) comment('easyWrong');
    }
  }
  // Moving on by itself: only after a right answer, and anything the student does first stops it.
  function stopAdvance() { clearTimeout(S.advT); S.advT = 0; }
  function advanceSoon(a) { const at = a.idx; stopAdvance(); S.advT = setTimeout(() => { S.advT = 0; if (S.attempt === a && a.idx === at && !S.sheet && S.route.view === 'quiz' && !document.querySelector('.zoom') && !(a.exp || {})[a.qids[at]]) move(1); }, a.say && a.say.id === a.qids[at] ? 2600 : 1500); }
  function onPick(k) {
    const a = S.attempt, q = qOf(a.qids[a.idx]);
    if (a.settings.marking === 'go' && a.marked[q.id]) return;
    if (optionsHidden(a, q)) return;
    SND.play('tap');
    a.ans[q.id] = k; S.inlineErr = '';
    if (marksOnTap(a, q)) markQuestion(q);
    persistAttempt(); render();
  }
  function onTF(k, v) {
    const a = S.attempt, q = qOf(a.qids[a.idx]);
    if (a.settings.marking === 'go' && a.marked[q.id]) return;
    const cur = Object.assign({}, a.ans[q.id] || {});
    if (marksOnTap(a, q) && cur[k]) return;
    SND.play('tap');
    cur[k] = v; a.ans[q.id] = cur; S.inlineErr = '';
    if (marksOnTap(a, q) && q.opts.every(o => cur[o.k])) markQuestion(q);
    persistAttempt(); render();
  }
  function onCheck() {
    const a = S.attempt, q = qOf(a.qids[a.idx]);
    if (q.type === 'tf') { if (!isAnswered(q.id, a)) { S.inlineErr = 'Answer every statement first.'; render(); return; } }
    else if (q.type === 'typed') { if (!Object.values(a.ans[q.id] || {}).some(v => String(v).trim())) { S.inlineErr = 'Type an answer first.'; render(); return; } }
    else if (!a.ans[q.id]) { S.inlineErr = 'Pick an answer first.'; render(); return; }
    S.inlineErr = ''; markQuestion(q); persistAttempt(); render();
  }
  function move(delta) {
    const a = S.attempt; const ni = a.idx + delta; stopAdvance();
    if (ni < 0 || ni >= a.qids.length) return;
    a.idx = ni; delete a.say; S.inlineErr = ''; persistAttempt();
    navComment(); render(); window.scrollTo(0, 0);
  }
  function navComment() {
    const a = S.attempt, n = a.qids.length; if (n < 6) return;
    if (a.idx === Math.floor(n / 2) && !a.seen.halfway) { a.seen.halfway = 1; comment('halfway', false, true); }
    else if (a.idx === n - 1 && !a.seen.last) { a.seen.last = 1; comment('lastQuestion', false, true); }
  }
  function tryFinish() {
    const a = S.attempt;
    if (a.qids.some(id => !isAnswered(id, a))) { S.sheet = { kind: 'submit' }; render(); return; }
    finish();
  }

  function runFx() {
    const fx = S.fx; S.fx = null; if (!fx) return;
    const a = S.attempt; if (!a) return;
    if (fx.kind === 'ok') SND.play(a.streak >= 3 && a.streak % 5 === 0 || a.streak === 3 ? 'streak' : 'ok');
    if (fx.kind === 'no') { SND.play('no'); focusExplanation(a); }
    if (dmcFor(a) === 'off') return;
    const card = document.getElementById('qcard'); const rm = reduceMotion();
    if (fx.kind === 'ok' && card) {
      const tgt = card.querySelector('.opt.ok') || card.querySelector('.tfsw.ok') || card;
      if (!rm) tgt.classList.add(fx.hard ? 'gold' : 'pulse-ok');
      if (fx.hard && !rm) confetti(14, tgt);
    }
    if (fx.kind === 'no') {
      if (card && !rm) card.classList.add('shake');
      try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) { }
    }
  }
  function focusExplanation(a) {
    const idx = a.idx;
    setTimeout(() => {
      if (!S.attempt || S.attempt.idx !== idx || S.route.view !== 'quiz' || S.sheet) return;
      const card = document.getElementById('qcard'); if (!card) return;
      const no = card.querySelector('.tfsw.no'), t = no ? no.closest('.tfrow') : card.querySelector('.tpart.no .tres') || card.querySelector('.expl'); if (!t) return;
      const r = t.getBoundingClientRect(); if (r.top > 70 && r.top < window.innerHeight - 190) return;
      if (t.matches('.expl')) window.scrollBy({ top: r.top - window.innerHeight * .55, behavior: reduceMotion() ? 'auto' : 'smooth' }); // the marked choices stay in sight above it
      else t.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
    }, 650);
  }
  /* ---------- Agent DMC ----------
     He speaks in the question card, under the choices, so he never covers a choice or the footer. data/comments.json holds his
     lines by moment. offDuty holds the lines only Off Duty uses: "_only" lists older lines kept for that mode.
     dq.dmc = the last 60 lines he used, so that sessions do not repeat him. */
  const dmcMode = () => { const p = getPrefs(); return p.xpo ? p.dmc : 'off'; };
  const dmcFor = a => a.check || sim(a) ? 'off' : dmcMode();
  const FACE = { streak3: 'smug', streak5: 'celebrating', streak10: 'shocked', hardCorrect: 'shocked', easyWrong: 'suspicious', wrongRun: 'encouraging', corrected: 'happy', halfway: 'neutral', lastQuestion: 'neutral', improved: 'happy', personalBest: 'celebrating', resultPerfect: 'celebrating', resultHigh: 'happy', resultMid: 'neutral', resultLow: 'encouraging' };
  // Pictures, their sizes and the name badge that stands in for them are in agents.js and data/agents.json.
  const AG = window.DQAgents, dmcFace = (face, state) => AG.art('dmc', 'reaction', state || AG.state(face), 'dmcface');
  const bubbleHtml = s => '<div class="bubble">' + dmcFace(s.face) + '<span class="bb"><b class="bn">Agent DMC</b><span class="bx">' + esc(s.text) + '</span>' + (s.help ? '<span class="bh">' + s.help + '</span>' : '') + '</span></div>';
  function dmcLine(a, group, must) {
    const mode = dmcFor(a), C = S.comments || {}, O = C.offDuty || {}; if (mode === 'off') return '';
    // JayTee teaches gross anatomy only, so his lines (and "gross class") stay in gross anatomy questions
    const q = qOf(a.qids[a.idx], a), gross = !!q && q.sys === 'gross', only = O._only || [], recent = store.get('dq.dmc', []);
    const ok = l => !a.used.includes(l) && (gross || !/JayTee|gross class/i.test(l)), fresh = l => ok(l) && !recent.includes(l), all = C[group] || [];
    const sharp = mode === 'duty' ? (O[group] || []).concat(all.filter(l => only.includes(l))) : [], base = all.filter(l => !only.includes(l)), every = base.concat(sharp);
    const from = [Math.random() < .65 ? sharp.filter(fresh) : [], every.filter(fresh), every.filter(ok), must ? every : []].find(l => l.length); if (!from) return '';
    const line = pick(from); a.used.push(line); store.set('dq.dmc', [line].concat(recent.filter(l => l !== line)).slice(0, 60)); return line;
  }
  // After several misses in a row, one practical next step under the line, without naming a score.
  function calmHelp(a) {
    const q = qOf(a.qids[a.idx], a), ck = courseKeyOf(a.route), b = q && breakdownOf(ck, q.topic);
    return b ? '<a data-read href="' + esc(readHref(ck, b)) + '">Read this topic</a>, then come back. Your place is saved.' : 'Read each explanation before you move on. A shorter round is fine too.';
  }
  function comment(group, priority, moving) {
    const a = S.attempt, gap = a.markCount - a.lastComment; if (!moving && !(gap >= 5 || (priority && gap >= 3))) return;
    const text = dmcLine(a, group); if (!text) return;
    a.say = { id: a.qids[a.idx], text, face: FACE[group], help: group === 'wrongRun' ? calmHelp(a) : '' }; if (!moving) a.lastComment = a.markCount; SND.play('pop'); setTimeout(showSay, 60);
  }
  // On a long question the bubble can land under the footer. Bring it up, but never push the marked answers off the top.
  function showSay() {
    const b = document.querySelector('.bubble'), foot = document.querySelector('.qnav'), head = document.querySelector('.qtop'); if (!b || !foot || !head || S.sheet) return;
    const need = b.getBoundingClientRect().bottom + 12 - foot.getBoundingClientRect().top, tops = [...document.querySelectorAll('.opt.ok,.opt.picked,.tfrow,.tpart')].map(e => e.getBoundingClientRect().top), room = Math.min(...tops) - head.getBoundingClientRect().bottom - 10;
    if (need > 0 && room > 0) window.scrollBy({ top: Math.min(need, room), behavior: reduceMotion() ? 'auto' : 'smooth' });
  }
  function toast(text) { document.querySelectorAll('.toast').forEach(b => b.remove()); const b = document.createElement('div'); b.className = 'toast'; b.setAttribute('role', 'status'); b.textContent = text; document.body.appendChild(b); setTimeout(() => b.remove(), 2500); }
  function confetti(count, anchor) {
    // Respect reduced motion with a gentle burst (fewer pieces, small pop, no spin, quick fade)
    // rather than nothing at all, so the celebration still lands.
    if (!document.body.animate) return; // very old browsers: skip confetti rather than leave dots on screen
    const calm = reduceMotion();
    const colors = ['#ffc745', '#2fbf71', '#7fa6ff', '#ef5b6e', '#ffffff'];
    let x = window.innerWidth / 2, y = window.innerHeight / 3;
    if (anchor && anchor.getBoundingClientRect) { const r = anchor.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }
    const n = calm ? Math.min(count, 16) : count;
    for (let i = 0; i < n; i++) {
      const p = document.createElement('span'); p.className = 'conf';
      p.style.left = x + 'px'; p.style.top = y + 'px'; p.style.background = colors[i % colors.length];
      document.body.appendChild(p);
      const ang = Math.random() * Math.PI * 2;
      const dist = calm ? 18 + Math.random() * 34 : 60 + Math.random() * (count > 30 ? 260 : 120);
      const dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist - (calm ? 8 : 40);
      const fall = calm ? 18 : 120, rot = calm ? 0 : Math.random() * 540;
      // fill: both keeps each piece hidden before it starts and after it ends, so none flash or snap back
      const an = p.animate([{ transform: 'translate(-50%,-50%) rotate(0)', opacity: 1 }, { transform: 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + (dy + fall) + 'px)) rotate(' + rot + 'deg)', opacity: 0 }], { duration: calm ? 650 : 900 + Math.random() * 600, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' });
      an.onfinish = an.oncancel = () => p.remove();
      setTimeout(() => p.remove(), 2500);
    }
  }

  /* ---------- timer ---------- */
  // Study time stops when the page is hidden, the phone sleeps or nothing is touched for two minutes.
  const IDLE = 12e4; S.touched = Date.now(); ['pointerdown', 'keydown', 'touchmove', 'wheel'].forEach(n => window.addEventListener(n, () => { S.touched = Date.now(); }, { passive: true, capture: true }));
  function startTimer() {
    stopTimer(); const a = S.attempt; if (!a || a.finished) return;
    let lastTick = Date.now();
    S.timerId = setInterval(() => {
      const now = Date.now(), gap = (now - lastTick) / 1000; lastTick = now;
      if (!document.hidden && gap <= 5 && now - S.touched < IDLE) a.active = (a.active || 0) + gap; // time really spent, for My Progress
      // ordinary practice waits while the student decides whether to leave, or while the phone sleeps; a simulation does not
      if (!sim(a) && (document.hidden || gap > 5 || (S.sheet && S.sheet.kind === 'exit'))) return;
      a.elapsed += gap;
      if (Math.round(a.elapsed) % 5 === 0) persistAttempt();
      if (!a.limit) return;
      const left = a.limit - a.elapsed, el = document.getElementById('timer');
      if (el) { el.textContent = fmtTime(left); el.classList.toggle('low', left <= 60); }
      if (left <= 60 && !a.warned && left > 0) { a.warned = true; toast('1 minute left'); }
      if (left <= 0 && !a.timeUp) {
        a.timeUp = true;
        if (a.settings.marking === 'end') { stopTimer(); toast('Time\'s up. Your quiz was submitted.'); finish(); }
        else { a.limit = null; persistAttempt(); render(); toast('Time\'s up'); }
      }
    }, 1000);
  }
  function stopTimer() { if (S.timerId) { clearInterval(S.timerId); S.timerId = null; } }

  /* ---------- finish + results ---------- */
  /* What a session came to. Ordinary practice: accuracy = right / attempted, by question, and a skipped question costs nothing.
     A simulation and an Understanding Check are scored on marks, with nothing for a blank. */
  function score(a, d) {
    const L = { got: 0, total: 0, wrong: 0, missing: 0, right: 0, bad: 0, blank: 0, topics: {} }, res = {}; let run = 0, best = 0;
    a.qids.forEach(id => {
      const q = d.byId[id], g = grade(q, a.ans[id]), tried = !!a.marked[id] || isAnswered(id, a), t = L.topics[q.topic] || (L.topics[q.topic] = { got: 0, total: 0, blank: 0 });
      L.got += g.got; L.total += g.total; L.wrong += g.wrongMarks; L.missing += g.missing;
      if (!tried) { L.blank++; t.blank++; run = 0; return; }
      res[id] = g.correct ? 1 : 0; t.total++;
      if (g.correct) { L.right++; t.got++; run++; best = Math.max(best, run); } else { L.bad++; run = 0; }
    });
    L.tried = L.right + L.bad; L.best = Math.max(best, a.best || 0);
    L.pct = a.check || sim(a) ? L.total ? Math.round(L.got / L.total * 100) : 0 : L.tried ? Math.round(L.right / L.tried * 100) : null;
    return { L, res };
  }
  /* Two results are compared only when they are like for like: the same questions, chosen the same way, marked the same way,
     with every question attempted both times. */
  const likeKey = (a, L) => L.blank ? '' : [(a.scope || {}).kind || '', sim(a) ? 'sim' : 'go', a.qids.length, a.qids.slice().sort().join().split('').reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36)].join('.');
  const scopeKey = a => a.scope && ['topics', 'paper'].includes(a.scope.kind) ? a.coll + '.' + a.scope.kind + '.' + a.scope.sel.slice().sort().join('+') : '';
  /* dq.att.<id> = one finished session: questions, order of choices, answers, result. Written once and never changed.
     dq.hist.<course> = the list of them. The newest 200 keep their answers; older ones keep their score. */
  function keepAttempt(rec, entry) {
    const hk = 'dq.hist.' + rec.courseKey, old = store.get(hk, []); if (old.some(h => h.id === entry.id)) return;
    store.set(hk, [entry].concat(old).slice(0, 400));
    const all = store.keys('dq.hist.').flatMap(k => store.get(k, []).filter(h => h.id)).sort((a, b) => b.at - a.at), drop = from => all.slice(from).forEach(h => store.del('dq.att.' + h.id));
    drop(200); const put = () => { try { localStorage.setItem('dq.att.' + rec.id, JSON.stringify(rec)); return true; } catch (e) { return false; } };
    if (!put()) { drop(60); if (!put()) toast('Your score is saved, but this phone has no room to keep the answers.'); }
  }
  function finish() {
    const a = S.attempt; stopTimer(); stopAdvance(); a.finished = true; delete a.say;
    const d = dataForAttempt(a), { L, res } = score(a, d), marks = Object.keys(res).map(id => [id, res[id] === 1]), now = Date.now(), ck = a.courseKey; if (!a.id) a.id = 'old-' + a.started;
    if (sim(a)) marks.forEach(m => noteMiss(a, m[0], m[1]));
    learn(a, marks); // counts simulation answers, and answers from sessions saved before progress was recorded
    const hist = store.get('dq.hist.' + ck, []), like = likeKey(a, L), sk = scopeKey(a), was = like && hist.find(h => h.like === like), before = sk && L.tried >= 10 ? hist.filter(h => h.sk === sk && h.tried >= 10 && h.pct != null).map(h => h.pct) : [];
    L.delta = was && was.pct != null && L.pct != null ? L.pct - was.pct : null;
    const group = !L.tried ? '' : L.pct === 100 && L.tried >= 5 ? 'resultPerfect' : before.length && L.pct > Math.max(...before) && L.pct >= 50 ? 'personalBest' : L.delta >= 10 ? 'improved' : L.pct >= 80 ? 'resultHigh' : L.pct >= 50 ? 'resultMid' : 'resultLow', text = group && dmcLine(a, group, true);
    if (text) L.verdict = { text, face: FACE[group] };
    const order = {}; a.qids.forEach(id => { if (a.order && a.order[id]) order[id] = a.order[id]; });
    const rec = { v: 3, id: a.id, courseKey: ck, courseTitle: a.courseTitle, route: a.route, coll: a.coll, label: a.label, scope: a.scope || null, sched: !!a.sched, check: a.check, settings: a.settings, limit0: a.settings.timer === 'off' ? null : a.limit0 || a.limit, qids: a.qids, order, ans: a.ans, el: crossedAny(a) ? a.el : undefined, res, elapsed: Math.round(a.elapsed), started: a.started, ended: now, L };
    if (a.check) window.DQLearn.finished(a, L.got, L.total);
    else if (sim(a)) window.DQP.record([{ k: 'm', ses: a.id, q: window.DQP.seed(a.qids), ck, md: 'qb', t: now, x: [L.got, L.total, L.tried, a.qids.length] }]);
    const s = sim(a) || a.check;
    keepAttempt(rec, { v: 3, id: a.id, at: now, coll: a.coll, label: a.label, pct: L.pct, got: s ? L.got : L.right, total: s ? L.total : L.tried, tried: L.tried, n: a.qids.length, secs: rec.elapsed, sim: s ? 1 : undefined, like: like || undefined, sk: sk || undefined });
    S.last = resultOf(rec); S.last.celebrate = true;
    store.del(saveKey(slotOf(a))); S.attempt = null; S.sheet = null;
    go('#/results/' + rec.id, { replace: true });
  }
  const resultOf = rec => Object.assign({}, rec.L, { a: rec });
  // The result an address names. Results opened by an older version of the app were kept for the visit only.
  async function lastResult(id) {
    if (S.last && (!id || S.last.a.id === id) && S.last.a.res) return true;
    let L = null; const rec = id && store.get('dq.att.' + id, null);
    if (rec) L = resultOf(rec); else if (!id) try { L = JSON.parse(sessionStorage.getItem('dq.lastresult')); } catch (e) { }
    if (!L || !L.a || !mineOnly(L.a.route)) return false;
    let d; try { d = await loadCourseOnce(L.a.courseKey, courseObj(L.a.route)); } catch (e) { return false; }
    L.a.qids = L.a.qids.filter(k => d.byId[k]); if (!L.a.res) { L.a.marked = L.a.marked || {}; const s = score(L.a, d); L.a.res = s.res; Object.assign(L, s.L); }
    S.last = L; return true;
  }
  const spent = s => { s = Math.round(s); return s < 60 ? s + ' s' : s < 3600 ? Math.floor(s / 60) + ' min' + (s % 60 ? ' ' + s % 60 + ' s' : '') : Math.floor(s / 3600) + ' h ' + Math.floor(s % 3600 / 60) + ' min'; };
  const breakdownOf = (ck, topic) => { const b = (S.links || {})[ck]; return (b && S.reading && b.topics.find(s => chapterTopic(ck, s) === topic && S.reading[s] && !(PUB() && PUB().gone('b:' + s)))) || ''; };
  function viewResults() {
    const L = S.last, a = L.a, d = dataForAttempt(a), r = a.route, ck = a.courseKey, exam = sim(a);
    if (a.check && window.DQLearn) return window.DQLearn.results(L);
    const say = L.verdict && dmcMode() !== 'off' ? L.verdict : null, stat = (v, l, c) => '<span class="' + (c || '') + '"><b>' + v + '</b><small>' + l + '</small></span>';
    const more = (a.scope || {}).kind === 'quick' ? quickNext(r, a.scope.had).length : 0, dueMore = a.sched ? dueIds(ck).filter(id => d.byId[id]).length : 0;
    const btn = (act, l, main) => '<button class="btn' + (main ? ' primary' : '') + '" data-a="' + act + '">' + l + '</button>', go1 = [];
    if (L.bad) go1.push(['reviewbad', 'Review Mistakes'], ['retrywrong', 'Retry Mistakes']);
    if (more) go1.unshift(['quickmore', 'Next ' + more + ' Question' + (more === 1 ? '' : 's')]);
    if (dueMore) go1.unshift(['duemore', 'Next ' + Math.min(REVIEW_MAX, dueMore) + ' due']);
    if (!go1.length) go1.push(L.tried ? ['reviewall', 'Review All Answers'] : ['again', 'Practise Again']);
    const rest = [['reviewall', 'Review All Answers'], ['again', 'Practise Again']].filter(x => !go1.some(y => y[0] === x[0]));
    return wrap('<div class="reshead"><a class="iconbtn" data-a="back" href="#/qbank" aria-label="Close results">' + I.x + '</a><div><h1>Results</h1><p>' + esc(a.label) + '</p><small>' + esc(a.courseTitle) + ' · ' + collName(a.coll) + '</small></div></div>' +
      '<section class="scorecard">' + (L.pct == null ? '<h2 class="none">No questions attempted</h2><p>Nothing was scored, and nothing changed in your progress.</p>' : '<div class="ring big' + (L.celebrate && !reduceMotion() ? ' run' : '') + '" style="--p:' + L.pct + '" role="img" aria-label="' + (exam ? 'Score ' : 'Accuracy ') + L.pct + '%"><div><b>' + L.pct + '%</b><small>' + (exam ? 'Score' : 'Accuracy') + '</small></div></div>' +
        (L.delta ? '<p class="delta ' + (L.delta > 0 ? 'up' : '') + '">' + (L.delta > 0 ? '+' : '−') + Math.abs(L.delta) + ' percentage point' + (Math.abs(L.delta) === 1 ? '' : 's') + ' since you last did these questions</p>' : '')) +
      (say ? '<div class="resay">' + dmcFace(say.face, 'results') + '<span class="bb"><b class="bn">Agent DMC</b><span class="bx">' + esc(say.text) + '</span></span></div>' : '') +
      '<div class="stats3">' + stat(L.right, 'Correct', 'c') + stat(L.bad, 'Incorrect', 'y') + stat(L.blank, 'Unanswered') + '</div></section>' +
      '<div class="resacts">' + go1.map((x, i) => btn(x[0], x[1], !i)).join('') + '</div><div class="resmore">' + rest.map(x => btn(x[0], x[1])).join('') + btn('toqbank', 'Back to Q Bank') + '</div>' +
      (account() ? window.DQAccount.card() : '') + '<p class="restime">' + I.timer + spent(a.elapsed) + (L.tried ? ' · ' + spent(a.elapsed / L.tried) + ' per question answered' : '') + '</p>' + (d.tells ? window.DQGSL ? window.DQGSL.results(L, a, d, exam) : '' : '') + (exam ? '<p class="empty">' + L.got + ' of ' + L.total + ' marks. Unanswered questions score zero in a simulation.</p>' : '') +
      (L.bad && dayOf(a.ended || 0) === dayOf(Date.now()) ? '<p class="empty">The questions you missed come back in Review Mistakes tomorrow.</p>' : '') + crossedBox(a) + xpBox(a.id) + (L.tried ? breakdown(L, a, d) : '')) + sheetHtml();
  }
  // Topics with their own counts, and one place to go for the weakest. A link shows only when there is something at the end of it.
  function breakdown(L, a, d) {
    const rows = Object.keys(L.topics).map(k => Object.assign({ k, t: d.topics.find(t => t.id === k) }, L.topics[k])).filter(x => x.t && x.total), pc = x => Math.round(x.got / x.total * 100); if (!rows.length) return '';
    rows.sort((x, y) => pc(x) - pc(y) || y.total - x.total); const weak = rows.find(x => x.total >= 3 && pc(x) < 70), read = weak && breakdownOf(a.courseKey, weak.k), can = weak && d.past.concat(d.curated).some(q => q.topic === weak.k) && !courseRootObj(a.route).quizzes;
    return '<details class="perf"' + (nav.ui().perf ? ' open' : '') + ' data-perf><summary>View performance breakdown' + I.chev + '</summary>' + rows.map(x => '<div class="bt"><span>' + esc(x.t.title) + '</span><b>' + x.got + ' of ' + x.total + '</b><div class="bar"><div style="width:' + pc(x) + '%"></div></div></div>').join('') +
      (weak && (read || can) ? '<div class="weak"><p><b>Work on ' + esc(weak.t.title) + '</b><br>' + weak.got + ' of ' + weak.total + ' right this time.</p><div>' + (read ? '<a class="btn small" data-read href="' + esc(readHref(a.courseKey, read)) + '">Read Breakdown</a>' : '') + (can ? '<button class="btn small" data-a="weaktopic" data-id="' + esc(weak.k) + '">Practise This Topic</button>' : '') + '</div></div>' : '') + '</details>';
  }
  function reviewCard(a, d, id) {
    const q = d.byId[id], i = a.qids.indexOf(id), r = a.res[id], x = nav.ui().x || {}, open = x[id] != null ? !!x[id] : r !== 1, read = breakdownOf(a.courseKey, q.topic0 || q.topic), ck = a.courseKey;
    return '<article class="rv ' + (r == null ? 'na' : r ? 'ok' : 'no') + '" id="rv-' + i + '" tabindex="-1"><header><b>' + (i + 1) + '</b><span class="rvst">' + (r == null ? 'Unanswered' : r ? I.check + 'Correct' : I.x + 'Incorrect') + '</span>' + saveBtn(id) + '<button class="iconbtn" data-a="report" data-id="' + esc(id) + '" aria-label="Report question ' + (i + 1) + '">' + I.flag + '</button></header><p class="qstem">' + stemHtml(q) + '</p>' + figHtml(q, true, a) +
      answerHtml(a, q, { show: true, read: true, open }) + (q.vAt && a.started && q.vAt > a.started ? '<p class="origin checking"><b>Corrected since you answered.</b> Your result has not been changed.</p>' : '') + explainHtml(a, q, open) + '<div class="qlinks">' + (read ? '<a class="reportlink" data-read href="' + esc(readHref(ck, q.slug || read, q.sec)) + '">' + I.study + 'Read Breakdown</a>' : '') + cardLink(q) + '</div></article>';
  }
  // The staff portal's preview: the words of a draft, drawn by the same code a student sees. Only in the portal's own frame (?staff=1).
  const allCourses = () => S.catalog.years.flatMap(y => (y.semesters && y.semesters.length ? y.semesters : [null]).flatMap(s => coursesFor(y, s).filter(c => c.status === 'live').flatMap(c => (c.semesters || [null]).map(x => ({ ck: courseKeyOf({ year: y.id, sem: s ? s.id : '', course: c.id, courseSem: x && x.id }), title: y.title + ', ' + c.title + (x ? ', ' + x.title : '') })))));
  function staffPreview(kind, body, ctx) {
    if (!window.DQPilot || !window.DQPilot.staff) return; let h = '';
    if (kind === 'question') { const q = window.DQPub.over(Object.assign({ id: 'draft', figs: [], parts: null, note: '', hint: '' }, ctx.q), body, 0), a = { qids: [q.id], ans: {}, res: { [q.id]: 1 }, marked: {}, order: {}, idx: 0, courseKey: ctx.ck, opts: {} }; h = '<article class="rv ok"><p class="qstem">' + stemHtml(q) + '</p>' + figHtml(q, true, a) + answerHtml(a, q, { show: true, read: true, open: true }) + explainHtml(a, q, true) + '</article>'; }
    else if (kind === 'card') h = '<article class="rv"><header><b>Front</b></header><p class="qstem">' + esc(body.f || '') + '</p></article><article class="rv ok"><header><b>Back</b></header><p class="qstem">' + esc(body.b || '') + '</p>' + (body.x ? '<p>' + esc(body.x) + '</p>' : '') + '</article>';
    else if (kind === 'station') h = (ctx.img ? '<figure class="qfig"><img src="' + esc(ctx.img) + '" alt=""></figure>' : '') + (body.q || []).map(q => '<article class="rv ok"><p class="qstem">' + esc(q.x) + '</p><p><b>' + esc(q.a) + '</b></p><p>' + esc(q.e || '') + '</p></article>').join('');
    else if (kind === 'sign') h = (ctx.img ? '<figure class="qfig sign"><img src="' + esc(ctx.img) + '" alt=""></figure>' : '') + '<article class="rv ok"><p class="qstem">' + esc(body.a || '') + '</p><p>' + esc(body.how || '') + '</p></article>';
    else h = (body.edits || []).filter(e => e.find).map(e => '<article class="rv"><p><s>' + esc(e.find) + '</s></p><p class="qstem">' + esc(e.put || '(removed)') + '</p></article>').join('');
    $app.innerHTML = '<div class="wrap"><div class="review">' + (h || '<p class="empty">Nothing to show yet.</p>') + '</div></div>';
  }
  const REVIEWS = [['all', 'All'], ['cross', 'Eliminated the answer'], ['wrong', 'Incorrect'], ['right', 'Correct'], ['blank', 'Unanswered'], ['saved', 'Saved']];
  function viewReview() {
    const a = S.last.a, d = dataForAttempt(a), ui = nav.ui(), saved = savedAll(); if (!ui.f) { ui.f = S.reviewFirst || 'all'; S.reviewFirst = ''; }
    const lists = { all: a.qids, cross: crossedList(a), wrong: a.qids.filter(id => a.res[id] === 0), right: a.qids.filter(id => a.res[id] === 1), blank: a.qids.filter(id => a.res[id] == null), saved: a.qids.filter(id => saved[id]) }, now = lists[ui.f] || a.qids;
    return wrap('<div class="reshead"><a class="iconbtn" data-a="back" href="#/results/' + esc(a.id || '') + '" aria-label="Back to results">' + I.back + '</a><div><h1>Review</h1><p>' + esc(a.label) + '</p></div></div>' +
      '<div class="rvbar"><div class="chips" role="group" aria-label="Show">' + REVIEWS.filter(x => x[0] !== 'cross' || lists.cross.length).map(([v, l]) => '<button class="chip" data-a="rfilter" data-v="' + v + '" aria-pressed="' + (ui.f === v) + '">' + l + ' <i>' + lists[v].length + '</i></button>').join('') + '</div><button class="iconbtn" data-a="reviewgrid" aria-label="Jump to a question">' + I.grid + '</button></div>' +
      (now.length ? '<div class="review">' + now.map(id => reviewCard(a, d, id)).join('') + '</div>' : '<p class="empty">' + ({ wrong: 'No mistakes here. Clean sheet.', right: 'No correct answers in this session.', blank: 'You answered every question.', saved: 'You have not saved any of these questions.' }[ui.f] || 'Nothing here.') + '</p>') +
      (lists.wrong.length && !a.check ? '<div class="acts-col"><button class="btn primary" data-a="retrywrong">Retry Mistakes</button></div>' : '')) + sheetHtml();
  }
  // A new session with its own result. The one it came from is never touched.
  function repeat(ids, label, scope) {
    const a = S.last.a, keep = ids.filter(id => !isHeld(id)); if (!keep.length) { toast('No eligible questions to retry.'); return; }
    const paper = (a.scope || {}).kind === 'paper' && scope.kind === 'paper', st = Object.assign(getSetup(), a.settings.timer !== 'off' && scope.kind !== 'retry' && !sim(a) ? { timer: a.settings.timer, timerMin: (a.limit0 || 1800) / 60 } : {}, courseRootObj(a.route).quizzes ? { shuffleOpts: true } : {});
    const b = buildAttempt(a.route, paper || !getPrefs().shuffle ? keep : shuffle(keep), st, label, '', { scope });
    if (sim(a) && scope.kind !== 'retry') { b.settings.marking = 'end'; b.settings.timer = 'custom'; b.limit = a.limit0 || EXAM.min * 60; }
    beginAttempt(b);
  }
  const retryWrong = () => repeat(S.last.a.qids.filter(id => S.last.a.res[id] === 0), (/^Retry: /.test(S.last.a.label) ? '' : 'Retry: ') + S.last.a.label, { kind: 'retry' });
  const again = () => { const s = S.last.a.scope || { kind: '' }; repeat(S.last.a.qids, S.last.a.label, s.kind === 'due' ? { kind: 'mistakes' } : s); };

  /* ---------- leaving a session ---------- */
  const touched = a => crossedAny(a) || a.qids.some(id => a.marked[id] || (a.ans[id] && (typeof a.ans[id] !== 'object' || Object.values(a.ans[id]).some(v => String(v).trim()))));
  function dropSession(keep) { const a = S.attempt; stopTimer(); stopAdvance(); if (keep) { a.keep = true; persistAttempt(); } else abandon(slotOf(a)); S.attempt = null; S.sheet = null; }
  // Nothing answered yet: leave at once. A session that was already saved stays saved.
  const untouched = a => !touched(a) || (a.keep !== false && a.asOpened === answeredIn(a) + ':' + a.idx);
  function askLeave(always) { const a = S.attempt; stopAdvance(); if (!always && untouched(a)) { leaveNow(a.keep !== false); return; } S.sheet = { kind: 'exit', keep: a.keep !== false }; render(); }
  function leaveNow(keep) { const r = S.attempt.route; dropSession(keep); if (keep) toast('Saved for later'); nav.back(['past', 'curated'].includes(r.coll) ? baseHash(r, 'topics') : '#/qbank'); }
  // The phone's own Back asks the same question as the Exit button.
  function holdQuiz() {
    const a = S.attempt, z = document.querySelector('.zoom'); if (!a || a.finished || !S.route || S.route.view !== 'quiz') return false;
    if (z) { z.remove(); return true; }
    if (S.sheet) { S.sheet = null; render(); return true; }
    if (untouched(a)) { dropSession(a.keep !== false); return false; }
    askLeave(); return true;
  }

  /* ---------- render ---------- */
  function render() {
    const r = S.route || { view: 'home' };
    let html = '';
    switch (r.view) {
      case 'home': html = viewHome(r); break;
      case 'qbank': html = viewQBank(r); break;
      case 'study': html = window.DQStudy.view(r) + sheetHtml(); break;
      case 'profile': html = window.DQProfile.view(r); break;
      case 'settings': html = window.DQProfile.view(r); break;
      case 'other': html = viewOther(r); break;
      case 'topic': html = viewTopic(r); break;
      case 'progress': html = window.DQProg.view(r); break;
      case 'rewards': html = window.DQRewards.view(r); break;
      case 'flashcards': html = window.DQCards.view(r); break;
      case 'arena': html = arenaOn() ? window.DQArenaUI.view(r) : viewArena(); break;
      case 'account': html = window.DQAccount.view(r); break;
      case 'course': html = viewCourse(r); break;
      case 'topics': html = viewTopics(r); break;
      case 'bank': html = window.DQBank.view(r) + sheetHtml(); break;
      case 'check': html = window.DQLearn.viewCheck(r) + sheetHtml(); break;
      case 'summary': html = window.DQLearn.viewSummary(r); break;
      case 'revise': html = window.DQLearn.viewRevise(r); break;
      case 'quiz': html = viewQuiz(); break;
      case 'results': html = viewResults(); break;
      case 'review': html = viewReview(); break;
      case 'gs': html = window.DQGSL.view(r) + sheetHtml(); break;
      case 'px': html = window.DQPrac.view(r) + sheetHtml(); break;
      case 'sc': html = S.scHtml || ''; break;
      default: html = viewHome(r);
    }
    const af = !S.sheet && document.activeElement, was0 = af && af.dataset && af.dataset.a && $app.contains(af) ? Object.assign({}, af.dataset) : null; // keyboard users keep their place through a redraw
    const tab = r.page === 'rewind' && r.id ? '' : navTab(r) /* a Rewind story fills the screen */, old = document.querySelector('.sheet'), title = x => { const h = x && x.querySelector('h3'); return h ? h.textContent : ''; };
    // redrawing an open sheet keeps its scroll place and the control in use
    const keep = old && { title: title(old), top: old.scrollTop, a: old.contains(document.activeElement) ? document.activeElement.dataset : null };
    if (S.sheet && html.indexOf('class="overlay') < 0) html += sheetHtml(); // settings open from any page
    html += navHtml(tab); document.body.toggleAttribute('data-nav', !!tab);
    document.body.dataset.view = r.view;
    const vk = r.view + (r.view === 'quiz' && S.attempt ? ':' + S.attempt.idx : '') + (r.view !== 'quiz' ? location.hash : '');
    $app.innerHTML = html; nav.lit();
    document.querySelectorAll('.rvbar .chips,.chips.scroll').forEach(c => { const on = c.querySelector('[aria-pressed="true"]'); if (on && on.offsetLeft + on.offsetWidth > c.offsetLeft + c.clientWidth) c.scrollLeft = on.offsetLeft - c.offsetLeft - 24; });
    if (was0) { const el = [...$app.querySelectorAll('[data-a="' + was0.a + '"]')].find(x => x.dataset.id === was0.id && x.dataset.v === was0.v && x.dataset.k === was0.k); if (el) el.focus({ preventScroll: true }); }
    if (vk !== S.lastVk) {
      const was = S.lastVk || '', m = $app.firstElementChild;
      if (r.view === 'quiz' && was.indexOf('quiz:') === 0) {
        // next/previous question: the frame stays still, only the question card slides
        const from = parseInt(was.slice(5), 10), to = S.attempt.idx, card = document.getElementById('qcard'), bar = document.querySelector('.progress div'), n = S.attempt.qids.length;
        if (card && !reduceMotion()) card.classList.add(to >= from ? 'slide-next' : 'slide-prev');
        if (bar && !reduceMotion()) { const w = bar.style.width; bar.style.transition = 'none'; bar.style.width = Math.round((from + 1) / n * 100) + '%'; void bar.offsetWidth; bar.style.transition = ''; bar.style.width = w; }
      } else if (m && !S.still) m.classList.add('enter');
      S.lastVk = vk;
    }
    if (r.view === 'flashcards') window.DQCards.drawn(r); else if (S.sheet && window.DQCards) window.DQCards.hydrate($app);
    if (r.view === 'sc' && window.DQSC) window.DQSC.after(r);
    if (r.view === 'px') window.DQPrac.drawn(r);
    if (window.DQGSL) window.DQGSL.drawn(r);
    if (r.view === 'arena' && arenaOn()) window.DQArenaUI.drawn(r);
    window.DQAgents.drawn();
    if (r.view === 'home' && r.year && !S.sheet) homeExtras(r);
    if ((r.view === 'progress' || S.sheet) && window.DQRecap) window.DQRecap.drawn(r);
    if (window.DQProfile && (r.view === 'settings' || r.view === 'profile')) window.DQProfile.drawn(r);
    if (r.view === 'settings' && r.page === 'storage') loadPacks().then(() => { const b = document.getElementById('packbox'); if (b && !b.firstChild) { b.innerHTML = window.DQPacks.panel(r.year); window.DQPacks.fill(); } }, () => {});
    if (r.view === 'summary' || r.view === 'revise') window.DQLearn.drawn(r);
    if (r.view === 'quiz') { runFx(); prefetchFigs(S.attempt); }
    if (r.view === 'results' && S.last && S.last.celebrate) {
      S.last.celebrate = false; if (S.last.tried && S.last.pct >= 50) SND.play('finish');
      if (dmcMode() !== 'off' && S.last.tried >= 5 && !S.last.a.check) { if (S.last.pct === 100) confetti(70); else if (S.last.pct >= 80) confetti(40); }
    }
    const sheet = document.querySelector('.sheet');
    if (sheet) {
      const same = keep && keep.title === title(sheet);
      if (same) { sheet.classList.add('still'); sheet.scrollTop = keep.top; }
      const again = same && keep.a && keep.a.a && [...sheet.querySelectorAll('[data-a]')].find(x => x.dataset.a === keep.a.a && x.dataset.v === keep.a.v && x.dataset.id === keep.a.id);
      const f = again || sheet.querySelector('h3[tabindex],input,button.primary,button'); if (f) f.focus({ preventScroll: same });
    }
  }

  /* One celebration for a new level and any new achievement, shown once, after the work is finished and never during it. */
  window.addEventListener('dq:record', () => { S.cheer = true; });
  async function cheer() {
    const P = window.DQP, r = S.route; if (!S.cheer || S.sheet || !r || S.attempt && !S.attempt.finished && r.view === 'quiz') return; if (!['home', 'results', 'qbank', 'study', 'progress', 'rewards', 'flashcards', 'px', 'gs'].includes(r.view) || (r.view === 'px' && r.pr === 'run') || (r.view === 'gs' && ['lesson', 'recall'].includes(r.gs)) || (r.view === 'flashcards' && window.DQCards && window.DQCards.full(r) && r.deck !== 'done')) return;
    S.cheer = false; const l = P.level(P.state().xp), was = store.get('dq.lvl', null) || { level: 1, told: {} }, won = P.achievements().filter(a => a.at && !was.told[a.id]).map(a => a.id), up = l.level > was.level; if (!up && !won.length) return;
    try { await loadPage('rewards'); } catch (e) { S.cheer = true; return; } if (S.route !== r || S.sheet) { S.cheer = true; return; }
    const told = Object.assign({}, was.told); won.forEach(id => { told[id] = Date.now(); }); store.set('dq.lvl', { level: Math.max(l.level, was.level), at: up ? Date.now() : was.at || 0, told }); S.sheet = { kind: 'rwup', level: up, ach: won }; render(); if (up && !reduceMotion()) confetti(50);
  }
  // What a finished session earned, line by line. An exam simulation shows it only here, after it is handed in.
  function xpBox(ses) {
    const P = window.DQP, st = P.state(), b = st.ses[ses]; if (!b) return ''; const l = Object.keys(b).map(k => [k, b[k][0], b[k][1]]), T = P.table(dayOf(Date.now())).awards, ev = P.events(), ts = new Set(ev.filter(e => e.ses === ses).map(e => e.t)); ev.forEach(e => { if (e.k === 'o' && ts.has(e.t)) l.push(['dailyGoal', 1, T.dailyGoal]); if (e.k === 'i' && ts.has(e.t)) l.push(['mission', 1, T.mission]); });
    const WHY = { correct: 'Right answers', genuineIncorrect: 'Honest attempts', firstMastery: 'Questions mastered', breakdownWithCheck: 'Breakdown and check', summaryWithCheck: 'Summary and check', twentyReviews: '20 flashcards', firstLockedIn: 'Cards Locked In', station: 'Stations', guidedGslLesson: 'Sign lesson', dailyGoal: 'Daily goal reached', mission: 'Study mission done', examSimulation: 'Full simulation' }, sum = l.reduce((n, x) => n + x[2], 0); if (!sum) return '';
    const lv = P.level(st.xp); return '<details class="perf xpbox"><summary><span><b>+' + sum + ' ' + P.rules().label + '</b> <small>Level ' + lv.level + (lv.top ? '' : ', ' + (lv.need - lv.into) + ' to go') + '</small></span>' + I.chev + '</summary><ul class="pgday xp">' + l.map(x => '<li><span>' + (WHY[x[0]] || x[0]) + ' <small>' + x[1] + '</small></span><b>+' + x[2] + '</b></li>').join('') + '</ul></details>';
  }
  const qXp = (a, id) => { const k = 'a:' + a.id + ':' + id + '|', n = window.DQP.state().led.reduce((s, x) => s + (x[0].indexOf(k) === 0 ? x[3] : 0), 0); return n ? '<span class="qxp">+' + n + ' ' + window.DQP.rules().label + '</span>' : ''; };

  /* ---------- discreet administrator access ---------- */
  let adminHold = null, adminPointer = null, adminX = 0, adminY = 0;
  function cancelAdminHold() { if (adminHold !== null) clearTimeout(adminHold); adminHold = null; adminPointer = null; }
  document.addEventListener('pointerdown', e => {
    cancelAdminHold();
    if (!adminMenuAvailable() || !e.isPrimary || e.button !== 0 || !e.target.closest('.brand')) return;
    adminPointer = e.pointerId; adminX = e.clientX; adminY = e.clientY;
    adminHold = setTimeout(() => { cancelAdminHold(); if (adminMenuAvailable()) openAdminReports(); }, 3000);
  }, { passive: true });
  document.addEventListener('pointermove', e => { if (adminPointer === e.pointerId && Math.hypot(e.clientX-adminX,e.clientY-adminY) > 12) cancelAdminHold(); }, { passive: true });
  ['pointerup','pointercancel','scroll','dragstart'].forEach(ev => document.addEventListener(ev, cancelAdminHold, true));
  document.addEventListener('contextmenu', e => { if (e.target.closest('.brand') && adminMenuAvailable()) e.preventDefault(); });
  window.addEventListener('blur', cancelAdminHold);
  window.addEventListener('pageshow', syncAdminShortcut);
  window.addEventListener('storage', e => { if (!e.key || ['dq.adminKey','dq.adminVerified'].includes(e.key)) syncAdminShortcut(); });
  document.addEventListener('keydown', e => {
    if (!adminMenuAvailable() || e.repeat || e.isComposing || e.target?.closest?.('input,textarea,select,[contenteditable]')) return;
    // Some desktop browsers reserve Ctrl+Shift+D for bookmarks. Alt+Shift+D is the alternative.
    if (e.shiftKey && !e.metaKey && ((e.ctrlKey && !e.altKey) || (e.altKey && !e.ctrlKey)) && e.code === 'KeyD') {
      e.preventDefault(); e.stopImmediatePropagation(); openAdminReports();
    }
  }, true);

  /* ---------- events ---------- */
  document.addEventListener('toggle', e => {
    const t = e.target, ds = t.dataset || {}; if (ds.perf != null) { nav.ui().perf = t.open; return; }
    const sub = ds.subbox, b = ds.sysbox; if ((!b && !sub) || t.closest('[inert]')) return;
    const ui = nav.ui(); if (ui.q && !sub) return; // a search opens every section it finds something in
    if (!t.open) { if (sub ? ui.sub === sub : (ui.open || []).includes(b)) { if (sub) ui.sub = ''; else ui.open = []; } return; }
    if (sub) ui.sub = sub; else ui.open = [b];
    // one at a time: the group beside it folds away and the new one comes into view
    document.querySelectorAll(sub ? '.subbox[open]' : '.sysbox[open]').forEach(x => { if (x !== t && !x.closest('[inert]')) x.open = false; });
    if (S.tapped === t) { S.tapped = null; const y = t.getBoundingClientRect().top; if (y < 60 || y > innerHeight * .45) window.scrollTo({ top: Math.max(0, window.scrollY + y - 70), behavior: reduceMotion() ? 'auto' : 'smooth' }); }
  }, true);
  document.addEventListener('click', e => { const s = e.target.closest('summary'); S.tapped = s && s.parentNode; }, true);
  // Links inside the app go through nav.js, so Back always knows the way.
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href]'); if (!a || a.target) return;
    if (a.dataset.read != null || a.matches('.gl-learn')) { const h = nav.leaving(); a.setAttribute('href', a.getAttribute('href').replace(/\?back=[^#&]*/, '?back=' + encodeURIComponent(h))); return; }
    const h = a.getAttribute('href'); if (h[0] !== '#' || h[1] !== '/' || !S.catalog) return;
    if (a.dataset.a && !a.dataset.tab) return; // has its own action below
    e.preventDefault(); if (a.dataset.tab) nav.tap(a.dataset.tab); else go(h);
  });
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-a]'); if (!el) return;
    const act = el.dataset.a;
    if (act === 'closesheet' && el.classList.contains('overlay') && e.target !== el) return; // click inside sheet
    const r = S.route;
    switch (act) {
      case 'back': e.preventDefault(); nav.back(el.getAttribute('href')); break;
      case 'swapto': e.preventDefault(); if (!el.hasAttribute('aria-current')) go(el.getAttribute('href'), { replace: true }); break;
      case 'go': go(el.dataset.k); break;
      case 'read': location.href = el.dataset.k.replace(/\?back=[^#&]*/, '?back=' + encodeURIComponent(nav.leaving())); break;
      case 'scgo': go('#/sc/run'); break;
      case 'sheet': if (el.dataset.v === 'bell') Promise.all([loadPage('profile'), loadNews()]).then(() => { const o = {}; window.DQProfile.list(myYear()).forEach(x => { o[x.id] = Date.now(); }); window.DQProfile.keepNotes({ look: o }); nav.sheet({ kind: 'bell' }); }, () => toast('This could not load. Check your connection.')); else { nav.sheet({ kind: el.dataset.v, ck: el.dataset.k }); if (el.dataset.v === 'outbox') reportNews(); } break;
      case 'appearance': nav.sheet({ kind: 'appearance' }); break;
      case 'pickyear': case 'picksem': {
        const y = act === 'pickyear' ? el.dataset.v : S.pickYear; saveName();
        if (act === 'picksem') store.set('dq.sem.' + y, el.dataset.v); else if (yearById(y).semesters) { S.pickYear = y; render(); window.scrollTo(0, 0); break; }
        store.set('dq.year', y); S.pickYear = ''; nav.reset(); break;
      }
      case 'setyear': case 'setsem': {
        if (el.getAttribute('aria-pressed') === 'true') break;
        if (act === 'setyear') store.set('dq.year', el.dataset.v); else store.set('dq.sem.' + r.year, el.dataset.v);
        Object.keys(snaps).forEach(k => delete snaps[k]); if (S.prefetchTok) S.prefetchTok.abort();
        nav.reset(); toast('Now showing ' + classLabel(yearById(myYear())) + '. Your progress is kept.'); break;
      }
      case 'termno': case 'termsem': case 'termyear': {
        store.set('dq.termsaid', Object.assign(store.get('dq.termsaid', {}), { [el.dataset.id]: 1 })); const was = myYear();
        if (act === 'termsem') store.set('dq.sem.' + r.year, el.dataset.v); else if (act === 'termyear') store.set('dq.year', el.dataset.v);
        if (act === 'termno' || (act === 'termyear' && was === el.dataset.v)) { render(); break; }
        Object.keys(snaps).forEach(k => delete snaps[k]); if (S.prefetchTok) S.prefetchTok.abort(); nav.reset(); toast('Now showing ' + classLabel(yearById(myYear())) + '. Your progress is kept.'); break;
      }
      case 'setmode': setTheme(el.dataset.v); render(); break;
      case 'setlook': setLook(el.dataset.k, el.dataset.v); render(); break;
      case 'setmotion': setLook('motion', el.checked ? 'reduce' : ''); break;
      case 'setsound': SND.set(el.checked); if (el.checked) { SND.unlock(); SND.play('ok'); } break;
      case 'resetlook': setTheme('system'); Object.keys(LOOK).forEach(k => setLook(k, '')); SND.set(true); render(); toast('Defaults restored. Your progress is unchanged.'); break;
      case 'quick': { const q = QUICK[r.year]; openSetup({ year: r.year, sem: q.sem, course: q.course, coll: q.coll }, { sel: [q.topic] }); break; } // straight to the setup sheet for the suggested topic
      case 'bankcourse': putBank(r.year, { c: el.dataset.v, cs: undefined }); Object.assign(nav.ui(), { picking: false, sel: [], selp: [], open: null, sub: null }); route('stay'); break;
      case 'csem': {
        if (el.getAttribute('aria-pressed') === 'true') break;
        store.set(semKey(r), el.dataset.v); if (r.view === 'qbank') putBank(r.year, { cs: el.dataset.v }); Object.assign(nav.ui(), { sel: [], selp: [], open: null, sub: null });
        if (r.view === 'qbank') route('stay'); else go(baseHash(Object.assign({}, r, { courseSem: el.dataset.v, sys: undefined }), r.view === 'topics' ? 'topics' : 'course'), { replace: true }); break;
      }
      case 'bankcoll': if (r.view !== 'topics' || !nav.visiting()) putBank(r.year, { coll: el.dataset.v }); if (r.view === 'topics') go(baseHash(Object.assign({}, r, { coll: el.dataset.v, sys: undefined }), 'topics'), { replace: true, ui: nav.ui() }); else { r.coll = el.dataset.v; render(); } break;
      case 'bankview': putBank(r.year, { view: el.dataset.v }); render(); break;
      case 'opentopic': openSetup(r, { sel: [el.dataset.id] }); break;
      case 'openpaper': openSetup(r, { papers: [el.dataset.id] }); break;
      case 'pickon': Object.assign(nav.ui(), { picking: true }); render(); break;
      case 'pickoff': Object.assign(nav.ui(), { picking: false, sel: [], selp: [] }); render(); break;
      case 'pickclear': Object.assign(nav.ui(), { sel: [], selp: [] }); render(); break;
      case 'picktopic': case 'pickpaper': case 'pickgroup': {
        const ui = nav.ui(), key = act === 'pickpaper' ? 'selp' : 'sel', had = new Set(ui[key] || []);
        if (act === 'pickgroup') { const has = new Set(currentData()[r.coll].map(q => q.topic)), l = groupOf(courseSystems(r), el.dataset.v).map(t => t.id).filter(id => has.has(id)), all = l.every(id => had.has(id)); l.forEach(id => all ? had.delete(id) : had.add(id)); }
        else if (!had.delete(el.dataset.id)) had.add(el.dataset.id);
        ui[key] = [...had]; nav.save(); render(); break;
      }
      case 'continue': openSetup(r, picked(currentData(), r)); break;
      case 'quickgo': startQuick(r); break;
      case 'quickmore': startQuick(S.last.a.route, S.last.a.scope.had); break;
      case 'duemore': startReview(S.last.a.courseKey); break;
      case 'allmistakes': startReview(el.dataset.k, true); break;
      case 'setupcount': { const v = el.dataset.v; S.sheet.count = v === 'all' || v === 'custom' ? v : +v; S.inlineErr = ''; render(); if (v === 'custom') { const c = document.getElementById('custom'); if (c) c.focus(); } break; }
      case 'setupfilter': S.sheet.filter = el.dataset.v; S.sheet.count = 'all'; render(); break;
      case 'setuptimer': S.sheet.timer = el.dataset.v; render(); break;
      case 'setuphow': S.sheet.how = el.dataset.v; render(); break;
      case 'setupprefs': S.sheet.prefs = !S.sheet.prefs; render(); break;
      case 'setdmc': setPref('dmc', el.dataset.v); render(); break;
      case 'reveal': onReveal(); break;
      case 'resume': resumeSaved(el.dataset.k); break;
      case 'reviewdue': startReview(el.dataset.k); break;
      case 'topiccards': { const mine = topicCards(ids0(currentData(), el.dataset.t)); loadCards().then(() => window.DQCards.openSet(mine.ids)).catch(() => toast('Flashcards could not load. Check your connection.')); break; }
      case 'topicgo': openSetup(Object.assign({}, r, { coll: el.dataset.v }), { sel: [r.topic] }); break;
      case 'qzstart': startQuizCourse(r, el.dataset.v); break;
      case 'discard': abandon(el.dataset.k); toast('Session removed. Your answers still count.'); render(); break;
      case 'start': startFromSetup(); break;
      case 'install': if (window.DQI) window.DQI.open(); break;
      case 'zoom': { stopAdvance(); const z = document.createElement('div'); z.className = 'zoom'; z.setAttribute('role', 'dialog'); z.setAttribute('aria-label', 'Image, tap to close'); z.innerHTML = '<img src="' + esc(el.dataset.src) + '" alt="">'; z.addEventListener('click', () => z.remove()); document.body.appendChild(z); break; }
      case 'pick': onPick(el.dataset.k); break;
      case 'tf': onTF(el.dataset.k, el.dataset.v); break;
      case 'check': onCheck(); break;
      case 'next': move(1); break;
      case 'prev': move(-1); break;
      case 'finish': tryFinish(); break;
      case 'finishnow': S.sheet = null; tryFinish(); break; // asks once more when questions remain
      case 'submitnow': S.sheet = null; finish(); break;
      case 'bookmark': {
        const id = el.dataset.id, ck = el.dataset.ck, a = ck ? { courseKey: ck } : nowAttempt(), on = toggleSaved(id, a); toast(on ? 'Saved to Saved Questions' : 'Removed from Saved Questions');
        if (S.sheet && S.sheet.kind === 'qmenu') S.sheet = null;
        if (r.view === 'quiz' || (r.view === 'review' && nav.ui().f !== 'saved') || S.sheet) document.querySelectorAll('.bmk[data-id="' + CSS.escape(id) + '"]').forEach(b => { b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Remove from Saved Questions' : 'Save this question'); });
        if (r.view === 'review' || r.view === 'bank') { const y = window.scrollY; render(); window.scrollTo(0, y); } else if (document.querySelector('.overlay') && !S.sheet) render(); break;
      }
      case 'explain': {
        const id = el.dataset.id, open = el.getAttribute('aria-expanded') !== 'true';
        if (r.view === 'quiz') { stopAdvance(); const a = S.attempt; a.exp = Object.assign({}, a.exp, { [id]: open }); persistAttempt(); render(); break; }
        const ui = nav.ui(), card = el.closest('.rv'); if (r.view !== 'review' || !card) { if (S.sheet) { S.sheet.open = open; render(); } break; }
        ui.x = Object.assign({}, ui.x, { [id]: open }); card.outerHTML = reviewCard(S.last.a, dataForAttempt(S.last.a), id); const t = document.querySelector('.exptoggle[data-id="' + CSS.escape(id) + '"]'); if (t) t.focus({ preventScroll: true }); break;
      }
      case 'cross': onCross(el.dataset.k); break;
      case 'uncross': uncross(); render(); { const o = document.querySelector('.cross'); if (o) o.focus({ preventScroll: true }); } break;
      case 'uncrossall': uncross(true); S.sheet = null; render(); toast('Eliminations cleared'); break;
      case 'reviewcross': S.reviewFirst = 'cross'; go('#/review/' + (S.last.a.id || '')); break;
      case 'flagq': { const a = S.attempt, id = a.qids[a.idx]; a.fl = Object.assign({}, a.fl); if (a.fl[id]) delete a.fl[id]; else a.fl[id] = 1; persistAttempt(); render(); break; }
      case 'hintq': { const a = S.attempt; a.hinted = Object.assign({}, a.hinted, { [a.qids[a.idx]]: 1 }); persistAttempt(); render(); break; }
      case 'qmenu': case 'qprefs': stopAdvance(); S.sheet = { kind: act }; render(); break;
      case 'navigator': stopAdvance(); S.sheet = { kind: 'nav' }; render(); break;
      case 'reviewgrid': S.sheet = { kind: 'rnav' }; render(); break;
      case 'gridfilter': S.sheet.f = el.dataset.v; render(); break;
      case 'rjump': { const i = el.dataset.i, ui = nav.ui(); S.sheet = null; render(); if (!document.getElementById('rv-' + i)) { ui.f = 'all'; render(); } const t = document.getElementById('rv-' + i); window.scrollTo(0, t.getBoundingClientRect().top + window.scrollY - 76); t.focus({ preventScroll: true }); break; }
      case 'jump': { stopAdvance(); const a = S.attempt; a.idx = parseInt(el.dataset.i, 10) || 0; delete a.say; S.sheet = null; S.inlineErr = ''; persistAttempt(); render(); window.scrollTo(0, 0); break; }
      case 'exit': S.sheet = null; askLeave(); break;
      case 'endpractice': S.sheet = null; askLeave(true); break; // always offers Finish & view results
      case 'closesheet': closeTop(); break;
      case 'report': stopAdvance(); if (S.sheet && S.sheet.kind.indexOf('bk') === 0) { S.sheet = withDraft({ kind: 'report', id: el.dataset.id, ck: el.dataset.ck, reason: '', note: '' }); render(); break; } S.sheet = withDraft({ kind: 'report', id: el.dataset.id, ck: el.dataset.ck, reason: '', note: '' }); render(); break;
      case 'rreason': { const b = document.getElementById('rnote'); if (b) S.sheet.note = b.value; S.sheet.reason = el.dataset.v; S.sheet.err = ''; keepDraft(S.sheet); render(); break; }
      case 'rsend': sendReport(); break;
      case 'flushreports': flushReports(); break;
      case 'leave': leaveNow(!!S.sheet.keep); break;
      case 'review': S.reviewFirst = el.dataset.v || 'all'; go('#/review/' + (S.last.a.id || '')); break; // from an Understanding Check
      case 'reviewbad': case 'reviewall': S.reviewFirst = act === 'reviewbad' ? 'wrong' : 'all'; go('#/review/' + (S.last.a.id || '')); break;
      case 'rfilter': nav.ui().f = el.dataset.v; render(); window.scrollTo(0, 0); break;
      case 'retrywrong': retryWrong(); break;
      case 'again': again(); break;
      case 'toqbank': go('#/qbank'); break;
      case 'weaktopic': { const to = S.last.a.route, d = dataForAttempt(S.last.a), id = el.dataset.id, coll = ['past', 'curated'].includes(to.coll) ? to.coll : d.past.some(q => q.topic === id) ? 'past' : 'curated'; openSetup(Object.assign({}, to, { coll }), { sel: [id] }); break; }
      case 'savecard': saveCard(el.dataset.id); break;
      default: if (/^acc-/.test(act)) { if (account()) window.DQAccount.click(act, el); break; } if (act === 'al-five') { five(); break; } if (/^al-/.test(act)) { if (window.DQAlerts) window.DQAlerts.click(act, el); break; } if (/^ar-/.test(act)) { if (window.DQArenaUI) window.DQArenaUI.click(act, el, e); break; } if (/^p[gf]|^rw|^fr/.test(act)) { const v = act.indexOf('pg') === 0 ? 'progress' : act.indexOf('rw') === 0 ? 'rewards' : 'profile'; if (el.tagName === 'A') e.preventDefault(); loadPage(v).then(() => window[MODS[v][1]].click(act, el), () => toast('This could not load. Check your connection.')); break; } if (act.indexOf('bk') === 0 && window.DQBank) window.DQBank.click(act, el); else if (act.indexOf('fc') === 0 && window.DQCards) window.DQCards.click(act, el, e); else if (act.indexOf('pk') === 0) window.DQPacks.click(act, el); else if (act.indexOf('gs') === 0) loadGSL().then(() => window.DQGSL.click(act, el), () => toast('This could not load. Check your connection.')); else if (act.indexOf('px') === 0 && window.DQPrac) window.DQPrac.click(act, el); else if (act.indexOf('sc') === 0 && window.DQSC) window.DQSC.click(act, el); else if (act.indexOf('ln') === 0 && window.DQLearn) window.DQLearn.click(act, el); else if (act.indexOf('st') === 0 && window.DQStudy) window.DQStudy.click(act, el);
    }
  });
  // Close whatever is on top. Sheets opened over a page are a step in the tab, so closing one is a step back.
  function closeTop() {
    const r = S.route, own = S.sheet && nav.entry().sheet !== S.sheet;
    if (own) { S.sheet = nav.entry().sheet || null; render(); } else if (S.sheet) nav.back(); else if (r.view === 'topic') nav.back(baseHash(r, 'course'));
  }
  function saveName() { const el = document.getElementById('myname'); if (!el) return; const v = el.value.trim().replace(/\s+/g, ' ').slice(0, 24); if (v) store.set('dq.name', v); else store.del('dq.name'); }
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset && t.dataset.fc != null && window.DQCards && (/^(checkbox|radio|file|time)$/.test(t.type) || t.tagName === 'SELECT')) { window.DQCards.input(t); return; }
    if (t.id === 'myname') saveName();
    if (t.dataset && t.dataset.pg != null && window.DQProg) { window.DQProg.input(t); return; }
    if (t.dataset && t.dataset.ar != null && window.DQArenaUI) { window.DQArenaUI.input(t, true); return; }
    if (t.dataset && t.dataset.al && window.DQAlerts) { window.DQAlerts.change(t); return; }
    if (t.dataset && t.dataset.pf != null && window.DQProfile) { window.DQProfile.input(t, true); return; }
    if (t.id === 'keep' && S.sheet) { S.sheet.keep = t.checked; const b = document.querySelector('[data-a="leave"]'); if (b) b.textContent = t.checked ? 'Save & exit' : 'Exit practice'; }
    if (t.dataset && t.dataset.pref) {
      const k = t.dataset.pref, live = S.sheet && S.sheet.kind === 'qprefs' && S.attempt;
      if (k === 'papershuffle') S.sheet.shuffle = t.checked; else if (k === 'instant') { setPref('markOn', t.checked ? 'tap' : 'check'); if (live) live.settings.markOn = t.checked ? 'tap' : 'check'; } else { setPref(k, t.checked); if (live && k === 'hideOpts') live.settings.hideOpts = t.checked; }
      if (live) persistAttempt(); render();
    }
  });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'cq') { nav.ui().q = t.value; document.getElementById('topics').innerHTML = topicList(S.route); return; }
    if (t.dataset.gs != null && window.DQGSL) { window.DQGSL.input(t); return; }
    if (t.dataset.px != null && window.DQPrac) { window.DQPrac.input(t); return; }
    if (t.dataset.st != null && window.DQStudy) { window.DQStudy.input(t); return; }
    if (t.dataset.fc != null && window.DQCards && !/^(checkbox|radio|file|time)$/.test(t.type) && t.tagName !== 'SELECT') { window.DQCards.input(t); return; }
    if (t.dataset.bk != null && window.DQBank) { window.DQBank.input(t); return; }
    if (t.dataset.ar != null && window.DQArenaUI) { window.DQArenaUI.input(t, false); return; }
    if (t.dataset.pf != null && window.DQProfile) { window.DQProfile.input(t, false); return; }
    if (t.id === 'rnote' && S.sheet && S.sheet.kind === 'report') { S.sheet.note = t.value; keepDraft(S.sheet); return; }
    if (t.id === 'custom') { const sh = S.sheet, d = S.cache[courseKeyOf(sh.r)]; sh.custom = t.value; S.inlineErr = ''; const er = document.querySelector('.err'); if (er) er.remove(); document.querySelector('[data-a="start"]').textContent = startLabel(sh, filterPool(scopePool(d, sh), sh.filter, courseKeyOf(sh.r)).length); }
    if (t.classList.contains('tin') && S.attempt) {
      const a = S.attempt, id = a.qids[a.idx]; if (a.marked[id]) return;
      a.ans[id] = Object.assign({}, a.ans[id], { [t.dataset.part]: t.value }); S.inlineErr = ''; persistAttempt(); const foot = document.querySelector('.qnav'); if (foot) foot.innerHTML = footer(a, qOf(id));
    }
    if (t.id === 'tmin') S.sheet.timerMin = t.value;
  });
  // An open sheet or panel keeps the Tab key inside it.
  document.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const box = [...document.querySelectorAll('.overlay [role="dialog"]')].pop(); if (!box) return;
    const all = [...box.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select,textarea')].filter(x => x.offsetParent), at = document.activeElement;
    if (!all.length) return;
    if (!box.contains(at) || at === (e.shiftKey ? all[0] : all[all.length - 1]) || (e.shiftKey && !all.includes(at))) { e.preventDefault(); all[e.shiftKey ? all.length - 1 : 0].focus(); }
  });
  document.addEventListener('keydown', e => {
    if (S.route && S.route.view === 'sc' && window.DQSC) { window.DQSC.keydown(e); return; }
    if (S.route && S.route.view === 'flashcards' && window.DQCards && !S.sheet) { window.DQCards.keydown(e); return; }
    if (e.key === 'Escape' && (S.sheet || (S.route && S.route.view === 'topic'))) { closeTop(); return; }
    if (!S.route || S.route.view !== 'quiz' || S.sheet || !S.attempt || document.querySelector('.zoom') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Enter' && e.target && e.target.closest('button,a')) return; // the control in use answers
    if (e.key === 'Enter' && !e.isComposing && e.target && e.target.classList.contains('tin')) { // next box, then check
      const all = [...document.querySelectorAll('.tin')], n = all[all.indexOf(e.target) + 1]; e.preventDefault();
      if (n) n.focus(); else onCheck();
      return;
    }
    if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
    const a = S.attempt, q = qOf(a.qids[a.idx]), key = e.key.toLowerCase();
    if (q.type === 'sba' && /^[a-h]$/.test(key)) { const order = orderOf(a, q); const i = key.charCodeAt(0) - 97; if (order[i]) { if (e.shiftKey) onCross(order[i]); else onPick(order[i]); e.preventDefault(); } }
    else if (q.type === 'tf' && (key === 't' || key === 'f')) { const order = orderOf(a, q); const cur = a.ans[q.id] || {}; const k = order.find(x => !cur[x]); if (k) { onTF(k, key === 't' ? 'T' : 'F'); e.preventDefault(); } }
    else if (e.key === 'ArrowRight') { move(1); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { move(-1); e.preventDefault(); }
    else if (e.key === 'Enter') { const b = document.querySelector('.qnav .main'); if (b) { b.click(); e.preventDefault(); } }
  });
  // Swiping sideways changes the question. It leaves alone typing, wide tables and formulas, selected text, zoomed pages and pictures.
  let tx = null, ty = null, pull = null;
  const sideways = el => { for (let e = el; e && e !== document.body; e = e.parentElement) if (e.matches('input,textarea,.zoom,.overlay') || (e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(e).overflowX))) return true; return false; };
  document.addEventListener('touchstart', e => {
    const t = e.touches[0], sheet = e.target.closest && e.target.closest('.flush .sheet'); tx = pull = null; if (e.touches.length !== 1) return;
    if (sheet && innerWidth < 620 && sheet.scrollTop <= 0 && !e.target.closest('input,textarea')) pull = { sheet, x: t.clientX, y: t.clientY };
    else if (S.route && S.route.view === 'quiz' && !S.sheet && !(window.visualViewport && visualViewport.scale > 1.05) && !sideways(e.target)) { tx = t.clientX; ty = t.clientY; }
  }, { passive: true });
  document.addEventListener('touchmove', e => { if (!pull) return; const dy = e.touches[0].clientY - pull.y; if (dy > 0 && pull.sheet.scrollTop <= 0) { pull.sheet.style.animation = 'none'; pull.sheet.style.transform = 'translateY(' + dy + 'px)'; } }, { passive: true });
  document.addEventListener('touchend', e => {
    const c = e.changedTouches[0];
    if (pull) { const p = pull, dy = c.clientY - p.y, dx = c.clientX - p.x; pull = null; if (dy > 90 && dy > Math.abs(dx) * 1.5 && p.sheet.scrollTop <= 0) closeTop(); else p.sheet.style.transform = ''; return; } // a sheet pulled down closes
    if (tx == null || !S.attempt) return;
    const dx = c.clientX - tx, dy = c.clientY - ty, sel = window.getSelection && getSelection(); tx = null;
    if (sel && !sel.isCollapsed) return;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 40) move(dx < 0 ? 1 : -1);
  }, { passive: true });
  document.addEventListener('pointerdown', () => SND.unlock(), { once: true });
  /* ---------- steeplechase module (sc.js, loaded on first use) ---------- */
  const loadSC = () => script('sc.js', () => window.DQSC), loadPrac = () => script('practical.js', () => window.DQPrac), loadGSL = () => script('gsl.js', () => window.DQGSL), loadPacks = () => script('packs.js', () => window.DQPacks);
  async function scRefresh(first) {
    const r = S.route;
    if (first && !window.DQSC) $app.innerHTML = wrap('<div class="loading" role="status"><span class="spin" aria-hidden="true"></span>Loading Steeplechase…</div>');
    try { await loadSC(); S.scHtml = await window.DQSC.view(r); } catch (e) { $app.innerHTML = '<div class="wrap"><p class="banner">Steeplechase could not load. Check your connection and refresh.</p></div>'; return false; }
    if (S.scHtml == null) { nav.back('#/home'); return false; }
    if (S.route === r) render(); return true;
  }
  // a Steeplechase run, its results and a repeat of it take each other's place, so Back leaves them together
  const scGo = h => go(h, { replace: /^#\/sc\//.test(h) && /^#\/sc\//.test(nav.entry().h) });
  // Does what a button with this action would do, for a screen that has to do something of its own first.
  function act(a, data) { const b = document.createElement('button'); b.hidden = true; b.dataset.a = a; Object.keys(data || {}).forEach(k => { if (data[k] != null) b.dataset[k] = data[k]; }); $app.appendChild(b); b.click(); b.remove(); }
  window.DQ = { report, applyTheme, mayAsk, five, openFrom, mistakeIds, allCourses, staffPreview, crossedBox, canonOf, eligible, act, bell: () => bellNow(), xpBox, loadNews, unfinished, dueCourses, semOf, yearById, classLabel, lookFields, prefFields, outboxRow, agentOn: () => dmcMode() !== 'off', pack: id => loadPacks().then(() => window.DQPacks.auto(id), () => {}), script, courseHead, spread, currentData, choose, tally, loadGSL, DAY_GOAL, newId, isSaved, toggleSaved, saveBtn, openSetup, collName, answerHtml, explainHtml, hasExplain, stemHtml, figHtml, breakdownOf, chapterTopic, recOf, mistakeIds, held: id => isHeld(id), classCourses: y => { const s = semOf(yearById(y)); return coursesFor(yearById(y), s).filter(c => c.status === 'live').flatMap(c => (c.semesters || [null]).map(x => courseKeyOf({ year: y, sem: s ? s.id : '', course: c.id, courseSem: x && x.id }))); }, courseFromKey, startWith: a => beginAttempt(a), scoreText, spent, qs, tree, subgroups, bubbleHtml, courseKeyOf, courseObj, loadCourseOnce, resumeSaved, buildAttempt, beginAttempt, saveKey, getSetup, sheetHtml: () => sheetHtml(), loadTerms, loadLinks: loadStudyLinks, loadBank, sawTerm, terms: () => S.terms || {}, loadTools: () => script('tools.js', () => window.DOMMarks), esc, nl, wrap, topbar, crumbs, trail, baseHash, go: scGo, nav, seal, norm, plural, readHref, readingNow, mineOnly, routeFromKey, courseRootObj, loadCards, state: () => S, toast, store, I, emo, fmtTime, shuffle, snd: SND, confetti: (n, el) => confetti(n, el), getJSON: u => getJSON(u),
    dayOf, tabHead, tabArt: id => tabArt(id), wordsMatch: (answer, given) => partOk({ kind: 'text', answer }, given),
    route: () => S.route, render: () => (S.route && S.route.view === 'sc' ? scRefresh(false) : render()) };
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { const m = e.data || {}; if (m.type === 'OPEN') openFrom(m.to); if (m.type === 'TOLD') { toast(m.text); bellNow(); } });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') window.addEventListener('load', () => {
    // when a new version takes over, reload once so the student is not left on old files
    // (straight away on menu pages; after the quiz or station, at the next page change)
    const hadSW = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadSW || S.reloading) return; S.reloading = true;
      const busy = () => S.route && (S.route.view === 'quiz' || (S.route.view === 'flashcards' && window.DQCards && window.DQCards.full(S.route)) || (S.route.view === 'sc' && (S.route.scTop === 'run')) || (S.route.view === 'px' && S.route.pr === 'run'));
      if (!busy()) location.reload(); else S.afterRoute = () => { if (!busy()) location.reload(); };
    });
    navigator.serviceWorker.register('./sw.js').then(reg => {
      reg.update().catch(() => {});
      setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
      // once the page has settled, let the worker fetch the rest of the bank for offline use
      const warm = () => { if (!conserveData()) loadPacks().then(() => window.DQPacks.prepare()).then(ok => ok && navigator.serviceWorker.ready.then(r => r.active && r.active.postMessage({ type: 'WARM' }))).catch(() => {}); };
      setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(warm, { timeout: 8000 }) : warm()), 6000);
    }).catch(() => {});
  });

  /* ---------- install to home screen ---------- */
  function setupInstall() {
    const standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
    const ua = navigator.userAgent || '';
    const isiOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const inApp = /FBAN|FBAV|Instagram|WhatsApp|Line\/|Snapchat|TikTok|; wv\)|Twitter/i.test(ua);
    const samsung = /SamsungBrowser/i.test(ua), firefox = /Firefox|FxiOS/i.test(ua), opera = /OPR\/|Opera/i.test(ua);
    let deferred = null;
    const isStandalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
    window.DQI = { standalone: isStandalone, open: () => { if (deferred) { deferred.prompt(); deferred.userChoice.finally(() => { deferred = null; }); } else helpSheet(); } };
    const dismissedAt = store.get('dq.installDismissed', 0), snoozed = dismissedAt && (dismissedAt === true || Date.now() - dismissedAt < 7 * 864e5);
    if (standalone) return;
    function style() {
      if (document.getElementById('dqi-style')) return;
      const s = document.createElement('style'); s.id = 'dqi-style';
      s.textContent = '#dqinstall{position:fixed;left:12px;right:12px;bottom:12px;z-index:60;display:flex;align-items:center;gap:10px;'
        + 'background:#15294f;border:1px solid rgba(255,199,69,.4);border-radius:14px;padding:10px 12px;color:#fff;'
        + 'box-shadow:0 8px 28px rgba(0,0,0,.35);font-family:inherit;max-width:520px;margin:0 auto}'
        + '#dqinstall .dqi-t{flex:1;font-size:13.5px;line-height:1.3}#dqinstall .dqi-t b{color:#ffc745;font-weight:700}'
        + '#dqinstall .dqi-go{background:#ffc745;color:#2a1f00;border:0;border-radius:10px;padding:9px 14px;font-weight:700;font-size:14px;cursor:pointer}'
        + '#dqinstall .dqi-x{background:transparent;border:0;color:#9fb0d0;font-size:22px;line-height:1;cursor:pointer;padding:0 4px}'
        + '.dqi-ov{position:fixed;inset:0;z-index:70;background:rgba(5,12,28,.6);display:flex;align-items:flex-end;justify-content:center}'
        + '.dqi-sheet{background:#fff;color:#16294f;border-radius:18px 18px 0 0;max-width:520px;width:100%;padding:20px 20px 28px;font-size:15px;line-height:1.5}'
        + '.dqi-sheet h3{margin:0 0 10px;font-size:17px}.dqi-sheet ol{margin:0;padding-left:20px}.dqi-sheet li{margin:6px 0}'
        + '.dqi-sheet .dqi-close{margin-top:16px;width:100%;background:#15294f;color:#fff;border:0;border-radius:12px;padding:12px;font-size:15px;font-weight:600;cursor:pointer}';
      document.head.appendChild(s);
    }
    function dismiss() { const b = document.getElementById('dqinstall'); if (b) b.remove(); store.set('dq.installDismissed', Date.now()); }
    function helpSheet() {
      style();
      const steps = inApp ? '<p>You opened DOMiNANCE inside another app (WhatsApp, Instagram and similar), which cannot install apps.</p><ol><li>Tap the <b>⋮</b> or <b>…</b> menu at the top.</li><li>Choose <b>Open in Chrome</b> (or Open in browser / Safari).</li><li>Then tap <b>Install the DOMiNANCE app</b> again.</li></ol>'
        : isiOS ? '<ol><li>Open this page in <b>Safari</b>.</li><li>Tap the <b>Share</b> icon (the square with an up-arrow).</li><li>Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol>'
        : samsung ? '<ol><li>Tap the <b>☰</b> menu at the bottom.</li><li>Tap <b>Add page to</b>, then <b>Home screen</b>.</li></ol>'
        : firefox ? '<ol><li>Tap the <b>⋮</b> menu.</li><li>Tap <b>Install</b> or <b>Add to Home screen</b>.</li></ol>'
        : opera ? '<ol><li>Tap the <b>⋮</b> menu.</li><li>Tap <b>Add to</b>, then <b>Home screen</b>.</li></ol>'
        : '<ol><li>Tap the <b>⋮</b> menu at the top right of Chrome.</li><li>Tap <b>Install app</b> (or <b>Add to Home screen</b>, then <b>Install</b>).</li><li>If you see neither, the app may already be installed: look for DOMiNANCE on your home screen.</li></ol>';
      const ov = document.createElement('div'); ov.className = 'dqi-ov';
      ov.innerHTML = '<div class="dqi-sheet"><h3>Install the DOMiNANCE app</h3>' + steps + '<button class="dqi-close">Got it</button><p style="margin:12px 0 0;font-size:11px;opacity:.6;text-align:center"><a href="./credits.html" style="color:inherit">Image credits</a></p></div>';
      ov.addEventListener('click', ev => { if (ev.target === ov || ev.target.className === 'dqi-close') ov.remove(); });
      document.body.appendChild(ov);
    }
    function banner() {
      if (document.getElementById('dqinstall')) return;
      style();
      const bar = document.createElement('div'); bar.id = 'dqinstall';
      bar.innerHTML = '<span class="dqi-t"><b>Install DOMiNANCE</b> — one tap, works offline</span>'
        + '<button class="dqi-go">Install</button><button class="dqi-x" aria-label="Dismiss">×</button>';
      document.body.appendChild(bar);
      bar.querySelector('.dqi-x').onclick = dismiss;
      bar.querySelector('.dqi-go').onclick = () => {
        if (deferred) { deferred.prompt(); deferred.userChoice.finally(() => { deferred = null; const b = document.getElementById('dqinstall'); if (b) b.remove(); }); }
        else helpSheet();
      };
    }
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; offer(); });
    window.addEventListener('appinstalled', () => { dismiss(); store.set('dq.installDismissed', true); render(); });
    // browsers that never offer the one-tap prompt (iPhone, in-app browsers, some Android browsers) get the banner with steps
    const byHand = isiOS || inApp || firefox || samsung || opera; if (byHand) setTimeout(offer, 1500);
    // Offered after some real study, on Home only, and never beside another question.
    function offer() { if (snoozed || !S.route || S.route.view !== 'home' || S.sheet || document.querySelector('.goalask')) return; if (Object.keys(window.DQP.state().q || {}).length < 10 || !mayAsk('install')) return; banner(); }
    window.addEventListener('hashchange', () => { if (deferred || byHand) setTimeout(offer, 1200); });
  }
  setupInstall();
  window.addEventListener('pagehide', persistAttempt); document.addEventListener('visibilitychange', () => { if (document.hidden) persistAttempt(); });
  window.addEventListener('online', flushReports); setTimeout(() => { if (navigator.onLine !== false) flushReports(); }, 5000);
  window.addEventListener('pageshow', cardInbox);
  // Words selected in an explanation, kept for Create Flashcard: the tap on its button clears the selection.
  document.addEventListener('selectionchange', () => { const x = getSelection(), n = x && !x.isCollapsed && x.anchorNode, e = n && (n.nodeType === 1 ? n : n.parentElement); if (e && $app.contains(e) && S.route && S.route.view !== 'flashcards' && !/^(TEXTAREA|INPUT)$/.test((document.activeElement || {}).tagName)) S.picked = { t: x.toString().slice(0, 1500), at: Date.now() }; });
  // back from the reader: the page was kept alive, but what is unfinished has changed
  window.addEventListener('pageshow', e => { if (e.persisted && S.route && ['home', 'study', 'course', 'check', 'qbank', 'flashcards'].includes(S.route.view)) route('stay'); });

  // Corrections arrived. A course that is not being answered is read again at its next opening; an open quiz keeps its words, and a withdrawn question leaves it.
  window.addEventListener('dqpub', e => { if (!e.detail.changed) return; const busy = S.attempt && S.attempt.courseKey; Object.keys(S.cache).forEach(k => { if (k !== busy) delete S.cache[k]; else S.stale = k; }); S.shelf = null; if (S.route && S.route.view !== 'quiz' && !S.sheet && ['home', 'study', 'course', 'topics', 'qbank'].includes(S.route.view)) route('stay'); });
  if (PUB()) { const sw = window.DQCONF; ['arena', 'ranked', 'seasons', 'custom', 'events', 'share', 'push'].forEach(k => { if (!PUB().on(k, store.get('dq.year', ''))) sw[k] = false; }); setTimeout(() => PUB().pull(), 1500); setInterval(() => { if (!document.hidden) PUB().pull(); }, 9e5); }

  /* ---------- boot ---------- */
  // The opening screen leaves the moment the first page is drawn
  function splashOut() { const s = document.getElementById('splash'); if (s) { s.classList.add('out'); setTimeout(() => s.remove(), 260); } }
  applyTheme();
  if (osDark && osDark.addEventListener) osDark.addEventListener('change', () => { if (themeMode() === 'system') { applyTheme(); if (S.route && S.route.view !== 'sc') render(); } });
  // Agent DMC's lines are not needed to draw the first screen, so they load alongside without holding it up
  getJSON('data/rewards.json').then(window.DQP.setRules, () => {}); // the same table is built in, for the first start and offline
  S.comments = {}; getJSON('data/comments.json').then(com => { S.comments = com; }, () => {});
  // Accounts are asked first, because a link from an email or from Google is in the address. Without them, or if they are slow, study starts all the same.
  const accounts = online() ? Promise.race([script('acct-core.js', () => window.DQAcct).then(() => script('account.js', () => window.DQAccount)).then(() => S.catalogP).then(() => window.DQAccount.start()), new Promise(ok => setTimeout(ok, 9000))]).catch(() => {}) : null;
  let gotCat; S.catalogP = new Promise(ok => { gotCat = ok; });
  Promise.all([getJSON('data/catalog.json').then(c => { gotCat(); return c; }), getJSON('data/agents.json').then(window.DQAgents.load, () => {})]).then(async ([cat]) => {
    S.catalog = cat; if (accounts) await accounts; if (location.hash === '#/five') { history.replaceState(null, '', '#/home'); setTimeout(five, 600); } if (S.acctTo) { history.replaceState(null, '', S.acctTo); S.acctTo = ''; } nav.start();
  }).then(splashOut).catch(() => { splashOut(); $app.innerHTML = '<div class="wrap"><p class="banner">The question bank could not load. Check your connection and refresh.</p></div>'; });
})();
