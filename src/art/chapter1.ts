import { PCanvas, grid } from './canvas';

/**
 * Chapter 1 world art: the Rootbound Library's floors and walls, the chest,
 * save stand, doors, the library front, marker stones and the flowing
 * fountain. Same master palette and the same rules as everything else.
 */

export interface Art {
  frames: string[][];
  speed?: number;
}

// ------------------------------------------------------------------- tiles

/**
 * Square slabs in a plain grid, dark and low contrast. Deliberately not a
 * brick bond: a floor you walk on must not read as the wall you cannot.
 */
function flagstone(variant: number): string[] {
  const c = new PCanvas(16, 16);
  c.rect(0, 0, 16, 16, 'K');
  for (let gy = 0; gy < 2; gy++) {
    for (let gx = 0; gx < 2; gx++) {
      const x = gx * 8;
      const y = gy * 8;
      const lift = (gx + gy + variant) % 3 === 0; // the odd slab, a shade off
      c.rect(x, y, 7, 7, lift ? 'd' : 'C');
      c.rect(x, y, 7, 1, lift ? 'C' : 'c');
      c.rect(x, y, 1, 7, lift ? 'C' : 'c');
      c.rect(x + 6, y + 1, 1, 6, 'd');
      c.rect(x + 1, y + 6, 6, 1, 'd');
    }
  }
  // chips, and on the cracked variant one crack running across two slabs
  const specks: Array<[number, number]> = variant ? [[3, 3], [11, 12], [5, 13]] : [[4, 4], [12, 5], [2, 11]];
  for (const [x, y] of specks) c.px(x, y, 'd');
  if (variant) {
    for (const [x, y] of [[9, 2], [10, 3], [10, 4], [11, 5], [11, 6]] as const) c.px(x, y, 'K');
  }
  return c.rows();
}

function carpetV(): string[] {
  const c = new PCanvas(16, 16);
  c.rect(0, 0, 16, 16, 'C');
  c.rect(2, 0, 12, 16, 'q');
  c.rect(2, 0, 1, 16, 'Y');
  c.rect(13, 0, 1, 16, 'Y');
  c.rect(3, 0, 1, 16, 'R');
  c.rect(12, 0, 1, 16, 'R');
  c.rect(0, 0, 2, 16, 'K');
  c.rect(14, 0, 2, 16, 'K');
  // repeating diamond in the middle
  for (const y of [0, 8]) {
    c.px(8, y + 2, 'Y');
    c.px(7, y + 3, 'Y');
    c.px(9, y + 3, 'Y');
    c.px(6, y + 4, 'Y');
    c.px(10, y + 4, 'Y');
    c.px(7, y + 5, 'Y');
    c.px(9, y + 5, 'Y');
    c.px(8, y + 6, 'Y');
    c.px(8, y + 4, 'R');
    c.px(7, y + 4, 'r');
    c.px(9, y + 4, 'r');
  }
  // worn threads
  c.px(5, 5, 'R');
  c.px(11, 12, 'R');
  c.px(4, 13, 'R');
  return c.rows();
}

function bookWall(): string[] {
  const c = new PCanvas(16, 16);
  c.rect(0, 0, 16, 16, 'F');
  c.rect(0, 0, 16, 1, 'f');
  const shelves = [
    { y: 1, h: 6 },
    { y: 9, h: 6 },
  ];
  const spines = ['r', 'b', 'g', 'y', 'P', 't', 'o', 'B', 'R', 'G'];
  const dark = ['R', 'B', 'G', 'Y', 'u', 'T', 'O', 'n', 'q', 'h'];
  shelves.forEach((s, si) => {
    c.rect(0, s.y, 16, s.h, 'k');
    let x = 0;
    let n = si * 3;
    while (x < 16) {
      const w = 1 + ((n * 7 + si) % 3);
      const hh = s.h - ((n * 5) % 3);
      const col = spines[n % spines.length] as string;
      const sh = dark[n % dark.length] as string;
      if (x + w <= 16) {
        c.rect(x, s.y + s.h - hh, w, hh, col);
        c.rect(x + w - 1, s.y + s.h - hh, 1, hh, sh);
        if (w > 1) c.px(x, s.y + s.h - hh + 1, 'W');
      }
      x += w;
      n++;
    }
    c.rect(0, s.y + s.h, 16, 1, 'E');
  });
  c.rect(0, 15, 16, 1, 'f');
  c.rect(0, 7, 16, 1, 'E');
  c.rect(0, 8, 16, 1, 'f');
  return c.rows();
}

