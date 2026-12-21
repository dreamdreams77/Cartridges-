import type { MapDef, PropPlacement } from '../../world/types';
import { Grid, tiles, scatter } from './build';

/**
 * The Green Memory, deeper in. 32 x 24 tiles.
 * One main path with four dead ends. Each end holds something worth the walk:
 * a lost lantern, a scrap of someone's name, a trail marker, a nest of
 * Seedspitters. At the top, the Rootbound Library, which the forest has been
 * slowly swallowing.
 */
const W = 32;
const H = 24;
const g = new Grid(W, H, ';');

g.rect(2, 12, 8, 20, 'M');
g.rect(20, 7, 29, 15, 'M');
g.rect(12, 13, 22, 17, 'M');

const MAIN: Array<[number, number]> = [[0, 11], [9, 11], [9, 6], [15, 6], [15, 4]];
g.line(MAIN, 'l', 2);
g.line([[9, 11], [9, 18], [18, 18]], 'l', 2); // south: the clearing
g.line([[15, 6], [24, 6], [24, 13]], 'l', 2); // east: the grove
g.line([[9, 6], [3, 6]], 'l', 2); // west: the quiet corner
g.rect(14, 4, 17, 5, 'd'); // worn ground at the library steps

const feature: PropPlacement[] = [
  { prop: 'libraryFront', x: 224, y: 16 },
  { prop: 'ruin', x: 196, y: 70 },
  { prop: 'ruin', x: 302, y: 66 },
  { prop: 'stump', x: 40, y: 150 },
  { prop: 'stump', x: 272, y: 254 },
  { prop: 'rock', x: 330, y: 290 },
  { prop: 'rock', x: 120, y: 300 },
  { prop: 'mushrooms', x: 70, y: 210 },
  { prop: 'mushrooms', x: 190, y: 190 },
  { prop: 'mushrooms', x: 360, y: 150 },
  { prop: 'sign', x: 172, y: 212 },
  { prop: 'markerStone', x: 52, y: 128, swap: { flag: 'marker.1', prop: 'markerStoneLit' } },
  { prop: 'markerStone', x: 176, y: 70, swap: { flag: 'marker.2', prop: 'markerStoneLit' } },
  { prop: 'markerStone', x: 400, y: 242, swap: { flag: 'marker.3', prop: 'markerStoneLit' } },
];

const edge: PropPlacement[] = [];
for (let x = -8; x < W * 16; x += 20) {
  if (x > 214 && x < 296) continue; // the library
  edge.push({ prop: 'darkTree', x, y: 0 });
}
for (let y = 24; y < H * 16 - 24; y += 22) {
  if (y < 186 && y > 150) {
    // the way back west stays open
  } else edge.push({ prop: 'darkTree', x: -10, y });
  edge.push({ prop: 'darkTree', x: W * 16 - 14, y });
}
for (let x = -8; x < W * 16; x += 22) edge.push({ prop: 'darkTree', x, y: H * 16 - 30 });

const free = (tx: number, ty: number): boolean => {
  const c = g.get(tx, ty);
  if (c === 'l' || c === 'd') return false;
  if (tx >= 13 && tx <= 19 && ty <= 5) return false; // the steps
  return tx > 1 && tx < W - 2 && ty > 3 && ty < H - 3;
};
const strays = scatter({
  seed: 311,
  count: 62,
  props: ['darkTree', 'darkTree', 'darkTree', 'bush', 'bush', 'stump'],
  region: [2, 4, W - 3, H - 4],
  size: 24,
  allow: free,
  spacing: 30,
  existing: [...feature, ...edge],
});

export const FOREST_DEEP: MapDef = {
  id: 'forest_deep',
  name: 'Green Memory, Deeper',
  w: W,
  h: H,
  ground: g.rows(),
  look: 'rook',
  tint: { color: '#0b2530', alpha: 0.26 },
  props: [...edge, ...feature, ...strays],
  blocks: [
    tiles(0, 0, 13, 0),
    tiles(18, 0, 31, 0),
    tiles(0, 1, 0, 8),
    tiles(0, 14, 0, 23),
    tiles(31, 1, 31, 23),
    tiles(1, 23, 30, 23),
    { x: 247, y: 44, w: 18, h: 6 },
  ],
  spawns: [
    { id: 'from_edge', x: 18, y: 190, facing: 'right' },
    { id: 'from_library', x: 256, y: 90, facing: 'down' },
  ],
  exits: [
    { id: 'west_edge', rect: { x: 0, y: 160, w: 10, h: 50 }, to: 'forest_edge', spawn: 'from_deep' },
    { id: 'library_door', rect: { x: 247, y: 58, w: 18, h: 10 }, to: 'rootbound_library', spawn: 'entrance' },
  ],
  enemies: [
    { type: 'mossling', x: 96, y: 150 },
    { type: 'mossling', x: 150, y: 224 },
    { type: 'mossling', x: 215, y: 120 },
    { type: 'mossling', x: 300, y: 104 },
    { type: 'mossling', x: 290, y: 236 },
    { type: 'seedspitter', x: 380, y: 150 },
    { type: 'seedspitter', x: 430, y: 178 },
    { type: 'seedspitter', x: 396, y: 216 },
    { type: 'seedspitter', x: 250, y: 300 },
    { type: 'bramble_guard', x: 56, y: 98 },
    { type: 'bramble_guard', x: 440, y: 206 },
  ],
  pickups: [
    { id: 'nf1', x: 34, y: 98, item: 'name_fragment' },
    { id: 'nf2', x: 468, y: 240, item: 'name_fragment' },
    { id: 'lantern', x: 292, y: 312, item: 'pips_lantern' },
  ],
  interacts: [
    {
      id: 'marker1',
      rect: { x: 44, y: 140, w: 28, h: 22 },
      choices: [
        { id: 'marker_done', if: 'marker.1' },
        { id: 'marker_1_fix', if: 'q.markers.started' },
        { id: 'marker_dormant' },
      ],
    },
    {
      id: 'marker2',
      rect: { x: 168, y: 82, w: 28, h: 22 },
      choices: [
        { id: 'marker_done', if: 'marker.2' },
        { id: 'marker_2_fix', if: 'q.markers.started' },
        { id: 'marker_dormant' },
      ],
    },
    {
      id: 'marker3',
      rect: { x: 392, y: 254, w: 28, h: 22 },
      choices: [
        { id: 'marker_done', if: 'marker.3' },
        { id: 'marker_3_fix', if: 'q.markers.started' },
        { id: 'marker_dormant' },
      ],
    },
    { id: 'sign_clearing', rect: { x: 164, y: 224, w: 28, h: 22 }, dialogue: 'sign_clearing' },
  ],
};
