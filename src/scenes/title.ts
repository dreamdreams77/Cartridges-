import { SCREEN_H, SCREEN_W } from '../core/types';
import { WORLD_CONTENT } from '../content';
import { cartridge } from '../art/title';
import { MASTER } from '../art/legend';
import { isPressed, type InputFrame } from '../input/actions';
import { toDrawable, type Drawable, type Gfx } from '../render/gfx';
import { parsePixels } from '../render/pixels';
import { formatPlayTime, type ReadResult } from '../save/store';
import type { Game } from '../game';
import type { Scene } from './scene';
import { WorldScene } from './world';

type Mode = 'menu' | 'confirmNew';

const SLOT = 0;

const star = (i: number, k: number): number => ((Math.imul(i + 1, 2654435761) >>> (k * 5)) & 1023) / 1023;

export class TitleScene implements Scene {
  private t = 0;
  private cart: Drawable | null = null;
  private index = 0;
  private mode: Mode = 'menu';
  private save: ReadResult = { kind: 'empty' };
  private notice = '';

  enter(game: Game): void {
    this.cart = toDrawable(parsePixels(cartridge(), MASTER, 'cartridge'));
    this.refresh(game);
    game.touch.setLayout('basic');
    game.audio.music('title');
  }

  /** Tapping an entry picks it and does it. Taps elsewhere do nothing, so nothing starts by accident. */
  onTap(game: Game, x: number, y: number): void {
    const top = 118;
    const i = Math.floor((y - top + 3) / 14);
    if (i < 0 || i >= this.items.length || Math.abs(x - SCREEN_W / 2) > 90) return;
    if (i * 14 + top - 3 > y || y > i * 14 + top + 11) return;
    this.index = i;
    game.input.pulse('confirm');
  }

  private refresh(game: Game): void {
    this.save = game.saves.read(SLOT);
    if (this.save.kind === 'corrupt') this.notice = 'Your save could not be read. Starting fresh will replace it.';
    else if (this.save.kind === 'ok' && this.save.recovered) this.notice = 'Your latest save was damaged, so an earlier one was restored.';
    else if (!game.saves.persistent) this.notice = 'This browser is not keeping saves. Progress will be lost when you close the page.';
  }

  private get items(): string[] {
    if (this.mode === 'confirmNew') return ['YES, START OVER', 'NO, GO BACK'];
    return this.save.kind === 'ok' ? ['CONTINUE', 'NEW GAME'] : ['NEW GAME'];
  }

  update(game: Game, input: InputFrame): void {
    this.t++;
    const n = this.items.length;
    if (isPressed(input, 'down')) {
      this.index = (this.index + 1) % n;
      game.audio.sfx('move');
    }
    if (isPressed(input, 'up')) {
      this.index = (this.index + n - 1) % n;
      game.audio.sfx('move');
    }
    if (this.mode === 'confirmNew' && isPressed(input, 'cancel')) {
      this.mode = 'menu';
      this.index = 1;
      return;
    }
    if (!isPressed(input, 'confirm')) return;
    game.audio.sfx('confirm');

    const choice = this.items[this.index];
    if (this.mode === 'confirmNew') {
      if (choice === 'YES, START OVER') this.startNew(game);
      else {
        this.mode = 'menu';
        this.index = 1;
      }
    } else if (choice === 'CONTINUE' && this.save.kind === 'ok') {
      game.scenes.replace(new WorldScene({ save: this.save.data }));
    } else if (choice === 'NEW GAME') {
      if (this.save.kind === 'ok') {
        this.mode = 'confirmNew';
        this.index = 1;
      } else this.startNew(game);
    }
  }

  private startNew(game: Game): void {
    game.saves.delete(SLOT);
    game.scenes.replace(new WorldScene());
  }

