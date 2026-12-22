import { PCanvas, grid } from './canvas';
import { MASTER } from './legend';
import { flipH, flipV, parsePixels, transpose, type PixelImage } from '../render/pixels';

/**
 * Combat effects. Slash arcs are crescents cut from two circles and banded
 * from bright edge to soft inside, authored facing right and turned for the
 * other directions. Everything else is drawn by hand. Effects fade by alpha,
 * never by smoothing, so they stay crisp.
 */

const img = (name: string, rows: readonly string[]): PixelImage => parsePixels(rows, MASTER, name);

interface SweepOpts {
  w: number;
  h: number;
  /** Centre of the circle the arc is part of; may sit outside the image. */
  cx: number;
  cy: number;
  /** Outer radius, arc half-angle in degrees, and thickness at the middle. */
  R: number;
  theta: number;
  T: number;
  bands: [string, string, string];
}

/**
 * A swoosh: an arc that is thickest in the middle and tapers to points. The
 * leading edge is bright, and the trailing side is dithered so it fades out.
 */
function sweep(o: SweepOpts): string[] {
  const c = new PCanvas(o.w, o.h);
  const th = (o.theta * Math.PI) / 180;
  for (let y = 0; y < o.h; y++) {
    for (let x = 0; x < o.w; x++) {
      const dx = x + 0.5 - o.cx;
      const dy = y + 0.5 - o.cy;
      const rho = Math.hypot(dx, dy);
      const phi = Math.atan2(dy, dx);
      if (Math.abs(phi) > th) continue;
      const thick = o.T * Math.pow(Math.max(0, 1 - (phi / th) ** 2), 0.75);
      const k = o.R - rho;
      if (k < 0 || k > thick) continue;
      const f = k / Math.max(thick, 0.001);
      if (f < 0.34 || thick < 2) c.px(x, y, o.bands[0]);
      else if (f < 0.64) c.px(x, y, o.bands[1]);
      else if ((x + y) % 2 === 0) c.px(x, y, o.bands[2]);
    }
  }
  return c.rows();
}

export const SLASH_RIGHT: Readonly<Record<number, PixelImage>> = {
  // Malachi, first swing: a clean white arc
  0: img('slash0', sweep({ w: 14, h: 26, cx: -6, cy: 13, R: 19.5, theta: 42, T: 6, bands: ['W', 'w', 'a'] })),
  // second swing: the same arc, swung back the other way
  1: img('slash1', sweep({ w: 14, h: 28, cx: -7, cy: 14, R: 20.5, theta: 43, T: 6.5, bands: ['W', 'w', 'a'] })),
  // third: the ember strike, bigger and hotter
  2: img('slash2', sweep({ w: 18, h: 32, cx: -8, cy: 16, R: 25.5, theta: 40, T: 9, bands: ['y', 'o', 'r'] })),
  // the Stag's antler sweep
  3: img('slash3', sweep({ w: 26, h: 38, cx: -12, cy: 19, R: 37, theta: 33, T: 12, bands: ['W', 'w', 'l'] })),
};

export function slashSprite(step: number, dir: 'up' | 'down' | 'left' | 'right'): PixelImage {
  let base = SLASH_RIGHT[step] ?? (SLASH_RIGHT[0] as PixelImage);
  if (step === 1) base = flipV(base); // the backswing comes from the other side
  switch (dir) {
    case 'right':
      return base;
    case 'left':
      return flipH(base);
    case 'down':
      return transpose(base);
    case 'up':
      return flipV(transpose(base));
  }
}

// ----------------------------------------------------------------- hit sparks

export const HIT_SPARK: readonly PixelImage[] = [
  img('spark0', grid('spark0', 9, ['.........', '....y....', '....y....', '...yWy...', '.yyWWWyy.', '...yWy...', '....y....', '....y....', '.........'])),
  img('spark1', grid('spark1', 9, ['....Y....', '.Y..y..Y.', '..y.W.y..', '...yWy...', 'YyWWWWWyY', '...yWy...', '..y.W.y..', '.Y..y..Y.', '....Y....'])),
  img('spark2', grid('spark2', 9, ['Y...Y...Y', '.........', '..y...y..', '.........', 'Y...W...Y', '.........', '..y...y..', '.........', 'Y...Y...Y'])),
];

