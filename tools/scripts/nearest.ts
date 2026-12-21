import { Rng } from '../../src/core/rng';
import { World } from '../../src/world/world';
import { WORLD_CONTENT } from '../../src/content';

/** Usage: nearest.ts map x y  -> closest walkable point on a 2px grid, handy when nudging placements. */
const [map, xs, ys] = process.argv.slice(2);
const w = new World(WORLD_CONTENT, new Rng(1));
const def = WORLD_CONTENT.maps[map as string];
if (!def) throw new Error(`no map ${map}`);
w.load(map as string, def.spawns[0]!.id);
const x = Number(xs);
const y = Number(ys);
let best: [number, number] | null = null;
let bd = 1e9;
for (let dx = -40; dx <= 40; dx += 2) {
  for (let dy = -40; dy <= 40; dy += 2) {
    if (!w.walkableAt(x + dx, y + dy)) continue;
    // want some clearance, not hugging a wall
    if (![[6, 0], [-6, 0], [0, 6], [0, -6]].every(([a, b]) => w.walkableAt(x + dx + (a as number), y + dy + (b as number)))) continue;
    const d = Math.hypot(dx, dy);
    if (d < bd) {
      bd = d;
      best = [x + dx, y + dy];
    }
  }
}
console.log(best ? `${best[0]},${best[1]}` : 'none');
