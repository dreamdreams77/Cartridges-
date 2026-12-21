import type { TileDef } from '../world/types';

/**
 * Tile table and the characters maps use to refer to them.
 *
 * Ground characters:
 *   g grass   G grass (dark)   f flowers   d dirt path   c cobble   v void
 *   m moss    M moss (dark)    l leaves    p wood floor
 *   s flagstone   S flagstone (cracked)   r carpet runner
 *   ,  grass with fixed random variety     ;  moss with fixed random variety
 * Object characters (solid):
 *   W wall face   w wall base   #  wall cap   B library shelves   X solid rock
 */
export const TILES: Record<string, TileDef> = {
  grassA: { id: 'grassA', art: 'grassA' },
  grassB: { id: 'grassB', art: 'grassB' },
  grassFlowers: { id: 'grassFlowers', art: 'grassFlowers' },
  dirt: { id: 'dirt', art: 'dirt', edges: true },
  cobble: { id: 'cobble', art: 'cobble', edges: true },
  void: { id: 'void', art: 'void', solid: true },
  moss: { id: 'moss', art: 'moss' },
  mossB: { id: 'mossB', art: 'mossB' },
  leaf: { id: 'leaf', art: 'leaf', edges: true },
  woodFloor: { id: 'woodFloor', art: 'woodFloor' },
  wallUp: { id: 'wallUp', art: 'wallUp', solid: true },
  wallLow: { id: 'wallLow', art: 'wallLow', solid: true },
  wallCap: { id: 'wallCap', art: 'wallCap', solid: true },
  flagstone: { id: 'flagstone', art: 'flagstone' },
  flagstoneB: { id: 'flagstoneB', art: 'flagstoneB' },
  carpetV: { id: 'carpetV', art: 'carpetV' },
  bookWall: { id: 'bookWall', art: 'bookWall', solid: true },
  wallMass: { id: 'wallMass', art: 'wallMass', solid: true },
};

export const GROUND_CHARS: Record<string, string> = {
  g: 'grassA',
  G: 'grassB',
  f: 'grassFlowers',
  d: 'dirt',
  c: 'cobble',
  v: 'void',
  m: 'moss',
  M: 'mossB',
  l: 'leaf',
  p: 'woodFloor',
  s: 'flagstone',
  S: 'flagstoneB',
  r: 'carpetV',
};

export const OBJECT_CHARS: Record<string, string> = {
  W: 'wallUp',
  w: 'wallLow',
  '#': 'wallCap',
  B: 'bookWall',
  X: 'wallMass',
};