/** Solid rock behind the walls: nearly black, with a few faint stones so it is not a void. */
function wallMass(): string[] {
  const c = new PCanvas(16, 16);
  c.rect(0, 0, 16, 16, 'K');
  for (const [x, y] of [[2, 2], [11, 2], [8, 6], [1, 10], [13, 10], [6, 13]] as const) {
    c.px(x, y, 'd');
    c.px(x + 1, y, 'd');
  }
  c.px(5, 9, 'C');
  c.px(12, 5, 'C');
  return c.rows();
}

export const CHAPTER1_TILES: Readonly<Record<string, Art>> = {
  wallMass: { frames: [wallMass()] },
  flagstone: { frames: [flagstone(0)] },
  flagstoneB: { frames: [flagstone(1)] },
  carpetV: { frames: [carpetV()] },
  bookWall: { frames: [bookWall()] },
};

// ------------------------------------------------------------------- props

function chest(open: boolean): string[] {
  const c = new PCanvas(16, 16);
  c.ellipse(8, 14, 7, 2, 'K');
  // body
  c.slab(1, 7, 14, 8, 'E', 'k', 'e', 'f');
  c.rect(1, 12, 14, 1, 'f');
  if (!open) {
    c.slab(1, 2, 14, 7, 'e', 'k', 'y', 'E');
    c.rect(2, 3, 12, 1, 'y');
    // iron bands
    for (const x of [4, 11]) {
      c.rect(x, 2, 2, 12, 'c');
      c.rect(x, 2, 1, 12, 'A');
    }
    // clasp and keyhole
    c.slab(7, 7, 3, 4, 'Y', 'k', 'y');
    c.px(8, 9, 'k');
  } else {
    // lid swung back, interior glowing
    c.slab(2, 0, 12, 4, 'E', 'k', 'e', 'f');
    c.rect(3, 4, 10, 3, 'K');
    c.rect(2, 7, 12, 1, 'k');
    c.rect(3, 5, 10, 2, 'd');
    c.px(7, 5, 'W');
    c.px(8, 4, 'y');
    c.px(9, 6, 'y');
    c.px(6, 6, 'Y');
    for (const x of [4, 11]) c.rect(x, 0, 2, 3, 'c');
  }
  return c.rows();
}

function saveStand(frame: number): string[] {
  const c = new PCanvas(16, 24);
  c.ellipse(8, 22, 7, 2, 'K');
  // pedestal
  c.slab(2, 16, 12, 7, 'A', 'k', 'W', 'c');
  c.slab(4, 14, 8, 3, 'a', 'k', 'W', 'A');
  c.rect(6, 19, 4, 1, 'c');
  // a floating cartridge made of light: a notched crystal with a bright label
  const bob = frame === 0 ? 0 : 1;
  const y = 2 + bob;
  c.slab(4, y, 8, 11, 'T', 'k', 't', 'B');
  c.rect(6, y, 4, 2, 'K');
  c.rect(5, y + 3, 6, 4, 'W');
  c.rect(5, y + 3, 6, 1, 'y');
  c.px(6, y + 5, 'T');
  c.px(9, y + 5, 'T');
  c.rect(5, y + 8, 6, 1, 'b');
  // sparkles
  const spark: Array<[number, number]> = frame === 0 ? [[2, 5], [13, 9]] : [[13, 4], [2, 10]];
  for (const [sx, sy] of spark) {
    c.px(sx, sy, 'W');
    c.px(sx, sy - 1, 't');
    c.px(sx, sy + 1, 't');
    c.px(sx - 1, sy, 't');
    c.px(sx + 1, sy, 't');
  }
  return c.rows();
}

