import { PCanvas } from './canvas';

/**
 * The Guild Hall at Christmas. Everything that lights up has a dark drawing
 * and a lit one with two frames, so half the bulbs are always on.
 */
const BULBS = ['y', 'r', 't', 'p'] as const;

/** Dark, then the two halves of the twinkle. */
type Glow = 0 | 1 | 2;

const bulb = (i: number, glow: Glow): string => {
  if (glow === 0) return 'c';
  const on = i % 2 === glow - 1;
  return on ? 'W' : (BULBS[i % BULBS.length] as string);
};

export function guildTree(glow: Glow): string[] {
  const c = new PCanvas(40, 56);
  const mid = 19.5;
  // tub
  c.slab(12, 47, 16, 9, 'R', 'k', 'r', 'q');
  c.rect(13, 50, 14, 1, 'Y');
  c.rect(17, 43, 6, 5, 'f');
  c.rect(17, 43, 1, 5, 'k');
  c.rect(22, 43, 1, 5, 'k');
  // three skirts of branches, lowest first so each one overlaps the next
  const tiers = [
    { top: 27, bottom: 46, from: 5, to: 18.5 },
    { top: 17, bottom: 33, from: 4, to: 14.5 },
    { top: 7, bottom: 21, from: 1, to: 10.5 },
  ];
  for (const t of tiers) {
    for (let y = t.top; y <= t.bottom; y++) {
      const k = (y - t.top) / (t.bottom - t.top);
      // steps in the edge, so it reads as branches rather than a triangle
      const half = Math.round(t.from + (t.to - t.from) * k - ((y - t.top) % 5 === 0 && y !== t.bottom ? 1.5 : 0));
      const x0 = Math.ceil(mid - half);
      const x1 = Math.floor(mid + half);
      for (let x = x0; x <= x1; x++) {
        const edge = x === x0 || x === x1;
        const side = (x - mid) / Math.max(1, half);
        let ch = side < -0.35 ? 'G' : side < 0.4 ? 'h' : 'H';
        if ((x * 3 + y * 5) % 11 === 0 && side < 0.2) ch = 'g';
        if ((x * 5 + y * 3) % 7 === 0) ch = side < 0 ? 'h' : 'H';
        c.px(x, y, edge ? 'k' : ch);
      }
    }
    // ragged hem
    const w = Math.round(t.to);
    for (let x = Math.ceil(mid - w); x <= Math.floor(mid + w); x++) c.px(x, t.bottom + ((x >> 1) % 2), 'k');
  }
  // strings of bulbs, sagging from left to right
  const strings = [
    { y: 16, half: 5 },
    { y: 26, half: 7 },
    { y: 31, half: 10 },
    { y: 38, half: 9 },
    { y: 43, half: 13 },
  ];
  let i = 0;
  for (const s of strings) {
    for (let x = -s.half; x <= s.half; x += 4) {
      const y = s.y + Math.round(2.4 * (1 - (x / s.half) ** 2) - x * 0.08);
      c.px(Math.round(mid + x), y, bulb(i, glow));
      if (glow !== 0) c.px(Math.round(mid + x) + 1, y, BULBS[i % 4] as string);
      i++;
    }
  }
  // glass baubles
  for (const [x, y, col] of [[14, 21, 'r'], [24, 24, 'b'], [11, 35, 'P'], [27, 36, 'o'], [19, 41, 'r'], [8, 42, 'T'], [30, 43, 'P']] as const) {
    c.rect(x, y, 2, 2, col);
    c.px(x, y, 'W');
  }
  // where the star would go
  c.slab(15, 0, 10, 10, glow === 0 ? 'A' : 'a', 'k', glow === 0 ? 'a' : 'W', 'c');
  c.rect(17, 2, 6, 4, glow === 0 ? 'c' : 'y');
  c.rect(17, 2, 6, 1, glow === 0 ? 'C' : 'W');
  c.rect(17, 8, 6, 1, 'Y');
  return c.rows();
}

