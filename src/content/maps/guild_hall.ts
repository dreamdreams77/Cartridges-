import type { MapDef } from '../../world/types';
import { room } from './town_houses';

/**
 * The Guild Hall, open once the Stag has been remembered. It starts dark and
 * quiet: a fire, two sleeping animals, and a tree nobody has switched on.
 * The switch (`hall.lit`) is the surprise: lights, a carol, and everyone you
 * have met. The present under the tree (`hall.gift`) carries the dedication
 * from content/gift.ts, and opening it adds a seventh chair to the table.
 */
export const GUILD_HALL: MapDef = {
  ...room({
    id: 'guild_hall',
    name: 'Guild Hall',
    out: 'from_guild',
    wider: 3,
    props: [
      { prop: 'garland', x: 34, y: 14, swap: { flag: 'hall.lit', prop: 'garlandLit' } },
      { prop: 'garland', x: 82, y: 14, swap: { flag: 'hall.lit', prop: 'garlandLit' } },
      { prop: 'garland', x: 190, y: 14, swap: { flag: 'hall.lit', prop: 'garlandLit' } },
      { prop: 'garland', x: 238, y: 14, swap: { flag: 'hall.lit', prop: 'garlandLit' } },
      // The health panel sits over the top left corner, so nothing worth finding is up there.
      { prop: 'snowWindow', x: 66, y: 22 },
      { prop: 'snowWindow', x: 112, y: 22 },
      { prop: 'treeSwitch', x: 184, y: 28, swap: { flag: 'hall.lit', prop: 'treeSwitchOn' } },
      { prop: 'questBoard', x: 198, y: 22 },
      { prop: 'stockingHearth', x: 240, y: 18 },
      { prop: 'rug', x: 232, y: 62 },
      { prop: 'coolCat', x: 236, y: 68 },
      { prop: 'doggyDog', x: 254, y: 74 },
      { prop: 'guildTree', x: 140, y: 4, swap: { flag: 'hall.lit', prop: 'guildTreeLit' } },
      { prop: 'present', x: 126, y: 52, swap: { flag: 'hall.gift', prop: 'presentOpen' } },
      { prop: 'giftPile', x: 38, y: 50 },
      { prop: 'guildTable', x: 34, y: 82, swap: { flag: 'hall.gift', prop: 'guildTableSeven' } },
    ],
    interacts: [
      { id: 'tree', rect: { x: 146, y: 44, w: 28, h: 22 }, choices: [{ id: 'hall_tree', if: 'hall.lit' }, { id: 'hall_light' }] },
      { id: 'switch', rect: { x: 181, y: 28, w: 14, h: 22 }, choices: [{ id: 'hall_switch_on', if: 'hall.lit' }, { id: 'hall_light' }] },
      { id: 'present', rect: { x: 126, y: 54, w: 16, h: 14 }, choices: [{ id: 'hall_present_open', if: 'hall.gift' }, { id: 'hall_present', if: 'hall.lit' }, { id: 'hall_present_dark' }] },
      { id: 'pile', rect: { x: 38, y: 54, w: 24, h: 14 }, dialogue: 'hall_pile' },
      { id: 'hearth', rect: { x: 242, y: 22, w: 28, h: 34 }, dialogue: 'hall_hearth' },
      { id: 'cat', rect: { x: 234, y: 68, w: 17, h: 14 }, dialogue: 'hall_cat' },
      { id: 'dog', rect: { x: 254, y: 74, w: 26, h: 17 }, dialogue: 'hall_dog' },
      { id: 'window', rect: { x: 112, y: 24, w: 12, h: 28 }, dialogue: 'hall_window' },
      { id: 'window2', rect: { x: 66, y: 24, w: 24, h: 28 }, dialogue: 'hall_window' },
      { id: 'board', rect: { x: 204, y: 24, w: 26, h: 28 }, dialogue: 'hall_board' },
      { id: 'table', rect: { x: 40, y: 90, w: 90, h: 38 }, choices: [{ id: 'hall_table_seven', if: 'hall.gift' }, { id: 'hall_table' }] },
    ],
  }),
  tint: { color: '#0c0a2a', alpha: 0.42 },
  after: { flag: 'hall.lit', tint: { color: '#5a2f20', alpha: 0.08 }, music: 'carol' },
  spawns: [
    { id: 'door', x: 160, y: 140, facing: 'up' },
    { id: 'tree', x: 160, y: 86, facing: 'up' },
  ],
  // Whoever you have met turns up when the lights come on. Anyone you have not is still where you would first find them.
  // Everybody stands clear of the things worth pressing, and Pip stays put: a tap on the present must never find Pip instead.
  npcs: [
    { npc: 'pip', if: ['hall.lit', 'met_pip'], still: true, x: 104, y: 76, facing: 'right' },
    { npc: 'mabel', if: ['hall.lit', 'met_mabel'], x: 222, y: 100, facing: 'right' },
    { npc: 'tobias', if: ['hall.lit', 'met_tobias'], x: 194, y: 136, facing: 'left' },
    { npc: 'wren', if: ['hall.lit', 'met_wren'], x: 194, y: 92, facing: 'up' },
  ],
  triggers: [{ id: 'cheer', rect: { x: 144, y: 74, w: 32, h: 20 }, dialogue: 'hall_cheer', once: 'hall.cheer', needs: 'hall.lit' }],
};
