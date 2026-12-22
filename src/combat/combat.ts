import { DIR_VEC, dirFromVec, rectsOverlap, type Dir, type Rect } from '../core/types';
import { EventBus } from '../core/events';
import type { Rng } from '../core/rng';
import { isHeld, isPressed, type InputFrame } from '../input/actions';
import { ENEMIES, type EnemyDef } from './enemies';
import { HEROES, type HeroDef, type MeleeStep } from './heroes';
import type { Party } from './party';
import { noStatus, type CombatEvent, type Element, type HitSpec, type Status, type Vec } from './types';

/** What combat needs from the world around it. The World implements this. */
export interface CombatHost {
  rng: Rng;
  flags: Set<string>;
  counters: Record<string, number>;
  player: { x: number; y: number; facing: Dir; moving: boolean; walkT: number };
  /** Walk the player (collision aware). Updates facing, animation and `moving`. */
  walkPlayer(mx: number, my: number, speedMul: number): void;
  /** Push the player without changing facing, for lunges, dodges and knockback. */
  shovePlayer(dx: number, dy: number): void;
  /** True if a creature's feet box at this rectangle would be inside something solid. */
  blocked(feet: Rect): boolean;
  /** Safe places have no fighting. */
  safe: boolean;
}

export interface Enemy {
  /** Unique within a combat session. */
  id: number;
  /** Stable map id for one-off creatures, saved as a flag when defeated. */
  uid?: string;
  room?: string;
  def: EnemyDef;
  x: number;
  y: number;
  facing: Dir;
  hp: number;
  maxHp: number;
  state: string;
  t: number;
  vx: number;
  vy: number;
  status: Status;
  flash: number;
  home: Vec;
  /** Free-form scratch space for each kind of AI. */
  data: Record<string, number>;
  dead: boolean;
  deathT: number;
  /** Invulnerable (boss phase changes, blinking). */
  invuln: boolean;
  /** Takes extra damage (dazed boss). */
  dazed: boolean;
  /** Hidden from view and from hits (boss blinking). */
  hidden: boolean;
  phase: number;
}

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  owner: 'player' | 'enemy';
  element: Element;
  life: number;
  pierce: number;
  hits: Set<Enemy>;
  art: 'bolt' | 'seed';
  kb: number;
  t: number;
}

export interface Hazard {
  x: number;
  y: number;
  r: number;
  /** Ticks until it goes off. */
  delay: number;
  t: number;
  damage: number;
  owner: 'player' | 'enemy';
  element: Element;
  kind: 'spike' | 'star';
  done: boolean;
}

export interface Pickup {
  x: number;
  y: number;
  kind: 'heart' | 'item';
  item?: string;
  /** A one-time drop. It waits for you, and `drop.<once>` is set when you pick it up, not when it falls. */
  once?: string;
  n: number;
  t: number;
}

export interface Fx {
  kind: 'slash' | 'spark' | 'puff' | 'num' | 'ring' | 'block' | 'overload' | 'flame' | 'star' | 'glint';
  x: number;
  y: number;
  t: number;
  life: number;
  dir?: Dir;
  step?: number;
  text?: string;
  color?: string;
  vy?: number;
  r?: number;
}

export type PState = 'free' | 'attack' | 'dodge' | 'guard' | 'special' | 'hurt' | 'down';

export interface PlayerFight {
  state: PState;
  t: number;
  step: number;
  /** Which combo step comes next if you keep swinging. */
  comboStep: number;
  comboReset: number;
  queued: boolean;
  hitDone: boolean;
  hits: Set<Enemy>;
  invuln: number;
  dodgeCd: number;
  swapCd: number;
  chipCd: number;
  chipOn: number;
  dir: Vec;
  kbLeft: number;
  guardT: number;
  guardExit: number;
  flash: number;
  secondSaveUsed: boolean;
  shotDir: Vec;
}

export const PARRY_WINDOW = 9;
export const DODGE_TICKS = 20;
export const DODGE_INVULN = 14;
export const SWAP_COOLDOWN = 30;
export const OVERCLOCK_TICKS = 360;
export const OVERCLOCK_COOLDOWN = 1500;
export const METER_MAX = 100;
const HURT_INVULN = 50;

const norm = (x: number, y: number): Vec => {
  const l = Math.hypot(x, y);
  return l < 1e-6 ? { x: 0, y: 1 } : { x: x / l, y: y / l };
};

