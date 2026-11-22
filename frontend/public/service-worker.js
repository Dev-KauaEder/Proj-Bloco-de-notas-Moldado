const CACHE_PREFIX = 'mep-pwa-static-';
const CACHE_VERSION = '__BUILD_VERSION__';
const STATIC_CACHE = `${CACHE_PREFIX}${CACHE_VERSION}`;
const PRECACHE_URLS = __PRECACHE_URLS__;
const OFFLINE_URL = '/offline.html';
const APP_DOCUMENT = '/meu-espaco-original.html';
const STATIC_URLS = new Set(PRECACHE_URLS);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(STATIC_CACHE);
    await Promise.all(PRECACHE_URLS.map(async url => {
      const response = await fetch(url, { cache: 'reload', credentials: 'same-origin' });
      if (!response.ok || response.type === 'opaque') {
        throw new Error(`Não foi possível preparar o recurso PWA: ${url} (${response.status})`);
      }
      await cache.put(url, response);
    }));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter(name => name.startsWith(CACHE_PREFIX) && name !== STATIC_CACHE)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);

  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
    event.respondWith(fetch(request, { cache: 'no-store' }));
    return;
  }

  if (url.origin !== self.location.origin) {
    event.respondWith(fetch(request, { cache: 'no-store' }));
    return;
  }

  if (request.method !== 'GET') return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        return await fetch(request, { cache: 'no-store' });
      } catch {
        const cache = await caches.open(STATIC_CACHE);
        if (url.pathname === APP_DOCUMENT) {
          const cachedDocument = await cache.match(APP_DOCUMENT);
          if (cachedDocument) return cachedDocument;
        }
        const offlinePage = await cache.match(OFFLINE_URL);
        if (offlinePage) return offlinePage;
        return new Response('Sem conexão. Conecte-se à internet e tente novamente.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      }
    })());
    return;
  }

  const cacheUrl = `${url.pathname}${url.search}`;
  if (!STATIC_URLS.has(cacheUrl)) return;

  event.respondWith((async () => {
    const cache = await caches.open(STATIC_CACHE);
    const cachedResponse = await cache.match(cacheUrl);
    if (cachedResponse) return cachedResponse;
    return fetch(request);
  })());
});
