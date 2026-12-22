import { turnPhone } from '../art/turn';
import { MASTER } from '../art/legend';
import { toDrawable } from '../render/gfx';
import { parsePixels } from '../render/pixels';
import type { Font } from '../render/font';

/**
 * "Turn your phone sideways": a suggestion, never a wall. It sits in the empty space above the
 * picture when a phone is held upright, so the game stays playable that way, for people who keep
 * rotation lock on or like it better.
 */
export const TURN_LINES: ReadonlyArray<{ text: string; color: string }> = [
  { text: 'Turn your phone sideways', color: '#f4eef8' },
  { text: 'for a bigger picture.', color: '#f4eef8' },
  { text: 'Stuck? Check rotation lock.', color: '#8a78a8' },
];
const GAP = 6;
/** CSS pixels per game pixel. */
const SCALE = 2;

/** Sizes in CSS pixels: with the picture of the phone, and words only for when space is tight. */
export function turnSizes(font: Pick<Font, 'width' | 'lineHeight'>): { w: number; h: number; compactH: number } {
  const text = TURN_LINES.length * font.lineHeight;
  return { w: (Math.max(...TURN_LINES.map((l) => font.width(l.text))) + 2) * SCALE, h: (turnPhone().length + GAP + text) * SCALE, compactH: text * SCALE };
}

function pixels(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.style.width = `${w * SCALE}px`;
  c.style.height = `${h * SCALE}px`;
  draw(c.getContext('2d') as CanvasRenderingContext2D);
  return c;
}

/** The message, drawn once with the game's own font and palette. */
export function makeTurnMessage(font: Font): { el: HTMLElement; w: number; h: number; compactH: number } {
  const sizes = turnSizes(font);
  const w = sizes.w / SCALE;
  const el = document.createElement('div');
  el.className = 'turn';
  const phone = toDrawable(parsePixels(turnPhone(), MASTER, 'turnPhone'));
  const icon = pixels(phone.w, phone.h, (ctx) => ctx.drawImage(phone.canvas, 0, 0));
  icon.className = 'turn-icon';
  icon.style.marginBottom = `${GAP * SCALE}px`;
  const words = pixels(w, sizes.compactH / SCALE, (ctx) => {
    TURN_LINES.forEach((l, i) => font.draw(ctx, l.text, (w - font.width(l.text)) / 2, i * font.lineHeight, l.color, '#15101f'));
  });
  el.append(icon, words);
  return { el, ...sizes };
}
