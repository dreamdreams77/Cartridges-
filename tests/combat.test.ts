import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { emptyFrame, makeFrame, type Action, type InputFrame } from '../src/input/actions';
import { WORLD_CONTENT } from '../src/content';
import { World } from '../src/world/world';
import type { EnemySpawn, MapDef } from '../src/world/types';
import type { CombatEvent } from '../src/combat/types';
import { METER_MAX, PARRY_WINDOW } from '../src/combat/combat';

const rows = (w: number, h: number, ch: string) => Array.from({ length: h }, () => ch.repeat(w));

function arena(enemies: EnemySpawn[], extra: Partial<MapDef> = {}): World {
  const map: MapDef = {
    id: 'arena',
    name: 'Arena',
    w: 24,
    h: 16,
    ground: rows(24, 16, 'g'),
    look: 'rook',
    props: [],
    blocks: [{ x: 0, y: 0, w: 384, h: 8 }, { x: 0, y: 248, w: 384, h: 8 }, { x: 0, y: 0, w: 8, h: 256 }, { x: 376, y: 0, w: 8, h: 256 }],
    spawns: [{ id: 'a', x: 100, y: 128, facing: 'right' }],
    enemies,
    ...extra,
  };
  const content = { ...WORLD_CONTENT, maps: { ...WORLD_CONTENT.maps, arena: map } };
  const w = new World(content, new Rng(7));
  w.start('arena', 'a');
  w.party.heroes.morrow.unlocked = true;
  w.party.healAll();
  w.banner = 0;
  return w;
}

const events = (w: World): CombatEvent[] => {
  const out: CombatEvent[] = [];
  w.combat.events.on('event', (e) => out.push(e));
  return out;
};
const press = (...a: Action[]): InputFrame => makeFrame({ pressed: a });
const hold = (...a: Action[]): InputFrame => makeFrame({ held: a });
const run = (w: World, n: number, f: InputFrame = emptyFrame()): void => {
  for (let i = 0; i < n; i++) w.update(f);
};
const live = (w: World) => w.combat.enemies.filter((e) => !e.dead);

describe('melee', () => {
  it('a swing hits what is in front and ignores what is behind', () => {
    const w = arena([{ type: 'mossling', x: 120, y: 128 }, { type: 'mossling', x: 70, y: 128 }]);
    const [front, back] = w.combat.enemies;
    w.update(press('attack'));
    run(w, 20);
    expect(front!.hp).toBeLessThan(front!.maxHp);
    expect(back!.hp).toBe(back!.maxHp);
  });

  it('damage follows the attack stat, and one swing hits each target once', () => {
    const w = arena([{ type: 'bramble_guard', x: 110, y: 128 }]);
    const g = w.combat.enemies[0]!;
    g.facing = 'right'; // facing away from the player's hit: guard is "behind" it? no: facing right, hit from left = behind
    g.state = 'recover'; // shield down
    w.update(press('attack'));
    run(w, 14);
    expect(g.maxHp - g.hp).toBe(Math.round(w.combat.stats.atk * 1.0));
  });

  it('three presses chain into the third, fiery strike', () => {
    const w = arena([{ type: 'bramble_guard', x: 112, y: 128 }]);
    const g = w.combat.enemies[0]!;
    g.state = 'recover';
    g.t = -9999;
    const steps: number[] = [];
    w.combat.events.on('event', (e) => e.type === 'swing' && steps.push(e.step));
    for (let i = 0; i < 90 && steps.length < 3; i++) {
      g.state = 'recover';
      g.t = 0;
      w.update(i % 6 === 0 ? press('attack') : emptyFrame());
    }
    expect(steps).toEqual([0, 1, 2]);
    for (let i = 0; i < 20; i++) {
      g.state = 'recover';
      g.t = 0;
      w.update(emptyFrame());
    }
    expect(g.status.burn).toBeGreaterThan(0);
  });

  it('the combo resets if you wait', () => {
    const w = arena([{ type: 'bramble_guard', x: 400, y: 200 }]);
    const steps: number[] = [];
    w.combat.events.on('event', (e) => e.type === 'swing' && steps.push(e.step));
    w.update(press('attack'));
    run(w, 80);
    w.update(press('attack'));
    run(w, 5);
    expect(steps).toEqual([0, 0]);
  });

  it('hits freeze the world for a moment', () => {
    const w = arena([{ type: 'mossling', x: 118, y: 128 }]);
    w.update(press('attack'));
    let froze = false;
    for (let i = 0; i < 16; i++) {
      w.update(emptyFrame());
      if (w.combat.hitstop > 0) froze = true;
    }
    expect(froze).toBe(true);
  });

  it('safe places have no fighting', () => {
    const w = arena([], { safe: true });
    const ev = events(w);
    w.update(press('attack'));
    run(w, 20);
    expect(w.combat.fight.state).toBe('free');
    expect(ev.filter((e) => e.type === 'swing')).toHaveLength(0);
  });
});

