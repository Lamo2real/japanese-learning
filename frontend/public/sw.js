// App shell cache: the app opens offline. API calls always go to the network.
// shortcut: lessons finished offline are not queued; add a retry queue if offline use matters.
const CACHE = 'kp-v1'
self.addEventListener('install', (e) => { self.skipWaiting() })
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/downloads/') || e.request.headers.has('range')) return
  const isPage = e.request.mode === 'navigate'
  e.respondWith(
    fetch(isPage ? '/index.html' : e.request)
      .then((r) => { const copy = r.clone(); if (r.status === 200) caches.open(CACHE).then((c) => c.put(isPage ? '/index.html' : e.request, copy)); return r })
      .catch(() => caches.match(isPage ? '/index.html' : e.request)),
  )
})
