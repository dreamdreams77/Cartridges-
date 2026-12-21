import type { Action } from './actions';
import type { InputManager } from './manager';
import { stickVector } from './stick';

/** The parts of a browser Gamepad we use, so the mapping can be tested without a browser. */
export interface PadState {
  buttons: ReadonlyArray<{ pressed: boolean; value?: number }>;
  axes: ReadonlyArray<number>;
}

/**
 * Standard-layout mapping (what browsers report for Xbox, PlayStation and
 * Switch pads). Face buttons mirror the on-screen touch buttons: A confirms and
 * attacks, B cancels and dodges, so a pad feels the same as a phone.
 */
export const PAD_BUTTONS: Readonly<Record<number, readonly Action[]>> = {
  0: ['confirm', 'attack'], // A / cross
  1: ['cancel', 'dodge'], // B / circle
  2: ['guard'], // X / square
  3: ['chip'], // Y / triangle
  4: ['prev'], // left bumper
  5: ['next'], // right bumper
  6: ['special'], // left trigger
  7: ['special'], // right trigger
  9: ['menu'], // start
  12: ['up'],
  13: ['down'],
  14: ['left'],
  15: ['right'],
};

export interface PadReading {
  held: ReadonlySet<Action>;
  /** Left stick after the dead zone, each axis in [-1, 1]. */
  stick: { x: number; y: number };
}

const isDown = (b: PadState['buttons'][number] | undefined): boolean => !!b && (b.pressed || (b.value ?? 0) > 0.6);

export function readPad(pad: PadState, deadzone = 0.22): PadReading {
  const held = new Set<Action>();
  pad.buttons.forEach((b, i) => {
    if (!isDown(b)) return;
    for (const a of PAD_BUTTONS[i] ?? []) held.add(a);
  });
  const ax = Number.isFinite(pad.axes[0]) ? (pad.axes[0] as number) : 0;
  const ay = Number.isFinite(pad.axes[1]) ? (pad.axes[1] as number) : 0;
  return { held, stick: stickVector(ax, ay, 1, deadzone) };
}

/** Polls the first connected pad each simulation step and feeds the input manager. */
export class GamepadPoller {
  private held = new Set<Action>();
  private stickActive = false;
  connected = false;

  constructor(
    private readonly input: InputManager,
    private readonly read: () => ReadonlyArray<PadState | null | undefined> = () => (typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : []),
    /** Called when a button or the stick is used, so the game can switch off touch-only assists. */
    private readonly onUse?: () => void,
  ) {}

  poll(): void {
    const pad = this.read().find((p): p is PadState => !!p);
    this.connected = !!pad;
    const now = pad ? readPad(pad) : { held: new Set<Action>(), stick: { x: 0, y: 0 } };
    for (const a of now.held) if (!this.held.has(a)) this.input.press(a);
    for (const a of this.held) if (!now.held.has(a)) this.input.release(a);
    this.held = new Set(now.held);
    if (now.held.size > 0 || now.stick.x !== 0 || now.stick.y !== 0) this.onUse?.();
    // Only touch the stick while the pad is using it, so a phone's on-screen stick keeps working.
    const moving = now.stick.x !== 0 || now.stick.y !== 0;
    if (moving || this.stickActive) this.input.setStick(now.stick.x, now.stick.y);
    this.stickActive = moving;
  }
}
