import { blank, flipH, overlay, parsePixels, type PixelImage } from '../render/pixels';
import { PCanvas, grid, outline, sym, symRows } from './canvas';
import { MASTER } from './legend';

/**
 * Creature art. Small enemies are drawn as left halves and mirrored, so they
 * are exactly symmetrical, with the right side shaded down to keep the light
 * coming from the upper left. Poses are built from the same authored rows
 * (squash, stretch, open mouth), the way the hero walk cycles are.
 * The Stag is big enough that it is drawn from shapes and outlined.
 */

export type PoseSet = Readonly<Record<string, PixelImage>>;

const img = (name: string, rows: readonly string[]): PixelImage => parsePixels(rows, MASTER, name);

const SHADE = { g: 'G', G: 'G', W: 'W', p: 'P', E: 'f', e: 'E', y: 'y' } as const;

// ---------------------------------------------------------------- Mossling
// 16x16. A bush that has learned to hop.

const MOSS_BODY = symRows(
  [
    '........',
    '.....kk.',
    '....kggk',
    '.....kkg',
    '...kkggg',
    '..kgggGG',
    '.kgGGGGG',
    '.kGGWkGG',
    '.kGGkkGG',
    '.kGGGGGG',
    '.khGGGGG',
    '..khhGGG',
    '...kkhhh',
    '..kfk.kk',
    '..kk....',
    '........',
  ],
  { g: 'G', G: 'G', h: 'h' },
);

/** Same body, with some rows removed so it sits lower: a squash. */
function drop(rows: string[], remove: number[], blanks: number): string[] {
  const kept = rows.filter((_, i) => !remove.includes(i));
  const empty = '.'.repeat(16);
  // keep the feet on the ground: blanks go at the top
  return [...Array<string>(blanks).fill(empty), ...kept].slice(0, 16);
}

function mossling(): PoseSet {
  const base = grid('mossling', 16, MOSS_BODY, 16);
  const idleB = drop(base, [12], 1); // breathe in
  // Angry eyes: red pupils and a heavy brow
  const mad = base.map((r, i) => {
    if (i === 7) return sym('.kGGWrGG', { g: 'G' }).replace(/W/g, 'W');
    if (i === 6) return sym('.kgkkGGG', { g: 'G' });
    return r;
  });
  const windup = drop(mad, [3, 12], 2);
  // Stretched mid-leap: taller body, tucked feet
  const stretch: string[] = [
    base[1],
    base[2],
    base[3],
    base[4],
    base[5],
    base[6],
    mad[6],
    mad[7],
    base[8],
    base[9],
    base[9],
    base[10],
    base[11],
    base[12],
    sym('..kkkkkk', { k: 'k' }),
    '.'.repeat(16),
  ].map((r) => r as string);
  return {
    idle0: img('mossling-idle0', base),
    idle1: img('mossling-idle1', idleB),
    windup: img('mossling-windup', windup),
    leap: img('mossling-leap', grid('mossling-leap', 16, stretch, 16)),
  };
}

// ------------------------------------------------------------- Seedspitter
// 16x24. A bulb on a stalk. Rooted, patient, and rude about it.

const SEED_HEAD_CLOSED = [
  '..kkkkkk',
  '.kpppPPP',
  'kppPPPPP',
  'kpPWkPPP',
  'kPPkkPPP',
  'kPPPPPPP',
  'kPPPPPPP',
  'kuPPPPPP',
  '.kuuuuuu',
  '..kkkkkk',
];

const SEED_HEAD_OPEN = [
  '..kkkkkk',
  '.kpppPPP',
  'kppPPPPP',
  'kpPWkPPP',
  'kPPkkPPP',
  'kPPkkkkk',
  'kuukyyyy',
  '.kukyyYY',
  '..kkkkkk',
  '..kkkkkk',
];

const SEED_STALK = [
  '.....kGG',
  '.....kgG',
  '..kk.kGG',
  '.kggkkGG',
  'kgGGGkGG',
  '.kkGGkGG',
  '...kkkGG',
  '.....kGG',
  '.....kGh',
  '....kkhh',
  '...kEEkh',
  '..kEeEEk',
  '..kkkkkk',
  '........',
];

