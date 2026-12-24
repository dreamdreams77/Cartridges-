import type { InteractDef, MapDef, PropPlacement } from '../../world/types';
import { Grid } from './build';

/**
 * The two homes in Continue Town. One small room each, in the middle of a
 * single screen: 10 x 6 tiles of floor, with the way out at the bottom.
 * The Guild Hall (guild_hall.ts) is the same room, only wider.
 * Nothing here is needed to finish the story.
 */
export function room(o: {
  id: string;
  name: string;
  out: string;
  /** How many tiles wider than a cottage, on each side. */
  wider?: number;
  props: PropPlacement[];
  interacts: InteractDef[];
}): MapDef {
  const left = 5 - (o.wider ?? 0);
  const right = 14 + (o.wider ?? 0);
  const ground = new Grid(20, 11, 'p');
  const objects = new Grid(20, 11, 'X');
  objects.rect(left - 1, 0, right + 1, 9, '#');
  objects.rect(8, 10, 11, 10, '#');
  objects.rect(left, 1, right, 1, 'W');
  objects.rect(left, 2, right, 2, 'w');
  objects.rect(left, 3, right, 8, '.');
  objects.rect(9, 9, 10, 9, '.');
  return {
    id: o.id,
    name: o.name,
    safe: true,
    w: 20,
    h: 11,
    ground: ground.rows(),
    objects: objects.rows(),
    look: 'rook',
    tint: { color: '#5a2f20', alpha: 0.1 },
    props: [{ prop: 'doormat', x: 148, y: 146 }, ...o.props],
    spawns: [{ id: 'door', x: 160, y: 140, facing: 'up' }],
    exits: [{ id: 'out', rect: { x: 144, y: 148, w: 32, h: 12 }, to: 'continue_town', spawn: o.out }],
    interacts: o.interacts,
  };
}

export const MABELS_HOUSE = room({
  id: 'mabels_house',
  name: "Mabel's House",
  out: 'from_mabels',
  props: [
    { prop: 'cottageWindow', x: 118, y: 20 },
    { prop: 'hearth', x: 150, y: 18 },
    { prop: 'shelf', x: 190, y: 20 },
    { prop: 'recordDesk', x: 84, y: 68, swap: { flag: 'q.names.done', prop: 'recordDeskNamed' } },
    { prop: 'rug', x: 136, y: 88 },
    { prop: 'bed', x: 210, y: 72 },
    { prop: 'plant', x: 222, y: 34 },
  ],
  interacts: [
    { id: 'desk', rect: { x: 86, y: 72, w: 36, h: 32 }, choices: [{ id: 'mabels_desk_names', if: 'q.names.done' }, { id: 'mabels_desk' }] },
    { id: 'hearth', rect: { x: 152, y: 22, w: 28, h: 38 }, dialogue: 'mabels_hearth' },
    { id: 'shelf', rect: { x: 190, y: 24, w: 30, h: 34 }, dialogue: 'mabels_shelf' },
    { id: 'bed', rect: { x: 206, y: 74, w: 30, h: 36 }, dialogue: 'mabels_bed' },
  ],
});

export const PIPS_HOUSE = room({
  id: 'pips_house',
  name: "Pip's House",
  out: 'from_pips',
  props: [
    { prop: 'lanternHook', x: 118, y: 18, swap: { flag: 'q.lantern.done', prop: 'lanternHung' } },
    { prop: 'drawings', x: 140, y: 20, swap: { flag: 'met_pip', prop: 'drawingsVisitor' } },
    { prop: 'cottageWindow', x: 200, y: 20 },
    { prop: 'pipBed', x: 84, y: 66 },
    { prop: 'rug', x: 136, y: 78 },
    { prop: 'boxes', x: 220, y: 56 },
    { prop: 'plant', x: 84, y: 116 },
  ],
  interacts: [
    { id: 'hook', rect: { x: 116, y: 22, w: 18, h: 32 }, choices: [{ id: 'pips_hook_lit', if: 'q.lantern.done' }, { id: 'pips_hook' }] },
    { id: 'drawings', rect: { x: 142, y: 22, w: 44, h: 32 }, choices: [{ id: 'pips_drawings_you', if: 'met_pip' }, { id: 'pips_drawings' }] },
    { id: 'bed', rect: { x: 82, y: 68, w: 30, h: 36 }, dialogue: 'pips_bed' },
    { id: 'boxes', rect: { x: 214, y: 58, w: 24, h: 26 }, dialogue: 'pips_boxes' },
  ],
});
