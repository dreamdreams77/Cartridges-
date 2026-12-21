import type { WorldContent } from '../world/types';
import { DIALOGUES } from './dialogue';
import { STUDIO_OFFICE } from './maps/studio_office';
import { CONTINUE_TOWN } from './maps/continue_town';
import { FOREST_EDGE } from './maps/forest_edge';
import { NPCS } from './npcs';
import { PROPS } from './props';
import { GROUND_CHARS, OBJECT_CHARS, TILES } from './tiles';

export const WORLD_CONTENT: WorldContent = {
  maps: {
    [STUDIO_OFFICE.id]: STUDIO_OFFICE,
    [CONTINUE_TOWN.id]: CONTINUE_TOWN,
    [FOREST_EDGE.id]: FOREST_EDGE,
  },
  props: PROPS,
  npcs: NPCS,
  dialogues: DIALOGUES,
  tiles: TILES,
  groundChars: GROUND_CHARS,
  objectChars: OBJECT_CHARS,
};

export const FIRST_MAP = { map: 'studio_office', spawn: 'start' } as const;
