import { rl } from '../render/pixels';
import { PCanvas } from './canvas';
import { coolCat, doggyDog, garland, giftPile, guildHouse, guildTable, guildTree, present, questBoard, snowWindow, stockings, treeSwitch } from './hall';
import { chapter1Props } from './chapter1';

/**
 * Props: anything bigger than one tile that stands in the world. Each is drawn
 * from the master palette and y-sorted against characters by its bottom edge,
 * so you walk behind trees and house roofs without any special layers.
 */
export interface PropArt {
  frames: string[][];
  /** Ticks per frame for animated props. */
  speed?: number;
}

// ---------------------------------------------------------------- shadows

export const SHADOW_LEGEND = { _: '#15101f66' } as const;

function shadow(w: number, h: number): string[] {
  return new PCanvas(w, h).ellipse(w / 2, h / 2, w / 2 - 0.5, h / 2 - 0.3, '_').rows();
}

export const SHADOWS: Readonly<Record<string, string[]>> = {
  s: shadow(16, 6),
  m: shadow(24, 8),
  l: shadow(32, 10),
  xl: shadow(48, 14),
};

// ---------------------------------------------------------------- nature

const tree: string[] = [
  rl('.8 H8 .8', 24),
  rl('.6 H1 g2 G8 H1 .6', 24),
  rl('.4 H1 g4 G10 H1 .4', 24),
  rl('.3 H1 g5 G11 H1 .3', 24),
  rl('.2 H1 g5 G12 h1 H1 .2', 24),
  rl('.1 H1 G1 g4 G13 h2 H1 .1', 24),
  rl('.1 H1 G2 g3 G13 h2 H1 .1', 24),
  rl('H1 G3 g2 G14 h3 H1', 24),
  rl('H1 G19 h3 H1', 24),
  rl('H1 G7 g1 G9 h5 H1', 24),
  rl('H1 G17 h5 H1', 24),
  rl('H1 G16 h6 H1', 24),
  rl('H1 h1 G14 h7 H1', 24),
  rl('H1 h2 G12 h8 H1', 24),
  rl('.1 H1 h3 G10 h7 H1 .1', 24),
  rl('.1 H1 h6 G6 h8 H1 .1', 24),
  rl('.2 H1 h18 H1 .2', 24),
  rl('.3 H1 h16 H1 .3', 24),
  rl('.5 H3 h8 H3 .5', 24),
  rl('.7 H10 .7', 24),
  ...Array.from({ length: 7 }, () => rl('.8 k1 e1 E4 f1 k1 .8', 24)),
  rl('.7 k1 e1 E5 f2 k1 .7', 24),
  rl('.6 k1 e2 E5 f3 k1 .6', 24),
  rl('.6 k12 .6', 24),
  rl('.24', 24),
  rl('.24', 24),
];

const bush: string[] = [
  '................',
  '.....HHHHHH.....',
  '...HHGGggGGHH...',
  '..HGGggggGGGGH..',
  '.HGGgggGGGGGGGH.',
  '.HGGggGGGGGGGhH.',
  'HGGGGGGGGGGGGhhH',
  'HGGGGGGGGGGGhhhH',
  'HHGGGGGGGGhhhhHH',
  '.HHhhGGGhhhhhHH.',
  '..HHHhhhhhhHHH..',
  '....HHHHHHHH....',
];

const rock: string[] = [
  rl('.16', 16),
  rl('.16', 16),
  rl('.6 k4 .6', 16),
  rl('.4 k2 a3 W1 k2 .4', 16),
  rl('.3 k1 a3 W2 a2 A1 k1 .3', 16),
  rl('.2 k1 a8 A2 k1 .2', 16),
  rl('.2 k1 a7 A3 k1 .2', 16),
  rl('.1 k1 a8 A3 c1 k1 .1', 16),
  rl('.1 k1 a6 A4 c2 k1 .1', 16),
  rl('k1 a4 A5 c5 k1', 16),
  rl('.1 k14 .1', 16),
  rl('.16', 16),
];

const stump: string[] = new PCanvas(16, 12)
  .ellipse(8, 9, 7.2, 2.6, 'k')
  .rect(1, 4, 14, 5, 'k')
  .rect(2, 4, 12, 5, 'E')
  .rect(2, 4, 2, 5, 'e')
  .rect(12, 4, 2, 5, 'f')
  .rect(5, 5, 1, 4, 'f')
  .rect(8, 5, 1, 4, 'f')
  .rect(10, 6, 1, 3, 'f')
  .ellipse(8, 4, 7.2, 3.2, 'k')
  .ellipse(8, 4, 6.2, 2.5, 'e')
  .ellipse(8, 4, 3.8, 1.5, 'E')
  .ellipse(8, 4, 1.6, 0.8, 'f')
  .rows();

