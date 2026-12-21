// Reads the notes on the desk in the Developer's Room, to check the build log fits the dialogue box.
export default async function (page, vp, { shot }) {
  if (vp.name !== 'desktop') return;
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__game));
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__game.input.press('confirm'));
  await page.waitForTimeout(150);
  await page.evaluate(() => window.__game.input.release('confirm'));
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const w = window.__game.scenes.top.world;
    w.load('developers_room', 'arrival');
    w.banner = 0;
    w.player.x = 64;
    w.player.y = 112;
    w.player.facing = 'up';
  });
  await page.waitForTimeout(300);
  const tap = async () => {
    await page.evaluate(() => window.__game.input.press('confirm'));
    await page.waitForTimeout(50);
    await page.evaluate(() => window.__game.input.release('confirm'));
  };
  await tap();
  for (let i = 0; i < 8; i++) {
    const open = await page.evaluate(() => Boolean(window.__game.scenes.top.world.dialogue && !window.__game.scenes.top.world.dialogue.isClosed));
    if (!open) break;
    // Wait for the page to finish typing.
    await page.waitForFunction(() => {
      const d = window.__game.scenes.top.world.dialogue;
      return !d || d.isClosed || d.lineComplete;
    }, null, { timeout: 8000 }).catch(() => {});
    await shot(`page${i}`);
    await tap();
    await page.waitForTimeout(150);
  }
}
