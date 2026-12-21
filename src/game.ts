import { FixedStep } from './core/loop';
import { Font } from './render/font';
import { Gfx } from './render/gfx';
import { Screen } from './render/screen';
import { InputManager } from './input/manager';
import { attachKeyboard } from './input/keyboard';
import { attachTouch, type TouchHandle } from './input/touch';
import { loadBindings, type KeyBindings } from './input/bindings';
import { SceneStack, type Scene } from './scenes/scene';
import { MemoryKV, SaveStore } from './save/store';

/**
 * Owns the canvas, input, scene stack and the fixed-step loop. Everything the
 * scenes need at runtime hangs off this object.
 */
export class Game {
  readonly screen: Screen;
  readonly font = new Font();
  readonly gfx: Gfx;
  readonly input = new InputManager();
  readonly scenes: SceneStack;
  readonly touch: TouchHandle;
  readonly saves: SaveStore;
  bindings: KeyBindings;
  /** Simulation steps since boot. */
  frame = 0;
  debug = false;

  private readonly fixed: FixedStep;
  private lastTime = 0;
  private fpsAcc = 0;
  private fpsFrames = 0;
  private fps = 0;
  private running = false;

  constructor(canvas: HTMLCanvasElement, overlayRoot: HTMLElement) {
    this.screen = new Screen(canvas);
    this.gfx = new Gfx(this.screen.ctx, this.font);
    this.scenes = new SceneStack(this);
    const kv = safeStorage();
    this.bindings = loadBindings(kv);
    // If the browser will not store anything (some private modes), play on in memory and say so.
    this.saves = kv ? new SaveStore(kv) : new SaveStore(new MemoryKV(), 'cz.save', false);
    this.fixed = new FixedStep(() => this.step());
    attachKeyboard(window, this.input, () => this.bindings);
    this.touch = attachTouch(overlayRoot, this.input);
    this.debug = new URLSearchParams(location.search).has('debug');
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Backquote') this.debug = !this.debug;
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.input.releaseAll();
      } else {
        this.fixed.reset();
        this.lastTime = 0;
      }
    });
  }

  start(first: Scene): void {
    this.scenes.replace(first);
    this.running = true;
    const tick = (now: number): void => {
      if (!this.running) return;
      const dt = this.lastTime === 0 ? 0 : (now - this.lastTime) / 1000;
      this.lastTime = now;
      this.fixed.advance(dt);
      this.render(dt);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  stop(): void {
    this.running = false;
  }

  private step(): void {
    this.frame++;
    this.scenes.update(this.input.snapshot());
  }

  private render(dt: number): void {
    this.scenes.render(this.gfx);
    if (this.debug) this.drawDebug(dt);
    this.screen.present();
  }

  private drawDebug(dt: number): void {
    this.fpsAcc += dt;
    this.fpsFrames++;
    if (this.fpsAcc >= 0.5) {
      this.fps = Math.round(this.fpsFrames / this.fpsAcc);
      this.fpsAcc = 0;
      this.fpsFrames = 0;
    }
    const l = this.screen.layout;
    this.gfx.text(`${this.fps} fps  x${l.scale.toFixed(2)}  f${this.frame}`, 2, 2, '#ffd45c');
  }
}

function safeStorage(): Storage | undefined {
  try {
    const s = window.localStorage;
    // Some browsers hand back a storage object that throws on write. Probe it.
    s.setItem('cz.probe', '1');
    s.removeItem('cz.probe');
    return s;
  } catch {
    return undefined; // private mode or blocked
  }
}
