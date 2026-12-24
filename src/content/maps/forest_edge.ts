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
// A branch heads east, deeper in
g.line([[15, 9], [23, 9]], 'l', 2);

const feature: PropPlacement[] = [
  { prop: 'ruin', x: 176, y: 196 },
  { prop: 'ruin', x: 146, y: 214 },
  { prop: 'sign', x: 208, y: 270 },
  { prop: 'sign', x: 184, y: 56 },
  { prop: 'stump', x: 100, y: 214 },
  { prop: 'stump', x: 232, y: 60 },
  { prop: 'rock', x: 226, y: 150 },
  { prop: 'rock', x: 60, y: 120 },
  { prop: 'mushrooms', x: 104, y: 236 },
  { prop: 'mushrooms', x: 250, y: 120 },
  { prop: 'mushrooms', x: 170, y: 108 },
  { prop: 'sign', x: 318, y: 192 },
];

const edge: PropPlacement[] = [];
for (let x = -8; x < W * 16; x += 20) {
  if (x > 100 && x < 275) continue; // void curtain
  edge.push({ prop: 'darkTree', x, y: 0 });
}
for (let y = 24; y < H * 16 - 24; y += 22) {
  edge.push({ prop: 'darkTree', x: -10, y });
  if (y > 112 && y < 190) continue; // the way east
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
  count: 34,
  props: ['darkTree', 'darkTree', 'darkTree', 'bush'],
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
  tint: { color: '#0e2a2e', alpha: 0.2 },
  props: [...edge, ...feature, ...strays],
  blocks: [
    tiles(0, 0, 5, 3),
    tiles(18, 0, 23, 3),
    tiles(6, 0, 17, 2),
    tiles(0, 4, 0, 19),
    tiles(23, 4, 23, 7),
    tiles(23, 12, 23, 19),
    tiles(1, 19, 10, 19),
    tiles(13, 19, 22, 19),
  ],
  spawns: [
    { id: 'from_town', x: 192, y: 294, facing: 'up' },
    { id: 'from_deep', x: 352, y: 168, facing: 'left' },
  ],
  exits: [
    { id: 'south_edge', rect: { x: 176, y: 304, w: 32, h: 16 }, to: 'continue_town', spawn: 'from_forest' },
    { id: 'east_branch', rect: { x: 372, y: 134, w: 12, h: 52 }, to: 'forest_deep', spawn: 'from_edge' },
  ],
  npcs: [
    { npc: 'wren', away: ['hall.lit', 'met_wren'], x: 150, y: 262, facing: 'right' },
    { npc: 'morrow', unless: 'morrow.joined', x: 138, y: 96, facing: 'down' },
  ],
  enemies: [
    { type: 'mossling', x: 120, y: 170 },
    { type: 'mossling', x: 250, y: 220 },
    { type: 'mossling', x: 302, y: 128 },
    { type: 'mossling', x: 230, y: 110 },
    { type: 'mossling', x: 90, y: 250 },
    { type: 'mossling', x: 320, y: 250 },
  ],
  interacts: [
    { id: 'sign_forest', rect: { x: 202, y: 274, w: 24, h: 20 }, dialogue: 'sign_forest' },
    { id: 'sign_curtain', rect: { x: 176, y: 66, w: 28, h: 20 }, dialogue: 'sign_curtain' },
    { id: 'ruin_a', rect: { x: 170, y: 206, w: 26, h: 22 }, dialogue: 'forest_ruin' },
    { id: 'ruin_b', rect: { x: 140, y: 224, w: 26, h: 22 }, dialogue: 'forest_ruin_b' },
    { id: 'sign_east', rect: { x: 322, y: 188, w: 28, h: 22 }, dialogue: 'sign_east' },
  ],
};
