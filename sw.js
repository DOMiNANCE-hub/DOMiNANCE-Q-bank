/* DOMiNANCE Q Bank service worker.
   Files: saved copy first (instant start, even on slow data), refreshed in the background. Each release bumps CACHE,
   which clears old copies. The rest of the bank is fetched for offline use once the page is idle. */
const CACHE = 'dq-v201'; // v187 is used by two unmerged branches
const TOPICS = CACHE + '-topics';
const IMAGE_CACHE = CACHE + '-images';
const IMAGE_LIMIT = 240;
const CORE = ['./', './index.html', './styles.css', './app.js', './nav.js', './study.js', './learn.js', './tools.js', './art.js', './sc.js', './pilot.js', './pub.js', './acct-core.js', './account.js', './csv.js', './notify-core.js', './alerts.js', './arena.js', './arena.css', './qr.js', './data/academic.json', './fc-core.js', './pg-core.js', './progress.js', './recap.js', './profile.js', './rewards.js', './friends.js', './cards.js', './fc-edit.js', './bank.js', './agents.js', './mark.js', './stage.js', './practical.js', './gsl.js', './packs.js', './manifest.webmanifest', './data/catalog.json', './data/comments.json', './data/study.json', './data/reading.json', './data/glossary.json', './data/learn.json', './data/papers.json', './data/nova.json', './data/rewards.json', './data/news.json', './data/decks/index.json', './img/agents/dmc/landing.webp', './img/agents/dmc/reaction.webp', './img/nova/nova.webp', './img/nova/wink.webp', './data/agents.json',
  './fonts/inter.woff2', './fonts/anton.woff2',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-180.png'];
const DATA = [
  './data/catalog.json', './data/practicals/gross.json', './data/practicals/gross-written.json', './data/practicals/micro.json', './data/practicals/micro-written.json', './data/comments.json', './data/topic-groups.json', './data/topics.json',
  './data/past-questions.json',
  './data/physiology/cvs-curated.json', './data/physiology/cvs-summaries.json', './data/physiology/cvs-checks.json',
  './data/anatomy/embryo-past.json', './data/anatomy/embryo-topics.json',
  './data/anatomy/embryo-curated.json',
  './data/anatomy/gross-curated.json', './data/anatomy/gross-past.json', './data/anatomy/gross-topics.json',
  './data/anatomy/micro-curated.json', './data/anatomy/micro-histology-mcqs.json', './data/anatomy/micro-past.json', './data/anatomy/micro-topics.json',
  './data/biochem/biochem-curated.json', './data/biochem/past-questions.json', './data/biochem/topics.json',
  './data/biochem/sem1-topics.json', './data/biochem/sem1-past.json', './data/biochem/sem1-curated.json',
  './data/biochem/sem2-topics.json', './data/biochem/sem2-past.json', './data/biochem/sem2-curated.json',
  './data/biochem/visual-curated.json',
  './data/biochem/collagen-curated.json',
  './data/biochem/endocrine-curated.json',
  './data/biochem/immunology-core-curated.json',
  './data/biochem/immunology-advanced-curated.json',
  './data/biochem/nucleic-structure-curated.json',
  './data/biochem/nucleic-expression-curated.json',
  './data/biochem/recombinant-curated.json',
  './data/biochem/coag-mixed-curated.json', './data/biochem/sem2-mixed-curated.json',
  './data/physiology/cns-past.json', './data/physiology/cns-topics.json',
  './data/physiology/cns-curated.json',
  './data/physiology/endocrine-curated.json', './data/physiology/endocrine-past.json', './data/physiology/endocrine-topics.json',
  './data/physiology/repro-curated.json', './data/physiology/repro-past.json', './data/physiology/repro-topics.json',
  './data/physiology/gi-past.json', './data/physiology/gi-topics.json',
  './data/physiology/gi-curated.json',
  './data/physiology/renal-past.json', './data/physiology/renal-topics.json',
  './data/physiology/renal-curated.json',
  './data/physiology/resp-past.json', './data/physiology/resp-topics.json',
  './data/physiology/resp-curated.json',
  './data/physiology/senses-past.json', './data/physiology/senses-topics.json',
  './data/physiology/senses-curated.json',
  './data/gsl/signs.json', './data/gsl/sentences.json', './data/gsl/bank-topics.json', './data/gsl/bank-signs.json', './data/gsl/bank-theory-topics.json', './data/gsl/bank-theory.json',
  // first year
  './data/bmc/topics.json', './data/bmc/bmc-past.json', './data/bmc/bmc-curated.json',
  './data/cell-structure/topics.json', './data/cell-structure/cell-past.json', './data/cell-structure/cell-curated.json',
  './data/genetics/topics.json', './data/genetics/quizzes.json', './data/biological-chemistry/topics.json',
  './data/biological-chemistry/bch-past.json', './data/biological-chemistry/bch-curated.json', './data/statistics/topics.json',
  './data/statistics/stat-past.json', './data/statistics/stat-curated.json', './data/algebra/topics.json',
  './data/algebra/algebra-past.json', './data/algebra/algebra-curated.json', './data/eng157/topics.json',
  './data/eng157/eng-past.json', './data/eng157/eng-curated.json', './data/computer-appreciation/topics.json',
  './data/computer-appreciation/csm-past.json', './data/computer-appreciation/csm-curated.json', './img/hb1/cyto.svg',
  './img/hb1/fluoro.svg', './img/hb1/tlc.svg', './fonts/stix-two-math.woff2'];

self.addEventListener('install', e => {
  self.skipWaiting();
  // only the app shell on install; the question files are warmed later, one at a time, when the page is idle
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'no-cache' })))));
});
// The fullest earlier copy stays until every question file of this version is saved, so a student who loses the connection
// just after an update still has questions. It only answers when the network cannot (see lastCopy).
const earlier = async () => (await caches.keys()).filter(k => /^dq-v\d+$/.test(k) && k !== CACHE);
async function clearOld() {
  const olds = await Promise.all((await earlier()).map(async k => [k, (await (await caches.open(k)).keys()).length]));
  const keep = (olds.sort((a, b) => b[1] - a[1])[0] || [])[0];
  await Promise.all((await caches.keys()).filter(k => k.startsWith('dq-v') && ![CACHE, IMAGE_CACHE, TOPICS, keep].includes(k)).map(k => caches.delete(k)));
  // Stations are withdrawn when a check finds them unsafe, so an earlier version's stations are never kept as a fallback.
  if (keep) { const c = await caches.open(keep); await Promise.all((await c.keys()).filter(r => /\/(data\/(steeplechase|practicals)|img\/sc)\//.test(new URL(r.url).pathname)).map(r => c.delete(r))); }
}
// Offline packs (packs.js) live in caches of their own that no release clears. The first match is the last complete version,
// because the files of an unfinished update are always added after it.
async function packed(req) {
  const p = new URL(req.url).pathname, ids = /^\/(img|data)\/gsl\//.test(p) ? ['gsl'] : /^\/(img\/sc|data\/practicals)\//.test(p) ? ['gross', 'micro'] : [];
  for (const id of ids) if (await caches.has('dq-pack-' + id)) { const hit = await (await caches.open('dq-pack-' + id)).match(req, { ignoreSearch: true }); if (hit) return hit; }
}
async function lastCopy(req) {
  const pack = await packed(req); if (pack) return pack;
  if (new URL(req.url).pathname.includes('/data/')) for (const k of await earlier()) { const hit = await (await caches.open(k)).match(req, { ignoreSearch: true }); if (hit) return hit; }
  return new Response('Unavailable offline', { status: 503 });
}
self.addEventListener('activate', e => { e.waitUntil(clearOld().then(() => self.clients.claim())); });
let warming = false;
self.addEventListener('message', e => {
  if (!e.data) return;
  if (e.data.type === 'SAVE_TOPIC_ITEM' && e.ports[0]) {
    e.waitUntil(saveItem(e.data.path).then(() => e.ports[0].postMessage(true), () => e.ports[0].postMessage(false)));
    return;
  }
  if (e.data.type === 'SKIP_WAITING') self.skipWaiting();
  // the page asks for this a few seconds after it has finished loading: fetch the rest of the bank
  // for offline use, one file at a time so it never competes with what the student is opening
  if (e.data.type === 'WARM' && !warming) {
    warming = true;
    e.waitUntil(caches.open(CACHE).then(async c => {
      let all = true;
      for (const u of DATA) { try { if (!(await c.match(u, { ignoreSearch: true }))) { const r = await fetch(u); if (r.ok) await c.put(u, r); else all = false; } } catch (err) { all = false; } }
      if (all) await Promise.all((await earlier()).map(k => caches.delete(k)));
    }).finally(() => { warming = false; }));
  }
});

// Saved copy first, so opening a topic is instant; the network refreshes the copy in the background.
// Each release changes CACHE, so a new version always starts from fresh files.
function savedFirst(req, c) {
  const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; });
  return c.match(req, { ignoreSearch: true }).then(hit => { if (hit) { net.catch(() => {}); return hit; } return net; })
    .catch(() => req.mode === 'navigate' ? caches.match('./index.html').then(r => r || Response.error()) : lastCopy(req));
}
// Pages, app code and the catalog: network first, falling back to the saved copy after 2.5 s on a slow connection.
function netFirst(req, c) {
  const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; });
  const saved = c.match(req, { ignoreSearch: true });
  const slow = new Promise(res => setTimeout(res, 2500)).then(() => saved).then(hit => hit || net);
  return Promise.race([net, slow]).catch(() => saved.then(hit => hit || net))
    .catch(() => req.mode === 'navigate' ? caches.match('./index.html').then(r => r || Response.error()) : new Response('Unavailable offline', { status: 503 }));
}
function supportsPhotos() {
  return ['dominance-q-bank.vercel.app', 'localhost', '127.0.0.1'].includes(location.hostname);
}
async function saveItem(path) {
  if (!supportsPhotos() || !/^(img\/sc\/[a-zA-Z0-9_.-]+\.webp|data\/steeplechase\/[a-z]+\.json)$/.test(path)) throw Error('Invalid topic');
  const photo = path.startsWith('img/');
  const cache = await caches.open(photo ? TOPICS : CACHE);
  const hit = await cache.match(path);
  const valid = r => r && r.ok && !r.redirected && (r.headers.get('content-type') || '').startsWith(photo ? 'image/' : 'application/json');
  if (valid(hit)) return;
  const response = await fetch(path);
  if (!valid(response)) throw Error('Invalid response');
  await cache.put(path, response);
}