describe('killing things', () => {
  it('rewards experience, counts the kill, and drops hearts sometimes', () => {
    const w = arena([{ type: 'mossling', x: 118, y: 128 }]);
    const ev = events(w);
    const m = w.combat.enemies[0]!;
    m.hp = 1;
    w.update(press('attack'));
    run(w, 20);
    expect(m.dead).toBe(true);
    expect(w.counters['kill.mossling']).toBe(1);
    expect(w.party.xp).toBe(4);
    expect(ev.some((e) => e.type === 'kill')).toBe(true);
  });

  it('levels up and reports it', () => {
    const w = arena([{ type: 'mossling', x: 118, y: 128 }]);
    const ev = events(w);
    w.party.xp = 10;
    const m = w.combat.enemies[0]!;
    m.hp = 1;
    w.update(press('attack'));
    run(w, 20);
    expect(w.party.level).toBe(2);
    expect(ev.find((e) => e.type === 'levelUp')).toEqual({ type: 'levelUp', level: 2 });
  });

  it('one-off creatures stay dead after the map is reloaded', () => {
    const w = arena([{ type: 'mossling', x: 118, y: 128, uid: 'lone' }]);
    w.combat.enemies[0]!.hp = 1;
    w.update(press('attack'));
    run(w, 20);
    w.load('arena', 'a');
    expect(live(w)).toHaveLength(0);
  });

  it('a cleared room is remembered and its creatures do not return', () => {
    const w = arena([{ type: 'mossling', x: 118, y: 128, room: 'r1' }]);
    w.combat.enemies[0]!.hp = 1;
    w.update(press('attack'));
    run(w, 20);
    expect(w.flags.has('room.r1.clear')).toBe(true);
    w.load('arena', 'a');
    expect(live(w)).toHaveLength(0);
  });
});

