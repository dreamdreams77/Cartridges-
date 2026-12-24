import { DIR_VEC, dirFromVec, rectsOverlap, type Dir, type Rect } from '../src/core/types';
import { Rng } from '../src/core/rng';
import { FIRST_MAP, WORLD_CONTENT } from '../src/content';
import { bitOf, moveFromMask, type Action, type InputFrame } from '../src/input/actions';
import { hurtbox, meleeBox, type Enemy } from '../src/combat/combat';
import { SAVE_VERSION, decode, encode } from '../src/save/store';
import { feetRect } from '../src/world/collision';
import { World, npcBody, probeRect } from '../src/world/world';

/**
 * A robot that plays Chapter 1 from the opening office to the Developer's Room using nothing but
 * button presses: it finds its own way round the maps, talks, fights, dies, wakes up and carries on.
 *
 * What to do next is worked out from the story so far each time, never from memory, so the game can
 * be saved, thrown away and loaded at any moment. If a save can ever strand a player, this gets
 * stuck there and says where.
 */
const CELL = 8;
/** This long without getting anywhere, in steps, counts as stuck. */
const STUCK = 60 * 60;

type Goal =
  | { do: 'use'; map: string; id: string }
  | { do: 'talk'; map: string; id: string }
  | { do: 'pickup'; map: string; x: number; y: number }
  /** Defeat things of this type. If none are left, leave and come back: they return. */
  | { do: 'hunt'; map: string; type: string }
  | { do: 'visit'; map: string };

export interface PlayOptions {
  seed?: number;
  /** Close the game and load it again about this often, in steps. */
  reloadEvery?: number;
  maxTicks?: number;
}

export interface PlayResult {
  finished: boolean;
  /** Where and why it gave up, if it did. */
  stuck?: string;
  ticks: number;
  deaths: number;
  reloads: number;
  /** Things that should be impossible, such as a creature inside a wall. */
  problems: string[];
  world: World;
}

