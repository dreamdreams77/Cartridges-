/**
 * Terrain and floor tiles, 16x16, hand placed. Characters come from the master
 * palette in legend.ts. Animated tiles list several frames.
 */
export interface TileArt {
  frames: string[][];
  /** Ticks per frame for animated tiles. */
  speed?: number;
}

const grassA = [
  'GGGGGGGGGGGGGGGG',
  'GGgGGGGGGGGGGgGG',
  'GGhGGGGGGGGGGhGG',
  'GGGGGGGGgGGGGGGG',
  'GGGGGGGGhGGGGGGG',
  'GgGGGGGGGGGGgGGG',
  'GhGGGGGGGGGGhGGG',
  'GGGGGGgGGGGGGGGG',
  'GGGGGGhGGGGGGGgG',
  'GGGgGGGGGGGGGGhG',
  'GGGhGGGGGGGgGGGG',
  'GGGGGGGGGGGhGGGG',
  'GGGGGGgGGGGGGGGG',
  'GGGGGGhGGGGGGgGG',
  'GGgGGGGGGGGGGhGG',
  'GGhGGGGGGGGGGGGG',
];

const grassB = [
  'GGGGGGGGGGGGGGGG',
  'GGGGGGGGGGGGGGGG',
  'GgGGGGGGGGgGGGGG',
  'GhGGGGGGGGhGGGGG',
  'GGGGGGgGGGGGGGGG',
  'GGGGGGhGGGGGGGgG',
  'GGGGGGGGGGGGGGhG',
  'GGgGGGGGGGGGGGGG',
  'GGhGGGGGGGGgGGGG',
  'GGGGGGGGGGGhGGGG',
  'GGGGGgGGGGGGGGGG',
  'GGGGGhGGGGGGGGgG',
  'GgGGGGGGGGGGGGhG',
  'GhGGGGGGGGgGGGGG',
  'GGGGGGGGGGhGGGGG',
  'GGGGGGGGGGGGGGGG',
];

const grassFlowers = [
  'GGGGGGGGGGGGGGGG',
  'GGgGGGGGGGGGpGGG',
  'GGhGGGGGGGGpypGG',
  'GGGGGGGGGGGGpGGG',
  'GGGGGGGGGGGGGGGG',
  'GGGGgGGGGGGGGGGG',
  'GGGGhGGGGGGGGGGG',
  'GGGGGGGGGGGGGGGG',
  'GGGGGGGGGGGGGGGG',
  'GGGGGGGGGGGGGGGG',
  'GGGGWGGGGGGGGGgG',
  'GGGWyWGGGGGGGGhG',
  'GGGGWGGGGGGGGGGG',
  'GGGGGGGGGgGGGGGG',
  'GGGGGGGGGhGGGGGG',
  'GGGGGGGGGGGGGGGG',
];

const dirt = [
  'eeeeeeeeeeeeeeee',
  'eeeEeeeeeeeeeEee',
  'eeeeeeeeeeeeeeee',
  'eeeeeeaAeeeeeeee',
  'eeeeeeeeeeEeeeee',
  'eEeeeeeeeeeeeeee',
  'eeeeeeeeeeeeeeEe',
  'eeeeeeeeeeeeeeee',
  'eeeeEeeeeeeeeeee',
  'eeeeeeeeeaAeeeee',
  'eeeeeeeeeeeeeeee',
  'eeEeeeeeeeeeEeee',
  'eeeeeeeeeeeeeeee',
  'eeeeeeeEeeeeeeee',
  'eeeeeeeeeeeeeeEe',
  'eeeeeeeeeeeeeeee',
];

const cobble = [
  'cccccccccccccccc',
  'caAAAAAcaAAAAAAc',
  'cAAAAAAcAAAAAAAc',
  'cAAAAAAcAAAAAAAc',
  'cccccccccccccccc',
  'AAAcaAAAAAAcaAAA',
  'AAAcAAAAAAAcAAAA',
  'AAAcAAAAAAAcAAAA',
  'cccccccccccccccc',
  'caAAAAAcaAAAAAAc',
  'cAAAAAAcAAAAAAAc',
  'cAAAAAAcAAAAAAAc',
  'cccccccccccccccc',
  'AAAcaAAAAAAcaAAA',
  'AAAcAAAAAAAcAAAA',
  'AAAcAAAAAAAcAAAA',
];

