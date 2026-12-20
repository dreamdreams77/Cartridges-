import type { Legend } from '../render/pixels';

/**
 * MASTER PALETTE. Every sprite and tile in the game is drawn from these
 * colours (a sprite may add a few of its own). Ramps are hue shifted: shadows
 * lean toward violet and blue, highlights toward warm yellow. That is what
 * keeps a forest, a studio office and a clockwork castle looking like one game.
 * See docs/ART_BIBLE.md.
 */
export const MASTER: Legend = {
  // Ink and violet neutrals
  k: '#15101f', // ink, outlines
  K: '#241a35',
  d: '#3a2d52',
  m: '#58467a',
  l: '#8a78a8',
  w: '#cfc4de',
  W: '#f4eef8',

  // Skin
  s: '#f0c4a0',
  S: '#d4966f',
  z: '#a8664d',

  // Red
  r: '#e0524d',
  R: '#a8303e',
  q: '#6b1f35',

  // Orange and yellow
  o: '#f2913d',
  O: '#c25f2a',
  y: '#ffd45c',
  Y: '#e8a83a',

  // Greens
  g: '#7bd36a',
  G: '#46a35a',
  h: '#2d7050',
  H: '#1c4a47',

  // Teals and blues
  t: '#5fd4d0',
  T: '#3a9cb4',
  b: '#5a88e0',
  B: '#3a5cb0',
  n: '#2a3a7a',

  // Pinks and magentas
  p: '#ff7ab8',
  P: '#d04a98',
  u: '#8a2f78',

  // Woods
  e: '#c98f5a',
  E: '#98623f',
  f: '#6a4030',
  F: '#43281f',

  // Stone
  a: '#b8b4c8',
  A: '#8c88a4',
  c: '#5f5c7a',
  C: '#3f3d58',
};

export function withLegend(extra: Legend): Legend {
  return { ...MASTER, ...extra };
}
