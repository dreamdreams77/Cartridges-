// Takes the screenshots the README shows. Run, then copy the ones you want into docs/img/:
//   npm run build && VIEWPORT=desktop node tools/shot.mjs readme --script tools/scripts/readme-shots.mjs
const hold = (page, a, ms) =>
  page.evaluate(([a]) => window.__game.input.press(a), [a]).then(() => page.waitForTimeout(ms)).then(() => page.evaluate(([a]) => window.__game.input.release(a), [a]));

const warp = (page, map, spawn, at) =>
  page.evaluate(([map, spawn, at]) => {
    const w = window.__game.scenes.find(window.__game.scenes.top.constructor).world ?? window.__game.scenes.top.world;
    w.load(map, spawn);
    if (at) {
      w.player.x = at[0];
      w.player.y = at[1];
      w.camera.snap(w.player.x, w.player.y - 8, w.tiles.pxW, w.tiles.pxH);
    }
    w.banner = 0;
    w.toasts.length = 0;
  }, [map, spawn, at ?? null]);

export default async function (page, vp, { shot }) {
  if (vp.name !== 'desktop') return;
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__game));
  await page.waitForTimeout(1200);
  await shot('title');
  await hold(page, 'confirm', 120);
  await page.waitForTimeout(1800);
  await page.evaluate(() => {
    const w = window.__game.scenes.top.world;
    w.unlockHero('morrow');
    w.party.addXp(60);
    w.flags.add('entered_cartridge');
  });
  await warp(page, 'continue_town', 'arrival');
  await page.waitForTimeout(500);
  await shot('town');
  await warp(page, 'forest_deep', 'from_edge', [150, 190]);
  await page.waitForTimeout(400);
  await shot('forest');
  await warp(page, 'rootbound_library', 'entrance', [224, 470]);
  await page.waitForTimeout(300);
  await hold(page, 'up', 700);
  for (let i = 0; i < 2; i++) {
    await hold(page, 'attack', 90);
    await page.waitForTimeout(60);
    await hold(page, 'attack', 90);
    await page.waitForTimeout(60);
    await hold(page, 'attack', 90);
    await page.waitForTimeout(250);
  }
  await hold(page, 'attack', 90);
  await shot('combat');
  await warp(page, 'stag_hollow', 'arrival');
  // Read through the Stag's introduction, then give it a moment to wake.
  for (let i = 0; i < 40; i++) {
    const talking = await page.evaluate(() => window.__game.scenes.top.world.state === 'dialogue');
    if (!talking && i > 2) break;
    await hold(page, 'confirm', 40);
    await page.waitForTimeout(120);
  }
  await page.evaluate(() => {
    window.__game.scenes.top.world.combat.god = true;
  });
  // Once it has faded in, step up beside it and swing.
  await page.waitForFunction(() => window.__game.scenes.top.world.combat.enemies.find((e) => e.uid === 'stag')?.state !== 'intro');
  await page.evaluate(() => {
    const w = window.__game.scenes.top.world;
    const stag = w.combat.enemies.find((e) => e.uid === 'stag');
    w.player.x = stag.x - 34;
    w.player.y = stag.y + 6;
    w.player.facing = 'right';
    w.camera.snap(w.player.x, w.player.y - 8, w.tiles.pxW, w.tiles.pxH);
    window.__game.input.pulse('attack');
  });
  await page.waitForTimeout(140);
  await shot('stag');
  await warp(page, 'library_annex', 'entry');
  await page.waitForTimeout(400);
  await shot('annex');
  await hold(page, 'menu', 80);
  await page.waitForTimeout(300);
  await shot('menu');
  await hold(page, 'cancel', 80);
  await page.waitForTimeout(300);
  await warp(page, 'developers_room', 'arrival');
  await page.waitForTimeout(500);
  await shot('devroom');
  await page.evaluate(() => {
    const g = window.__game;
    g.settings.display = 'crt';
    g.applySettings();
  });
  await warp(page, 'forest_deep', 'from_edge', [150, 190]);
  await page.waitForTimeout(500);
  // The CRT picture is full of fine detail, so a JPEG keeps the repo small.
  await page.screenshot({ path: 'shots/readme-desktop-crt.jpg', type: 'jpeg', quality: 86 });
}
