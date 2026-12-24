/* DOMiNANCE offline packs, and Storage & Downloads in Settings.
   A pack is a list of files with their content hashes: data/packs/<id>.json, built by editor/packs.py. Its files live in their own
   cache, dq-pack-<id>, keyed "<path>?h=<hash>", which a new release of the app does not clear. An update downloads only what
   changed, and the list that sw.js reads (the entry "manifest") is replaced only when every file is there. So the last complete
   pack keeps working however often a download is interrupted.
   The questions of the student's own class and semester (q-<course>) save themselves first, on any connection: they are small. The
   specimen photos follow by themselves only on Wi-Fi, or where the student allowed mobile data. A browser that cannot tell which one it
   is on asks once. Corrections and withdrawals (pub.js) are always fetched before any pack.
   dq.packs = { off: { id: 1 when the student removed it, so it never comes back uninvited }, cell: 1 to allow mobile data,
                big: 1 | 0 the answer to that one question, saver: 1 Data Saver }
   Study data (answers, cards, attempts) is in localStorage and IndexedDB. Nothing here can touch it.           docs/offline.md */
(function () {
  'use strict';
  const D = window.DQ, { store, esc, I } = D, OK = 'caches' in window && 'serviceWorker' in navigator, MAN = 'manifest';
  const PACKS = window.DQPACKS = { gsl: { t: 'Ghanaian Sign Language', s: 'All drawings, signs and theory', year: 'hb1', auto: true, icon: 'hand', tint: 'gold' }, gross: { t: 'Gross anatomy specimens', s: 'Photos for every gross station', year: 'hb2', icon: 'body', tint: 'red' }, micro: { t: 'Micrographs', s: 'Photos for every microscopic station', year: 'hb2', icon: 'microscope', tint: 'violet' } };
  const busy = {}, tried = new Set(), prefs = () => Object.assign({ off: {} }, store.get('dq.packs', {})), name = id => 'dq-pack-' + id, key = f => './' + f[0] + '?h=' + f[1];
  const sha = async r => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await r.arrayBuffer()))).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 12);
  const saver = () => !!prefs().saver || !!conn().saveData, set = x => store.set('dq.packs', Object.assign(prefs(), x));
  const conn = () => navigator.connection || {}; const SMALL = 2e6, mb = n => n < 1e5 ? 'under 0.1 MB' : (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + ' MB';
  // One pack for each course: 'hb2/physiology' is q-hb2-physiology.
  const qid = ck => 'q-' + ck.replace(/[/.]/g, '-'), qpack = ck => { const id = qid(ck), c = D.courseFromKey(ck); if (!PACKS[id]) PACKS[id] = { t: c ? c.title : ck, s: 'Questions and explanations', year: ck.split(/[/.]/)[0], auto: true, q: true, icon: c && I[c.icon] ? c.icon : 'book', tint: 'blue' }; return id; }, mine = () => { const y = store.get('dq.year', ''); return y && D.state().catalog ? D.classCourses(y).map(ck => /gsl/.test(ck) ? 'gsl' : qpack(ck)).sort((a, b) => (a === 'gsl') - (b === 'gsl')) : []; };
  const read = async id => { const r = await (await caches.open(name(id))).match('./' + MAN); return r ? r.json() : null; };
  const right = (r, f) => r && r.ok && !r.redirected && (r.headers.get('content-type') || '').startsWith(/\.json$/.test(f[0]) ? 'application/json' : 'image/');
  // The list on the server, or null without a connection. A login page or an error is never taken for a list.
  const latest = async id => { try { const r = await fetch('./data/packs/' + id + '.json?fresh=1', { cache: 'no-cache' }); if (!r.ok || r.redirected) return null; const m = await r.json(); return Array.isArray(m.files) ? m : null; } catch (e) { return null; } };
  async function status(id) {
    if (!OK) return { state: 'none' }; if (busy[id]) return { state: 'busy', got: busy[id].got, bytes: busy[id].bytes };
    const have = await caches.has(name(id)), m = have ? await read(id) : null, n = await latest(id); if (busy[id]) return status(id);
    if (m && (!n || n.v === m.v)) return { state: 'ready', bytes: m.bytes, v: m.v };
    if (!n) return { state: have ? 'part' : 'offline' }; let got = 0;
    if (have) { const keys = new Set((await (await caches.open(name(id))).keys()).map(r => new URL(r.url).pathname.replace(/^\//, '') + new URL(r.url).search)); n.files.forEach(f => { if (keys.has(f[0] + '?h=' + f[1])) got += f[2]; }); }
    return { state: m ? 'update' : got ? 'part' : 'none', got, bytes: n.bytes };
  }
  // Resolves to true when the pack is complete. Safe to call again at any time: finished files are skipped.
  function get(id) {
    if (!OK) return Promise.resolve(false); if (busy[id]) return busy[id].done; const b = busy[id] = { got: 0, bytes: 0, stop: false };
    const work = async () => {
      const m = await latest(id); if (!m) return false; b.bytes = m.bytes; const c = await caches.open(name(id)), old = await read(id); if (old && old.v === m.v) return true;
      const list = m.files.slice(); let bad = 0;
      // A half file, or another version of it, is not kept: the short name in the list is the start of its SHA-256.
      const one = async () => { while (list.length && !b.stop && bad < 4) { const f = list.shift(); if (!(await c.match(key(f)))) { let r = await caches.match(new URL(f[0], location.href).pathname, { ignoreSearch: true }); if (!(r && right(r, f) && await sha(r.clone()) === f[1])) r = null; for (let k = 0; k < 3 && !r && !b.stop; k++) { try { const x = await fetch(key(f)); if (right(x, f) && await sha(x.clone()) === f[1]) r = x; else break; } catch (e) { if (navigator.onLine === false) break; await new Promise(z => setTimeout(z, 400 * (k + 1))); } } if (!r) { bad++; continue; } if (b.stop) return; await c.put(key(f), r); } b.got += f[2]; tell(id); } };
      await Promise.all([one(), one(), one()]); if (bad || b.stop) return false;
      await c.put('./' + MAN, new Response(JSON.stringify(m), { headers: { 'content-type': 'application/json' } })); const keep = new Set(m.files.map(f => new URL(key(f), location.href).href).concat(new URL('./' + MAN, location.href).href));
      await Promise.all((await c.keys()).filter(r => !keep.has(r.url)).map(r => c.delete(r))); if (old && id[0] === 'q') window.dispatchEvent(new CustomEvent('dqpub', { detail: { changed: true } })); return true; // open pages read the new questions
    };
    b.done = (navigator.locks ? navigator.locks.request(name(id), work) : work()).catch(e => { b.full = e && e.name === 'QuotaExceededError'; return false; }).then(ok => { delete busy[id]; tell(id, true); if (b.full) { full = Date.now(); D.toast('There is not enough free space for that download. What you already have still works.'); } return ok; }); return b.done;
  }
  /* Prepares the selected class and semester. One pack at a time, questions before pictures, and again after the connection returns. */
  let full = 0, going = null, done = '', doneAt = 0; const wifi = () => conn().type ? ['wifi', 'ethernet'].includes(conn().type) : null, large = () => prefs().cell || wifi() === true || (wifi() === null && prefs().big === 1);
  function prepare() {
    if (!OK || saver() || navigator.onLine === false || Date.now() - full < 36e5) return Promise.resolve(false); if (going) return going; const now = mine().join(); if (done === now && Date.now() - doneAt < 6e5) { photos(); return Promise.resolve(true); }
    return going = (async () => { if (window.DQPub) await window.DQPub.pull(); let all = !!now; for (const id of mine()) { if (saver()) return false; if (!prefs().off[id] && !(await get(id))) all = false; }
      if (all) { done = now; doneAt = Date.now(); photos(); } return all; })().finally(() => { going = null; });
  }
  async function photos() {
    const y = store.get('dq.year', ''); if (!large()) return; for (const id of Object.keys(PACKS).filter(k => PACKS[k].year === y && !PACKS[k].auto && !prefs().off[k])) { const e = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : {}; if (e.quota && e.quota - e.usage < 15e7) break; if (!large() || saver() || !(await get(id))) break; }
  }
  window.addEventListener('online', () => setTimeout(prepare, 3000)); if (conn().addEventListener) conn().addEventListener('change', () => { if (wifi() === true) prepare(); else if (wifi() === false && !prefs().cell) Object.keys(busy).forEach(id => { if (!PACKS[id].auto) busy[id].stop = true; }); }); // Wi-Fi lost: large downloads wait
  // Asked once, where the browser cannot tell Wi-Fi from mobile data.
  const wants = y => OK && !saver() && wifi() === null && prefs().big == null && !prefs().cell && Object.keys(PACKS).some(k => PACKS[k].year === y && !PACKS[k].auto && !prefs().off[k]), SIZES = { hb2: '47 MB' };
  const card = y => wants(y) ? '<section class="goalask"><b>Save the practical pictures too?</b><p>' + SIZES[y] + ' for every gross and microscopic station. Your phone does not tell us if you are on Wi-Fi.</p><div class="acts"><button class="btn primary" data-a="pkbig" data-v="1">Download</button><button class="btn" data-a="pkbig" data-v="0">Not now</button></div></section>' : '';
  async function remove(id) { if (busy[id]) { busy[id].stop = true; await busy[id].done; } await caches.delete(name(id)); const p = prefs(); p.off[id] = 1; store.set('dq.packs', p); }
  // Called each time a course with a small pack opens. Quiet: no prompt, one try per visit, again after the connection returns.
  function auto(id) {
    if (!OK || tried.has(id) || prefs().off[id] || saver()) return; tried.add(id);
    if (!PACKS[id].auto) { if (conn().type !== 'cellular' || prefs().cell) setTimeout(() => status(id).then(x => { if (x.state === 'update' && x.bytes - x.got <= SMALL) get(id); }), 1500); return; } // a downloaded photo pack picks up small corrections by itself
    setTimeout(() => get(id).then(ok => { if (!ok) window.addEventListener('online', () => { tried.delete(id); auto(id); }, { once: true }); }), 1500);
  }

  /* ---------- Settings > Downloads & Storage ---------- */
  function row(id, x) {
    const p = PACKS[id], pct = x.bytes ? Math.round((x.got || 0) / x.bytes * 100) : 0, b = (a, l, cls) => '<button class="btn' + (cls || '') + '" data-a="' + a + '" data-v="' + id + '">' + l + '<span class="sr"> ' + esc(p.t) + '</span></button>';
    const say = { ready: 'On this device · ' + mb(x.bytes), none: mb(x.bytes || 0) + ' · Not downloaded', part: 'Not finished' + (pct ? ' · ' + pct + '%' : ''), update: 'On this device · A small update is ready', busy: 'Downloading · ' + pct + '%', offline: 'Not downloaded · Connect to download' }[x.state];
    return '<li>' + D.seal(p.icon, p.tint) + '<span class="txt"><b>' + esc(p.t) + '</b><small>' + p.s + '</small><small role="' + (x.state === 'busy' ? 'progressbar" aria-valuenow="' + pct + '" aria-label="' + esc(p.t) : 'status') + '">' + say + '</small>' + (x.state === 'busy' ? '<i class="fbar"><i style="width:' + pct + '%"></i></i>' : '') + '</span><span class="pkb">' +
      (x.state === 'busy' ? b('pkstop', 'Pause') : (['none', 'part', 'update'].includes(x.state) ? b('pkget', x.state === 'none' ? 'Download' : x.state === 'part' ? 'Continue' : 'Update', ' primary') : '') + (['ready', 'part', 'update'].includes(x.state) ? b('pkdrop', 'Remove') : '')) + '</span></li>';
  }
  const shown = (y, q) => (q ? mine().filter(id => id !== 'gsl') : []).concat(Object.keys(PACKS).filter(id => PACKS[id].year === y && !PACKS[id].q && (id === 'gsl') === !!q)), sw = (k, l, s, on) => '<label><span><b>' + l + '</b><small>' + s + '</small></span><input type="checkbox" role="switch" data-pk="' + k + '"' + (on ? ' checked' : '') + '></label>', list = (y, q) => '<ul class="packs" data-y="' + esc(y) + '" data-q="' + q + '"><li class="empty">Checking this device…</li></ul>';
  const panel = y => OK ? '<p class="empty" id="pkuse"></p><h2>My courses</h2><p class="empty">These save themselves, so they open without a connection.</p>' + list(y, 1) + (Object.keys(PACKS).some(k => PACKS[k].year === y && !PACKS[k].auto) ? '<h2>Practical pictures</h2>' + list(y, '') : '') + '<h2>Breakdowns</h2><div class="tiles"><a class="tile" href="./breakdowns/">' + D.seal('study', 'green') + '<span class="txt"><b>Breakdowns</b><small id="pkread">Chapters you open are kept. Save all of them from the Breakdowns page.</small></span>' + I.chev + '</a></div>' +
    '<h2>Data use</h2><div class="swrow list">' + sw('wifi', 'Large downloads on Wi-Fi only', conn().type ? 'Practical pictures wait for Wi-Fi' : 'This browser cannot tell Wi-Fi from mobile data, so it asks first', !prefs().cell) + sw('saver', 'Data Saver', 'Nothing downloads by itself, and movement is reduced', !!prefs().saver) + '</div>' +
    '<h2>Without a connection</h2><p class="empty"><b>Works:</b> downloaded questions, saved Breakdowns, flashcards and their timing, sign language, downloaded practicals, bookmarks, mistakes, progress, XP and streaks.</p><p class="empty"><b>Needs internet:</b> Arena, friends, signing in, and anything not downloaded yet.</p><p class="empty">Removing a download never removes your answers, cards or progress, or anything still waiting to be sent.</p>' : '<p class="empty">This browser cannot save files for offline use.</p>';
  async function fill() {
    for (const el of document.querySelectorAll('.packs')) { const q = el.dataset.q, ids = shown(el.dataset.y, q); for (const k of await caches.keys()) { const id = k.slice(8); if (k.indexOf('dq-pack-') || ids.includes(id)) continue; if (id.indexOf('q-') === 0 ? q : PACKS[id] && (id === 'gsl') === !!q) { if (!PACKS[id]) PACKS[id] = { t: id.slice(2).split('-').slice(1).join(' ').replace(/^sem(\d) /, 'Semester $1, '), s: 'From another class or semester', q: true, auto: true, year: '', icon: 'book', tint: 'gold' }; ids.push(id); } }
      const x = await Promise.all(ids.map(status)); if (!el.isConnected) return; const at = document.activeElement && el.contains(document.activeElement) ? document.activeElement.dataset.v : ''; el.innerHTML = ids.map((id, i) => row(id, x[i])).join(''); if (at) { const f = el.querySelector('[data-v="' + at + '"]'); if (f) f.focus({ preventScroll: true }); } }
    if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(), u = document.getElementById('pkuse'); if (u && e.usage) u.textContent = 'DOMiNANCE uses about ' + mb(e.usage) + ' on this device' + (e.quota && e.quota - e.usage < 2e8 ? ', and there is little room left.' : '.'); }
    const n = await caches.has('dom-content') ? (await (await caches.open('dom-content')).keys()).filter(r => /\/content\/[\w-]+\.[0-9a-f]+\.js$/.test(new URL(r.url).pathname)).length : 0, z = document.getElementById('pkread'); if (z && n) z.textContent = n + (n === 1 ? ' chapter is' : ' chapters are') + ' on this device. Save all of them from the Breakdowns page.';
  }
  let last = 0; const tell = (id, end) => { const t = Date.now(); if (!end && t - last < 400) return; last = t; if (document.querySelector('.packs')) fill(); };
  function click(act, el) {
    const id = el.dataset.v;
    if (act === 'pkbig') { set({ big: +id }); if (+id) prepare(); D.render(); }
    if (act === 'pkget') { if (!PACKS[id].auto && !prefs().cell && conn().type === 'cellular') { D.toast('Waiting for Wi-Fi. Turn off Wi-Fi only to use mobile data.'); return; } const p = prefs(); delete p.off[id]; store.set('dq.packs', p); full = 0; get(id).then(ok => { if (ok) D.toast(PACKS[id].t + ' is ready offline'); }); fill(); }
    if (act === 'pkstop') { busy[id] && (busy[id].stop = true); }
    if (act === 'pkdrop') remove(id).then(() => { D.toast('Removed. Your progress is untouched.'); fill(); });
  }
  document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.pk; if (k === 'wifi') { set({ cell: e.target.checked ? 0 : 1 }); prepare(); } if (k === 'saver') { set({ saver: e.target.checked ? 1 : 0 }); D.applyTheme(); if (e.target.checked) Object.keys(busy).forEach(id => { busy[id].stop = true; }); else prepare(); } });
  window.DQPacks = { status, get, remove, auto, prepare, card, panel, fill, click, qpack, saver };
})();
