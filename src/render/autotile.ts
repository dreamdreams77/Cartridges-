import { EDGE_MASK_N, EDGE_MASK_NUB } from '../art/tiles';
import type { PixelImage } from './pixels';

/**
 * Soft borders for path-like ground. Where a path tile meets a different
 * ground, the neighbour's own pixels creep in through a ragged mask, so a dirt
 * road beside grass gets a grassy edge and beside moss gets a mossy one.
 * Pure pixel work with no DOM, so it is testable under Node.
 */

type Mask = boolean[]; // 16 x 16, true = show the neighbour

const S = 16;

function maskFrom(rows: readonly string[]): Mask {
  const m: Mask = new Array<boolean>(S * S).fill(false);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) m[y * S + x] = rows[y]?.[x] === '#';
  return m;
}

function mapMask(m: Mask, f: (x: number, y: number) => [number, number]): Mask {
  const out: Mask = new Array<boolean>(S * S).fill(false);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const [sx, sy] = f(x, y);
      out[y * S + x] = m[sy * S + sx] as boolean;
    }
  }
  return out;
}

const flipHM = (m: Mask): Mask => mapMask(m, (x, y) => [S - 1 - x, y]);
const flipVM = (m: Mask): Mask => mapMask(m, (x, y) => [x, S - 1 - y]);
const transposeM = (m: Mask): Mask => mapMask(m, (x, y) => [y, x]);

const N = maskFrom(EDGE_MASK_N);
const NUB = maskFrom(EDGE_MASK_NUB);

export const MASKS = {
  n: N,
  s: flipVM(N),
  w: transposeM(N),
  e: flipHM(transposeM(N)),
  nw: NUB,
  ne: flipHM(NUB),
  sw: flipVM(NUB),
  se: flipHM(flipVM(NUB)),
} as const;

export type EdgeKey = keyof typeof MASKS;

/** Neighbour images that should creep in, by side or diagonal. Missing means no creep there. */
export type EdgeSources = Partial<Record<EdgeKey, PixelImage>>;

export function hasEdges(src: EdgeSources): boolean {
  return Object.keys(src).length > 0;
}

/**
 * Compose a path tile with neighbour creep. Sides win over corners: a corner
 * only applies when neither of its two adjacent sides already creeps.
 */
export function composeEdges(base: PixelImage, src: EdgeSources): PixelImage {
  if (base.w !== S || base.h !== S) throw new Error('composeEdges expects a 16x16 tile');
  const out = new Uint8ClampedArray(base.data);
  const apply = (key: EdgeKey): void => {
    const img = src[key];
    if (!img) return;
    const mask = MASKS[key];
    for (let i = 0; i < S * S; i++) {
      if (!mask[i]) continue;
      const o = i * 4;
      if ((img.data[o + 3] as number) === 0) continue;
      out[o] = img.data[o] as number;
      out[o + 1] = img.data[o + 1] as number;
      out[o + 2] = img.data[o + 2] as number;
      out[o + 3] = img.data[o + 3] as number;
    }
  };
  for (const k of ['n', 's', 'w', 'e'] as const) apply(k);
  if (!src.n && !src.w) apply('nw');
  if (!src.n && !src.e) apply('ne');
  if (!src.s && !src.w) apply('sw');
  if (!src.s && !src.e) apply('se');
  return { w: S, h: S, data: out };
}
