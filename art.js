/* DOMiNANCE artwork: one picture for each course and main tab, all in the style of the heart on Home.
   Every picture is a 180 x 180 drawing for a dark card. window.DQART.course(icon) and .tab(id) return SVG text, or '' when there is none. */
(() => {
  'use strict';
  // shared colours, so the pictures read as one set
  const DEFS = '<defs><linearGradient id="aa-cream" x2=".8" y2="1"><stop stop-color="#fffdf4"/><stop offset=".55" stop-color="#f1e2bf"/><stop offset="1" stop-color="#bf9f68"/></linearGradient>' +
    '<linearGradient id="aa-sky" x2=".6" y2="1"><stop stop-color="#d6f3ff"/><stop offset=".5" stop-color="#6ab8ff"/><stop offset="1" stop-color="#2c57d6"/></linearGradient>' +
    '<linearGradient id="aa-mint" x2=".5" y2="1"><stop stop-color="#c9ffe9"/><stop offset=".5" stop-color="#36d0a0"/><stop offset="1" stop-color="#067a63"/></linearGradient>' +
    '<linearGradient id="aa-rose" x2=".7" y2="1"><stop stop-color="#ffc4b5"/><stop offset=".5" stop-color="#f7626e"/><stop offset="1" stop-color="#a81f42"/></linearGradient>' +
    '<linearGradient id="aa-gold" x2=".6" y2="1"><stop stop-color="#fff0b8"/><stop offset=".5" stop-color="#f8c14a"/><stop offset="1" stop-color="#b06e0b"/></linearGradient>' +
    '<linearGradient id="aa-lilac" x2=".6" y2="1"><stop stop-color="#eee2ff"/><stop offset=".5" stop-color="#a98af4"/><stop offset="1" stop-color="#5a37bd"/></linearGradient>' +
    '<linearGradient id="aa-glass" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity=".08"/></linearGradient></defs>';
  const RING = '<circle cx="95" cy="90" r="77" stroke="#ffffff33" fill="none" stroke-dasharray="2 5"/><circle cx="95" cy="90" r="67" fill="#e0edff0a" stroke="#ffffff22"/>';
  const svg = (inner, ring) => '<svg class="art" viewBox="0 0 180 180" aria-hidden="true">' + DEFS + (ring === false ? '' : RING) + inner + '</svg>';
  const dot = (x, y, r, fill) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '"/>';
  const ball = (x, y, r, c) => dot(x, y, r, 'url(#aa-' + c + ')') + '<ellipse cx="' + (x - r * .32) + '" cy="' + (y - r * .38) + '" rx="' + r * .3 + '" ry="' + r * .2 + '" fill="#fff" opacity=".65" transform="rotate(-35 ' + (x - r * .32) + ' ' + (y - r * .38) + ')"/>';
  const GOLD = 'fill="none" stroke="#ffdb77" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';

  function helix() {
    let back = '', front = '', rungs = '';
    const X = t => Math.sin(t) * 25, pts = [];
    for (let i = 0; i <= 60; i++) { const t = i / 60 * Math.PI * 2.7; pts.push([95 + X(t), 95 - X(t), 22 + i * 2.27, Math.cos(t)]); }
    const line = k => pts.map((p, i) => (i ? 'L' : 'M') + p[k].toFixed(1) + ' ' + p[2].toFixed(1)).join('');
    pts.forEach((p, i) => { if (i % 5 === 2 && Math.abs(p[0] - p[1]) > 12) { const m = (p[0] + p[1]) / 2; rungs += '<path d="M' + p[0].toFixed(1) + ' ' + p[2].toFixed(1) + 'H' + m + '" stroke="#ffdb77"/><path d="M' + m + ' ' + p[2].toFixed(1) + 'H' + p[1].toFixed(1) + '" stroke="#8fe3ff"/>'; } });
    back = '<path d="' + line(1) + '" stroke="url(#aa-lilac)"/>'; front = '<path d="' + line(0) + '" stroke="url(#aa-rose)"/>';
    return '<g transform="rotate(24 95 90)" fill="none" stroke-linecap="round"><g stroke-width="4.5">' + rungs + '</g><g stroke-width="9">' + back + front + '</g></g>';
  }

  const COURSE = {
    // a femur with practical-exam pins
    bone: () => '<g transform="rotate(4 92 90)"><path transform="translate(21 17) scale(6)" d="M17 3a3 3 0 0 0-2.8 4L7 14.2A3 3 0 1 0 4.2 17 3 3 0 1 0 7 19.8 3 3 0 0 0 9.8 17L17 9.8A3 3 0 1 0 19.8 7 3 3 0 0 0 17 3z" fill="url(#aa-cream)" stroke="#8d6f3c" stroke-width=".18"/>' +
      '<path d="M113 58 63 108M120 46q-5-9 3-15M39 118q-6 8 3 12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".75"/><path d="m122 77-49 49" stroke="#a4803f" stroke-width="3" stroke-linecap="round" opacity=".35"/></g>' +
      '<path d="M129 46 158 26h14M96 88 130 122h30M46 128 24 108H6" ' + GOLD + '/>' + dot(129, 46, 4.5, '#ffdb77') + dot(96, 88, 4.5, '#ffdb77') + dot(46, 128, 4.5, '#ffdb77'),
    // conical flask
    flask: () => '<path d="M76 30h38M82 32v38l-38 66q-7 16 10 17h82q17-1 10-17l-38-66V32" fill="url(#aa-glass)" stroke="#e9f4ff" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/><path d="M61 108q17-9 34 0t34 0l16 28q5 12-7 13H53q-12-1-7-13z" fill="url(#aa-mint)"/>' +
      '<path d="M61 108q17-9 34 0t34 0" fill="none" stroke="#eafff7" stroke-width="2.5"/>' + dot(78, 128, 6, '#ffffff88') + dot(104, 135, 4, '#ffffff77') + dot(96, 118, 3, '#ffffffaa') + dot(92, 92, 4, '#c9ffe9aa') + dot(102, 76, 3, '#c9ffe988') + dot(94, 60, 2.5, '#c9ffe966') +
      '<path d="m146 34 13 7.5v15L146 64l-13-7.5v-15zM159 41.5l12-7M138 44v10" ' + GOLD + '/>',
    // a cell
    microscope: () => '<path d="M95 28c35-3 62 21 63 56s-20 68-60 69-68-22-67-62 28-60 64-63Z" fill="url(#aa-sky)" opacity=".32"/><path d="M95 28c35-3 62 21 63 56s-20 68-60 69-68-22-67-62 28-60 64-63Z" fill="none" stroke="#d6f3ff" stroke-width="4"/>' + ball(86, 88, 27, 'lilac') + dot(94, 94, 9, '#4a2aa5') +
      '<g transform="rotate(-28 132 74)"><rect x="112" y="63" width="40" height="21" rx="10.5" fill="url(#aa-rose)"/><path d="M118 74q4-9 8 0t8 0 8 0 6-4" fill="none" stroke="#ffe6df" stroke-width="2.5"/></g><g transform="rotate(35 70 132)"><rect x="56" y="123" width="32" height="17" rx="8.5" fill="url(#aa-rose)"/><path d="M61 132q3-7 6 0t6 0 6 0 5-3" fill="none" stroke="#ffe6df" stroke-width="2.2"/></g>' +
      '<path d="M113 114q14-8 24 1M110 123q15-8 27 1M112 132q11-6 20 0" ' + GOLD + '/>' + ball(56, 56, 6, 'mint') + ball(104, 48, 5, 'gold') + ball(47, 100, 4.5, 'gold'),
    dna: helix,
    // ball-and-stick molecule
    molecule: () => '<path d="M67 60 95 76 123 60M95 76v34M95 110 67 126M95 110l29 17M123 60V34M67 60 42 47" stroke="#dbe9ff" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M99 78v30" stroke="#dbe9ff" stroke-width="3" transform="translate(6)"/>' +
      ball(67, 60, 15, 'sky') + ball(123, 60, 15, 'rose') + ball(95, 78, 17, 'gold') + ball(95, 110, 17, 'gold') + ball(67, 128, 14, 'mint') + ball(125, 128, 14, 'lilac') + ball(123, 33, 9, 'cream') + ball(41, 46, 9, 'cream'),
    // normal curve over a histogram
    chart: () => '<g fill="url(#aa-sky)"><rect x="34" y="124" width="14" height="14" rx="3"/><rect x="52" y="108" width="14" height="30" rx="3"/><rect x="70" y="78" width="14" height="60" rx="3"/><rect x="88" y="56" width="14" height="82" rx="3"/><rect x="106" y="80" width="14" height="58" rx="3"/><rect x="124" y="110" width="14" height="28" rx="3"/><rect x="142" y="126" width="14" height="12" rx="3"/></g>' +
      '<path d="M22 134C62 132 68 44 95 44s33 88 73 90" fill="none" stroke="#ffdb77" stroke-width="4" stroke-linecap="round"/><path d="M22 142h146" stroke="#e9f4ff" stroke-width="3" stroke-linecap="round"/><path d="M95 30v112" stroke="#ffffff88" stroke-width="2" stroke-dasharray="3 5"/>' + ball(95, 44, 7, 'rose'),
    // a parabola on its axes
    math: () => '<path d="M40 60h110M40 86h110M40 138h110M58 32v122M126 32v122" stroke="#ffffff1f" stroke-width="1.5"/><path d="M32 112h124m-7-6 7 6-7 6M92 156V26m-6 7 6-7 6 7" fill="none" stroke="#e9f4ff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M48 34q44 206 88 0" fill="none" stroke="url(#aa-gold)" stroke-width="7" stroke-linecap="round"/>' +
      ball(69, 112, 8, 'rose') + ball(115, 112, 8, 'rose') + ball(92, 137, 7, 'mint'),
    // two people talking
    chat: () => '<path d="M46 40h66q16 0 16 16v28q0 16-16 16H74l-20 18v-18h-8q-16 0-16-16V56q0-16 16-16Z" fill="url(#aa-sky)"/><path d="M50 60h54M50 78h34" stroke="#fff" stroke-width="6" stroke-linecap="round"/>' +
      '<path d="M92 90h52q14 0 14 14v20q0 14-14 14h-4v16l-18-16H92q-14 0-14-14v-20q0-14 14-14Z" fill="url(#aa-gold)" stroke="#11265c" stroke-opacity=".45" stroke-width="4"/>' + dot(101, 114, 4.5, '#6b4100') + dot(118, 114, 4.5, '#6b4100') + dot(135, 114, 4.5, '#6b4100'),
    // a laptop
    computer: () => '<rect x="42" y="40" width="106" height="76" rx="9" fill="#0d1d47" stroke="#d6f3ff" stroke-width="5"/><path d="M26 122h138l-8 15q-3 5-9 5H43q-6 0-9-5z" fill="url(#aa-sky)"/><path d="M80 124h30" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/>' +
      '<path d="M56 58h22M56 72h12M56 86h26M56 100h16" stroke="#6ab8ff" stroke-width="5" stroke-linecap="round"/><path d="M88 58h30M78 72h40M92 86h20" stroke="#ffdb77" stroke-width="5" stroke-linecap="round"/><path d="M82 100h36" stroke="#36d0a0" stroke-width="5" stroke-linecap="round"/>',
  };

  const TAB = {
    // an open book with the study path rising out of it
    study: () => svg('<path d="M95 142Q62 122 24 130V72q38-8 71 12 33-20 71-12v58q-38-8-71 12Z" fill="url(#aa-sky)"/><path d="M95 134Q66 116 33 121V66q33-5 62 13z" fill="#fff"/><path d="M95 134q29-18 62-13V66q-33-5-62 13z" fill="#e3eeff"/>' +
      '<path d="M44 80q20-1 38 8M44 93q20-1 38 8M44 106q20-1 38 8M146 80q-20-1-38 8M146 93q-20-1-38 8" fill="none" stroke="#a9c1ee" stroke-width="3.5" stroke-linecap="round"/><path d="M95 80v54" stroke="#9db6e6" stroke-width="2"/>' +
      '<path d="M95 76C95 58 66 62 68 46s34-10 46-22" fill="none" stroke="#ffdb77" stroke-width="3" stroke-dasharray="1 7" stroke-linecap="round"/>' + ball(68, 47, 7, 'mint') + ball(95, 74, 6, 'rose') + '<path d="m122 8 4 9.5 10 .9-7.6 6.7 2.3 10L122 30l-8.7 5.1 2.3-10-7.6-6.7 10-.9z" fill="url(#aa-gold)"/>'),
    // a fan of cards
    flashcards: () => svg('<g stroke="#2a1764" stroke-opacity=".28" stroke-width="2"><rect x="58" y="42" width="66" height="92" rx="11" fill="url(#aa-lilac)" transform="rotate(-24 91 140)"/><rect x="58" y="42" width="66" height="92" rx="11" fill="url(#aa-sky)" transform="rotate(-5 91 140)"/><g transform="rotate(15 91 140)"><rect x="58" y="42" width="66" height="92" rx="11" fill="#fff"/>' +
      '<path d="M91 105s-19-11-19-25a10 10 0 0 1 19-5 10 10 0 0 1 19 5c0 14-19 25-19 25Z" fill="url(#aa-rose)" stroke="none"/><path d="M75 118h32" stroke="#c9b9f3" stroke-opacity="1" stroke-width="5" stroke-linecap="round"/></g></g><path d="M150 32v14m-7-7h14M28 60v10m-5-5h10" ' + GOLD + '/>' + ball(152, 132, 6, 'gold')),
    // a cup under the lights
    arena: () => svg('<path d="M20 0h38l40 150H64zM160 0h-38L82 150h34z" fill="url(#aa-glass)" opacity=".55"/><ellipse cx="90" cy="156" rx="66" ry="11" fill="#00000033"/><path d="M54 134h72v20H54z" fill="url(#aa-sky)"/><path d="M66 120h48v16H66z" fill="#d6e6ff"/>' +
      '<path d="M58 48H40q-2 32 26 34M122 48h18q2 32-26 34" fill="none" stroke="url(#aa-gold)" stroke-width="7" stroke-linecap="round"/><path d="M56 36h68v26q0 32-27 37v13h11v9H72v-9h11V99Q56 94 56 62Z" fill="url(#aa-gold)"/><path d="M66 44v18q0 14 8 22" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/><path d="m90 48 4 8.5 9 1-6.7 6.3 1.8 9.2-8.1-4.6-8.1 4.6 1.8-9.2-6.7-6.3 9-1z" fill="#fff" opacity=".9"/>' +
      '<path d="M90 143h.1" stroke="#fff" stroke-width="7" stroke-linecap="round"/>' + '<g fill="#ffdb77"><rect x="26" y="26" width="6" height="6" rx="1" transform="rotate(20 29 29)"/><rect x="146" y="20" width="6" height="6" rx="1" transform="rotate(50 149 23)"/><rect x="152" y="96" width="5" height="5" rx="1"/></g><g fill="#ff8a93"><rect x="18" y="92" width="5" height="5" rx="1" transform="rotate(30 20 94)"/><rect x="132" y="8" width="5" height="5" rx="1"/></g>', false),
  };
  window.DQART = { course: icon => COURSE[icon] ? svg(COURSE[icon]()) : '', tab: id => TAB[id] ? TAB[id]() : '' };
})();