const mushrooms: string[] = new PCanvas(16, 10)
  .blit(2, 2, ['.kkkk.', 'krrWrk', 'kRrrrk', '.kkkk.', '..kWk.', '..kWk.'])
  .blit(9, 4, ['.kkk.', 'krWrk', 'kRrrk', '..kWk', '..kWk'])
  .rows();

const flowerPatch: string[] = new PCanvas(16, 8)
  .blit(1, 1, ['.p.', 'pyp', '.p.'])
  .blit(8, 0, ['.W.', 'WyW', '.W.'])
  .blit(11, 4, ['.p.', 'pyp', '.p.'])
  .blit(4, 5, ['.y.', 'yWy', '.y.'])
  .px(2, 4, 'g')
  .px(2, 5, 'h')
  .px(9, 3, 'g')
  .px(9, 4, 'h')
  .px(12, 7, 'g')
  .rows();

const ruin: string[] = new PCanvas(16, 32)
  .slab(2, 6, 12, 26, 'a', 'k', 'W', 'A')
  .rect(2, 30, 12, 2, 'c')
  .rect(2, 14, 12, 1, 'c')
  .rect(2, 22, 12, 1, 'c')
  .blit(1, 3, ['..kk.kk.', '.kaakaak', 'kaaAaaAk'])
  .blit(1, 5, ['kaAaaAak'])
  .rect(3, 7, 2, 2, 'G')
  .rect(3, 8, 3, 1, 'h')
  .px(10, 9, 'G')
  .rect(10, 24, 3, 2, 'h')
  .px(11, 24, 'G')
  .px(4, 16, 'g')
  .px(4, 17, 'G')
  .rows();

const sign: string[] = [
  rl('.1 k14 .1', 16),
  rl('k1 e14 k1', 16),
  rl('k1 e2 f9 e3 k1', 16),
  rl('k1 e14 k1', 16),
  rl('k1 e2 f6 e6 k1', 16),
  rl('k1 E14 k1', 16),
  rl('.1 k14 .1', 16),
  ...Array.from({ length: 10 }, () => rl('.6 k1 e1 E1 k1 .6', 16)),
  rl('.5 k1 E4 k1 .5', 16),
  rl('.5 k6 .5', 16),
  rl('.16', 16),
];

const fenceH: string[] = [
  rl('.1 k4 .11', 16),
  rl('.1 k1 e2 k1 .11', 16),
  rl('.1 k1 e1 E1 k1 .11', 16),
  rl('k16', 16),
  rl('e16', 16),
  rl('E16', 16),
  rl('k16', 16),
  rl('.1 k1 e1 E1 k1 .11', 16),
  rl('.1 k1 e1 E1 k1 .11', 16),
  rl('k16', 16),
  rl('e16', 16),
  rl('E16', 16),
  rl('k16', 16),
  rl('.1 k4 .11', 16),
];

function lamp(bright: boolean): string[] {
  const core = bright ? 'W' : 'y';
  return [
    rl('.6 k4 .6', 16),
    rl('.5 k1 Y4 k1 .5', 16),
    rl('.4 k1 Y1 y4 Y1 k1 .4', 16),
    rl(`.4 k1 y2 ${core}2 y2 k1 .4`, 16),
    rl('.4 k1 Y1 y4 Y1 k1 .4', 16),
    rl('.5 k1 Y4 k1 .5', 16),
    rl('.4 k8 .4', 16),
    ...Array.from({ length: 22 }, () => rl('.6 k1 c2 k1 .6', 16)),
    rl('.5 k6 .5', 16),
    rl('.4 k1 C6 k1 .4', 16),
    rl('.4 k8 .4', 16),
  ];
}

// ---------------------------------------------------------------- town

function roofRow(i: number): string {
  const pad = Math.max(0, 14 - i);
  const innerW = 48 - 2 * pad - 2;
  const dots = '.'.repeat(pad);
  if (i === 0) return dots + 'k'.repeat(innerW + 2) + dots;
  let s = '';
  const band = i % 4;
  const stagger = Math.floor(i / 4) % 2 === 0 ? 0 : 3;
  for (let x = 0; x < innerW; x++) {
    const joint = (x + stagger) % 6 === 0;
    if (i >= 21) s += 'q';
    else if (i === 20) s += 'R';
    else if (band === 3) s += joint ? 'q' : 'R';
    else if (joint) s += 'R';
    else s += band === 0 && x % 6 === 3 ? 'o' : 'r';
  }
  return dots + 'k' + s + 'k' + dots;
}