function seedspitter(): PoseSet {
  const stalk = SEED_STALK;
  const make = (head: string[], stalkRows: string[]): string[] => symRows([...head, ...stalkRows], SHADE);
  const closed = grid('seed-closed', 16, make(SEED_HEAD_CLOSED, stalk), 24);
  const open = grid('seed-open', 16, make(SEED_HEAD_OPEN, stalk), 24);
  // Sway: head and stalk compress by one row
  const sway = ['.'.repeat(16), ...closed.slice(0, 10), ...closed.slice(11, 23), closed[23] as string];
  // Sulk after shooting: the eyes squeeze shut
  const sulk = sway.map((r, i) => (i === 4 ? sym('kpPkkkPP', SHADE) : i === 5 ? sym('kPPPPPPP', SHADE) : r));
  return {
    idle0: img('seed-idle0', closed),
    idle1: img('seed-idle1', grid('seed-idle1', 16, sway, 24)),
    aim: img('seed-aim', open),
    recover: img('seed-recover', grid('seed-recover', 16, sulk, 24)),
  };
}

// ------------------------------------------------------------ Bramble Guard
// 24x32. Bark and root in the shape of a knight. The shield holds while it
// walks; the swing is the opening.

const GUARD_SHADE = { e: 'E', E: 'f', g: 'G', G: 'h', y: 'y' } as const;

const GUARD_FRONT_HALF = [
  '............',
  '............',
  '............',
  '............',
  '......kkkkkk',
  '.....kEEeeee',
  '....kEeeeeee',
  '....kEeeeeee',
  '....kfffffff',
  '....kfffyyff',
  '....kfffffff',
  '..y.ykEEeeee',
  '..k.k.kkkkkk',
  '..kkkkkkkkkk',
  '.kGggGGEEEEe',
  'kGgGGEEEeeee',
  'kEEEEEeeeeEe',
  'kEfkEEeeeeEe',
  'kEfkEEEeeEEf',
  'kEEkEEEEEEEf',
  '.kkkEEEEEEEf',
  '...kfEEEEEEf',
  '...kffkkkkkk',
  '...kEEEeeeee',
  '...kEEEeeeee',
  '...kEEEEeeee',
  '...kfEEkkkkk',
  '...kEEEk....',
  '..kEEEEEk...',
  '..kkkkkkkk..',
  '............',
  '............',
];

const GUARD_BACK_HALF = GUARD_FRONT_HALF.map((r, i) => {
  if (i >= 8 && i <= 10) return '....kEEEeeee';
  if (i >= 14 && i <= 21) return r.replace(/f/g, 'E').replace('kEEkEE', 'kEEEEE');
  return r;
});

const GUARD_SHIELD = [
  '..kkkkkk..',
  '.kEEEEEEk.',
  'kEeeeeeeEk',
  'kEeGGGGeEk',
  'kEeGggGeEk',
  'kEeGggGeEk',
  'kEeGGGGeEk',
  'kEeeeeeeEk',
  'kEEEEEEEEk',
  '.kEEEEEEk.',
  '..kkkkkk..',
];

function guardFront(): PixelImage {
  return img('guard-front', grid('guard-front', 24, symRows(GUARD_FRONT_HALF, GUARD_SHADE), 32));
}

function guardBack(): PixelImage {
  return img('guard-back', grid('guard-back', 24, symRows(GUARD_BACK_HALF, GUARD_SHADE), 32));
}

/** Facing left. The shield is the front of the knight, which is the point. */
const GUARD_SIDE = grid('guard-side', 24, [
  '........................',
  '........................',
  '........................',
  '........................',
  '..........kkkkkk........',
  '.........kEEeeeek.......',
  '........kEeeeeeeek......',
  '........kEeeeeeeek......',
  '.......kffffeeeeek......',
  '.......kyyffEEeeek......',
  '.......kffffEEEEEk......',
  '.......ykEEeeeeek.......',
  '.......y.kkkkkkk.y......',
  '......kkkkkkkkkkkkkk....',
  '....kkGgggGGEEEEEEEkk...',
  '...kGgGGEEEEEEeeeeEEk...',
  '..kEEEEEEeeeEEEeeeEfk...',
  '..kEeeeeeEEeeEEEeEEfk...',
  '..kEeGGGGeEEEEEEEEEfk...',
  '..kEeGggGeEEEEEEEEffk...',
  '..kEeGggGeEEEEEfffffk...',
  '..kEeGGGGeEEEkkkkkkkk...',
  '..kEeeeeeeEEEfEEEEEk....',
  '..kEEEEEEEEEEfEEEEEk....',
  '...kEEEEEEEkkkEEEEEk....',
  '....kkkkkkk..kEEEEEk....',
  '......kEEEk..kEEEEEk....',
  '......kEEEk..kEEEEEk....',
  '.....kEEEEEk.kEEEEEk....',
  '.....kkkkkkk.kkkkkkk....',
  '........................',
  '........................',
]);