/** The whole chapter, side quests included, in an order a curious player might take. */
function nextGoal(w: World): Goal | null {
  const f = (id: string): boolean => w.flags.has(id);
  const has = (id: string, n = 1): boolean => w.party.count(id) >= n;
  const ground = (map: string, id: string): Goal => {
    const p = WORLD_CONTENT.maps[map]?.pickups?.find((x) => x.id === id);
    if (!p) throw new Error(`no pickup ${id} on ${map}`);
    return { do: 'pickup', map, x: p.x, y: p.y };
  };
  const steps: Array<[boolean, () => Goal]> = [
    [f('entered_cartridge'), () => ({ do: 'use', map: 'studio_office', id: 'console' })],
    [f('met_pip'), () => ({ do: 'talk', map: 'continue_town', id: 'pip' })],
    [f('met_mabel'), () => ({ do: 'talk', map: 'continue_town', id: 'mabel' })],
    [f('q.fountain.started'), () => ({ do: 'use', map: 'continue_town', id: 'fountain' })],
    [f('met_tobias'), () => ({ do: 'talk', map: 'continue_town', id: 'tobias' })],
    [f('met_wren'), () => ({ do: 'talk', map: 'forest_edge', id: 'wren' })],
    [f('morrow.joined'), () => ({ do: 'talk', map: 'forest_edge', id: 'morrow' })],
    [f('q.moss.done') || (w.counters['kill.mossling'] ?? 0) - (w.counters['base.moss'] ?? 0) >= 5, () => ({ do: 'hunt', map: 'forest_edge', type: 'mossling' })],
    [f('marker.1'), () => ({ do: 'use', map: 'forest_deep', id: 'marker1' })],
    [f('got.nf1'), () => ground('forest_deep', 'nf1')],
    [f('marker.2'), () => ({ do: 'use', map: 'forest_deep', id: 'marker2' })],
    [f('got.lantern'), () => ground('forest_deep', 'lantern')],
    [f('marker.3'), () => ({ do: 'use', map: 'forest_deep', id: 'marker3' })],
    [f('got.nf2'), () => ground('forest_deep', 'nf2')],
    [f('q.fountain.done') || has('sunseed', 3), () => ({ do: 'hunt', map: 'forest_deep', type: 'seedspitter' })],
    [f('q.markers.done'), () => ({ do: 'talk', map: 'forest_edge', id: 'wren' })],
    [f('q.moss.done'), () => ({ do: 'talk', map: 'continue_town', id: 'tobias' })],
    [f('q.lantern.done'), () => ({ do: 'talk', map: 'continue_town', id: 'pip' })],
    [f('q.fountain.done'), () => ({ do: 'use', map: 'continue_town', id: 'fountain' })],
    [f('chest.overclock'), () => ({ do: 'use', map: 'rootbound_library', id: 'overclock' })],
    [f('chest.second_save'), () => ({ do: 'use', map: 'library_annex', id: 'second_save' })],
    [f('chest.stacks_key'), () => ({ do: 'use', map: 'library_annex', id: 'stacks_key' })],
    [f('room.hall.clear'), () => ({ do: 'hunt', map: 'rootbound_library', type: 'hall' })],
    [f('got.nf3'), () => ground('rootbound_library', 'nf3')],
    [f('door.boss'), () => ({ do: 'use', map: 'rootbound_library', id: 'bossdoor' })],
    [f('dead.stag'), () => ({ do: 'hunt', map: 'stag_hollow', type: 'forgotten_stag' })],
    [f('chapter1.done'), () => ({ do: 'pickup', map: 'stag_hollow', x: 200, y: 180 })],
    [has('antler_charm'), () => {
      const k = w.mapDef.id === 'stag_hollow' ? w.combat.pickups.find((p) => p.item === 'antler_charm') : undefined;
      return k ? { do: 'pickup', map: 'stag_hollow', x: k.x, y: k.y } : { do: 'visit', map: 'stag_hollow' };
    }],
    [f('q.names.done'), () => ({ do: 'talk', map: 'continue_town', id: 'mabel' })],
    [f('hall.opened'), () => ({ do: 'use', map: 'continue_town', id: 'guild' })],
    [f('hall.lit'), () => ({ do: 'use', map: 'guild_hall', id: 'switch' })],
    [f('hall.gift'), () => ({ do: 'use', map: 'guild_hall', id: 'present' })],
    [f('test.saw_secret') || w.mapDef.id === 'developers_room', () => ({ do: 'use', map: 'rootbound_library', id: 'gap' })],
  ];
  return steps.find(([done]) => !done)?.[1]() ?? null;
}

const center = (r: Rect): { x: number; y: number } => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

/** The exit to take from one map toward another. */
function exitToward(from: string, to: string): { rect: Rect; to: string } {
  const first = new Map<string, { rect: Rect; to: string }>();
  const queue = [from];
  const seen = new Set(queue);
  for (let m = queue.shift(); m; m = queue.shift()) {
    for (const e of WORLD_CONTENT.maps[m]?.exits ?? []) {
      if (seen.has(e.to)) continue;
      seen.add(e.to);
      first.set(e.to, first.get(m) ?? e);
      queue.push(e.to);
    }
  }
  const e = first.get(to);
  if (!e) throw new Error(`no way from ${from} to ${to}`);
  return e;
}

class Bot {
  w: World;
  ticks = 0;
  deaths = 0;
  reloads = 0;
  readonly problems = new Set<string>();
  private path: Array<{ x: number; y: number }> = [];
  private pathFor = '';
  private pathAge = 0;
  private lastSwing = 0;
  private lastHp = 0;
  private lastHurt = 0;
  /** Spots tried for the current errand where something else was closer, so A would have used that instead. */
  private wrongSpots = new Set<string>();
  private readonly dice: Rng;
  private untilReload: number;

  constructor(private readonly opts: PlayOptions) {
    this.dice = new Rng((opts.seed ?? 1) * 7919 + 3);
    this.w = this.fresh();
    this.w.start(FIRST_MAP.map, FIRST_MAP.spawn);
    this.untilReload = this.nextReload();
  }

  private fresh(): World {
    const w = new World(WORLD_CONTENT, new Rng(this.opts.seed ?? 1));
    w.textSpeed = 4;
    w.combat.events.on('event', (e) => {
      if (e.type === 'gameOver') this.deaths++;
    });
    return w;
  }

