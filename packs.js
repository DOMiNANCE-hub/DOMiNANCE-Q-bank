/* DOMiNANCE offline packs, and Storage & Downloads in Settings.
   A pack is a list of files with their content hashes: data/packs/<id>.json, built by editor/packs.py. Its files live in their own
   cache, dq-pack-<id>, keyed "<path>?h=<hash>", which a new release of the app does not clear. An update downloads only what
   changed, and the list that sw.js reads (the entry "manifest") is replaced only when every file is there. So the last complete
   pack keeps working however often a download is interrupted.
   gsl is small and is saved by itself the first time the course opens. The specimen packs are large and only start from Settings.
   dq.packs = { off: { id: 1 when the student removed it, so it never comes back uninvited }, cell: 1 to allow mobile data }
   Study data (answers, cards, attempts) is in localStorage and IndexedDB. Nothing here can touch it.           docs/offline.md */
(function () {
  'use strict';
  const D = window.DQ, { store, esc, I } = D, OK = 'caches' in window && 'serviceWorker' in navigator, MAN = 'manifest';
  const PACKS = { gsl: { t: 'Ghanaian Sign Language', s: 'All drawings, signs and theory', year: 'hb1', auto: true, icon: 'hand', tint: 'gold' }, gross: { t: 'Gross anatomy specimens', s: 'Photos for every gross station', year: 'hb2', icon: 'body', tint: 'red' }, micro: { t: 'Micrographs', s: 'Photos for every microscopic station', year: 'hb2', icon: 'microscope', tint: 'violet' } };
  const busy = {}, tried = new Set(), prefs = () => Object.assign({ off: {} }, store.get('dq.packs', {})), name = id => 'dq-pack-' + id, key = f => './' + f[0] + '?h=' + f[1];
  const conn = () => navigator.connection || {}; const SMALL = 2e6, mb = n => n < 1e5 ? 'under 0.1 MB' : (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + ' MB';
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
      const one = async () => { while (list.length && !b.stop && bad < 4) { const f = list.shift(); if (!(await c.match(key(f)))) { let r = null; for (let k = 0; k < 3 && !r && !b.stop; k++) { try { const x = await fetch(key(f)); if (right(x, f)) r = x; else break; } catch (e) { if (navigator.onLine === false) break; await new Promise(z => setTimeout(z, 400 * (k + 1))); } } if (!r) { bad++; continue; } if (b.stop) return; await c.put(key(f), r); } b.got += f[2]; tell(id); } };
      await Promise.all([one(), one(), one()]); if (bad || b.stop) return false;
      await c.put('./' + MAN, new Response(JSON.stringify(m), { headers: { 'content-type': 'application/json' } })); const keep = new Set(m.files.map(f => new URL(key(f), location.href).href).concat(new URL('./' + MAN, location.href).href));
      await Promise.all((await c.keys()).filter(r => !keep.has(r.url)).map(r => c.delete(r))); return true;
    };
    b.done = (navigator.locks ? navigator.locks.request(name(id), work) : work()).catch(e => { b.full = e && e.name === 'QuotaExceededError'; return false; }).then(ok => { delete busy[id]; tell(id, true); if (b.full) D.toast('There is not enough free space on this device for that download.'); return ok; }); return b.done;
  }
  async function remove(id) { if (busy[id]) { busy[id].stop = true; await busy[id].done; } await caches.delete(name(id)); const p = prefs(); p.off[id] = 1; store.set('dq.packs', p); }
  // Called each time a course with a small pack opens. Quiet: no prompt, one try per visit, again after the connection returns.
  function auto(id) {
    if (!OK || tried.has(id) || prefs().off[id] || conn().saveData) return; tried.add(id);
    if (!PACKS[id].auto) { if (conn().type !== 'cellular' || prefs().cell) setTimeout(() => status(id).then(x => { if (x.state === 'update' && x.bytes - x.got <= SMALL) get(id); }), 1500); return; } // a downloaded photo pack picks up small corrections by itself
    setTimeout(() => get(id).then(ok => { if (!ok) window.addEventListener('online', () => { tried.delete(id); auto(id); }, { once: true }); }), 1500);
  }

  /* ---------- Settings > Storage & Downloads ---------- */
  function row(id, x) {
    const p = PACKS[id], pct = x.bytes ? Math.round((x.got || 0) / x.bytes * 100) : 0, b = (a, l, cls) => '<button class="btn' + (cls || '') + '" data-a="' + a + '" data-v="' + id + '">' + l + '<span class="sr"> ' + esc(p.t) + '</span></button>';
    const say = { ready: 'On this device · ' + mb(x.bytes), none: mb(x.bytes || 0) + (p.auto ? ' · Saves itself when you open the course' : ' · Not downloaded'), part: 'Not finished' + (pct ? ' · ' + pct + '%' : ''), update: 'On this device · A small update is ready', busy: 'Downloading · ' + pct + '%', offline: 'Not downloaded · Connect to download' }[x.state];
    return '<li>' + D.seal(p.icon, p.tint) + '<span class="txt"><b>' + p.t + '</b><small>' + p.s + '</small><small role="' + (x.state === 'busy' ? 'progressbar" aria-valuenow="' + pct + '" aria-label="' + esc(p.t) : 'status') + '">' + say + '</small>' + (x.state === 'busy' ? '<i class="fbar"><i style="width:' + pct + '%"></i></i>' : '') + '</span><span class="pkb">' +
      (x.state === 'busy' ? b('pkstop', 'Pause') : (['none', 'part', 'update'].includes(x.state) ? b('pkget', x.state === 'none' ? 'Download' : x.state === 'part' ? 'Continue' : 'Update', ' primary') : '') + (['ready', 'part', 'update'].includes(x.state) ? b('pkdrop', 'Remove') : '')) + '</span></li>';
  }
  const shown = y => Object.keys(PACKS).filter(id => PACKS[id].year === y);
  const panel = y => '<h2 id="storage">Storage &amp; Downloads</h2>' + (OK ? '<ul class="packs" data-y="' + esc(y) + '"><li class="empty">Checking this device…</li></ul><div class="swrow"><label><span><b>Large downloads on Wi-Fi only</b><small>' + (conn().type ? 'Specimen photos wait for Wi-Fi' : 'This browser cannot tell Wi-Fi from mobile data, so check before you download') + '</small></span><input type="checkbox" role="switch" data-pk="wifi"' + (prefs().cell ? '' : ' checked') + '></label></div><p class="empty" id="pkuse"></p>' : '<p class="empty">This browser cannot save files for offline use.</p>') +
    '<p class="empty">Questions save themselves for offline use. Removing a download never removes your answers, cards or progress. Your study record is on this device only: there is no account backup yet.</p>';
  async function fill() {
    const el = document.querySelector('.packs'); if (!el) return; const ids = shown(el.dataset.y); for (const id of Object.keys(PACKS)) if (!ids.includes(id) && await caches.has(name(id))) ids.push(id);
    const x = await Promise.all(ids.map(status)); if (!el.isConnected) return; const at = document.activeElement && el.contains(document.activeElement) ? document.activeElement.dataset.v : ''; el.innerHTML = ids.map((id, i) => row(id, x[i])).join(''); if (at) { const f = el.querySelector('[data-v="' + at + '"]'); if (f) f.focus({ preventScroll: true }); }
    if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(), u = document.getElementById('pkuse'); if (u && e.usage) u.textContent = 'DOMiNANCE uses about ' + mb(e.usage) + ' on this device.'; }
  }
  let last = 0; const tell = (id, end) => { const t = Date.now(); if (!end && t - last < 400) return; last = t; if (document.querySelector('.packs')) fill(); };
  function click(act, el) {
    const id = el.dataset.v;
    if (act === 'pkget') { if (!PACKS[id].auto && !prefs().cell && conn().type === 'cellular') { D.toast('Waiting for Wi-Fi. Turn off Wi-Fi only to use mobile data.'); return; } const p = prefs(); delete p.off[id]; store.set('dq.packs', p); get(id).then(ok => { if (ok) D.toast(PACKS[id].t + ' is ready offline'); }); fill(); }
    if (act === 'pkstop') { busy[id] && (busy[id].stop = true); }
    if (act === 'pkdrop') remove(id).then(() => { D.toast('Removed. Your progress is untouched.'); fill(); });
  }
  document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.pk === 'wifi') { const p = prefs(); p.cell = e.target.checked ? 0 : 1; store.set('dq.packs', p); } });
  window.DQPacks = { status, get, remove, auto, panel, fill, click };
})();
