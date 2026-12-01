// Built into dist/sw.js by vite.config.ts.
const CACHE = 'coderunner-__VERSION__'
const FILES = __FILES__

self.addEventListener('install', event => {
  // Take over at once: an installed phone app may never close all its windows.
  self.skipWaiting()
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(url => new Request(url, { cache: 'reload' })))))
})

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    // Keep two earlier versions: a page still running one must be able to load its remaining files.
    .then(keys => Promise.all(keys.filter(k => k.startsWith('coderunner-') && k !== CACHE).slice(0, -2).map(k => caches.delete(k))))
    .then(() => self.clients.claim()))
})

const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return
  // Google Fonts are kept after first use, so the typeface survives offline.
  if (FONTS.test(event.request.url)) {
    return event.respondWith(caches.open('fonts-v1').then(async cache => {
      const hit = await cache.match(event.request, { ignoreVary: true })
      if (hit) return hit
      const response = await fetch(event.request)
      if (response.ok) await cache.put(event.request, response.clone())
      return response
    }))
  }
  event.respondWith(caches.open(CACHE).then(async cache =>
    // ignoreVary: servers send "Vary: Origin", which would hide the cached scripts from the page.
    (await cache.match(event.request, { ignoreSearch: true, ignoreVary: true }))
    ?? (event.request.mode === 'navigate'
      ? (await cache.match('./index.html')) ?? fetch(event.request)
      : (await caches.match(event.request, { ignoreVary: true })) ?? fetch(event.request))))
})