function thornGate(open: boolean): string[] {
  const c = new PCanvas(32, 24);
  const post = (x: number): void => {
    c.slab(x, 2, 4, 22, 'E', 'k', 'e', 'f');
    c.slab(x - 1, 0, 6, 3, 'e', 'k', 'y', 'E');
  };
  post(0);
  post(28);
  if (!open) {
    // a mat of thorny vine: diagonals crossing, with bright thorns
    for (let i = 0; i < 6; i++) {
      const x0 = 4 + i * 4;
      for (let j = 0; j < 20; j++) {
        c.px(x0 + ((j * 5) % 7) - 3 + (j >> 2), 3 + j, j % 3 === 0 ? 'g' : 'G');
        c.px(x0 + 2 - (j >> 1) + (j % 2), 3 + j, 'h');
      }
    }
    for (let k = 0; k < 20; k++) {
      c.px(4 + ((k * 7) % 24), 4 + ((k * 3) % 18), 'y');
      c.px(5 + ((k * 11) % 22), 6 + ((k * 5) % 15), 'Y');
    }
    c.rect(4, 22, 24, 2, 'h');
  } else {
    // the vines pulled back to the posts, a few leaves left on the ground
    for (let j = 0; j < 10; j++) {
      c.px(4 + (j % 2), 4 + j * 2, 'G');
      c.px(27 - (j % 2), 5 + j * 2, 'G');
    }
    c.px(9, 22, 'g');
    c.px(14, 23, 'G');
    c.px(21, 22, 'g');
  }
  return grid('thornGate', 32, c.rows(), 24);
}

function keyDoor(open: boolean): string[] {
  const c = new PCanvas(32, 32);
  // stone frame with an arch
  c.slab(0, 4, 32, 28, 'A', 'k', 'W', 'c');
  c.rect(4, 8, 24, 24, 'k');
  for (let i = 0; i < 6; i++) c.rect(4 + i, 8 + (5 - i) * 0, 1, 1, 'A');
  c.slab(2, 0, 28, 6, 'a', 'k', 'W', 'A');
  c.rect(12, 0, 8, 4, 'y');
  c.rect(13, 1, 6, 2, 'Y');
  if (!open) {
    // two heavy doors
    c.slab(5, 9, 11, 23, 'E', 'k', 'e', 'f');
    c.slab(16, 9, 11, 23, 'E', 'k', 'e', 'f');
    for (const x of [8, 11, 19, 22]) c.rect(x, 10, 1, 21, 'f');
    for (const y of [14, 26]) {
      c.rect(5, y, 22, 2, 'c');
      c.rect(5, y, 22, 1, 'A');
    }
    // the lock: a plate with a cartridge-shaped keyhole
    c.slab(12, 17, 8, 8, 'Y', 'k', 'y', 'O');
    c.rect(14, 19, 4, 3, 'k');
    c.px(15, 18, 'k');
    c.px(16, 18, 'k');
    c.px(15, 22, 'k');
    c.px(16, 22, 'k');
  } else {
    // doors swung wide, a dark room beyond
    c.rect(5, 9, 22, 23, 'K');
    c.rect(5, 9, 22, 2, 'k');
    c.rect(6, 28, 20, 4, 'd');
    c.slab(1, 9, 4, 23, 'E', 'k', 'e', 'f');
    c.slab(27, 9, 4, 23, 'E', 'k', 'e', 'f');
    c.px(15, 20, 'y');
    c.px(16, 20, 'Y');
  }
  return c.rows();
}

function libraryFront(): string[] {
  const c = new PCanvas(64, 56);
  // wall
  c.slab(0, 8, 64, 48, 'c', 'k', 'A', 'C');
  for (let y = 12; y < 54; y += 6) {
    c.rect(1, y, 62, 1, 'C');
    const off = ((y - 12) / 6) % 2 === 0 ? 0 : 5;
    for (let x = off + 4; x < 62; x += 10) c.rect(x, y, 1, 6, 'C');
  }
  // cornice
  c.slab(0, 0, 64, 10, 'a', 'k', 'W', 'A');
  for (let x = 3; x < 62; x += 8) c.rect(x, 3, 4, 2, 'A');
  // doorway: arch, dark inside, a glimmer of teal far back
  c.rect(23, 26, 18, 30, 'k');
  c.rect(25, 24, 14, 2, 'k');
  c.rect(24, 27, 16, 29, 'K');
  c.rect(26, 25, 12, 2, 'K');
  c.rect(27, 40, 10, 16, 'd');
  c.rect(30, 44, 4, 6, 't');
  c.px(32, 46, 'W');
  // steps
  c.slab(19, 52, 26, 4, 'a', 'k', 'W', 'A');
  c.slab(21, 49, 22, 4, 'A', 'k', 'a', 'c');
  // plaque: an open book
  c.slab(26, 14, 12, 7, 'Y', 'k', 'y', 'O');
  c.rect(27, 16, 4, 4, 'W');
  c.rect(33, 16, 4, 4, 'W');
  c.rect(31, 16, 2, 4, 'e');
  for (const y of [17, 19]) {
    c.rect(28, y, 2, 1, 'l');
    c.rect(34, y, 2, 1, 'l');
  }
  // the roots: they came in from the forest and never left
  const root = (x: number, len: number, curl: number): void => {
    for (let j = 0; j < len; j++) {
      const rx = x + Math.round(Math.sin(j / 4 + curl) * 2);
      c.px(rx, 6 + j, j % 5 === 0 ? 'E' : 'f');
      c.px(rx + 1, 6 + j, 'F');
      if (j % 7 === 3) c.px(rx - 1, 6 + j, 'g');
    }
  };
  root(6, 40, 0);
  root(10, 26, 1.2);
  root(16, 18, 2);
  root(55, 38, 0.5);
  root(50, 28, 2.4);
  root(46, 14, 1);
  // moss on the cornice and the steps
  for (let x = 2; x < 62; x += 5) {
    c.px(x, 9, 'G');
    c.px(x + 1, 9, 'g');
  }
  for (let x = 20; x < 44; x += 4) c.px(x, 52, 'G');
  return grid('libraryFront', 64, c.rows(), 56);
}

