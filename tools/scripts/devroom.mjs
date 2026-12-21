export default async function (page, vp, { shot }) {
  if (vp.name !== 'desktop') return;
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__game));
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__game.input.press('confirm'));
  await page.waitForTimeout(200);
  await page.evaluate(() => window.__game.input.release('confirm'));
  await page.evaluate(() => {
    const w = window.__game.scenes.top.world;
    w.load('developers_room', 'arrival');
    w.banner = 0;
  });
  await page.waitForTimeout(400);
  await shot('devroom');
}
