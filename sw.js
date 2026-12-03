/* DOMiNANCE Q Bank service worker.
   Shell + questions: network first when online (so a fresh launch shows the latest),
   cached copy when offline. The whole bank is precached on install, so it works fully
   offline after the first visit. Images: cache first (file names never change). */
const CACHE = 'dq-v103';
const CORE = ['./', './index.html', './styles.css', './app.js', './sc.js', './manifest.webmanifest',
  './fonts/inter.woff2', './fonts/anton.woff2',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-180.png'];
const DATA = [
  './data/catalog.json', './data/steeplechase/past.json', './data/steeplechase/learn.json', './data/steeplechase/gross.json', './data/steeplechase/grossorig.json', './data/steeplechase/theory.json', './data/steeplechase/originals.json', './data/comments.json', './data/topic-groups.json', './data/topics.json',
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
  e.waitUntil(caches.open(CACHE).then(c =>
    c.addAll(CORE).catch(() => {}).then(() =>
      Promise.allSettled(DATA.map(u => fetch(u).then(r => { if (r.ok) return c.put(u, r); }))))));
});
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('message', e => { if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); });

// Network first, but never make the student wait on a slow connection: if the network has not
// answered within 1.2 s and a saved copy exists, show the saved copy now; the network reply still
// refreshes the cache for next time.
function netFirst(req, c) {
  const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; });
  const saved = c.match(req, { ignoreSearch: true });
  const slow = new Promise(res => setTimeout(res, 1200)).then(() => saved).then(hit => hit || net);
  return Promise.race([net, slow]).catch(() => saved.then(hit => hit || net))
    .catch(() => caches.match('./index.html'));
}
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.endsWith('reports.html')) return;
  // Photos go straight to the network (browser HTTP cache handles repeats); intercepting them broke loading on protected previews.
  if (/\.(webp|png|jpe?g|gif|svg|ico)$/i.test(url.pathname)) return;
  e.respondWith(caches.open(CACHE).then(c => netFirst(req, c)));
});
