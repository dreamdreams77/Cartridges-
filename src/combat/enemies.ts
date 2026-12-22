import { DIR_VEC } from '../core/types';
import type { Combat, Enemy } from './combat';

export interface DropDef {
  item: string;
  chance: number;
  /** Only drops while this flag is set (quest items). */
  needs?: string;
  /** Stop dropping once you carry this many. */
  max?: number;
  /** Drops at most once ever, tracked by this name. */
  once?: string;
}

export interface EnemyDef {
  id: string;
  name: string;
  hp: number;
  /** Size of the area that can be hit, standing on the feet point. */
  hurt: { w: number; h: number };
  /** Width of the footprint used for walls. */
  feet: number;
  xp: number;
  heartChance: number;
  drops?: DropDef[];
  /** Blocks hits from the front while walking. */
  shield?: boolean;
  boss?: boolean;
  /** Not pushed around by hits. */
  heavy?: boolean;
  init?(e: Enemy, c: Combat): void;
  update(e: Enemy, c: Combat): void;
  onHurt?(e: Enemy, c: Combat): void;
  onDeath?(e: Enemy, c: Combat): void;
}

const norm = (x: number, y: number): { x: number; y: number } => {
  const l = Math.hypot(x, y);
  return l < 1e-6 ? { x: 0, y: 1 } : { x: x / l, y: y / l };
};

// ---------------------------------------------------------------- Mossling
// A hopping pile of moss that remembers being a bush. It winds up, picks its
// spot, then leaps at it. It is the first thing anyone fights, so the crouch is
// long enough to see, and stepping aside once it has picked always works.

const MOSS_WINDUP = 30;
/** How long before the leap it stops following you with its aim. */
const MOSS_COMMIT = 12;

const mossling: EnemyDef = {
  id: 'mossling',
  name: 'Mossling',
  hp: 18,
  hurt: { w: 12, h: 11 },
  feet: 10,
  xp: 4,
  heartChance: 0.22,
  update(e, c) {
    const d = c.dist(e);
    switch (e.state) {
      case 'idle': {
        if (e.t % 90 === 1) {
          const a = c.host.rng.range(0, Math.PI * 2);
          e.data.wx = Math.cos(a) * 0.25;
          e.data.wy = Math.sin(a) * 0.25;
        }
        if (e.t % 90 < 30) c.moveEnemy(e, e.data.wx ?? 0, e.data.wy ?? 0);
        if (d < 96) c.setState(e, 'chase');
        break;
      }
      case 'chase': {
        c.faceToward(e);
        const v = norm(c.target.x - e.x, c.target.y - e.y);
        c.moveEnemy(e, v.x * 0.45, v.y * 0.45);
        if (d < 48 && e.t > 16) c.setState(e, 'windup');
        if (d > 200) c.setState(e, 'idle');
        break;
      }
      case 'windup': {
        if (e.t === 1) c.emit({ type: 'telegraph', x: e.x, y: e.y });
        if (e.t <= MOSS_WINDUP - MOSS_COMMIT) {
          c.faceToward(e);
          const v = norm(c.target.x - e.x, c.target.y - e.y);
          e.data.dx = v.x;
          e.data.dy = v.y;
        }
        if (e.t >= MOSS_WINDUP) {
          e.data.hit = 0;
          c.setState(e, 'leap');
        }
        break;
      }
      case 'leap': {
        const wall = c.moveEnemy(e, (e.data.dx ?? 0) * 2.3, (e.data.dy ?? 0) * 2.3);
        if (!e.data.hit && c.strike(e, { x: e.x - 7, y: e.y - 13, w: 14, h: 13 }, 8, 2.6)) e.data.hit = 1;
        if (e.t >= 16 || wall) c.setState(e, 'recover');
        break;
      }
      case 'recover':
        if (e.t >= 42) c.setState(e, 'chase');
        break;
    }
  },
};

// ------------------------------------------------------------- Seedspitter
// A bulb on a stalk. Rooted, patient, and rude about it.