function windowAt(c: PCanvas, x: number, y: number): void {
  c.rect(x, y, 10, 10, 'F');
  c.rect(x + 1, y + 1, 8, 8, 'y');
  c.rect(x + 1, y + 1, 3, 1, 'W');
  c.rect(x + 1, y + 6, 8, 3, 'Y');
  c.rect(x + 4, y + 1, 1, 8, 'F');
  c.rect(x + 1, y + 4, 8, 1, 'F');
  c.rect(x - 1, y + 10, 12, 1, 'e');
  c.rect(x - 1, y + 11, 12, 1, 'f');
}

function house(): string[] {
  const c = new PCanvas(48, 48);
  for (let i = 0; i < 22; i++) c.blit(0, i, [roofRow(i)]);
  const wy = 22;
  c.rect(0, wy, 48, 26, 'k');
  c.rect(1, wy + 1, 46, 24, 'w');
  c.rect(1, wy + 1, 46, 2, 'a');
  c.rect(1, wy + 1, 2, 24, 'f');
  c.rect(45, wy + 1, 2, 24, 'f');
  c.rect(3, wy + 3, 1, 15, 'W');
  windowAt(c, 7, wy + 4);
  windowAt(c, 31, wy + 4);
  // foundation
  c.rect(1, wy + 19, 46, 5, 'A');
  c.rect(1, wy + 21, 46, 1, 'c');
  for (const x of [6, 15, 24, 33, 40]) c.rect(x, wy + 19, 1, 2, 'c');
  for (const x of [10, 19, 28, 37, 44]) c.rect(x, wy + 22, 1, 2, 'c');
  c.rect(1, wy + 23, 46, 1, 'C');
  // door
  c.rect(20, wy + 3, 8, 21, 'F');
  c.rect(21, wy + 4, 6, 20, 'E');
  c.rect(21, wy + 4, 1, 20, 'e');
  c.rect(26, wy + 4, 1, 20, 'f');
  c.rect(23, wy + 4, 1, 20, 'f');
  c.rect(21, wy + 11, 6, 1, 'f');
  c.px(25, wy + 14, 'y');
  c.rect(19, wy + 23, 10, 2, 'A');
  c.rect(19, wy + 24, 10, 1, 'c');
  c.rect(0, wy + 25, 48, 1, 'k');
  return c.rows();
}

const houseRows = house();

/** A house somebody lives in: the same front, with the door standing open and firelight inside. */
function home(): string[] {
  const c = new PCanvas(48, 48).blit(0, 0, houseRows);
  // the way in: dark at the top, warm toward the floor
  c.rect(20, 25, 8, 21, 'F');
  c.rect(21, 26, 6, 20, 'K');
  c.rect(21, 34, 6, 5, 'f');
  c.rect(21, 39, 6, 4, 'O');
  c.rect(21, 43, 6, 3, 'Y');
  c.rect(23, 41, 3, 2, 'Y');
  c.rect(23, 44, 3, 2, 'y');
  // the door, swung out against the wall
  c.rect(16, 26, 5, 20, 'k');
  c.rect(17, 27, 3, 18, 'E');
  c.rect(17, 27, 1, 18, 'e');
  c.rect(17, 33, 3, 1, 'f');
  c.rect(17, 40, 3, 1, 'f');
  c.px(17, 37, 'y');
  // light on the step
  c.rect(20, 46, 8, 1, 'y');
  return c.rows();
}

function voidHouse(frame: number): string[] {
  const c = new PCanvas(48, 48);
  const solid = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < 48 && y < 48 && (houseRows[y] as string)[x] !== '.';
  for (let y = 0; y < 48; y++) {
    for (let x = 0; x < 48; x++) {
      if (!solid(x, y)) continue;
      const edge = !solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1);
      if (edge) c.px(x, y, (x + y + frame) % 3 === 0 ? 'p' : 'k');
      else c.px(x, y, (y + frame * 2) % 4 === 0 ? 'd' : 'K');
    }
  }
  // the missing-texture patch where the door should be
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) c.rect(16 + i * 4, 28 + j * 4, 4, 4, (i + j + frame) % 2 === 0 ? 'P' : 'k');
  // a few flickering fragments
  const spots: Array<[number, number, string]> = [
    [8, 30, 't'],
    [38, 34, 'p'],
    [30, 12, 't'],
    [14, 16, 'p'],
    [40, 26, 't'],
  ];
  spots.forEach(([x, y, ch], n) => {
    if ((n + frame) % 2 === 0) c.px(x, y, ch);
  });
  return c.rows();
}

