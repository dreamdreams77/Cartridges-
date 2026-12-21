import type { MapDef, PropPlacement } from '../../world/types';
import { Grid, tiles } from './build';

/**
 * The Stag's Hollow. 24 x 20 tiles, one open clearing ringed with trees and
 * the stumps of a place that used to be something. Nothing in the middle:
 * the Stag needs room to charge, and so do you.
 */
const W = 24;
const H = 20;
const g = new Grid(W, H, ';');
// Darker moss for the arena, with drifts of fallen leaves rather than a ruled border.
g.rect(4, 3, 19, 16, 'M');
for (let y = 3; y <= 16; y++) {
  for (let x = 4; x <= 19; x++) {
    const edge = x === 4 || x === 19 || y === 3 || y === 16;
    const h = (x * 73 + y * 151 + x * y * 7) % 11;
    if (edge ? h < 5 : h === 0) g.set(x, y, 'l');
  }
}
g.line([[11, 19], [11, 15]], 'd', 2);

const feature: PropPlacement[] = [
  { prop: 'ruin', x: 40, y: 56 },
  { prop: 'ruin', x: 322, y: 56 },
  { prop: 'ruin', x: 34, y: 220 },
  { prop: 'ruin', x: 328, y: 222 },
  { prop: 'stump', x: 60, y: 120 },
  { prop: 'stump', x: 312, y: 150 },
  { prop: 'rock', x: 70, y: 246 },
  { prop: 'rock', x: 300, y: 254 },
  { prop: 'mushrooms', x: 90, y: 90 },
  { prop: 'mushrooms', x: 284, y: 100 },
  { prop: 'mushrooms', x: 110, y: 240 },
];

const edge: PropPlacement[] = [];
for (let x = -8; x < W * 16; x += 20) edge.push({ prop: 'darkTree', x, y: 0 });
for (let y = 24; y < H * 16 - 24; y += 22) {
  edge.push({ prop: 'darkTree', x: -10, y });
  edge.push({ prop: 'darkTree', x: W * 16 - 14, y });
}
for (let x = -8; x < W * 16; x += 22) {
  if (x > 160 && x < 215) continue; // the way back
  edge.push({ prop: 'darkTree', x, y: H * 16 - 30 });
}

export const STAG_HOLLOW: MapDef = {
  id: 'stag_hollow',
  name: "The Stag's Hollow",
  w: W,
  h: H,
  ground: g.rows(),
  look: 'rook',
  tint: { color: '#0b1a2a', alpha: 0.3 },
  props: [...edge, ...feature],
  blocks: [
    tiles(0, 0, 23, 1),
    tiles(0, 2, 1, 19),
    tiles(22, 2, 23, 19),
    tiles(2, 19, 10, 19),
    tiles(13, 19, 21, 19),
    // the ruins at the corners
    { x: 16, y: 210, w: 40, h: 60 },
    { x: 312, y: 210, w: 56, h: 60 },
  ],
  spawns: [{ id: 'arrival', x: 192, y: 282, facing: 'up', checkpoint: true }],
  exits: [{ id: 'to_library', rect: { x: 170, y: 304, w: 44, h: 12 }, to: 'rootbound_library', spawn: 'from_hollow' }],
  enemies: [{ type: 'forgotten_stag', uid: 'stag', x: 230, y: 120 }],
  triggers: [
    { id: 'intro', rect: { x: 150, y: 250, w: 90, h: 50 }, dialogue: 'stag_intro', once: 'stag.intro' },
    { id: 'after', rect: { x: 100, y: 80, w: 200, h: 200 }, dialogue: 'stag_after', once: 'stag.after', needs: 'dead.stag' },
  ],
};
