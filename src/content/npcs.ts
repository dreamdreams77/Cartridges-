import type { NpcDef } from '../world/types';

/**
 * Each person lists their conversations in order, and the first one whose
 * conditions hold is the one you get. Quest givers always run: first meeting,
 * hand-in, still waiting, then small talk, with a word for the Stag's defeat.
 */
export const NPCS: Record<string, NpcDef> = {
  pip: {
    id: 'pip',
    name: 'Pip',
    look: 'pip',
    wander: 42,
    dialogues: [
      { id: 'pip_first', not: 'met_pip' },
      { id: 'pip_turnin', if: 'q.lantern.ready' },
      { id: 'pip_hall', if: 'hall.lit' },
      { id: 'pip_after_stag', if: 'dead.stag' },
      { id: 'pip_waiting', not: 'q.lantern.done' },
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
      { id: 'mabel_turnin', if: 'q.names.ready' },
      { id: 'mabel_after_stag', if: 'dead.stag', not: 'heard.mabel.stag' },
      { id: 'mabel_hall', if: 'hall.lit' },
      { id: 'mabel_waiting', not: 'q.names.done' },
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
      { id: 'tobias_turnin', if: 'q.moss.ready' },
      { id: 'tobias_hall', if: 'hall.lit' },
      { id: 'tobias_after_stag', if: 'dead.stag' },
      { id: 'tobias_waiting', not: 'q.moss.done' },
      { id: 'tobias_after' },
    ],
  },
  wren: {
    id: 'wren',
    name: 'Wren',
    look: 'wren',
    wander: 0,
    dialogues: [
      { id: 'wren_first', not: 'met_wren' },
      { id: 'wren_turnin', if: 'q.markers.ready' },
      { id: 'wren_hall', if: 'hall.lit' },
      { id: 'wren_after_stag', if: 'dead.stag' },
      { id: 'wren_waiting', not: 'q.markers.done' },
      { id: 'wren_after' },
    ],
  },
  morrow: {
    id: 'morrow',
    name: 'Morrow',
    look: 'morrow',
    wander: 0,
    dialogues: [{ id: 'morrow_first' }],
  },
};