function fountain(): string[] {
  const c = new PCanvas(32, 32);
  c.ellipse(16, 25, 15.5, 6, 'k');
  c.rect(0, 14, 32, 11, 'k');
  c.rect(1, 14, 30, 10, 'A');
  for (const x of [7, 13, 19, 25]) c.rect(x, 16, 1, 8, 'c');
  c.rect(1, 20, 30, 1, 'c');
  c.rect(1, 23, 30, 1, 'C');
  c.ellipse(16, 14, 15.5, 6.5, 'k');
  c.ellipse(16, 14, 14.5, 5.5, 'a');
  c.ellipse(16, 14.5, 11.5, 3.8, 'c');
  c.ellipse(16, 15, 10.5, 3, 'C');
  c.px(11, 15, 'y');
  c.px(12, 15, 'Y');
  c.slab(13, 1, 6, 12, 'a', 'k', 'W', 'A');
  c.rect(12, 11, 8, 3, 'k');
  c.rect(13, 11, 6, 2, 'A');
  c.slab(14, 0, 4, 2, 'W', 'k');
  return c.rows();
}

function gate(): string[] {
  const c = new PCanvas(48, 32);
  c.slab(0, 8, 12, 24, 'a', 'k', 'W', 'A');
  c.slab(36, 8, 12, 24, 'a', 'k', 'W', 'A');
  for (const y of [14, 20, 26]) {
    c.rect(1, y, 10, 1, 'c');
    c.rect(37, y, 10, 1, 'c');
  }
  c.rect(0, 30, 12, 2, 'c');
  c.rect(36, 30, 12, 2, 'c');
  c.slab(0, 0, 48, 10, 'a', 'k', 'W', 'A');
  c.slab(19, 0, 10, 12, 'A', 'k', 'a', 'c');
  c.rect(1, 6, 18, 1, 'c');
  c.rect(29, 6, 18, 1, 'c');
  c.blit(2, 9, ['GgG', 'hGh', '.h.']);
  c.blit(39, 9, ['gGg', 'hGh', '.h.']);
  c.rect(3, 22, 2, 5, 'G');
  c.px(3, 21, 'g');
  c.rect(42, 18, 2, 4, 'G');
  c.px(43, 17, 'g');
  c.blit(22, 3, ['.yy.', 'yWWy', '.yy.']);
  return c.rows();
}

// ---------------------------------------------------------------- studio

function deskCrt(): string[] {
  const c = new PCanvas(48, 32);
  // monitor
  c.slab(6, 0, 22, 17, 'A', 'k', 'w', 'c');
  c.rect(9, 3, 16, 11, 'k');
  c.rect(10, 4, 14, 9, 'K');
  c.rect(11, 5, 4, 1, 'd');
  c.rect(11, 6, 1, 2, 'd');
  c.px(22, 11, 't');
  c.rect(10, 15, 14, 1, 'c');
  c.px(24, 15, 'r');
  c.rect(14, 17, 6, 2, 'c');
  // sticky notes
  c.rect(3, 4, 4, 4, 'y');
  c.rect(3, 4, 4, 1, 'Y');
  c.rect(28, 3, 4, 4, 'p');
  c.rect(28, 3, 4, 1, 'P');
  c.rect(29, 8, 4, 4, 'y');
  c.rect(29, 8, 4, 1, 'Y');
  c.px(4, 6, 'k');
  c.px(5, 6, 'k');
  c.px(30, 10, 'k');
  c.px(31, 10, 'k');
  // desk top
  c.slab(0, 18, 48, 5, 'w', 'k', 'W', 'l');
  // keyboard
  c.rect(30, 19, 12, 3, 'm');
  c.rect(30, 19, 12, 1, 'l');
  c.rect(31, 21, 10, 1, 'd');
  // mug
  c.rect(4, 19, 4, 3, 'W');
  c.rect(4, 19, 4, 1, 'w');
  c.px(8, 20, 'W');
  // desk front
  c.rect(0, 23, 48, 9, 'k');
  c.rect(1, 23, 46, 8, 'B');
  c.rect(1, 23, 46, 1, 'b');
  for (const x of [4, 28]) {
    c.slab(x, 25, 16, 5, 'n', 'k', 'B', 'k');
    c.rect(x + 6, 27, 4, 1, 'y');
  }
  return c.rows();
}