function markerStone(lit: boolean, frame = 0): string[] {
  const c = new PCanvas(16, 24);
  c.ellipse(8, 22, 7, 2, 'K');
  // a standing stone with a rounded top
  c.rect(3, 4, 10, 18, 'k');
  c.rect(4, 2, 8, 2, 'k');
  c.rect(5, 1, 6, 1, 'k');
  c.rect(4, 4, 8, 17, 'A');
  c.rect(5, 2, 6, 2, 'A');
  c.rect(4, 3, 8, 1, 'a');
  c.rect(4, 4, 1, 17, 'a');
  c.rect(11, 4, 1, 17, 'c');
  c.rect(4, 20, 8, 1, 'c');
  c.px(6, 13, 'c');
  c.px(9, 8, 'c');
  const glow = lit ? (frame === 0 ? 't' : 'W') : 'c';
  const glow2 = lit ? 'T' : 'C';
  // carved sign: a circle with a stroke through it, the Morrow-old "keep going" mark
  const sign: Array<[number, number]> = [[7, 7], [8, 7], [6, 8], [9, 8], [6, 9], [9, 9], [7, 10], [8, 10], [8, 8], [8, 9], [8, 11], [8, 12], [7, 12], [9, 12]];
  for (const [x, y] of sign) c.px(x, y, glow);
  c.px(7, 9, glow2);
  if (lit) {
    c.px(3, 2, 't');
    c.px(12, 5, 't');
    c.px(7, 0, frame === 0 ? 'W' : 't');
  }
  // moss at the foot
  c.rect(4, 19, 4, 2, 'G');
  c.px(5, 19, 'g');
  c.px(11, 20, 'G');
  return c.rows();
}

function pillar(): string[] {
  const c = new PCanvas(16, 32);
  c.ellipse(8, 30, 7.5, 2, 'K');
  c.slab(2, 24, 12, 7, 'a', 'k', 'W', 'A');
  c.slab(4, 4, 8, 21, 'A', 'k', 'W', 'c');
  c.slab(2, 0, 12, 5, 'a', 'k', 'W', 'A');
  for (const y of [9, 14, 19]) c.rect(5, y, 6, 1, 'c');
  // roots wrapped around it
  for (let j = 0; j < 20; j++) {
    const x = 4 + Math.round(((j * 3) % 8));
    c.px(x, 5 + j, 'E');
    c.px(x + 1, 5 + j, 'f');
    if (j % 6 === 2) c.px(x - 1, 5 + j, 'g');
  }
  return c.rows();
}

function candelabra(frame: number): string[] {
  const c = new PCanvas(16, 24);
  c.ellipse(8, 22, 5, 1.5, 'K');
  c.slab(5, 19, 6, 4, 'Y', 'k', 'y', 'O');
  c.rect(7, 9, 2, 11, 'Y');
  c.rect(7, 9, 1, 11, 'y');
  c.rect(3, 8, 10, 2, 'Y');
  for (const x of [3, 7, 12]) {
    c.rect(x, 4, 2, 4, 'W');
    c.rect(x, 4, 2, 1, 'w');
    const lick = frame === 0 ? 0 : 1;
    c.px(x, 2 + lick, 'y');
    c.px(x + 1, 3 - lick + 1, 'Y');
    c.px(x, 3, 'o');
    c.px(x + 1, 3, 'y');
  }
  return c.rows();
}