const seedspitter: EnemyDef = {
  id: 'seedspitter',
  name: 'Seedspitter',
  hp: 14,
  hurt: { w: 12, h: 18 },
  feet: 10,
  xp: 5,
  heartChance: 0.2,
  drops: [{ item: 'sunseed', chance: 0.55, needs: 'q.fountain.started', max: 3 }],
  update(e, c) {
    const d = c.dist(e);
    c.faceToward(e);
    switch (e.state) {
      case 'idle':
        if (d < 140 && e.t > 20) c.setState(e, d < 36 ? 'retreat' : 'aim');
        break;
      case 'aim':
        if (e.t === 1) c.emit({ type: 'telegraph', x: e.x, y: e.y });
        if (e.t >= 28) {
          c.shootSeed(e, c.target.x, c.target.y - 8, 1.9, 9);
          c.setState(e, 'recover');
        }
        break;
      case 'recover':
        if (e.t >= 56) c.setState(e, d < 38 ? 'retreat' : 'idle');
        break;
      case 'retreat': {
        const v = norm(e.x - c.target.x, e.y - c.target.y);
        c.moveEnemy(e, v.x * 0.85, v.y * 0.85);
        if (d > 66 || e.t > 45) c.setState(e, 'idle');
        break;
      }
    }
  },
};

// ------------------------------------------------------------ Bramble Guard
// A knight of root and bark. The shield holds while it walks. The swing is the opening.

const brambleGuard: EnemyDef = {
  id: 'bramble_guard',
  name: 'Bramble Guard',
  hp: 40,
  hurt: { w: 16, h: 24 },
  feet: 12,
  xp: 12,
  heartChance: 0.35,
  shield: true,
  update(e, c) {
    const d = c.dist(e);
    switch (e.state) {
      case 'idle':
        c.faceToward(e, 4);
        if (d < 120) c.setState(e, 'walk');
        break;
      case 'walk': {
        c.faceToward(e, 6);
        const v = norm(c.target.x - e.x, c.target.y - e.y);
        c.moveEnemy(e, v.x * 0.42, v.y * 0.42);
        if (d < 30 && e.t > 24) c.setState(e, 'windup');
        if (d > 230) c.setState(e, 'idle');
        break;
      }
      case 'windup':
        if (e.t === 1) c.emit({ type: 'telegraph', x: e.x, y: e.y });
        if (e.t >= 34) c.setState(e, 'slam');
        break;
      case 'slam': {
        if (e.t === 1) {
          const v = DIR_VEC[e.facing];
          const horizontal = v.x !== 0;
          const w = horizontal ? 28 : 26;
          const h = horizontal ? 26 : 28;
          const cx = e.x + v.x * 18;
          const cy = e.y - 8 + v.y * 18;
          c.strike(e, { x: cx - w / 2, y: cy - h / 2, w, h }, 16, 4.2, { breaksGuard: false });
          c.shake = Math.max(c.shake, 2);
          c.addFx({ kind: 'puff', x: cx, y: cy + 8, life: 14 });
        }
        if (e.t >= 8) c.setState(e, 'recover');
        break;
      }
      case 'recover':
        if (e.t >= 46) c.setState(e, 'walk');
        break;
    }
  },
};

// ------------------------------------------------------ The Forgotten Stag
// The thing at the heart of the forest. Three phases, each meaner than the last.

const STAG_HP = 850;

function stagPhase(e: Enemy): number {
  const f = e.hp / e.maxHp;
  return f > 0.66 ? 1 : f > 0.33 ? 2 : 3;
}

function stagStalkTime(e: Enemy, c: Combat): number {
  return (e.phase >= 3 ? 26 : 46) + c.host.rng.int(e.phase >= 3 ? 20 : 34);
}

function stagEnterPhase(e: Enemy, c: Combat, phase: number): void {
  e.phase = phase;
  e.invuln = true;
  e.dazed = false;
  e.vx = 0;
  e.vy = 0;
  c.setState(e, 'phase');
}

function stagChoose(e: Enemy, c: Combat): void {
  const d = c.dist(e);
  const last = e.data.last ?? 0;
  const options: Array<{ id: number; weight: number }> = [
    { id: 1, weight: d > 60 ? 4 : 1 }, // charge
    { id: 2, weight: d < 70 ? 4 : 1 }, // sweep
  ];
  if (e.phase >= 2) options.push({ id: 3, weight: 3 }); // spikes
  if (e.phase >= 3) options.push({ id: 4, weight: 3 }); // blink
  const pool = options.filter((o) => o.id !== last);
  const total = pool.reduce((s, o) => s + o.weight, 0);
  let roll = c.host.rng.range(0, total);
  let pick = (pool[0] as { id: number }).id;
  for (const o of pool) {
    roll -= o.weight;
    if (roll <= 0) {
      pick = o.id;
      break;
    }
  }
  e.data.last = pick;
  e.data.fast = 0;
  switch (pick) {
    case 1:
      e.data.double = e.phase >= 3 ? 1 : 0;
      c.setState(e, 'charge_windup');
      break;
    case 2:
      c.setState(e, 'sweep_windup');
      break;
    case 3:
      c.setState(e, 'spike_windup');
      break;
    default:
      e.hidden = true;
      e.invuln = true;
      c.addFx({ kind: 'puff', x: e.x, y: e.y - 8, life: 14 });
      c.setState(e, 'blink_out');
      break;
  }
}