describe('defence', () => {
  it('dodging makes you untouchable for a few frames', () => {
    const w = arena([]);
    w.update(press('dodge'));
    expect(w.combat.fight.state).toBe('dodge');
    const hp = w.party.hp();
    expect(w.combat.hurtPlayer({ x: 140, y: 128 }, 10, 2)).toBe(false);
    expect(w.party.hp()).toBe(hp);
    run(w, 40);
    expect(w.combat.hurtPlayer({ x: 140, y: 128 }, 10, 2)).toBe(true);
    expect(w.party.hp()).toBeLessThan(hp);
  });

  it('dodge moves you, and cannot be spammed', () => {
    const w = arena([]);
    const x0 = w.player.x;
    w.update(makeFrame({ pressed: ['dodge'], held: ['right'] }));
    run(w, 24, hold('right'));
    expect(w.player.x).toBeGreaterThan(x0 + 20);
    // Right after a dodge the next one is not available yet...
    w.update(press('dodge'));
    expect(w.combat.fight.state).toBe('free');
    // ...but it comes back shortly.
    run(w, 20);
    w.update(press('dodge'));
    expect(w.combat.fight.state).toBe('dodge');
  });

  it('a guard raised just in time parries: no damage, meter, and the attacker is stunned', () => {
    const w = arena([{ type: 'mossling', x: 130, y: 128 }]);
    const m = w.combat.enemies[0]!;
    run(w, 1, hold('guard'));
    run(w, 2, hold('guard'));
    const hp = w.party.hp();
    expect(w.combat.fight.guardT).toBeLessThanOrEqual(PARRY_WINDOW);
    expect(w.combat.hurtPlayer({ x: 130, y: 128 }, 12, 3, { attacker: m })).toBe(false);
    expect(w.party.hp()).toBe(hp);
    expect(w.combat.meter).toBeGreaterThan(0);
    expect(m.status.stun).toBeGreaterThan(0);
  });

  it('a late guard only softens the blow, and only from the front', () => {
    const w = arena([]);
    run(w, 30, hold('guard'));
    const hp = w.party.hp();
    w.combat.hurtPlayer({ x: 130, y: 128 }, 20, 3);
    const taken = hp - w.party.hp();
    expect(taken).toBeGreaterThan(0);
    expect(taken).toBeLessThan(6);
    w.combat.fight.invuln = 0;
    const hp2 = w.party.hp();
    w.combat.hurtPlayer({ x: 60, y: 128 }, 20, 3);
    expect(hp2 - w.party.hp()).toBeGreaterThan(10);
  });

  it('after a hit you cannot be hit again straight away', () => {
    const w = arena([]);
    expect(w.combat.hurtPlayer({ x: 140, y: 128 }, 5, 2)).toBe(true);
    expect(w.combat.hurtPlayer({ x: 140, y: 128 }, 5, 2)).toBe(false);
  });

  it('Second Save leaves you standing once per area, then does not', () => {
    const w = arena([]);
    w.party.give('second_save');
    w.party.equipChip('second_save');
    const ev = events(w);
    w.party.heroes.rook.hp = 3;
    w.combat.hurtPlayer({ x: 140, y: 128 }, 50, 2);
    expect(w.party.hp()).toBe(1);
    expect(ev.some((e) => e.type === 'secondSave')).toBe(true);
    w.combat.fight.invuln = 0;
    w.combat.hurtPlayer({ x: 140, y: 128 }, 50, 2);
    expect(w.party.hp()).toBe(0);
  });
});

