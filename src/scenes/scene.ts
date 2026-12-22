import type { InputFrame } from '../input/actions';
import type { Gfx } from '../render/gfx';
import type { Game } from '../game';

export interface Scene {
  /** If true, the scene below is drawn first (menus over the world). */
  readonly transparent?: boolean;
  enter?(game: Game): void;
  exit?(game: Game): void;
  /** Called once per fixed simulation step, only for the top scene. */
  update(game: Game, input: InputFrame): void;
  render(game: Game, g: Gfx): void;
  /** A quick finger tap, in game pixels (0..320, 0..180). Scenes without this treat a tap as confirm. */
  onTap?(game: Game, x: number, y: number): void;
  /** The page is being hidden or closed, and may never come back. Called for every scene in the stack. */
  onHide?(game: Game): void;
}

export class SceneStack {
  private stack: Scene[] = [];

  constructor(private readonly game: Game) {}

  get top(): Scene | undefined {
    return this.stack[this.stack.length - 1];
  }

  get size(): number {
    return this.stack.length;
  }

  /** The topmost scene of a given kind, wherever it sits in the stack. */
  find<T extends Scene>(kind: abstract new (...args: never[]) => T): T | undefined {
    for (let i = this.stack.length - 1; i >= 0; i--) if (this.stack[i] instanceof kind) return this.stack[i] as T;
    return undefined;
  }

  push(s: Scene): void {
    this.stack.push(s);
    s.enter?.(this.game);
  }

  pop(): Scene | undefined {
    const s = this.stack.pop();
    s?.exit?.(this.game);
    return s;
  }

  replace(s: Scene): void {
    while (this.stack.length) this.pop();
    this.push(s);
  }

  hide(): void {
    for (const s of this.stack) s.onHide?.(this.game);
  }

  update(input: InputFrame): void {
    this.top?.update(this.game, input);
  }

  render(g: Gfx): void {
    // Draw from the lowest scene that must be visible up to the top.
    let start = this.stack.length - 1;
    while (start > 0 && this.stack[start]?.transparent) start--;
    for (let i = Math.max(0, start); i < this.stack.length; i++) (this.stack[i] as Scene).render(this.game, g);
  }
}