// Cache visited same-origin specimen images, not login HTML or redirects.
async function specimenImage(req, url) {
  const c = await caches.open(IMAGE_CACHE);
  const key = url.origin + url.pathname;
  const hit = await caches.match(key, {cacheName: TOPICS}) || await packed(req) || await c.match(key);
  if (hit && !url.searchParams.has('r')) return hit;
  try {
    const r = await fetch(req);
    if (r.ok && !r.redirected && /^image\//i.test(r.headers.get('content-type') || '')) {
      try {
        await c.put(key, r.clone());
        const keys = await c.keys();
        for (const old of keys.slice(0, Math.max(0, keys.length - IMAGE_LIMIT))) await c.delete(old);
      } catch (err) { /* full cache must never prevent a photo from displaying */ }
    }
    return r;
  } catch (err) { return hit || new Response('Specimen image unavailable offline', { status: 503 }); }
}
// A message from the sender (backend/push), or from the app itself while it is open in the background. While someone is looking at the
// app it is shown inside the app instead. A live challenge that has ended says so and opens nothing dead.
self.addEventListener('push', e => {
  let m = {}; try { m = e.data.json(); } catch (err) { } const late = m.until && Date.now() > m.until, to = /^#\/[A-Za-z0-9_.\/~%-]{0,160}$/.test(m.to || '') ? m.to : '#/home';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { const seen = l.find(c => c.visibilityState === 'visible'); if (seen) { if (!late) seen.postMessage({ type: 'TOLD', text: (m.title === 'DOMiNANCE' ? '' : m.title + '. ') + (m.body || '') }); if (!late) return; }
    return self.registration.showNotification(late && m.live ? 'That challenge has ended' : m.title || 'DOMiNANCE', { body: late && m.live ? 'Open Arena to send one back.' : m.body || 'Something new is waiting.', tag: m.tag || 'dq-daily', icon: './icons/icon-192.png', data: { to: late && m.live ? '#/arena' : to } }); }));
});
// It opens the page it is about, in the app window that is already there when there is one.
self.addEventListener('notificationclick', e => { e.notification.close(); const to = (e.notification.data || {}).to || '#/home'; e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { const c = l.find(x => !/\/(breakdowns\/|admin\.html)|[?&]staff=/.test(x.url)); if (!c) return self.clients.openWindow('./' + to); return c.focus().then(w => (w || c).postMessage({ type: 'OPEN', to })); })); });
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/breakdowns/') || url.pathname.endsWith('reports.html') || /\/admin\.(html|js|css)$/.test(url.pathname) || url.searchParams.has('staff') || url.pathname.startsWith('/data/packs/') || url.searchParams.has('h') || (url.pathname.startsWith('/data/') && url.searchParams.has('reportReview'))) return;
  // Keep protected preview behavior unchanged; production can cache visited specimen images.
  if (/\.(webp|png|jpe?g|gif|svg|ico)$/i.test(url.pathname)) {
    if (url.pathname.startsWith('/img/gsl/')) e.respondWith(packed(req).then(hit => hit || fetch(req)));
    else if (supportsPhotos() && url.pathname.startsWith('/img/sc/')) e.respondWith(specimenImage(req, url));
    else if (url.pathname.startsWith('/icons/') || url.pathname.startsWith('/img/hb1/') || url.pathname.startsWith('/img/agents/') || url.pathname.startsWith('/img/nova/')) e.respondWith(caches.open(CACHE).then(c => savedFirst(req,c)));
    return;
  }
    // Everything (page, app code, catalog, questions) opens from the saved copy at once and is refreshed in the
    // background. A new release installs a new worker with fresh files; the page reloads onto it (see app.js).
  e.respondWith(caches.open(CACHE).then(c => savedFirst(req, c)));
});