  /** Continue Town at night: dark roofs and a few lit windows, as if seen from the forest. */
  private drawSkyline(g: Gfx, t: number): void {
    let x = -4;
    let i = 0;
    while (x < SCREEN_W) {
      const w = 14 + Math.floor(star(i, 2) * 14);
      const h = 14 + Math.floor(star(i, 3) * 22);
      const top = SCREEN_H - h;
      g.rect(x, top + 5, w, h, '#15101f');
      // Pitched roof
      for (let r = 0; r < 5; r++) g.rect(x + r, top + 5 - r, w - r * 2, 1, '#15101f');
      // Windows, some of them flickering
      for (let wx = x + 3; wx < x + w - 3; wx += 5) {
        for (let wy = top + 10; wy < SCREEN_H - 4; wy += 7) {
          const lit = star(i * 31 + wx + wy, 4) > 0.45 && !((t + wx * 7 + wy) % 190 < 4);
          if (lit) g.rect(wx, wy, 2, 3, '#ffd45c');
        }
      }
      x += w + 1 + Math.floor(star(i, 4) * 3);
      i++;
    }
  }

  render(_game: Game, g: Gfx): void {
    const t = this.t;
    g.clear('#15101f');
    // Night sky in soft bands, lighter toward the horizon, then twinkling stars.
    const bands = ['#1b1430', '#241a35', '#2a2145', '#3a2d52', '#58467a'];
    for (let i = 0; i < bands.length; i++) g.rect(0, Math.round(SCREEN_H * (0.5 + i * 0.1)), SCREEN_W, SCREEN_H, bands[i] as string);
    for (let i = 0; i < 70; i++) {
      const x = Math.floor(star(i, 0) * SCREEN_W);
      const y = Math.floor(star(i, 1) * SCREEN_H * 0.8);
      const tw = (t + i * 13) % 120 < 6;
      g.rect(x, y, 1, 1, tw ? '#f4eef8' : i % 4 === 0 ? '#ffd45c' : '#58467a');
    }

    this.drawSkyline(g, t);

    // The cartridge, floating.
    const bob = Math.round(Math.sin(t / 26) * 2);
    if (this.cart) g.blit(this.cart, SCREEN_W / 2 - 16, 8 + bob);
    // Glow under it
    g.rect(SCREEN_W / 2 - 14, 52, 28, 1, '#3a2d52');
    g.rect(SCREEN_W / 2 - 8, 54 + (bob > 0 ? 0 : 1), 16, 1, '#2a2145');

    g.textScaledCentered('CARTRIDGE ZERO', SCREEN_W / 2, 62, 3, '#ffd45c');
    g.textCentered('The Lost Game That Never Existed', SCREEN_W / 2, 96, '#cfc4de');

    // Menu
    const items = this.items;
    const top = 118;
    if (this.mode === 'confirmNew') g.textCentered('Erase your saved adventure?', SCREEN_W / 2, top - 14, '#ffd45c');
    items.forEach((label, i) => {
      const y = top + i * 14;
      const sel = i === this.index;
      g.textCentered(label, SCREEN_W / 2, y, sel ? '#f4eef8' : '#8a78a8');
      if (sel && (t >> 4) % 2 === 0) {
        const w = g.font.width(label);
        g.text('\u25B6', SCREEN_W / 2 - w / 2 - 10, y, '#ffd45c');
      }
    });
    if (this.mode === 'menu' && this.save.kind === 'ok' && this.index === 0) {
      const d = this.save.data;
      const place = WORLD_CONTENT.maps[d.world.map]?.name ?? 'Somewhere';
      g.textCentered(`${place}   ${formatPlayTime(d.playTicks)}`, SCREEN_W / 2, top + items.length * 14 + 2, '#5fd4d0');
    }
    if (this.notice) {
      const lines = g.font.wrap(this.notice, SCREEN_W - 40);
      lines.forEach((l, i) => g.textCentered(l, SCREEN_W / 2, SCREEN_H - 12 - (lines.length - i) * 11 + 11, '#e8a83a'));
    }
    g.text('v0.1', 4, SCREEN_H - 11, '#58467a');
  }
}
