// Open Infra Sales Dashboard — Service Worker
// Strategy:
//  - index.html + data.json: NETWORK-FIRST (always try to get the latest version;
//    fall back to cache only when offline). This is what makes the dashboard
//    self-updating without any manual refresh action needed.
//  - Everything else (icons, manifest): cache-first (rarely changes).
const CACHE_NAME = 'oi-dashboard-v3-1208h';
const SHELL_FILES = [
  './index.html',
  './manifest.json',
  './data.json',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', function(event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      return cache.addAll(SHELL_FILES).catch(function() {
        return Promise.resolve();
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(names) {
      return Promise.all(
        names.filter(function(n) { return n !== CACHE_NAME; })
             .map(function(n) { return caches.delete(n); })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function(event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var isDataJson = req.url.indexOf('data.json') !== -1;
  var isIndexHtml = req.url.indexOf('index.html') !== -1 || req.mode === 'navigate';
  var cacheKey = isDataJson ? req.url.split('?')[0] : req;

  if (isDataJson || isIndexHtml) {
    // Network-first: always fetch fresh when online, cache as offline fallback only.
    event.respondWith(
      fetch(req).then(function(res) {
        if (res && res.status === 200) {
          caches.open(CACHE_NAME).then(function(cache) { cache.put(cacheKey, res.clone()); });
        }
        return res;
      }).catch(function() {
        return caches.open(CACHE_NAME).then(function(cache) { return cache.match(cacheKey); });
      })
    );
    return;
  }

  // Everything else: cache-first, refresh in background.
  event.respondWith(
    caches.open(CACHE_NAME).then(function(cache) {
      return cache.match(req).then(function(cached) {
        var networkFetch = fetch(req).then(function(res) {
          if (res && res.status === 200) cache.put(req, res.clone());
          return res;
        }).catch(function() { return cached; });
        return cached || networkFetch;
      });
    })
  );
});
