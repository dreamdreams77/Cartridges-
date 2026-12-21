/**
 * Before and after screenshots of the touch controls, from real-touch Chromium (emulated, not a phone).
 *
 *   node tools/scripts/touch-shots.mjs --dist=dist-before --tag=before
 *   node tools/scripts/touch-shots.mjs --dist=dist        --tag=after
 *
 * Writes docs/img/mobile/<tag>-<scene>-<view>.png
 */
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lab } from '../lab.mjs';

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const dist = arg('dist', 'dist');
const tag = arg('tag', 'after');
const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const out = join(root, 'docs', 'img', 'mobile');
await mkdir(out, { recursive: true });

const VIEWS = [
  { name: 'landscape-small', w: 667, h: 375 }, // iPhone SE sized: the tightest landscape
  { name: 'landscape', w: 915, h: 412 }, // Pixel 7 sized
  { name: 'portrait', w: 412, h: 915 }, // Pixel 7 sized
];
const mid = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

for (const v of VIEWS) {
  const L = await lab({ width: v.w, height: v.h, dpr: 1, dist, outDir: out });
  const { fingers: F, page } = L;
  const snap = (scene) => page.screenshot({ path: join(out, `${tag}-${scene}-${v.name}.png`) });

  // a fight: hero and two mosslings, in the forest
  await L.newGame({ map: 'forest_edge', spawn: 'from_town', morrow: true });
  await page.evaluate(() => {
    const w = window.__game.scenes.top.world;
    w.combat.god = true;
    w.combat.enemies.length = 0;
    w.player.x = 243;
    w.player.y = 228;
    w.camera.snap(w.player.x, w.player.y - 8, w.tiles.pxW, w.tiles.pxH);
    w.banner = 0;
    w.toasts.length = 0;
    for (const [dx, dy] of [[34, -14], [-30, 6]]) {
      const e = w.combat.spawnEnemy('mossling', 243 + dx, 228 + dy);
      e.def = { ...e.def, update() {} };
    }
  });
  await L.wait(400);
  await snap('play');

  if (tag === 'after') {
    // a finger steering: the marker shows where the drag is anchored
    const from = { x: Math.round(v.w * 0.22), y: Math.round(v.h * 0.66) };
    await F.drag(1, from, { x: from.x + 40, y: from.y + 16 }, 6, 16);
    await L.wait(120);
    await snap('steering');
    await F.up(1);
    // tap an enemy: the hero walks over and swings
    const e = await page.evaluate(() => {
      const g = window.__game;
      const w = g.scenes.top.world;
      const en = w.combat.enemies[0];
      const r = g.screen.canvas.getBoundingClientRect();
      return { x: r.left + ((en.x - w.camera.x) / 320) * r.width, y: r.top + ((en.y - 5 - w.camera.y) / 180) * r.height };
    });
    await F.tap(1, e.x, e.y, 40);
    await L.wait(380);
    await snap('tap-attack');
    await L.wait(1200);
  }

  // a conversation
  await page.evaluate(() => {
    const w = window.__game.scenes.top.world;
    w.combat.enemies.length = 0;
    w.startDialogue('forest_ruin', null);
  });
  await L.wait(3200);
  await snap('dialogue');
  await page.evaluate(() => {
    const w = window.__game.scenes.top.world;
    while (w.state === 'dialogue') w.update({ move: { x: 0, y: 0 }, held: 0, pressed: 1 << 4, released: 0 });
  });
  await L.wait(300);

  // the pause menu on Options
  const R = await L.rects();
  await F.tap(1, mid(R.Menu).x, mid(R.Menu).y, 50);
  await L.wait(300);
  await page.evaluate(() => {
    window.__game.scenes.top.tab = 3;
    window.__game.scenes.top.cursor = 0;
  });
  await L.wait(300);
  await snap('menu');
  await L.close();
  console.log(`${tag} ${v.name} done`);
}
