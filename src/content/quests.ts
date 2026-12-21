import type { Grant } from '../world/types';

/** The slice of the world that quests can look at. */
export interface QuestView {
  flags: Set<string>;
  counters: Record<string, number>;
  count(item: string): number;
}

export interface QuestDef {
  id: string;
  name: string;
  giver: string;
  /** One line shown in the quest log while it is active. */
  summary: string;
  /** Progress line, e.g. "Name Fragments 1 of 3". */
  progress(w: QuestView): string;
  /** True when the player can hand it in. */
  ready(w: QuestView): boolean;
  /** Things a quest removes from the pack when handed in. */
  take?: Grant[];
  reward: Grant[];
  xp: number;
  /** Counters to remember when the quest starts. */
  baseline?: string[];
}

export const QUESTS: Record<string, QuestDef> = {
  names: {
    id: 'names',
    name: "Mabel's Missing Names",
    giver: 'Mabel Quill',
    summary: 'Find three scraps of lettering in the forest that still know whose names they were.',
    progress: (w) => `Name Fragments ${Math.min(3, w.count('name_fragment'))} of 3`,
    ready: (w) => w.count('name_fragment') >= 3,
    take: [{ item: 'name_fragment', n: 3 }],
    reward: [{ item: 'quill_charm' }],
    xp: 12,
  },
  lantern: {
    id: 'lantern',
    name: "Pip's Lost Lantern",
    giver: 'Pip',
    summary: 'Pip dropped his lantern somewhere in the deep forest and refuses to admit he is worried.',
    progress: (w) => (w.count('pips_lantern') > 0 ? 'Found it. Take it back to Pip.' : 'Find the lantern in the deep forest.'),
    ready: (w) => w.count('pips_lantern') > 0,
    take: [{ item: 'pips_lantern' }],
    reward: [{ item: 'lantern_patch' }],
    xp: 15,
  },
  moss: {
    id: 'moss',
    name: 'The Wandering Moss',
    giver: 'Tobias',
    summary: 'Tobias is tired of Mosslings drifting up to his gate. Clear out five of them.',
    progress: (w) => `Mosslings cleared ${Math.min(5, (w.counters['kill.mossling'] ?? 0) - (w.counters['base.moss'] ?? 0))} of 5`,
    ready: (w) => (w.counters['kill.mossling'] ?? 0) - (w.counters['base.moss'] ?? 0) >= 5,
    baseline: ['kill.mossling:base.moss'],
    reward: [{ item: 'leafcutter' }],
    xp: 14,
  },
  markers: {
    id: 'markers',
    name: 'Crooked Markers',
    giver: 'Wren',
    summary: 'Wren is mapping the forest and three trail markers have been knocked askew. Set them straight.',
    progress: (w) => `Markers straightened ${[1, 2, 3].filter((n) => w.flags.has(`marker.${n}`)).length} of 3`,
    ready: (w) => [1, 2, 3].every((n) => w.flags.has(`marker.${n}`)),
    reward: [{ item: 'reed_staff' }],
    xp: 14,
  },
  fountain: {
    id: 'fountain',
    name: 'Seeds for the Fountain',
    giver: 'The dry fountain',
    summary: 'The fountain has three seed shaped hollows. Seedspitters out in the forest carry sunseeds.',
    progress: (w) => `Sunseeds ${Math.min(3, w.count('sunseed'))} of 3`,
    ready: (w) => w.count('sunseed') >= 3,
    take: [{ item: 'sunseed', n: 3 }],
    reward: [{ item: 'moss_charm' }],
    xp: 18,
  },
};

export const QUEST_ORDER = ['names', 'lantern', 'moss', 'markers', 'fountain'] as const;

export type QuestState = 'unknown' | 'active' | 'ready' | 'done';

export function questState(w: QuestView, id: string): QuestState {
  if (w.flags.has(`q.${id}.done`)) return 'done';
  if (!w.flags.has(`q.${id}.started`)) return 'unknown';
  return QUESTS[id]?.ready(w) ? 'ready' : 'active';
}