describe('heroes and the team meter', () => {
  it('with only Malachi, swapping does nothing', () => {
    const w = arena([]);
    w.party.heroes.morrow.unlocked = false;
    w.update(press('next'));
    expect(w.party.active).toBe('rook');
  });

  it('swapping changes who fights, with a cooldown', () => {
    const w = arena([]);
    w.update(press('next'));
    expect(w.party.active).toBe('morrow');
    w.update(press('next'));
    expect(w.party.active).toBe('morrow');
    run(w, 40);
    w.update(press('next'));
    expect(w.party.active).toBe('rook');
  });

  it('Morrow shoots bolts that travel and hit', () => {
    const w = arena([{ type: 'bramble_guard', x: 200, y: 128 }]);
    w.party.active = 'morrow';
    const g = w.combat.enemies[0]!;
    g.state = 'recover';
    run(w, 50, hold('attack'));
    expect(g.hp).toBeLessThan(g.maxHp);
    expect(g.status.shock).toBeGreaterThan(0);
  });

  it('a spark on a burning enemy is an Overload', () => {
    const w = arena([{ type: 'bramble_guard', x: 170, y: 128 }]);
    const ev = events(w);
    w.party.active = 'morrow';
    const g = w.combat.enemies[0]!;
    g.state = 'recover';
    g.status.burn = 100;
    run(w, 40, hold('attack'));
    expect(ev.some((e) => e.type === 'combo' && e.name === 'Overload')).toBe(true);
    expect(g.status.burn).toBe(0);
  });

  it('an ember strike on a shocked enemy is a Short Circuit and stuns it', () => {
    const w = arena([{ type: 'mossling', x: 118, y: 128 }]);
    const ev = events(w);
    const m = w.combat.enemies[0]!;
    m.hp = 200;
    m.maxHp = 200;
    m.status.shock = 100;
    w.combat.damageEnemy(m, { rect: { x: 0, y: 0, w: 1, h: 1 }, damage: 5, kb: 0, dir: { x: 1, y: 0 }, element: 'ember', hitstop: 0, from: { x: 100, y: 128 }, tag: 'melee' }, false);
    expect(ev.some((e) => e.type === 'combo' && e.name === 'Short Circuit')).toBe(true);
    expect(m.status.stun).toBeGreaterThan(0);
  });

  it('fighting fills the meter, and the special spends it', () => {
    const w = arena([{ type: 'bramble_guard', x: 112, y: 128 }]);
    const g = w.combat.enemies[0]!;
    g.state = 'recover';
    w.update(press('attack'));
    run(w, 14);
    expect(w.combat.meter).toBeGreaterThan(0);
    run(w, 40);
    expect(w.combat.fight.state).toBe('free');
    w.combat.meter = METER_MAX;
    g.hp = g.maxHp;
    g.status.burn = 0;
    w.update(press('special'));
    expect(w.combat.meter).toBe(0);
    run(w, 40);
    expect(g.hp).toBeLessThan(g.maxHp - 15);
    expect(g.status.burn).toBeGreaterThan(0);
  });

  it('the special does nothing without a full meter', () => {
    const w = arena([]);
    w.combat.meter = 50;
    w.update(press('special'));
    expect(w.combat.fight.state).toBe('free');
    expect(w.combat.meter).toBe(50);
  });

  it("Morrow's Starfall rains on several enemies", () => {
    const w = arena([{ type: 'mossling', x: 150, y: 100 }, { type: 'mossling', x: 160, y: 150 }]);
    w.party.active = 'morrow';
    w.combat.meter = METER_MAX;
    for (const e of w.combat.enemies) e.state = 'recover';
    w.update(press('special'));
    run(w, 90);
    for (const e of w.combat.enemies) expect(e.hp).toBeLessThan(e.maxHp);
  });

  it('Overclock speeds you up for a while, then has to recharge', () => {
    const w = arena([]);
    w.party.give('overclock');
    w.party.equipChip('overclock');
    w.update(press('chip'));
    expect(w.combat.overclocked).toBe(true);
    w.update(press('chip'));
    expect(w.combat.fight.chipCd).toBeGreaterThan(1000);
    run(w, 400);
    expect(w.combat.overclocked).toBe(false);
  });

  it('a downed hero hands over to the other, and everyone down is a defeat', () => {
    const w = arena([]);
    const ev = events(w);
    w.combat.hurtPlayer({ x: 140, y: 128 }, 999, 2);
    run(w, 70);
    expect(w.party.active).toBe('morrow');
    expect(ev.some((e) => e.type === 'heroDown')).toBe(true);
    w.combat.fight.invuln = 0;
    w.combat.hurtPlayer({ x: 140, y: 128 }, 999, 2);
    run(w, 70);
    expect(ev.some((e) => e.type === 'gameOver')).toBe(true);
  });

  it('a defeat wakes you at the checkpoint with everyone healed', () => {
    const w = arena([{ type: 'mossling', x: 300, y: 200 }]);
    w.checkpoint = { map: 'continue_town', spawn: 'arrival' };
    w.combat.hurtPlayer({ x: 140, y: 128 }, 999, 2);
    run(w, 70);
    w.combat.fight.invuln = 0;
    w.combat.hurtPlayer({ x: 140, y: 128 }, 999, 2);
    run(w, 200);
    expect(w.mapDef.id).toBe('continue_town');
    expect(w.party.hp('rook')).toBe(w.party.stats('rook').maxHp);
    expect(w.party.hp('morrow')).toBe(w.party.stats('morrow').maxHp);
    expect(w.state).toBe('play');
    expect(w.defeated).toBe(false);
  });
});

