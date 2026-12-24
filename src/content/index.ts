import type { WorldContent } from '../world/types';
import { DIALOGUES } from './dialogue';
import { STUDIO_OFFICE } from './maps/studio_office';
import { CONTINUE_TOWN } from './maps/continue_town';
import { MABELS_HOUSE, PIPS_HOUSE } from './maps/town_houses';
import { GUILD_HALL } from './maps/guild_hall';
import { FOREST_EDGE } from './maps/forest_edge';
import { FOREST_DEEP } from './maps/forest_deep';
import { ROOTBOUND_LIBRARY } from './maps/rootbound_library';
import { LIBRARY_ANNEX } from './maps/library_annex';
import { STAG_HOLLOW } from './maps/stag_hollow';
import { DEVELOPERS_ROOM } from './maps/developers_room';
import { NPCS } from './npcs';
import { PROPS } from './props';
import { GROUND_CHARS, OBJECT_CHARS, TILES } from './tiles';

export const WORLD_CONTENT: WorldContent = {
  maps: {
    [STUDIO_OFFICE.id]: STUDIO_OFFICE,
    [CONTINUE_TOWN.id]: CONTINUE_TOWN,
    [MABELS_HOUSE.id]: MABELS_HOUSE,
    [PIPS_HOUSE.id]: PIPS_HOUSE,
    [GUILD_HALL.id]: GUILD_HALL,
    [FOREST_EDGE.id]: FOREST_EDGE,
    [FOREST_DEEP.id]: FOREST_DEEP,
    [ROOTBOUND_LIBRARY.id]: ROOTBOUND_LIBRARY,
    [LIBRARY_ANNEX.id]: LIBRARY_ANNEX,
    [STAG_HOLLOW.id]: STAG_HOLLOW,
    [DEVELOPERS_ROOM.id]: DEVELOPERS_ROOM,
  },
  props: PROPS,
  npcs: NPCS,
  dialogues: DIALOGUES,
  tiles: TILES,
  groundChars: GROUND_CHARS,
  objectChars: OBJECT_CHARS,
};

export const FIRST_MAP = { map: 'studio_office', spawn: 'start' } as const;
