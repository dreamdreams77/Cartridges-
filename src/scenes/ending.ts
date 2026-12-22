import { SCREEN_H, SCREEN_W } from '../core/types';
import { cartridge } from '../art/title';
import { MASTER } from '../art/legend';
import { isHeld, isPressed, type InputFrame } from '../input/actions';
import { GIFT, dedicationLines } from '../content/gift';
import { toDrawable, type Drawable, type Gfx } from '../render/gfx';
import { parsePixels } from '../render/pixels';
import type { Game } from '../game';
import { BUTTONS, pressTo } from '../ui/device';
import type { Scene } from './scene';

export interface Card {
  big?: string;
  sub?: string;
  lines?: string[];
  color?: string;
}

const FADE = 36;
const HOLD = 230;

const star = (i: number, k: number): number => ((Math.imul(i + 1, 2654435761) >>> (k * 5)) & 1023) / 1023;

/** The cards before the credits. With no dedication there is no card for one, not a blank screen. */
export function endingCards(dedication: readonly string[] = dedicationLines()): Card[] {
  return [
    { big: 'CHAPTER ONE', sub: 'THE GREEN MEMORY', lines: ['Complete'], color: '#ffd45c' },
    ...(dedication.length > 0 ? [{ lines: [...dedication], color: '#f4eef8' }] : []),
    { lines: ['Somewhere past the Clockwork,', 'the rest of the story is waiting.', '', 'To be continued...', '', GIFT.nextChapter], color: '#cfc4de' },
  ];
}

/**
 * The end of the chapter: a title card, the dedication if there is one, a promise of more,
 * then the credits. Any press of confirm moves things along. It sits on top
 * of the world and hands control back when it is done, so you can keep playing.
 */
export class EndingScene implements Scene {
  readonly transparent = true;
  private t = 0;
  private cardIndex = 0;
  private cardT = 0;
  private phase: 'in' | 'cards' | 'credits' | 'thanks' = 'in';
  private scroll = 0;
  private cart: Drawable | null = null;
  private readonly cards = endingCards();

  constructor(private readonly opts: { replay?: boolean } = {}) {}

  enter(game: Game): void {
    this.cart = toDrawable(parsePixels(cartridge(), MASTER, 'cartridge'));
    game.touch.setLayout('basic');
    game.audio.music('ending');
  }

  private get creditLines(): Array<{ text: string; heading: boolean }> {
    const out: Array<{ text: string; heading: boolean }> = [];
    for (const block of GIFT.credits) {
      out.push({ text: block.heading, heading: true });
      for (const l of block.lines) out.push({ text: l, heading: false });
      out.push({ text: '', heading: false });
    }
    return out;
  }

  private get creditsHeight(): number {
    return this.creditLines.length * 12;
  }

  update(game: Game, input: InputFrame): void {
    this.t++;
    const confirm = isPressed(input, 'confirm') || isPressed(input, 'attack');
    switch (this.phase) {
      case 'in':
        if (this.t > 70) this.phase = 'cards';
        break;
      case 'cards': {
        this.cardT++;
        const done = this.cardT > FADE * 2 + HOLD;
        if ((confirm && this.cardT > 40) || done) {
          this.cardT = 0;
          this.cardIndex++;
          if (this.cardIndex >= this.cards.length) {
            this.phase = 'credits';
            this.scroll = 0;
          }
        }
        break;
      }
      case 'credits':
        this.scroll += isHeld(input, 'confirm') || isHeld(input, 'attack') ? 1.8 : 0.45;
        if (this.scroll > this.creditsHeight + SCREEN_H) {
          this.phase = 'thanks';
          this.cardT = 0;
        }
        if (isPressed(input, 'cancel')) this.phase = 'thanks';
        break;
      case 'thanks':
        this.cardT++;
        if (confirm && this.cardT > 50) game.scenes.pop();
        break;
    }
  }

  private drawStars(g: Gfx, alpha: number): void {
    for (let i = 0; i < 60; i++) {
      const x = Math.floor(star(i, 0) * SCREEN_W);
      const y = (Math.floor(star(i, 1) * SCREEN_H) + Math.floor(this.t / (8 + (i % 4) * 5))) % SCREEN_H;
      const tw = (this.t + i * 13) % 110 < 6;
      g.overlayRect(x, y, 1, 1, tw ? '#f4eef8' : i % 4 === 0 ? '#ffd45c' : '#8a78a8', alpha);
    }
  }

  render(game: Game, g: Gfx): void {
    const bg = this.phase === 'in' ? Math.min(1, this.t / 60) : 1;
    g.overlayRect(0, 0, SCREEN_W, SCREEN_H, '#0c0814', bg);
    if (this.phase === 'in') return;
    this.drawStars(g, 0.9);

    if (this.phase === 'cards') {
      const card = this.cards[this.cardIndex];
      if (!card) return;
      const a = this.cardT < FADE ? this.cardT / FADE : this.cardT > FADE + HOLD ? Math.max(0, 1 - (this.cardT - FADE - HOLD) / FADE) : 1;
      this.drawCard(g, card, a);
      if (this.cardT > 70 && (this.t >> 5) % 2 === 0) g.textCentered(BUTTONS[game.device].confirm, SCREEN_W / 2, SCREEN_H - 14, '#58467a');
    } else if (this.phase === 'credits') {
      const lines = this.creditLines;
      lines.forEach((l, i) => {
        const y = SCREEN_H + 4 + i * 12 - this.scroll;
        if (y < -12 || y > SCREEN_H) return;
        const edge = Math.min(1, Math.max(0, Math.min(y, SCREEN_H - 12 - y) / 18 + 0.2));
        g.textCentered(l.text, SCREEN_W / 2, Math.round(y), l.heading ? '#ffd45c' : '#cfc4de', edge < 0.99 ? undefined : '#15101f');
      });
    } else {
      if (this.cart) g.blit(this.cart, SCREEN_W / 2 - 16, 40 + Math.round(Math.sin(this.t / 24) * 2));
      g.textScaledCentered('THANK YOU', SCREEN_W / 2, 84, 2, '#ffd45c');
      g.textCentered('for playing.', SCREEN_W / 2, 106, '#cfc4de');
      g.textCentered(pressTo(game.device, this.opts.replay ? 'go back' : 'keep exploring'), SCREEN_W / 2, SCREEN_H - 24, (this.t >> 5) % 2 === 0 ? '#f4eef8' : '#8a78a8');
    }
  }

  private drawCard(g: Gfx, card: Card, a: number): void {
    const lines = card.lines ?? [];
    const bigH = card.big ? 36 : 0;
    const total = bigH + lines.length * 12;
    let y = Math.round((SCREEN_H - total) / 2);
    const veil = (c: string): string => c; // text is opaque; fade is done by overlaying the background
    if (card.big) {
      g.textScaledCentered(veil(card.big), SCREEN_W / 2, y, 2, card.color ?? '#f4eef8');
      if (card.sub) g.textCentered(card.sub, SCREEN_W / 2, y + 22, '#5fd4d0');
      y += bigH;
    }
    for (const l of lines) {
      g.textCentered(l, SCREEN_W / 2, y, card.color ?? '#f4eef8');
      y += 12;
    }
    // Fade by laying the background back over the text.
    if (a < 1) g.overlayRect(0, 0, SCREEN_W, SCREEN_H, '#0c0814', 1 - a);
  }
}
