import type { MapDef, PropPlacement } from '../../world/types';
import { Grid, tiles, scatter } from './build';

/**
 * The Green Memory, near edge. 24 x 20 tiles.
 * A path of fallen leaves that winds north to a curtain of void, where the
 * world has simply not been remembered yet.
 */
const W = 24;
const H = 20;
const g = new Grid(W, H, ';');

const PATH: Array<[number, number]> = [[11, 19], [11, 14], [15, 14], [15, 9], [9, 9], [9, 3]];
g.line(PATH, 'l', 2);
g.rect(6, 0, 17, 2, 'v');
// A clearing at the first bend
g.rect(8, 12, 13, 16, 'l');

const feature: PropPlacement[] = [
  { prop: 'ruin', x: 176, y: 196 },
  { prop: 'ruin', x: 146, y: 214 },
  { prop: 'sign', x: 208, y: 270 },
  { prop: 'sign', x: 184, y: 56 },
  { prop: 'stump', x: 100, y: 214 },
  { prop: 'rock', x: 226, y: 150 },
  { prop: 'rock', x: 60, y: 120 },
  { prop: 'mushrooms', x: 104, y: 236 },
  { prop: 'mushrooms', x: 250, y: 120 },
  { prop: 'mushrooms', x: 170, y: 108 },
];

const edge: PropPlacement[] = [];
for (let x = -8; x < W * 16; x += 20) {
  if (x > 100 && x < 275) continue; // void curtain
  edge.push({ prop: 'darkTree', x, y: 0 });
}
for (let y = 24; y < H * 16 - 24; y += 22) {
  edge.push({ prop: 'darkTree', x: -10, y });
  edge.push({ prop: 'darkTree', x: W * 16 - 14, y });
}
for (let x = -8; x < W * 16; x += 22) {
  if (x > 160 && x < 215) continue; // path out
  edge.push({ prop: 'darkTree', x, y: H * 16 - 30 });
}

const free = (tx: number, ty: number): boolean => {
  const c = g.get(tx, ty);
  if (c === 'l' || c === 'v') return false;
  return tx > 1 && tx < W - 2 && ty > 3 && ty < H - 3;
};
const strays = scatter({
  seed: 77,
  count: 22,
  props: ['darkTree', 'darkTree', 'bush', 'stump'],
  region: [2, 4, W - 3, H - 4],
  size: 24,
  allow: free,
  spacing: 30,
  existing: [...feature, ...edge],
});

export const FOREST_EDGE: MapDef = {
  id: 'forest_edge',
  name: 'Green Memory',
  w: W,
  h: H,
  ground: g.rows(),
  look: 'rook',
  tint: { color: '#0e2a2e', alpha: 0.3 },
  props: [...edge, ...feature, ...strays],
  blocks: [
    tiles(0, 0, 5, 3),
    tiles(18, 0, 23, 3),
    tiles(6, 0, 17, 2),
    tiles(0, 4, 0, 19),
    tiles(23, 4, 23, 19),
    tiles(1, 19, 10, 19),
    tiles(13, 19, 22, 19),
  ],
  spawns: [
    { id: 'from_town', x: 192, y: 294, facing: 'up' },
  ],
  exits: [{ id: 'south_edge', rect: { x: 176, y: 304, w: 32, h: 16 }, to: 'continue_town', spawn: 'from_forest' }],
  interacts: [
    { id: 'sign_forest', rect: { x: 202, y: 274, w: 24, h: 20 }, dialogue: 'sign_forest' },
    { id: 'sign_curtain', rect: { x: 176, y: 66, w: 28, h: 20 }, dialogue: 'sign_curtain' },
    { id: 'ruin_a', rect: { x: 170, y: 206, w: 26, h: 22 }, dialogue: 'forest_ruin' },
    { id: 'ruin_b', rect: { x: 140, y: 224, w: 26, h: 22 }, dialogue: 'forest_ruin_b' },
  ],
};