const voidA = [
  'KKKKKKKKKKKKKKKK',
  'KKKKKKKKKKKKKKKK',
  'dddddddddddddddd',
  'KKKKKKKKKKtKKKKK',
  'KKKKKKKKKKKKKKKK',
  'KKKKKKKKKKKKKKKK',
  'dddddddddddddddd',
  'KKKKpKKKKKKKKKKK',
  'KKKKKKKKKKKKKKKK',
  'KKKKKKKKKKKKKKKK',
  'dddddddddddddddd',
  'KKKKKKKKKKKKKKKK',
  'KKKKKKKKKKKKKKtK',
  'KKKKKKKKKKKKKKKK',
  'dddddddddddddddd',
  'KKKKKKKKKKKKKKKK',
];

const voidB = [
  'KKKKKKKKKKKKKKKK',
  'dddddddddddddddd',
  'KKKKKKKKKKKKKKKK',
  'KKKKKKKKKKKKKKKK',
  'KKKKKKKKKKKKKKKK',
  'dddddddddddddddd',
  'KKKKKKKKKKKKpKKK',
  'KKKKKKKKKKKKKKKK',
  'KKKKKKKKKKKKKKKK',
  'dddddddddddddddd',
  'KKtKKKKKKKKKKKKK',
  'KKKKKKKKKKKKKKKK',
  'KKKKKKKKKKKKKKKK',
  'dddddddddddddddd',
  'KKKKKKKKKKKKKKKK',
  'KKKKKKKKKKKKKKKK',
];

const moss = [
  'hhhhhhhhhhhhhhhh',
  'hhGhhhhhhhhhhhGh',
  'hhHhhhhhhhhhhhHh',
  'hhhhhhhhhhhhhhhh',
  'hhhhhhhhGhhhhhhh',
  'hhhhhhhhHhhhhhhh',
  'hGhhhhhhhhhhhhhh',
  'hHhhhhhhhhhhGhhh',
  'hhhhhhhhhhhhHhhh',
  'hhhhhGhhhhhhhhhh',
  'hhhhhHhhhhhhhhGh',
  'hhhhhhhhhhhhhhHh',
  'hhGhhhhhhhhhhhhh',
  'hhHhhhhhhhhGhhhh',
  'hhhhhhhhhhhHhhhh',
  'hhhhhhhhhhhhhhhh',
];

const mossB = [
  'hhhhhhhhhhhhhhhh',
  'hhhhhhhhhhhhhhhh',
  'hhhhhGhhhhhhhhhh',
  'hhhhhHhhhhhhhhGh',
  'hGhhhhhhhhhhhhHh',
  'hHhhhhhhhhhhhhhh',
  'hhhhhhhhhhGhhhhh',
  'hhhhhhhhhhHhhhhh',
  'hhhGhhhhhhhhhhhh',
  'hhhHhhhhhhhhhGhh',
  'hhhhhhhhhhhhhHhh',
  'hhhhhhGhhhhhhhhh',
  'hhhhhhHhhhhhhhhh',
  'GhhhhhhhhhGhhhhh',
  'HhhhhhhhhhHhhhhh',
  'hhhhhhhhhhhhhhhh',
];

const leaf = [
  'ffffffffffffffff',
  'ffOffffffffffEff',
  'ffffffffffffffff',
  'ffffffYfffffffff',
  'fffffffffOffffff',
  'fEffffffffffffff',
  'ffffffffffffOfff',
  'ffffffffffffffff',
  'ffffEfffffffffff',
  'ffffffffffYfffff',
  'ffffffffffffffff',
  'ffOfffffffffEfff',
  'ffffffffffffffff',
  'fffffffOffffffff',
  'ffffffffffffffOf',
  'ffffffffffffffff',
];

