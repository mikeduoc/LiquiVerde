const cachePrefix = 'liquiverde-static-';
const cacheName = cachePrefix + precache.version;
const assets = new Set(precache.assets.map(({ path }) => path));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    try {
      await cache.addAll(precache.assets.map(({ path, integrity }) =>
        new Request(new URL(path, self.location.origin), {
          integrity, cache: 'reload', redirect: 'error', credentials: 'omit'
        })));
    } catch (error) {
      await caches.delete(cacheName);
      throw error;
    }
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(cachePrefix) && name !== cacheName).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const navigation = request.mode === 'navigate';
  const path = navigation && (url.pathname === '/' || url.pathname === '/index.html') ? '/index.html' : url.pathname;
  if (!assets.has(path) || (navigation && path !== '/index.html') || (!navigation && url.search)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return await cache.match(new URL(path, self.location.origin)) ?? fetch(request);
  })());
});
