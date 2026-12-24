import type { MapDef, PropPlacement } from '../../world/types';
import { Grid, tiles, scatter } from './build';

/**
 * Continue Town: the hub. 30 x 22 tiles.
 * A dry fountain plaza, roads in four directions, three buildings. Two are
 * homes with the door open (maps/town_houses.ts). The purple
 * one is not broken, it is unfinished. It becomes the Guild once the story
 * restores it.
 */
const W = 30;
const H = 22;
const g = new Grid(W, H, ',');

// Roads first, then the plaza on top so it stays a clean rectangle
g.line([[14, 0], [14, 21]], 'd', 2);
g.line([[2, 10], [27, 10]], 'd', 2);
g.rect(11, 7, 18, 13, 'c');
// Short lanes to the buildings
g.line([[5, 6], [5, 10]], 'd', 2);
g.line([[23, 6], [23, 10]], 'd', 2);
g.line([[5, 18], [14, 18]], 'd', 2);
g.rect(5, 16, 6, 17, 'd');
// The void edge where the way back to the studio used to be
g.rect(11, 20, 18, 21, 'v');

const placed: PropPlacement[] = [
  // Buildings
  { prop: 'home', x: 64, y: 48 },
  { prop: 'voidHouse', x: 352, y: 48, swap: { flag: 'dead.stag', prop: 'guildHouse' } },
  { prop: 'home', x: 64, y: 208 },
  // Centre
  { prop: 'fountain', x: 224, y: 144, swap: { flag: 'q.fountain.done', prop: 'fountainFlow' } },
  { prop: 'gate', x: 216, y: 16 },
  // Light and signs
  { prop: 'lamp', x: 196, y: 98 },
  { prop: 'lamp', x: 284, y: 98 },
  { prop: 'lamp', x: 196, y: 196 },
  { prop: 'lamp', x: 284, y: 196 },
  { prop: 'lamp', x: 212, y: 50 },
  { prop: 'sign', x: 272, y: 256 },
  { prop: 'sign', x: 336, y: 100 },
  // Fences and gardens
  { prop: 'fenceH', x: 160, y: 226 },
  { prop: 'fenceH', x: 176, y: 226 },
  { prop: 'fenceH', x: 288, y: 226 },
  { prop: 'fenceH', x: 304, y: 226 },
  { prop: 'flowerPatch', x: 120, y: 256 },
  { prop: 'flowerPatch', x: 352, y: 260 },
  { prop: 'flowerPatch', x: 330, y: 150 },
  { prop: 'flowerPatch', x: 150, y: 90 },
  { prop: 'bush', x: 118, y: 106 },
  { prop: 'bush', x: 330, y: 108 },
  { prop: 'bush', x: 124, y: 218 },
  { prop: 'rock', x: 400, y: 240 },
  { prop: 'stump', x: 380, y: 166 },
];

// Tree line around the edges, plus a few strays. Blockers (below) are what actually stop the player.
const edgeTrees: PropPlacement[] = [];
for (let x = -8; x < W * 16; x += 20) {
  if (x > 196 && x < 270) continue; // gate
  edgeTrees.push({ prop: 'tree', x, y: 0 });
}
for (let y = 24; y < H * 16 - 56; y += 24) {
  edgeTrees.push({ prop: 'tree', x: -10, y });
  edgeTrees.push({ prop: 'tree', x: W * 16 - 14, y });
}
for (let x = -8; x < W * 16; x += 22) {
  if (x > 150 && x < 300) continue; // the void edge
  edgeTrees.push({ prop: 'tree', x, y: H * 16 - 40 });
}

const reserved = (tx: number, ty: number): boolean => {
  const c = g.get(tx, ty);
  if (c === 'c' || c === 'd' || c === 'v') return false;
  // Keep the buildings' footprints and the plaza clear.
  if (tx >= 3 && tx <= 8 && ty >= 2 && ty <= 7) return false;
  if (tx >= 21 && tx <= 26 && ty >= 2 && ty <= 7) return false;
  if (tx >= 3 && tx <= 8 && ty >= 12 && ty <= 17) return false;
  return tx > 1 && tx < W - 2 && ty > 2 && ty < H - 3;
};
const strays = scatter({
  seed: 41,
  count: 9,
  props: ['tree', 'bush', 'bush'],
  region: [2, 3, W - 3, H - 4],
  size: 24,
  allow: reserved,
  spacing: 34,
  existing: [...placed, ...edgeTrees],
});

