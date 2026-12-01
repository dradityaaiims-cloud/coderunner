// Built into dist/sw.js by vite.config.ts.
const CACHE = 'coderunner-__VERSION__'
const FILES = __FILES__

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(url => new Request(url, { cache: 'reload' })))))
})

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('coderunner-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()))
})

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return
  event.respondWith(caches.open(CACHE).then(async cache =>
    // ignoreVary: servers send "Vary: Origin", which would hide the cached scripts from the page.
    (await cache.match(event.request, { ignoreSearch: true, ignoreVary: true }))
    ?? (event.request.mode === 'navigate' ? (await cache.match('./index.html')) ?? fetch(event.request) : fetch(event.request))))
})
