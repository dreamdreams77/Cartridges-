import { SCREEN_H, SCREEN_W } from '../core/types';
import type { Gfx } from '../render/gfx';
import type { DialogueRunner } from '../world/dialogue';
import { lineFor, revealFor, type Device } from './device';

export const BOX = { x: 8, y: SCREEN_H - 58, w: SCREEN_W - 16, h: 50 } as const;
const TEXT_X = BOX.x + 9;
export const TEXT_W = BOX.w - 18;
/** Rows of text that fit in the box. */
export const TEXT_ROWS = 3;

/** The part of each wrapped line that has been typed so far. */
export function revealLines(lines: readonly string[], shown: number): string[] {
  let left = shown;
  return lines.map((l) => {
    const take = Math.max(0, Math.min(l.length, left));
    left -= l.length + 1; // the space the wrap swallowed
    return l.slice(0, take);
  });
}

/** Conversation box at the bottom of the screen: name plate, typed text, and a bobbing "more" arrow. */
export function drawDialogueBox(g: Gfx, d: DialogueRunner, tick: number, device: Device = 'keys'): void {
  const line = d.line;
  g.panel(BOX.x, BOX.y, BOX.w, BOX.h);

  if (line.speaker) {
    const nameW = g.font.width(line.speaker) + 14;
    g.panel(BOX.x + 8, BOX.y - 10, nameW, 14, '#3a2d52');
    g.text(line.speaker, BOX.x + 15, BOX.y - 7, '#ffd45c');
  }

  const wrapped = g.font.wrap(lineFor(line, device), TEXT_W);
  const typed = revealLines(wrapped, revealFor(line, device, d.visible.length));
  typed.forEach((t, i) => g.text(t, TEXT_X, BOX.y + 8 + i * g.font.lineHeight, '#f4eef8'));

  if (d.lineComplete) {
    const bob = (tick >> 3) % 2;
    const ax = BOX.x + BOX.w - 14;
    const ay = BOX.y + BOX.h - 12 + bob;
    g.rect(ax, ay, 7, 1, '#ffd45c');
    g.rect(ax + 1, ay + 1, 5, 1, '#ffd45c');
    g.rect(ax + 2, ay + 2, 3, 1, '#ffd45c');
    g.rect(ax + 3, ay + 3, 1, 1, '#ffd45c');
  }
}

/** Little speech bubble that floats over something you can talk to or read. */
export function drawPrompt(g: Gfx, sx: number, sy: number, tick: number): void {
  const bob = Math.round(Math.sin(tick / 9) * 1.5);
  const x = Math.round(sx) - 5;
  const y = Math.round(sy) - 10 + bob;
  g.rect(x + 1, y, 9, 1, '#15101f');
  g.rect(x, y + 1, 11, 7, '#15101f');
  g.rect(x + 1, y + 1, 9, 6, '#f4eef8');
  g.rect(x + 4, y + 8, 3, 1, '#15101f');
  g.rect(x + 5, y + 7, 1, 1, '#f4eef8');
  g.rect(x + 5, y + 8, 1, 1, '#15101f');
  const dots = (tick >> 4) % 3;
  for (let i = 0; i < 3; i++) g.rect(x + 2 + i * 3, y + 3, 2, 2, i <= dots ? '#58467a' : '#cfc4de');
}

/** Name of the place, sliding in at the top for a moment after you arrive. */
export function drawBanner(g: Gfx, name: string, ticksLeft: number): void {
  const total = 150;
  const t = total - ticksLeft;
  const slide = t < 14 ? t / 14 : ticksLeft < 14 ? ticksLeft / 14 : 1;
  const w = g.font.width(name) + 22;
  const x = Math.round((SCREEN_W - w) / 2);
  const y = Math.round(-14 + 22 * slide);
  g.panel(x, y, w, 14, '#241a35', '#ffd45c');
  g.textCentered(name, SCREEN_W / 2, y + 3, '#f4eef8');
}
