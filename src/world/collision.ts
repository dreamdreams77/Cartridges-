import type { Rect } from '../core/types';

export type Blocked = (r: Rect) => boolean;

export interface Mover {
  x: number;
  y: number;
}

/** Feet box: 10 wide, 6 tall, centred on x, bottom edge at y. */
export const FEET_W = 10;
export const FEET_H = 6;

export function feetRect(x: number, y: number): Rect {
  return { x: x - FEET_W / 2, y: y - FEET_H, w: FEET_W, h: FEET_H };
}

/**
 * Find which way (+1 or -1) to slide perpendicular to `axis` so a blocked step
 * becomes free, looking up to `nudge` pixels away. 0 means a real wall.
 */
function findSlip(pos: Mover, axis: 'x' | 'y', step: number, blocked: Blocked, nudge: number): -1 | 0 | 1 {
  for (let n = 1; n <= nudge; n++) {
    for (const sd of [1, -1] as const) {
      const fx = axis === 'x' ? pos.x + step : pos.x + sd * n;
      const fy = axis === 'y' ? pos.y + step : pos.y + sd * n;
      const sx = axis === 'x' ? pos.x : pos.x + sd;
      const sy = axis === 'y' ? pos.y : pos.y + sd;
      if (!blocked(feetRect(fx, fy)) && !blocked(feetRect(sx, sy))) return sd;
    }
  }
  return 0;
}

/**
 * Move along one axis in sub-pixel steps of at most 1px, so nothing can tunnel
 * through a thin wall. When blocked, optionally slip around a corner by up to
 * `nudge` pixels, which makes doorways and tree trunks forgiving to walk past.
 * Returns true if it was stopped by something.
 */
export function stepAxis(pos: Mover, axis: 'x' | 'y', amount: number, blocked: Blocked, nudge = 0): boolean {
  if (amount === 0) return false;
  const dir = Math.sign(amount);
  let remaining = Math.abs(amount);
  while (remaining > 1e-9) {
    const s = Math.min(1, remaining);
    const nx = axis === 'x' ? pos.x + dir * s : pos.x;
    const ny = axis === 'y' ? pos.y + dir * s : pos.y;
    if (!blocked(feetRect(nx, ny))) {
      pos.x = nx;
      pos.y = ny;
      remaining -= s;
      continue;
    }
    const slip = nudge > 0 ? findSlip(pos, axis, dir * s, blocked, nudge) : 0;
    if (slip === 0) return true;
    if (axis === 'x') pos.y += slip * s;
    else pos.x += slip * s;
    remaining -= s * 0.5; // slipping costs a little speed
  }
  return false;
}

/** Move by (dx, dy), axis by axis. Returns which axes were blocked. */
export function moveEntity(pos: Mover, dx: number, dy: number, blocked: Blocked, nudge = 3): { hitX: boolean; hitY: boolean } {
  const hitX = stepAxis(pos, 'x', dx, blocked, dy === 0 ? nudge : 0);
  const hitY = stepAxis(pos, 'y', dy, blocked, dx === 0 ? nudge : 0);
  return { hitX, hitY };
}
