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
import { AudioEngine } from './audio/engine';
import { loadSettings, saveSettings, type Settings } from './core/settings';
import { emptyFrame, type InputFrame } from './input/actions';
import { Recorder, unpackFrame, type Recording } from './dev/replay';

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
  readonly settings: Settings;
  readonly audio: AudioEngine;
  private readonly kv: Storage | undefined;
  bindings: KeyBindings;
  /** Developer console: captures the inputs the simulation sees. */
  readonly recorder = new Recorder();
  /** When set, these frames drive the simulation instead of the player (replays). */
  private feed: { frames: Recording['frames']; i: number; done: () => void } | null = null;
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
    this.kv = kv;
    this.settings = loadSettings(kv);
    this.audio = new AudioEngine(this.settings);
    this.bindings = loadBindings(kv);
    // If the browser will not store anything (some private modes), play on in memory and say so.
    this.saves = kv ? new SaveStore(kv) : new SaveStore(new MemoryKV(), 'cz.save', false);
    this.fixed = new FixedStep(() => this.step());
    attachKeyboard(window, this.input, () => this.bindings);
    // Browsers keep sound off until the first real tap or key press.
    const unlock = (): void => this.audio.unlock();
    for (const ev of ['keydown', 'pointerdown', 'touchstart'] as const) window.addEventListener(ev, unlock, { passive: true });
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

  /** Persist the options and apply them right away. */
  applySettings(): void {
    saveSettings(this.kv, this.settings);
    this.audio.applyVolumes();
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

  /** Drive the simulation from recorded frames until they run out. Real input is ignored meanwhile. */
  playFrames(frames: Recording['frames'], done: () => void = () => {}): void {
    this.input.releaseAll();
    this.feed = { frames, i: 0, done };
  }

  get replaying(): boolean {
    return this.feed !== null;
  }

  private nextInput(): InputFrame {
    const feed = this.feed;
    if (!feed) {
      const f = this.input.snapshot();
      this.recorder.push(f);
      return f;
    }
    const raw = feed.frames[feed.i++];
    if (feed.i >= feed.frames.length) {
      this.feed = null;
      feed.done();
    }
    return raw ? unpackFrame(raw) : emptyFrame();
  }

  private step(): void {
    this.frame++;
    this.scenes.update(this.nextInput());
  }

  private render(dt: number): void {
    this.scenes.render(this.gfx);
    if (this.settings.scanlines) for (let y = 1; y < 180; y += 2) this.gfx.overlayRect(0, y, 320, 1, '#000000', 0.16);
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
