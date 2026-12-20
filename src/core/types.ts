/** Fixed internal resolution. Everything in the game is authored for this. */
export const SCREEN_W = 320;
export const SCREEN_H = 180;
export const TILE = 16;

/** Simulation runs at a fixed rate, independent of display refresh. */
export const SIM_HZ = 60;

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Dir = 'down' | 'up' | 'left' | 'right';

export const DIRS: readonly Dir[] = ['down', 'up', 'left', 'right'];

export const DIR_VEC: Readonly<Record<Dir, Vec2>> = {
  down: { x: 0, y: 1 },
  up: { x: 0, y: -1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const OPPOSITE: Readonly<Record<Dir, Dir>> = {
  down: 'up',
  up: 'down',
  left: 'right',
  right: 'left',
};

/**
 * Facing for a movement vector. When the vector is diagonal (equal axes) the
 * previous facing is kept if it is one of the two axes, which stops the sprite
 * flickering between directions on diagonals.
 */
export function dirFromVec(x: number, y: number, fallback: Dir): Dir {
  if (x === 0 && y === 0) return fallback;
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  if (Math.abs(ax - ay) < 1e-6) {
    const fv = DIR_VEC[fallback];
    if ((fv.x !== 0 && x !== 0 && Math.sign(fv.x) === Math.sign(x)) || (fv.y !== 0 && y !== 0 && Math.sign(fv.y) === Math.sign(y))) {
      return fallback;
    }
  }
  if (ax > ay) return x < 0 ? 'left' : 'right';
  return y < 0 ? 'up' : 'down';
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
