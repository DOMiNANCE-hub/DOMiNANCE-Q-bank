/* DOMiNANCE Q Bank service worker.
   Files: saved copy first (instant start, even on slow data), refreshed in the background. Each release bumps CACHE,
   which clears old copies. The rest of the bank is fetched for offline use once the page is idle. */
const CACHE = 'dq-v154';
const CORE = ['./', './index.html', './styles.css', './app.js', './sc.js', './manifest.webmanifest', './data/catalog.json', './data/comments.json',
  './fonts/inter.woff2', './fonts/anton.woff2',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-180.png'];
const DATA = [
  './data/catalog.json', './data/steeplechase/past.json', './data/steeplechase/learn.json', './data/steeplechase/gross.json', './data/steeplechase/grossorig.json', './data/steeplechase/mcqopts.json', './data/steeplechase/mastery.json', './data/steeplechase/theory.json', './data/steeplechase/originals.json', './data/comments.json', './data/topic-groups.json', './data/topics.json',
  './data/past-questions.json',
  './data/physiology/cvs-curated.json',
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
  './data/physiology/senses-curated.json'];

self.addEventListener('install', e => {
  self.skipWaiting();
  // only the app shell on install; the question files are warmed later, one at a time, when the page is idle
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE).catch(() => {})));
});
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
let warming = false;
self.addEventListener('message', e => {
  if (!e.data) return;
  if (e.data.type === 'SKIP_WAITING') self.skipWaiting();
  // the page asks for this a few seconds after it has finished loading: fetch the rest of the bank
  // for offline use, one file at a time so it never competes with what the student is opening
  if (e.data.type === 'WARM' && !warming) {
    warming = true;
    e.waitUntil(caches.open(CACHE).then(async c => {
      for (const u of DATA) { try { if (!(await c.match(u, { ignoreSearch: true }))) { const r = await fetch(u); if (r.ok) await c.put(u, r); } } catch (err) {} }
    }));
  }
});

// Saved copy first, so opening a topic is instant; the network refreshes the copy in the background.
// Each release changes CACHE, so a new version always starts from fresh files.
function savedFirst(req, c) {
  const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; });
  return c.match(req, { ignoreSearch: true }).then(hit => { if (hit) { net.catch(() => {}); return hit; } return net; })
    .catch(() => caches.match('./index.html'));
}
// Pages, app code and the catalog: network first, falling back to the saved copy after 2.5 s on a slow connection.
function netFirst(req, c) {
  const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; });
  const saved = c.match(req, { ignoreSearch: true });
  const slow = new Promise(res => setTimeout(res, 2500)).then(() => saved).then(hit => hit || net);
  return Promise.race([net, slow]).catch(() => saved.then(hit => hit || net))
    .catch(() => caches.match('./index.html'));
}
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.endsWith('reports.html') || (url.pathname.startsWith('/data/') && url.searchParams.has('reportReview'))) return;
  // Photos go straight to the network (browser HTTP cache handles repeats); intercepting them broke loading on protected previews.
  if (/\.(webp|png|jpe?g|gif|svg|ico)$/i.test(url.pathname)) return;
    // Everything (page, app code, catalog, questions) opens from the saved copy at once and is refreshed in the
    // background. A new release installs a new worker with fresh files; the page reloads onto it (see app.js).
  e.respondWith(caches.open(CACHE).then(c => savedFirst(req, c)));
});