/** Overlay, 10x15: the club raised beside the head, both arms up. Placed at x=14. */
const GUARD_CLUB_UP = [
  '...kkkkk..',
  '..kyEEEyk.',
  '.kEEeeeEEk',
  '.kyEeeeeEk',
  '.kEEeeeEyk',
  '..kEEEEEk.',
  '...kEeEk..',
  '...kEeEk..',
  '...kEeEk..',
  '...kEeEk..',
  '..kEEeEk..',
  '.kEEkEeEk.',
  '.kEEkkEEk.',
  '..kkk.kk..',
];

/** Overlay, 11x15: the club driven into the ground in front. Placed at x=13. */
const GUARD_CLUB_DOWN = [
  '...kk......',
  '..kEEk.....',
  '..kEEk.....',
  '...kEek....',
  '....kEek...',
  '.....kEek..',
  '......kEek.',
  '.......kkkk',
  '.....kkEEEEk'.slice(0, 11),
  '....kEEeeeEk',
  '....kyEeeeEk',
  '....kEEeeeEk',
  '.....kEEEEk.',
  '......kkkk..',
  '............',
].map((r) => r.slice(0, 11).padEnd(11, '.'));

function guard(): PoseSet {
  const front = guardFront();
  const back = guardBack();
  const side = img('guard-side', GUARD_SIDE);
  const shield = img('guard-shield', GUARD_SHIELD);
  const up = img('guard-club-up', grid('guard-club-up', 10, GUARD_CLUB_UP, 14));
  const down = img('guard-club-down', grid('guard-club-down', 11, GUARD_CLUB_DOWN, 15));
  // Step: lift the body one pixel and leave the feet where they are
  const bob = (b: PixelImage): PixelImage => {
    const lifted = overlay(blank(b.w, b.h), b, 0, -1);
    const feet = blank(b.w, 3);
    for (let y = 0; y < 3; y++) for (let x = 0; x < b.w; x++) for (let k = 0; k < 4; k++) feet.data[(y * b.w + x) * 4 + k] = b.data[((b.h - 3 + y) * b.w + x) * 4 + k] as number;
    return overlay(lifted, feet, 0, b.h - 3);
  };
  const shielded = overlay(front, shield, 0, 15);
  // The windup and slam poses read from every side, so they use the front view
  // with the shield dropped and the club in both hands.
  return {
    frontA: shielded,
    frontB: bob(shielded),
    backA: back,
    backB: bob(back),
    sideA: side,
    sideB: bob(side),
    windup: overlay(front, up, 14, 2),
    slam: overlay(front, down, 13, 17),
  };
}

// --------------------------------------------------------- Forgotten Stag
// 48x56, facing left. A great stag the forest keeps forgetting: violet fur
// with a mane of moss, bone-pale antlers, a flank patched with the pink and
// black checks of a missing texture, and eyes the colour of a lit window.

const SW = 48;
const SH = 56;
/** Everything is drawn this far down, leaving headroom for the antlers. */
const OY = 8;

/** Author-time line drawing, optionally two pixels thick. */
function line(c: PCanvas, x0: number, y0: number, x1: number, y1: number, col: string, thick = 1): void {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / n);
    const y = Math.round(y0 + ((y1 - y0) * i) / n);
    c.px(x, y, col);
    if (thick > 1) {
      c.px(x + 1, y, col);
      if (thick > 2) c.px(x, y + 1, col);
    }
  }
}

type LegPose = 'a' | 'b' | 'gallop' | 'rear';
type HeadPose = 'up' | 'low' | 'down' | 'sweep';

