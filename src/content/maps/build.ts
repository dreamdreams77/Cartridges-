import { TILE, type Rect } from '../../core/types';
import { Rng } from '../../core/rng';
import type { PropPlacement } from '../../world/types';

/** A character grid for authoring a map without counting columns by hand. */
export class Grid {
  private readonly cells: string[][];

  constructor(
    readonly w: number,
    readonly h: number,
    fill: string,
  ) {
    this.cells = Array.from({ length: h }, () => new Array<string>(w).fill(fill));
  }

  get(x: number, y: number): string {
    return this.cells[y]?.[x] ?? '';
  }

  set(x: number, y: number, ch: string): this {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) (this.cells[y] as string[])[x] = ch;
    return this;
  }

  /** Inclusive tile rectangle. */
  rect(x0: number, y0: number, x1: number, y1: number, ch: string): this {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, ch);
    return this;
  }

  /** Axis-aligned polyline of tile coordinates, painted with a square brush. */
  line(points: ReadonlyArray<readonly [number, number]>, ch: string, brush = 1): this {
    for (let i = 0; i + 1 < points.length; i++) {
      const [ax, ay] = points[i] as readonly [number, number];
      const [bx, by] = points[i + 1] as readonly [number, number];
      const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
      for (let s = 0; s <= n; s++) {
        const x = ax + Math.sign(bx - ax) * s;
        const y = ay + Math.sign(by - ay) * s;
        this.rect(x, y, x + brush - 1, y + brush - 1, ch);
      }
    }
    return this;
  }

  rows(): string[] {
    return this.cells.map((r) => r.join(''));
  }
}

/** Inclusive tile rectangle to a pixel rectangle. */
export function tiles(x0: number, y0: number, x1: number, y1: number): Rect {
  return { x: x0 * TILE, y: y0 * TILE, w: (x1 - x0 + 1) * TILE, h: (y1 - y0 + 1) * TILE };
}

export interface ScatterOptions {
  seed: number;
  count: number;
  props: readonly string[];
  /** Tile region to scatter in, inclusive. */
  region: readonly [number, number, number, number];
  /** Pixel size of each prop, for keeping spacing. */
  size: number;
  /** Return true if this tile may hold a prop. */
  allow: (tx: number, ty: number) => boolean;
  /** Minimum distance between placed props, in pixels. */
  spacing?: number;
  /** Already placed props to keep away from. */
  existing?: readonly PropPlacement[];
}

/**
 * Deterministic scatter: same seed, same forest. Rejects spots that aren't
 * allowed or are too close to something already placed.
 */
export function scatter(o: ScatterOptions): PropPlacement[] {
  const rng = new Rng(o.seed);
  const out: PropPlacement[] = [];
  const [x0, y0, x1, y1] = o.region;
  const spacing = o.spacing ?? 20;
  let tries = 0;
  while (out.length < o.count && tries++ < o.count * 40) {
    const tx = x0 + rng.int(x1 - x0 + 1);
    const ty = y0 + rng.int(y1 - y0 + 1);
    if (!o.allow(tx, ty)) continue;
    const x = tx * TILE + rng.int(TILE) - Math.floor(o.size / 2) + 8;
    const y = ty * TILE + rng.int(TILE) - o.size + 16;
    const cx = x + o.size / 2;
    const cy = y + o.size;
    const near = [...out, ...(o.existing ?? [])].some((p) => Math.hypot(p.x - x, p.y - y) < spacing);
    if (near) continue;
    if (!o.allow(Math.floor(cx / TILE), Math.floor((cy - 4) / TILE))) continue;
    out.push({ prop: rng.pick(o.props), x, y });
  }
  return out;
}
