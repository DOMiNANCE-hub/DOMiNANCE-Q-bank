/* DOMiNANCE Breakdowns — offline reading (service worker).
 * Built by build.py from sw-template.js, which fills in the version and the app-shell file list.
 * - The app shell is saved on install, so the site opens without a connection.
 * - Every chapter a student opens is kept; "Save all chapters" stores the rest.
 * - Versioned files (content/*, *.js?v=, *.css?v=) never change, so they are served from the cache first.
 * - Pages always try the network first, so new content appears as soon as it is published. */
'use strict';
const VERSION = '79a86203c5';
const SHELL = ["./", "assets/fonts/inter.woff2", "styles.css?v=12fe0d88f0", "content/index.js?v=58b5db3149", "shell.js?v=0116ec22cf", "place.js?v=40cfe3cd5f", "art.js?v=eb6cbbee0e", "app.js?v=8d25ccf2ee", "mobile-ui.js?v=f275e36713", "offline.js?v=f013519c40", "reader.js?v=dc4b092781", "feedback.js?v=377ae94ca4", "figures.js?v=ff998896a1", "teaching-widgets.js?v=4dc01d2c63", "tools.js?v=12c365becf", "glossary.js?v=f488a4b2a0", "media.js?v=173e4f0479", "image-viewer.js?v=52914a2cbb"];
const SHELL_CACHE = 'dom-shell-' + VERSION;
const CONTENT_CACHE = 'dom-content';       // chapters, widgets, images: kept across versions (file names are versioned)
const HOME = new URL('./', self.location.href).pathname;   // '/' on this site, '/breakdowns/' inside the app
const IMAGE_HOSTS = ['commons.wikimedia.org', 'upload.wikimedia.org'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(SHELL_CACHE).then(c => c.addAll(SHELL)));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('dom-shell-') && key !== SHELL_CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data === 'skip-waiting') self.skipWaiting();
});

const versioned = url => url.origin === self.location.origin && (url.pathname.startsWith(HOME + 'content/') || url.searchParams.has('v'));
const localAsset = url => url.origin === self.location.origin && url.pathname.startsWith(HOME + 'assets/');

async function cacheFirst(request, cacheName) {
  const hit = await caches.match(request);
  if (hit) return hit;
  let response;
  try { response = await fetch(request); }
  catch (error) {
    const older = await olderCopy(request.url);   // offline just after an update: the version already on the device
    if (older) return older;
    throw error;
  }
  if (response.ok) (await caches.open(cacheName)).put(request, response.clone());
  return response;
}
// content/<name>.<hash>.js: any saved version of the same chapter or test.
async function olderCopy(href) {
  const name = u => (new URL(u).pathname.match(/\/content\/([\w-]+)\.[0-9a-f]+\.js$/) || [])[1];
  const wanted = name(href);
  if (!wanted) return null;
  const cache = await caches.open(CONTENT_CACHE);
  const key = (await cache.keys()).reverse().find(r => name(r.url) === wanted);
  return key ? cache.match(key) : null;
}

async function networkFirstPage(request) {
  try {
    const response = await fetch(request);
    const path = new URL(request.url).pathname;
    if (response.ok && (path === HOME || path === HOME + 'index.html')) (await caches.open(SHELL_CACHE)).put(HOME, response.clone());   // only the app page itself
    return response;
  } catch {
    return (await caches.match(HOME)) || (await caches.match(HOME + 'index.html')) || Response.error();
  }
}

// Wikimedia images: fetched with CORS so they can be stored compactly; if that fails, the browser loads them normally.
async function image(request) {
  const hit = await caches.match(request.url);
  if (hit) return hit;
  try {
    const response = await fetch(request.url, {mode: 'cors', credentials: 'omit'});
    if (response.ok && response.type !== 'opaque') (await caches.open(CONTENT_CACHE)).put(request.url, response.clone());
    return response;
  } catch {
    return fetch(request);
  }
}

self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (request.mode === 'navigate') { event.respondWith(networkFirstPage(request)); return; }
  if (versioned(url)) { event.respondWith(cacheFirst(request, CONTENT_CACHE)); return; }
  if (localAsset(url) && !request.headers.has('range')) { event.respondWith(cacheFirst(request, CONTENT_CACHE)); return; }
  if (IMAGE_HOSTS.includes(url.hostname) && request.destination === 'image') { event.respondWith(image(request)); return; }
});