function shelf(): string[] {
  const c = new PCanvas(32, 32);
  c.slab(0, 0, 32, 32, 'f', 'k', 'E', 'F');
  const colours = ['r', 'b', 'g', 'y', 'p', 't', 'o', 'w', 'B', 'R'];
  for (const [row, y] of [
    [0, 2],
    [1, 12],
    [2, 22],
  ] as const) {
    c.rect(2, y + 8, 28, 1, 'F');
    c.rect(2, y + 9, 28, 1, 'E');
    let x = 3;
    let n = row * 3;
    while (x < 28) {
      const w = 2 + (n % 3);
      const h = 6 + ((n * 5) % 3);
      const col = colours[(n * 7) % colours.length] as string;
      c.rect(x, y + 8 - h, w, h, col);
      c.rect(x, y + 8 - h, 1, h, 'W');
      c.rect(x + w - 1, y + 8 - h, 1, h, 'k');
      x += w + 0;
      n++;
      if (n % 5 === 0) x += 1;
    }
  }
  return c.rows();
}

const boxes: string[] = new PCanvas(16, 24)
  .slab(0, 10, 16, 14, 'e', 'k', 'W', 'E')
  .rect(6, 10, 4, 14, 'w')
  .rect(6, 10, 1, 14, 'W')
  .rect(2, 15, 3, 1, 'f')
  .slab(2, 0, 12, 11, 'E', 'k', 'e', 'f')
  .rect(6, 0, 4, 11, 'w')
  .rect(6, 0, 1, 11, 'W')
  .rect(3, 5, 2, 2, 'y')
  .rows();

const plant: string[] = new PCanvas(16, 24)
  .blit(2, 0, [
    '....kk.kk.....',
    '...kggkGGk....',
    '..kgGGGGGGk...',
    '.kgGGhGGGhGk..',
    '.kGGGGhGGGGk..',
    '..kGhGGGGhk...',
    '...kGGhGGk....',
    '....kkGGk.....',
    '......hk......',
  ])
  .rect(7, 9, 2, 5, 'h')
  .slab(3, 13, 10, 11, 'O', 'k', 'o', 'R')
  .rect(2, 13, 12, 3, 'k')
  .rect(3, 13, 10, 2, 'o')
  .rect(3, 15, 10, 1, 'O')
  .rect(5, 16, 1, 6, 'o')
  .rows();

function rug(): string[] {
  const c = new PCanvas(48, 32);
  c.slab(0, 0, 48, 32, 'P', 'k', 'p', 'u');
  c.rect(3, 3, 42, 26, 'u');
  c.rect(4, 4, 40, 24, 'P');
  for (let x = 6; x < 42; x += 6) {
    c.blit(x, 14, ['.p.', 'pPp', '.p.']);
  }
  for (let x = 9; x < 42; x += 6) {
    c.px(x, 8, 'y');
    c.px(x, 24, 'y');
  }
  return c.rows();
}

// ------------------------------------------------------------ inside the town's houses

function bed(): string[] {
  const c = new PCanvas(24, 36);
  // headboard
  c.slab(0, 0, 24, 11, 'E', 'k', 'e', 'f');
  c.rect(5, 2, 1, 7, 'f');
  c.rect(12, 2, 1, 7, 'f');
  c.rect(18, 2, 1, 7, 'f');
  // mattress and pillow
  c.slab(1, 8, 22, 26, 'w', 'k', 'W', 'l');
  c.slab(5, 9, 14, 7, 'W', 'l', 'W', 'w');
  // blanket, turned down at the top
  c.rect(2, 18, 20, 15, 'P');
  c.rect(2, 18, 20, 3, 'p');
  c.rect(2, 21, 20, 1, 'u');
  c.rect(2, 21, 1, 12, 'p');
  c.rect(20, 22, 2, 11, 'u');
  for (const [x, y] of [[6, 25], [12, 25], [17, 25], [9, 29], [15, 29]] as const) c.px(x, y, 'y');
  // footboard
  c.slab(0, 31, 24, 5, 'E', 'k', 'e', 'f');
  return c.rows();
}

