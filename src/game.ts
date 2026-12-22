import { FixedStep } from './core/loop';
import { Font } from './render/font';
import { Gfx } from './render/gfx';
import { Screen } from './render/screen';
import { CrtFilter } from './render/crt';
import { InputManager } from './input/manager';
import { attachKeyboard } from './input/keyboard';
import { attachTouch, type TouchHandle } from './input/touch';
import type { TouchWorld } from './input/touchmodel';
import { GamepadPoller } from './input/gamepad';
import { loadBindings, type KeyBindings } from './input/bindings';
import { SceneStack, type Scene } from './scenes/scene';
import { MemoryKV, SaveStore } from './save/store';
import { AudioEngine } from './audio/engine';
import { loadSettings, saveSettings, type Settings } from './core/settings';
import { emptyFrame, type InputFrame } from './input/actions';
import type { Device } from './ui/device';
import { makeTurnMessage } from './ui/turn';
import { Recorder, unpackFrame, type Recording } from './dev/replay';

/**
 * Owns the canvas, input, scene stack and the fixed-step loop. Everything the
 * scenes need at runtime hangs off this object.
 */
export class Game {
  readonly screen: Screen;
  readonly crt: CrtFilter;
  readonly font = new Font();
  readonly gfx: Gfx;
  readonly input = new InputManager();
  readonly scenes: SceneStack;
  readonly touch: TouchHandle;
  readonly pad: GamepadPoller;
  /** Set by the world scene so touch taps can find people and enemies. Null elsewhere. */
  touchWorld: TouchWorld | null = null;
  /**
   * What the player is holding: whichever of keyboard, touch or gamepad was used last. Drives the
   * wording of hints, and aim assist for touch. Before anything is used, it is a guess from the screen.
   */
  device: Device = 'keys';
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
    this.crt = new CrtFilter(overlayRoot);
    this.screen.onResize = (l) => {
      this.crt.resize(l.backingW, l.backingH, l.cssW, l.cssH);
      this.touch?.relayout();
    };
    this.crt.resize(this.screen.layout.backingW, this.screen.layout.backingH, this.screen.layout.cssW, this.screen.layout.cssH);
    this.gfx = new Gfx(this.screen.ctx, this.font);
    this.scenes = new SceneStack(this);
    const kv = safeStorage();
    this.kv = kv;
    this.settings = loadSettings(kv);
    this.audio = new AudioEngine(this.settings);
    this.crt.enable(this.settings.display === 'crt');
    this.bindings = loadBindings(kv);
    // If the browser will not store anything (some private modes), play on in memory and say so.
    this.saves = kv ? new SaveStore(kv) : new SaveStore(new MemoryKV(), 'cz.save', false);
    this.fixed = new FixedStep(() => this.step());
    attachKeyboard(window, this.input, () => this.bindings);
    // Browsers keep sound off until the first real tap or key press. A finger only counts once it
    // lifts, so the "up" events matter: without them a phone can stay silent.
    const unlock = (): void => this.audio.unlock();
    for (const ev of ['keydown', 'pointerdown', 'pointerup', 'touchend', 'click'] as const) window.addEventListener(ev, unlock, { passive: true, capture: true });
    this.touch = attachTouch(overlayRoot, this.input, {
      steer: () => this.settings.touchSteer,
      toGame: (cx, cy) => this.screen.toGame(cx, cy),
      onTap: (x, y) => this.tap(x, y),
      world: () => this.touchWorld,
      canvasRect: () => {
        const r = this.screen.canvas.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height };
      },
      onUse: () => this.setDevice('touch'),
      above: makeTurnMessage(this.font),
    });
    if (this.touch.visible) this.device = 'touch';
    this.pad = new GamepadPoller(this.input, undefined, () => this.setDevice('pad'));
    this.debug = new URLSearchParams(location.search).has('debug');
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Backquote') this.debug = !this.debug;
      this.setDevice('keys');
    });
    document.addEventListener('visibilitychange', () => {
      this.audio.setHidden(document.hidden);
      if (document.hidden) {
        this.input.releaseAll();
        this.scenes.hide();
      } else {
        this.fixed.reset();
        this.lastTime = 0;
      }
    });
    window.addEventListener('pagehide', () => this.scenes.hide());
  }

  /** The player just used this device. Touch gets aim assist. */
  private setDevice(device: Device): void {
    this.device = device;
    this.input.setAssist(device === 'touch' && this.settings.aimAssist);
  }

  /** A quick tap while a menu, title or ending is up. */
  private tap(x: number, y: number): void {
    const top = this.scenes.top;
    if (top?.onTap) top.onTap(this, x, y);
    else this.input.pulse('confirm');
  }

  /** Persist the options and apply them right away. */
  applySettings(): void {
    saveSettings(this.kv, this.settings);
    this.audio.applyVolumes();
    this.input.setAssist(this.device === 'touch' && this.settings.aimAssist);
    this.crt.enable(this.settings.display === 'crt');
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

  /** Drive the simulation from recorded frames until they run out, then call `done`. Real input is ignored meanwhile. */
  playFrames(frames: Recording['frames'], done: () => void = () => {}): void {
    this.input.releaseAll();
    this.feed = { frames, i: 0, done };
  }

  /** How far the picture being drawn is from the previous simulation step (0) to the latest (1). */
  get between(): number {
    return this.fixed.between;
  }

  get replaying(): boolean {
    return this.feed !== null;
  }

  private nextInput(): InputFrame {
    const feed = this.feed;
    if (!feed) {
      this.touch.update();
      this.pad.poll();
      const f = this.input.snapshot();
      this.recorder.push(f);
      return f;
    }
    const raw = feed.frames[feed.i++];
    if (raw) return unpackFrame(raw);
    // One step after the last frame, so `done` finds the world exactly as the recording left it.
    this.feed = null;
    feed.done();
    return emptyFrame();
  }

  private step(): void {
    this.frame++;
    this.scenes.update(this.nextInput());
  }

  private render(dt: number): void {
    this.scenes.render(this.gfx);
    // Scanlines are the cheap fallback, and also what you get if the CRT filter cannot run.
    const crtOn = this.crt.active;
    if (this.settings.display === 'scanlines' || (this.settings.display === 'crt' && !crtOn)) for (let y = 1; y < 180; y += 2) this.gfx.overlayRect(0, y, 320, 1, '#000000', 0.16);
    if (this.debug) this.drawDebug(dt);
    this.screen.present();
    if (crtOn) this.crt.draw(this.screen.back, this.screen.layout.scale);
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
