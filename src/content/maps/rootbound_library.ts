import type { MapDef, PropPlacement } from '../../world/types';
import { Dungeon, onTile, tiles } from './build';

/**
 * The Rootbound Library. 28 x 44 tiles, three rooms stacked south to north.
 *
 *   Stag's Hollow door  ->  corridor
 *   The Stacks          (locked behind the Stacks Key)
 *   The Hall            (thorn gate, opens when the room is cleared)
 *   The Lobby           (save lamp, a chest, the Lost Manual)  ->  west to the annex
 *
 * The key is in the annex, so the order of play is: hall, stacks door, find
 * the key, back to the door, then the boss.
 */
const W = 28;
const H = 44;
const d = new Dungeon(W, H);

d.room(8, 34, 19, 41, 0.25); // lobby
d.room(6, 21, 21, 30, 0.6); // hall
d.room(6, 8, 21, 17, 0.9); // stacks
d.carve(13, 1, 14, 5); // corridor to the hollow, floor under the key door
d.objects.rect(12, 0, 15, 0, '#');
d.objects.rect(12, 1, 12, 5, '#');
d.objects.rect(15, 1, 15, 5, '#');
d.carve(13, 6, 14, 7); // the doorway the key door fills
d.carve(13, 18, 14, 20); // the doorway the thorn gate fills
d.carve(13, 31, 14, 33); // lobby to hall
d.carve(13, 42, 14, 43); // out to the forest
d.objects.set(12, 42, '#').set(15, 42, '#').set(12, 43, '#').set(15, 43, '#');
// West way to the annex: a short corridor with its own wall.
d.objects.rect(0, 33, 7, 35, 'X');
d.objects.rect(1, 33, 7, 33, '#');
d.objects.rect(1, 34, 7, 34, 'W');
d.objects.rect(1, 35, 7, 35, 'w');
d.objects.rect(0, 38, 7, 38, '#');
d.carve(1, 36, 7, 37);
d.objects.rect(0, 36, 0, 37, '#');
// The carpet runs the length of the lobby and hall, door to door.
d.paint(13, 31, 14, 41, 'r');
d.paint(13, 22, 14, 30, 'r');

const pillars: Array<[number, number]> = [[8, 24], [8, 28], [19, 24], [19, 28], [9, 38], [18, 38]];
const candles: Array<[number, number]> = [[12, 34], [15, 34], [7, 22], [20, 22], [7, 9], [20, 9], [12, 21], [15, 21]];

const props: PropPlacement[] = [
  ...pillars.map(([x, y]) => onTile('pillar', x, y, 16, 32)),
  ...candles.map(([x, y]) => onTile('candelabra', x, y, 16, 24)),
  // The stacks: shelves make aisles to fight in.
  { prop: 'libShelf', x: 112, y: 176 },
  { prop: 'libShelf', x: 304, y: 176 },
  { prop: 'libShelf', x: 112, y: 228 },
  { prop: 'libShelf', x: 304, y: 228 },
  // Fallen books, for no reason except that this is a library.
  { prop: 'bookPile', x: 164, y: 400 },
  { prop: 'bookPile', x: 280, y: 440 },
  { prop: 'bookPile', x: 120, y: 340 },
  { prop: 'bookPile', x: 300, y: 150 },
  // The four pages of the Lost Manual, near the door so nobody misses them.
  { prop: 'bookPile', x: 140, y: 622 },
  { prop: 'bookPile', x: 292, y: 622 },
  { prop: 'bookPile', x: 140, y: 652 },
  { prop: 'bookPile', x: 292, y: 652 },
];