function stagLegs(c: PCanvas, pose: LegPose, dy: number): void {
  // [hip x, hip y, knee x, knee y, hoof x]
  const leg = (hx: number, kx: number, hoofX: number, hoofY: number, far: boolean): void => {
    const fur = far ? 'd' : 'm';
    const hip = 31 + dy + OY;
    const knee = 39 + dy + OY;
    line(c, hx, hip, kx, knee, fur, 2);
    line(c, kx, knee, hoofX, hoofY, fur, 2);
    c.rect(hoofX - 1, hoofY, 4, 2, 'F');
    c.px(hoofX - 1, hoofY, 'f');
  };
  const floor = 46 + OY;
  switch (pose) {
    case 'a':
      leg(37, 38, 36, floor, true);
      leg(33, 31, 31, floor, false);
      leg(17, 18, 18, floor, true);
      leg(21, 23, 24, floor, false);
      break;
    case 'b':
      leg(37, 39, 40, floor, true);
      leg(33, 33, 34, floor, false);
      leg(17, 15, 14, floor, true);
      leg(21, 21, 21, floor, false);
      break;
    case 'gallop':
      leg(37, 42, 45, floor - 5, true);
      leg(33, 38, 42, floor - 4, false);
      leg(17, 12, 7, floor - 5, true);
      leg(21, 16, 10, floor - 4, false);
      break;
    case 'rear':
      leg(37, 38, 36, floor, true);
      leg(33, 31, 31, floor, false);
      leg(18, 12, 9, 36 + dy + OY, true);
      leg(22, 16, 13, 35 + dy + OY, false);
      break;
  }
}

function stagBody(c: PCanvas, dy: number): void {
  // hindquarters, barrel and chest
  c.ellipse(34, 27 + dy, 9, 8, 'd');
  c.rect(19, 21 + dy, 15, 13, 'm');
  c.ellipse(19, 27 + dy, 8.5, 8, 'm');
  c.ellipse(34, 26 + dy, 8, 6.5, 'm');
  // belly and underside in shade
  for (let x = 12; x < 42; x++) c.px(x, 33 + dy, 'd');
  for (let x = 14; x < 40; x++) c.px(x, 34 + dy, 'd');
  // back-light along the spine
  for (let x = 14; x < 41; x++) c.px(x, 20 + dy + (x > 30 ? Math.floor((x - 30) / 4) : 0), 'l');
  // tail
  c.rect(42, 20 + dy, 3, 3, 'W');
  c.px(44, 19 + dy, 'W');
  c.px(45, 21 + dy, 'w');
  // mane of moss, thick at the shoulder
  for (let i = 0; i < 12; i++) {
    const x = 13 + i * 2;
    const h = i < 5 ? 3 : 2;
    c.rect(x, 18 + dy - (i % 2), 2, h, i % 3 === 0 ? 'g' : 'G');
  }
  c.rect(12, 19 + dy, 4, 6, 'G');
  c.rect(12, 19 + dy, 2, 3, 'g');
  // the missing texture: pink and black checks on the haunch
  for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) c.px(31 + i, 23 + dy + j, (i + j) % 2 === 0 ? 'P' : 'k');
  line(c, 36, 28 + dy, 39, 31 + dy, 'p');
  // fur flecks
  for (let i = 0; i < 7; i++) c.px(20 + i * 3, 25 + dy + (i % 3), 'l');
}

