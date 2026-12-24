import { describe, expect, it } from 'vitest';
import { playChapter } from '../tools/playthrough';

/** What a finished Chapter 1 looks like, side quests and all. */
const DONE = ['chapter1.done', 'drop.stag', 'q.names.done', 'q.lantern.done', 'q.moss.done', 'q.markers.done', 'q.fountain.done', 'chest.overclock', 'chest.second_save', 'hall.lit', 'hall.gift'];

describe('a robot plays Chapter 1 from the opening office to the Developer\'s Room', () => {
  const cases: Array<{ seed: number; reloadEvery?: number }> = [
    { seed: 1 },
    { seed: 2 },
    // The same, but the game is closed and loaded again every few seconds to a minute.
    { seed: 3, reloadEvery: 2500 },
    { seed: 4, reloadEvery: 700 },
    { seed: 5, reloadEvery: 700 },
    // These two once left the Stag, and the charm it drops, inside a wall.
    { seed: 13 },
    { seed: 102 },
  ];
  for (const c of cases) {
    it(`seed ${c.seed}${c.reloadEvery ? `, reloading about every ${Math.round(c.reloadEvery / 60)}s` : ''}`, () => {
      const r = playChapter(c);
      expect(r.stuck).toBeUndefined();
      expect(r.finished).toBe(true);
      expect(r.problems).toEqual([]);
      expect(DONE.filter((f) => !r.world.flags.has(f))).toEqual([]);
      expect(r.world.mapDef.id).toBe('developers_room');
      expect(r.world.party.has('antler_charm')).toBe(true);
      if (c.reloadEvery) expect(r.reloads).toBeGreaterThanOrEqual(3);
    }, 30_000);
  }
});
