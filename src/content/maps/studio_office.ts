import type { MapDef } from '../../world/types';
import { Grid } from './build';

/**
 * Where the story starts: a quiet corner of an abandoned game studio.
 * 20 x 12 tiles. The room is a single screen wide on purpose.
 */
const ground = new Grid(20, 12, 'p');
const objects = new Grid(20, 12, '.');
objects.rect(0, 0, 19, 0, '#');
objects.rect(1, 1, 18, 1, 'W');
objects.rect(1, 2, 18, 2, 'w');
objects.rect(0, 1, 0, 11, '#');
objects.rect(19, 1, 19, 11, '#');
objects.rect(1, 11, 18, 11, '#');

export const STUDIO_OFFICE: MapDef = {
  id: 'studio_office',
  name: 'Studio, After Hours',
  safe: true,
  w: 20,
  h: 12,
  ground: ground.rows(),
  objects: objects.rows(),
  look: 'finder',
  tint: { color: '#241a45', alpha: 0.28 },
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
    { prop: 'boxes', x: 20, y: 126 },
    { prop: 'plant', x: 284, y: 56 },
  ],
  spawns: [{ id: 'start', x: 160, y: 132, facing: 'up' }],
  interacts: [
    { id: 'desk', rect: { x: 36, y: 78, w: 56, h: 24 }, dialogue: 'office_desk' },
    { id: 'shelf', rect: { x: 20, y: 44, w: 40, h: 22 }, dialogue: 'office_shelf' },
    { id: 'shelf2', rect: { x: 228, y: 44, w: 40, h: 22 }, dialogue: 'office_shelf_gap' },
    { id: 'arcade', rect: { x: 272, y: 52, w: 28, h: 22 }, dialogue: 'office_arcade' },
    { id: 'boxes', rect: { x: 14, y: 104, w: 28, h: 34 }, dialogue: 'office_boxes' },
    { id: 'plant', rect: { x: 278, y: 70, w: 28, h: 22 }, dialogue: 'office_plant' },
    { id: 'console', rect: { x: 140, y: 70, w: 40, h: 24 }, dialogue: 'office_console' },
  ],
};