function hearth(frame: number): string[] {
  const c = new PCanvas(32, 36);
  // chimney breast and mantel
  c.slab(3, 0, 26, 34, 'A', 'k', 'a', 'c');
  for (const [x, y, w] of [[4, 5, 9], [15, 5, 13], [4, 24, 4], [24, 24, 4], [4, 29, 4], [24, 29, 4]] as const) c.rect(x, y, w, 1, 'c');
  c.rect(13, 2, 1, 3, 'c');
  c.rect(20, 1, 1, 4, 'c');
  c.slab(0, 9, 32, 5, 'e', 'k', 'W', 'E');
  // two cups on the mantel
  c.slab(7, 5, 5, 5, 'w', 'k', 'W', 'l');
  c.slab(20, 5, 5, 5, 't', 'k', 'W', 'T');
  // the opening
  c.rect(8, 15, 16, 18, 'k');
  c.rect(9, 16, 14, 16, 'F');
  c.rect(9, 16, 14, 4, 'K');
  // kettle on its hook
  c.rect(15, 15, 1, 3, 'c');
  c.slab(12, 17, 8, 5, 'C', 'k', 'c', 'K');
  c.px(20, 18, 'k');
  // fire
  const f = frame === 0
    ? ['....y.....', '..y.yy..y.', '.oyyWyyoy.', '.ooyyyyoo.', 'rooyyyyoor']
    : ['.....y....', '.y..yy.y..', '.yoyyWyyo.', '.ooyyyyoo.', 'rooyyyyoor'];
  c.blit(11, 24, f);
  // logs and hearthstone
  c.rect(10, 29, 12, 3, 'f');
  c.rect(10, 29, 12, 1, 'E');
  c.px(13, 30, 'o');
  c.px(18, 30, 'r');
  c.slab(1, 32, 30, 4, 'c', 'k', 'A', 'C');
  return c.rows();
}

/** Mabel's desk. The open book is blank until its names come back. */
function recordDesk(names: boolean): string[] {
  const c = new PCanvas(40, 30);
  // the desk
  c.slab(0, 9, 40, 9, 'E', 'k', 'e', 'f');
  c.rect(0, 17, 40, 13, 'k');
  c.rect(1, 17, 38, 12, 'f');
  c.rect(1, 17, 38, 1, 'E');
  for (const x of [3, 26]) {
    c.slab(x, 19, 11, 9, 'E', 'k', 'e', 'f');
    c.px(x + 5, 23, 'y');
  }
  c.rect(16, 19, 8, 11, 'k');
  // the book, open flat
  c.slab(10, 4, 20, 11, 'R', 'k', 'r', 'q');
  c.rect(11, 4, 9, 9, 'W');
  c.rect(21, 4, 8, 9, 'W');
  c.rect(20, 4, 1, 10, 'l');
  c.rect(11, 12, 9, 1, 'w');
  c.rect(21, 12, 8, 1, 'w');
  if (names) {
    c.rect(12, 6, 5, 1, 'm');
    c.rect(12, 8, 7, 1, 'm');
    c.blit(14, 9, ['.y.', 'yyy', '.y.']);
  }
  // ink and quill
  c.slab(33, 7, 5, 6, 'n', 'k', 'b', 'k');
  c.blit(33, 0, ['...WW', '..WWw', '..Ww.', '.Ww..', '.l...', '.l...', '.l...']);
  // a stack of finished books
  c.slab(2, 9, 7, 3, 'b', 'k');
  c.slab(3, 6, 6, 4, 'g', 'k');
  return c.rows();
}

function cottageWindow(): string[] {
  const c = new PCanvas(24, 22);
  c.slab(0, 0, 24, 19, 'e', 'k', 'W', 'E');
  c.rect(3, 3, 18, 13, 't');
  c.rect(3, 3, 18, 3, 'W');
  c.rect(3, 12, 18, 4, 'g');
  c.rect(3, 14, 18, 2, 'G');
  c.rect(7, 10, 4, 3, 'G');
  c.rect(11, 3, 2, 13, 'e');
  c.rect(3, 9, 18, 1, 'e');
  // curtains
  for (const [x, d] of [[2, 1], [18, -1]] as const) {
    c.rect(x, 2, 4, 9, 'r');
    c.rect(x + (d > 0 ? 0 : 3), 2, 1, 14, 'R');
    c.rect(x + (d > 0 ? 0 : 2), 11, 2, 4, 'r');
  }
  c.rect(1, 1, 22, 2, 'R');
  c.rect(0, 18, 24, 3, 'k');
  c.rect(1, 18, 22, 2, 'e');
  return c.rows();
}

/** Pip's crayon drawings: a fountain with water in it, a smiling forest, and the newest one. */
function drawings(visitor: boolean): string[] {
  const c = new PCanvas(48, 20);
  c.rect(0, 1, 48, 1, 'l');
  c.slab(1, 1, 14, 16, 'W', 'k');
  c.slab(17, 2, 14, 16, 'W', 'k');
  c.slab(33, 1, 14, 16, 'W', 'k');
  c.blit(3, 4, ['....t.....', '..t.t.t...', '.t..t..t..', '....t.....', '.bbbbbbb..', '..bbbbb...', '...aaa....', '..aaaaa...']);
  c.blit(19, 5, ['.gg....gg.', 'gggg..gggg', 'gkgg..gkgg', '.gg....gg.', '.E.k..k.E.', '.E..kk..E.', '..........', 'GGGGGGGGGG']);
  if (visitor) c.blit(37, 4, ['.ff...', '.ffff.', '.ssss.', '.rrrr.', '.rbbr.', '..bb..', '..bb..', '..dd..', '.dd.d.']);
  // a crayon left ready on the string
  else c.blit(38, 8, ['..o', '.o.', 'k..']);
  for (const x of [8, 24, 40]) c.rect(x, 0, 1, 3, 'y');
  return c.rows();
}

