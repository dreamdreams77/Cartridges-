// Drives the real game through Chapter 1 and takes screenshots, including live combat.
//   npm run build && VIEWPORT=desktop node tools/shot.mjs ch1 --script tools/scripts/chapter1-tour.mjs
const STOPS = [
  { name: 'forest-deep', map: 'forest_deep', spawn: 'from_edge', at: [150, 190] },
  { name: 'forest-library', map: 'forest_deep', spawn: 'from_library' },
  { name: 'lobby', map: 'rootbound_library', spawn: 'entrance' },
  { name: 'lobby-lamp', map: 'rootbound_library', spawn: 'lobby_lamp' },
  { name: 'hall', map: 'rootbound_library', spawn: 'entrance', at: [224, 440] },
  { name: 'stacks', map: 'rootbound_library', spawn: 'entrance', at: [224, 240] },
  { name: 'door', map: 'rootbound_library', spawn: 'from_hollow', at: [224, 160] },
  { name: 'annex', map: 'library_annex', spawn: 'entry' },
  { name: 'hollow', map: 'stag_hollow', spawn: 'arrival' },
];

const hold = (page, a, ms) =>
  page.evaluate(([a]) => window.__game.input.press(a), [a]).then(() => page.waitForTimeout(ms)).then(() => page.evaluate(([a]) => window.__game.input.release(a), [a]));

export default async function (page, vp, { shot }) {
  if (vp.name !== 'desktop') return;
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
    w.flags.add('entered_cartridge');
  });
  for (const s of STOPS) {
    await page.evaluate((s) => {
      const w = window.__game.scenes.top.world;
      w.load(s.map, s.spawn);
      if (s.at) {
        w.player.x = s.at[0];
        w.player.y = s.at[1];
        w.camera.snap(w.player.x, w.player.y - 8, w.tiles.pxW, w.tiles.pxH);
      }
      w.banner = 0;
    }, s);
    await page.waitForTimeout(250);
    await shot(s.name);
  }

  // A real fight in the hall: walk up to the enemies and swing.
  await page.evaluate(() => {
    const w = window.__game.scenes.top.world;
    w.load('rootbound_library', 'entrance');
    w.player.x = 224;
    w.player.y = 470;
    w.camera.snap(w.player.x, w.player.y - 8, w.tiles.pxW, w.tiles.pxH);
    w.banner = 0;
  });
  await hold(page, 'up', 700);
  await shot('fight-approach');
  for (let i = 0; i < 4; i++) {
    await hold(page, 'attack', 90);
    await page.waitForTimeout(60);
    await hold(page, 'attack', 90);
    await page.waitForTimeout(60);
    await hold(page, 'attack', 90);
    await shot(`fight-${i}`);
    await page.waitForTimeout(250);
  }
  await page.evaluate(() => window.__game.input.press('guard'));
  await page.waitForTimeout(300);
  await shot('guard');
  await page.evaluate(() => window.__game.input.release('guard'));

  // Swap to Morrow and fire.
  await hold(page, 'next', 80);
  await page.waitForTimeout(200);
  await page.evaluate(() => window.__game.input.press('attack'));
  await page.waitForTimeout(500);
  await shot('morrow');
  await page.evaluate(() => window.__game.input.release('attack'));

  // The Stag.
  await page.evaluate(() => {
    const w = window.__game.scenes.top.world;
    w.load('stag_hollow', 'arrival');
    w.flags.add('stag.intro');
    w.player.y = 230;
    w.camera.snap(w.player.x, w.player.y - 8, w.tiles.pxW, w.tiles.pxH);
    w.banner = 0;
  });
  await page.waitForTimeout(1500);
  await shot('stag-1');
  await hold(page, 'up', 700);
  await shot('stag-2');
  await page.waitForTimeout(1200);
  await shot('stag-3');
}
