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

const star = (i: number, k: number): number => ((Math.imul(i + 1, 2654435761) >>> (k * 5)) & 1023) / 1023;

type FillRect = (x: number, y: number, w: number, h: number, color: string) => void;

/**
 * Continue Town at night, as if seen from the forest: a banded sky with twinkling stars over dark
 * roofs and a few lit windows. Shared by the title screen and the link preview card.
 */
export function drawNight(rect: FillRect, W: number, H: number, t: number): void {
  // Night sky in soft bands, lighter toward the horizon, then twinkling stars.
  const bands = ['#1b1430', '#241a35', '#2a2145', '#3a2d52', '#58467a'];
  for (let i = 0; i < bands.length; i++) rect(0, Math.round(H * (0.5 + i * 0.1)), W, H, bands[i] as string);
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(star(i, 0) * W);
    const y = Math.floor(star(i, 1) * H * 0.8);
    const tw = (t + i * 13) % 120 < 6;
    rect(x, y, 1, 1, tw ? '#f4eef8' : i % 4 === 0 ? '#ffd45c' : '#58467a');
  }
  drawSkyline(rect, W, H, t);
}

function drawSkyline(rect: FillRect, W: number, H: number, t: number): void {
  let x = -4;
  let i = 0;
  while (x < W) {
    const w = 14 + Math.floor(star(i, 2) * 14);
    const h = 14 + Math.floor(star(i, 3) * 22);
    const top = H - h;
    rect(x, top + 5, w, h, '#15101f');
    // Pitched roof
    for (let r = 0; r < 5; r++) rect(x + r, top + 5 - r, w - r * 2, 1, '#15101f');
    // Windows, some of them flickering
    for (let wx = x + 3; wx < x + w - 3; wx += 5) {
      for (let wy = top + 10; wy < H - 4; wy += 7) {
        const lit = star(i * 31 + wx + wy, 4) > 0.45 && !((t + wx * 7 + wy) % 190 < 4);
        if (lit) rect(wx, wy, 2, 3, '#ffd45c');
      }
    }
    x += w + 1 + Math.floor(star(i, 4) * 3);
    i++;
  }
}
