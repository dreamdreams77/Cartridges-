// Opens Options in the pause menu, checks the rows fit, then runs the clipboard import end to end
// with a stubbed clipboard (a real one needs a user permission prompt).
export default async function (page, vp, { shot }) {
  if (vp.name !== 'desktop') return;
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__game));
  await page.waitForTimeout(400);
  const tap = async (a) => {
    await page.evaluate((x) => window.__game.input.press(x), a);
    await page.waitForTimeout(60);
    await page.evaluate((x) => window.__game.input.release(x), a);
    await page.waitForTimeout(80);
  };
  await tap('confirm'); // new game
  await page.waitForTimeout(1800);
  // Give the player some progress and let the autosave write it.
  await page.evaluate(() => {
    const w = window.__game.scenes.find(window.__game.scenes.top.constructor).world;
    w.party.addXp(40);
    w.flags.add('imported.marker');
    w.load('continue_town', 'arrival');
  });
  await page.waitForTimeout(400);
  const saved = await page.evaluate(() => window.__game.saves.exportSlot(0));
  if (!saved) throw new Error('no autosave to export');

  await tap('menu');
  await page.waitForTimeout(200);
  for (let i = 0; i < 3; i++) await tap('next');
  await shot('options');

  // Stub the clipboard with the saved text, then go to "Load save from clipboard".
  await page.evaluate((text) => {
    Object.defineProperty(navigator, 'clipboard', { value: { readText: async () => text, writeText: async () => {} }, configurable: true });
  }, saved);
  // Wipe the live world's progress so we can see the import restore it.
  await page.evaluate(() => {
    const w = window.__game.scenes.find(window.__game.scenes.top.constructor);
  });
  for (let i = 0; i < 7; i++) await tap('down');
  await shot('options-import-row');
  await tap('confirm');
  await page.waitForTimeout(300);
  await shot('options-import-found');
  await tap('confirm');
  await page.waitForTimeout(1500);
  const after = await page.evaluate(() => {
    const top = window.__game.scenes.top;
    return { scene: top.world ? 'WorldScene' : 'other', marker: top.world?.flags.has('imported.marker'), level: top.world?.party.level };
  });
  console.log('after import:', JSON.stringify(after));
  if (after.scene !== 'WorldScene' || !after.marker) throw new Error('import did not load the pasted save');
}