  private nextReload(): number {
    const every = this.opts.reloadEvery;
    return every ? Math.max(1, Math.round(every * (0.3 + this.dice.next() * 1.4))) : Infinity;
  }

  /** Exactly what closing the page and pressing CONTINUE does. */
  private reload(): void {
    const text = encode({ version: SAVE_VERSION, savedAt: 0, playTicks: this.w.playTicks, world: this.w.snapshot() });
    const back = decode(text);
    if (!back.ok) throw new Error(`the save would not load: ${back.reason}`);
    this.w = this.fresh();
    this.w.restore(back.data.world, back.data.playTicks);
    this.reloads++;
    this.pathFor = '';
  }

  /** One simulation step with these buttons. */
  private step(held: Action[] = [], pressed: Action[] = []): void {
    const h = held.reduce((m, a) => m | bitOf(a), 0);
    const p = pressed.reduce((m, a) => m | bitOf(a), 0);
    const frame: InputFrame = { held: h | p, pressed: p, released: 0, move: moveFromMask(h) };
    this.w.update(frame);
    this.ticks++;
    this.inspect();
    // A boss fight starts over when you load, by design, so let it be fought in one sitting.
    if (this.w.combat.enemies.some((e) => e.def.boss && e.state !== 'intro')) return;
    if (--this.untilReload <= 0) {
      this.untilReload = this.nextReload();
      this.reload();
    }
  }

  /** Nobody may ever be inside something solid, and nothing you need may fall where you cannot reach it. */
  private inspect(): void {
    const w = this.w;
    const on = w.mapDef.id;
    if (!w.walkableAt(w.player.x, w.player.y)) this.problems.add(`the player is inside something solid on ${on}`);
    for (const e of w.combat.enemies) if (!e.dead && !e.hidden && w.blocked(w.combat.feet(e.x, e.y, e))) this.problems.add(`a ${e.def.id} (${e.state}) is inside something solid on ${on}`);
    for (const n of w.npcs) if (n.def.wander && !w.walkableAt(n.x, n.y)) this.problems.add(`${n.id} is inside something solid on ${on}`);
  }

  private toward(x: number, y: number): Action[] {
    const p = this.w.player;
    const out: Action[] = [];
    if (x - p.x > 1) out.push('right');
    else if (p.x - x > 1) out.push('left');
    if (y - p.y > 1) out.push('down');
    else if (p.y - y > 1) out.push('up');
    return out;
  }

