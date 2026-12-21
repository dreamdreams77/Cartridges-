import type { Dir } from '../core/types';
import { blank, flipH, overlay, parsePixels, shiftColumns, stackV, type PixelImage } from '../render/pixels';
import { withLegend } from './legend';

/**
 * Humanoid body, 16x24, three authored views (front, back, side facing left).
 * The right-facing view is a mirror of the left. Colour roles are digits so
 * one body can be dressed as many different people:
 *   1 2 3  hair main / light / dark        s S  skin / skin shade
 *   4 5 6  shirt main / light / dark       k    ink outline
 *   7 8    trousers main / dark            9    boots
 *   x X    accessory colours (scarf, cap, hat)
 * Upper body is rows 0-15, legs rows 16-23.
 */

const FRONT_UPPER = [
  '................',
  '.....kkkkkk.....',
  '....k122111k....',
  '...k12211111k...',
  '...k11111111k...',
  '...k11111111k...',
  '...k1ssssss1k...',
  '...k1skssks1k...',
  '...k1ssssss1k...',
  '....kSssssSk....',
  '.....kkkkkk.....',
  '...k55444446k...',
  '...k46444464k...',
  '...k46444464k...',
  '...ks644446sk...',
  '...k77777777k...',
];

const BACK_UPPER = [
  '................',
  '.....kkkkkk.....',
  '....k122111k....',
  '...k12211111k...',
  '...k11111111k...',
  '...k11111111k...',
  '...k11111111k...',
  '...k11111111k...',
  '...k13333331k...',
  '....k133331k....',
  '.....kkkkkk.....',
  '...k55444446k...',
  '...k46444464k...',
  '...k46444464k...',
  '...ks644446sk...',
  '...k77777777k...',
];

const SIDE_UPPER = [
  '................',
  '.....kkkkkk.....',
  '....k122111k....',
  '...k12211111k...',
  '...k11111111k...',
  '...kss1111111k..',
  '..ksss1111111k..',
  '..kskss111111k..',
  '..ksssss11111k..',
  '...kSsss11111k..',
  '....kkkkkkkk....',
  '...k55444446k...',
  '...k44655644k...',
  '...k44655644k...',
  '...k446ss644k...',
  '...k77777777k...',
];

const FRONT_LEGS = [
  '....k778877k....',
  '....k778877k....',
  '....k778877k....',
  '....k778877k....',
  '....k778877k....',
  '...k999kk999k...',
  '...kkkkkkkkkk...',
  '................',
];

const SIDE_LEGS = [
  '.....k7787k.....',
  '.....k7787k.....',
  '.....k7787k.....',
  '.....k7787k.....',
  '.....k7787k.....',
  '....k99999k.....',
  '....kkkkkkk.....',
  '................',
];

export type AccessoryId = 'scarf' | 'cap' | 'hat' | 'bun' | 'apron';
type View = 'front' | 'back' | 'side';

interface Layer {
  y: number;
  rows: string[];
}

const ACCESSORIES: Record<AccessoryId, Record<View, Layer[]>> = {
  scarf: {
    front: [{ y: 10, rows: ['....kxxxxxxk....', '...kXxxxxxxXk...', '.....kXxxXk.....'] }],
    back: [{ y: 10, rows: ['....kxxxxxxk....', '...kXxxxxxxXk...', '......kxXk......'] }],
    side: [{ y: 10, rows: ['....kxxxxxxk....', '...kXxxxxxxXk...', '.........kxXk...'] }],
  },
  cap: {
    front: [{ y: 2, rows: ['....kxxxxxxk....', '...kxxxxxxxxk...', '...kxxxxxxxxk...', '...kXXXXXXXXk...'] }],
    back: [{ y: 2, rows: ['....kxxxxxxk....', '...kxxxxxxxxk...', '...kxxxxxxxxk...', '...kXXXXXXXXk...'] }],
    side: [{ y: 2, rows: ['....kxxxxxxk....', '...kxxxxxxxxk...', '...kxxxxxxxxk...', '.kXXXXXXXXXXk...'] }],
  },
  hat: {
    front: [{ y: 1, rows: ['.....kxxxxk.....', '....kxxxxxxk....', '...kXXXXXXXXk...', '..kxxxxxxxxxxk..', '...kkkkkkkkkk...'] }],
    back: [{ y: 1, rows: ['.....kxxxxk.....', '....kxxxxxxk....', '...kXXXXXXXXk...', '..kxxxxxxxxxxk..', '...kkkkkkkkkk...'] }],
    side: [{ y: 1, rows: ['.....kxxxxk.....', '....kxxxxxxk....', '...kXXXXXXXXk...', '.kxxxxxxxxxxk...', '..kkkkkkkkkk....'] }],
  },
  bun: {
    front: [{ y: 0, rows: ['......kkkk......', '.....k2111k.....'] }],
    back: [{ y: 0, rows: ['......kkkk......', '.....k2111k.....'] }],
    side: [{ y: 0, rows: ['.......kkkk.....', '......k2111k....'] }],
  },
  apron: {
    front: [{ y: 12, rows: ['...k4WWWWWW4k...', '...k4WWWWWW4k...', '...ks6WWWW6sk...', '...k4WWWWWW4k...'] }],
    back: [],
    side: [{ y: 12, rows: ['...k44WWW644k...', '...k44WWW644k...'] }],
  },
};

