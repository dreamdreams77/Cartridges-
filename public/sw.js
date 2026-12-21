/* Cartridge Zero service worker: makes the game work offline after the first visit.
 *
 * On install it downloads everything listed in precache.json (written by the
 * build). After that, pages and assets come from the cache first and are
 * refreshed quietly in the background, so an update arrives on the next visit
 * and a flaky connection never breaks a game in progress.
 *
 * Saves live in localStorage, not here, so clearing this cache never touches
 * anyone's progress.
 */
const CACHE = 'cartridge-zero-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      let list = ['./', './index.html', './manifest.webmanifest'];
      try {
        const res = await fetch('./precache.json', { cache: 'no-cache' });
        if (res.ok) list = list.concat(await res.json());
      } catch (_) {
        /* offline during install: the runtime cache below still fills as you play */
      }
      await cache.addAll([...new Set(list)]);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith('cartridge-zero-') && k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req, { ignoreSearch: true });
      const refresh = fetch(req)
        .then((res) => {
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => undefined);
      if (hit) {
        event.waitUntil(refresh);
        return hit;
      }
      const res = await refresh;
      if (res) return res;
      // Offline and never seen: fall back to the game itself for page loads.
      if (req.mode === 'navigate') {
        const shell = await cache.match('./index.html');
        if (shell) return shell;
      }
      return new Response('Offline', { status: 503, statusText: 'Offline' });
    })(),
  );
});
