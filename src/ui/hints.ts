import { SCREEN_H, SCREEN_W } from '../core/types';
import type { Gfx } from '../render/gfx';
import type { Device } from './device';

/**
 * First-play hints: how to walk, how to look at things, how to fight. Each one shows only while it
 * is useful and goes away the moment you have done the thing. They read the world and never write to
 * it, and nothing is saved: whether you still need a hint is worked out from where you are.
 */
export type HintId = 'walk' | 'look' | 'fight';

export interface HintView {
  /** Free to act: not talking, not changing maps. */
  playing: boolean;
  /** In the very first room, before the cartridge has been switched on. */
  opening: boolean;
  /** Still at a low level, so may not have learned to fight yet. */
  beginner: boolean;
  /** A creature is close enough to matter. */
  enemyNear: boolean;
  x: number;
  y: number;
  /** The hero's feet in screen pixels, so the hint can stay out of the way. */
  screenY: number;
}

/** Let the room be seen for a moment before saying anything. */
export const HINT_DELAY = 45;
/** Walking this far, in pixels, shows you know how. */
export const WALKED_PX = 20;
/** The fight hint never stays longer than this in total, even if you only ever run away. */
export const FIGHT_HINT_TICKS = 900;
const FADE_TICKS = 12;

export class Hints {
  private last: { x: number; y: number } | null = null;
  private walked = 0;
  private talked = false;
  private struck = false;
  private fightTicks = 0;
  private wait = 0;
  private id: HintId | null = null;
  private age = 0;
  private high = false;

  get current(): HintId | null {
    return this.id;
  }

  /** 0 to 1, for the fade in. */
  get alpha(): number {
    return Math.min(1, this.age / FADE_TICKS);
  }

  /** True when the hero stands low on the screen, so the hint should sit at the top instead. */
  get atTop(): boolean {
    return this.high;
  }

  /** A conversation or a sign was opened. */
  onTalk(): void {
    this.talked = true;
  }

  /** One of your hits landed. */
  onStrike(): void {
    this.struck = true;
  }

  update(v: HintView): void {
    // Big jumps are map changes, not walking.
    const step = this.last ? Math.hypot(v.x - this.last.x, v.y - this.last.y) : 0;
    if (step < 12) this.walked += step;
    this.last = { x: v.x, y: v.y };
    if (v.screenY > 136) this.high = true;
    else if (v.screenY < 124) this.high = false;

    const next = this.want(v);
    if (next === 'fight') this.fightTicks++;
    if (next !== this.id) {
      this.id = next;
      this.age = 0;
    } else this.age++;
  }

  private want(v: HintView): HintId | null {
    if (!v.playing) return null;
    if (v.opening && !this.talked) {
      if (this.wait < HINT_DELAY) {
        this.wait++;
        return null;
      }
      return this.walked < WALKED_PX ? 'walk' : 'look';
    }
    if (v.beginner && v.enemyNear && !this.struck && this.fightTicks < FIGHT_HINT_TICKS) return 'fight';
    return null;
  }
}

/** The words, one string per row. Anything between asterisks is drawn in gold. */
export function hintLines(id: HintId, device: Device, joystick = false): string[] {
  const stick = device === 'touch' && joystick;
  switch (id) {
    case 'walk':
      if (stick) return ['*Drag* on the left side to walk'];
      return [device === 'touch' ? '*Drag* anywhere to walk' : device === 'pad' ? '*Left stick* to walk' : '*Arrow keys* or *WASD* to walk'];
    case 'look':
      if (device === 'touch' && !stick) return ['*Tap* something to take a look'];
      return [`Walk up to something and press *${device === 'keys' ? 'Z' : 'A'}*`];
    case 'fight':
      if (device === 'keys') return ['*J* to strike', '*K* to dodge   *L* to guard'];
      if (device === 'pad') return ['*A* to strike', '*B* to dodge   *X* to guard'];
      return [stick ? '*A* to strike' : '*Tap* a creature or press *A* to strike', '*B* to dodge   *G* to guard'];
  }
}

export const plain = (s: string): string => s.replaceAll('*', '');

/** In landscape the touch buttons sit over the bottom-right of the picture; hints stay left of this. */
export const BUTTONS_LEFT = 216;

/** Where the hint panel goes. Pure, so it can be tested for overlaps. */
export function hintBox(width: (s: string) => number, lines: readonly string[], lineHeight: number, opts: { overButtons: boolean; atTop: boolean; hud: boolean }): { x: number; y: number; w: number; h: number } {
  const w = Math.max(...lines.map((l) => width(plain(l)))) + 16;
  const h = lines.length * lineHeight + 7;
  let x = Math.round((SCREEN_W - w) / 2);
  if (opts.overButtons) x = Math.max(4, Math.min(x, BUTTONS_LEFT - w));
  // Under the hero panel and toasts when there is a HUD, under the place name when there is not.
  const y = opts.atTop ? (opts.hud ? 72 : 26) : SCREEN_H - h - 8;
  return { x, y, w, h };
}

export function drawHint(g: Gfx, lines: readonly string[], opts: { overButtons: boolean; atTop: boolean; hud: boolean; alpha: number }): void {
  const b = hintBox((s) => g.font.width(s), lines, g.font.lineHeight, opts);
  const prev = g.ctx.globalAlpha;
  g.ctx.globalAlpha = opts.alpha;
  g.panel(b.x, b.y, b.w, b.h, '#241a35', '#8a78a8');
  lines.forEach((l, i) => {
    let x = Math.round(b.x + (b.w - g.font.width(plain(l))) / 2);
    l.split('*').forEach((part, k) => {
      if (!part) return;
      g.text(part, x, b.y + 4 + i * g.font.lineHeight, k % 2 ? '#ffd45c' : '#f4eef8');
      x += g.font.width(part);
    });
  });
  g.ctx.globalAlpha = prev;
}
