// Proves the game loads with the network cut, after one online visit.
//   VIEWPORT=desktop node tools/shot.mjs offline --script tools/scripts/offline-check.mjs
export default async function (page, vp) {
  if (vp.name !== 'desktop') return;
  const ready = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    for (let i = 0; i < 50 && !navigator.serviceWorker.controller; i++) await new Promise((r) => setTimeout(r, 100));
    const keys = await caches.keys();
    const cache = await caches.open(keys[0]);
    return { active: Boolean(reg.active), controlled: Boolean(navigator.serviceWorker.controller), cached: (await cache.keys()).map((r) => new URL(r.url).pathname) };
  });
  console.log('service worker:', JSON.stringify(ready));
  if (!ready.active || ready.cached.length < 5) throw new Error('service worker did not precache the game');
  await page.context().setOffline(true);
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__game), null, { timeout: 8000 });
  const title = await page.evaluate(() => document.title);
  console.log('offline reload ok:', title);
  await page.context().setOffline(false);
}