export const ROOTBOUND_LIBRARY: MapDef = {
  id: 'rootbound_library',
  name: 'Rootbound Library',
  w: W,
  h: H,
  ground: d.ground.rows(),
  objects: d.objects.rows(),
  look: 'rook',
  tint: { color: '#10102a', alpha: 0.25 },
  props,
  blocks: [tiles(0, 43, 11, 43), tiles(16, 43, 27, 43)],
  lamps: [{ id: 'lobby', x: 160, y: 560, spawn: 'lobby_lamp' }],
  chests: [
    {
      id: 'overclock',
      x: 288,
      y: 560,
      give: [{ item: 'overclock' }],
      text: 'A flat grey chip, labelled OVERCLOCK in careful pencil. A note: use sparingly. Do not blame the chip.',
    },
  ],
  doors: [
    { id: 'hall_gate', x: 208, y: 304, closed: 'thornGate', open: 'thornGateOpen', solid: { x: 0, y: 12, w: 32, h: 12 }, openFlag: 'room.hall.clear' },
    { id: 'boss_door', x: 208, y: 96, closed: 'keyDoor', open: 'keyDoorOpen', solid: { x: 2, y: 14, w: 28, h: 16 }, openFlag: 'door.boss' },
  ],
  enemies: [
    { type: 'mossling', x: 160, y: 380, room: 'hall' },
    { type: 'mossling', x: 300, y: 392, room: 'hall' },
    { type: 'mossling', x: 224, y: 450, room: 'hall' },
    { type: 'seedspitter', x: 128, y: 356, room: 'hall' },
    { type: 'seedspitter', x: 320, y: 356, room: 'hall' },
    { type: 'bramble_guard', x: 224, y: 400, room: 'hall' },
    { type: 'bramble_guard', x: 150, y: 190, room: 'stacks' },
    { type: 'bramble_guard', x: 300, y: 214, room: 'stacks' },
    { type: 'seedspitter', x: 200, y: 160, room: 'stacks' },
    { type: 'seedspitter', x: 250, y: 270, room: 'stacks' },
    { type: 'mossling', x: 190, y: 226, room: 'stacks' },
    { type: 'mossling', x: 270, y: 180, room: 'stacks' },
    { type: 'bramble_guard', x: 224, y: 246, room: 'stacks' },
    { type: 'seedspitter', x: 140, y: 150, room: 'stacks' },
    { type: 'seedspitter', x: 318, y: 270, room: 'stacks' },
  ],
  pickups: [{ id: 'nf3', x: 116, y: 272, item: 'name_fragment' }],
  spawns: [
    { id: 'entrance', x: 224, y: 660, facing: 'up' },
    { id: 'from_annex', x: 104, y: 604, facing: 'right' },
    { id: 'from_hollow', x: 224, y: 80, facing: 'down' },
    { id: 'from_secret', x: 124, y: 152, facing: 'down' },
    { id: 'lobby_lamp', x: 168, y: 600, facing: 'down', checkpoint: true },
  ],
  exits: [
    { id: 'to_forest', rect: { x: 208, y: 684, w: 32, h: 14 }, to: 'forest_deep', spawn: 'from_library' },
    { id: 'to_annex', rect: { x: 16, y: 578, w: 10, h: 28 }, to: 'library_annex', spawn: 'entry' },
    { id: 'to_hollow', rect: { x: 208, y: 16, w: 32, h: 10 }, to: 'stag_hollow', spawn: 'arrival' },
  ],
  interacts: [
    { id: 'manual1', rect: { x: 134, y: 614, w: 28, h: 22 }, dialogue: 'manual_1' },
    { id: 'manual2', rect: { x: 286, y: 614, w: 28, h: 22 }, dialogue: 'manual_2' },
    { id: 'manual3', rect: { x: 134, y: 644, w: 28, h: 22 }, dialogue: 'manual_3' },
    { id: 'manual4', rect: { x: 286, y: 644, w: 28, h: 22 }, dialogue: 'manual_4' },
    {
      id: 'gate',
      rect: { x: 200, y: 322, w: 48, h: 26 },
      choices: [{ id: 'gate_open', if: 'room.hall.clear' }, { id: 'gate_shut' }],
    },
    {
      id: 'bossdoor',
      rect: { x: 200, y: 122, w: 48, h: 20 },
      choices: [
        { id: 'keydoor_open', if: 'door.boss' },
        { id: 'keydoor_unlock', if: 'has.stacks_key' },
        { id: 'keydoor_locked' },
      ],
    },
    {
      id: 'gap',
      rect: { x: 100, y: 118, w: 48, h: 18 },
      choices: [{ id: 'lib_gap_secret', if: 'chapter1.done' }, { id: 'lib_gap' }],
    },
    { id: 'desk', rect: { x: 300, y: 336, w: 40, h: 22 }, dialogue: 'lib_desk' },
  ],
};