function lanternHook(lit: number): string[] {
  const c = new PCanvas(16, 24);
  // the shape it left on the wall
  c.rect(4, 8, 8, 11, 'k');
  c.rect(5, 7, 6, 13, 'k');
  c.rect(5, 9, 6, 9, 'K');
  c.slab(5, 0, 6, 4, 'E', 'k', 'e');
  c.rect(7, 3, 2, 4, 'A');
  c.px(9, 6, 'A');
  if (lit === 0) return c.rows();
  c.rect(6, 5, 4, 2, 'r');
  c.slab(3, 7, 10, 13, 'a', 'k', 'W', 'c');
  c.rect(5, 9, 6, 8, lit === 1 ? 'y' : 'Y');
  c.rect(7, 11, 2, 5, 'W');
  c.px(11, 17, 'c');
  c.rect(4, 19, 8, 2, 'k');
  c.rect(3, 6, 1, 4, 'r');
  return c.rows();
}

const doormat: string[] = new PCanvas(24, 10)
  .slab(0, 0, 24, 10, 'O', 'k', 'o', 'R')
  .rect(3, 3, 18, 1, 'Y')
  .rect(3, 6, 18, 1, 'Y')
  .rows();

function studioWindow(): string[] {
  const c = new PCanvas(32, 24);
  c.slab(0, 0, 32, 24, 'F', 'k', 'f', 'k');
  c.rect(3, 3, 26, 18, 'n');
  c.rect(3, 9, 26, 4, 'B');
  c.rect(3, 13, 26, 3, 'P');
  c.rect(3, 16, 26, 2, 'p');
  c.rect(3, 18, 26, 3, 'K');
  // skyline
  const towers: Array<[number, number, number]> = [
    [4, 14, 4],
    [9, 12, 3],
    [13, 15, 5],
    [19, 13, 4],
    [24, 15, 4],
  ];
  for (const [x, top, w] of towers) c.rect(x, top, w, 21 - top, 'K');
  for (const [x, y] of [
    [5, 16],
    [10, 14],
    [14, 17],
    [20, 15],
    [25, 17],
    [15, 19],
  ] as const)
    c.px(x, y, 'y');
  for (const [x, y] of [
    [6, 5],
    [12, 4],
    [18, 6],
    [23, 4],
    [27, 7],
    [9, 7],
  ] as const)
    c.px(x, y, 'W');
  c.rect(15, 3, 1, 18, 'F');
  c.rect(3, 11, 26, 1, 'F');
  c.rect(0, 22, 32, 2, 'k');
  c.rect(1, 22, 30, 1, 'e');
  return c.rows();
}

const poster: string[] = new PCanvas(16, 24)
  .slab(0, 0, 16, 24, 'W', 'k')
  .rect(2, 2, 12, 14, 'n')
  .blit(4, 4, ['..PPPP..', '.PP..PP.', '.....PP.', '....PP..', '...PP...', '........', '...PP...'])
  .rect(3, 18, 10, 1, 'l')
  .rect(5, 20, 6, 1, 'l')
  .px(2, 2, 'W')
  .px(13, 14, 'y')
  .rows();

const arcade: string[] = new PCanvas(16, 32)
  .slab(1, 0, 14, 32, 'n', 'k', 'b', 'B')
  .rect(2, 2, 12, 4, 'k')
  .rect(3, 3, 10, 2, 'P')
  .rect(3, 3, 4, 1, 'p')
  .rect(3, 8, 10, 9, 'k')
  .rect(4, 9, 8, 7, 'K')
  .rect(5, 10, 2, 1, 'd')
  .slab(2, 19, 12, 6, 'A', 'k', 'w', 'c')
  .rect(5, 20, 1, 3, 'k')
  .rect(4, 19, 3, 1, 'r')
  .px(10, 21, 'y')
  .px(12, 22, 'g')
  .rect(2, 26, 12, 5, 'B')
  .rect(2, 26, 12, 1, 'b')
  .rows();

