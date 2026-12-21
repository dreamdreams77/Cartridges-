import type { MapDef } from '../../world/types';
import { Grid } from './build';

/**
 * The Developer's Room: a quiet secret, reached through the book-shaped gap in
 * the Rootbound Library once the chapter is done. It is the studio office from
 * the start of the game, as it looks from the inside. 20 x 12 tiles.
 */
const ground = new Grid(20, 12, 'p');
const objects = new Grid(20, 12, '.');
objects.rect(0, 0, 19, 0, '#');
objects.rect(1, 1, 18, 1, 'W');
objects.rect(1, 2, 18, 2, 'w');
objects.rect(0, 1, 0, 11, '#');
objects.rect(19, 1, 19, 11, '#');
objects.rect(1, 11, 8, 11, '#');
objects.rect(11, 11, 18, 11, '#');

export const DEVELOPERS_ROOM: MapDef = {
  id: 'developers_room',
  name: "Developer's Room",
  w: 20,
  h: 12,
  safe: true,
  ground: ground.rows(),
  objects: objects.rows(),
  look: 'rook',
  tint: { color: '#3a2650', alpha: 0.18 },
  props: [
    { prop: 'rug', x: 136, y: 96 },
    { prop: 'studioWindow', x: 144, y: 14 },
    { prop: 'poster', x: 104, y: 20 },
    { prop: 'poster', x: 200, y: 20 },
    { prop: 'shelf', x: 24, y: 20 },
    { prop: 'shelf', x: 232, y: 20 },
    { prop: 'arcade', x: 280, y: 24 },
    { prop: 'deskCrt', x: 40, y: 56 },
    { prop: 'consoleTv', x: 144, y: 58 },
    { prop: 'boxes', x: 20, y: 106 },
    { prop: 'plant', x: 284, y: 56 },
  ],
  spawns: [{ id: 'arrival', x: 160, y: 150, facing: 'up' }],
  exits: [{ id: 'back_to_library', rect: { x: 144, y: 180, w: 32, h: 10 }, to: 'rootbound_library', spawn: 'from_secret' }],
  interacts: [
    { id: 'desk', rect: { x: 36, y: 78, w: 56, h: 24 }, dialogue: 'dev_desk' },
    { id: 'tv', rect: { x: 140, y: 70, w: 40, h: 24 }, dialogue: 'dev_dedication' },
    { id: 'arcade', rect: { x: 272, y: 52, w: 28, h: 22 }, dialogue: 'dev_credits' },
    { id: 'boxes', rect: { x: 14, y: 104, w: 28, h: 34 }, dialogue: 'dev_boxes' },
    { id: 'shelf', rect: { x: 20, y: 44, w: 40, h: 22 }, dialogue: 'dev_shelf' },
    { id: 'poster', rect: { x: 196, y: 44, w: 36, h: 22 }, dialogue: 'dev_poster' },
    { id: 'plant', rect: { x: 278, y: 70, w: 28, h: 22 }, dialogue: 'dev_plant' },
  ],
};
