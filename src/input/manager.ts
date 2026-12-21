import { type Action, type InputFrame, bitOf, moveFromMask } from './actions';

/**
 * Collects raw presses from any device and turns them into one InputFrame per
 * simulation step. Pure logic, no DOM, so it is unit tested.
 */
export class InputManager {
  private held = 0;
  private prevHeld = 0;
  /** Presses that happened since the last snapshot, even if already released. */
  private tapped = 0;
  private stick = { x: 0, y: 0 };
  private assist = false;

  press(a: Action): void {
    const b = bitOf(a);
    if ((this.held & b) === 0) this.tapped |= b;
    this.held |= b;
  }

  release(a: Action): void {
    this.held &= ~bitOf(a);
  }

  releaseAll(): void {
    this.held = 0;
    this.stick = { x: 0, y: 0 };
  }

  /** Touch aim assist on or off. Not cleared by releaseAll: it is a setting, not a held button. */
  setAssist(on: boolean): void {
    this.assist = on;
  }

  /** A press that is released again at once, for taps. Still counts as one press for a step. */
  pulse(a: Action): void {
    this.press(a);
    this.release(a);
  }

  /** Analog movement, each axis in [-1, 1]. Pass 0,0 to clear. */
  setStick(x: number, y: number): void {
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    this.stick = { x, y };
  }

  private stickBits(): number {
    const { x, y } = this.stick;
    let b = 0;
    if (x > 0.55) b |= bitOf('right');
    if (x < -0.55) b |= bitOf('left');
    if (y > 0.55) b |= bitOf('down');
    if (y < -0.55) b |= bitOf('up');
    return b;
  }

  /** Take the input for one simulation step. Call exactly once per step. */
  snapshot(): InputFrame {
    // A pushed touch stick also counts as direction buttons, so menus can step through
    // items with it the same way they do with arrow keys.
    const held = this.held | this.stickBits();
    const pressed = (held & ~this.prevHeld) | this.tapped;
    const released = ~held & this.prevHeld;
    this.prevHeld = held;
    this.tapped = 0;
    const keyMove = moveFromMask(held);
    const stickLen = Math.hypot(this.stick.x, this.stick.y);
    const move = stickLen > 0 ? { x: this.stick.x, y: this.stick.y } : keyMove;
    return this.assist ? { move, held, pressed, released, assist: true } : { move, held, pressed, released };
  }
}
