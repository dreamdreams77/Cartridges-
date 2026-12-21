// New game, step to the console, open a conversation, then talk to Mabel in town.
//   node tools/shot.mjs talk --script tools/scripts/dialogue-check.mjs
export default async function (page, vp, { shot }) {
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__game));
  await page.waitForTimeout(300);
  await page.evaluate(() => { window.__game.input.press('confirm'); });
  await page.waitForTimeout(120);
  await page.evaluate(() => { window.__game.input.release('confirm'); });
  await page.waitForTimeout(300);
  // Walk up to the console and press confirm
  await page.evaluate(() => window.__game.input.press('up'));
  await page.waitForTimeout(700);
  await page.evaluate(() => window.__game.input.release('up'));
  await page.evaluate(() => window.__game.input.press('confirm'));
  await page.waitForTimeout(80);
  await page.evaluate(() => window.__game.input.release('confirm'));
  await page.waitForTimeout(1200);
  await shot('dialogue-console');
  await page.evaluate(() => {
    const w = window.__game.scenes.top.world;
    w.dialogue = null; w.state = 'play';
    w.load('continue_town', 'arrival');
    const m = w.npcs.find((n) => n.id === 'mabel');
    w.player.x = m.x + 14; w.player.y = m.y; w.player.facing = 'left';
    w.camera.snap(w.player.x, w.player.y - 8, w.tiles.pxW, w.tiles.pxH);
    w.banner = 0;
  });
  await page.waitForTimeout(300);
  await shot('near-mabel');
  await page.evaluate(() => window.__game.input.press('confirm'));
  await page.waitForTimeout(80);
  await page.evaluate(() => window.__game.input.release('confirm'));
  await page.waitForTimeout(1500);
  await shot('dialogue-mabel');
}
