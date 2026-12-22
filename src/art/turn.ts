import { PCanvas } from './canvas';

/**
 * Turn your phone: held upright the picture is a thin strip, on its side it fills the screen.
 * Shown above the picture on phones.
 */
export function turnPhone(): string[] {
  const c = new PCanvas(47, 17);
  // Upright, with a small picture in the middle
  c.blit(0, 0, [
    '.lllllllll.',
    'lkkkkkkkkkl',
    'lkkkkkkkkkl',
    'lkkkkkkkkkl',
    'lkkkkkkkkkl',
    'lkkkkkkkkkl',
    'lktttttttkl',
    'lkTTTTyTTkl',
    'lkhhhhhhhkl',
    'lkHHHHHHHkl',
    'lkkkkkkkkkl',
    'lkkkkkkkkkl',
    'lkkkkkkkkkl',
    'lkkkkkkkkkl',
    'lkkkkkkkkkl',
    'lkkkkwkkkkl',
    '.lllllllll.',
  ]);
  // Arrow
  c.blit(16, 5, [
    '.....y...',
    '.....yy..',
    'yyyyyyyy.',
    'yyyyyyyyy',
    'yyyyyyyy.',
    '.....yy..',
    '.....y...',
  ]);
  // On its side, with the picture filling it
  c.blit(30, 3, [
    '.lllllllllllllll.',
    'lktttttttttttttkl',
    'lktttttttttyyttkl',
    'lktttttttttyyttkl',
    'lkTTTTTTTTTTTTTkl',
    'lkTTTTTTTTTTTTTwl',
    'lkhhhhhhhhhhhhhkl',
    'lkhhGhhhhhGhhhhkl',
    'lkHHHHHHHHHHHHHkl',
    'lkHHHHHHHHHHHHHkl',
    '.lllllllllllllll.',
  ]);
  return c.rows();
}