export const CONTINUE_TOWN: MapDef = {
  id: 'continue_town',
  name: 'Continue Town',
  safe: true,
  w: W,
  h: H,
  ground: g.rows(),
  look: 'rook',
  props: [...edgeTrees, ...placed, ...strays],
  blocks: [
    // Top band, split around the gate
    tiles(0, 0, 13, 1),
    tiles(16, 0, 29, 1),
    // Sides
    tiles(0, 2, 0, 21),
    tiles(29, 2, 29, 21),
    // Bottom band
    tiles(1, 20, 29, 21),
  ],
  spawns: [
    { id: 'arrival', x: 240, y: 296, facing: 'up' },
    { id: 'from_forest', x: 240, y: 70, facing: 'down' },
    { id: 'from_mabels', x: 88, y: 272, facing: 'down' },
    { id: 'from_pips', x: 88, y: 112, facing: 'down' },
    { id: 'from_guild', x: 376, y: 112, facing: 'down' },
  ],
  exits: [
    { id: 'north_gate', rect: { x: 226, y: 0, w: 28, h: 12 }, to: 'forest_edge', spawn: 'from_town' },
    // Front doors: walk up into them. The matching `interacts` below let you tap or press A instead.
    { id: 'mabels_door', rect: { x: 80, y: 252, w: 16, h: 8 }, push: 'up', to: 'mabels_house', spawn: 'door' },
    { id: 'pips_door', rect: { x: 80, y: 92, w: 16, h: 8 }, push: 'up', to: 'pips_house', spawn: 'door' },
    { id: 'guild_door', rect: { x: 368, y: 92, w: 16, h: 8 }, push: 'up', needs: 'hall.opened', to: 'guild_hall', spawn: 'door' },
  ],
  // The first time, walking up to the new door says what pressing A there says, and then lets you in.
  triggers: [{ id: 'guild_opening', rect: { x: 370, y: 92, w: 12, h: 8 }, dialogue: 'town_guild_restored', once: 'hall.opened', needs: 'dead.stag' }],
  npcs: [
    { npc: 'mabel', away: ['hall.lit', 'met_mabel'], x: 204, y: 188, facing: 'right' },
    { npc: 'pip', away: ['hall.lit', 'met_pip'], x: 300, y: 200, facing: 'left' },
    { npc: 'tobias', away: ['hall.lit', 'met_tobias'], x: 204, y: 64, facing: 'right' },
  ],
  interacts: [
    { id: 'mabels_door', rect: { x: 78, y: 234, w: 20, h: 28 }, goto: { map: 'mabels_house', spawn: 'door' } },
    { id: 'pips_door', rect: { x: 78, y: 74, w: 20, h: 28 }, goto: { map: 'pips_house', spawn: 'door' } },
    { id: 'sign_town', rect: { x: 268, y: 262, w: 24, h: 22 }, dialogue: 'sign_town' },
    { id: 'sign_guild', rect: { x: 330, y: 106, w: 28, h: 22 }, choices: [{ id: 'sign_guild_open', if: 'dead.stag' }, { id: 'sign_guild' }] },
    {
      id: 'fountain',
      rect: { x: 220, y: 164, w: 40, h: 20 },
      choices: [
        { id: 'fountain_done', if: 'q.fountain.done' },
        { id: 'fountain_turnin', if: 'q.fountain.ready' },
        { id: 'fountain_waiting', if: 'q.fountain.started' },
        { id: 'town_fountain' },
      ],
    },
    {
      id: 'guild',
      // The door itself as well as the step, so tapping either one works.
      rect: { x: 360, y: 74, w: 32, h: 40 },
      choices: [{ id: 'town_guild_restored', if: 'dead.stag' }, { id: 'town_guild' }],
      goto: { map: 'guild_hall', spawn: 'door' },
      gotoNeeds: 'hall.opened',
    },
  ],
};