export interface Look {
  /** main, light, dark */
  hair: [string, string, string];
  shirt: [string, string, string];
  pants: [string, string];
  boots: string;
  skin?: [string, string];
  accent?: [string, string];
  accessories?: AccessoryId[];
}

export interface CharacterFrames {
  /** Standing frame per direction. */
  idle: Record<Dir, PixelImage>;
  /** Walk cycle per direction: stand, step A, stand, step B. */
  walk: Record<Dir, PixelImage[]>;
}

function legsPose(legs: PixelImage, kind: 'front' | 'side', which: 'A' | 'B'): PixelImage {
  let out: PixelImage;
  if (kind === 'front') {
    const downCols: [number, number] = which === 'A' ? [0, 7] : [8, 15];
    const upCols: [number, number] = which === 'A' ? [8, 15] : [0, 7];
    out = shiftColumns(legs, upCols[0], upCols[1], 0, -1);
    out = shiftColumns(out, downCols[0], downCols[1], 0, 1);
    // The lowered leg leaves a gap under the hip, so stretch its top row back in.
    const row0 = legs.data.subarray(0, legs.w * 4);
    const fixed = new Uint8ClampedArray(out.data);
    for (let x = downCols[0]; x <= downCols[1]; x++) {
      const i = x * 4;
      if (fixed[i + 3] === 0 && (row0[i + 3] as number) > 0) for (let k = 0; k < 4; k++) fixed[i + k] = row0[i + k] as number;
    }
    out = { w: out.w, h: out.h, data: fixed };
  } else {
    // Side view: the leading leg reaches forward (left), the trailing leg lifts and trails back.
    const lead = which === 'A' ? [0, 7] : [8, 15];
    const trail = which === 'A' ? [8, 15] : [0, 7];
    out = shiftColumns(legs, trail[0] as number, trail[1] as number, which === 'A' ? 1 : -1, -1);
    out = shiftColumns(out, lead[0] as number, lead[1] as number, which === 'A' ? -1 : 1, 0);
  }
  return out;
}

function compose(upperRows: string[], legsRows: string[], kind: 'front' | 'side', view: View, look: Look): { stand: PixelImage; a: PixelImage; b: PixelImage } {
  const legend = withLegend({
    '1': look.hair[0],
    '2': look.hair[1],
    '3': look.hair[2],
    '4': look.shirt[0],
    '5': look.shirt[1],
    '6': look.shirt[2],
    '7': look.pants[0],
    '8': look.pants[1],
    '9': look.boots,
    s: look.skin?.[0] ?? '#f0c4a0',
    S: look.skin?.[1] ?? '#d4966f',
    x: look.accent?.[0] ?? '#e0524d',
    X: look.accent?.[1] ?? '#a8303e',
  });
  let upper = parsePixels(upperRows, legend, `upper-${view}`);
  for (const acc of look.accessories ?? []) {
    for (const layer of ACCESSORIES[acc][view]) {
      upper = overlay(upper, parsePixels(layer.rows, legend, `${acc}-${view}`), 0, layer.y);
    }
  }
  const legs = parsePixels(legsRows, legend, `legs-${view}`);
  return {
    stand: stackV(upper, legs),
    a: stackV(upper, legsPose(legs, kind, 'A')),
    b: stackV(upper, legsPose(legs, kind, 'B')),
  };
}

export function buildCharacter(look: Look): CharacterFrames {
  const front = compose(FRONT_UPPER, FRONT_LEGS, 'front', 'front', look);
  const back = compose(BACK_UPPER, FRONT_LEGS, 'front', 'back', look);
  const side = compose(SIDE_UPPER, SIDE_LEGS, 'side', 'side', look);
  const left = side;
  const rightOf = (i: PixelImage): PixelImage => flipH(i);
  return {
    idle: { down: front.stand, up: back.stand, left: left.stand, right: rightOf(left.stand) },
    walk: {
      down: [front.stand, front.a, front.stand, front.b],
      up: [back.stand, back.a, back.stand, back.b],
      left: [left.stand, left.a, left.stand, left.b],
      right: [rightOf(left.stand), rightOf(left.a), rightOf(left.stand), rightOf(left.b)],
    },
  };
}

export const CHARACTER_SIZE = { w: 16, h: 24 } as const;

/** A fully transparent frame, handy for tests and fallbacks. */
export const EMPTY_CHARACTER = blank(16, 24);
