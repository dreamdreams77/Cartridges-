// Checks the touch layout in play: VIEWPORT=phone-landscape node tools/shot.mjs phone --script tools/scripts/phone-combat.mjs
export default async function (page, vp, { shot }) {
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__game));
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__game.input.press('confirm'));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__game.input.release('confirm'));
  await page.evaluate(() => {
    const w = window.__game.scenes.top.world;
    w.unlockHero('morrow');
    w.load('rootbound_library', 'entrance');
    w.player.x = 224;
    w.player.y = 440;
    w.camera.snap(w.player.x, w.player.y - 8, w.tiles.pxW, w.tiles.pxH);
    w.banner = 0;
    w.toasts.length = 0;
  });
  await page.waitForTimeout(600);
  await shot('hall');
}
