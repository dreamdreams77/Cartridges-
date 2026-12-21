// Opens the pause menu on each tab and measures every music track offline.
//   VIEWPORT=desktop node tools/shot.mjs menu --script tools/scripts/menu-tour.mjs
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
    await page.waitForTimeout(80);
  };
  await tap('confirm');
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const w = window.__game.scenes.top.world;
    w.unlockHero('morrow');
    w.give({ item: 'leafcutter' });
    w.give({ item: 'moss_charm' });
    w.give({ item: 'lantern_patch' });
    w.give({ item: 'overclock' });
    w.startQuest('lantern');
    w.startQuest('moss');
    w.startQuest('markers');
    w.flags.add('q.names.started');
    w.party.give('name_fragment', 2);
    w.refreshQuests();
    w.load('continue_town', 'arrival');
    w.banner = 0;
    w.toasts.length = 0;
  });
  await page.waitForTimeout(300);
  await tap('menu');
  await page.waitForTimeout(300);
  await shot('party');
  await tap('down');
  await tap('confirm');
  await shot('party-cycled');
  await tap('next');
  await shot('chips');
  await tap('next');
  await shot('quests');
  await tap('next');
  await shot('options');
  await tap('menu');
  await page.waitForTimeout(300);
  const r = await page.evaluate(async () => {
    const out = {};
    for (const id of ['title', 'town', 'forest', 'library', 'stag', 'ending', 'devroom', 'studio']) out[id] = await window.__game.audio.measure(id, 20);
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
}