  /** Breadth-first over an 8 pixel grid, to the nearest standing spot that satisfies `ok`. */
  private findPath(ok: (x: number, y: number) => boolean): Array<{ x: number; y: number }> | null {
    const w = this.w;
    const cols = Math.ceil(w.tiles.pxW / CELL);
    const rows = Math.ceil(w.tiles.pxH / CELL);
    const free = (x: number, y: number): boolean => w.walkableAt(x, y) && !w.npcs.some((n) => rectsOverlap(feetRect(x, y), feetRect(n.x, n.y)));
    const from = new Int32Array(cols * rows).fill(-1);
    const queue: number[] = [];
    const sx = Math.floor(w.player.x / CELL);
    const sy = Math.floor(w.player.y / CELL);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const i = (sy + dy) * cols + sx + dx;
        const x = (sx + dx) * CELL + CELL / 2;
        const y = (sy + dy) * CELL + CELL / 2;
        if (sx + dx < 0 || sy + dy < 0 || sx + dx >= cols || sy + dy >= rows || !free(x, y) || !free((x + w.player.x) / 2, (y + w.player.y) / 2)) continue;
        from[i] = i;
        queue.push(i);
      }
    }
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q] as number;
      const cx = i % cols;
      const cy = Math.floor(i / cols);
      const x = cx * CELL + CELL / 2;
      const y = cy * CELL + CELL / 2;
      if (ok(x, y)) {
        const out = [{ x, y }];
        for (let k = i; from[k] !== k; ) {
          k = from[k] as number;
          out.push({ x: (k % cols) * CELL + CELL / 2, y: Math.floor(k / cols) * CELL + CELL / 2 });
        }
        return out.reverse();
      }
      for (const v of Object.values(DIR_VEC)) {
        const nx = cx + v.x;
        const ny = cy + v.y;
        const n = ny * cols + nx;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || from[n] !== -1) continue;
        if (!free(x + v.x * CELL, y + v.y * CELL) || !free(x + (v.x * CELL) / 2, y + (v.y * CELL) / 2)) continue;
        from[n] = i;
        queue.push(n);
      }
    }
    return null;
  }

  /** Take one step along the way to a spot. True when there. `key` says when the plan must be redrawn. With no way on the grid, edge toward `near`. */
  private walk(key: string, ok: (x: number, y: number) => boolean, near?: { x: number; y: number }): boolean {
    if (this.pathFor !== key || ++this.pathAge > 40) {
      const p = this.findPath(ok);
      this.pathFor = key;
      this.pathAge = 0;
      if (!p) {
        // Perhaps someone is in the way, or it is a tighter corner than the grid can see: look again in a moment.
        for (let i = 0; i < 20 && this.w.state === 'play'; i++) this.step(near ? this.toward(near.x, near.y) : []);
        if (this.w.state !== 'play') this.step();
        this.pathFor = '';
        return false;
      }
      this.path = p;
    }
    const p = this.w.player;
    while (this.path.length > 0 && Math.hypot((this.path[0] as { x: number }).x - p.x, (this.path[0] as { y: number }).y - p.y) < 3) this.path.shift();
    const to = this.path[0];
    if (!to) {
      this.pathFor = '';
      this.step(); // time always passes, even when there is nowhere left to go
      return true;
    }
    this.step(this.toward(to.x, to.y));
    return false;
  }

  private target(goal: Goal): Rect | null {
    if (goal.do === 'talk') {
      const n = this.w.npcs.find((x) => x.id === goal.id);
      return n ? npcBody(n) : null;
    }
    return goal.do === 'use' ? (this.w.interactRects().find((x) => x.id === goal.id)?.rect ?? null) : null;
  }

  private use(goal: Goal & { do: 'use' | 'talk' }): void {
    if (this.w.currentTarget()?.id === goal.id) {
      this.wrongSpots.clear();
      return this.step([], ['confirm']);
    }
    const r = this.target(goal);
    if (!r) throw new Error(`${goal.id} is not on ${this.w.mapDef.id}`);
    const c = center(r);
    const facing = (x: number, y: number): Dir | null => (['up', 'down', 'left', 'right'] as const).find((d) => rectsOverlap(probeRect({ x, y, facing: d }), r)) ?? null;
    const key = `${goal.id}@${Math.round(c.x / 6)},${Math.round(c.y / 6)}`;
    const spot = (x: number, y: number): string => `${key} ${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;
    if (this.walk(key, (x, y) => facing(x, y) !== null && !this.wrongSpots.has(spot(x, y)))) {
      const p = this.w.player;
      const d = facing(p.x, p.y) ?? dirFromVec(c.x - p.x, c.y - p.y, 'up');
      if (p.facing === d) this.wrongSpots.add(spot(p.x, p.y));
      this.step([d]);
    }
  }

  private reach(e: Enemy): boolean {
    const p = this.w.player;
    const step = this.w.combat.hero.melee?.[0];
    const hb = hurtbox(e, e.def.hurt.w, e.def.hurt.h);
    if (!step) {
      // Shots go straight, so line up first. If they keep missing, something is in the way: get closer.
      const lined = Math.min(Math.abs(e.x - p.x), Math.abs(e.y - p.y)) < 6 && Math.hypot(e.x - p.x, e.y - p.y) < 90;
      if (e.hp !== this.lastHp) this.lastHurt = this.ticks;
      this.lastHp = e.hp;
      return lined && (this.ticks - this.lastHurt) % 400 < 200;
    }
    return rectsOverlap(meleeBox(p, dirFromVec(e.x - p.x, e.y - p.y, p.facing), step), hb);
  }

  /** Not a good fighter: walk up, swing, and usually roll away from a wind-up. */
  private fight(e: Enemy): void {
    const p = this.w.player;
    const f = this.w.combat.fight;
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    const d = Math.hypot(dx, dy);
    if (/windup|aim/.test(e.state) && e.t === 14 && d < 70 && f.state !== 'dodge' && this.dice.next() < 0.7) return this.step([dirFromVec(-dy, dx, 'left')], ['dodge']);
    if (this.w.combat.meter >= 100 && d < 40) return this.step([], ['special']);
    if (this.reach(e)) {
      const face = dirFromVec(dx, dy, p.facing);
      if (this.ticks - this.lastSwing < 9) return this.step([face]);
      this.lastSwing = this.ticks;
      return this.step([face], ['attack']);
    }
    if (this.walk(`e${e.id}@${Math.round(e.x / 12)},${Math.round(e.y / 12)}`, (x, y) => Math.hypot(e.x - x, e.y - y) < 14, e)) this.step(this.toward(e.x, e.y));
  }

  private nearest(ok: (e: Enemy) => boolean): Enemy | undefined {
    const p = this.w.player;
    return this.w.combat.enemies.filter((e) => !e.dead && !e.hidden && ok(e)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  }

  private leaveBy(e: { rect: Rect; to: string }): void {
    const c = center(e.rect);
    const there = this.walk(`exit.${e.to}`, (x, y) => rectsOverlap(feetRect(x, y), e.rect) || Math.hypot(c.x - x, c.y - y) < CELL);
    // Close enough for the grid is not always through the door: keep walking, as anyone would.
    if (there && this.w.state === 'play') this.step(this.toward(c.x, c.y));
  }

  /** Decide on, and play, at least one step. */
  act(goal: Goal): void {
    const w = this.w;
    if (w.state === 'dialogue') return this.step([], this.ticks % 4 === 0 ? ['confirm'] : []);
    if (w.state !== 'play' || w.combat.fight.state === 'down') return this.step();

    const boss = w.combat.enemies.find((e) => e.def.boss && !e.dead);
    const threat = this.nearest((e) => Math.hypot(e.x - w.player.x, e.y - w.player.y) < 40);
    if (!boss && threat && this.reach(threat)) return this.fight(threat);

    if (w.mapDef.id !== goal.map) return this.leaveBy(exitToward(w.mapDef.id, goal.map));
    switch (goal.do) {
      case 'use':
      case 'talk':
        return this.use(goal);
      case 'pickup':
        this.walk(`at${Math.round(goal.x)},${Math.round(goal.y)}`, (x, y) => Math.hypot(goal.x - x, goal.y - y + 6) < 9, { x: goal.x, y: goal.y + 6 });
        return;
      case 'visit':
        return this.step();
      case 'hunt': {
        const drop = w.combat.pickups.find((k) => k.kind === 'item');
        if (drop) {
          this.walk(`drop${Math.round(drop.x)},${Math.round(drop.y)}`, (x, y) => Math.hypot(drop.x - x, drop.y - y + 6) < 9, { x: drop.x, y: drop.y + 6 });
          return;
        }
        const prey = this.nearest((e) => e.def.id === goal.type || e.room === goal.type);
        if (prey) return this.fight(prey);
        if (boss) return this.step();
        return this.leaveBy(w.mapDef.exits?.[0] as { rect: Rect; to: string });
      }
    }
  }
}

export function playChapter(opts: PlayOptions = {}): PlayResult {
  const bot = new Bot(opts);
  const max = opts.maxTicks ?? 60 * 60 * 60;
  let progress = '';
  let since = 0;
  const done = (finished: boolean, stuck?: string): PlayResult => ({ finished, stuck, ticks: bot.ticks, deaths: bot.deaths, reloads: bot.reloads, problems: [...bot.problems], world: bot.w });
  while (bot.ticks < max) {
    const w = bot.w;
    const goal = nextGoal(w);
    if (!goal) return done(true);
    const now = `${JSON.stringify(goal)} ${w.mapDef.id} ${w.counters['kill.any'] ?? 0} ${bot.deaths}`;
    if (now !== progress) {
      progress = now;
      since = bot.ticks;
    }
    if (bot.ticks - since > STUCK) {
      return done(false, `${goal.do} ${'id' in goal ? goal.id : 'type' in goal ? goal.type : ''} on ${goal.map}: standing at ${Math.round(w.player.x)},${Math.round(w.player.y)} on ${w.mapDef.id}, state ${w.state}/${w.combat.fight.state}`);
    }
    bot.act(goal);
  }
  return done(false, 'ran out of time');
}