describe('creatures', () => {
  it('a Mossling notices you, winds up, and leaps at you', () => {
    const w = arena([{ type: 'mossling', x: 150, y: 128 }]);
    const m = w.combat.enemies[0]!;
    const seen = new Set<string>();
    const hp = w.party.hp();
    for (let i = 0; i < 200 && w.party.hp() === hp; i++) {
      w.update(emptyFrame());
      seen.add(m.state);
    }
    expect(seen.has('chase') || seen.has('windup')).toBe(true);
    expect(seen.has('leap')).toBe(true);
    expect(w.party.hp()).toBeLessThan(hp);
  });

  it('a Seedspitter fires a seed that hurts', () => {
    const w = arena([{ type: 'seedspitter', x: 200, y: 128 }]);
    let shot = false;
    const hp = w.party.hp();
    for (let i = 0; i < 160; i++) {
      w.update(emptyFrame());
      if (w.combat.projectiles.some((b) => b.owner === 'enemy')) shot = true;
    }
    expect(shot).toBe(true);
    expect(w.party.hp()).toBeLessThan(hp);
  });

  it('a Bramble Guard shrugs off hits from the front but not from behind', () => {
    const front = arena([{ type: 'bramble_guard', x: 112, y: 128 }]);
    const a = front.combat.enemies[0]!;
    a.state = 'walk';
    a.facing = 'left'; // looking at the player
    front.update(press('attack'));
    run(front, 14);
    const blocked = a.maxHp - a.hp;

    const back = arena([{ type: 'bramble_guard', x: 112, y: 128 }]);
    const b = back.combat.enemies[0]!;
    b.state = 'walk';
    b.facing = 'right'; // looking away
    back.update(press('attack'));
    run(back, 14);
    const open = b.maxHp - b.hp;
    expect(blocked).toBeLessThan(open / 3);
  });

  it('a Bramble Guard drops its shield to swing, which is the opening', () => {
    const w = arena([{ type: 'bramble_guard', x: 120, y: 128 }]);
    const g = w.combat.enemies[0]!;
    const seen: string[] = [];
    for (let i = 0; i < 160; i++) {
      w.update(emptyFrame());
      if (seen[seen.length - 1] !== g.state) seen.push(g.state);
    }
    expect(seen).toContain('windup');
    expect(seen).toContain('slam');
  });

  it('enemies never stand inside walls', () => {
    const w = arena([{ type: 'mossling', x: 20, y: 40 }, { type: 'mossling', x: 24, y: 60 }]);
    for (let i = 0; i < 500; i++) {
      w.update(emptyFrame());
      for (const e of w.combat.enemies) expect(w.walkableAt(e.x, e.y), `step ${i}`).toBe(true);
    }
  });
});