const forgottenStag: EnemyDef = {
  id: 'forgotten_stag',
  name: 'The Forgotten Stag',
  hp: STAG_HP,
  hurt: { w: 30, h: 28 },
  feet: 22,
  xp: 80,
  heartChance: 0,
  boss: true,
  heavy: true,
  drops: [{ item: 'antler_charm', chance: 1, once: 'stag' }],
  init(e) {
    e.state = 'intro';
    e.invuln = true;
    e.facing = 'left';
  },
  onHurt(e, c) {
    if (e.state === 'phase' || e.state === 'dying' || e.hp <= 0) return;
    const p = stagPhase(e);
    if (p > e.phase) stagEnterPhase(e, c, p);
  },
  onDeath(e, c) {
    c.setState(e, 'dying');
    e.invuln = true;
    e.dazed = false;
    e.hidden = false;
    c.hazards = c.hazards.filter((h) => h.owner !== 'enemy');
    c.projectiles = c.projectiles.filter((b) => b.owner !== 'enemy');
    c.shake = 5;
    // Everything it called is released with it.
    for (const o of c.enemies) if (o !== e && !o.dead) c.killEnemy(o);
  },
  update(e, c) {
    const d = c.dist(e);
    const speed = e.phase === 1 ? 0.95 : e.phase === 2 ? 1.1 : 1.35;
    const face = (): void => {
      e.facing = c.target.x < e.x ? 'left' : 'right';
    };
    switch (e.state) {
      case 'intro':
        face();
        if (e.t >= 90) {
          e.invuln = false;
          c.setState(e, 'stalk');
          e.data.stalk = stagStalkTime(e, c);
        }
        break;
      case 'stalk': {
        face();
        // Circle at a threatening distance rather than standing on the player.
        const v = norm(c.target.x - e.x, c.target.y - e.y);
        const want = d > 78 ? 1 : d < 52 ? -0.6 : 0;
        c.moveEnemy(e, v.x * speed * want, v.y * speed * want);
        if (e.t >= (e.data.stalk ?? 50)) stagChoose(e, c);
        break;
      }
      case 'charge_windup': {
        face();
        const need = e.phase >= 3 ? 24 : 38;
        if (e.t === 1) c.emit({ type: 'telegraph', x: e.x, y: e.y });
        // Keeps aiming until the last moments, then commits.
        if (e.t < need - 8) {
          const v = norm(c.target.x - e.x, c.target.y - e.y);
          e.data.dx = v.x;
          e.data.dy = v.y;
        }
        if (e.t >= need) {
          e.data.hit = 0;
          c.setState(e, 'charge');
        }
        break;
      }
      case 'charge': {
        const sp = e.phase >= 3 ? 4.4 : 3.7;
        const wall = c.moveEnemy(e, (e.data.dx ?? 1) * sp, (e.data.dy ?? 0) * sp);
        e.facing = (e.data.dx ?? 1) < 0 ? 'left' : 'right';
        if (!e.data.hit && c.strike(e, { x: e.x - 15, y: e.y - 26, w: 30, h: 26 }, 20, 4.5)) e.data.hit = 1;
        if (e.t % 5 === 0) c.addFx({ kind: 'puff', x: e.x, y: e.y - 2, life: 12 });
        if (wall && e.t > 6) {
          c.shake = 6;
          c.hitstop = 6;
          e.dazed = true;
          c.addFx({ kind: 'spark', x: e.x + (e.data.dx ?? 1) * 14, y: e.y - 14, life: 14 });
          c.setState(e, 'dazed');
        } else if (e.t >= 66) {
          if (e.phase >= 3 && (e.data.double ?? 0) > 0) {
            e.data.double = 0;
            c.setState(e, 'charge_windup');
          } else {
            c.setState(e, 'stalk');
            e.data.stalk = stagStalkTime(e, c);
          }
        }
        break;
      }
      case 'dazed':
        if (e.t >= 84) {
          e.dazed = false;
          c.setState(e, 'stalk');
          e.data.stalk = stagStalkTime(e, c);
        }
        break;
      case 'sweep_windup':
        face();
        if (e.t === 1) c.emit({ type: 'telegraph', x: e.x, y: e.y });
        if (e.t >= (e.data.fast ? 12 : 26)) c.setState(e, 'sweep');
        break;
      case 'sweep': {
        if (e.t === 1) {
          const dir = e.facing === 'left' ? -1 : 1;
          c.strike(e, { x: dir < 0 ? e.x - 52 : e.x - 4, y: e.y - 34, w: 56, h: 38 }, 14, 4);
          c.shake = Math.max(c.shake, 3);
          c.addFx({ kind: 'slash', x: e.x + dir * 20, y: e.y - 16, life: 10, dir: e.facing, step: 3 });
        }
        if (e.t >= 8) c.setState(e, 'sweep_recover');
        break;
      }
      case 'sweep_recover':
        if (e.t >= (e.phase >= 3 ? 20 : 32)) {
          c.setState(e, 'stalk');
          e.data.stalk = stagStalkTime(e, c);
        }
        break;
      case 'spike_windup': {
        face();
        if (e.t === 1) c.emit({ type: 'telegraph', x: e.x, y: e.y });
        if (e.t === 18) {
          const px = c.target.x;
          const py = c.target.y;
          const n = e.phase >= 3 ? 6 : 5;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + c.host.rng.range(0, 1);
            const r = i === 0 ? 0 : 22 + c.host.rng.range(0, 22);
            c.addHazard({ x: px + Math.cos(a) * r, y: py + Math.sin(a) * r * 0.7, r: 14, delay: 30 + i * 9, damage: 12, owner: 'enemy', element: 'none', kind: 'spike' });
          }
        }
        if (e.t >= 36) c.setState(e, 'spike_recover');
        break;
      }
      case 'spike_recover':
        if (e.t >= 44) {
          c.setState(e, 'stalk');
          e.data.stalk = stagStalkTime(e, c);
        }
        break;
      case 'blink_out':
        e.invuln = true;
        if (e.t >= 14) {
          // Reappear just behind the player. With their back to the rocks there may be no room at all:
          // then come back where it left from, never inside the rocks.
          const p = c.host.player;
          const v = DIR_VEC[p.facing];
          const nx = p.x - v.x * 34;
          const ny = p.y - v.y * 34;
          for (const [ox, oy] of [[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30]] as const) {
            if (c.host.blocked(c.feet(nx + ox, ny + oy, e))) continue;
            e.x = nx + ox;
            e.y = ny + oy;
            break;
          }
          e.hidden = false;
          c.addFx({ kind: 'puff', x: e.x, y: e.y - 6, life: 14 });
          c.setState(e, 'blink_in');
        }
        break;
      case 'blink_in':
        face();
        if (e.t >= 8) {
          e.invuln = false;
          e.data.fast = 1;
          c.setState(e, 'sweep_windup');
        }
        break;
      case 'phase': {
        face();
        e.invuln = true;
        if (e.t === 1) {
          c.hazards = c.hazards.filter((h) => h.owner !== 'enemy');
          c.projectiles = c.projectiles.filter((b) => b.owner !== 'enemy');
          c.shake = 6;
          c.emit({ type: 'bossPhase', boss: e.def.id, phase: e.phase });
        }
        if (e.t === 50 && e.phase >= 2) {
          // Calls for help, but never more than a few at once.
          const alive = c.enemies.filter((o) => !o.dead && !o.def.boss).length;
          for (let i = 0; i < 2 && alive + i < 3; i++) {
            const a = c.host.rng.range(0, Math.PI * 2);
            let sx = e.x + Math.cos(a) * 44;
            let sy = e.y + Math.sin(a) * 30;
            if (c.host.blocked(c.feet(sx, sy, e))) {
              sx = e.x;
              sy = e.y;
            }
            const m = c.spawnEnemy('mossling', sx, sy, undefined, undefined);
            m.state = 'chase';
            c.addFx({ kind: 'puff', x: sx, y: sy - 4, life: 14 });
          }
        }
        if (e.t >= 100) {
          e.invuln = false;
          c.setState(e, 'stalk');
          e.data.stalk = 20;
        }
        break;
      }
      case 'dying': {
        e.invuln = true;
        if (e.t % 6 === 0) c.addFx({ kind: 'puff', x: e.x + c.host.rng.range(-14, 14), y: e.y - c.host.rng.range(0, 24), life: 16 });
        if (e.t === 1) c.hitstop = 12;
        if (e.t >= 130) {
          e.dead = true;
          e.deathT = 0;
          c.finishKill(e);
        }
        break;
      }
    }
  },
};

export const ENEMIES: Record<string, EnemyDef> = {
  mossling,
  seedspitter,
  bramble_guard: brambleGuard,
  forgotten_stag: forgottenStag,
};

