/* DOMiNANCE Q Bank — single-page app (no build step).
   Flow: Home (class remembered) → Course (→ Semester for HB1 and HB2 Biochemistry) → Collection (topics) → Setup sheet → Quiz → Results/Review. */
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
      if (!this.warned && (k === 'dq.sc.run' || k.startsWith('dq.save.'))) {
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
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>'
  };

  /* ---------- state ---------- */
  const S = { tmap: {},
    catalog: null, comments: {}, cache: {}, route: null,
    attempt: null, last: null, reviewFilter: 'all', sheet: null, fx: null, timerId: null, inlineErr: ''
  };
  const defaultSetup = { count: 'all', custom: '', marking: 'go', markOn: 'tap', timer: 'off', timerMin: 30, xpo: true, shuffle: true, hideOpts: false };
  const getSetup = () => Object.assign({}, defaultSetup, store.get('dq.setup', {}), { marking: 'go' });
  const putSetup = s => store.set('dq.setup', s);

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
  function applyTheme() { const t = themeNow(), root = document.documentElement; root.dataset.theme = t; Object.keys(LOOK).forEach(k => { const v = look(k); if (v) root.dataset[k] = v; else delete root.dataset[k]; }); const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = BAR[look('colour')][t === 'dark' ? 1 : 0]; }

  /* ---------- catalog lookups ---------- */
  function yearById(id) { return S.catalog.years.find(y => y.id === id); }
  function coursesFor(year, sem) { return sem ? (sem.courses || []) : (year.courses || []); }
  function courseKeyOf(r) { return r.year + (r.sem ? '.' + r.sem : '') + '/' + r.course + (r.courseSem ? '.' + r.courseSem : ''); }
  function baseHash(r, upto) {
    const parts = [r.year]; if (r.sem) parts.push(r.sem);
    if (upto === 'year') return '#/' + parts.join('/');
    parts.push(r.course); if (upto === 'courseLanding') return '#/' + parts.join('/');
    if (r.courseSem) parts.push(r.courseSem);
    if (upto === 'course') return '#/' + parts.join('/');
    parts.push(r.coll); if (upto === 'topics') return '#/' + parts.join('/');
    if (r.sys) parts.push(r.sys);
    if (upto === 'sys') return '#/' + parts.join('/');
    return '#/' + parts.join('/') + '/setup';
  }
  const COLL = { past: 'Past questions', curated: 'DOMiNANCE Originals', quiz: 'Weekly quizzes', review: 'Review', check: 'Understanding Check' };
  const COLL_SUB = { past: 'The questions they actually set', curated: 'Every slide covered. Every answer explained.' };

  /* ---------- main tabs ---------- */
  const TABS = [{ id: 'home', label: 'Home', icon: 'home' }, { id: 'study', label: 'Study', icon: 'study' }, { id: 'qbank', label: 'Q Bank', icon: 'qbank' }, { id: 'flashcards', label: 'Flashcards', icon: 'cards' }, { id: 'arena', label: 'Arena', icon: 'arena' }];
  // The lit tab, or '' where the bar stays out of the way (setup, quiz, results, Steeplechase stations, ticked topics).
  function navTab(r) {
    if (r.view === 'home') return r.year ? 'home' : '';
    if (r.view === 'flashcards') return r.mode ? '' : 'flashcards';
    if (['setup', 'quiz', 'results', 'review', 'check', 'summary', 'revise'].includes(r.view) || (r.view === 'sc' && r.scTop) || (r.view === 'topics' && getSel(r).length) || (r.view === 'study' && nav.ui().sel)) return '';
    return nav.tab();
  }
  function navHtml(tab) {
    return tab ? '<nav class="tabbar" aria-label="Main"><i class="pill" aria-hidden="true"></i>' + TABS.map(t => '<a href="#/' + t.id + '" data-tab="' + t.id + '" aria-label="' + t.label + '"' + (t.id === tab ? ' aria-current="page"' : '') + '>' + I[t.icon] + (t.id === tab ? '<span>' + t.label + '</span>' : '') + '</a>').join('') + '</nav>' : '';
  }
  // Tabs, Back, swiping and what each page had open live in nav.js.
  const snaps = {};
  const nav = window.DQNav({
    tabs: TABS.map(t => t.id), still: () => reduceMotion(),
    covers: h => ['topic', 'setup'].includes(parseHash(h).view),
    base: h => h.replace(/\/setup$|\/study\/[^/]+$/, ''),
    // the tab an address belongs to when it is opened from outside; '' keeps the tab in use
    tabFor: h => { const v = parseHash(h).view; return TABS.some(t => t.id === v) ? v : ['check', 'summary', 'revise'].includes(v) ? 'study' : v === 'topics' || v === 'setup' ? 'qbank' : ['quiz', 'results', 'review', 'sc'].includes(v) ? '' : 'home'; },
    preview: t => snaps[t] || (t === 'qbank' && S.route && S.route.year ? viewQBank(S.route) : wrap(t === 'home' ? '<div class="topbar"></div>' : '<header class="topbar"><h1 class="tabtitle">' + TABS.find(x => x.id === t).label + '</h1></header>')),
    show: how => route(how)
  });

  /* ---------- routing ---------- */
  function parseHash(from) {
    const h = ((from != null ? from : location.hash) || '').replace(/^#\/?/, '');
    const seg = h ? h.split('/').filter(Boolean) : [];
    if (!seg.length) return { view: 'init' };
    if (seg[0] === 'flashcards') return { view: 'flashcards', deck: seg[1] || '', mode: seg[2] === 'review' || seg[2] === 'practice' ? seg[2] : '' };
    if (seg[0] === 'study' && seg[1] === 'revise') return { view: 'revise' };
    if (TABS.some(t => t.id === seg[0])) return { view: seg[0] };
    if (['progress', 'profile', 'settings'].includes(seg[0])) return { view: seg[0] };
    if (seg[0] === 'quiz') return { view: 'quiz' };
    if (seg[0] === 'results') return { view: 'results' };
    if (seg[0] === 'review') return { view: 'review' };
    if (seg[0] === 'sc') return { view: 'sc', scTop: seg[1] || 'run', sc: seg.slice(2) };
    const year = yearById(seg[0]); if (!year) return { view: 'home' };
    const r = { year: year.id, view: 'year' };
    let i = 1;
    if (year.semesters) { if (!seg[1]) return r; r.sem = seg[1]; i = 2; r.view = 'sem'; }
    if (seg[i]) {
      r.course = seg[i++]; r.view = 'course';
      const sem = r.sem ? (year.semesters || []).find(s => s.id === r.sem) : null;
      const course = coursesFor(year, sem).find(c => c.id === r.course);
      if (course && course.semesters) {
        const courseSem = (course.semesters || []).find(s => s.id === seg[i]);
        if (!courseSem) { r.view = 'courseSemesters'; return r; }
        r.courseSem = courseSem.id; i++;
      }
    }
    if (r.course && (courseRootObj(r) || {}).quizzes) return r; // weekly-quiz courses have one screen, no topic list or setup
    if (seg[i] === 'study') { if (seg[i + 1]) { r.view = 'topic'; r.topic = seg[i + 1]; } return r; } // .../study was the topic list, now the course page itself
    if ((seg[i] === 'check' || seg[i] === 'summary') && seg[i + 1]) { r.view = seg[i]; r.topic = seg[i + 1]; return r; }
    if (seg[i] === 'sc') { r.view = 'sc'; r.sc = seg.slice(i + 1); return r; }
    if (seg[i]) { r.coll = seg[i] === 'curated' ? 'curated' : 'past'; r.view = 'topics'; }
    if (seg[i + 1] === 'setup') r.view = 'setup';
    else if (seg[i + 1]) { r.sys = seg[i + 1]; if (seg[i + 2] === 'setup') r.view = 'setup'; }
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
      finish: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.11, 0.35, 'triangle', 0.1))
    };
    return { on, set, play: k => { if (on() && fx[k]) try { fx[k](); } catch (e) { } }, unlock: () => { try { ac(); } catch (e) { } } };
  })();
  function clearBubbles() { clearTimeout(S.bubbleT); document.querySelectorAll('.bubble,.floaty').forEach(b => b.remove()); }
  async function route(how) {
    if (!S.catalog) return; // still loading; boot starts navigation when ready
    stopTimer(); clearBubbles(); if (window.DQSC) window.DQSC.stop(); if (window.DOMMarks) window.DOMMarks.close();
    const was = S.route, entry = nav.entry(), r = parseHash(entry.h), shown = $app.querySelector(':scope > .wrap');
    if (how === 'tab' && was && shown && S.shownTab) snaps[S.shownTab] = shown.outerHTML.replace(/ id="[^"]*"/g, '');
    S.shownTab = nav.tab();
    S.sheet = entry.sheet || null; S.inlineErr = '';
    const mine = myYear();
    if (['progress', 'profile', 'settings', 'revise'].includes(r.view) || TABS.some(t => t.id === r.view)) {
      if (mine) r.year = mine;
      else if (r.view !== 'home') { swap('#/home'); return; } // choose a class first
    }
    if (r.year && (!yearById(r.year) || yearById(r.year).status !== 'live')) { swap('#/home'); return; } // years marked 'soon' cannot be opened
    // a shared link also settles the class and semester of someone who has not chosen yet
    if (r.year && !mine) { store.set('dq.year', r.year); if (r.sem) store.set('dq.sem.' + r.year, r.sem); }
    const scRun = r.view === 'sc' && r.scTop === 'run' ? (store.get('dq.sc.run', null) || {}).route : null;
    if (!mineOnly(r) || (scRun && !mineOnly(scRun))) { S.route = { view: 'other', year: mine, to: scRun || r }; render(); nav.settled(0); return; }
    if (r.view === 'year' || r.view === 'sem') { swap('#/home'); return; } // the old class and semester pages are Home now
    // a sheet or panel slides over its page, so the page keeps its place underneath
    const over = v => v === 'topics' || v === 'setup', base = v => v === 'course' || v === 'topic';
    S.still = how === 'stay' || (!!was && ((over(was.view) && over(r.view) && was.view !== r.view && selKey(was) === selKey(r) && was.sys === r.sys) || (base(was.view) && base(r.view) && courseKeyOf(was) === courseKeyOf(r)) || (S.curHash === entry.h && how !== 'tab')));
    S.focusBack = was && was.view === 'topic' && r.view === 'course' ? was.topic : '';
    if (r.view === 'setup' && (!was || was.view !== 'setup')) S.moreOpts = false;
    S.curHash = entry.h;
    S.route = r;
    if (r.course) {
      const year = yearById(r.year), sem = r.sem ? (year.semesters || []).find(s => s.id === r.sem) : null;
      const course = coursesFor(year, sem).find(c => c.id === r.course);
      if (!course || course.status !== 'live') { swap('#/home'); return; }
      if (!['courseSemesters', 'sc', 'summary'].includes(r.view)) {
        if (!S.cache[courseKeyOf(r)] && !S_loading[courseKeyOf(r)] && S.prefetchTok) { S.prefetchTok.abort(); S.prefetchTok = null; } // your tap beats background preloading
        if (!S.cache[courseKeyOf(r)]) $app.innerHTML = wrap('<div class="loading" role="status"><span class="spin" aria-hidden="true"></span>Loading ' + esc(course.title) + ' questions…</div>');
        const selectedCourse = r.courseSem ? courseObj(r) : course;
        try { await loadCourseOnce(courseKeyOf(r), selectedCourse); } catch (e) { $app.innerHTML = '<div class="wrap"><p class="banner">Questions could not load. Check your connection and refresh.</p></div>'; return; }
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
    if (r.view === 'flashcards') { try { await loadCards(); } catch (e) { $app.innerHTML = wrap(tabHead('Flashcards') + '<p class="banner">Flashcards could not load. Check your connection and refresh.</p>') + navHtml('flashcards'); nav.lit(); return; } if (S.route !== r) return; if (how !== 'stay') window.DQCards.enter(); }
    if (r.view === 'progress') {
      $app.innerHTML = wrap(progressHead() + '<div class="loading" role="status"><span class="spin" aria-hidden="true"></span>Loading your progress…</div>');
      await Promise.all(recordedCourses(r.year).map(ck => loadCourseOnce(ck, courseObj(routeFromKey(ck))).catch(() => null)));
      if (S.route !== r) return;
    }
    if (r.view === 'sc') { if (!(await scRefresh(true)) || S.route !== r) return; nav.settled(entry.y); return; }
    if (r.view === 'quiz' && !S.attempt) {
      // page was reloaded mid-quiz (phone dropped the tab): reopen the latest saved quiz instead of dumping the student on Home
      const last = savedAttempts().filter(a => mineOnly(a.route)).sort((x, y) => (y.savedAt || 0) - (x.savedAt || 0))[0];
      if (last && last.courseKey && !S.autoResumed) { S.autoResumed = true; const b = document.createElement('button'); b.dataset.a = 'resume'; b.dataset.k = slotOf(last); b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); return; }
      nav.back(); return;
    }
    if ((r.view === 'results' || r.view === 'review') && !S.last && !(await lastResult())) { nav.back(); return; }
    if ((r.view === 'results' || r.view === 'review') && S.last.a.check) { await Promise.all([loadStudyLinks(), loadLearn()]).catch(() => {}); if (S.route !== r) return; }
    render();
    nav.settled(['summary', 'revise'].includes(r.view) ? window.DQLearn.place(r, entry.y, S.still || !!entry.sheet) : entry.y);
    if (S.focusBack) { const el = document.querySelector('[data-topic="' + CSS.escape(S.focusBack) + '"]'); if (el) el.focus({ preventScroll: true }); }
    if (S.afterRoute) S.afterRoute();
    if (r.year && (r.view === 'home' || r.view === 'qbank')) prefetchCourses(r);
    if (r.view === 'quiz') startTimer();
  }

  /* ---------- data loading + normalisation ---------- */
  async function getJSON(url, low) { const res = await fetch(url, low ? { cache: 'no-cache', priority: 'low', signal: low } : { cache: 'no-cache' }); if (!res.ok) throw new Error(url); return res.json(); }
  const S_loading = {};
  function loadCourseOnce(key, course, low) {
    if (S.cache[key]) return Promise.resolve(S.cache[key]);
    if (!S_loading[key]) S_loading[key] = loadCourse(key, course, low).finally(() => { delete S_loading[key]; });
    return S_loading[key];
  }
  function conserveData() {
    const c = navigator.connection;
    return c && (c.saveData || /^(slow-)?2g$/.test(c.effectiveType));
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
    setTimeout(next, 600);
  }
  async function loadCourse(key, course, low) {
    const get = u => getJSON(u, low);
    if (S.cache[key]) return S.cache[key];
    const data = { key, course, topics: [], past: [], curated: [], checks: [] }, hidden = new Set();
    // fetch every file of the course at once (was one after another: slow on mobile data)
    const groupsP = get('data/topic-groups.json').catch(() => ({ systems: {} }));
    const files = await Promise.all((course.systems || []).map(sys => Promise.all([
      sys.topics ? get(sys.topics) : Promise.resolve([]),
      Promise.all((sys.past || []).map(get)),
      Promise.all((sys.curated || []).map(get)),
      Promise.all((sys.checks || []).map(u => get(u).catch(() => ({})))) // practice still opens if only the checks fail
    ])));
    (course.systems || []).forEach((sys, si) => {
      const [topics, pastFiles, curFiles, checkFiles] = files[si];
      topics.sort((a, b) => (a.order || 0) - (b.order || 0)).forEach(t => { if (course.onlyTag ? t.tag !== course.onlyTag : t.tag) { if (!course.onlyTag) hidden.add(t.id); return; } data.topics.push({ id: t.id, title: t.title, short: t.short || t.title, subtitle: t.subtitle || '', tag: course.onlyTag ? '' : (t.tag || ''), sys: sys.id, sysTitle: sys.title }); });
      pastFiles.forEach(j => (j.sets || []).forEach(set => (set.questions || []).forEach(q => data.past.push(normPast(set.origin ? Object.assign({ origin: set.origin }, q) : q, sys.id)))));
      curFiles.forEach(j => (j.questions || []).forEach(q => data.curated.push(normCurated(q, sys.id))));
      checkFiles.forEach(j => (j.questions || []).forEach(q => data.checks.push(Object.assign(normPast(q, sys.id), { src: 'check', slug: q.topicId, sec: q.section, goal: q.objective }))));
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
    const groups = (await groupsP).systems || {}, toGroup = {}, made = {}, merged = [];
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
    data.byId = {};
    [...data.past, ...data.curated, ...data.checks].forEach(q => { data.byId[q.id] = q; });
    // Keep historical attempts readable in byId while excluding faculty holds from new pools.
    data.past = data.past.filter(q => !facultyHolds.has(q.id));
    S.cache[key] = data;
    return data;
  }
  const facultyHolds = new Set(['ana-gpq-23', 'ana-gpq-74', 'ana-gpq-156', 'ana-gpq-147', 'bio-025', 'bio-057', 'bio-908', 'ana-ms15-39', 'ana-ms15-56', 'ana-osa-98', 'ana-gpq-169', 'ana-mic-sa-j-39', 'bio-215', 'bio-259', 'bio-029', 'bio-913', 'bio-440', 'bio-365', 'bio-428', 'phy-renal-344', 'phy-senses-496']);
  function normPast(q, sys) {
    const tf = q.type === 'true-false';
    return {
      id: q.id, src: 'past', sys, type: tf ? 'tf' : q.type === 'typed' ? 'typed' : 'sba', stem: q.stem, stemHtml: q.stemHtml || '', parts: q.parts || null, whyHtml: q.whyHtml || '',
      opts: (q.options || []).map((o, i) => ({ k: o.label || LET[i], t: o.text != null ? o.text : String(o), html: o.html || '' })),
      ans: q.correctAnswer, tf: q.answerByOption || null,
      why: q.why || '', notes: q.notes || {}, topic: q.topicId, sub: q.subtopic || '',
      diff: q.difficulty || 'medium', lock: !!q.lockOrder, figs: normFigs(q), origin: q.origin || '',
    };
  }
  // Maths questions carry MathML built with the data; the plain text stays for reports and older attempts.
  function stemHtml(q) { return q.stemHtml || esc(q.stem); }
  function optHtml(o) { return o.html || esc(o.t); }
  function normFigs(q) { return [].concat(q.images || q.image || []).map(x => typeof x === 'string' ? { src: x } : x).filter(x => x && x.src); }
  function figHtml(q, small) {
    if (!q.figs || !q.figs.length) return '';
    return q.figs.map(f => '<figure class="qfig' + (small ? ' sm' : '') + '"><button class="figbtn" data-a="zoom" data-src="' + esc(f.src) + '" aria-label="Enlarge image"><img src="' + esc(f.src) + '" alt="' + esc(f.alt || 'Question image') + '" decoding="async"' + (f.w ? ' width="' + f.w + '" height="' + f.h + '"' : '') + '></button>' + (f.caption ? '<figcaption>' + esc(f.caption) + '</figcaption>' : '') + '</figure>').join('');
  }
  function prefetchFigs(a) {
    if (!a) return;
    for (let j = 1; j <= 2; j++) { const id = a.qids[a.idx + j]; if (!id) break; const q = qOf(id); (q && q.figs || []).forEach(f => { const im = new Image(); im.decoding = 'async'; im.src = f.src; }); }
  }
  function normCurated(q, sys) {
    if (q.type === 'true-false' || q.type === 'single-best' || q.type === 'typed') return Object.assign(normPast(q, sys), { src: 'curated' });
    return {
      id: q.id, src: 'curated', sys, type: 'sba', stem: q.stem,
      opts: (q.options || []).map((o, i) => ({ k: LET[i], t: typeof o === 'string' ? o : o.text })),
      ans: q.answer, tf: null, why: q.why || '', notes: q.notes || {},
      topic: q.topicId, sub: q.subtopic || '', diff: q.difficulty || 'medium', lock: !!q.lockOrder, figs: normFigs(q),
    };
  }
  function currentData() { return S.route && S.route.course ? S.cache[courseKeyOf(S.route)] : null; }
  function dataForAttempt(a) { return S.cache[a.courseKey]; }

  /* ---------- selected topics (remembered per course + collection) ---------- */
  const SELMEM = {};
  function selKey(r) { return courseKeyOf(r) + '.' + r.coll; }
  function getSel(r) { return [...new Set((SELMEM[selKey(r)] || []).map(id => S.tmap[id] || id))]; }
  function putSel(r, v) { SELMEM[selKey(r)] = v; }
  function pool(data, coll, topicIds) { const set = new Set(topicIds); return data[coll].filter(q => set.has(q.topic)); }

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
    const direct = nav.tab() === 'qbank' && upto !== 'courseLanding' && upto !== 'course';
    if (!direct || root.semesters) out.push({ label: root.title, href: baseHash(r, 'courseLanding') });
    if (upto === 'courseLanding') return out;
    if (r.courseSem && !direct) {
      const sem = (root.semesters || []).find(s => s.id === r.courseSem);
      out.push({ label: sem ? sem.title : r.courseSem, href: baseHash(r, 'course') });
    }
    if (upto === 'course') return out;
    out.push({ label: COLL[r.coll], href: baseHash(r, 'topics') });
    if (upto === 'topics') return out;
    if (upto === 'sys') { const d = currentData(), t = d && d.topics.find(x => x.sys === r.sys); out.push({ label: t ? t.sysTitle : r.sys, href: baseHash(r, 'sys') }); return out; }
    out.push({ label: 'Setup', href: baseHash(r, 'setup') });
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

  /* ---------- saved quizzes (one per course; weekly-quiz courses keep one per quiz) ---------- */
  const saveKey = ck => 'dq.save.' + ck;
  const slotOf = a => a.slot || a.courseKey;
  function persistAttempt() { const a = S.attempt; if (a && !a.finished) { a.savedAt = Date.now(); store.set(saveKey(slotOf(a)), a); } }
  function savedAttempts() { return store.keys('dq.save.').map(k => store.get(k, null)).filter(a => a && a.qids && !a.finished && courseFromKey(a.courseKey || '')); }
  function myYear() { const y = store.get('dq.year', null); return y && yearLive(y) ? y : null; }
  function semOf(y) { return y.semesters ? y.semesters.find(s => s.id === store.get('dq.sem.' + y.id, '')) || y.semesters[0] : null; }
  function yearLive(id) { const y = yearById(id); return !!y && y.status === 'live'; }
  function resumeCards(filterKey, exceptKey) {
    const list = savedAttempts().filter(a => mineOnly(a.route) && (!filterKey || a.courseKey === filterKey) && slotOf(a) !== exceptKey);
    return list.map(a => {
      const answered = a.qids.filter(id => isAnswered(id, a)).length;
      return '<div class="resume"><div class="txt"><span class="t">Continue: ' + esc(a.courseTitle) + ' · ' + esc(COLL[a.coll]) + '</span><span class="s">' + answered + ' of ' + a.qids.length + ' answered · ' + esc(a.label) + '</span></div>' +
        '<button class="btn small" data-a="discard" data-k="' + esc(slotOf(a)) + '">Discard</button><button class="btn primary small" data-a="resume" data-k="' + esc(slotOf(a)) + '">' + I.play + 'Resume</button></div>';
    }).join('');
  }

  /* ---------- views: home / year / semester / course ---------- */
  function installRow() { return window.DQI && !window.DQI.standalone() ? '<button class="installrow" data-a="install"><span class="ii">' + I.phone + '</span><span><b>Install the DOMiNANCE app</b><small>Opens from your home screen, full screen, and works offline</small></span></button>' : ''; }
  function adminFoot() { return '<p class="foot" id="adminShortcut"' + (adminUnlocked() ? '' : ' hidden style="display:none"') + '><a href="./reports.html" style="color:inherit">Reports centre · Admin</a></p>'; }
  // First visit: class, then semester where the class has two. The name is optional.
  function viewWelcome() {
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
  const QUICK = { hb2: { course: 'physiology', courseTitle: 'Physiology', coll: 'curated', sys: 'cvs', topic: 'grp-cv-cycle', title: 'Cardiac cycle and heart sounds', art: true },
    hb1: { sem: 'sem1', course: 'bmc', courseTitle: 'Basic Medical Chemistry', coll: 'curated', topic: 'bmc-alkenes', title: 'Alkenes' } };
  const HEART = '<svg class="art" viewBox="0 0 180 180" aria-hidden="true"><defs><linearGradient id="hh-red" x1="0" x2="1" y2=".4"><stop stop-color="#ffb098"/><stop offset=".42" stop-color="#fa5d65"/><stop offset="1" stop-color="#ae213f"/></linearGradient><linearGradient id="hh-blue"><stop stop-color="#c7f1ff"/><stop offset=".5" stop-color="#62b5ff"/><stop offset="1" stop-color="#315ad7"/></linearGradient></defs><circle cx="95" cy="90" r="77" stroke="#ffffff33" fill="none" stroke-dasharray="2 5"/><circle cx="95" cy="90" r="67" fill="#e0edff0a" stroke="#ffffff22"/><path d="M2 95h19l5-10 6 28 6-45 6 26h86l5-12 6 26 6-45 5 32h28" fill="none" stroke="#ffdb77" stroke-width="2"/><g transform="rotate(-12 93 93)"><path d="M60 84V37h15v44" fill="url(#hh-blue)"/><path d="M78 81Q65 25 108 38q21 6 14 43m-28-41-2-17m14 18 4-16m6 21 11-13" stroke="#e94e60" fill="none" stroke-width="10"/><path d="M78 78Q66 25 105 38q22 4 16 43" stroke="url(#hh-red)" fill="none" stroke-width="19"/><path d="M75 70C45 47 37 97 60 115C77 131 107 159 124 146C147 127 143 86 120 70Q102 51 75 70Z" fill="url(#hh-red)"/><path d="M74 78Q63 45 81 55L95 76C107 80 119 110 123 146Q93 119 75 105Q57 98 74 78" fill="#f85466"/><path d="M67 90Q101 95 106 71Q108 57 139 59L141 71Q122 70 120 79Q105 103 72 106Z" fill="#b82143"/><path d="M82 84Q102 50 133 54L138 66Q108 65 102 96Z" fill="url(#hh-blue)"/><path d="M68 86Q89 74 109 99T125 144M107 98L89 103 84 114M112 112L109 124M91 87Q74 104 63 98M120 130L128 122" stroke="#ffd6b3" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M58 75Q45 87 58 102M75 48Q77 40 87 38" stroke="#ffd5c9" stroke-width="4" stroke-linecap="round" fill="none"/></g></svg>';
  function courseGrid(y) {
    const sem = semOf(y), list = coursesFor(y, sem);
    return '<div class="mycourses">' + list.map(c => {
      const inner = artOf(c) + '<span class="ct">' + esc(c.title) + '</span>', cls = 'mc c-' + tintOf(c, list);
      return c.status === 'live' ? '<a class="' + cls + '" href="#/' + y.id + (sem ? '/' + sem.id : '') + '/' + c.id + '">' + inner + '</a>' : '<div class="' + cls + ' soon" aria-disabled="true">' + inner + '<span class="cs">Soon</span></div>';
    }).join('') + '</div>';
  }
  // 'hb2/biochemistry.sem1' → { title, href }
  function courseFromKey(ck) {
    const [ys, cs] = String(ck).split('/').map(x => x.split('.')), y = yearById(ys[0]); if (!y || !cs) return null;
    const r = { year: ys[0], sem: ys[1], course: cs[0], courseSem: cs[1] };
    const root = courseRootObj(r); return root && root.status === 'live' && yearLive(ys[0]) ? { title: courseObj(r).title, href: baseHash(r, 'course') } : null;
  }
  function recentScores(year, limit) {
    return store.keys('dq.hist.').map(k => k.slice(8)).filter(ck => ck.split(/[./]/)[0] === year)
      .flatMap(ck => { const c = courseFromKey(ck); return c ? (store.get('dq.hist.' + ck, []) || []).map(h => Object.assign({ c }, h)) : []; })
      .sort((a, b) => b.at - a.at).slice(0, limit);
  }
  /* Everything the student started and has not finished, newest first. Only real records count:
     saved quizzes and checks, a Steeplechase run, Breakdowns left partway and a Rapid Revision session. */
  function unfinished(year, ck) {
    const out = savedAttempts().filter(a => mineOnly(a.route) && a.route.year === year && (!ck || a.courseKey === ck)).map(a => {
      const c = courseRootObj(a.route), done = a.qids.filter(id => isAnswered(id, a)).length;
      return { icon: I[c && c.icon] ? c.icon : 'book', title: a.label, sub: a.check ? COLL.check : a.courseTitle + ' · ' + COLL[a.coll], done, total: a.qids.length, text: done + ' of ' + a.qids.length + ' answered', at: a.savedAt || 0, act: 'resume', k: slotOf(a), drop: true };
    });
    const R = store.get('dq.sc.run', null);
    if (R && R.v === 2 && R.route && R.keys && mineOnly(R.route) && R.route.year === year && (!ck || courseKeyOf(R.route) === ck)) {
      const total = R.flat ? R.flat.length : R.keys.length, at = Math.min(total, (R.flat ? R.pos : R.idx) || 0);
      out.push({ icon: 'microscope', title: R.label, sub: 'Steeplechase', done: at, total, text: (R.flat ? 'Question ' : 'Station ') + Math.min(total, at + 1) + ' of ' + total, at: R.started || 0, act: 'scgo', k: '' });
    }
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
  const readHref = (ck, slug, sec) => S.links[ck].site.replace('#', '?back=' + encodeURIComponent(location.hash) + '#') + slug + (sec ? '?section=' + encodeURIComponent(sec) : '');
  const dueCourses = year => recordedCourses(year).filter(ck => mineOnly(routeFromKey(ck))).map(ck => ({ ck, n: dueIds(ck).length, c: courseFromKey(ck) })).filter(x => x.n).sort((a, b) => b.n - a.n);
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  // Arena is not built. When it is, it can set window.DQArena.home() to { title, sub, href } for a live challenge.
  function arenaNow() { try { const a = window.DQArena && window.DQArena.home && window.DQArena.home(); if (a && a.title && a.href) return a; } catch (e) { } return { title: 'Challenge a friend', sub: 'Opening later', href: '#/arena' }; }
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
  // Locked In is the flashcard status for a card checked right on three days (cards.js, statusOf).
  function lockedCards() { const c = (store.get('dq.cards', null) || {}).cards || {}, r = store.get('dq.cardrec', {}); return Object.keys(c).filter(id => r[id] && (r[id].v || []).length >= 3 && (r[id].h || '').slice(-3).split('m').length <= 2).length; }
  function progressCard(y) {
    const all = recordedCourses(y.id).reduce((s, ck) => { const rec = recOf(ck), k = tally(rec, Object.keys(rec)); return { seen: s.seen + k.seen, ok: s.ok + k.ok }; }, { seen: 0, ok: 0 });
    const q = store.get('dq.days', {}), c = store.get('dq.carddays', {}), t = dayOf(Date.now()), week = [6, 5, 4, 3, 2, 1, 0].map(k => ({ d: t - k, n: (q[t - k] || 0) + (c[t - k] || 0) })), top = Math.max(DAY_GOAL, ...week.map(x => x.n));
    const day = d => new Date(d * DAY + 432e5).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' });
    const stat = (v, l) => '<span><b>' + v + '</b><small>' + l + '</small></span>';
    return '<a class="progcard" href="#/progress" aria-label="My Progress. ' + qs(all.seen) + ' answered. See details"><span class="pstats">' + stat(all.seen, 'Questions answered') + stat(all.seen ? Math.round(all.ok / all.seen * 100) + '%' : '–', 'Accuracy') + stat(lockedCards(), 'Mastered cards') + '</span>' +
      '<span class="pweek" role="img" aria-label="Last 7 days: ' + week.map(x => day(x.d) + ' ' + x.n).join(', ') + '">' + week.map(x => '<span><i style="height:' + Math.round(x.n / top * 100) + '%"></i><small>' + day(x.d).slice(0, 1) + '</small></span>').join('') + '</span><span class="pmore">' + (all.seen ? 'See details' : 'Answer some questions and your progress will show here') + I.chev + '</span></a>';
  }
  function bellNow() { const y = myYear(), cards = cardsDue(), due = y ? dueCourses(y) : [], n = cards + due.reduce((k, x) => k + x.n, 0); return { cards, due, n, mark: dayOf(Date.now()) + ':' + n }; }
  function homeBar(y) {
    const b = bellNow(), days = dayStreak(store.get('dq.days', {}), store.get('dq.carddays', {})), name = store.get('dq.name', ''), unread = b.n && store.get('dq.bell', '') !== b.mark;
    return '<header class="topbar homebar"><a class="brand" href="#/home" style="-webkit-touch-callout:none;user-select:none;-webkit-user-select:none" aria-label="DOMiNANCE home"><span class="word" aria-hidden="true">DOM<i>i</i>NANCE</span></a><span class="hbtns">' +
      '<a class="dayrun' + (days ? '' : ' off') + '" href="#/progress" aria-label="' + plural(days, 'day') + ' in a row">' + I.flame + '<b>' + days + '</b></a>' +
      '<button class="iconbtn bell" data-a="sheet" data-v="bell" aria-label="Notifications' + (unread ? ', new' : '') + '">' + I.bell + (unread ? '<i class="dot" aria-hidden="true"></i>' : '') + '</button>' +
      '<a class="avatar" href="#/profile" aria-label="Profile">' + (name ? esc([...name][0].toUpperCase()) : I.user) + '</a></span></header>';
  }
  function greeting() { const h = new Date().getHours(), name = store.get('dq.name', ''); return (h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening') + (name ? ', ' + name : ''); }
  const classLabel = y => esc(y.title) + (y.semesters ? ' · ' + esc(semOf(y).title) : '');
  function viewHome(r) {
    const y = r.year && yearById(r.year); if (!y) return viewWelcome();
    return wrap(homeBar(y) + '<div class="hello"><h1>' + esc(greeting()) + '</h1><p>' + classLabel(y) + '</p></div>' +
      '<div class="dash"><div class="dmain"><h2>For You</h2>' + forYou(y) + '<h2>My Courses</h2>' + courseGrid(y) + '</div><div class="dside"><h2>My Progress</h2>' + progressCard(y) + installRow() + adminFoot() + '</div></div>') + sheetHtml();
  }
  // One identity: Profile is private and leads to Settings.
  function viewProfile(r) {
    const y = yearById(r.year), name = store.get('dq.name', '');
    const row = (href, icon, t, s) => '<a class="tile" href="' + href + '">' + seal(icon) + '<span class="txt"><b>' + t + '</b><small>' + s + '</small></span>' + I.chev + '</a>';
    return wrap(crumbs([{ label: 'Home', href: '#/home' }, { label: 'Profile' }]) + '<h1>Profile</h1><section class="idcard"><span class="avatar big" aria-hidden="true">' + (name ? esc([...name][0].toUpperCase()) : I.user) + '</span><div><label class="lbl" for="myname">First name</label><input id="myname" class="tin namein" maxlength="24" autocomplete="given-name" placeholder="Add your name" value="' + esc(name) + '"><p>' + classLabel(y) + '</p></div></section>' +
      '<div class="tiles">' + row('#/progress', 'pulse', 'My Progress', 'Accuracy, topics to work on, scores and study days') + row('#/settings', 'sliders', 'Settings', 'Class, appearance, sound and motion') + '</div>' +
      '<h2>Privacy</h2><p class="empty">Only you can see this page. Your name, answers and progress are saved on this device. There are no accounts yet, so nothing moves to another phone.</p><h2>Arena card</h2><p class="empty">Your public card will appear here when Arena opens.</p>') + sheetHtml();
  }
  function viewSettings(r) {
    const y = yearById(r.year), pick = (act, v, label, on, off) => '<button data-a="' + act + '" data-v="' + v + '" aria-pressed="' + on + '"' + (off ? ' disabled' : '') + '>' + label + '</button>';
    return wrap(crumbs([{ label: 'Profile', href: '#/profile' }, { label: 'Settings' }]) + '<h1>Settings</h1>' +
      '<div class="field"><span class="lbl">Class</span><div class="seg three">' + S.catalog.years.map(x => pick('setyear', x.id, esc(x.title) + (x.status === 'live' ? '' : '<small>Soon</small>'), x.id === y.id, x.status !== 'live')).join('') + '</div></div>' +
      (y.semesters ? '<div class="field"><span class="lbl">Semester</span><div class="seg">' + y.semesters.map(s => pick('setsem', esc(s.id), esc(s.title), s.id === semOf(y).id)).join('') + '</div><p class="empty backsoon">Work from your other semester is kept and comes back when you switch.</p></div>' : '') + lookFields()) + sheetHtml();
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
  const firstColl = c => (c.systems || []).some(s => (s.past || []).length) ? 'past' : 'curated';
  function viewQBank(r) {
    const y = yearById(r.year), sem = semOf(y), all = coursesFor(y, sem), live = all.filter(c => c.status === 'live'), soon = all.filter(c => c.status !== 'live');
    const card = c => {
      const at = y.id + (sem ? '.' + sem.id : '') + '/' + c.id, count = k => Object.keys(recOf(k)).length;
      const seen = count(at) + (c.semesters || []).reduce((n, s) => n + count(at + '.' + s.id), 0), sys = c.quizzes ? 'Weekly quizzes and an exam simulation' : c.semesters ? c.semesters.map(s => s.title).join(', ') : (c.systems || []).map(s => s.title).join(', ');
      return '<a class="cover c-' + tintOf(c, all) + '" href="#/' + y.id + (sem ? '/' + sem.id : '') + '/' + c.id + (c.quizzes || c.semesters ? '' : '/' + firstColl(c)) + '">' + artOf(c) + '<span class="at">' + esc(c.title) + '</span><span class="as">' + esc(sys) + '</span><span class="an">' + (seen ? qs(seen) + ' answered' : 'Start') + I.arrowR + '</span></a>';
    };
    return wrap(tabHead('Q Bank') + '<p class="lead">Past questions and DOMiNANCE Originals. Pick a course.</p>' + resumeCards() +
      (live.length ? '<div class="covers' + (live.length > 4 ? ' many' : '') + '">' + live.map(card).join('') + '</div>' : '<p class="empty">Courses for this semester are coming soon.</p>') +
      (soon.length ? '<h2>Coming soon</h2><div class="soonrow">' + soon.map(c => '<span>' + seal(I[c.icon] ? c.icon : 'book', tintOf(c, all)) + esc(c.title) + '</span>').join('') + '</div>' : '')) + sheetHtml();
  }
  // Arena is not built yet: it says so plainly and points to what works today.
  function viewArena() {
    return wrap(tabHead('Arena') + '<section class="stage">' + tabArt('arena') + '<h2>Arena is not open yet</h2><p>Challenges, leagues and friends will live here.</p><a class="btn" href="#/qbank">Practise in the Q Bank</a></section>') + sheetHtml();
  }

  /* ---------- one icon set for courses, systems and regions: a line icon on a tinted tile ---------- */
  const ICON_RULES = [
    [/fetal|embry|develop|placenta/, 'embryo'], [/female/, 'female'], [/male/, 'male'], [/genital|reproduc|genetic|molecular/, 'dna'],
    [/eye|vision|senses/, 'eye'], [/hearing|ear\b/, 'ear'], [/skin/, 'hand'], [/brain|cns|nerv/, 'brain'], [/respir|lung/, 'lungs'],
    [/mouth|oral/, 'mouth'], [/digest|gi tract|stomach|intestin/, 'stomach'], [/liver|hepatic/, 'liver'], [/urin|kidney|renal/, 'kidney'],
    [/endocrin|hormon/, 'gland'], [/lymph|immun/, 'shield'], [/blood|haem/, 'drop'], [/metabolism|energy/, 'flame'], [/muscle/, 'muscle'], [/bone|osteo/, 'bone'],
    [/heart|cardi|circul|vessel/, 'heart'], [/chem|acid/, 'flask'], [/statistic|data/, 'chart'], [/algebra|equation/, 'math'], [/introduction|overview/, 'book']
  ];
  const SYSICO = { gross: 'body', micro: 'microscope', embryo: 'embryo', cvs: 'heart', gi: 'stomach', renal: 'kidney', resp: 'lungs', endocrine: 'gland', senses: 'eye', cns: 'brain', biochem: 'dna' };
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
     dq.rec.<courseKey> = { questionId: { n: times marked, c: times right, ok: right last time, at, due: day to review, r: reviews passed } }
     dq.days = { dayNumber: questions marked that day }. Contract and open points: docs/progress.md */
  const DAY = 864e5, GAPS = [1, 3, 7], REVIEW_MAX = 20, DAY_GOAL = 5;
  const dayOf = t => Math.floor((t - new Date(t).getTimezoneOffset() * 6e4) / DAY);
  const recOf = ck => store.get('dq.rec.' + ck, {});
  // Each answer in a session counts once, however often it is redrawn, resumed or finished again.
  function learn(a, marks) {
    const seen = a.logged || (a.logged = {}), fresh = marks.filter(m => !seen[m[0]]); if (!fresh.length) return;
    const now = Date.now(), today = dayOf(now), rec = recOf(a.courseKey), days = store.get('dq.days', {});
    fresh.forEach(([id, right]) => {
      const e = rec[id] || (rec[id] = { n: 0, c: 0 });
      seen[id] = 1; e.n++; e.ok = right ? 1 : 0; e.at = now;
      if (right) e.c++;
      if (!right) { e.r = 0; e.due = today + GAPS[0]; } // a miss starts the review again
      else if (e.due != null && today >= e.due) { // only a review on its day moves on, so repeats earn nothing extra
        if (++e.r >= GAPS.length) { delete e.due; delete e.r; } else e.due = today + GAPS[e.r];
      }
    });
    days[today] = (days[today] || 0) + fresh.length;
    store.set('dq.rec.' + a.courseKey, rec); store.set('dq.days', days);
  }
  function routeFromKey(ck) { const [y, c] = String(ck).split('/').map(x => x.split('.')); return { year: y[0], sem: y[1], course: c[0], courseSem: c[1] }; }
  // Older mixed Biochemistry sessions sit under a key with no semester; they have no course page to return to.
  function recordedCourses(year) {
    return store.keys('dq.rec.').map(k => k.slice(7)).filter(ck => { const r = ck.includes('/') && routeFromKey(ck); return r && r.year === year && courseFromKey(ck) && (!courseRootObj(r).semesters || r.courseSem); });
  }
  function dueIds(ck) { const rec = recOf(ck), today = dayOf(Date.now()); return Object.keys(rec).filter(id => rec[id].due != null && rec[id].due <= today && !facultyHolds.has(id)).sort((a, b) => rec[a].due - rec[b].due); }
  function tally(rec, ids) { const seen = ids.filter(id => rec[id]), ok = seen.filter(id => rec[id].ok).length; return { seen: seen.length, ok, pct: seen.length ? Math.round(ok / seen.length * 100) : 0 }; }
  // Five questions or five flashcards make a study day.
  function dayStreak(days, cards) { const c = cards || {}, met = d => (days[d] || 0) >= DAY_GOAL || (c[d] || 0) >= DAY_GOAL; let d = dayOf(Date.now()), n = 0; if (!met(d)) d--; while (met(d--)) n++; return n; }
  const qs = n => n + ' question' + (n === 1 ? '' : 's');
  function dueTiles(year) {
    const list = dueCourses(year);
    const cards = cardsDue();
    return list.length || cards ? '<h2>Due for review</h2><div class="tiles">' + (cards ? '<a class="tile" href="#/flashcards/due/review"><span class="seal t-violet">' + I.cards + '</span><span class="txt"><b>Flashcards</b><small>' + plural(cards, 'card') + ' due today</small></span>' + I.chev + '</a>' : '') + dueRows(list) + '</div>' : '';
  }
  function startReview(ck, topic) {
    const slot = ck + '~review' + (topic ? '.' + topic : ''), old = store.get(saveKey(slot), null);
    if (old && !old.finished) { resumeSaved(slot); return; }
    const r = Object.assign(routeFromKey(ck), { coll: 'review' });
    loadCourseOnce(ck, courseObj(r)).then(d => {
      const ids = dueIds(ck).filter(id => d.byId[id] && (!topic || d.byId[id].topic === topic)).slice(0, REVIEW_MAX);
      if (!ids.length) { toast('Nothing is due right now'); return; }
      S.route = Object.assign({ view: 'setup' }, r);
      const t = topic && d.topics.find(x => x.id === topic);
      beginAttempt(buildAttempt(r, shuffle(ids), Object.assign(getSetup(), { timer: 'off' }), t ? t.title : 'Due questions', slot));
    }).catch(() => toast('Review could not load. Check your connection.'));
  }

  /* ---------- views: Study (course, then topic, then activity) and My Progress ---------- */
  function loadStudyLinks() { return Promise.all([loadReading(), S.links ? 0 : getJSON('data/study.json').then(j => { S.links = j.breakdowns || {}; }, () => {}), S.learn ? 0 : getJSON('data/learn.json').then(j => { S.learn = j; }, () => {})]); }
  const loadTerms = () => S.terms ? Promise.resolve() : getJSON('data/glossary.json').then(j => { S.terms = j.terms; });
  const sawTerm = id => store.set('dq.terms', [id].concat(store.get('dq.terms', []).filter(x => x !== id)).slice(0, 12)); // the last 12 looked up
  const loadReading = () => S.reading ? Promise.resolve() : getJSON('data/reading.json').then(j => { S.reading = j.chapters; }, () => {});
  // A page's own code loads the first time it is opened.
  const loading = {};
  function script(name, there) { return there() ? Promise.resolve() : loading[name] || (loading[name] = new Promise((ok, no) => { const t = document.createElement('script'); t.src = './' + name; t.onload = ok; t.onerror = () => { delete loading[name]; no(); }; document.head.appendChild(t); })); }
  const loadStudy = () => script('study.js', () => window.DQStudy), loadLearn = () => script('learn.js', () => window.DQLearn);
  const checkState = (ck, slug) => { const x = store.get('dq.learn', {})[ck + '/' + slug] || {}; return x.passed ? ' · Passed' : x.total ? ' · Last time ' + x.got + ' of ' + x.total : x.later ? ' · Saved for later' : ''; };
  function readingFor(ck, t) {
    const b = (S.links || {})[ck]; if (!b || t.sys !== b.system) return [];
    return (t.includes || [t]).filter(x => b.topics.includes(x.id)).map(x => ({ id: x.id, title: ((S.reading || {})[x.id] || x).title, learn: ((S.learn || {})[ck] || {})[x.id] || {} }));
  }
  // Every topic of a course that has something to open, grouped by system and numbered. The page remembers what is open.
  function courseSystems(r) {
    const d = currentData(), ck = courseKeyOf(r), has = new Set([...d.curated, ...d.past].map(q => q.topic)), systems = [];
    d.topics.forEach(t => { if (!has.has(t.id) && !readingFor(ck, t).length) return; let g = systems.find(x => x.id === t.sys); if (!g) systems.push(g = { id: t.sys, title: t.sysTitle, topics: [] }); g.topics.push(t); });
    return systems;
  }
  function topicList(r) {
    const ck = courseKeyOf(r), ui = nav.ui(), all = courseSystems(r), q = norm(ui.q), last = store.get('dq.last.' + r.year, null) || {};
    if (!ui.open) { const g = all.find(x => last.ck === ck && x.topics.some(t => t.id === last.t)) || all[0]; ui.open = g ? [g.id] : []; }
    const list = g => '<ol class="tlist">' + g.topics.map((t, i) => !q || norm(t.title + ' ' + (t.includes || []).map(x => x.title).join(' ')).includes(q) ? '<li><a href="' + baseHash(r, 'course') + '/study/' + esc(t.id) + '" data-topic="' + esc(t.id) + '"><span class="tn">' + (i + 1) + '</span><span class="txt"><b>' + esc(t.title) + '</b></span>' + I.chev + '</a></li>' : '').join('') + '</ol>';
    const shown = all.map((g, i) => ({ g, n: i + 1, html: list(g) })).filter(x => x.html.includes('<li>'));
    if (!shown.length) return '<p class="empty">No topic matches “' + esc(ui.q || '') + '”.</p>';
    return all.length > 1 ? shown.map(({ g, n, html }) => '<details class="sysbox"' + (q || ui.open.includes(g.id) ? ' open' : '') + ' data-sysbox="' + esc(g.id) + '"><summary><span class="tn">' + n + '</span><span class="fi">' + sysIcon(g) + '</span><span class="txt"><b>' + esc(g.title) + '</b></span>' + I.chev + '</summary>' + html + '</details>').join('') : shown[0].html;
  }
  const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  // The course banner and the switch between its topics and its two question collections.
  function courseHead(r) {
    const d = currentData(), c = courseObj(r), root = courseRootObj(r), y = yearById(r.year), list = coursesFor(y, r.sem ? y.semesters.find(s => s.id === r.sem) : null), on = r.coll || '';
    const colls = ['past', 'curated'].filter(x => d[x].length);
    return '<section class="cband c-' + tintOf(root, list) + '">' + artOf(root) + '<h1>' + esc(c.title) + '</h1></section>' + (!on || colls.length < 2 ? '' :
      '<nav class="seg cseg" aria-label="' + esc(c.title) + '">' + colls.map(x => '<a data-a="swapto" href="' + baseHash(Object.assign({}, r, { coll: x, sys: undefined }), 'topics') + '"' + (x === on ? ' aria-current="page"' : '') + '>' + (x === 'past' ? 'Past questions' : 'Originals') + '<small>' + d[x].length + '</small></a>').join('') + '</nav>');
  }
  const ids0 = (d, topic) => [...d.past, ...d.curated].filter(q => q.topic === topic).map(q => q.id);
  function topicCards(ids) { // flashcards the student saved from these questions
    const c = (store.get('dq.cards', null) || {}).cards || {}, rec = store.get('dq.cardrec', {}), t = dayOf(Date.now()), mine = Object.keys(c).filter(id => ids.includes(c[id].q));
    return { ids: mine, due: mine.filter(id => !rec[id] || rec[id].due <= t).length };
  }
  // A topic opens over its course: a bottom sheet on phones, a side panel on computers. Only what can be opened is listed.
  function viewTopic(r) {
    const d = currentData(), ck = courseKeyOf(r); if (S.tmap[r.topic]) r.topic = S.tmap[r.topic];
    const t = d.topics.find(x => x.id === r.topic); if (!t) { setTimeout(() => swap(baseHash(r, 'course')), 0); return ''; }
    const ui = nav.ui(); if (!ui.open || !ui.open.includes(t.sys)) ui.open = (ui.open || []).concat(t.sys);
    store.set('dq.last.' + r.year, { ck, t: t.id, title: t.title });
    const cards = topicCards(ids0(d, t.id)), read = readingFor(ck, t), many = read.length > 1, at = baseHash(r, 'course'), has = k => d[k].some(q => q.topic === t.id);
    const row = (tag, icon, title, sub) => '<' + tag + ' class="tile">' + icon + '<span class="txt"><b>' + title + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>' + I.chev + '</' + tag.split(' ')[0] + '>';
    const link = x => 'a data-read href="' + esc(readHref(ck, x.id).replace(encodeURIComponent(location.hash), encodeURIComponent(baseHash(r, 'course')))) + '"';
    return '<div inert>' + viewCourse(r) + '</div><div class="overlay flush side" data-a="closesheet"><div class="sheet topicsheet" role="dialog" aria-modal="true" aria-labelledby="sh-t" data-stop="1"><div class="sshead"><div><h3 id="sh-t" tabindex="-1">' + esc(t.title) + '</h3><p>' + esc(t.sysTitle) + '</p></div><button class="iconbtn" data-a="closesheet" aria-label="Close">' + I.x + '</button></div><div class="tiles">' +
      (many ? read.map(x => '<div class="chap"><b>' + esc(x.title) + '</b><span><' + link(x) + '>' + I.study + 'Breakdown</a>' + (x.learn.check ? '<a href="' + at + '/check/' + x.id + '" aria-label="Understanding Check' + checkState(ck, x.id) + '">' + (((store.get('dq.learn', {})[ck + '/' + x.id]) || {}).passed ? I.check : I.pulse) + 'Check</a>' : '') + (x.learn.summary ? '<a href="' + at + '/summary/' + x.id + '">' + I.list + 'Summary</a>' : '') + '</span></div>').join('')
        : read.map(x => row(link(x), seal('study', 'blue'), 'Breakdown', 'Explained step by step') + (x.learn.check ? row('a href="' + at + '/check/' + x.id + '"', seal('check', 'green'), 'Understanding Check', qs(x.learn.check.n) + checkState(ck, x.id)) : '') + (x.learn.summary ? row('a href="' + at + '/summary/' + x.id + '"', seal('list', 'green'), 'Summary', 'About ' + x.learn.summary.min + ' min') : '')).join('')) +
      ['past', 'curated'].filter(has).map(x => row('button data-a="topicgo" data-v="' + x + '"', seal(x === 'past' ? 'archive' : 'spark', x === 'past' ? 'gold' : 'violet'), x === 'past' ? 'Past Questions' : COLL[x], (courseObj(r).collSub || {})[x] || COLL_SUB[x])).join('') +
      (cards.ids.length ? row('button data-a="topiccards" data-t="' + esc(t.id) + '"', seal('cards', 'red'), 'Flashcards', 'Cards you saved from this topic') : '') +
      (window.DQArena && window.DQArena.challenge ? row('a href="' + esc(window.DQArena.challenge(ck, t.id)) + '"', seal('arena', 'gold'), 'Challenge a friend', '') : '') + '</div></div></div>';
  }
  function progressHead() { return crumbs([{ label: 'Profile', href: '#/profile' }, { label: 'My Progress' }]) + '<h1>My Progress</h1>'; }
  function viewProgress(r) {
    const y = yearById(r.year), days = store.get('dq.days', {}), today = days[dayOf(Date.now())] || 0, cdays = store.get('dq.carddays', {}), ctoday = cdays[dayOf(Date.now())] || 0, streak = dayStreak(days, cdays), weak = [];
    const list = recordedCourses(y.id).map(ck => {
      const d = S.cache[ck], rec = recOf(ck), ids = Object.keys(rec).filter(id => !d || d.byId[id]), k = tally(rec, ids), by = {};
      if (d) ids.forEach(id => { const t = d.byId[id].topic; (by[t] || (by[t] = [])).push(id); });
      Object.keys(by).forEach(id => { const x = tally(rec, by[id]), t = d.topics.find(z => z.id === id); if (t && x.seen >= 5 && x.pct < 60) weak.push(Object.assign(x, { t, ck })); });
      return Object.assign(k, { ck, c: courseFromKey(ck), topics: Object.keys(by).length, quizzes: !!courseRootObj(routeFromKey(ck)).quizzes });
    }).filter(x => x.seen).sort((a, b) => b.seen - a.seen);
    const all = list.reduce((s, x) => ({ seen: s.seen + x.seen, ok: s.ok + x.ok, topics: s.topics + x.topics }), { seen: 0, ok: 0, topics: 0 });
    const metric = (l, v) => '<div class="metric"><span>' + l + '</span><b>' + v + '</b></div>';
    const link = x => baseHash(routeFromKey(x.ck), 'course');
    weak.sort((a, b) => a.pct - b.pct || b.seen - a.seen);
    return wrap(progressHead() + '<p class="lead">' + (all.seen ? 'Only you can see this. It is saved on this device.' : 'Answer some questions and your progress will show here. It is saved on this device.') + '</p>' +
      (all.seen ? '<div class="metrics">' + metric('Questions answered', all.seen) + metric('Right last time', Math.round(all.ok / all.seen * 100) + '%') + metric('Topics practised', all.topics) + metric('Days in a row', streak) + '</div>' : '') +
      '<p class="empty backsoon">' + (today >= DAY_GOAL || ctoday >= DAY_GOAL ? 'Today counts as a study day.' : 'Answer ' + (DAY_GOAL - today) + (today ? ' more' : '') + ' question' + (DAY_GOAL - today === 1 ? '' : 's') + ' or review ' + (DAY_GOAL - ctoday) + (ctoday ? ' more' : '') + ' flashcard' + (DAY_GOAL - ctoday === 1 ? '' : 's') + ' today for the day to count.') + '</p>' +
      dueTiles(y.id) +
      (weak.length ? '<h2>Work on these</h2><div class="tiles">' + weak.slice(0, 3).map(x => '<a class="tile" href="' + (courseRootObj(routeFromKey(x.ck)).quizzes ? baseHash(routeFromKey(x.ck), 'course') : baseHash(routeFromKey(x.ck), 'course') + '/study/' + esc(x.t.id)) + '"><span class="pct">' + x.pct + '%</span><span class="txt"><b>' + esc(x.t.title) + '</b><small>' + esc(courseFromKey(x.ck).title) + ' · ' + x.ok + ' of ' + x.seen + ' right</small></span><span class="go">Practise</span></a>').join('') + '</div>' : '') +
      (list.length ? '<h2>By course</h2><div class="tiles">' + list.map(x => '<a class="tile" href="' + link(x) + '"><span class="pct">' + x.pct + '%</span><span class="txt"><b>' + esc(x.c.title) + '</b><small>' + qs(x.seen) + ' answered · ' + x.topics + ' topic' + (x.topics === 1 ? '' : 's') + '</small></span>' + I.chev + '</a>').join('') + '</div>' : '<div class="acts-col"><a class="btn primary" href="#/qbank">Go to Q Bank</a></div>') + scoresHtml(y.id)) + sheetHtml();
  }

  function scoresHtml(year) {
    const scores = recentScores(year, 10); if (!scores.length) return '';
    return '<div class="h2row"><h2>Recent scores</h2><button class="linkbtn" data-a="clearhist">Clear</button></div><div class="tiles">' + scores.map(h => '<a class="tile" href="' + h.c.href + '"><span class="pct">' + h.pct + '%</span><span class="txt"><b>' + esc(h.label) + '</b><small>' + esc(h.c.title) + ' · ' + h.got + '/' + h.total + ' marks · ' + esc(new Date(h.at).toLocaleDateString('en-GB')) + '</small></span>' + I.chev + '</a>').join('') + '</div>';
  }
  function viewCourseSemesters(r) {
    const c = courseRootObj(r);
    const rows = (c.semesters || []).map(s => {
      const to = Object.assign({}, r, { courseSem: s.id }), href = nav.tab() === 'qbank' ? baseHash(Object.assign(to, { coll: firstColl(s) }), 'topics') : baseHash(to, 'course');
      return '<a class="row" href="' + href + '"><span class="ico">' + I.cal + '</span><span class="txt"><span class="t">' + esc(s.title) + '</span><span class="s">' + esc(s.subtitle || 'Browse questions by topic') + '</span></span><span class="chev">' + I.chev + '</span></a>';
    }).join('');
    return wrap(crumbs(trail(r, 'courseLanding')) + '<h1>' + esc(c.title) + '</h1><p class="lead">Choose a semester.</p><div class="list">' + rows + '</div>');
  }
  /* A course made of numbered weekly quizzes: tap one and it starts, or carries on where it stopped. */
  const EXAM = { n: 400, min: 120 };
  function quizMisses(d, ck) { const m = store.get('dq.miss.' + ck, {}); return Object.keys(m).filter(id => d.byId[id] && !facultyHolds.has(id)); }
  function viewQuizCourse(r, d, c, ck) {
    const saved = savedAttempts().filter(a => a.courseKey === ck).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
    const miss = quizMisses(d, ck).length;
    const row = (v, ico, title, sub, n) => {
      const a = saved.find(x => x.slot === ck + '~' + v);
      const s = a ? a.qids.filter(id => isAnswered(id, a)).length + ' of ' + a.qids.length + ' answered' : n;
      return '<button class="row" data-a="qzstart" data-v="' + v + '"><span class="ico">' + ico + '</span><span class="txt"><span class="t">' + esc(title) + '</span><span class="s">' + esc(sub) + '</span><span class="s n">' + s + '</span></span><span class="chev">' + I.chev + '</span></button>';
    };
    const last = saved[0], done = last ? last.qids.filter(id => isAnswered(id, last)).length : 0;
    return wrap(crumbs(trail(r, 'course')) + courseHead(r) +
      (last ? '<div class="resume"><div class="txt"><span class="t">Continue: ' + esc(last.label) + '</span><span class="s">' + done + ' of ' + last.qids.length + ' answered</span></div><button class="btn small" data-a="discard" data-k="' + esc(slotOf(last)) + '">Discard</button><button class="btn primary small" data-a="resume" data-k="' + esc(slotOf(last)) + '">' + I.play + 'Resume</button></div>' : '') +
      '<div class="list qz">' + d.topics.map((t, i) => row(t.id, '<b class="qzn">' + (i + 1) + '</b>', t.title, t.subtitle, d.past.filter(q => q.topic === t.id).length + ' questions')).join('') + '</div>' +
      '<h2>Exam and review</h2><div class="list qz">' +
      (d.past.length >= EXAM.n ? row('exam', I.timer, 'Exam simulation', EXAM.n + ' random questions from every quiz', '2 hours · marked at the end') : '') +
      (miss || saved.some(x => x.slot === ck + '~mistakes') ? row('mistakes', I.archive, 'Review mistakes', 'Questions you last got wrong', miss + ' question' + (miss === 1 ? '' : 's'))
        : '<div class="row soon" aria-disabled="true"><span class="ico">' + I.archive + '</span><span class="txt"><span class="t">Review mistakes</span><span class="s">Questions you get wrong will collect here</span></span></div>') + '</div>') + sheetHtml();
  }
  function startQuizCourse(r, v) {
    const d = currentData(), ck = courseKeyOf(r), slot = ck + '~' + v;
    const old = store.get(saveKey(slot), null);
    if (old && !old.finished) { resumeSaved(slot); return; }
    const to = { year: r.year, sem: r.sem, course: r.course, courseSem: r.courseSem, coll: 'quiz' }, base = Object.assign(getSetup(), { markOn: 'tap', timer: 'off', hideOpts: false });
    if (v === 'exam') {
      const a = buildAttempt(to, shuffle(d.past.map(q => q.id)).slice(0, EXAM.n), Object.assign(base, { timer: 'custom', timerMin: EXAM.min, xpo: false }), 'Exam simulation', slot);
      a.settings.marking = 'end'; beginAttempt(a); return;
    }
    if (v === 'mistakes') { const ids = quizMisses(d, ck); if (ids.length) beginAttempt(buildAttempt(to, shuffle(ids), base, 'Review mistakes', slot)); return; }
    const t = d.topics.find(x => x.id === v); if (t) beginAttempt(buildAttempt(to, d.past.filter(q => q.topic === v).map(q => q.id), base, t.title, slot));
  }
  function continueRow(ck, year) {
    const open = unfinished(year, ck); if (!open.length) return '';
    return '<section class="contin"><h2>Continue</h2>' + unfinishedRows(open) + '</section>';
  }
  const steepleTile = r => courseObj(r).steeplechase === 'live' ? '<h2>Practical exam</h2><a class="tile" href="' + baseHash(r, 'course') + '/sc">' + seal('microscope', 'blue') + '<span class="txt"><b>Steeplechase</b><small>Mock, microanatomy, gross anatomy and theory stations</small></span>' + I.chev + '</a>' : '';
  function viewCourse(r) {
    const d = currentData(), c = courseObj(r), ck = courseKeyOf(r);
    if (c.quizzes) return viewQuizCourse(r, d, c, ck);
    return wrap(crumbs(trail(r, 'course')) + courseHead(r) + '<label class="searchbox">' + I.find + '<input type="search" id="cq" placeholder="Search topics" aria-label="Search topics in ' + esc(c.title) + '" autocomplete="off" value="' + esc(nav.ui().q || '') + '"></label>' +
      continueRow(ck, r.year) + '<h2 class="sr">Topics</h2><div id="topics">' + topicList(r) + '</div>' + steepleTile(r)) + (r.view === 'course' ? sheetHtml() : '');
  }

  const shortTitle = t => String(t).replace(/\s*\([^)]*\)/g, '').trim() || String(t);
  /* ---------- view: topic folders ---------- */
  function viewTopics(r) {
    const d = currentData();
    const counts = {}; d[r.coll].forEach(q => { counts[q.topic] = (counts[q.topic] || 0) + 1; });
    const topics = d.topics.filter(t => counts[t.id]);
    const pendingTopics = r.course === 'biochemistry' && r.courseSem ? d.topics.filter(t => !counts[t.id]) : [];
    const sel = new Set(getSel(r).filter(id => counts[id]));
    const n = pool(d, r.coll, [...sel]).length;
    const systems = [];
    topics.forEach(t => { let g = systems.find(x => x.id === t.sys); if (!g) systems.push(g = { id: t.sys, title: t.sysTitle, topics: [] }); g.topics.push(t); });
    const grouped = systems.length > 1;
    const cur = grouped && r.sys ? systems.find(x => x.id === r.sys) : null;
    if (grouped && r.sys && !cur) { setTimeout(() => swap(baseHash(r, 'topics')), 0); return ''; }
    const qn = k => k + ' question' + (k === 1 ? '' : 's');
    const sum = list => list.reduce((a, t) => a + counts[t.id], 0);
    const sub = (courseObj(r).collSub || {})[r.coll] || COLL_SUB[r.coll], about = esc(/[.!?]$/.test(sub) ? sub : sub + '.');
    let html, head, lead;
    if (grouped && !cur) {
      html = '<div class="folders big" role="group" aria-label="Systems">' +
        systems.map(g => {
          const k = g.topics.filter(t => sel.has(t.id)).length;
          const state = k === 0 ? '' : k === g.topics.length ? 'All topics picked' : k + ' of ' + g.topics.length + ' picked';
          return '<a class="folder sys" href="' + baseHash(Object.assign({}, r, { sys: g.id }), 'sys') + '"' + (k > 0 ? ' data-picked="1"' : '') + '><span class="fi">' + sysIcon(g) + '</span><span class="ft">' + esc(g.title) + '</span><span class="fc">' + (state ? '<b>' + state + '</b>' : g.topics.length + ' topics · ' + qn(sum(g.topics))) + '</span></a>';
        }).join('') + '</div>';
      head = crumbs(trail(r, 'topics')) + courseHead(r);
      lead = about + ' Open a system to pick topics. You can pick from more than one.';
    } else {
      const list = cur ? cur.topics : topics;
      const all = list.every(t => sel.has(t.id));
      const allBtn = cur ? '<button class="folder all" data-a="topicall" data-sys="' + esc(cur.id) + '" aria-pressed="' + all + '"><span class="tick">' + I.check + '</span><span class="fi">' + I.folders + '</span><span class="ft">All ' + esc(cur.title) + '</span><span class="fc">' + qn(sum(list)) + '</span></button>' : '';
      html = '<div class="folders big" role="group" aria-label="Topics">' + allBtn +
        list.map((t, i) => (t.tag && (i === 0 || !list[i - 1].tag) ? '</div><div class="syshead">From ' + esc(t.tag) + '</div><div class="folders big" role="group">' : '') + '<div class="fwrap' + (t.includes ? ' hasinfo' : '') + '"><button class="folder" data-a="topic" data-id="' + esc(t.id) + '" aria-pressed="' + sel.has(t.id) + '"><span class="tick">' + I.check + '</span><span class="ft">' + esc(t.title) + '</span><span class="fc">' + qn(counts[t.id]) + '</span></button>' + (t.includes ? '<button class="tinfo" data-a="tinfo" data-id="' + esc(t.id) + '" aria-label="What\'s included in ' + esc(t.title) + '?">i</button>' : '') + '</div>').join('') + '</div>' + (r.view === 'setup' ? '' : sheetHtml());
      head = cur ? crumbs(trail(r, 'sys')) + '<h1>' + esc(cur.title) + '</h1>' : crumbs(trail(r, 'topics')) + courseHead(r);
      lead = (cur ? '' : about + ' ') + 'Pick one or more topics.';
    }
    const dock = '<div class="dock"><div class="in"><div class="info">' + '<b>' + sel.size + ' topic' + (sel.size === 1 ? '' : 's') + '</b> · ' + qn(n) + '</div><button class="btn primary" data-a="continue">Continue</button></div></div>';
    // the bar appears once something is picked, and takes the place of the main tabs
    const pendingHtml = pendingTopics.length ? '<h2>Other semester topics</h2><div class="folders big">' +
      pendingTopics.map(t => '<div class="folder" aria-disabled="true"><span class="ft">' + esc(t.title) + '</span><span class="fc">Questions coming soon</span></div>').join('') + '</div>' : '';
    return wrap(head + '<p class="lead">' + lead + '</p>' + html + pendingHtml) + (!sel.size || r.view === 'setup' ? '' : dock);
  }

  /* ---------- view: setup (a short sheet over the topic list) ---------- */
  function countOptions(n) { return [10, 20, 50].filter(v => v < n); }
  function viewSetup(r) {
    const d = currentData(), sel = getSel(r).filter(id => d.topics.some(t => t.id === id));
    if (!sel.length) { setTimeout(() => swap(baseHash(r, r.sys ? 'sys' : 'topics')), 0); return ''; }
    return '<div inert>' + viewTopics(r) + '</div>' + (S.sheet ? sheetHtml() : setupSheet(r, d, sel));
  }
  function setupSheet(r, d, sel) {
    const n = pool(d, r.coll, sel).length, st = getSetup();
    if (typeof st.count === 'number' && st.count >= n) st.count = 'all';
    const systems = [...new Set(sel.map(id => d.topics.find(t => t.id === id).sysTitle))];
    const chip = (act, val, label, on) => '<button class="chip" data-a="' + act + '" data-v="' + val + '" aria-pressed="' + on + '">' + label + '</button>';
    const count = (val, label) => chip('count', val, label, String(st.count) === String(val));
    const timer = (val, label) => chip('timer', val, label, st.timer === val);
    const seg = (val, label) => '<button data-a="markOn" data-v="' + val + '" aria-pressed="' + (st.markOn === val) + '">' + label + '</button>';
    const sw = (key, label, note, extra) => '<div class="swrow"><label><span><b>' + label + '</b><small>' + note + '</small></span><input type="checkbox" role="switch" data-a="' + key + '"' + (st[key] ? ' checked' : '') + '></label>' + (extra || '') + '</div>';
    const summary = [st.timer === 'off' ? 'No timer' : st.timer === 'auto' ? '1 min per question' : 'Custom timer', st.markOn === 'tap' ? 'Mark on tap' : 'Check answer', st.xpo ? 'Agent DMC on' : 'Agent DMC off'].concat(st.shuffle ? [] : 'In order', st.hideOpts ? 'Options hidden' : []).join(' · ');
    return '<div class="overlay flush" data-a="closesheet"><div class="sheet setupsheet" role="dialog" aria-modal="true" aria-labelledby="sh-t" data-stop="1">' +
      '<div class="sshead"><div><h3 id="sh-t" tabindex="-1">' + esc(topicLabel(d, sel, r.coll)) + '</h3><p>' + COLL[r.coll] + ' · ' + esc(systems.length > 2 ? systems.length + ' systems' : systems.join(' + ')) + '</p></div><button class="iconbtn" data-a="closesheet" aria-label="Close">' + I.x + '</button></div>' +
      '<p class="avail"><b>' + n + '</b> question' + (n === 1 ? '' : 's') + ' available</p>' +
      '<div class="field"><span class="lbl" id="ss-n">How many?</span><div class="chips" role="group" aria-labelledby="ss-n">' + count('all', 'All ' + n) + countOptions(n).map(v => count(v, v)).join('') + count('custom', 'Custom') + '</div>' +
      (st.count === 'custom' ? '<div class="inline"><label for="custom" class="sr">Number of questions</label><input id="custom" class="num" type="number" inputmode="numeric" min="1" max="' + n + '" step="1" value="' + esc(st.custom) + '" placeholder="' + Math.min(15, n) + '"><span class="empty">of ' + n + '</span></div>' : '') +
      (S.inlineErr ? '<p class="err" role="alert">' + esc(S.inlineErr) + '</p>' : '') + '</div>' +
      '<button class="moreopts" data-a="moreopts" aria-expanded="' + !!S.moreOpts + '"><span><b>More options</b><small>' + esc(summary) + '</small></span>' + I.chev + '</button>' +
      (S.moreOpts ? '<div class="morebody">' +
        '<div class="field"><span class="lbl">Timer</span><div class="chips">' + timer('off', 'Off') + timer('auto', '1 min per question') + timer('custom', 'Custom') + '</div>' +
        (st.timer === 'custom' ? '<div class="inline"><label for="tmin" class="sr">Minutes</label><input id="tmin" class="num" type="number" inputmode="numeric" min="1" max="300" step="1" value="' + esc(st.timerMin) + '"><span class="empty">minutes</span></div>' : '') + '</div>' +
        '<div class="field"><span class="lbl">Single-answer questions</span><div class="seg">' + seg('tap', 'Mark on tap') + seg('check', 'Check answer') + '</div><p class="dmcsub">For sets of statements, finish the set and tap Check answer.</p></div>' +
        sw('shuffle', 'Shuffle questions', 'Mix the order each time') +
        sw('hideOpts', 'Hide options initially', 'Recall the answer before you see the choices') +
        sw('xpo', 'Agent DMC', 'Comments, streaks and a verdict', '<button class="tinfo inl" data-a="dmcinfo" aria-label="What does Agent DMC do?">i</button>') + '</div>' : '') +
      '<div class="ssgo"><button class="btn primary" data-a="start">Start practice</button></div></div></div>';
  }
  function closeSetup() { const r = S.route; nav.back(baseHash(r, r.sys ? 'sys' : 'topics')); }

  /* ---------- building an attempt ---------- */
  function buildAttempt(r, qids, st, label, slot) {
    const d = currentData(), c = courseObj(r);
    const order = {};
    qids.forEach(id => { const q = d.byId[id]; const keys = q.opts.map(o => o.k); order[id] = q.lock ? keys : shuffle(keys); });
    const limit = st.timer === 'auto' ? qids.length * 60 : st.timer === 'custom' ? Math.max(1, parseInt(st.timerMin, 10) || 30) * 60 : null;
    return {
      slot: slot || undefined, courseKey: courseKeyOf(r), courseTitle: c.title, route: { year: r.year, sem: r.sem || null, course: r.course, courseSem: r.courseSem || null, coll: r.coll },
      coll: r.coll, label, settings: { marking: 'go', checkSets: true, markOn: st.markOn, xpo: !!st.xpo, timer: st.timer, hideOpts: !!st.hideOpts },
      qids, order, ans: {}, marked: {}, flags: {}, idx: 0, elapsed: 0, limit, warned: false, timeUp: false,
      logged: {}, streak: 0, best: 0, wrongRun: 0, markCount: 0, lastComment: -9, used: [], seen: {}, finished: false, started: Date.now()
    };
  }
  function topicLabel(d, ids, coll) {
    const titles = ids.map(id => (d.topics.find(t => t.id === id) || {}).title).filter(Boolean);
    const total = new Set(d[coll].map(q => q.topic)).size;
    if (ids.length >= total) return 'All topics';
    return titles.length <= 2 ? titles.join(' + ') : titles[0] + ' + ' + (titles.length - 1) + ' more';
  }
  function startFromSetup() {
    const r = S.route, d = currentData(), sel = getSel(r), st = getSetup();
    const p = pool(d, r.coll, sel); const n = p.length;
    let want = st.count === 'all' ? n : st.count === 'custom' ? parseInt(st.custom, 10) : st.count;
    if (st.count === 'custom' && (!Number.isInteger(want) || want < 1 || want > n)) { S.inlineErr = 'Enter a number from 1 to ' + n + '.'; render(); const el = document.getElementById('custom'); if (el) el.focus(); return; }
    if (st.timer === 'custom') { const m = parseInt(st.timerMin, 10); if (!Number.isInteger(m) || m < 1 || m > 300) { S.inlineErr = ''; toast('Enter timer minutes from 1 to 300'); return; } }
    const ids = p.map(q => q.id), qids = (st.shuffle === false ? ids : shuffle(ids)).slice(0, want);
    const saved = store.get(saveKey(courseKeyOf(r)), null);
    if (saved && !saved.finished) {
      S.sheet = { kind: 'replace', qids, label: topicLabel(d, sel, r.coll) }; render(); return;
    }
    const label = topicLabel(d, sel, r.coll);
    putSel(r, []);
    beginAttempt(buildAttempt(r, qids, st, label));
  }
  function resumeSaved(key) {
    const a = store.get(saveKey(key), null); if (!a) { render(); return; }
    const year = yearById(a.route.year), sem = a.route.sem ? year.semesters.find(s => s.id === a.route.sem) : null;
    const oldBioQuiz = a.route.course === 'biochemistry' && !a.route.courseSem;
    // Older mixed Biochemistry quizzes remain resumable using the unchanged archive files.
    const course = oldBioQuiz ? { title: 'Biochemistry', systems: [{
      id: 'biochem', title: 'Metabolism, genetics and immunology',
      topics: 'data/biochem/topics.json', past: ['data/biochem/past-questions.json'],
      curated: ['data/biochem/biochem-curated.json']
    }] } : courseObj(a.route);
    loadCourse(a.courseKey, course).then(() => { a.qids = a.qids.filter(id => S.cache[a.courseKey].byId[id]); S.route = Object.assign({ view: 'setup' }, a.route); S.attempt = a; S.sheet = null; openQuiz(); }).catch(() => toast('Saved quiz could not load'));
  }
  function openQuiz() { go('#/quiz', { replace: /\/setup$|^#\/(results|review)$/.test(nav.entry().h) }); } // the quiz takes the place of its setup
  function beginAttempt(a) { S.attempt = a; persistAttempt(); openQuiz(); }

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
    const answered = ans ? 1 : 0, got = ans && ans === q.ans ? 1 : 0;
    return { total: 1, got, answered, correct: !!got, wrongMarks: answered - got, missing: 1 - answered };
  }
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
  function partOk(p, given) {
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
  // One box per part. After checking, each part shows the right answer and its working.
  function typedHtml(q, ans, marked) {
    return '<div class="typed">' + q.parts.map((p, i) => {
      const v = (ans && ans[i]) || '', ok = marked && partOk(p, v), id = 'tp-' + i, hint = dpHint(p);
      return '<div class="tpart' + (marked ? ok ? ' ok' : ' no' : '') + '"><label for="' + id + '">' + esc(p.label || 'Your answer') + (hint ? ' <small>' + hint + '</small>' : '') + '</label>' +
        '<input id="' + id + '" class="tin" data-part="' + i + '" type="text"' + (p.kind === 'number' ? ' inputmode="decimal"' : '') + ' enterkeyhint="done" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="80" value="' + esc(v) + '"' + (marked ? ' disabled' : '') + '>' +
        (marked ? '<p class="tres">' + (ok ? 'Correct' : v ? 'Not quite' : 'Left blank') + '. Answer: <b>' + esc(p.answer) + (p.pct ? '%' : '') + '</b></p>' + (p.whyHtml ? '<div class="working">' + p.whyHtml + '</div>' : '') : '') + '</div>';
    }).join('') + '</div>';
  }
  function displayMap(a, q) { const map = {}; (a.order[q.id] || q.opts.map(o => o.k)).forEach((k, i) => { map[k] = LET[i]; }); return map; }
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
  function explainSBA(a, q, ans, openOthers) {
    const map = displayMap(a, q), order = a.order[q.id] || q.opts.map(o => o.k);
    let h = '<p class="ans">Answer: ' + map[q.ans] + '</p>';
    if (ans && ans !== q.ans && q.notes[ans]) h += '<span class="k">Your pick · ' + map[ans] + '</span><p>' + nl(remapExp(q.notes[ans], map)) + '</p>';
    if (q.whyHtml) h += '<div class="working">' + q.whyHtml + '</div>';
    if (q.why) h += '<span class="k">Why ' + map[q.ans] + '</span><p>' + nl(remapExp(q.why, map)) + '</p>';
    const rest = order.filter(k => k !== q.ans && k !== ans && q.notes[k]);
    if (rest.length) {
      const groups = []; rest.forEach(k => { const t = q.notes[k]; const g = groups.find(x => x.t === t); if (g) g.ks.push(map[k]); else groups.push({ t, ks: [map[k]] }); });
      h += '<details' + (openOthers ? ' open' : '') + '><summary>Why not the others (' + rest.length + ')</summary><ul class="oth">' + groups.map(g => '<li><b>' + g.ks.join(', ') + '</b>' + esc(remapExp(g.t, map)) + '</li>').join('') + '</ul></details>';
    }
    if (q.origin) h += '<p class="origin">Source: ' + esc(q.origin) + '</p>';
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
  function viewQuiz() {
    const a = S.attempt, q = qOf(a.qids[a.idx]); const n = a.qids.length;
    const go_ = a.settings.marking === 'go', marked = !!a.marked[q.id];
    const map = displayMap(a, q), order = a.order[q.id] || q.opts.map(o => o.k);
    const byKey = {}; q.opts.forEach(o => { byKey[o.k] = o; });
    const ans = a.ans[q.id], hid = optionsHidden(a, q);
    const timer = a.limit ? '<span class="timer' + (a.limit - a.elapsed <= 60 ? ' low' : '') + '" id="timer" aria-live="off">' + fmtTime(a.limit - a.elapsed) + '</span>' : '';
    const top = '<div class="qtop"><div class="qbar"><button class="iconbtn" data-a="exit" aria-label="Exit quiz">' + I.x + '</button><div class="pos">' + (a.idx + 1) + ' of ' + n + '</div>' + timer +
      '<button class="iconbtn" data-a="sound" aria-pressed="' + SND.on() + '" aria-label="' + (SND.on() ? 'Turn sound off' : 'Turn sound on') + '">' + (SND.on() ? I.soundOn : I.soundOff) + '</button><button class="iconbtn" data-a="navigator" aria-label="Question navigator">' + I.grid + '</button><button class="iconbtn flagbtn" data-a="flag" aria-pressed="' + !!a.flags[q.id] + '" aria-label="' + (a.flags[q.id] ? 'Remove flag' : 'Flag for review') + '">' + I.star + '</button></div>' +
      '<div class="progress" aria-hidden="true"><div style="width:' + Math.round((a.idx + 1) / n * 100) + '%"></div></div></div>';
    const topic = (dataForAttempt(a).topics.find(t => t.id === q.topic) || {}).short || '';
    let body = '';
    if (q.type === 'tf') {
      body = '<div role="list">' + order.map(k => {
        const o = byKey[k], v = ans && ans[k], showMark = go_ && (marked || (marksOnTap(a, q) && v));
        const cls = showMark ? (v === q.tf[k] ? ' ok' : ' no') : '';
        const sym = showMark ? (v === q.tf[k] ? '<span class="tfmark" style="color:var(--good)">✓</span>' : '<span class="tfmark" style="color:var(--bad)">✗</span>') : '';
        const dis = showMark ? ' disabled' : '';
        const rightT = showMark && v !== q.tf[k] && q.tf[k] === 'T' ? ' right' : '', rightF = showMark && v !== q.tf[k] && q.tf[k] === 'F' ? ' right' : '';
        const why = showMark ? '<p class="tfwhy"><b>' + tfWord(q.tf[k]) + '.</b> ' + esc(remapExp(q.notes[k] || '', map)) + '</p>' : '';
        return '<div class="tfrow" role="listitem"><span class="st"><b>' + map[k] + '.</b>' + esc(o.t) + '</span>' + sym + '<span class="tfsw' + cls + '" role="group" aria-label="Statement ' + map[k] + '"><button class="' + rightT + '" data-a="tf" data-k="' + k + '" data-v="T" aria-pressed="' + (v === 'T') + '"' + dis + '>True</button><button class="' + rightF + '" data-a="tf" data-k="' + k + '" data-v="F" aria-pressed="' + (v === 'F') + '"' + dis + '>False</button></span>' + why + '</div>';
      }).join('') + '</div>';
    } else if (q.type === 'typed') {
      body = typedHtml(q, ans, go_ && marked);
    } else if (hid) {
      body = '<p class="recall">Recall the answer first, then show the options.</p>';
    } else {
      body = '<div class="opts" role="radiogroup" aria-label="Options">' + order.map(k => {
        const o = byKey[k]; let cls = '';
        if (go_ && marked) { if (k === q.ans) cls = ' ok'; else if (k === ans) cls = ' no'; }
        else if (ans === k) cls = ' sel';
        return '<button class="opt' + cls + '" data-a="pick" data-k="' + k + '" role="radio" aria-checked="' + (ans === k) + '"' + (go_ && marked ? ' disabled' : '') + '><span class="L">' + map[k] + '</span><span>' + optHtml(o) + '</span></button>';
      }).join('') + '</div>';
    }
    let fb = '';
    if (go_ && marked) {
      if (q.type === 'tf') { if (q.why) fb = '<div class="feedback" aria-live="polite"><span class="k" style="margin-top:0">Key point</span><p>' + nl(remapExp(q.why, map)) + '</p></div>'; }
      else if (q.type === 'typed') fb = q.origin ? '<p class="origin">Source: ' + esc(q.origin) + '</p>' : '';
      else fb = '<div class="feedback" aria-live="polite">' + explainSBA(a, q, ans, false) + '</div>';
    }
    const last = a.idx === n - 1;
    let primary;
    const checking = go_ && !marked && !marksOnTap(a, q), three = (checking || hid) && !last;
    if (hid) primary = '<button class="btn primary" data-a="reveal">Show options</button>' + (three ? '<button class="btn icon" data-a="next" aria-label="Next question" title="Next question">' + I.arrowR + '</button>' : '');
    else if (checking) primary = '<button class="btn primary" data-a="check">Check answer</button>' + (three ? '<button class="btn icon" data-a="next" aria-label="Next question" title="Next question">' + I.arrowR + '</button>' : '');
    else primary = '<button class="btn primary" data-a="' + (last ? 'finish' : 'next') + '">' + (last ? (go_ ? 'Finish' : 'Submit') : 'Next <span class="bi">' + I.arrowR + '</span>') + '</button>';
    const kbd = '<p class="kbd" aria-hidden="true">' + (q.type === 'sba' ? '<kbd>A</kbd>–<kbd>' + LET[Math.max(0, q.opts.length - 1)] + '</kbd> choose · ' : q.type === 'typed' ? '' : '<kbd>T</kbd>/<kbd>F</kbd> mark next statement · ') + '<kbd>Enter</kbd> ' + (go_ ? 'check / next' : 'next') + ' · <kbd>←</kbd><kbd>→</kbd> move</p>';
    const nav = '<div class="qnav' + (three ? ' three' : '') + '"><button class="btn' + (three ? ' icon' : '') + '" data-a="prev"' + (a.idx === 0 ? ' aria-disabled="true"' : '') + ' aria-label="Previous question" title="Previous question">' + (three ? I.arrowL : '<span class="bi">' + I.arrowL + '</span> Previous') + '</button>' + primary + '</div>' + (S.inlineErr ? '<p class="inline-err" role="alert">' + esc(S.inlineErr) + '</p>' : '') + kbd;
    const streak = a.settings.xpo && a.streak >= 3 ? '<span class="streak" aria-live="polite">🔥 ' + a.streak + ' in a row</span>' : '';
    const banner = a.timeUp && go_ ? '<p class="banner">Time\'s up. You can keep going at your own pace.</p>' : '';
    return '<div class="wrap" id="main">' + top + banner + '<article class="qcard" id="qcard"><p class="qtag"><span>' + esc(topic) + (q.type === 'tf' ? ' · True or false' : '') + '</span>' + streak + '</p><p class="qstem">' + stemHtml(q) + '</p>' + figHtml(q) + body + fb + '</article>' + '<div class="qlinks">' + (go_ && marked ? passageLink(a, q) + cardLink(q) : '') + reportLink(q.id) + '</div>' + nav + '</div>' + sheetHtml();
  }

  /* ---------- question reports ---------- */
  const REPORT_REASONS = [['wrong', 'Wrong answer key'], ['explain', 'Explanation is wrong'], ['typo', 'Typo or wording'], ['unclear', 'Unclear or ambiguous'], ['image', 'Image problem'], ['other', 'Something else']];
  const reported = () => store.get('dq.reported', {});
  function reportLink(id) { return '<button class="reportlink" data-a="report" data-id="' + esc(id) + '"' + (reported()[id] ? ' aria-pressed="true"' : '') + '><span aria-hidden="true">🚩</span>' + (reported()[id] ? 'Reported. Thanks' : 'Report a problem with this question') + '</button>'; }
  // Single-answer questions in plain text can become flashcards. Pictures and maths would not survive as text.
  function cardLink(q) {
    if (q.type !== 'sba' || q.stemHtml || q.opts.some(o => o.html) || figHtml(q)) return '';
    const c = (store.get('dq.cards', null) || {}).cards || {}, on = Object.keys(c).some(k => c[k].q === q.id);
    return '<button class="reportlink" data-a="savecard" data-id="' + esc(q.id) + '"' + (on ? ' aria-pressed="true"' : '') + '><span aria-hidden="true">🗂️</span>' + (on ? 'Saved as flashcard' : 'Save as flashcard') + '</button>';
  }
  const passageLink = (a, q) => window.DQLearn && S.links && S.learn ? window.DQLearn.passage(a, q) : '';
  function saveCard(id) {
    const a = S.attempt, q = a && qOf(id, a); if (!q) return;
    loadCards().then(() => { const t = window.DQCards.saveQuestion(q, a.courseTitle); toast(t ? 'Saved to ' + t : 'Already in your flashcards'); render(); }, () => toast('Flashcards could not load. Check your connection.'));
  }
  // The reader leaves finished cards in dq.cardinbox; the app puts them in its decks.
  function cardInbox() { const box = store.get('dq.cardinbox', null); if (Array.isArray(box) && box.length) loadCards().then(() => window.DQCards.take(store.get('dq.cardinbox', []), true)).then(() => { if (S.route && S.route.view === 'home') route('stay'); }).catch(() => {}); }
  const loadCards = () => script('cards.js', () => window.DQCards);
  function cardsDue() { const c = (store.get('dq.cards', null) || {}).cards || {}, r = store.get('dq.cardrec', {}), t = dayOf(Date.now()); return Object.keys(c).filter(id => !r[id] || r[id].due <= t).length; }
  function reportCtx(id) {
    const a = S.attempt || (S.last && S.last.a), d = a ? dataForAttempt(a) : null, q = d && d.byId[id];
    const t = q && d.topics.find(x => x.id === q.topic);
    return { qid: id, course: a ? (a.courseTitle || '') : '', topic: t ? (t.sysTitle ? t.sysTitle + ' › ' : '') + t.title : '', stem: q ? q.stem.slice(0, 400) : '', collection: a && a.route ? a.route.coll || '' : '' };
  }
  async function sendReport() {
    const sh = S.sheet; if (!sh || sh.sending) return;
    const box = document.getElementById('rnote'); sh.note = box ? box.value.trim() : (sh.note || '');
    if (!sh.reason) { sh.err = 'Pick what\'s wrong first.'; render(); return; }
    const body = Object.assign(reportCtx(sh.id), { reason: (REPORT_REASONS.find(r => r[0] === sh.reason) || [])[1], note: sh.note, page: location.href, website: '' });
    sh.sending = true; sh.err = ''; render();
    try {
      const r = await fetch('/api/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!r.ok || !(await r.json()).ok) throw new Error(r.status === 503 ? 'Reporting isn\'t switched on yet. Please try again later.' : 'Couldn\'t send. Please try again.');
      const m = reported(); m[sh.id] = Date.now(); store.set('dq.reported', m);
      S.sheet = null; render(); toast('🕶️ Agent DMC: Report received. We\'re on it.');
    } catch (e) { sh.sending = false; sh.err = e && e.message && !/fetch/i.test(e.message) ? e.message : 'Couldn\'t send. Check your connection and try again.'; render(); }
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
    const a = S.attempt;
    const panel = (title, inner, cls) => '<div class="overlay flush" data-a="closesheet"><div class="sheet' + (cls ? ' ' + cls : '') + '" role="dialog" aria-modal="true" aria-labelledby="sh-t" data-stop="1"><div class="sshead"><h3 id="sh-t" tabindex="-1">' + title + '</h3><button class="iconbtn" data-a="closesheet" aria-label="Close">' + I.x + '</button></div>' + inner + '</div></div>';
    if (sh.kind === 'appearance') return panel('Appearance', lookFields());
    if (sh.kind === 'unfinished') { const list = unfinished(myYear()); return panel('Unfinished', list.length ? unfinishedRows(list) : '<p class="empty">Nothing is waiting for you.</p>'); }
    if (sh.kind === 'due') return panel('Review mistakes', '<div class="tiles">' + dueRows(dueCourses(myYear())) + '</div>');
    if (sh.kind === 'bell') {
      const b = bellNow();
      return panel('Notifications', (b.n ? '<div class="tiles">' + (b.cards ? '<button class="tile" data-a="go" data-k="#/flashcards/due/review">' + seal('cards', 'violet') + '<span class="txt"><b>Flashcards</b><small>' + plural(b.cards, 'card') + ' due today</small></span>' + I.chev + '</button>' : '') + dueRows(b.due) + '</div>' : '<p class="empty">Nothing new. Cards and questions due for review will show here.</p>') +
        '<p class="empty backsoon">Challenges, friend requests and league updates will come here when Arena opens.</p>');
    }
    if (sh.kind.indexOf('ln') === 0) return window.DQLearn ? window.DQLearn.sheet(sh, panel) : '';
    if (sh.kind.indexOf('st') === 0) return window.DQStudy ? window.DQStudy.sheet(sh, panel) : '';
    if (sh.kind === 'exit') {
      return '<div class="overlay" data-a="closesheet"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t" data-stop="1"><h3 id="sh-t">Leave this quiz?</h3><p>You\'re on question ' + (a.idx + 1) + ' of ' + a.qids.length + '.</p>' +
        '<label class="check"><input type="checkbox" id="keep" checked> Save my progress so I can continue later</label>' +
        '<div class="acts-col"><button class="btn primary" data-a="closesheet">Keep going</button><button class="btn" data-a="finishnow">Finish now and see results</button><button class="btn" data-a="leave">Leave</button></div></div></div>';
    }
    if (sh.kind === 'nav') {
      const go_ = a.settings.marking === 'go';
      const dots = a.qids.map((id, i) => {
        const q = qOf(id); let cls = 'dot';
        if (go_ && a.marked[id]) cls += grade(q, a.ans[id]).correct ? ' okd' : ' nod';
        else if (isAnswered(id, a)) cls += ' done';
        if (i === a.idx) cls += ' cur';
        return '<button class="' + cls + '" data-a="jump" data-i="' + i + '" aria-label="Question ' + (i + 1) + '">' + (i + 1) + (a.flags[id] ? '<span class="fl" aria-hidden="true"></span>' : '') + '</button>';
      }).join('');
      const legend = go_ ? '<span><i style="background:var(--good-bg);border:1px solid var(--good)"></i>Correct</span><span><i style="background:var(--bad-bg);border:1px solid var(--bad)"></i>Wrong</span>' : '<span><i style="background:var(--panel2);border:1px solid var(--edge2)"></i>Answered</span><span><i style="background:transparent;border:1px solid var(--edge2)"></i>Not yet</span>';
      return '<div class="overlay" data-a="closesheet"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t" data-stop="1"><h3 id="sh-t">Questions</h3><div class="grid">' + dots + '</div><p class="legend">' + legend + '<span><i style="background:var(--gold);border-radius:50%"></i>Flagged</span></p><div class="acts"><button class="btn" data-a="closesheet">Close</button></div></div></div>';
    }
    if (sh.kind === 'submit') {
      const missing = a.qids.map((id, i) => isAnswered(id, a) ? null : i).filter(i => i !== null);
      return '<div class="overlay" data-a="closesheet"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t" data-stop="1"><h3 id="sh-t">' + missing.length + ' question' + (missing.length === 1 ? '' : 's') + ' not finished</h3><p>Choose a number to go back to it, or finish now. Unanswered parts score zero.</p><div class="grid">' +
        missing.map(i => '<button class="dot" data-a="jump" data-i="' + i + '">' + (i + 1) + '</button>').join('') + '</div><div class="acts"><button class="btn" data-a="jump" data-i="' + missing[0] + '">Go to first</button><button class="btn primary" data-a="submitnow">' + (a.settings.marking === 'go' ? 'Finish anyway' : 'Submit anyway') + '</button></div></div></div>';
    }
    if (sh.kind === 'report') {
      const done = reported()[sh.id];
      const rs = REPORT_REASONS.map(([k, l]) => '<button class="chip" data-a="rreason" data-v="' + k + '" aria-pressed="' + (sh.reason === k) + '">' + l + '</button>').join('');
      return '<div class="overlay" data-a="closesheet"><div class="sheet report" role="dialog" aria-modal="true" aria-labelledby="sh-t" data-stop="1"><h3 id="sh-t">Report this question</h3>' +
        (done ? '<p>You already reported this question. Thanks, we\'re on it.</p><div class="acts"><button class="btn primary" data-a="closesheet">Close</button></div>' :
        '<p>What\'s wrong with it? We check every report.</p><div class="chips">' + rs + '</div>' +
        '<label for="rnote" class="sr">Details</label><textarea id="rnote" maxlength="500" rows="3" placeholder="Optional: tell us more, e.g. which option you think is right and why">' + esc(sh.note || '') + '</textarea>' +
        (sh.err ? '<p class="inline-err" role="alert">' + esc(sh.err) + '</p>' : '') +
        '<div class="acts"><button class="btn" data-a="closesheet">Cancel</button><button class="btn primary" data-a="rsend"' + (sh.sending ? ' aria-disabled="true"' : '') + '>' + (sh.sending ? 'Sending…' : 'Send report') + '</button></div>') + '</div></div>';
    }
    if (sh.kind === 'dmcinfo') {
      return '<div class="overlay" data-a="closesheet"><div class="sheet tinfo-sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t" data-stop="1"><h3 id="sh-t">🕶️ Agent DMC</h3><p>The mind behind the Q bank. He set the questions, he knows the answers, and he has jokes. When he\'s on, you get:</p><ul class="inc">' +
        ['Short comments at big moments, like streaks, halfway and the last question', 'A streak counter when you get 3 or more right in a row', 'His verdict and your longest streak on the results screen', 'Confetti when you score 80% or more'].map(x => '<li><span>' + x + '</span></li>').join('') +
        '</ul><p>Switch him off for a quiet quiz. Marking, explanations and the timer work the same either way.</p><div class="acts"><button class="btn primary" data-a="closesheet">Got it</button></div></div></div>';
    }
    if (sh.kind === 'tinfo') {
      const d = currentData(), t = d && d.topics.find(x => x.id === sh.id); if (!t || !t.includes) return '';
      const n = {}; d[S.route.coll].forEach(q => { if (q.topic === t.id) n[q.topic0] = (n[q.topic0] || 0) + 1; });
      return '<div class="overlay" data-a="closesheet"><div class="sheet tinfo-sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t" data-stop="1"><h3 id="sh-t">' + esc(t.title) + '</h3><p>What\'s included?</p><ul class="inc">' +
        t.includes.filter(m => n[m.id]).map(m => '<li><span>' + esc(m.title) + '</span><span class="n">' + (n[m.id] || 0) + '</span></li>').join('') +
        '</ul><div class="acts"><button class="btn primary" data-a="closesheet">Got it</button></div></div></div>';
    }
    if (sh.kind === 'replace') {
      return '<div class="overlay" data-a="closesheet"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t" data-stop="1"><h3 id="sh-t">Replace your saved quiz?</h3><p>You have an unfinished quiz in this course. Starting a new one will replace it.</p><div class="acts"><button class="btn" data-a="resume" data-k="' + esc(courseKeyOf(S.route)) + '">Resume saved</button><button class="btn primary" data-a="replacego">Start new</button></div></div></div>';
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
    const g = grade(q, a.ans[q.id]);
    noteMiss(a, q.id, g.correct); learn(a, [[q.id, g.correct]]);
    const fx = { kind: g.correct ? 'ok' : 'no', hard: g.correct && q.diff === 'hard', comment: null };
    if (g.correct) {
      a.streak++; a.best = Math.max(a.best, a.streak); a.wrongRun = 0;
      if (q.diff === 'hard' && Math.random() < .5) fx.comment = { group: 'hardCorrect' };
      if (a.streak === 3) fx.comment = fx.comment || { group: 'streak3', priority: true };
      else if (a.streak === 5) fx.comment = { group: 'streak5', priority: true };
      else if (a.streak >= 10 && a.streak % 5 === 0) fx.comment = { group: 'streak10', priority: true };
    } else {
      a.streak = 0; a.wrongRun++;
      if (q.diff === 'easy' && Math.random() < .5) fx.comment = { group: 'easyWrong' };
      else if (a.wrongRun >= 3 && a.wrongRun % 3 === 0) fx.comment = { group: 'wrongRun' };
    }
    S.fx = fx;
  }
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
    const a = S.attempt; const ni = a.idx + delta;
    if (ni < 0 || ni >= a.qids.length) return;
    a.idx = ni; S.inlineErr = ''; persistAttempt();
    navComment(); render(); window.scrollTo(0, 0);
  }
  function navComment() {
    const a = S.attempt, n = a.qids.length; if (n < 6) return;
    if (a.idx === Math.floor(n / 2) && !a.seen.halfway) { a.seen.halfway = 1; S.fx = { comment: { group: 'halfway' } }; }
    else if (a.idx === n - 1 && !a.seen.last) { a.seen.last = 1; S.fx = { comment: { group: 'lastQuestion' } }; }
  }
  function tryFinish() {
    const a = S.attempt;
    const missing = a.qids.some(id => !isAnswered(id, a) || (a.settings.marking === 'go' && !a.marked[id]));
    if (missing && a.qids.some(id => !isAnswered(id, a))) { S.sheet = { kind: 'submit' }; render(); return; }
    finish();
  }

  function runFx() {
    const fx = S.fx; S.fx = null; if (!fx) return;
    const a = S.attempt; if (!a) return;
    if (fx.kind === 'ok') SND.play(a.streak >= 3 && a.streak % 5 === 0 || a.streak === 3 ? 'streak' : 'ok');
    if (fx.kind === 'no') { SND.play('no'); focusExplanation(a); }
    if (!a.settings.xpo) return;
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
    if (fx.comment) maybeComment(fx.comment);
  }
  function focusExplanation(a) {
    const idx = a.idx; clearTimeout(S.scrollBackT); S.userScrolled = false;
    setTimeout(() => {
      if (!S.attempt || S.attempt.idx !== idx || S.route.view !== 'quiz') return;
      const card = document.getElementById('qcard'); if (!card) return;
      const t = card.querySelector('.tfrow .tfsw.no') ? card.querySelector('.tfsw.no').closest('.tfrow') : card.querySelector('.tpart.no .tres') ? card.querySelector('.tpart.no .tres') : card.querySelector('.feedback');
      if (!t) return;
      const r = t.getBoundingClientRect(); if (r.top > 70 && r.bottom < window.innerHeight - 90) return;
      S.autoScrolling = true; t.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
      setTimeout(() => { S.autoScrolling = false; S.userScrolled = false; }, 900);
      S.scrollBackT = setTimeout(() => {
        if (!S.attempt || S.attempt.idx !== idx || S.route.view !== 'quiz' || S.userScrolled || S.sheet) return;
        window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
      }, 25000);
    }, 650);
  }
  function maybeComment(c) {
    const a = S.attempt, nav = c.group === 'halfway' || c.group === 'lastQuestion';
    if (nav) { if (document.querySelector('.bubble')) return; }
    else { const gap = a.markCount - a.lastComment; if (!(gap >= 5 || (c.priority && gap >= 3))) return; }
    // JayTee teaches gross anatomy only, so his lines (and "gross class") stay in gross anatomy questions
    const cq = currentData() && currentData().byId[a.qids[a.idx]], gross = !!cq && cq.sys === 'gross';
    const lines = (S.comments[c.group] || []).filter(l => a.used.indexOf(l) < 0 && (gross || !/JayTee|gross class/i.test(l)));
    if (!lines.length) return;
    const line = pick(lines); a.used.push(line); if (!nav) a.lastComment = a.markCount; persistAttempt();
    clearTimeout(S.bubbleT); S.bubbleT = setTimeout(() => { if (S.route && S.route.view === 'quiz' && !S.sheet) bubble(line); }, nav ? 150 : 550);
  }
  function bubble(text) {
    document.querySelectorAll('.bubble').forEach(b => b.remove());
    const b = document.createElement('div'); b.className = 'bubble'; b.setAttribute('role', 'status');
    b.innerHTML = '<span class="bav" aria-hidden="true">🕶️</span><span class="bb"><b class="bn">Agent DMC</b><span class="bx">' + esc(text) + '</span></span>';
    document.body.appendChild(b); SND.play('pop');
    const still = reduceMotion();
    if (b.animate) b.animate([
      { opacity: 0, transform: still ? 'none' : 'translateY(26px)' },
      { opacity: 1, transform: 'translateY(0)', offset: .08 },
      { opacity: 1, transform: 'translateY(0)', offset: .88 },
      { opacity: 0, transform: still ? 'none' : 'translateY(-14px)' }
    ], { duration: 4000, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' });
    setTimeout(() => b.remove(), 4100);
  }
  function clearBubble() { clearTimeout(S.bubbleT); document.querySelectorAll('.bubble').forEach(b => b.remove()); }
  window.DQ_bubble = bubble; // handy for testing the comment animation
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
  function startTimer() {
    stopTimer(); const a = S.attempt; if (!a || a.finished) return;
    let lastTick = Date.now();
    S.timerId = setInterval(() => {
      const now = Date.now(); a.elapsed += (now - lastTick) / 1000; lastTick = now;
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
  function finish() {
    const a = S.attempt; stopTimer(); a.finished = true;
    const d = dataForAttempt(a);
    let got = 0, total = 0, wrong = 0, missing = 0, run = 0, best = 0; const topics = {}, marks = [];
    a.qids.forEach(id => {
      const q = d.byId[id], g = grade(q, a.ans[id]);
      got += g.got; total += g.total; wrong += g.wrongMarks; missing += g.missing;
      if (g.answered) marks.push([id, g.correct]);
      if (a.settings.marking === 'end' && g.answered) noteMiss(a, id, g.correct);
      if (g.correct) { run++; best = Math.max(best, run); } else run = 0;
      const t = topics[q.topic] || (topics[q.topic] = { got: 0, total: 0 }); t.got += g.got; t.total += g.total;
    });
    learn(a, marks); // counts exam answers, and answers from sessions saved before progress was recorded
    const pct = total ? Math.round(got / total * 100) : 0;
    const group = pct === 100 ? 'resultPerfect' : pct >= 80 ? 'resultHigh' : pct >= 50 ? 'resultMid' : 'resultLow';
    S.last = { a, got, total, wrong, missing, pct, best: Math.max(best, a.best), topics, msg: pick(S.comments[group] || ['Quiz complete']), celebrate: true };
    try { sessionStorage.setItem('dq.lastresult', JSON.stringify(Object.assign({}, S.last, { celebrate: false }))); } catch (e) { } // so the result survives a visit to the reader or a reload
    if (a.check) window.DQLearn.finished(a, got, total);
    const hk = 'dq.hist.' + a.courseKey, hist = store.get(hk, []);
    hist.unshift({ at: Date.now(), coll: a.coll, label: a.label, pct, got, total }); store.set(hk, hist.slice(0, 30));
    store.del(saveKey(slotOf(a))); S.attempt = null; S.sheet = null; S.reviewFilter = 'all';
    go('#/results', { replace: true });
  }
  async function lastResult() {
    let L = null; try { L = JSON.parse(sessionStorage.getItem('dq.lastresult')); } catch (e) { }
    if (!L || !L.a || !mineOnly(L.a.route)) return false;
    try { await loadCourseOnce(L.a.courseKey, courseObj(L.a.route)); } catch (e) { return false; }
    S.last = L; return true;
  }
  function backName(r) {
    const v = parseHash(nav.under() || '#/home').view; if (v === 'home') return 'Back';
    return v === 'topics' ? 'Topics' : v === 'course' ? r.coll === 'quiz' ? 'All quizzes' : 'Course' : 'Back';
  }
  function viewResults() {
    const L = S.last, a = L.a, d = dataForAttempt(a), r = a.route;
    if (a.check && window.DQLearn) return window.DQLearn.results(L);
    const xpo = a.settings.xpo;
    const tKeys = Object.keys(L.topics);
    const byTopic = tKeys.length > 1 ? '<h2>By topic</h2><div class="bytopic">' + tKeys.map(k => { const t = L.topics[k], p = Math.round(t.got / t.total * 100); return { k, p, t }; }).sort((x, y) => x.p - y.p).map(o => '<div class="bt"><span>' + esc((d.topics.find(t => t.id === o.k) || {}).title || o.k) + '</span><b>' + o.p + '%</b><div class="bar"><div style="width:' + o.p + '%"></div></div></div>').join('') + '</div>' : '';
    const metric = (lbl, val) => '<div class="metric"><span>' + lbl + '</span><b>' + val + '</b></div>';
    const base = Object.assign({}, r);
    return wrap(
      '<p class="lead" style="margin:0 0 4px">' + esc(a.courseTitle) + ' · ' + esc(COLL[a.coll]) + ' · ' + esc(a.label) + '</p><h1>Results</h1>' +
      '<div class="score"><span class="scorebrand" aria-hidden="true">DOM<i>i</i>NANCE</span><div class="ring" style="--p:' + L.pct + '"><div>' + L.pct + '%</div></div><div>' + (xpo ? '<div class="verdict">🕶️ Agent DMC\'s verdict</div>' : '') + '<div class="msg">' + (xpo ? esc(L.msg) : 'Quiz complete') + '</div><div class="s">' + L.got + ' of ' + L.total + ' marks · ' + a.qids.length + ' questions</div></div></div>' +
      '<div class="metrics">' + metric('Correct', L.got) + metric('Wrong', L.wrong) + metric('Unanswered', L.missing) + metric('Time', fmtTime(a.elapsed)) + (xpo ? metric('Longest streak', L.best) : '') + '</div>' +
      (L.wrong ? '<p class="empty backsoon">Questions you missed come back for review tomorrow.</p>' : '') + byTopic +
      '<div class="acts-col">' + (L.wrong + L.missing ? '<button class="btn primary" data-a="review" data-v="wrong">Review mistakes</button><button class="btn" data-a="review" data-v="all">Review all answers</button><button class="btn" data-a="retrywrong">Retry wrong ones</button>' : '<button class="btn primary" data-a="review" data-v="all">Review answers</button>') + '</div>' +
      '<div class="goto"><span>Go to</span><button class="btn small" data-a="back">' + backName(r) + '</button>' + (r.coll === 'review' ? '<a class="btn small" href="#/progress">My Progress</a>' : '') + '<a class="btn small" href="#/home">Home</a></div>');
  }
  function viewReview() {
    const L = S.last, a = L.a, d = dataForAttempt(a);
    const f = S.reviewFilter;
    const items = a.qids.map((id, i) => ({ i, q: d.byId[id], g: grade(d.byId[id], a.ans[id]), ans: a.ans[id], flag: !!a.flags[id] }))
      .filter(x => f === 'all' || (f === 'wrong' && !x.g.correct) || (f === 'flagged' && x.flag));
    const fbtn = (k, l) => '<button class="chip" data-a="rfilter" data-v="' + k + '" aria-pressed="' + (f === k) + '">' + l + '</button>';
    const list = items.map(x => {
      const q = x.q, map = displayMap(a, q), byKey = {}; q.opts.forEach(o => { byKey[o.k] = o; });
      const st = x.g.answered === 0 ? 'na' : x.g.correct ? 'ok' : 'no';
      let ansHtml;
      if (q.type === 'typed') ansHtml = typedHtml(q, x.ans, true).replace(/ id="tp-\d+"| for="tp-\d+"/g, '') + (q.origin ? '<p class="origin">Source: ' + esc(q.origin) + '</p>' : '');
      else if (q.type === 'tf') {
        ansHtml = (a.order[q.id] || q.opts.map(o => o.k)).map(k => { const v = x.ans && x.ans[k]; const right = v === q.tf[k]; return '<p class="a"><b>' + map[k] + '.</b> ' + esc(byKey[k].t) + ' — ' + (v ? '<span class="' + (right ? 'c' : 'y') + '">You: ' + tfWord(v) + '</span>' : '<span class="y">Not answered</span>') + (right ? '' : ' · <span class="c">Answer: ' + tfWord(q.tf[k]) + '</span>') + '</p><p class="tfwhy">' + esc(remapExp(q.notes[k] || '', map)) + '</p>'; }).join('') + (q.why ? '<div class="feedback"><span class="k" style="margin-top:0">Key point</span><p>' + nl(remapExp(q.why, map)) + '</p></div>' : '');
      } else {
        ansHtml = '<p class="a">You: ' + (x.ans ? '<span class="' + (x.g.correct ? 'c' : 'y') + '">' + map[x.ans] + '. ' + optHtml(byKey[x.ans]) + '</span>' : '<span class="y">Not answered</span>') + '</p>' + '<div class="feedback">' + explainSBA(a, q, x.ans, false) + '</div>';
      }
      return '<article class="rv ' + st + '"><p class="q">' + (x.i + 1) + '. ' + stemHtml(q) + (x.flag ? ' ★' : '') + '</p>' + figHtml(q, true) + ansHtml + '<div class="qlinks">' + passageLink(a, q) + reportLink(q.id) + '</div></article>';
    }).join('');
    return wrap('<nav class="crumbs"><a class="back" data-a="back" href="#/results" aria-label="Back to results">' + I.back + '</a><a href="#/results">Results</a><span class="sep">›</span><span class="here">Review</span></nav><h1>Review answers</h1>' +
      '<div class="filters">' + fbtn('all', 'All ' + a.qids.length) + fbtn('wrong', 'Wrong') + fbtn('flagged', 'Flagged') + '</div>' +
      (items.length ? '<div class="review">' + list + '</div>' : '<p class="empty">' + (f === 'wrong' ? 'Nothing wrong. Clean sheet!' : 'You didn\'t flag any questions.') + '</p>') +
      '<div class="acts-col"><button class="btn" data-a="retrywrong">Retry wrong ones</button><a class="btn" href="#/results">Back to results</a></div>') + sheetHtml();
  }
  function retryWrong() {
    const L = S.last, a = L.a, d = dataForAttempt(a);
    const ids = a.qids.filter(id => !facultyHolds.has(id) && !grade(d.byId[id], a.ans[id]).correct);
    if (!ids.length) { toast('No eligible questions to retry.'); return; }
    const r = Object.assign({}, a.route); S.route = Object.assign({ view: 'setup' }, r);
    const st = Object.assign(getSetup(), { marking: 'go', markOn: a.settings.markOn, xpo: a.settings.xpo, timer: a.settings.timer === 'off' || a.slot ? 'off' : 'auto' });
    beginAttempt(buildAttempt(r, shuffle(ids), st, (/^Retry: /.test(a.label) ? '' : 'Retry: ') + a.label, a.slot && a.courseKey + (r.coll === 'review' ? '~review' : '~mistakes')));
  }

  /* ---------- render ---------- */
  function render() {
    const r = S.route || { view: 'home' };
    let html = '';
    switch (r.view) {
      case 'home': html = viewHome(r); break;
      case 'qbank': html = viewQBank(r); break;
      case 'study': html = window.DQStudy.view(r) + sheetHtml(); break;
      case 'profile': html = viewProfile(r); break;
      case 'settings': html = viewSettings(r); break;
      case 'other': html = viewOther(r); break;
      case 'topic': html = viewTopic(r); break;
      case 'progress': html = viewProgress(r); break;
      case 'flashcards': html = window.DQCards.view(r); break;
      case 'arena': html = viewArena(); break;
      case 'courseSemesters': html = viewCourseSemesters(r); break;
      case 'course': html = viewCourse(r); break;
      case 'topics': html = viewTopics(r); break;
      case 'setup': html = viewSetup(r); break;
      case 'check': html = window.DQLearn.viewCheck(r) + sheetHtml(); break;
      case 'summary': html = window.DQLearn.viewSummary(r); break;
      case 'revise': html = window.DQLearn.viewRevise(r); break;
      case 'quiz': html = viewQuiz(); break;
      case 'results': html = viewResults(); break;
      case 'review': html = viewReview(); break;
      case 'sc': html = S.scHtml || ''; break;
      default: html = viewHome(r);
    }
    const tab = navTab(r), old = document.querySelector('.sheet'), title = x => { const h = x && x.querySelector('h3'); return h ? h.textContent : ''; };
    // redrawing an open sheet keeps its scroll place and the control in use
    const keep = old && { title: title(old), top: old.scrollTop, a: old.contains(document.activeElement) ? document.activeElement.dataset : null };
    if (S.sheet && html.indexOf('class="overlay') < 0) html += sheetHtml(); // settings open from any page
    html += navHtml(tab); document.body.toggleAttribute('data-nav', !!tab);
    document.body.dataset.view = r.view;
    const vk = r.view + (r.view === 'quiz' && S.attempt ? ':' + S.attempt.idx : '') + (r.view !== 'quiz' ? location.hash : '');
    $app.innerHTML = html; nav.lit();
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
    if (S.sheet) clearBubbles();
    if (r.view === 'sc' && window.DQSC) window.DQSC.after(r);
    if (r.view === 'summary' || r.view === 'revise') window.DQLearn.drawn(r);
    if (r.view === 'quiz') { runFx(); prefetchFigs(S.attempt); }
    if (r.view === 'results' && S.last && S.last.celebrate) {
      S.last.celebrate = false; if (S.last.pct >= 50) SND.play('finish');
      if (S.last.a.settings.xpo) { if (S.last.pct === 100) confetti(70); else if (S.last.pct >= 80) confetti(40); }
    }
    const sheet = document.querySelector('.sheet');
    if (sheet) {
      const same = keep && keep.title === title(sheet);
      if (same) { sheet.classList.add('still'); sheet.scrollTop = keep.top; }
      const again = same && keep.a && keep.a.a && [...sheet.querySelectorAll('[data-a]')].find(x => x.dataset.a === keep.a.a && x.dataset.v === keep.a.v && x.dataset.id === keep.a.id);
      const f = again || sheet.querySelector('h3[tabindex],input,button.primary,button'); if (f) f.focus({ preventScroll: same });
    }
  }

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
    const b = e.target.dataset && e.target.dataset.sysbox; if (!b || e.target.closest('[inert]')) return;
    const ui = nav.ui(); if (ui.q) return; // a search opens every section it finds something in
    ui.open = (ui.open || []).filter(x => x !== b).concat(e.target.open ? b : []);
  }, true);
  // Links inside the app go through nav.js, so Back always knows the way.
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href]'); if (!a || a.target) return;
    if (a.dataset.read != null || a.matches('.gl-learn')) { nav.leaving(); return; }
    const h = a.getAttribute('href'); if (h[0] !== '#' || h[1] !== '/' || !S.catalog) return;
    if (a.dataset.a && !a.dataset.tab) return; // has its own action below
    e.preventDefault(); if (a.dataset.tab) nav.tap(a.dataset.tab); else go(h);
  });
  let lpT = 0, lpFired = false;
  document.addEventListener('pointerdown', e => {
    const w = e.target.closest('.fwrap.hasinfo'); clearTimeout(lpT); lpFired = false; if (!w || e.target.closest('.tinfo')) return;
    const id = w.querySelector('.tinfo').dataset.id;
    lpT = setTimeout(() => { lpFired = true; S.sheet = { kind: 'tinfo', id }; render(); }, 550);
  });
  ['pointerup', 'pointercancel', 'pointermove', 'scroll'].forEach(ev => document.addEventListener(ev, e => { if (ev !== 'pointermove' || Math.abs(e.movementX) + Math.abs(e.movementY) > 6) clearTimeout(lpT); }, true));
  document.addEventListener('contextmenu', e => { if (e.target.closest('.fwrap.hasinfo')) e.preventDefault(); });
  document.addEventListener('click', e => {
    if (lpFired) { lpFired = false; e.preventDefault(); return; }
    const el = e.target.closest('[data-a]'); if (!el) return;
    const act = el.dataset.a;
    if (act === 'closesheet' && el.classList.contains('overlay') && e.target !== el) return; // click inside sheet
    const r = S.route;
    switch (act) {
      case 'back': e.preventDefault(); nav.back(el.getAttribute('href')); break;
      case 'swapto': e.preventDefault(); if (!el.hasAttribute('aria-current')) go(el.getAttribute('href'), { replace: true }); break;
      case 'go': go(el.dataset.k); break;
      case 'read': nav.leaving(); location.href = el.dataset.k; break;
      case 'scgo': go('#/sc/run'); break;
      case 'sheet': if (el.dataset.v === 'bell') store.set('dq.bell', bellNow().mark); nav.sheet({ kind: el.dataset.v }); break;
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
      case 'setmode': setTheme(el.dataset.v); render(); break;
      case 'setlook': setLook(el.dataset.k, el.dataset.v); render(); break;
      case 'setmotion': setLook('motion', el.checked ? 'reduce' : ''); break;
      case 'setsound': SND.set(el.checked); if (el.checked) { SND.unlock(); SND.play('ok'); } break;
      case 'resetlook': setTheme('system'); Object.keys(LOOK).forEach(k => setLook(k, '')); SND.set(true); render(); toast('Defaults restored. Your progress is unchanged.'); break;
      case 'quick': { // straight to the setup sheet for the suggested topic
        const q = QUICK[r.year], to = { year: r.year, sem: q.sem, course: q.course, coll: q.coll, sys: q.sys };
        putSel(to, [q.topic]); go(baseHash(to)); break;
      }
      case 'moreopts': S.moreOpts = !S.moreOpts; render(); break;
      case 'reveal': onReveal(); break;
      case 'resume': resumeSaved(el.dataset.k); break;
      case 'reviewdue': startReview(el.dataset.k, el.dataset.t || ''); break;
      case 'topiccards': { const mine = topicCards(ids0(currentData(), el.dataset.t)); loadCards().then(() => window.DQCards.openSet(mine.ids, mine.due > 0)).catch(() => toast('Flashcards could not load. Check your connection.')); break; }
      case 'topicgo': { const to = Object.assign({}, r, { coll: el.dataset.v, sys: undefined }); putSel(to, [r.topic]); go(baseHash(to)); break; }
      case 'qzstart': startQuizCourse(r, el.dataset.v); break;
      case 'discard': store.del(saveKey(el.dataset.k)); toast('Saved quiz discarded'); render(); break;
      case 'topic': case 'topicall': {
        const d = currentData(), counts = {}; d[r.coll].forEach(q => { counts[q.topic] = 1; });
        const ids = d.topics.filter(t => counts[t.id]).map(t => t.id);
        let sel = new Set(getSel(r).filter(id => counts[id]));
        if (act === 'topicall') { const scope = el.dataset.sys ? d.topics.filter(t => counts[t.id] && t.sys === el.dataset.sys).map(t => t.id) : ids; if (scope.every(id => sel.has(id))) scope.forEach(id => sel.delete(id)); else scope.forEach(id => sel.add(id)); }
        else { const id = el.dataset.id; sel.has(id) ? sel.delete(id) : sel.add(id); }
        putSel(r, ids.filter(id => sel.has(id))); render(); break;
      }
      case 'continue': if (!getSel(r).length) { toast('Pick at least one topic'); return; } go(baseHash(r, 'setup')); break;
      case 'count': { const st = getSetup(); const v = el.dataset.v; st.count = (v === 'all' || v === 'custom') ? v : parseInt(v, 10); S.inlineErr = ''; putSetup(st); render(); if (v === 'custom') { const c = document.getElementById('custom'); if (c) c.focus(); } break; }
      case 'markOn': case 'timer': { const st = getSetup(); st[act] = el.dataset.v; putSetup(st); render(); break; }
      case 'start': startFromSetup(); break;
      case 'replacego': { const sh = S.sheet; S.sheet = null; beginAttempt(buildAttempt(r, sh.qids, getSetup(), sh.label)); break; }
      case 'install': if (window.DQI) window.DQI.open(); break;
      case 'sound': { SND.set(!SND.on()); if (SND.on()) { SND.unlock(); SND.play('ok'); } render(); break; }
      case 'zoom': { const z = document.createElement('div'); z.className = 'zoom'; z.setAttribute('role', 'dialog'); z.setAttribute('aria-label', 'Image, tap to close'); z.innerHTML = '<img src="' + esc(el.dataset.src) + '" alt="">'; z.addEventListener('click', () => z.remove()); document.body.appendChild(z); break; }
      case 'pick': onPick(el.dataset.k); break;
      case 'tf': onTF(el.dataset.k, el.dataset.v); break;
      case 'check': onCheck(); break;
      case 'next': clearBubble(); move(1); break;
      case 'prev': clearBubble(); move(-1); break;
      case 'finish': tryFinish(); break;
      case 'finishnow': { // stop here: score only the questions you answered
        const a = S.attempt, done = a.qids.filter(id => isAnswered(id, a));
        if (!done.length) { S.sheet = null; render(); toast('Answer at least one question first'); break; }
        if (a.settings.marking !== 'end' || !a.slot) a.qids = done; // an exam still counts what was left blank
        S.sheet = null; finish(); break; }
      case 'submitnow': S.sheet = null; finish(); break;
      case 'flag': { const a = S.attempt, id = a.qids[a.idx]; a.flags[id] = !a.flags[id]; persistAttempt(); render(); break; }
      case 'navigator': S.sheet = { kind: 'nav' }; render(); break;
      case 'jump': { clearBubble(); const a = S.attempt; a.idx = parseInt(el.dataset.i, 10) || 0; S.sheet = null; S.inlineErr = ''; persistAttempt(); render(); window.scrollTo(0, 0); break; }
      case 'exit': S.sheet = { kind: 'exit' }; render(); break;
      case 'clearhist': if (confirm('Clear your recent scores?')) { store.keys('dq.hist.').filter(k => k.slice(8).split(/[./]/)[0] === r.year).forEach(k => store.del(k)); toast('Recent scores cleared'); render(); } break;
      case 'closesheet': closeTop(); break;
      case 'dmcinfo': S.sheet = { kind: 'dmcinfo' }; render(); { const b = document.querySelector('.sheet .btn'); if (b) b.focus(); } break;
      case 'tinfo': S.sheet = { kind: 'tinfo', id: el.dataset.id }; render(); { const b = document.querySelector('.sheet .btn'); if (b) b.focus(); } break;
      case 'report': S.sheet = { kind: 'report', id: el.dataset.id, reason: '', note: '' }; render(); break;
      case 'rreason': { const b = document.getElementById('rnote'); if (b) S.sheet.note = b.value; S.sheet.reason = el.dataset.v; S.sheet.err = ''; render(); break; }
      case 'rsend': sendReport(); break;
      case 'leave': {
        const a = S.attempt, keep = document.getElementById('keep');
        stopTimer();
        if (keep && keep.checked) { persistAttempt(); toast('Progress saved'); } else store.del(saveKey(slotOf(a)));
        S.attempt = null; S.sheet = null; nav.back(baseHash(a.route, a.coll === 'review' || a.coll === 'quiz' ? 'course' : 'topics')); break;
      }
      case 'review': S.reviewFilter = el.dataset.v || 'all'; go('#/review'); break;
      case 'rfilter': S.reviewFilter = el.dataset.v; render(); break;
      case 'retrywrong': retryWrong(); break;
      case 'savecard': saveCard(el.dataset.id); break;
      default: if (act.indexOf('fc') === 0 && window.DQCards) window.DQCards.click(act, el, e); else if (act.indexOf('sc') === 0 && window.DQSC) window.DQSC.click(act, el); else if (act.indexOf('ln') === 0 && window.DQLearn) window.DQLearn.click(act, el); else if (act.indexOf('st') === 0 && window.DQStudy) window.DQStudy.click(act, el);
    }
  });
  // Close whatever is on top. Sheets opened over a page are a step in the tab, so closing one is a step back.
  function closeTop() {
    const r = S.route, own = S.sheet && nav.entry().sheet !== S.sheet;
    if (own) { S.sheet = null; render(); } else if (S.sheet) nav.back(); else if (r.view === 'setup') closeSetup(); else if (r.view === 'topic') nav.back(baseHash(r, 'course'));
  }
  function saveName() { const el = document.getElementById('myname'); if (!el) return; const v = el.value.trim().replace(/\s+/g, ' ').slice(0, 24); if (v) store.set('dq.name', v); else store.del('dq.name'); }
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'myname') saveName();
    if (t.dataset && ['xpo', 'shuffle', 'hideOpts'].includes(t.dataset.a)) { const st = getSetup(); st[t.dataset.a] = t.checked; putSetup(st); render(); }
  });
  document.addEventListener('input', e => {
    const t = e.target, st = getSetup();
    if (t.id === 'cq') { nav.ui().q = t.value; document.getElementById('topics').innerHTML = topicList(S.route); return; }
    if (t.dataset.st != null && window.DQStudy) { window.DQStudy.input(t); return; }
    if (t.id === 'custom') { st.custom = t.value; S.inlineErr = ''; putSetup(st); const er = document.querySelector('.err'); if (er) er.remove(); }
    if (t.classList.contains('tin') && S.attempt) {
      const a = S.attempt, id = a.qids[a.idx]; if (a.marked[id]) return;
      a.ans[id] = Object.assign({}, a.ans[id], { [t.dataset.part]: t.value }); S.inlineErr = ''; persistAttempt();
    }
    if (t.id === 'tmin') { st.timerMin = t.value; putSetup(st); }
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
    if (e.key === 'Escape' && (S.sheet || (S.route && ['setup', 'topic'].includes(S.route.view)))) { closeTop(); return; }
    if (!S.route || S.route.view !== 'quiz' || S.sheet || !S.attempt) return;
    if (e.key === 'Enter' && !e.isComposing && e.target && e.target.classList.contains('tin')) { // next box, then check
      const all = [...document.querySelectorAll('.tin')], n = all[all.indexOf(e.target) + 1]; e.preventDefault();
      if (n) n.focus(); else onCheck();
      return;
    }
    if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
    const a = S.attempt, q = qOf(a.qids[a.idx]), key = e.key.toLowerCase();
    if (q.type === 'sba' && /^[a-h]$/.test(key)) { const order = a.order[q.id]; const i = key.charCodeAt(0) - 97; if (order[i]) { onPick(order[i]); e.preventDefault(); } }
    else if (q.type === 'tf' && (key === 't' || key === 'f')) { const order = a.order[q.id] || q.opts.map(o => o.k); const cur = a.ans[q.id] || {}; const k = order.find(x => !cur[x]); if (k) { onTF(k, key === 't' ? 'T' : 'F'); e.preventDefault(); } }
    else if (e.key === 'ArrowRight') { move(1); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { move(-1); e.preventDefault(); }
    else if (e.key === 'Enter') { const b = document.querySelector('.qnav .btn.primary'); if (b) { b.click(); e.preventDefault(); } }
  });
  let tx = null, ty = null;
  document.addEventListener('touchstart', e => { if (S.route && S.route.view === 'quiz' && !S.sheet && e.touches.length === 1) { tx = e.touches[0].clientX; ty = e.touches[0].clientY; } else tx = null; }, { passive: true });
  document.addEventListener('touchend', e => {
    if (tx == null || !S.attempt) return;
    const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty; tx = null;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 40) move(dx < 0 ? 1 : -1);
  }, { passive: true });
  window.addEventListener('scroll', () => { if (!S.autoScrolling) S.userScrolled = true; }, { passive: true });
  ['touchstart', 'wheel', 'keydown'].forEach(ev => window.addEventListener(ev, () => { if (!S.autoScrolling) S.userScrolled = true; }, { passive: true }));
  document.addEventListener('pointerdown', () => SND.unlock(), { once: true });
  /* ---------- steeplechase module (sc.js, loaded on first use) ---------- */
  const loadSC = () => script('sc.js', () => window.DQSC);
  async function scRefresh(first) {
    const r = S.route;
    if (first && !window.DQSC) $app.innerHTML = wrap('<div class="loading" role="status"><span class="spin" aria-hidden="true"></span>Loading Steeplechase…</div>');
    try { await loadSC(); S.scHtml = await window.DQSC.view(r); } catch (e) { $app.innerHTML = '<div class="wrap"><p class="banner">Steeplechase could not load. Check your connection and refresh.</p></div>'; return false; }
    if (S.scHtml == null) { nav.back('#/home'); return false; }
    if (S.route === r) render(); return true;
  }
  // a Steeplechase run, its results and a repeat of it take each other's place, so Back leaves them together
  const scGo = h => go(h, { replace: /^#\/sc\//.test(h) && /^#\/sc\//.test(nav.entry().h) });
  window.DQ = { courseKeyOf, courseObj, loadCourseOnce, resumeSaved, buildAttempt, beginAttempt, saveKey, getSetup, sheetHtml: () => sheetHtml(), loadTerms, sawTerm, terms: () => S.terms || {}, loadTools: () => script('tools.js', () => window.DOMMarks), esc, nl, wrap, topbar, crumbs, trail, baseHash, go: scGo, nav, seal, norm, plural, readHref, readingNow, mineOnly, routeFromKey, courseRootObj, loadCards, state: () => S, toast, store, I, emo, fmtTime, shuffle, snd: SND, confetti: (n, el) => confetti(n, el), getJSON: u => getJSON(u),
    dayOf, tabHead, tabArt: id => tabArt(id), wordsMatch: (answer, given) => partOk({ kind: 'text', answer }, given),
    route: () => S.route, render: () => (S.route && S.route.view === 'sc' ? scRefresh(false) : render()) };
  if ('serviceWorker' in navigator && location.protocol !== 'file:') window.addEventListener('load', () => {
    // when a new version takes over, reload once so the student is not left on old files
    // (straight away on menu pages; after the quiz or station, at the next page change)
    const hadSW = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadSW || S.reloading) return; S.reloading = true;
      const busy = () => S.route && (S.route.view === 'quiz' || (S.route.view === 'sc' && (S.route.scTop === 'run')));
      if (!busy()) location.reload(); else S.afterRoute = () => { if (!busy()) location.reload(); };
    });
    navigator.serviceWorker.register('./sw.js').then(reg => {
      reg.update().catch(() => {});
      setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
      // once the page has settled, let the worker fetch the rest of the bank for offline use
      const warm = () => !conserveData() && navigator.serviceWorker.ready.then(r => r.active && r.active.postMessage({ type: 'WARM' })).catch(() => {});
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
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; if (!snoozed) banner(); });
    window.addEventListener('appinstalled', () => { dismiss(); store.set('dq.installDismissed', true); render(); });
    // browsers that never offer the one-tap prompt (iPhone, in-app browsers, some Android browsers) get the banner with steps
    if (!snoozed && (isiOS || inApp || firefox || samsung || opera)) setTimeout(banner, 1500);
  }
  setupInstall();
  window.addEventListener('pagehide', persistAttempt);
  window.addEventListener('pageshow', cardInbox);
  // back from the reader: the page was kept alive, but what is unfinished has changed
  window.addEventListener('pageshow', e => { if (e.persisted && S.route && ['home', 'study', 'course', 'check'].includes(S.route.view)) route('stay'); });

  /* ---------- boot ---------- */
  // The opening screen leaves the moment the first page is drawn
  function splashOut() { const s = document.getElementById('splash'); if (s) { s.classList.add('out'); setTimeout(() => s.remove(), 260); } }
  applyTheme();
  if (osDark && osDark.addEventListener) osDark.addEventListener('change', () => { if (themeMode() === 'system') { applyTheme(); if (S.route && S.route.view !== 'sc') render(); } });
  // Agent DMC's lines are not needed to draw the first screen, so they load alongside without holding it up
  S.comments = {}; getJSON('data/comments.json').then(com => { S.comments = com; }, () => {});
  getJSON('data/catalog.json').then(cat => {
    S.catalog = cat; nav.start();
  }).then(splashOut).catch(() => { splashOut(); $app.innerHTML = '<div class="wrap"><p class="banner">The question bank could not load. Check your connection and refresh.</p></div>'; });
})();
