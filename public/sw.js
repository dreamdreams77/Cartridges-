/* Cartridge Zero service worker: makes the game work offline after the first visit.
 *
 * Each release is one complete set of files in a cache of its own. The build fills in the BUILD
 * line, so this file changes with every release. That is what makes a browser notice an update: it
 * then downloads the whole new set in the background, and only when all of it has arrived does the
 * next visit switch over. A page and its script can never come from two different releases.
 *
 * Saves live in localStorage, not here, so clearing this cache never touches
 * anyone's progress.
 */
const BUILD = { version: 'dev', files: ['./index.html', './manifest.webmanifest'], usedByPage: [] };
const CACHE = `cartridge-zero-${BUILD.version}`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // All or nothing: if one file fails, the old release stays and the next visit tries again.
      await cache.addAll(['./', ...BUILD.files].map((url) => new Request(url, { cache: 'no-cache' })));
      // Mid-deploy a server can still hand out the previous page. Do not keep that mix.
      for (const url of ['./', './index.html']) {
        const page = await (await cache.match(url)).text();
        if (!BUILD.usedByPage.every((file) => page.includes(file))) throw new Error('page and files are from different releases');
      }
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
      if (hit) return hit;
      try {
        return await fetch(req);
      } catch (_) {
        // Offline and not part of the game: page loads still get the game itself.
        const shell = req.mode === 'navigate' && (await cache.match('./index.html'));
        return shell || new Response('Offline', { status: 503, statusText: 'Offline' });
      }
    })(),
  );
});