function bookPile(): string[] {
  const c = new PCanvas(16, 10);
  c.ellipse(8, 8, 7, 1.6, 'K');
  c.slab(1, 5, 12, 3, 'b', 'k', 'B', 'n');
  c.slab(2, 2, 11, 3, 'r', 'k', 'p', 'R');
  c.slab(4, 0, 9, 3, 'g', 'k', 'y', 'G');
  c.rect(3, 6, 8, 1, 'W');
  c.rect(4, 3, 7, 1, 'W');
  c.px(13, 6, 'y');
  return c.rows();
}

function libShelf(): string[] {
  const c = new PCanvas(32, 32);
  c.slab(0, 0, 32, 30, 'F', 'k', 'f', 'k');
  const spines = ['r', 'b', 'g', 'y', 'P', 't', 'o', 'B', 'R', 'G', 'T'];
  [2, 11, 20].forEach((y, si) => {
    c.rect(2, y, 28, 7, 'k');
    let x = 2;
    let n = si * 2;
    while (x < 30) {
      const w = 2 + ((n * 5) % 3);
      const h = 7 - ((n * 3) % 3);
      if (x + w <= 30) {
        c.rect(x, y + 7 - h, w, h, spines[n % spines.length] as string);
        c.px(x, y + 8 - h, 'W');
      }
      x += w;
      n++;
    }
    c.rect(2, y + 7, 28, 2, 'E');
  });
  // a vine across the corner
  for (let j = 0; j < 14; j++) {
    c.px(30 - (j >> 1), 1 + j, 'G');
    c.px(29 - (j >> 1), 1 + j, 'g');
  }
  c.ellipse(16, 30, 15, 2, 'K');
  c.rect(0, 29, 32, 2, 'k');
  return c.rows();
}

function fountainFlow(frame: number, base: string[]): string[] {
  const c = new PCanvas(32, 32);
  c.blit(0, 0, base);
  // water fills the basin
  c.ellipse(16, 15, 10.5, 3, 'T');
  c.ellipse(16, 14.6, 9, 2.2, 't');
  // ripples
  const rip = [
    [9, 15],
    [20, 16],
    [14, 13],
  ] as const;
  rip.forEach(([x, y], i) => {
    const sx = (x + frame * 2 + i) % 22 + 5;
    c.rect(sx, y, 3, 1, 'W');
  });
  // the spout: an arc of drops falling from the top of the column
  const drops: Array<[number, number]> = [
    [16, 1], [14, 3], [18, 3], [12, 6], [20, 6], [11, 10], [21, 10],
  ];
  drops.forEach(([x, y], i) => {
    const yy = y + ((frame + i) % 3);
    c.px(x, Math.min(yy, 13), (i + frame) % 2 === 0 ? 'W' : 't');
  });
  c.rect(15, 0, 2, 1, 'W');
  return c.rows();
}

export function chapter1Props(fountainBase: string[]): Readonly<Record<string, Art>> {
  return {
    chest: { frames: [chest(false)] },
    chestOpen: { frames: [chest(true)] },
    saveStand: { frames: [saveStand(0), saveStand(1)], speed: 22 },
    thornGate: { frames: [thornGate(false)] },
    thornGateOpen: { frames: [thornGate(true)] },
    keyDoor: { frames: [keyDoor(false)] },
    keyDoorOpen: { frames: [keyDoor(true)] },
    libraryFront: { frames: [libraryFront()] },
    markerStone: { frames: [markerStone(false)] },
    markerStoneLit: { frames: [markerStone(true, 0), markerStone(true, 1)], speed: 24 },
    pillar: { frames: [pillar()] },
    candelabra: { frames: [candelabra(0), candelabra(1)], speed: 9 },
    bookPile: { frames: [bookPile()] },
    libShelf: { frames: [libShelf()] },
    fountainFlow: { frames: [fountainFlow(0, fountainBase), fountainFlow(1, fountainBase), fountainFlow(2, fountainBase)], speed: 8 },
  };
}
