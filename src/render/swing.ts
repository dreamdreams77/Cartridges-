import type { MeleeStep } from '../combat/heroes';
import type { Octant } from '../art/weapons';
import type { Dir } from '../core/types';

/** How a hero holds a weapon at one moment. Offsets are pixels from the middle of the body. */
export interface Hold {
  octant: Octant;
  x: number;
  y: number;
  /** Drawn before the hero, so the body covers part of it. */
  behind: boolean;
  /** How far the body leans the way it is facing, in pixels. Negative is back. */
  lean: number;
  /** Stepping into it, rather than standing. */
  stride: boolean;
}

/** One key position for a hero facing right. */
type Key = readonly [octant: Octant, x: number, y: number];

/** Raised, two positions while the hit is live, and where it comes to rest. Each swing starts where the last one ended. */
const SWINGS: ReadonlyArray<{ raise: Key; through: readonly [Key, Key]; rest: Key }> = [
  { raise: [5, -3, -3], through: [[7, 4, -4], [0, 6, 0]], rest: [1, 4, 3] },
  { raise: [2, 2, 3], through: [[1, 5, 2], [0, 6, -1]], rest: [7, 4, -4] },
  { raise: [5, -4, -4], through: [[7, 4, -5], [0, 7, 0]], rest: [1, 5, 3] },
];

/** Turn a position for a hero facing right to face another way. Left is a mirror image, not a rotation. */
function turn([o, x, y]: Key, facing: Dir): { octant: Octant; x: number; y: number } {
  switch (facing) {
    case 'right':
      return { octant: o, x, y };
    case 'left':
      return { octant: (12 - o) % 8, x: -x, y };
    case 'down':
      return { octant: (o + 2) % 8, x: -y, y: x };
    case 'up':
      return { octant: (o + 6) % 8, x: y, y: -x };
  }
}

/**
 * Malachi's blade at tick `t` of a swing. It follows the timing of the real hit:
 * up during the wind-up, through while the hit is live, then settling.
 */
export function swingHold(step: number, t: number, ms: MeleeStep, facing: Dir): Hold {
  const s = SWINGS[step] ?? (SWINGS[0] as (typeof SWINGS)[number]);
  const live = t - ms.startup;
  const raised = live < 0;
  const through = !raised && live < ms.active;
  const key = raised ? s.raise : through ? s.through[live < ms.active / 2 ? 0 : 1] : s.rest;
  return {
    ...turn(key, facing),
    behind: facing === 'up' || (raised && step !== 1),
    lean: raised ? -1 : live < ms.active + 4 ? 1 : 0,
    stride: !raised && live < ms.active + 5,
  };
}

/** Morrow's wand, pointed along the shot, with a small kick as it goes off. */
export function castHold(t: number, startup: number, shot: { x: number; y: number }, facing: Dir): Hold {
  const octant = (Math.round(Math.atan2(shot.y, shot.x) / (Math.PI / 4)) + 8) % 8;
  const a = (octant * Math.PI) / 4;
  const kick = t >= startup && t < startup + 4;
  const reach = t < startup || kick ? 4 : 5;
  return { octant, x: Math.round(Math.cos(a) * reach), y: Math.round(Math.sin(a) * reach), behind: facing === 'up', lean: kick ? -1 : 0, stride: false };
}
