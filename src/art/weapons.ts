import { grid } from './canvas';
import { MASTER } from './legend';
import { flipH, flipV, parsePixels, swapColors, transpose, type PixelImage } from '../render/pixels';

/**
 * Weapons in the hand. Each is drawn twice, pointing right and pointing up and
 * to the right; the other six directions are those two turned over. `grip` is
 * the pixel that sits in the hero's hand.
 */
export interface HeldImage {
  img: PixelImage;
  grip: { x: number; y: number };
}

export type WeaponId = 'blade' | 'ember_blade' | 'wand';

/** Eighths of a turn, clockwise from pointing right: 0 right, 2 down, 4 left, 6 up. */
export type Octant = number;

const make = (name: string, w: number, rows: readonly string[], gx: number, gy: number): HeldImage => ({ img: parsePixels(grid(name, w, rows), MASTER, name), grip: { x: gx, y: gy } });

const BLADE = {
  side: make('blade-side', 13, [
    '...k.........',
    '.kkYkkkkkkkk.',
    'kEEYWWWWWWWWk',
    '.kkYaaaaaaak.',
    '...kkkkkkkk..',
  ], 1, 2),
  slant: make('blade-slant', 11, [
    '........kkk',
    '.......kWWk',
    '......kWWak',
    '.....kWWak.',
    '....kWWak..',
    '.k.kWWak...',
    'kYkWWak....',
    '.kYYak.....',
    '.kEYYk.....',
    'kEEkYk.....',
    'kEk.kk.....',
  ], 1, 9),
};

const WAND = {
  side: make('wand-side', 10, [
    '......kkk.',
    '.kkkkkktWk',
    'kEeeeeettk',
    '.kkkkkkttk',
    '.......kk.',
  ], 1, 2),
  slant: make('wand-slant', 9, [
    '.....kkk.',
    '....ktWtk',
    '....kWttk',
    '...ketttk',
    '..kekkkk.',
    '.kek.....',
    'kek......',
    'kk.......',
  ], 1, 6),
};

/** The blade as it looks on the third, burning swing. */
const hot = (h: HeldImage): HeldImage => ({ ...h, img: swapColors(h.img, { [MASTER.W as string]: MASTER.y as string, [MASTER.a as string]: MASTER.o as string }) });

const mirrorX = (h: HeldImage): HeldImage => ({ img: flipH(h.img), grip: { x: h.img.w - 1 - h.grip.x, y: h.grip.y } });
const mirrorY = (h: HeldImage): HeldImage => ({ img: flipV(h.img), grip: { x: h.grip.x, y: h.img.h - 1 - h.grip.y } });
const swapXY = (h: HeldImage): HeldImage => ({ img: transpose(h.img), grip: { x: h.grip.y, y: h.grip.x } });

export function heldWeapon(id: WeaponId, octant: Octant): HeldImage {
  const art = id === 'wand' ? WAND : BLADE;
  const o = ((octant % 8) + 8) % 8;
  const h = [
    () => art.side,
    () => mirrorY(art.slant),
    () => swapXY(art.side),
    () => mirrorX(mirrorY(art.slant)),
    () => mirrorX(art.side),
    () => mirrorX(art.slant),
    () => mirrorY(swapXY(art.side)),
    () => art.slant,
  ][o] as () => HeldImage;
  return id === 'ember_blade' ? hot(h()) : h();
}
