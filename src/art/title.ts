import { PCanvas } from './canvas';

/**
 * The cartridge from the title screen: a grey shell with a strip of masking
 * tape where a label should be, and one marker-drawn question mark.
 */
export function cartridge(): string[] {
  const c = new PCanvas(32, 40);
  // Shell
  c.slab(2, 2, 28, 34, 'l', 'k', 'w', 'm');
  for (const [x, y] of [[2, 2], [29, 2], [2, 3], [29, 3]] as const) c.px(x, y, '.');
  c.px(3, 2, 'k');
  c.px(28, 2, 'k');
  c.px(2, 4, 'k');
  c.px(29, 4, 'k');
  // Top groove
  c.rect(8, 4, 16, 2, 'm');
  c.rect(8, 4, 16, 1, 'd');
  // Label recess
  c.slab(5, 8, 22, 17, 'm', 'k');
  // Masking tape label, slightly crooked
  c.rect(7, 10, 18, 13, 'Y');
  c.rect(7, 10, 18, 1, 'y');
  c.rect(7, 22, 18, 1, 'o');
  c.px(7, 10, '.');
  c.px(24, 22, '.');
  c.px(6, 14, 'Y');
  c.px(25, 18, 'Y');
  // Marker question mark
  c.blit(14, 12, ['.RRR.', 'R...R', '....R', '...R.', '..R..', '.....', '..R..']);
  // Grip ridges
  for (const y of [27, 29, 31]) c.rect(7, y, 18, 1, 'd');
  // Connector
  c.rect(6, 36, 20, 4, 'k');
  for (let x = 8; x <= 23; x += 2) {
    c.px(x, 37, 'y');
    c.px(x, 38, 'Y');
  }
  return c.rows();
}