export function garland(glow: Glow): string[] {
  const c = new PCanvas(48, 8);
  for (let x = 0; x < 48; x++) {
    const y = Math.round(4.5 * Math.sin(((x % 24) / 24) * Math.PI));
    c.px(x, y, 'h');
    c.px(x, y + 1, x % 3 === 0 ? 'g' : 'G');
    c.px(x, y + 2, 'H');
    if (x % 6 === 3) c.px(x, y + 2, bulb((x - 3) / 6, glow));
  }
  return c.rows();
}

/** Four stockings along the mantel of an existing fireplace. */
export function stockings(hearth: readonly string[]): string[] {
  const c = new PCanvas(32, 36).blit(0, 0, hearth);
  const sock = (x: number, main: string, dark: string): void => {
    c.blit(x, 12, ['kkkkk.', 'kWWWk.', `k${main}${main}${dark}k.`, `k${main}${main}${dark}k.`, `k${main}${main}${main}kk`, `k${main}${main}${main}${dark}k`, '.kkkkk']);
  };
  sock(0, 'r', 'R');
  sock(26, 'b', 'B');
  // the cat shaped one, and the chewed one
  c.blit(6, 12, ['kk.kk', 'kokok', 'kkokk', 'kookk', 'koook', '.kkk.']);
  c.blit(21, 12, ['kkkk.', 'kWWk.', 'kgGk.', 'kg.k.', 'kgGgk', '.k.k.']);
  return c.rows();
}

export function snowWindow(frame: number): string[] {
  const c = new PCanvas(24, 22);
  c.slab(0, 0, 24, 19, 'e', 'k', 'W', 'E');
  c.rect(3, 3, 18, 13, 'n');
  c.rect(3, 11, 18, 3, 'B');
  c.rect(3, 13, 18, 3, 'w');
  c.rect(3, 14, 18, 2, 'W');
  // a small tree out there with snow on it
  c.blit(5, 8, ['..W..', '.WhW.', '.hhh.', 'WhhhW', '..f..']);
  // flakes fall two pixels a frame and wrap round, so four frames loop cleanly
  for (const [x, y] of [[4, 0], [7, 5], [9, 2], [14, 6], [16, 1], [19, 4], [13, 3]] as const) c.px(x, 3 + ((y + frame * 2) % 8), 'W');
  c.rect(11, 3, 2, 13, 'e');
  c.rect(3, 9, 18, 1, 'e');
  // snow on the sill, inside the frame
  c.rect(3, 15, 6, 1, 'W');
  c.rect(0, 18, 24, 3, 'k');
  c.rect(1, 18, 22, 2, 'e');
  return c.rows();
}

export function treeSwitch(on: boolean): string[] {
  const c = new PCanvas(8, 16);
  c.slab(0, 0, 8, 12, 'w', 'k', 'W', 'l');
  c.rect(3, 2, 2, 8, 'k');
  c.rect(2, on ? 2 : 6, 4, 4, on ? 'g' : 'c');
  c.rect(2, on ? 2 : 6, 4, 1, on ? 'W' : 'A');
  // the cable to the tree
  c.px(2, 12, 'k');
  c.px(2, 13, 'k');
  c.px(1, 14, 'k');
  c.px(0, 15, 'k');
  return c.rows();
}

export function present(open: boolean): string[] {
  const c = new PCanvas(16, 16);
  if (!open) {
    c.slab(1, 5, 14, 11, 'W', 'k', 'W', 'w');
    // graph paper
    for (const x of [4, 10, 12]) c.rect(x, 6, 1, 9, 't');
    for (const y of [8, 11]) c.rect(2, y, 12, 1, 't');
    c.rect(7, 5, 2, 11, 'r');
    c.rect(8, 5, 1, 11, 'R');
    c.blit(3, 1, ['.kkk.kkk..', 'krrrkrrrk.', 'krRrrrRrk.', '.kkkrkkk..']);
    // the tag
    c.slab(10, 10, 6, 5, 'y', 'k', 'W');
    return c.rows();
  }
  c.slab(1, 7, 14, 9, 'W', 'k', 'W', 'w');
  for (const x of [4, 10]) c.rect(x, 9, 1, 6, 't');
  c.rect(2, 12, 12, 1, 't');
  c.rect(2, 7, 12, 3, 'K');
  // tissue paper, and the ribbon on the floor
  c.blit(2, 3, ['..pp...pp...', '.pWpp.pWpp..', 'pppPpppPppp.', '.pPppPppPp..']);
  c.rect(0, 15, 5, 1, 'r');
  c.px(5, 14, 'r');
  return c.rows();
}

