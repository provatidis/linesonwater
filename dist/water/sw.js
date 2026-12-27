// This was the address of the first page while it was on trial. Browsers that visited it then still
// have a helper here that opens it without the internet. This one takes its place and says goodbye.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(names => Promise.all(names.filter(name => name.startsWith('lines-on-water-')).map(name => caches.delete(name))))
    .then(() => self.registration.unregister()));
});