export const BLOCK_SPARK: readonly PixelImage[] = [
  img('block0', grid('block0', 9, ['.........', '....a....', '...aWa...', '..aWWWa..', '.aWWWWWa.', '..aWWWa..', '...aWa...', '....a....', '.........'])),
  img('block1', grid('block1', 9, ['....A....', '.A..a..A.', '..a.W.a..', '.....W...', 'AaW.k.WaA', '.....W...', '..a.W.a..', '.A..a..A.', '....A....'])),
];

/** The bigger burst for combos: Overload and Short Circuit. */
export const BURST: readonly PixelImage[] = [
  img('burst0', grid('burst0', 17, [
    '.................', '........y........', '........y........', '.......yWy.......', '.......yWy.......', '...y..yyWyy..y...', '....yyyWWWyyy....', '.....yWWWWWy.....', 'yyyyWWWWWWWWyyyyy'.slice(0, 17), '.....yWWWWWy.....', '....yyyWWWyyy....', '...y..yyWyy..y...', '.......yWy.......', '.......yWy.......', '........y........', '........y........', '.................',
  ])),
  img('burst1', grid('burst1', 17, [
    '........Y........', '..Y.....y.....Y..', '...y....y....y...', '....y...y...y....', '.....y.yWy.y.....', '......yyWyy......', 'Y.....yWWWy.....Y', '.yyy.yWWWWWy.yyy.', 'Yyyyyyy.WWW.yyyyY'.slice(0, 17), '.yyy.yWWWWWy.yyy.', 'Y.....yWWWy.....Y', '......yyWyy......', '.....y.yWy.y.....', '....y...y...y....', '...y....y....y...', '..Y.....y.....Y..', '........Y........',
  ])),
  img('burst2', grid('burst2', 17, [
    'Y.......Y.......Y', '.................', '..y...........y..', '.................', '....Y.......Y....', '.................', '.................', '.................', 'Y...............Y', '.................', '.................', '.................', '....Y.......Y....', '.................', '..y...........y..', '.................', 'Y.......Y.......Y',
  ])),
];

// ----------------------------------------------------------------------- dust

function puff(r: number, hi: string, mid: string, lo: string): string[] {
  const s = r * 2 + 3;
  const c = new PCanvas(s, s);
  c.ellipse(s / 2, s / 2, r + 0.5, r - 0.2, lo);
  c.ellipse(s / 2 - 0.6, s / 2 - 0.8, r - 0.8, r - 1.2, mid);
  c.ellipse(s / 2 - 1.2, s / 2 - 1.6, Math.max(1, r - 2.2), Math.max(1, r - 2.6), hi);
  return c.rows();
}

export const PUFF: readonly PixelImage[] = [3, 4, 5].map((r) => img(`puff${r}`, puff(r, 'W', 'w', 'a')));

// ---------------------------------------------------------------- projectiles

export const BOLT: readonly PixelImage[] = [
  img('bolt0', grid('bolt0', 8, ['..tttt..', '.tWWWWt.', 'tWWyyWWt', 'tWyyyyWt', 'tWyyyyWt', 'tWWyyWWt', '.tWWWWt.', '..tttt..'])),
  img('bolt1', grid('bolt1', 8, ['...tt...', '..tWWt..', '.tWyyWt.', 'ttWyyWtt', 'ttWyyWtt', '.tWyyWt.', '..tWWt..', '...tt...'])),
];

export const SEED: readonly PixelImage[] = [
  img('seed0', grid('seed0', 7, ['..kkk..', '.kppPk.', 'kppyPPk', 'kpyyPPk', 'kPPPPuk', '.kuuuk.', '..kkk..'])),
  img('seed1', grid('seed1', 7, ['..kkk..', '.kPppk.', 'kPPyppk', 'kPPyypk', 'kuPPPPk', '.kuuuk.', '..kkk..'])),
];