export function giftPile(): string[] {
  const c = new PCanvas(24, 16);
  c.slab(0, 6, 11, 10, 'b', 'k', 't', 'B');
  c.rect(5, 6, 2, 10, 'y');
  c.slab(10, 8, 13, 8, 'g', 'k', 'W', 'h');
  c.rect(16, 8, 2, 8, 'r');
  c.rect(14, 6, 6, 2, 'r');
  c.px(16, 7, 'R');
  // lantern shaped, whatever it is
  c.rect(3, 0, 5, 1, 'k');
  c.slab(2, 1, 7, 6, 'P', 'k', 'p', 'u');
  c.rect(5, 1, 1, 6, 'W');
  return c.rows();
}

export function questBoard(): string[] {
  const c = new PCanvas(32, 24);
  c.slab(0, 0, 32, 22, 'E', 'k', 'e', 'f');
  c.rect(2, 2, 28, 18, 'e');
  c.rect(2, 2, 28, 1, 'f');
  for (const [x, y, w, h, tick] of [[4, 4, 7, 9, 'g'], [13, 4, 7, 9, 'g'], [22, 4, 7, 11, 'r']] as const) {
    c.rect(x, y, w, h, 'W');
    c.rect(x, y + h, w, 1, 'E');
    c.px(x + 3, y, 'r');
    c.rect(x + 1, y + 2, w - 2, 1, 'l');
    c.rect(x + 1, y + 4, w - 3, 1, 'l');
    c.rect(x + 2, y + h - 3, 3, 2, tick);
  }
  c.rect(8, 16, 12, 2, 'E');
  c.rect(4, 22, 2, 2, 'k');
  c.rect(26, 22, 2, 2, 'k');
  return c.rows();
}

export function coolCat(frame: number): string[] {
  const c = new PCanvas(16, 12);
  const up = frame === 0 ? 0 : 1;
  // curled up, tail round the front
  c.ellipse(9, 7.5 - up * 0.5, 6.8, 4.2 + up * 0.4, 'k');
  c.ellipse(9, 7.5 - up * 0.5, 5.8, 3.2 + up * 0.4, 'o');
  c.rect(9, 4 - up, 1, 2, 'O');
  c.rect(11, 4 - up, 1, 2, 'O');
  c.rect(13, 5 - up, 1, 2, 'O');
  c.blit(5, 9, ['..kkkkkkk.', '.koooooWWk', '..kkkkkkk.']);
  // head, sunglasses on
  c.blit(0, 1, ['kk....kk', 'kokkkkok', 'kooOOook', 'kkkkkkkk', 'kWkkkWkk', 'kkkookkk', 'kWWppWWk', '.kWWWWk.', '..kkkk..']);
  return c.rows();
}

export function doggyDog(frame: number): string[] {
  const c = new PCanvas(24, 16);
  const up = frame === 0 ? 0 : 1;
  // on its side, back to the fire
  c.ellipse(15, 9 - up * 0.5, 7.6, 4.8 + up * 0.4, 'k');
  c.ellipse(15, 9 - up * 0.5, 6.6, 3.8 + up * 0.4, 'W');
  c.ellipse(17.5, 7.2 - up * 0.5, 3, 1.8, 'E');
  c.rect(11, 11, 9, 1, 'w');
  // feet, still running
  c.blit(11, 11, frame === 0 ? ['.kk...kk..', 'kWWk.kWWk.', 'kWwk.kWwk.', '.kk...kk..'] : ['..kk.kk...', '.kWWkWWk..', '.kWwkWwk..', '..kk.kk...']);
  // tail up
  c.blit(20, frame === 0 ? 1 : 2, ['..kk', '.kWk', 'kWk.', 'kWk.', '.k..']);
  // head: long muzzle, black nose, eyes shut, one big ear hanging down
  c.blit(0, 2, [
    '....kkkkk...',
    '...kWWWEEk..',
    '..kWWWEEEEk.',
    '.kWkkWEEEEk.',
    'kkWWWWkEEEk.',
    'kkWWWWkEEkr.',
    '.kWWWWkEEkr.',
    '..kkkkkkkRk.',
  ]);
  return c.rows();
}

