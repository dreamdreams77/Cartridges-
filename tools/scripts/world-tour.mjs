// Starts a new game from the title, visits each map and takes a screenshot.
//   node tools/shot.mjs tour --script tools/scripts/world-tour.mjs
const STOPS = [
  { name: 'studio', map: 'studio_office', spawn: 'start' },
  { name: 'town-arrival', map: 'continue_town', spawn: 'arrival' },
  { name: 'town-plaza', map: 'continue_town', spawn: 'arrival', at: [240, 210] },
  { name: 'town-gate', map: 'continue_town', spawn: 'from_forest' },
  { name: 'forest-entry', map: 'forest_edge', spawn: 'from_town' },
  { name: 'forest-end', map: 'forest_edge', spawn: 'from_town', at: [150, 70] },
];

export default async function (page, vp, { shot }) {
  if (vp.name !== 'desktop') return;
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__game));
  await page.waitForTimeout(400);
  await shot('title');
  await page.evaluate(() => window.__game.input.press('confirm'));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__game.input.release('confirm'));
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
}