export const STAR_FALL: readonly PixelImage[] = [
  img('star0', grid('star0', 13, [
    '......y......', '......y......', '.....yWy.....', '.....yWy.....', '..yyyyWyyyy..', '...yWWWWWy...', '....yWWWy....', '...yWWWWWy...', '..yyyyWyyyy..', '.....yWy.....', '.....yWy.....', '......y......', '......y......',
  ])),
  img('star1', grid('star1', 13, [
    '......Y......', '.Y....y....Y.', '..y...y...y..', '...y.yWy.y...', '....yyWyy....', '...yWWWWWy...', 'YyyyWWWWWyyyY', '...yWWWWWy...', '....yyWyy....', '...y.yWy.y...', '..y...y...y..', '.Y....y....Y.', '......Y......',
  ])),
];

/** Root spike, rising: three frames from a point to full height. 16x22. */
export function spikeFrames(): PixelImage[] {
  const make = (h: number): PixelImage => {
    const c = new PCanvas(16, 22);
    const base = 20;
    // dirt kicked up
    c.ellipse(8, base + 0.5, 7, 2, 'E');
    c.ellipse(8, base, 6, 1.4, 'f');
    // three thorns of different heights
    const thorn = (x: number, hh: number, w: number): void => {
      for (let j = 0; j < hh; j++) {
        const half = Math.max(0, Math.round((w * (j + 1)) / hh / 2));
        for (let i = -half; i <= half; i++) c.px(x + i, base - 1 - (hh - 1 - j), i < 0 ? 'e' : i === 0 ? 'y' : 'E');
      }
    };
    thorn(8, h, 4);
    thorn(4, Math.round(h * 0.6), 3);
    thorn(12, Math.round(h * 0.7), 3);
    return img(`spike${h}`, c.rows().map((r) => r));
  };
  return [make(7), make(13), make(18)];
}

export const SPIKES: readonly PixelImage[] = spikeFrames();

/** Dazed stars, 5x5. */
export const DAZE_STAR: PixelImage = img('daze', grid('daze', 5, ['..y..', '..y..', 'yyWyy', '.yWy.', 'y...y']));

/** Flame lick for the Ember Spin ring, 8x10. */
export const FLAME: readonly PixelImage[] = [
  img('flame0', grid('flame0', 8, ['...y....', '...yy...', '..yoy...', '..yooy..', '.yoooyy.', '.yorroy.', '.oorrroo', '..orrro.', '..oorro.', '...ooo..'])),
  img('flame1', grid('flame1', 8, ['....y...', '...yy...', '...yoy..', '..yooy..', '.yyooyy.', '.yorroy.', 'oorrrroo', '.orrrro.', '..orro..', '...oo...'])),
];

/** Glint: a tiny cross used for embers and sparks floating up. */
export const GLINT: readonly PixelImage[] = [
  img('glint0', ['y']),
  img('glint1', grid('glint1', 3, ['.y.', 'yWy', '.y.'])),
];

/** The hero's raised guard, seen from the front. 10x12. */
export const GUARD_UP: readonly PixelImage[] = [
  img('guard0', grid('guard0', 10, ['..kkkkkk..', '.kbbbbbbk.', 'kbBBBBBBbk', 'kbBWWWWBbk', 'kbBWbbWBbk', 'kbBWbbWBbk', 'kbBWWWWBbk', '.kbBBBBbk.', '.kbBBBBbk.', '..kbBBbk..', '...kbbk...', '....kk....'])),
  img('guard1', grid('guard1', 10, ['..kkkkkk..', '.kWWWWWWk.', 'kWbbbbbbWk', 'kWbWWWWbWk', 'kWbWWWWbWk', 'kWbWWWWbWk', 'kWbWWWWbWk', '.kWbbbbWk.', '.kWbbbbWk.', '..kWbbWk..', '...kWWk...', '....kk....'])),
];