describe('The Forgotten Stag', () => {
  const boss = (): World => arena([{ type: 'forgotten_stag', x: 280, y: 130, uid: 'stag' }]);

  it('cannot be hurt during its entrance, then fights', () => {
    const w = boss();
    const s = w.combat.enemies[0]!;
    expect(s.invuln).toBe(true);
    w.combat.damageEnemy(s, { rect: { x: 0, y: 0, w: 1, h: 1 }, damage: 50, kb: 0, dir: { x: 1, y: 0 }, element: 'none', hitstop: 0, from: { x: 100, y: 128 }, tag: 'melee' }, false);
    expect(s.hp).toBe(s.maxHp);
    run(w, 100);
    expect(s.invuln).toBe(false);
    expect(['stalk', 'charge_windup', 'sweep_windup']).toContain(s.state);
  });

  it('goes through three phases as it is hurt, and calls for help in the second', () => {
    const w = boss();
    const ev = events(w);
    const s = w.combat.enemies[0]!;
    run(w, 100);
    const hit = (n: number) => w.combat.damageEnemy(s, { rect: { x: 0, y: 0, w: 1, h: 1 }, damage: n, kb: 0, dir: { x: 1, y: 0 }, element: 'none', hitstop: 0, from: { x: 100, y: 128 }, tag: 'melee' }, false);
    w.combat.fight.invuln = 99999;
    hit(s.maxHp * 0.36);
    expect(s.phase).toBe(2);
    expect(s.state).toBe('phase');
    run(w, 110);
    expect(w.combat.enemies.filter((e) => e.def.id === 'mossling' && !e.dead).length).toBeGreaterThan(0);
    hit(s.maxHp * 0.35);
    expect(s.phase).toBe(3);
    run(w, 110);
    expect(ev.filter((e) => e.type === 'bossPhase').map((e) => (e as { phase: number }).phase)).toEqual([2, 3]);
  });

  it('dies slowly, drops its reward once, and is remembered', () => {
    const w = boss();
    const ev = events(w);
    const s = w.combat.enemies[0]!;
    run(w, 100);
    w.combat.fight.invuln = 99999;
    w.combat.damageEnemy(s, { rect: { x: 0, y: 0, w: 1, h: 1 }, damage: 9999, kb: 0, dir: { x: 1, y: 0 }, element: 'none', hitstop: 0, from: { x: 100, y: 128 }, tag: 'melee' }, false);
    expect(s.state).toBe('dying');
    expect(ev.some((e) => e.type === 'bossDefeated')).toBe(false);
    run(w, 150);
    expect(ev.filter((e) => e.type === 'bossDefeated')).toHaveLength(1);
    expect(w.flags.has('dead.stag')).toBe(true);
    expect(w.combat.pickups.some((p) => p.item === 'antler_charm')).toBe(true);
    w.load('arena', 'a');
    expect(live(w)).toHaveLength(0);
  });

  it('a charge that hits a wall leaves it dazed and takes extra damage', () => {
    const w = boss();
    const s = w.combat.enemies[0]!;
    run(w, 100);
    // The player stands between the Stag and the east wall, so the charge goes that way.
    w.combat.fight.invuln = 99999;
    w.player.x = 352;
    w.player.y = 128;
    s.x = 230;
    s.y = 128;
    s.vx = 0;
    s.vy = 0;
    w.combat.setState(s, 'charge_windup');
    let dazed = false;
    for (let i = 0; i < 160 && !dazed; i++) {
      w.update(emptyFrame());
      if (s.state === 'dazed') dazed = true;
    }
    expect(dazed).toBe(true);
    expect(s.dazed).toBe(true);
    run(w, 8);
    const before = s.hp;
    w.combat.damageEnemy(s, { rect: { x: 0, y: 0, w: 1, h: 1 }, damage: 10, kb: 0, dir: { x: -1, y: 0 }, element: 'none', hitstop: 0, from: { x: 100, y: 128 }, tag: 'melee' }, false);
    expect(before - s.hp).toBe(15);
    run(w, 100);
    expect(s.dazed).toBe(false);
    expect(s.state).not.toBe('dazed');
  });

  it('is deterministic: the same fight plays out the same way twice', () => {
    const play = () => {
      const w = boss();
      w.combat.fight.invuln = 99999;
      for (let i = 0; i < 600; i++) w.update(i % 40 < 20 ? hold('right') : hold('left', 'attack'));
      const s = w.combat.enemies.find((e) => e.def.boss)!;
      return [s.x, s.y, s.state, s.hp, w.player.x, w.player.y, w.combat.enemies.length];
    };
    expect(play()).toEqual(play());
  });
});

describe('mosslings give you time to get out of the way', () => {
  /** One mossling 40px to the right, about to crouch. Returns whether it hit, for a player who does `act` that many steps after the crouch begins. */
  const jumped = (act: InputFrame, after: number): boolean => {
    const w = arena([{ type: 'mossling', x: 140, y: 128 }]);
    const e = w.combat.enemies[0]!;
    e.state = 'chase';
    let since = -1;
    let hit = false;
    w.combat.events.on('event', (v) => {
      if (v.type === 'telegraph') since = 0;
      if (v.type === 'hitPlayer') hit = true;
    });
    for (let i = 0; i < 200 && e.state !== 'recover'; i++) {
      w.update(since >= after ? act : emptyFrame());
      if (since >= 0) since++;
    }
    expect(e.state).toBe('recover');
    return hit;
  };

  it('standing still gets you hit', () => {
    expect(jumped(emptyFrame(), 0)).toBe(true);
  });

  it('just walking aside is enough, whether you react in a quarter or four tenths of a second', () => {
    for (const after of [15, 18, 21, 24]) for (const way of ['up', 'down'] as const) expect(jumped(hold(way), after), `${way} after ${after} steps`).toBe(false);
  });

  it('never closes in faster than the hero can walk away', () => {
    const w = arena([{ type: 'mossling', x: 170, y: 128 }]);
    const e = w.combat.enemies[0]!;
    e.state = 'chase';
    const x = e.x;
    run(w, 20);
    expect(x - e.x).toBeGreaterThan(4);
    expect(x - e.x).toBeLessThan(20 * 0.6);
  });
});