function stagHead(c: PCanvas, pose: HeadPose, dy: number, lit: boolean): void {
  // [head x, head y] is the middle of the skull; neck runs from the shoulder.
  const at: Record<HeadPose, [number, number]> = {
    up: [6, 17],
    low: [4, 27],
    down: [6, 38],
    sweep: [3, 23],
  };
  const [hx, hy0] = at[pose];
  const hy = hy0 + dy;
  // neck: a thick band from the shoulder to the skull
  const sx = 16;
  const sy = 24 + dy;
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const x = Math.round(sx + ((hx + 4 - sx) * i) / n);
    const y = Math.round(sy + ((hy + 1 - sy) * i) / n);
    const w = 7 - Math.round((3 * i) / n);
    c.rect(x - Math.floor(w / 2), y - Math.floor(w / 2), w, w, 'm');
    c.px(x - Math.floor(w / 2), y - Math.floor(w / 2), 'l');
  }
  // a few tufts of mane along the top of the neck
  for (let i = 1; i < n; i += 3) {
    const x = Math.round(sx + ((hx + 4 - sx) * i) / n);
    const y = Math.round(sy + ((hy + 1 - sy) * i) / n);
    c.rect(x - 1, y - 5, 2, 2, i % 2 ? 'G' : 'g');
  }
  // skull and long muzzle, pointing left
  c.ellipse(hx + 4, hy, 4.2, 3.6, 'm');
  c.rect(hx - 3, hy + 1, 7, 4, 'm');
  c.rect(hx - 4, hy + 2, 3, 3, 'l');
  c.rect(hx - 5, hy + 3, 2, 2, 'K'); // nose
  c.rect(hx - 2, hy + 1, 5, 1, 'l');
  // ear
  line(c, hx + 6, hy - 2, hx + 10, hy - 4, 'm', 2);
  c.px(hx + 8, hy - 3, 'p');
  // eye
  c.px(hx + 1, hy + 1, lit ? 'y' : 'k');
  c.px(hx + 2, hy + 1, lit ? 'Y' : 'k');
  if (!lit) c.px(hx + 1, hy + 2, 'k');
  // Antlers: one authored rack, turned to suit the head. Points are (x right, y up).
  const root = { x: hx + 5, y: hy - 3 };
  const lean: Record<HeadPose, number> = { up: 10, low: 62, down: 95, sweep: 78 };
  type P = [number, number];
  const BEAM: P[] = [[0, 0], [2, 4], [3, 8], [2, 12]];
  const TINES: P[][] = [
    [[2, 4], [-3, 7]],
    [[3, 8], [-2, 12]],
    [[2, 12], [0, 16]],
    [[3, 8], [8, 10]],
  ];
  const rack = (px: number, py: number, far: boolean): void => {
    const a = (lean[pose] * Math.PI) / 180;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const at = (p: P): P => [Math.round(px + p[0] * ca - p[1] * sa), Math.round(py - (p[0] * sa + p[1] * ca))];
    const bone = far ? 'a' : 'W';
    const edge = far ? 'A' : 'w';
    const draw = (p0: P, p1: P, thick: number): void => {
      const [x0, y0] = at(p0);
      const [x1, y1] = at(p1);
      line(c, x0, y0, x1, y1, bone, thick);
      // shade the underside
      line(c, x0, y0 + 1, x1, y1 + 1, edge, 1);
      line(c, x0, y0, x1, y1, bone, 1);
    };
    for (let i = 0; i + 1 < BEAM.length; i++) draw(BEAM[i] as P, BEAM[i + 1] as P, i < 2 ? 2 : 1);
    for (const t of TINES) {
      if (far && t !== TINES[0] && t !== TINES[3]) continue;
      draw(t[0] as P, t[1] as P, 1);
    }
  };
  rack(root.x + 4, root.y, true);
  rack(root.x, root.y, false);
  // a couple of pixels where the antler has not finished loading
  {
    const a = (lean[pose] * Math.PI) / 180;
    c.px(Math.round(root.x + 3 * Math.cos(a) - 8 * Math.sin(a)), Math.round(root.y - (3 * Math.sin(a) + 8 * Math.cos(a))), 'P');
    c.px(Math.round(root.x + 2 * Math.cos(a) - 12 * Math.sin(a)), Math.round(root.y - (2 * Math.sin(a) + 12 * Math.cos(a))), 'k');
  }
}

function stagPose(legs: LegPose, head: HeadPose, dy: number, lit = true): PixelImage {
  const c = new PCanvas(SW, SH);
  stagLegs(c, legs, dy);
  stagBody(c, dy + OY);
  stagHead(c, head, dy + OY, lit);
  return img('stag', grid('stag', SW, outline(c.rows()), SH));
}

function stag(): PoseSet {
  return {
    stalkA: stagPose('a', 'up', 0),
    stalkB: stagPose('b', 'up', 0),
    windup: stagPose('a', 'low', 2),
    charge: stagPose('gallop', 'low', 1),
    dazed: stagPose('a', 'down', 3, false),
    rear: stagPose('rear', 'up', -1),
    sweep: stagPose('a', 'sweep', 1),
  };
}

// ----------------------------------------------------------------- registry

export type CreatureId = 'mossling' | 'seedspitter' | 'bramble_guard' | 'forgotten_stag';

export function buildCreature(id: CreatureId): PoseSet {
  switch (id) {
    case 'mossling':
      return mossling();
    case 'seedspitter':
      return seedspitter();
    case 'bramble_guard':
      return guard();
    case 'forgotten_stag':
      return stag();
  }
}

/** Left-facing poses are mirrored for right-facing. */
export function mirrored(i: PixelImage): PixelImage {
  return flipH(i);
}

export const CREATURE_IDS: readonly CreatureId[] = ['mossling', 'seedspitter', 'bramble_guard', 'forgotten_stag'];
