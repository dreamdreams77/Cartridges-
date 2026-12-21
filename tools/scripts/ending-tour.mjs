// Plays the chapter ending and the Developer's Room.  VIEWPORT=desktop node tools/shot.mjs end --script tools/scripts/ending-tour.mjs
export default async function (page, vp, { shot }) {
  if (vp.name !== 'desktop') return;
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__game));
  await page.waitForTimeout(400);
  const tap = async (a) => {
    await page.evaluate((a) => window.__game.input.press(a), a);
    await page.waitForTimeout(80);
    await page.evaluate((a) => window.__game.input.release(a), a);
    await page.waitForTimeout(60);
  };
  await tap('confirm');
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const w = window.__game.scenes.top.world;
    w.unlockHero('morrow');
    w.load('stag_hollow', 'arrival');
    w.flags.add('stag.intro');
    w.flags.add('dead.stag');
    w.player.x = 200;
    w.player.y = 180;
    w.camera.snap(w.player.x, w.player.y - 8, w.tiles.pxW, w.tiles.pxH);
    w.banner = 0;
  });
  await page.waitForTimeout(400);
  await shot('after-1');
  for (let i = 0; i < 6; i++) await tap('confirm');
  await shot('after-2');
  for (let i = 0; i < 30; i++) await tap('confirm');
  await page.waitForTimeout(1500);
  await shot('ending-0');
  await page.waitForTimeout(2200);
  await shot('ending-1');
  await tap('confirm');
  await page.waitForTimeout(1500);
  await shot('ending-2');
  await page.waitForTimeout(2500);
  await tap('confirm');
  await page.waitForTimeout(1200);
  await shot('ending-3');
  await page.waitForTimeout(3000);
  await shot('credits-1');
  await page.waitForTimeout(4000);
  await shot('credits-2');
  // Developer's room
  await page.evaluate(() => {
    const w = window.__game.scenes.top.world ?? window.__game.scenes.top;
    if (w.load) {
      w.load('developers_room', 'arrival');
      w.banner = 0;
    }
  });
  await page.waitForTimeout(300);
  await shot('devroom');
}