/** The area a melee swing covers from a hero standing at `p` facing `facing`. Shared with the touch layer, which uses it to decide when a tapped enemy is close enough to swing at. */
export function meleeBox(p: { x: number; y: number }, facing: Dir, step: Pick<MeleeStep, 'reach' | 'width'>): Rect {
  const v = DIR_VEC[facing];
  const horizontal = v.x !== 0;
  const w = horizontal ? step.reach : step.width;
  const h = horizontal ? step.width : step.reach;
  const cx = p.x + v.x * (step.reach / 2 + 3);
  const cy = p.y - 9 + v.y * (step.reach / 2 + 3);
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

export function hurtbox(e: { x: number; y: number }, w: number, h: number): Rect {
  return { x: e.x - w / 2, y: e.y - h, w, h };
}

export function playerHurtbox(p: { x: number; y: number }): Rect {
  return { x: p.x - 5, y: p.y - 18, w: 10, h: 16 };
}

/** Hits that freeze the picture at least this many steps are heavy enough to shake it too. */
const HEAVY_HIT = 4;

function circleHitsRect(cx: number, cy: number, r: number, b: Rect): boolean {
  const nx = Math.max(b.x, Math.min(cx, b.x + b.w));
  const ny = Math.max(b.y, Math.min(cy, b.y + b.h));
  return (cx - nx) ** 2 + (cy - ny) ** 2 <= r * r;
}

/**
 * Real-time fighting: the active hero's moves, hit resolution, enemies,
 * projectiles and hazards. Everything is counted in simulation ticks and uses
 * the world's seeded random numbers, so a fight replays identically.
 */
/** How far touch aim assist looks for an enemy to turn toward, in pixels. */
export const ASSIST_MELEE = 40;
export const ASSIST_RANGED = 130;

export class Combat {
  readonly events = new EventBus<{ event: CombatEvent }>();
  enemies: Enemy[] = [];
  projectiles: Projectile[] = [];
  hazards: Hazard[] = [];
  pickups: Pickup[] = [];
  fx: Fx[] = [];
  meter = 0;
  /** Debug only, never saved: the party takes no damage. Set from the developer console. */
  god = false;
  /** Frames the whole simulation is frozen for after a hit, to make it feel solid. */
  hitstop = 0;
  /** Screen shake strength, decays on its own. */
  shake = 0;
  /** The arc of the swing under way. The hero steps into a swing, and the arc goes along. */
  private arc: Fx | null = null;
  tick = 0;
  /** Buttons pressed while the picture was frozen on a hit. They count on the next step that runs. */
  private latePresses = 0;
  private nextId = 1;
  readonly fight: PlayerFight = {
    state: 'free',
    t: 0,
    step: 0,
    comboStep: 0,
    comboReset: 0,
    queued: false,
    hitDone: false,
    hits: new Set(),
    invuln: 0,
    dodgeCd: 0,
    swapCd: 0,
    chipCd: 0,
    chipOn: 0,
    dir: { x: 0, y: 1 },
    kbLeft: 0,
    guardT: 0,
    guardExit: 0,
    flash: 0,
    secondSaveUsed: false,
    shotDir: { x: 0, y: 1 },
  };

  constructor(
    readonly host: CombatHost,
    readonly party: Party,
  ) {}

  emit(e: CombatEvent): void {
    this.events.emit('event', e);
  }

  get hero(): HeroDef {
    return HEROES[this.party.active];
  }

  /** The active hero's stats right now. */
  get stats() {
    return this.party.stats(this.party.active);
  }

  get target(): Vec {
    return { x: this.host.player.x, y: this.host.player.y };
  }

  get overclocked(): boolean {
    return this.fight.chipOn > 0;
  }

  get anyAlive(): boolean {
    return this.enemies.some((e) => !e.dead);
  }

  // ---------------------------------------------------------------- setup

  /** Called on every map load. Clears everything and spawns the map's creatures. */
  reset(spawns: ReadonlyArray<{ type: string; x: number; y: number; uid?: string; room?: string }>): void {
    this.enemies = [];
    this.projectiles = [];
    this.hazards = [];
    this.pickups = [];
    this.fx = [];
    this.hitstop = 0;
    this.shake = 0;
    this.latePresses = 0;
    const f = this.fight;
    f.state = this.party.hp() > 0 ? 'free' : 'down';
    f.t = 0;
    f.queued = false;
    f.invuln = 0;
    f.secondSaveUsed = false;
    f.kbLeft = 0;
    f.comboReset = 0;
    f.comboStep = 0;
    for (const s of spawns) {
      if (s.uid && this.host.flags.has(`dead.${s.uid}`)) {
        // Gone for good, but anything it left that you never picked up is still lying there.
        for (const d of ENEMIES[s.type]?.drops ?? []) if (d.once && !this.host.flags.has(`drop.${d.once}`)) this.pickups.push({ x: s.x, y: s.y, kind: 'item', item: d.item, once: d.once, n: 1, t: 0 });
        continue;
      }
      if (s.room && this.host.flags.has(`room.${s.room}.clear`)) continue;
      this.spawnEnemy(s.type, s.x, s.y, s.uid, s.room);
    }
  }

  spawnEnemy(type: string, x: number, y: number, uid?: string, room?: string): Enemy {
    const def = ENEMIES[type];
    if (!def) throw new Error(`Unknown enemy "${type}"`);
    const e: Enemy = {
      id: this.nextId++,
      uid,
      room,
      def,
      x,
      y,
      facing: 'down',
      hp: def.hp,
      maxHp: def.hp,
      state: 'idle',
      t: 0,
      vx: 0,
      vy: 0,
      status: noStatus(),
      flash: 0,
      home: { x, y },
      data: {},
      dead: false,
      deathT: 0,
      invuln: false,
      dazed: false,
      hidden: false,
      phase: 1,
    };
    def.init?.(e, this);
    this.enemies.push(e);
    return e;
  }

  // --------------------------------------------------------------- update

  /** Drop any press still waiting to happen, so it cannot turn into a swing after a conversation. */
  forgetPresses(): void {
    this.fight.queued = false;
    this.latePresses = 0;
  }

  update(input: InputFrame): void {
    if (this.hitstop > 0) {
      this.hitstop--;
      this.latePresses |= input.pressed;
      this.updateFx();
      return;
    }
    if (this.latePresses) {
      input = { ...input, pressed: input.pressed | this.latePresses };
      this.latePresses = 0;
    }
    this.tick++;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - 0.35);
    this.updatePlayer(input);
    this.updateEnemies();
    this.updateProjectiles();
    this.updateHazards();
    this.updatePickups();
    this.updateFx();
  }

  // --------------------------------------------------------------- player

  /**
   * Touch aim assist. Only when the frame says so and no direction is held: the direction to the
   * nearest live enemy within `radius`, else null. Reads state, changes nothing.
   */
  private assistAim(input: InputFrame | null, radius: number): Vec | null {
    if (!input?.assist || input.move.x !== 0 || input.move.y !== 0) return null;
    const p = this.host.player;
    let best: Enemy | null = null;
    let bd = radius;
    for (const e of this.enemies) {
      if (e.dead || e.hidden) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best ? norm(best.x - p.x, best.y - p.y) : null;
  }

  private startMelee(step: number, input: InputFrame | null): void {
    const f = this.fight;
    const p = this.host.player;
    f.state = 'attack';
    f.t = 0;
    f.step = step;
    f.queued = false;
    f.hitDone = false;
    f.hits.clear();
    if (input && (input.move.x !== 0 || input.move.y !== 0)) p.facing = dirFromVec(input.move.x, input.move.y, p.facing);
    else {
      const aim = this.assistAim(input, ASSIST_MELEE);
      if (aim) p.facing = dirFromVec(aim.x, aim.y, p.facing);
    }
    this.emit({ type: 'swing', hero: this.hero.id, step });
  }

  private startRanged(input: InputFrame): void {
    const f = this.fight;
    const p = this.host.player;
    f.state = 'attack';
    f.t = 0;
    f.step = 0;
    f.hitDone = false;
    f.queued = false;
    const m = input.move;
    const aim = this.assistAim(input, ASSIST_RANGED);
    if (m.x !== 0 || m.y !== 0) {
      p.facing = dirFromVec(m.x, m.y, p.facing);
      f.shotDir = norm(m.x, m.y);
    } else if (aim) {
      p.facing = dirFromVec(aim.x, aim.y, p.facing);
      f.shotDir = aim;
    } else {
      const v = DIR_VEC[p.facing];
      f.shotDir = { x: v.x, y: v.y };
    }
  }

  private timeScale(): number {
    return this.overclocked ? 1.3 : 1;
  }

  private meleeRect(step: MeleeStep): Rect {
    return meleeBox(this.host.player, this.host.player.facing, step);
  }

  private updatePlayer(input: InputFrame): void {
    const f = this.fight;
    const p = this.host.player;
    const party = this.party;
    const hero = this.hero;

    if (f.dodgeCd > 0) f.dodgeCd--;
    if (f.swapCd > 0) f.swapCd--;
    if (f.chipCd > 0) f.chipCd--;
    if (f.chipOn > 0) f.chipOn--;
    if (f.invuln > 0) f.invuln--;
    if (f.flash > 0) f.flash--;
    if (f.comboReset > 0 && --f.comboReset === 0) f.comboStep = 0;

    if (party.hp() <= 0 && f.state !== 'down') this.enterDown();

    if (this.host.safe) {
      // No fighting in safe places: just walk.
      if (f.state !== 'free') f.state = 'free';
      this.host.walkPlayer(input.move.x, input.move.y, hero.speed);
      return;
    }

    switch (f.state) {
      case 'free':
        this.playerFree(input);
        break;
      case 'attack':
        this.playerAttack(input);
        break;
      case 'dodge': {
        f.t++;
        const k = Math.max(0.35, 1 - f.t / DODGE_TICKS);
        this.host.shovePlayer(f.dir.x * 3.1 * k, f.dir.y * 3.1 * k);
        if (f.t >= DODGE_TICKS) {
          f.state = 'free';
          f.dodgeCd = 14;
        }
        break;
      }
      case 'guard':
        this.playerGuard(input);
        break;
      case 'special':
        this.playerSpecial();
        break;
      case 'hurt': {
        f.t++;
        if (f.kbLeft > 0) {
          const step = Math.min(f.kbLeft, 1.8);
          f.kbLeft -= step;
          this.host.shovePlayer(f.dir.x * step, f.dir.y * step);
        }
        if (f.t >= 14) f.state = 'free';
        break;
      }
      case 'down':
        f.t++;
        if (f.t >= 50) this.afterDown();
        break;
    }
  }

  private playerFree(input: InputFrame): void {
    const f = this.fight;
    const p = this.host.player;
    const party = this.party;
    const hero = this.hero;

    // Swapping heroes
    if (f.swapCd === 0 && (isPressed(input, 'prev') || isPressed(input, 'next'))) {
      const to = party.nextLiving(isPressed(input, 'next') ? 1 : -1);
      if (to) {
        this.swapTo(to);
        return;
      }
    }
    // Overclock chip
    if (isPressed(input, 'chip') && f.chipCd === 0 && party.chips.combat === 'overclock') {
      f.chipOn = OVERCLOCK_TICKS;
      f.chipCd = OVERCLOCK_COOLDOWN;
      this.emit({ type: 'chip', chip: 'overclock' });
      this.addFx({ kind: 'ring', x: p.x, y: p.y - 8, life: 18, r: 26 });
    }
    if (isPressed(input, 'dodge') && f.dodgeCd === 0) {
      this.startDodge(input);
      return;
    }
    if (isPressed(input, 'special') && this.meter >= METER_MAX) {
      this.startSpecial();
      return;
    }
    if (isHeld(input, 'guard')) {
      f.state = 'guard';
      f.guardT = 0;
      f.guardExit = 0;
      return;
    }
    const wantsAttack = hero.ranged ? isHeld(input, 'attack') : isPressed(input, 'attack');
    if (wantsAttack || (f.queued && !hero.ranged)) {
      if (hero.melee) this.startMelee(f.comboReset > 0 ? f.comboStep : 0, input);
      else this.startRanged(input);
      return;
    }
    this.host.walkPlayer(input.move.x, input.move.y, hero.speed);
  }

  private playerAttack(input: InputFrame): void {
    const f = this.fight;
    const p = this.host.player;
    const hero = this.hero;
    const scale = this.timeScale();
    f.t += scale;

    if (hero.melee) {
      const steps = hero.melee;
      const ms = steps[f.step] as MeleeStep;
      const total = ms.startup + ms.active + ms.recovery;
      if (isPressed(input, 'attack')) f.queued = true;
      if (f.t < ms.startup + ms.active) {
        const v = DIR_VEC[p.facing];
        this.host.shovePlayer(v.x * ms.lunge * scale, v.y * ms.lunge * scale);
      }
      if (f.t >= ms.startup && f.t < ms.startup + ms.active) {
        if (!f.hitDone) {
          f.hitDone = true;
          this.arc = this.addFx({ kind: 'slash', x: p.x, y: p.y - 8, life: Math.ceil((ms.active + 3) / scale), dir: p.facing, step: f.step });
        } else if (this.arc) {
          this.arc.x = p.x;
          this.arc.y = p.y - 8;
        }
        const v = DIR_VEC[p.facing];
        this.applyPlayerHit(
          {
            rect: this.meleeRect(ms),
            damage: this.stats.atk * ms.dmg,
            kb: ms.kb,
            dir: { x: v.x, y: v.y },
            element: ms.element,
            hitstop: ms.hitstop,
            from: { x: p.x, y: p.y },
            tag: 'melee',
          },
          f.hits,
        );
      }
      // Dodge-cancel once the swing itself is over.
      if (f.t >= ms.startup + ms.active && isPressed(input, 'dodge') && f.dodgeCd === 0) {
        f.comboReset = 0;
        this.startDodge(input);
        return;
      }
      if (f.queued && f.step + 1 < steps.length && f.t >= total - ms.chain) {
        this.startMelee(f.step + 1, input);
        return;
      }
      if (f.t >= total) {
        const last = f.step + 1 >= steps.length;
        f.state = 'free';
        f.comboStep = last ? 0 : f.step + 1;
        f.comboReset = last ? 0 : 18;
        f.queued = false;
      }
      return;
    }

    // Ranged: slow strafing is allowed while shooting.
    const r = hero.ranged;
    if (!r) {
      f.state = 'free';
      return;
    }
    if (input.move.x !== 0 || input.move.y !== 0) this.host.walkPlayer(input.move.x, input.move.y, hero.speed * 0.5);
    if (!f.hitDone && f.t >= r.startup) {
      f.hitDone = true;
      const d = f.shotDir;
      const bolt: Projectile = {
        x: p.x + d.x * 8,
        y: p.y - 10 + d.y * 8,
        vx: d.x * r.speed,
        vy: d.y * r.speed,
        r: 3,
        dmg: this.stats.atk * r.dmg,
        owner: 'player',
        element: r.element,
        life: r.life,
        pierce: 0,
        hits: new Set(),
        art: 'bolt',
        kb: 1.2,
        t: 0,
      };
      this.projectiles.push(bolt);
      this.emit({ type: 'shoot', hero: hero.id });
      // Something pressed right up against you is hit at once. With a wall behind it, the bolt would
      // otherwise start past it and be gone before it touched anything.
      for (const out of [3, 8]) {
        if (bolt.life <= 0) break;
        bolt.x = p.x + d.x * out;
        bolt.y = p.y - 10 + d.y * out;
        this.boltStrike(bolt);
      }
    }
    if (isPressed(input, 'dodge') && f.dodgeCd === 0 && f.t >= r.startup) {
      this.startDodge(input);
      return;
    }
    if (f.t >= r.startup + r.recovery) {
      f.state = 'free';
      f.dodgeCd = Math.max(f.dodgeCd, 0);
    }
  }

  private startDodge(input: InputFrame): void {
    const f = this.fight;
    const p = this.host.player;
    const v = input.move.x !== 0 || input.move.y !== 0 ? norm(input.move.x, input.move.y) : DIR_VEC[p.facing];
    f.state = 'dodge';
    f.t = 0;
    f.dir = { x: v.x, y: v.y };
    f.invuln = Math.max(f.invuln, DODGE_INVULN);
    f.queued = false;
    this.addFx({ kind: 'puff', x: p.x, y: p.y - 2, life: 14 });
    this.emit({ type: 'dodge', x: p.x, y: p.y });
  }

  private playerGuard(input: InputFrame): void {
    const f = this.fight;
    const p = this.host.player;
    f.guardT++;
    if (input.move.x !== 0 || input.move.y !== 0) p.facing = dirFromVec(input.move.x, input.move.y, p.facing);
    p.moving = false;
    if (!isHeld(input, 'guard')) {
      if (++f.guardExit >= 5) f.state = 'free';
    } else f.guardExit = 0;
    if (isPressed(input, 'dodge') && f.dodgeCd === 0) this.startDodge(input);
  }

  private startSpecial(): void {
    const f = this.fight;
    const p = this.host.player;
    this.meter = 0;
    f.state = 'special';
    f.t = 0;
    f.hitDone = false;
    f.invuln = Math.max(f.invuln, 34);
    this.emit({ type: 'special', hero: this.hero.id });
    this.addFx({ kind: 'ring', x: p.x, y: p.y - 8, life: 24, r: 18 });
  }

  private playerSpecial(): void {
    const f = this.fight;
    const p = this.host.player;
    f.t++;
    if (this.hero.id === 'rook') {
      if (f.t === 10) {
        f.hitDone = true;
        this.addFx({ kind: 'flame', x: p.x, y: p.y - 6, life: 22, r: 44 });
        this.shake = Math.max(this.shake, 3);
        for (const e of this.enemies) {
          if (e.dead || e.hidden) continue;
          const hb = hurtbox(e, e.def.hurt.w, e.def.hurt.h);
          if (!circleHitsRect(p.x, p.y - 8, 44, hb)) continue;
          const d = norm(e.x - p.x, e.y - p.y);
          this.damageEnemy(
            e,
            { rect: hb, damage: this.stats.atk * 3, kb: 4.5, dir: d, element: 'ember', hitstop: 4, breaksGuard: true, from: { x: p.x, y: p.y }, tag: 'special' },
            false,
          );
        }
      }
      if (f.t >= 30) f.state = 'free';
    } else {
      if (f.t === 12) {
        f.hitDone = true;
        const targets = this.enemies.filter((e) => !e.dead && !e.hidden).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)).filter((e) => Math.hypot(e.x - p.x, e.y - p.y) < 190);
        const v = DIR_VEC[p.facing];
        for (let i = 0; i < 6; i++) {
          const tg = targets.length ? targets[i % targets.length] : undefined;
          const x = tg ? tg.x + (i >= targets.length ? this.host.rng.range(-10, 10) : 0) : p.x + v.x * (40 + i * 10) + this.host.rng.range(-14, 14);
          const y = tg ? tg.y - 6 : p.y + v.y * (40 + i * 10) + this.host.rng.range(-14, 14);
          this.hazards.push({ x, y, r: 18, delay: 8 + i * 6, t: 0, damage: this.stats.atk * 1.7, owner: 'player', element: 'spark', kind: 'star', done: false });
        }
      }
      if (f.t >= 40) f.state = 'free';
    }
  }

  private swapTo(id: HeroDef['id']): void {
    const f = this.fight;
    const p = this.host.player;
    this.party.active = id;
    f.swapCd = SWAP_COOLDOWN;
    f.state = 'free';
    f.queued = false;
    f.comboStep = 0;
    f.comboReset = 0;
    f.invuln = Math.max(f.invuln, 20);
    this.addFx({ kind: 'puff', x: p.x, y: p.y - 4, life: 16 });
    this.emit({ type: 'swap', hero: id });
  }

  private enterDown(): void {
    const f = this.fight;
    f.state = 'down';
    f.t = 0;
    f.queued = false;
    this.emit({ type: 'heroDown', hero: this.party.active });
  }

  private afterDown(): void {
    const f = this.fight;
    const next = this.party.nextLiving(1);
    if (next) {
      this.swapTo(next);
      f.invuln = 70;
    } else {
      f.state = 'down';
      f.t = 50;
      this.emit({ type: 'gameOver' });
    }
  }

  /** Bring the party back after a defeat. The world decides where. */
  revive(): void {
    this.party.healAll();
    const f = this.fight;
    f.state = 'free';
    f.t = 0;
    f.invuln = 90;
    this.meter = 0;
  }

  /** Dealing with hits taken. Returns true if it connected. */
  hurtPlayer(from: Vec, dmg: number, kb: number, opts: { breaksGuard?: boolean; attacker?: Enemy } = {}): boolean {
    const f = this.fight;
    const p = this.host.player;
    if (this.god || f.invuln > 0 || f.state === 'down' || this.host.safe) return false;
    const dir = norm(p.x - from.x, p.y - from.y);

    if (f.state === 'guard' && !opts.breaksGuard) {
      const fv = DIR_VEC[p.facing];
      const toSource = norm(from.x - p.x, from.y - p.y);
      if (fv.x * toSource.x + fv.y * toSource.y > 0.2) {
        if (f.guardT <= PARRY_WINDOW) {
          this.emit({ type: 'parry', x: p.x, y: p.y });
          this.addFx({ kind: 'block', x: p.x + fv.x * 8, y: p.y - 9 + fv.y * 8, life: 14, step: 1 });
          this.meter = Math.min(METER_MAX, this.meter + 18);
          if (opts.attacker && !opts.attacker.def.boss) opts.attacker.status.stun = Math.max(opts.attacker.status.stun, 80);
          f.invuln = 20;
          this.hitstop = 5;
          this.shake = Math.max(this.shake, 2);
          return false;
        }
        const reduced = Math.max(1, Math.round((dmg - this.stats.def) * 0.2));
        this.party.damage(reduced);
        this.emit({ type: 'hitPlayer', x: p.x, y: p.y - 10, damage: reduced });
        this.addFx({ kind: 'block', x: p.x + fv.x * 8, y: p.y - 9 + fv.y * 8, life: 10, step: 0 });
        this.addFx({ kind: 'num', x: p.x, y: p.y - 22, life: 34, text: String(reduced), color: '#cfc4de', vy: -0.4 });
        f.invuln = 14;
        this.host.shovePlayer(dir.x * Math.min(kb, 2) * 0.8, dir.y * Math.min(kb, 2) * 0.8);
        this.checkDown();
        return true;
      }
    }

    let d = Math.max(1, Math.round(dmg - this.stats.def));
    if (this.overclocked) d = Math.round(d * 1.2);
    this.party.damage(d);
    if (this.party.hp() <= 0 && this.party.chips.utility === 'second_save' && !f.secondSaveUsed) {
      f.secondSaveUsed = true;
      this.party.heroes[this.party.active].hp = 1;
      f.invuln = 100;
      this.emit({ type: 'secondSave' });
      this.addFx({ kind: 'ring', x: p.x, y: p.y - 8, life: 26, r: 30 });
    } else {
      f.invuln = HURT_INVULN;
    }
    f.flash = 12;
    f.queued = false;
    f.hits.clear();
    f.comboStep = 0;
    f.comboReset = 0;
    this.hitstop = 3;
    this.shake = Math.max(this.shake, 4);
    this.emit({ type: 'hitPlayer', x: p.x, y: p.y - 10, damage: d });
    this.addFx({ kind: 'spark', x: p.x, y: p.y - 10, life: 10 });
    this.addFx({ kind: 'num', x: p.x, y: p.y - 22, life: 40, text: String(d), color: '#e0524d', vy: -0.5 });
    if (this.party.hp() > 0) {
      f.state = 'hurt';
      f.t = 0;
      f.dir = dir;
      f.kbLeft = kb;
    } else {
      this.checkDown();
    }
    return true;
  }

  private checkDown(): void {
    if (this.party.hp() <= 0 && this.fight.state !== 'down') this.enterDown();
  }

  // --------------------------------------------------------------- hitting

  /** Resolve a player attack against every enemy once. */
  applyPlayerHit(spec: HitSpec, already: Set<Enemy>): void {
    for (const e of this.enemies) {
      if (e.dead || e.hidden || already.has(e)) continue;
      const hb = hurtbox(e, e.def.hurt.w, e.def.hurt.h);
      if (!rectsOverlap(spec.rect, hb)) continue;
      already.add(e);
      this.damageEnemy(e, spec, true);
    }
  }

  damageEnemy(e: Enemy, spec: HitSpec, gainMeter: boolean): void {
    if (e.dead || e.invuln) return;
    let dmg = spec.damage;
    let blocked = false;

    // Shields: only block from the front while the guard is up.
    if (e.def.shield && e.state === 'walk' && !spec.breaksGuard) {
      const fv = DIR_VEC[e.facing];
      const toSrc = norm(spec.from.x - e.x, spec.from.y - e.y);
      if (fv.x * toSrc.x + fv.y * toSrc.y > 0.1) {
        blocked = true;
        dmg *= 0.12;
      }
    }
    if (e.dazed) dmg *= 1.5;

    let combo = '';
    let crit = false;
    if (!blocked) {
      if (spec.element === 'spark' && e.status.burn > 0) {
        combo = 'Overload';
        e.status.burn = 0;
        dmg *= 1.4;
        crit = true;
        this.addFx({ kind: 'overload', x: e.x, y: e.y - e.def.hurt.h / 2, life: 18, r: 30 });
        for (const o of this.enemies) {
          if (o === e || o.dead || o.hidden || o.invuln) continue;
          if (Math.hypot(o.x - e.x, o.y - e.y) < 34) this.hitNumbers(o, this.stats.atk * 1.4, 'spark', false);
        }
      } else if (spec.element === 'ember' && e.status.shock > 0) {
        combo = 'Short Circuit';
        e.status.shock = 0;
        if (!e.def.boss) e.status.stun = Math.max(e.status.stun, 90);
        dmg *= 1.25;
        crit = true;
        this.addFx({ kind: 'overload', x: e.x, y: e.y - e.def.hurt.h / 2, life: 18, r: 22 });
      } else if (spec.element === 'ember') e.status.burn = 180;
      else if (spec.element === 'spark') e.status.shock = 240;
      if (spec.stun && !e.def.boss) e.status.stun = Math.max(e.status.stun, spec.stun);
    }

    const final = Math.max(1, Math.round(dmg));
    if (combo) {
      this.emit({ type: 'combo', name: combo, x: e.x, y: e.y - e.def.hurt.h });
      this.meter = Math.min(METER_MAX, this.meter + 10);
    }
    e.hp -= final;
    e.flash = 6;
    // Freezing the picture sells a heavy hit, but on every hit it just looks like stutter. Shots land
    // while you are on the move, so they never freeze or shake anything.
    this.hitstop = Math.max(this.hitstop, Math.min(blocked ? 2 : 9, spec.hitstop));
    if (spec.hitstop >= HEAVY_HIT) this.shake = Math.max(this.shake, spec.tag === 'special' ? 3 : 1);
    if (gainMeter && !blocked) this.meter = Math.min(METER_MAX, this.meter + (spec.tag === 'bolt' ? 2 : 3.5));
    if (!blocked && !e.def.heavy) {
      e.vx = spec.dir.x * spec.kb;
      e.vy = spec.dir.y * spec.kb;
    }
    if (blocked) {
      this.addFx({ kind: 'block', x: e.x, y: e.y - e.def.hurt.h / 2, life: 10, step: 0 });
      // The shield rattles you a little.
      if (spec.tag === 'melee') this.host.shovePlayer(-spec.dir.x * 2, -spec.dir.y * 2);
    } else {
      this.addFx({ kind: 'spark', x: e.x, y: e.y - e.def.hurt.h / 2, life: 10 });
    }
    this.addFx({ kind: 'num', x: e.x, y: e.y - e.def.hurt.h - 2, life: 36, text: String(final), color: crit ? '#ffd45c' : blocked ? '#8a78a8' : '#f4eef8', vy: -0.45 });
    this.emit({ type: 'hitEnemy', x: e.x, y: e.y - e.def.hurt.h / 2, damage: final, element: spec.element, crit, blocked });
    e.def.onHurt?.(e, this);
    if (e.hp <= 0) this.killEnemy(e);
  }

  /** Damage without hit reactions, for chain explosions and burning. */
  private hitNumbers(e: Enemy, dmg: number, element: Element, burn: boolean): void {
    if (e.dead || e.invuln) return;
    const final = Math.max(1, Math.round(dmg));
    e.hp -= final;
    e.flash = 4;
    this.addFx({ kind: 'num', x: e.x, y: e.y - e.def.hurt.h - 2, life: 30, text: String(final), color: burn ? '#e8a83a' : '#ffd45c', vy: -0.4 });
    if (!burn) this.addFx({ kind: 'spark', x: e.x, y: e.y - e.def.hurt.h / 2, life: 8 });
    if (element === 'spark' && !burn) e.status.shock = 240;
    if (e.hp <= 0) this.killEnemy(e);
  }

  killEnemy(e: Enemy): void {
    if (e.dead) return;
    if (e.def.onDeath && e.state !== 'dying') {
      // Bosses play out a death sequence first.
      e.hp = 0;
      e.def.onDeath(e, this);
      return;
    }
    e.dead = true;
    e.deathT = 0;
    this.finishKill(e);
  }

  /** Rewards and bookkeeping once something is really gone. */
  finishKill(e: Enemy): void {
    const h = this.host;
    h.counters[`kill.${e.def.id}`] = (h.counters[`kill.${e.def.id}`] ?? 0) + 1;
    h.counters['kill.any'] = (h.counters['kill.any'] ?? 0) + 1;
    if (e.uid) h.flags.add(`dead.${e.uid}`);
    this.addFx({ kind: 'puff', x: e.x, y: e.y - e.def.hurt.h / 2, life: 18 });
    this.emit({ type: 'kill', enemy: e.def.id, x: e.x, y: e.y, boss: !!e.def.boss });

    if (this.host.rng.chance(e.def.heartChance)) this.pickups.push({ x: e.x, y: e.y - 4, kind: 'heart', n: 10, t: 0 });
    for (const d of e.def.drops ?? []) {
      if (d.needs && !h.flags.has(d.needs)) continue;
      if (d.once && h.flags.has(`drop.${d.once}`)) continue;
      if (d.max && this.party.count(d.item) >= d.max) continue;
      if (this.host.rng.chance(d.chance)) {
        this.pickups.push({ x: e.x + this.host.rng.range(-6, 6), y: e.y - 4, kind: 'item', item: d.item, once: d.once, n: 1, t: 0 });
      }
    }
    for (const lv of this.party.addXp(e.def.xp)) this.emit({ type: 'levelUp', level: lv });
    if (e.def.boss) this.emit({ type: 'bossDefeated', boss: e.def.id });
    this.checkRoom(e.room);
  }

  private checkRoom(room?: string): void {
    if (!room || this.host.flags.has(`room.${room}.clear`)) return;
    if (this.enemies.some((o) => o.room === room && !o.dead)) return;
    this.host.flags.add(`room.${room}.clear`);
    this.emit({ type: 'telegraph', x: -1, y: -1 }); // nudge: presentation may ding
  }

  // --------------------------------------------------------------- enemies

  /** Walk an enemy, sliding along walls. Returns true if a wall stopped it. */
  moveEnemy(e: Enemy, dx: number, dy: number): boolean {
    let hit = false;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
    const sx = dx / steps;
    const sy = dy / steps;
    for (let i = 0; i < steps; i++) {
      if (sx !== 0) {
        if (!this.host.blocked(this.feet(e.x + sx, e.y, e))) e.x += sx;
        else hit = true;
      }
      if (sy !== 0) {
        if (!this.host.blocked(this.feet(e.x, e.y + sy, e))) e.y += sy;
        else hit = true;
      }
    }
    return hit;
  }

  feet(x: number, y: number, e: Enemy): Rect {
    const w = e.def.feet;
    return { x: x - w / 2, y: y - 5, w, h: 5 };
  }

  private updateEnemies(): void {
    for (const e of this.enemies) {
      if (e.dead) {
        e.deathT++;
        continue;
      }
      if (e.flash > 0) e.flash--;
      e.t++;
      // Statuses
      if (e.status.burn > 0) {
        e.status.burn--;
        if (e.status.burn % 30 === 0) this.hitNumbers(e, Math.max(1, this.stats.atk * 0.25), 'ember', true);
        if (e.status.burn % 10 === 0) this.addFx({ kind: 'glint', x: e.x + this.host.rng.range(-5, 5), y: e.y - e.def.hurt.h + this.host.rng.range(0, 6), life: 12, color: '#e8a83a' });
      }
      if (e.status.shock > 0) e.status.shock--;
      if (e.dead) continue;
      // Knockback glide
      if (Math.abs(e.vx) > 0.05 || Math.abs(e.vy) > 0.05) {
        this.moveEnemy(e, e.vx, e.vy);
        e.vx *= 0.8;
        e.vy *= 0.8;
      }
      if (e.status.stun > 0) {
        e.status.stun--;
        continue;
      }
      e.def.update(e, this);
    }
    // Soft separation so a pack does not stack on one pixel.
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i] as Enemy;
      if (a.dead || a.def.boss) continue;
      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j] as Enemy;
        if (b.dead || b.def.boss) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0 && d < 9) {
          const push = (9 - d) / 2;
          this.moveEnemy(b, (dx / d) * push, (dy / d) * push);
          this.moveEnemy(a, (-dx / d) * push, (-dy / d) * push);
        }
      }
    }
    // Corpses fade, then leave the list.
    this.enemies = this.enemies.filter((e) => !(e.dead && e.deathT > 20));
  }

  // ---- helpers used by enemy AI

  dist(e: Enemy): number {
    const p = this.host.player;
    return Math.hypot(p.x - e.x, p.y - e.y);
  }

  faceToward(e: Enemy, hysteresis = 0): void {
    const p = this.host.player;
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    if (hysteresis > 0) {
      const cur = DIR_VEC[e.facing];
      const along = Math.abs(cur.x !== 0 ? dx : dy);
      const across = Math.abs(cur.x !== 0 ? dy : dx);
      if (along + hysteresis >= across) return;
    }
    e.facing = dirFromVec(dx, dy, e.facing);
  }

  setState(e: Enemy, s: string): void {
    e.state = s;
    e.t = 0;
  }

  /** An enemy attack. Hurts the player if the rectangle touches them. */
  strike(e: Enemy, rect: Rect, dmg: number, kb: number, opts: { breaksGuard?: boolean } = {}): boolean {
    if (!rectsOverlap(rect, playerHurtbox(this.host.player))) return false;
    return this.hurtPlayer({ x: e.x, y: e.y }, dmg, kb, { ...opts, attacker: e });
  }

  shootSeed(e: Enemy, tx: number, ty: number, speed: number, dmg: number): void {
    const d = norm(tx - e.x, ty - (e.y - 10));
    this.projectiles.push({
      x: e.x + d.x * 6,
      y: e.y - 10 + d.y * 6,
      vx: d.x * speed,
      vy: d.y * speed,
      r: 3,
      dmg,
      owner: 'enemy',
      element: 'none',
      life: 150,
      pierce: 0,
      hits: new Set(),
      art: 'seed',
      kb: 2.2,
      t: 0,
    });
  }

  addHazard(h: Omit<Hazard, 't' | 'done'>): void {
    this.hazards.push({ ...h, t: 0, done: false });
  }

  addFx(f: Omit<Fx, 't'>): Fx {
    const fx = { ...f, t: 0 };
    this.fx.push(fx);
    if (this.fx.length > 120) this.fx.splice(0, this.fx.length - 120);
    return fx;
  }

  // ------------------------------------------------------------ projectiles

  /** Hit whatever one of the player's bolts is touching. */
  private boltStrike(b: Projectile): void {
    for (const e of this.enemies) {
      if (e.dead || e.hidden || b.hits.has(e)) continue;
      const hb = hurtbox(e, e.def.hurt.w, e.def.hurt.h);
      if (!circleHitsRect(b.x, b.y, b.r, hb)) continue;
      b.hits.add(e);
      const d = norm(b.vx, b.vy);
      this.damageEnemy(e, { rect: hb, damage: b.dmg, kb: b.kb, dir: d, element: b.element, hitstop: 0, from: { x: b.x - b.vx * 4, y: b.y - b.vy * 4 + 10 }, tag: 'bolt' }, true);
      if (b.pierce-- <= 0) {
        b.life = 0;
        break;
      }
    }
  }

  private updateProjectiles(): void {
    const p = this.host.player;
    for (const b of this.projectiles) {
      b.t++;
      b.life--;
      b.x += b.vx;
      b.y += b.vy;
      if (b.life <= 0) continue;
      // Walls stop everything, aimed at feet level so they clear low props.
      if (this.host.blocked({ x: b.x - 1, y: b.y + 6, w: 2, h: 2 })) {
        b.life = 0;
        this.addFx({ kind: 'spark', x: b.x, y: b.y, life: 8 });
        continue;
      }
      if (b.owner === 'player') this.boltStrike(b);
      else if (circleHitsRect(b.x, b.y, b.r, playerHurtbox(p))) {
        if (this.hurtPlayer({ x: b.x - b.vx * 3, y: p.y }, b.dmg, b.kb)) b.life = 0;
        else if (this.fight.state === 'guard' || this.fight.invuln > 0) {
          // Parried or blocked seeds vanish; seeds passing through a dodge do not.
          if (this.fight.state === 'guard') b.life = 0;
        }
      }
    }
    this.projectiles = this.projectiles.filter((b) => b.life > 0);
  }

  // ---------------------------------------------------------------- hazards

  private updateHazards(): void {
    const p = this.host.player;
    for (const h of this.hazards) {
      h.t++;
      if (!h.done && h.t >= h.delay) {
        h.done = true;
        this.shake = Math.max(this.shake, h.owner === 'enemy' ? 2 : 1.5);
        if (h.owner === 'enemy') {
          if (circleHitsRect(h.x, h.y, h.r, playerHurtbox(p))) this.hurtPlayer({ x: h.x, y: h.y }, h.damage, 3.5, { breaksGuard: true });
          this.addFx({ kind: 'spark', x: h.x, y: h.y - 4, life: 12 });
        } else {
          for (const e of this.enemies) {
            if (e.dead || e.hidden) continue;
            const hb = hurtbox(e, e.def.hurt.w, e.def.hurt.h);
            if (!circleHitsRect(h.x, h.y, h.r, hb)) continue;
            this.damageEnemy(e, { rect: hb, damage: h.damage, kb: 2.5, dir: norm(e.x - h.x, e.y - h.y), element: h.element, hitstop: 0, breaksGuard: true, from: { x: h.x, y: h.y }, tag: 'special' }, false);
          }
          this.addFx({ kind: 'star', x: h.x, y: h.y, life: 16 });
        }
      }
    }
    this.hazards = this.hazards.filter((h) => h.t < h.delay + 24);
  }

  // ---------------------------------------------------------------- pickups

  private updatePickups(): void {
    const p = this.host.player;
    for (const k of this.pickups) {
      k.t++;
      if (k.t < 12) continue;
      if (Math.hypot(k.x - p.x, k.y - (p.y - 6)) < 13 && this.fight.state !== 'down') {
        k.t = -1;
        if (k.kind === 'heart') {
          const healed = this.party.heal(k.n);
          this.emit({ type: 'heal', amount: healed });
          this.emit({ type: 'pickup', item: 'heart', n: k.n, x: k.x, y: k.y });
        } else if (k.item) {
          this.party.give(k.item, k.n);
          if (k.once) this.host.flags.add(`drop.${k.once}`);
          this.emit({ type: 'pickup', item: k.item, n: k.n, x: k.x, y: k.y });
        }
      }
    }
    this.pickups = this.pickups.filter((k) => k.t >= 0 && (k.once || k.t < 60 * 40));
  }

  // -------------------------------------------------------------------- fx

  private updateFx(): void {
    for (const f of this.fx) {
      f.t++;
      if (f.vy) f.y += f.vy;
    }
    this.fx = this.fx.filter((f) => f.t < f.life);
  }
}
