/* DOMiNANCE study companions: which picture shows, and how it moves. Nothing here knows a word they say or when they speak:
   that stays in app.js (Agent DMC), cards.js (Agent NOVA) and data/comments.json. Pictures are named only in data/agents.json:
     agents.<id>.art.<slot>.<state> = path      slots: landing (stands in a tab's first card), reaction (small, beside a line)
     states: idle, blink, glasses, arrive, approve, encourage, milestone, results
   A state with no picture uses idle. No idle, or a picture that fails to load, shows the name badge in the same space, so nothing
   moves on the page. Blink and glasses only happen when their own pictures exist, and never in a question.      docs/companions.md */
(function () {
  'use strict';
  let data = { slots: { landing: { w: 495, h: 602 }, reaction: { w: 240, h: 240 } }, agents: {} }, timer = 0; const failed = new Set(), arrived = new Set();
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // What each remark looks like. The dialogue chooses an expression; this maps it to a state that art can be drawn for.
  const STATE = { neutral: 'idle', smug: 'approve', happy: 'approve', celebrating: 'milestone', shocked: 'milestone', encouraging: 'encourage', suspicious: 'idle', disappointed: 'encourage' };
  const own = (id, slot, state) => { const a = data.agents[id], p = a && a.art && a.art[slot] && a.art[slot][state]; return p && !failed.has(p) ? p : ''; };
  const src = (id, slot, state) => own(id, slot, state) || own(id, slot, 'idle');
  const badge = id => { const b = (data.agents[id] || {}).badge || id.toUpperCase(); return '<span class="agbadge"><i></i><small>Agent</small><b>' + esc(b) + '</b></span>'; };
  // Always decoration: the words beside a companion carry the meaning, so a screen reader is told nothing twice.
  function art(id, slot, state, cls) {
    const p = src(id, slot, state), s = data.slots[slot];
    return '<span class="agent ag-' + slot + (cls ? ' ' + cls : '') + '" data-agent="' + id + '" data-slot="' + slot + '" data-state="' + state + '" aria-hidden="true">' + (p ? '<img src="' + esc(p) + '" width="' + s.w + '" height="' + s.h + '" alt="" decoding="async">' : badge(id)) + '</span>';
  }
  document.addEventListener('error', e => { const t = e.target, a = t && t.tagName === 'IMG' && t.closest('.agent'); if (!a) return; failed.add(t.getAttribute('src')); const p = src(a.dataset.agent, a.dataset.slot, 'idle'); if (p) t.src = p; else t.outerHTML = badge(a.dataset.agent); }, true);
  const still = () => document.hidden || document.documentElement.dataset.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  function frame(el, state, ms) { const img = el.querySelector('img'), p = own(el.dataset.agent, 'landing', state), was = img && img.getAttribute('src'); if (!img || !p) return; const next = new Image(); next.onload = () => { if (!img.isConnected || still()) return; img.src = p; setTimeout(() => { if (img.isConnected) img.src = was; }, ms); }; next.src = p; }
  /* After each drawing of a page: a companion on a landing card arrives once per visit, then blinks three times at most and
     looks over the glasses once. Then the page is still. */
  function drawn() {
    clearTimeout(timer); const el = document.querySelector('.agent.ag-landing'); if (!el) return; const id = el.dataset.agent;
    if (!arrived.has(id)) { arrived.add(id); if (!still()) { el.classList.add('arrive'); el.addEventListener('animationend', () => el.classList.remove('arrive'), { once: true }); } }
    let n = 0; const go = () => { if (!el.isConnected || document.querySelector('.overlay')) return; if (!still()) { if (n === 1) frame(el, 'glasses', 900); else frame(el, 'blink', 140); } if (++n < 4) timer = setTimeout(go, 6000 + n * 1500); };
    if (own(id, 'landing', 'blink') || own(id, 'landing', 'glasses')) timer = setTimeout(go, 3500);
  }
  window.DQAgents = { load: d => { if (d && d.agents && d.slots) data = d; }, art, src, drawn, state: f => STATE[f] || 'idle', has: id => !!data.agents[id] };
})();
