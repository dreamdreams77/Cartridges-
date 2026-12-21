import { Rng } from '../core/rng';
import type { InputFrame } from '../input/actions';
import type { WorldSave } from '../save/store';
import { World } from '../world/world';
import type { WorldContent } from '../world/types';

/**
 * Input recordings. The simulation is deterministic (seeded RNG, fixed step, no
 * DOM), so a saved start state plus the inputs is enough to play the same thing
 * again and get exactly the same result. Used by the developer console and the
 * determinism tests.
 */
export interface Recording {
  format: 'cz-replay-1';
  /** Where it started: a normal save snapshot. */
  start: WorldSave;
  /** One entry per simulation step: held, pressed, released, move x, move y, and 1 if touch assist was on. */
  frames: Array<[number, number, number, number, number, number?]>;
  /** Fingerprint of the world after the last frame, from `stateHash`. */
  hash?: string;
}

export function packFrame(f: InputFrame): Recording['frames'][number] {
  return f.assist ? [f.held, f.pressed, f.released, f.move.x, f.move.y, 1] : [f.held, f.pressed, f.released, f.move.x, f.move.y];
}

export function unpackFrame(p: Recording['frames'][number]): InputFrame {
  const f: InputFrame = { held: p[0], pressed: p[1], released: p[2], move: { x: p[3], y: p[4] } };
  if (p[5] === 1) f.assist = true;
  return f;
}

/** 32-bit FNV-1a, as eight hex digits. Plenty to tell two simulations apart. */
export function fnv1a(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** A fingerprint of everything that can differ between two runs of the simulation. */
export function stateHash(w: World): string {
  const c = w.combat;
  const state = {
    tick: w.tick,
    map: w.mapDef.id,
    mode: w.state,
    player: [w.player.x, w.player.y, w.player.facing],
    rng: w.rng.getState(),
    flags: [...w.flags].sort(),
    counters: w.counters,
    party: w.party.toSave(),
    meter: c.meter,
    fight: [c.fight.state, c.fight.comboStep],
    enemies: c.enemies.map((e) => [e.id, e.x, e.y, e.hp, e.state, e.phase, e.dead]),
    projectiles: c.projectiles.length,
    pickups: c.pickups.length,
    npcs: w.npcs.map((n) => [n.id, n.x, n.y]),
    dialogue: w.dialogue ? [w.dialogue.def.id, w.dialogue.index] : null,
  };
  return fnv1a(JSON.stringify(state));
}

/** Build a world exactly as a save describes it. */
export function worldFromSave(content: WorldContent, save: WorldSave): World {
  const w = new World(content, new Rng(1));
  w.restore(save);
  return w;
}

/** Play a recording headless and return the final fingerprint. */
export function simulate(content: WorldContent, rec: Recording): { world: World; hash: string } {
  const w = worldFromSave(content, rec.start);
  for (const f of rec.frames) w.update(unpackFrame(f));
  return { world: w, hash: stateHash(w) };
}

/** Records the inputs fed to a world. */
export class Recorder {
  private rec: Recording | null = null;

  get active(): boolean {
    return this.rec !== null;
  }

  get length(): number {
    return this.rec?.frames.length ?? 0;
  }

  start(w: World): void {
    this.rec = { format: 'cz-replay-1', start: w.snapshot(), frames: [] };
  }

  push(f: InputFrame): void {
    this.rec?.frames.push(packFrame(f));
  }

  stop(): Recording | null {
    const r = this.rec;
    this.rec = null;
    return r;
  }
}
