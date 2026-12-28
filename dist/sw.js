// Lets the first page open without the internet, and leaves every other page alone. It always asks
// for the newest version first, and only uses the copy kept in this browser when none comes. It
// keeps the app's own files and nothing else.
const KEPT = 'first-page-7';
const FILES = [
  './', 'manifest.webmanifest', 'timer.mjs',
  'water/water.css', 'water/water.mjs', 'water/hours.mjs', 'water/measure.mjs', 'water/scene.mjs', 'water/river.mjs', 'water/light.mjs', 'water/sound.mjs',
  'water/letters-latin.woff2', 'water/letters-greek.woff2', 'water/logo.svg', 'water/logo-192.png', 'water/logo-512.png',
  'sea/lines.mjs', 'sit/link.mjs', 'sit/words.mjs', 'sit/page.mjs', 'sit/bell.mjs', 'sit/hall.mjs', 'sit/sea.mjs', 'sit/hum.mjs', 'sit/dawn.mjs', 'sit/places.mjs',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(KEPT).then(kept => kept.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(names => Promise.all(names.filter(name => name.startsWith('first-page-') && name !== KEPT).map(name => caches.delete(name))))
    .then(() => self.clients.claim()));
});

async function find(request) {
  const kept = await caches.open(KEPT);
  const copy = await kept.match(request, { ignoreSearch: true });
  const newest = fetch(request).then(response => {
    if (copy && response.ok) kept.put(request, response.clone());
    return response;
  });
  if (!copy) return newest;
  // A connection that hangs is no better than none.
  const patience = new Promise(resolve => { setTimeout(() => resolve(copy), 3000); });
  return Promise.race([newest, patience]).catch(() => copy);
}
async function answer({ request, clientId }) {
  const page = request.mode === 'navigate' ? request.url : (await self.clients.get(clientId))?.url;
  return page && new URL(page).pathname === new URL('./', self.location).pathname ? find(request) : fetch(request);
}
self.addEventListener('fetch', event => {
  const { method, url } = event.request;
  if (method === 'GET' && url.startsWith(self.location.origin)) event.respondWith(answer(event));
});