/** A long table laid for six. `seven` adds the gold chair at the head of it. */
export function guildTable(seven: boolean): string[] {
  const c = new PCanvas(96, 48);
  const chairBack = (x: number, name: boolean): void => {
    c.slab(x, 0, 14, 16, 'E', 'k', 'e', 'f');
    c.rect(x + 3, 3, 8, 5, 'f');
    if (name) {
      c.rect(x + 2, 3, 10, 5, 'y');
      c.rect(x + 3, 5, 8, 1, 'O');
    }
  };
  chairBack(20, true);
  chairBack(42, true);
  chairBack(64, false);
  // cloth
  c.slab(10, 10, 74, 22, 'R', 'k', 'r', 'q');
  c.rect(11, 26, 72, 5, 'R');
  c.rect(11, 25, 72, 1, 'W');
  for (let x = 12; x < 82; x += 4) c.px(x, 26, 'W');
  // plates, and what half the town will bring
  for (const x of [24, 46, 66]) {
    for (const y of [12, 20]) {
      c.rect(x, y, 6, 3, 'W');
      c.rect(x + 1, y + 1, 4, 1, 'w');
    }
  }
  c.slab(33, 14, 10, 7, 'O', 'k', 'o', 'z');
  c.rect(35, 15, 3, 1, 'y');
  c.slab(55, 13, 9, 8, 'f', 'k', 'E', 'F');
  c.rect(56, 13, 7, 2, 'W');
  c.px(59, 12, 'r');
  c.px(60, 11, 'g');
  // candles
  for (const x of [15, 52]) {
    c.rect(x, 14, 2, 6, 'W');
    c.px(x, 12, 'y');
    c.px(x, 13, 'o');
  }
  // the near side: chairs seen from behind, tucked in
  for (const x of [20, 42, 64]) {
    c.slab(x, 30, 14, 17, 'E', 'k', 'e', 'f');
    c.rect(x + 3, 33, 8, 5, 'f');
    c.rect(x + 1, 41, 12, 1, 'k');
  }
  if (seven) {
    c.slab(83, 6, 13, 28, 'Y', 'k', 'y', 'O');
    c.rect(86, 9, 7, 7, 'O');
    c.rect(87, 10, 5, 5, 'W');
    c.px(88, 11, 'p');
    c.px(90, 11, 'p');
    c.rect(88, 13, 3, 1, 'P');
    c.rect(84, 24, 11, 1, 'k');
    c.px(83, 5, 'y');
    c.px(95, 5, 'y');
    // PLAYER ONE
    c.slab(74, 16, 9, 6, 'a', 'k', 'W', 'c');
    c.px(76, 18, 'k');
    c.px(77, 18, 'k');
    c.px(80, 18, 'r');
    c.px(79, 19, 'y');
  }
  return c.rows();
}

/** The guild's front: the town house with a green door, a wreath, and lights along the eaves. */
export function guildHouse(house: readonly string[], frame: number): string[] {
  const c = new PCanvas(48, 48).blit(0, 0, house);
  c.slab(18, 24, 12, 22, 'f', 'k', 'E', 'F');
  c.slab(19, 25, 10, 21, 'h', 'k', 'G', 'H');
  c.rect(23, 37, 1, 8, 'H');
  c.px(27, 38, 'y');
  c.blit(20, 27, ['..gggg..', '.gG..Gg.', 'gr....Gg', 'gG....rg', '.gGrrGg.', '..RrrR..', '..r..r..']);
  c.rect(20, 46, 8, 1, 'y');
  for (let x = 3, i = 0; x < 46; x += 5, i++) c.px(x, 21 + (i % 2), i % 2 === frame ? 'W' : (BULBS[i % 4] as string));
  return c.rows();
}
