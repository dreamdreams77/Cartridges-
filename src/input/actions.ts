import type { Vec2 } from '../core/types';

/**
 * Game actions, independent of device. Keyboard, touch and (later) gamepad all
 * map onto these. The simulation only ever sees an InputFrame.
 */
export const ACTIONS = [
  'up',
  'down',
  'left',
  'right',
  'confirm',
  'cancel',
  'attack',
  'dodge',
  'guard',
  'special',
  'chip',
  'prev',
  'next',
  'menu',
] as const;

export type Action = (typeof ACTIONS)[number];

const BIT: Record<Action, number> = Object.fromEntries(ACTIONS.map((a, i) => [a, 1 << i])) as Record<Action, number>;

export function bitOf(a: Action): number {
  return BIT[a];
}

/** One simulation step worth of input. Plain data, so it can be recorded and replayed. */
export interface InputFrame {
  /** Movement vector, length <= 1. Keyboard diagonals are normalised. */
  move: Vec2;
  /** Bitmask of actions held this step. */
  held: number;
  /** Actions that went down since the previous step (includes taps shorter than a step). */
  pressed: number;
  /** Actions that went up since the previous step. */
  released: number;
  /**
   * Set by the touch layer when touch aim assist is on. With no direction held, an attack turns
   * toward the nearest enemy in reach, and A prefers attacking over talking when an enemy is close.
   * Keyboard and gamepad never set it, so they behave exactly as before.
   */
  assist?: boolean;
}

export function emptyFrame(): InputFrame {
  return { move: { x: 0, y: 0 }, held: 0, pressed: 0, released: 0 };
}

export function isHeld(f: InputFrame, a: Action): boolean {
  return (f.held & BIT[a]) !== 0;
}

export function isPressed(f: InputFrame, a: Action): boolean {
  return (f.pressed & BIT[a]) !== 0;
}

export function isReleased(f: InputFrame, a: Action): boolean {
  return (f.released & BIT[a]) !== 0;
}

/** Build a frame by hand, for tests and replays. */
export function makeFrame(opts: { held?: Action[]; pressed?: Action[]; move?: Vec2 } = {}): InputFrame {
  const held = (opts.held ?? []).reduce((m, a) => m | BIT[a], 0);
  const pressed = (opts.pressed ?? []).reduce((m, a) => m | BIT[a], 0);
  const move = opts.move ?? moveFromMask(held);
  return { move, held: held | pressed, pressed, released: 0 };
}

export function moveFromMask(held: number): Vec2 {
  const x = ((held & BIT.right) !== 0 ? 1 : 0) - ((held & BIT.left) !== 0 ? 1 : 0);
  const y = ((held & BIT.down) !== 0 ? 1 : 0) - ((held & BIT.up) !== 0 ? 1 : 0);
  if (x !== 0 && y !== 0) {
    const k = Math.SQRT1_2;
    return { x: x * k, y: y * k };
  }
  return { x, y };
}
