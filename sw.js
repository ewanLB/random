// Lets the page open without a network, once it has been opened with one.
//
// Being online always wins: the page itself is asked for from the network first, so nobody
// is left on an old version by this file. A release is stored whole or not at all, so an
// offline copy never mixes a new page with old scripts.
//
// `npm run stamp` fills in these two; do not edit them by hand.
const RELEASE = '42bd0426';
const FILES = [
  './',
  'styles.css?v=e61b77fe',
  'theme.js?v=c64a8360',
  'gacha.js?v=49f0db4c',
  'wheel.js?v=807d33bb',
  'manifest.webmanifest',
  'favicon.svg',
  'apple-touch-icon.png',
  'icon-192.png',
  'clap.m4a'
];

const PREFIX = 'random-wheel-';
const CACHE = `${PREFIX}${RELEASE}`;
const FONTS = `${PREFIX}fonts`;
const PAGE_TIMEOUT = 4000;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // GitHub Pages lets browsers reuse a file for ten minutes; a release needs today's.
    await cache.addAll(FILES.map(file => new Request(file, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // Other projects on the same github.io address share this storage: touch only our own.
    const old = (await caches.keys()).filter(name => name.startsWith(PREFIX) && name !== CACHE && name !== FONTS);
    await Promise.all(old.map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (request.mode === 'navigate') event.respondWith(page(request));
  else if (url.origin === location.origin) event.respondWith(file(request));
  else if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) event.respondWith(font(event));
});

async function page(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request, { signal: AbortSignal.timeout(PAGE_TIMEOUT) });
    if (response.status < 500) return response;
  } catch (err) { /* offline, or as good as */ }
  return (await cache.match('./')) || fetch(request);
}

async function file(request) {
  const cache = await caches.open(CACHE);
  // The address of every stored script and stylesheet names its version, so a match is
  // always the right one.
  const stored = await cache.match(request.url);
  if (!stored) return fetch(request);
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') || '');
  return range ? slice(stored, range) : stored;
}

// Safari asks for sound in pieces and refuses to play it when sent the whole file.
async function slice(response, [, from, to]) {
  const body = await response.arrayBuffer();
  const start = Number(from);
  const end = to ? Math.min(Number(to), body.byteLength - 1) : body.byteLength - 1;
  return new Response(body.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': response.headers.get('Content-Type'),
      'Content-Range': `bytes ${start}-${end}/${body.byteLength}`,
      'Accept-Ranges': 'bytes'
    }
  });
}

// Fonts are stored as they are used: the Chinese one comes in over a hundred pieces.
async function font(event) {
  const { url } = event.request;
  const cache = await caches.open(FONTS);
  const stored = await cache.match(url);
  if (stored) return stored;
  const response = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (response.ok) event.waitUntil(cache.put(url, response.clone()));
  return response;
}
