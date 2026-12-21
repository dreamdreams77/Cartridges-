import type { MapDef, PropPlacement } from '../../world/types';
import { Dungeon, onTile } from './build';

/**
 * The Annex: a dark side room off the lobby. Two chests, two Mosslings, and
 * not much light, which is the point of the Lantern Patch. 16 x 12 tiles.
 */
const W = 16;
const H = 12;
const d = new Dungeon(W, H);
d.room(1, 4, 14, 9, 0.7);
d.carve(14, 6, 15, 7); // back out east
d.objects.rect(15, 5, 15, 5, '#');
d.objects.rect(15, 8, 15, 8, '#');

const props: PropPlacement[] = [
  onTile('pillar', 7, 6, 16, 32),
  onTile('candelabra', 4, 4, 16, 24),
  onTile('candelabra', 13, 6, 16, 24),
  { prop: 'bookPile', x: 100, y: 120 },
  { prop: 'bookPile', x: 190, y: 98 },
  { prop: 'libShelf', x: 144, y: 100 },
];

export const LIBRARY_ANNEX: MapDef = {
  id: 'library_annex',
  name: 'Rootbound Library, Annex',
  w: W,
  h: H,
  ground: d.ground.rows(),
  objects: d.objects.rows(),
  look: 'rook',
  tint: { color: '#10102a', alpha: 0.3 },
  dark: true,
  props,
  chests: [
    {
      id: 'stacks_key',
      x: 40,
      y: 64,
      give: [{ item: 'stacks_key' }],
      text: 'A brass key shaped like a closed book. It is warm, as if someone put it down a moment ago.',
    },
    {
      id: 'second_save',
      x: 200,
      y: 128,
      give: [{ item: 'second_save' }],
      text: 'A chip with a handwritten label: SECOND SAVE. Underneath, smaller: for when it all goes wrong. Once.',
    },
  ],
  enemies: [
    { type: 'mossling', x: 120, y: 100 },
    { type: 'mossling', x: 188, y: 120 },
  ],
  spawns: [{ id: 'entry', x: 232, y: 108, facing: 'left' }],
  exits: [{ id: 'to_library', rect: { x: 244, y: 96, w: 10, h: 28 }, to: 'rootbound_library', spawn: 'from_annex' }],
};