const woodFloor = [
  'fffffFffffffffff',
  'fEfffFffffffffEf',
  'fffffFffffffffff',
  'FFFFFFFFFFFFFFFF',
  'ffffffffffffFfff',
  'ffEfffffffffFfff',
  'ffffffffffffFfff',
  'FFFFFFFFFFFFFFFF',
  'ffffffffFfffffff',
  'fEffffffFfffffEf',
  'ffffffffFfffffff',
  'FFFFFFFFFFFFFFFF',
  'fffFffffffffffff',
  'fffFfffEffffffff',
  'fffFffffffffffff',
  'FFFFFFFFFFFFFFFF',
];

const wallUp = [
  'KKKKKKKKKKKKKKKK',
  'mmmmmmmmmmmmmmmm',
  'dddKdddddddKdddd',
  'dddKdddddddKdddd',
  'dddKdddddddKdddd',
  'dddKdddddddKdddd',
  'dddKdddddddKdddd',
  'dddKdddddddKdddd',
  'dddKdddddddKdddd',
  'dddKdddddddKdddd',
  'dddKdddddddKdddd',
  'dddKdddddddKdddd',
  'dddKdddddddKdddd',
  'dddKdddddddKdddd',
  'dddKdddddddKdddd',
  'dddKdddddddKdddd',
];

const wallLow = [
  'dddKdddddddKdddd',
  'dddKdddddddKdddd',
  'dddKdddddddKdddd',
  'dddKdddddddKdddd',
  'dddKdddddddKdddd',
  'dddKdddddddKdddd',
  'dddKdddddddKdddd',
  'dddKdddddddKdddd',
  'dddKdddddddKdddd',
  'dddKdddddddKdddd',
  'dddKdddddddKdddd',
  'EEEEEEEEEEEEEEEE',
  'EEEEEEEEEEEEEEEE',
  'ffffffffffffffff',
  'ffffffffffffffff',
  'FFFFFFFFFFFFFFFF',
];

const wallCap = [
  'mmmmmmmmmmmmmmmm',
  'dddddddddddddddd',
  'dddddddddddddddd',
  'dddddddddddddddd',
  'dddddddddddddddd',
  'dddddddddddddddd',
  'dddddddddddddddd',
  'dddddddddddddddd',
  'dddddddddddddddd',
  'dddddddddddddddd',
  'dddddddddddddddd',
  'dddddddddddddddd',
  'dddddddddddddddd',
  'KKKKKKKKKKKKKKKK',
  'KKKKKKKKKKKKKKKK',
  'KKKKKKKKKKKKKKKK',
];

import { CHAPTER1_TILES } from './chapter1';

export const TILE_ART: Readonly<Record<string, TileArt>> = {
  ...CHAPTER1_TILES,
  grassA: { frames: [grassA] },
  grassB: { frames: [grassB] },
  grassFlowers: { frames: [grassFlowers] },
  dirt: { frames: [dirt] },
  cobble: { frames: [cobble] },
  void: { frames: [voidA, voidB], speed: 22 },
  moss: { frames: [moss] },
  mossB: { frames: [mossB] },
  leaf: { frames: [leaf] },
  woodFloor: { frames: [woodFloor] },
  wallUp: { frames: [wallUp] },
  wallLow: { frames: [wallLow] },
  wallCap: { frames: [wallCap] },
};

/**
 * Where a path-like tile meets a different tile, the neighbour's own pixels
 * creep into the path through this ragged mask, so the border always matches
 * whatever ground is next to it. `#` shows the neighbour, `.` shows the path.
 */
export const EDGE_MASK_N: readonly string[] = [
  '################',
  '###.########.###',
  '#..##..###.###..',
  '...#.....#....#.',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
];

/** Inner corner: the diagonal neighbour is different but both sides are the same. */
export const EDGE_MASK_NUB: readonly string[] = [
  '###.............',
  '##..............',
  '#...............',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
];
