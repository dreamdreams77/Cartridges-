import { SCREEN_H, SCREEN_W } from '../core/types';
import { isPressed, type InputFrame } from '../input/actions';
import type { Gfx } from '../render/gfx';
import type { Game } from '../game';
import type { Scene } from './scene';

/** First scene: proves the loop, scaler, font and input are alive. Replaced by the title scene. */
export class BootScene implements Scene {
  private t = 0;
  private pressed = '';

  update(_game: Game, input: InputFrame): void {
    this.t++;
    if (isPressed(input, 'confirm')) this.pressed = 'confirm';
    if (isPressed(input, 'attack')) this.pressed = 'attack';
    if (isPressed(input, 'menu')) this.pressed = 'menu';
  }

  render(_game: Game, g: Gfx): void {
    g.clear('#15101f');
    // A slow scan of stars to show the loop is running smoothly.
    for (let i = 0; i < 40; i++) {
      const x = (i * 97 + (this.t >> 2)) % SCREEN_W;
      const y = (i * 53) % SCREEN_H;
      g.rect(x, y, 1, 1, i % 5 === 0 ? '#ffd45c' : '#58467a');
    }
    g.textCentered('CARTRIDGE ZERO', SCREEN_W / 2, 60, '#ffd45c');
    g.textCentered('The Lost Game That Never Existed', SCREEN_W / 2, 76, '#cfc4de');
    if ((this.t >> 5) % 2 === 0) g.textCentered('Press Z, Enter or tap A', SCREEN_W / 2, 120, '#f4eef8');
    if (this.pressed) g.textCentered(`input: ${this.pressed}`, SCREEN_W / 2, 140, '#5fd4d0');
  }
}
