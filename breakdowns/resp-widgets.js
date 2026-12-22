/* DOMiNANCE Breakdowns — Respiratory widgets.
 * breathing-cycle (Respiratory Chapter 1): step through one quiet breath and watch the diaphragm, the lungs, the
 * airflow and the four pressures (atmospheric, alveolar, intrapleural, transpulmonary) change together.
 * A pneumothorax option shows what happens when the pleural seal is broken.
 * Values are schematic, in mmHg relative to atmospheric pressure (Guyton & Hall 14e, ch. 38; Ganong 26e, ch. 34). */
(() => {
  'use strict';
  const W = window.DOMWidgets;
  if (!W) return;
  const {svgOpen, keepDescription, nextId} = W.helpers;

  // pip = intrapleural, pa = alveolar, vol = mL above FRC, flow: +1 in, −1 out, 0 none (0.5 = slowing)
  const STEPS = [
    {dot: 'Rest', pip: -2.5, pa: 0, vol: 0, flow: 0,
      title: 'At rest, between breaths',
      text: 'The muscles are relaxed. The lung pulls inwards and the chest wall pulls outwards, so intrapleural pressure sits at −2.5 mmHg. Alveolar pressure equals atmospheric pressure (0), so no air moves.'},
    {dot: 'In', pip: -5, pa: -0.75, vol: 250, flow: 1,
      title: 'Mid-inspiration: air flows in fastest',
      text: 'The diaphragm contracts and descends; the chest enlarges. Intrapleural pressure falls, the lung is pulled open, and alveolar pressure drops just below atmospheric, by less than 1 mmHg. Air flows down this small gradient into the lung.'},
    {dot: 'Top', pip: -6, pa: 0, vol: 500, flow: 0,
      title: 'End of inspiration: flow stops',
      text: 'The lung has filled until alveolar pressure is back to 0, so the gradient is gone and flow stops, even though the diaphragm is still contracted. Intrapleural pressure is −6 mmHg, holding the lung open against its stronger recoil. About 500 mL has entered.'},
    {dot: 'Out', pip: -3.5, pa: 0.75, vol: 250, flow: -1,
      title: 'Mid-expiration: passive recoil',
      text: 'The diaphragm relaxes and rises. The stretched lung recoils, squeezing the alveolar gas so alveolar pressure rises just above atmospheric, by less than 1 mmHg. Air flows out with no muscle effort.'},
    {dot: 'End', pip: -2.5, pa: 0, vol: 0, flow: 0,
      title: 'Back at rest: ready for the next breath',
      text: 'Alveolar pressure is back to 0 and the lung is back at its resting volume (the functional residual capacity). Intrapleural pressure has returned to −2.5 mmHg.'}
  ];
  const PNEUMO = {pip: 0, pa: 0, vol: 0, flow: 0, collapsed: true,
    title: 'Pneumothorax: the seal is broken',
    text: 'Air has entered the pleural space, so intrapleural pressure rises to atmospheric (0). Transpulmonary pressure falls to 0, nothing holds the lung open, and it recoils and collapses. Freed from the lung’s pull, the chest wall springs slightly outwards.'};

  const ZERO = 150, SCALE = 13;           // pressure panel: y of 0 mmHg, pixels per mmHg
  const fmt = v => (v > 0 ? '+' : v < 0 ? '−' : '') + String(Math.abs(v)).replace(/\.0$/, '');

  function thorax(s, id) {
    const e = s.collapsed ? 7 : s.vol / 50;                  // chest wall expansion
    const apexCtrl = s.collapsed ? 160 : 160 + s.vol / 12;   // diaphragm descends as it contracts
    const lung = s.collapsed ? {rx: 22, ry: 34, cy: 112} : {rx: 40 + s.vol / 60, ry: 60 + s.vol / 33, cy: 140};
    const flow = s.flow ? `<path d="${s.flow > 0 ? 'M178 14 V64' : 'M178 64 V14'}" class="br-flow" marker-end="url(#${id}-arrow)"/><text x="188" y="34" class="tw-tiny tw-strong br-flow-text">air ${s.flow > 0 ? 'in' : 'out'}</text>` : '<text x="188" y="34" class="tw-tiny tw-muted">no airflow</text>';
    return `<rect x="${44 - e}" y="58" width="${212 + 2 * e}" height="${212}" rx="46" class="br-wall"/>` +
      `<rect x="${52 - e}" y="66" width="${196 + 2 * e}" height="${196}" rx="40" class="br-pleura${s.collapsed ? ' is-air' : ''}"/>` +
      `<ellipse cx="${100 - (s.collapsed ? -8 : 0)}" cy="${lung.cy}" rx="${lung.rx}" ry="${lung.ry}" class="br-lung"/>` +
      `<ellipse cx="${200 + (s.collapsed ? 0 : 0)}" cy="${lung.cy}" rx="${lung.rx}" ry="${lung.ry}" class="br-lung"/>` +
      `<rect x="144" y="6" width="12" height="${s.collapsed ? 86 : 74}" rx="5" class="br-airway"/>` +
      `<path d="M150 ${s.collapsed ? 92 : 80} L${s.collapsed ? 110 : 108} ${lung.cy - lung.ry / 3} M150 ${s.collapsed ? 92 : 80} L${s.collapsed ? 198 : 192} ${lung.cy - lung.ry / 3}" class="br-bronchus"/>` +
      `<path d="M${58 - e} 262 Q150 ${apexCtrl} ${242 + e} 262" class="br-diaphragm${s.vol > 0 && s.flow >= 0 && !s.collapsed ? ' is-on' : ''}"/>` +
      `<text x="150" y="292" text-anchor="middle" class="tw-tiny tw-muted">diaphragm${s.collapsed ? '' : s.flow > 0 || (s.vol === 500) ? ' (contracted)' : ' (relaxed)'}</text>` +
      (s.collapsed ? `<text x="150" y="214" text-anchor="middle" class="tw-tiny tw-strong br-warn">air in the pleural space</text>` : '') +
      flow +
      `<text x="20" y="310" class="tw-tiny tw-strong">${s.collapsed ? 'Lung collapsed' : `Volume breathed in: ${s.vol} mL`}</text>`;
  }

  function bars(s) {
    const pl = Math.round((s.pa - s.pip) * 100) / 100;
    const cols = [
      {x: 350, v: 0, cls: 'br-atm', a: 'Atmos-', b: 'pheric'},
      {x: 418, v: s.pa, cls: 'br-alv', a: 'Alveolar', b: ''},
      {x: 486, v: s.pip, cls: 'br-ip', a: 'Intra-', b: 'pleural'},
      {x: 554, v: pl, cls: 'br-tp', a: 'Trans-', b: 'pulmonary'}
    ];
    return cols.map(c => {
      const h = Math.abs(c.v) * SCALE, y = c.v >= 0 ? ZERO - h : ZERO;
      const ty = c.v >= 0 ? y - 7 : y + h + 17;
      return `<rect x="${c.x - 17}" y="${y}" width="34" height="${Math.max(h, 2)}" rx="4" class="br-bar ${c.cls}"/>` +
        `<text x="${c.x}" y="${ty}" text-anchor="middle" class="tw-tiny tw-strong">${fmt(c.v)}</text>` +
        `<text x="${c.x}" y="270" text-anchor="middle" class="tw-tiny">${c.a}</text>` +
        (c.b ? `<text x="${c.x}" y="286" text-anchor="middle" class="tw-tiny">${c.b}</text>` : '');
    }).join('');
  }

  function breathingCycle(fig) {
    const id = nextId('br');
    const axis = [6, 3, 0, -3, -6].map(v => `<line x1="326" x2="586" y1="${ZERO - v * SCALE}" y2="${ZERO - v * SCALE}" class="${v === 0 ? 'br-zero' : 'tw-grid'}"/><text x="320" y="${ZERO - v * SCALE + 4}" text-anchor="end" class="tw-tiny tw-muted">${fmt(v)}</text>`).join('');
    const arrow = `<defs><marker id="${id}-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 Z" class="br-head"/></marker></defs>`;
    // Two drawings side by side on wide screens, stacked on phones, so labels stay readable.
    const chest = svgOpen(300, 320, 'A chest with two lungs, the airway and the diaphragm. Step through one quiet breath, or switch on a pneumothorax, to see the diaphragm move and the lungs fill, empty or collapse.') +
      arrow + `<g class="br-thorax"></g></svg>`;
    const chart = svgOpen(290, 300, 'Bar chart of atmospheric, alveolar, intrapleural and transpulmonary pressure in mmHg, relative to atmospheric pressure, for the current step of the breath.').replace('viewBox="0 0 290 300"', 'viewBox="296 0 290 300"') +
      `<text x="326" y="22" class="tw-tiny tw-strong">Pressure (mmHg)</text>` + axis +
      `<g class="br-bars"></g></svg>`;
    const wrap = document.createElement('div');
    wrap.className = 'tw-stepper br-wrap';
    wrap.innerHTML = `<div class="tw-stage br-stage"><div class="br-panel">${chest}</div><div class="br-panel">${chart}</div></div>` +
      `<div class="tw-step-copy" aria-live="polite"><strong class="tw-step-title"></strong><span class="tw-step-text"></span></div>` +
      `<div class="tw-controls"><span class="tw-dots br-dots">${STEPS.map((s, j) => `<button type="button" class="tw-dot br-dot" aria-label="Step ${j + 1}: ${s.title}">${j + 1}</button>`).join('')}</span>` +
      `<span class="br-nav"><button type="button" class="tw-btn br-prev">← Back</button><button type="button" class="tw-btn br-next">Next →</button></span>` +
      `<button type="button" class="tw-btn br-pneumo" aria-pressed="false">Pneumothorax</button></div>`;
    const q = sel => wrap.querySelector(sel);
    let k = 0, pneumo = false;
    const render = () => {
      const s = pneumo ? PNEUMO : STEPS[k];
      q('.br-thorax').innerHTML = thorax(s, id);
      q('.br-bars').innerHTML = bars(s);
      q('.tw-step-title').textContent = pneumo ? s.title : `${k + 1} of ${STEPS.length}. ${s.title}`;
      q('.tw-step-text').textContent = s.text;
      wrap.querySelectorAll('.br-dot').forEach((d, i) => { d.setAttribute('aria-current', !pneumo && i === k ? 'step' : 'false'); d.disabled = pneumo; });
      q('.br-prev').disabled = pneumo || k === 0;
      q('.br-next').disabled = pneumo || k === STEPS.length - 1;
      q('.br-pneumo').setAttribute('aria-pressed', String(pneumo));
      q('.br-pneumo').textContent = pneumo ? 'Seal the pleura again' : 'Pneumothorax';
    };
    const show = j => { k = Math.max(0, Math.min(STEPS.length - 1, j)); render(); };
    q('.br-prev').addEventListener('click', () => show(k - 1));
    q('.br-next').addEventListener('click', () => show(k + 1));
    wrap.querySelectorAll('.br-dot').forEach((d, j) => d.addEventListener('click', () => show(j)));
    q('.br-pneumo').addEventListener('click', () => { pneumo = !pneumo; render(); });
    (fig.querySelector('figcaption') || fig.firstChild).after(wrap);
    keepDescription(fig);
    render();
  }

  W.register('breathing-cycle', breathingCycle);
})();