function consoleTv(frame: number): string[] {
  const c = new PCanvas(32, 28);
  // television
  c.slab(2, 0, 28, 20, 'A', 'k', 'w', 'c');
  c.rect(5, 3, 22, 14, 'k');
  c.rect(6, 4, 20, 12, frame === 0 ? 'T' : 't');
  c.rect(6, 4, 20, 1, 'W');
  // static
  const stat: Array<[number, number]> =
    frame === 0
      ? [
          [8, 6],
          [12, 9],
          [18, 7],
          [21, 12],
          [10, 13],
          [15, 5],
        ]
      : [
          [9, 7],
          [14, 10],
          [19, 6],
          [22, 13],
          [8, 12],
          [16, 14],
        ];
  for (const [x, y] of stat) c.px(x, y, 'W');
  c.rect(6, frame === 0 ? 9 : 11, 20, 1, 'b');
  c.rect(7, 17, 4, 2, 'c');
  c.px(24, 18, 'r');
  c.px(26, 18, 'y');
  // console unit
  c.slab(3, 20, 26, 8, 'a', 'k', 'W', 'A');
  c.rect(7, 22, 18, 2, 'k');
  c.rect(5, 25, 4, 1, 'c');
  c.px(26, 24, frame === 0 ? 'g' : 'G');
  // cartridge: unlabelled, faintly warm
  c.slab(12, 13, 8, 9, 'K', 'k', 'd', 'K');
  c.rect(14, 15, 4, 3, 'W');
  c.rect(14, 15, 4, 1, 'w');
  c.px(15, 16, 'p');
  c.px(16, 16, 'P');
  c.px(16, 17, 'p');
  c.rect(13, 22, 6, 1, 'y');
  c.px(11, 13, frame === 0 ? 'y' : 'Y');
  c.px(20, 13, frame === 0 ? 'Y' : 'y');
  return c.rows();
}

export const PROP_ART: Readonly<Record<string, PropArt>> = {
  tree: { frames: [tree] },
  bush: { frames: [bush] },
  rock: { frames: [rock] },
  stump: { frames: [stump] },
  mushrooms: { frames: [mushrooms] },
  flowerPatch: { frames: [flowerPatch] },
  ruin: { frames: [ruin] },
  sign: { frames: [sign] },
  fenceH: { frames: [fenceH] },
  lamp: { frames: [lamp(false), lamp(true)], speed: 38 },
  house: { frames: [houseRows] },
  home: { frames: [home()] },
  voidHouse: { frames: [voidHouse(0), voidHouse(1)], speed: 14 },
  fountain: { frames: [fountain()] },
  gate: { frames: [gate()] },
  deskCrt: { frames: [deskCrt()] },
  shelf: { frames: [shelf()] },
  boxes: { frames: [boxes] },
  plant: { frames: [plant] },
  rug: { frames: [rug()] },
  studioWindow: { frames: [studioWindow()] },
  poster: { frames: [poster] },
  bed: { frames: [bed()] },
  hearth: { frames: [hearth(0), hearth(1)], speed: 16 },
  recordDesk: { frames: [recordDesk(false)] },
  recordDeskNamed: { frames: [recordDesk(true)] },
  cottageWindow: { frames: [cottageWindow()] },
  drawings: { frames: [drawings(false)] },
  drawingsVisitor: { frames: [drawings(true)] },
  lanternHook: { frames: [lanternHook(0)] },
  lanternHung: { frames: [lanternHook(1), lanternHook(2)], speed: 30 },
  doormat: { frames: [doormat] },
  guildHouse: { frames: [guildHouse(houseRows, 0), guildHouse(houseRows, 1)], speed: 40 },
  guildTree: { frames: [guildTree(0)] },
  guildTreeLit: { frames: [guildTree(1), guildTree(2)], speed: 40 },
  garland: { frames: [garland(0)] },
  garlandLit: { frames: [garland(1), garland(2)], speed: 40 },
  stockingHearth: { frames: [stockings(hearth(0)), stockings(hearth(1))], speed: 16 },
  snowWindow: { frames: [snowWindow(0), snowWindow(1), snowWindow(2), snowWindow(3)], speed: 22 },
  treeSwitch: { frames: [treeSwitch(false)] },
  treeSwitchOn: { frames: [treeSwitch(true)] },
  present: { frames: [present(false)] },
  presentOpen: { frames: [present(true)] },
  giftPile: { frames: [giftPile()] },
  questBoard: { frames: [questBoard()] },
  coolCat: { frames: [coolCat(0), coolCat(1)], speed: 54 },
  doggyDog: { frames: [doggyDog(0), doggyDog(1)], speed: 36 },
  guildTable: { frames: [guildTable(false)] },
  guildTableSeven: { frames: [guildTable(true)] },
  arcade: { frames: [arcade] },
  consoleTv: { frames: [consoleTv(0), consoleTv(1)], speed: 26 },
  ...chapter1Props(fountain()),
};
