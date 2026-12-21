import type { NpcDef } from '../world/types';

export const NPCS: Record<string, NpcDef> = {
  pip: {
    id: 'pip',
    name: 'Pip',
    look: 'pip',
    wander: 42,
    dialogues: [
      { id: 'pip_first', not: 'met_pip' },
      { id: 'pip_after' },
    ],
  },
  mabel: {
    id: 'mabel',
    name: 'Mabel Quill',
    look: 'mabel',
    wander: 0,
    dialogues: [
      { id: 'mabel_first', not: 'met_mabel' },
      { id: 'mabel_after' },
    ],
  },
  tobias: {
    id: 'tobias',
    name: 'Tobias',
    look: 'tobias',
    wander: 0,
    dialogues: [
      { id: 'tobias_first', not: 'met_tobias' },
      { id: 'tobias_after' },
    ],
  },
};
