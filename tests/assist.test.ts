import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { emptyFrame, isHeld, isPressed, makeFrame, type Action, type InputFrame } from '../src/input/actions';
import { InputManager } from '../src/input/manager';
import { WORLD_CONTENT } from '../src/content';
import { World, ASSIST_TALK_RADIUS } from '../src/world/world';
import { ASSIST_MELEE, ASSIST_RANGED, meleeBox } from '../src/combat/combat';
import { HEROES } from '../src/combat/heroes';
import { packFrame, unpackFrame } from '../src/dev/replay';
import { DEFAULT_SETTINGS, sanitize } from '../src/core/settings';
import type { EnemySpawn, MapDef } from '../src/world/types';

const rows = (w: number, h: number, ch: string) => Array.from({ length: h }, () => ch.repeat(w));

function arena(enemies: EnemySpawn[]): World {
  const map: MapDef = {
    id: 'arena',
    name: 'Arena',
    w: 24,
    h: 16,
    ground: rows(24, 16, 'g'),
    look: 'rook',
    props: [],
    blocks: [{ x: 0, y: 0, w: 384, h: 8 }, { x: 0, y: 248, w: 384, h: 8 }, { x: 0, y: 0, w: 8, h: 256 }, { x: 376, y: 0, w: 8, h: 256 }],
    spawns: [{ id: 'a', x: 100, y: 128, facing: 'up' }],
    enemies,
  };
  const content = { ...WORLD_CONTENT, maps: { ...WORLD_CONTENT.maps, arena: map } };
  const w = new World(content, new Rng(7));
  w.start('arena', 'a');
  w.party.heroes.morrow.unlocked = true;
  w.party.healAll();
  w.banner = 0;
  return w;
}

const withAssist = (f: InputFrame): InputFrame => ({ ...f, assist: true });
const press = (...a: Action[]): InputFrame => makeFrame({ pressed: a });
/** What the touch A button sends: confirm and attack together. */
const aButton = (): InputFrame => press('confirm', 'attack');
const idle = (w: World, n: number): void => {
  for (let i = 0; i < n; i++) w.update(emptyFrame());
};
const freeze = (w: World): void => {
  for (const e of w.combat.enemies) e.def = { ...e.def, update() {} };
};

describe('aim assist: melee', () => {
  it('with assist on and a neutral stick, a swing turns toward the nearest enemy in reach', () => {
    const w = arena([{ type: 'mossling', x: 100, y: 108 }]); // 20px above, hero faces up... turn it away first
    w.player.facing = 'right';
    freeze(w);
    w.update(withAssist(press('attack')));
    expect(w.combat.fight.state).toBe('attack');
    expect(w.player.facing).toBe('up');
  });

  it('without the assist flag the same swing goes the way the hero faces (keyboard and gamepad are untouched)', () => {
    const w = arena([{ type: 'mossling', x: 100, y: 108 }]);
    w.player.facing = 'right';
    freeze(w);
    w.update(press('attack'));
    expect(w.combat.fight.state).toBe('attack');
    expect(w.player.facing).toBe('right');
  });

  it('does nothing for an enemy beyond ASSIST_MELEE', () => {
    const w = arena([{ type: 'mossling', x: 100 + ASSIST_MELEE + 12, y: 128 }]);
    w.player.facing = 'up';
    freeze(w);
    w.update(withAssist(press('attack')));
    expect(w.player.facing).toBe('up');
  });

  it('a held direction always wins over assist', () => {
    const w = arena([{ type: 'mossling', x: 100, y: 108 }]);
    freeze(w);
    w.update(withAssist(makeFrame({ pressed: ['attack'], held: ['right'] })));
    expect(w.player.facing).toBe('right');
  });

  it('picks the nearest of several enemies', () => {
    const w = arena([{ type: 'mossling', x: 100, y: 96 }, { type: 'mossling', x: 118, y: 128 }]);
    w.player.facing = 'left';
    freeze(w);
    w.update(withAssist(press('attack')));
    expect(w.player.facing).toBe('right');
  });

  it('assist only changes aim: damage dealt by a swing is the same with and without it', () => {
    const hits = (assist: boolean): number => {
      const w = arena([{ type: 'mossling', x: 118, y: 128 }]);
      w.player.facing = 'right'; // already facing it, so the aim is identical either way
      freeze(w);
      const e = w.combat.enemies[0];
      const hp0 = e?.hp ?? 0;
      const f = press('attack');
      w.update(assist ? withAssist(f) : f);
      idle(w, 30);
      return hp0 - (e?.hp ?? 0);
    };
    expect(hits(true)).toBe(hits(false));
    expect(hits(true)).toBeGreaterThan(0);
  });
});

describe('aim assist: ranged', () => {
  it('Morrow shoots toward the nearest enemy within ASSIST_RANGED when the stick is neutral', () => {
    const w = arena([{ type: 'mossling', x: 100 + 90, y: 128 }]);
    w.party.active = 'morrow';
    w.player.facing = 'up';
    freeze(w);
    expect(ASSIST_RANGED).toBeGreaterThan(90);
    w.update(withAssist(makeFrame({ pressed: ['attack'], held: ['attack'] })));
    expect(w.player.facing).toBe('right');
    expect(w.combat.fight.shotDir.x).toBeGreaterThan(0.9);
  });

  it('is off without the flag', () => {
    const w = arena([{ type: 'mossling', x: 100 + 90, y: 128 }]);
    w.party.active = 'morrow';
    w.player.facing = 'up';
    freeze(w);
    w.update(makeFrame({ pressed: ['attack'], held: ['attack'] }));
    expect(w.player.facing).toBe('up');
  });
});

describe('A button: talk or fight', () => {
  /** Hero standing under Wren in the forest, facing her, with one mossling close by. */
  function beside(enemyDx: number | null): World {
    const w = new World(WORLD_CONTENT, new Rng(3));
    w.start('forest_edge', 'from_town');
    w.banner = 0;
    w.combat.enemies.length = 0;
    const wren = w.npcs.find((n) => n.id === 'wren');
    if (!wren) throw new Error('wren moved');
    w.player.x = wren.x;
    w.player.y = wren.y + 16;
    w.player.facing = 'up';
    if (enemyDx !== null) {
      w.combat.spawnEnemy('mossling', wren.x + enemyDx, wren.y + 16);
      freeze(w);
    }
    return w;
  }

  it('with nobody hostile close, A talks (unchanged)', () => {
    const w = beside(null);
    w.update(withAssist(aButton()));
    expect(w.state).toBe('dialogue');
  });

  it('with an enemy within ASSIST_TALK_RADIUS and assist on, A fights instead', () => {
    const w = beside(ASSIST_TALK_RADIUS - 10);
    w.update(withAssist(aButton()));
    expect(w.state).toBe('play');
    expect(w.combat.fight.state).toBe('attack');
  });

  it('with the same enemy and assist OFF, A still talks, exactly as before', () => {
    const w = beside(ASSIST_TALK_RADIUS - 10);
    w.update(aButton());
    expect(w.state).toBe('dialogue');
  });

  it('an enemy outside the radius does not stop A from talking', () => {
    const w = beside(ASSIST_TALK_RADIUS + 20);
    w.update(withAssist(aButton()));
    expect(w.state).toBe('dialogue');
  });

  it('confirm alone (a tap on the person) always talks, even with an enemy close', () => {
    const w = beside(ASSIST_TALK_RADIUS - 10);
    w.update(withAssist(press('confirm')));
    expect(w.state).toBe('dialogue');
  });
});

describe('World.currentTarget and interactRects', () => {
  it('names what confirm would open, and nothing when nothing is in front', () => {
    const w = new World(WORLD_CONTENT, new Rng(3));
    w.start('forest_edge', 'from_town');
    w.combat.enemies.length = 0;
    const wren = w.npcs.find((n) => n.id === 'wren');
    if (!wren) throw new Error('wren moved');
    w.player.x = wren.x;
    w.player.y = wren.y + 16;
    w.player.facing = 'up';
    expect(w.currentTarget()).toEqual({ kind: 'npc', id: 'wren' });
    w.player.facing = 'down';
    expect(w.currentTarget()).toBeNull();
  });

  it('currentTarget is read-only: asking does not start anything or move the prompt', () => {
    const w = new World(WORLD_CONTENT, new Rng(3));
    w.start('forest_edge', 'from_town');
    const before = JSON.stringify(w.snapshot());
    w.currentTarget();
    expect(JSON.stringify(w.snapshot())).toBe(before);
    expect(w.state).toBe('play');
  });

  it('lists every interactable on a map as a rectangle', () => {
    const w = new World(WORLD_CONTENT, new Rng(3));
    w.start('studio_office', 'start');
    const rects = w.interactRects();
    expect(rects.length).toBeGreaterThan(3);
    for (const r of rects) {
      expect(r.rect.w).toBeGreaterThan(0);
      expect(r.rect.h).toBeGreaterThan(0);
    }
    expect(rects.some((r) => r.kind === 'interact' && r.id === 'console')).toBe(true);
  });
});

describe('meleeBox', () => {
  const step = { reach: 22, width: 20 };
  it('sits in front of the hero, for every facing', () => {
    const p = { x: 100, y: 100 };
    const r = meleeBox(p, 'right', step);
    expect(r.x).toBeGreaterThanOrEqual(p.x);
    expect(r.w).toBe(22);
    expect(r.h).toBe(20);
    expect(meleeBox(p, 'left', step).x + 22).toBeLessThanOrEqual(p.x);
    expect(meleeBox(p, 'up', step).y + 22).toBeLessThanOrEqual(p.y);
    expect(meleeBox(p, 'down', step).h).toBe(22);
  });

  it('Malachi first swing reaches an enemy whose body is 20px away and misses one 40px away', () => {
    const rook = HEROES.rook.melee?.[0];
    if (!rook) throw new Error('no melee');
    const near = meleeBox({ x: 100, y: 100 }, 'right', rook);
    expect(near.x + near.w).toBeGreaterThan(100 + 20);
    expect(near.x + near.w).toBeLessThan(100 + 40);
  });
});

describe('InputManager assist flag', () => {
  it('is absent by default and present only after setAssist(true)', () => {
    const m = new InputManager();
    expect(m.snapshot().assist).toBeUndefined();
    m.setAssist(true);
    expect(m.snapshot().assist).toBe(true);
    m.setAssist(false);
    expect(m.snapshot().assist).toBeUndefined();
  });

  it('survives releaseAll (a tab blur must not change the player\'s settings)', () => {
    const m = new InputManager();
    m.setAssist(true);
    m.releaseAll();
    expect(m.snapshot().assist).toBe(true);
  });

  it('pulse is a press and release in one step', () => {
    const m = new InputManager();
    m.pulse('confirm');
    const f = m.snapshot();
    expect(isPressed(f, 'confirm')).toBe(true);
    expect(isHeld(f, 'confirm')).toBe(false);
    const g = m.snapshot();
    expect(g.pressed).toBe(0);
    expect(g.held).toBe(0);
  });
});

describe('replays carry the assist flag', () => {
  it('a frame without assist packs to the same five numbers as before', () => {
    const p = packFrame(press('attack'));
    expect(p.length).toBe(5);
    expect(unpackFrame(p).assist).toBeUndefined();
  });

  it('a frame with assist round-trips', () => {
    const p = packFrame(withAssist(press('attack')));
    expect(p[5]).toBe(1);
    expect(unpackFrame(p).assist).toBe(true);
  });
});

describe('settings for touch', () => {
  it('defaults: drag steering and aim assist on', () => {
    expect(DEFAULT_SETTINGS.touchSteer).toBe('drag');
    expect(DEFAULT_SETTINGS.aimAssist).toBe(true);
  });

  it('keeps valid values and repairs invalid ones', () => {
    expect(sanitize({ touchSteer: 'stick', aimAssist: false }).touchSteer).toBe('stick');
    expect(sanitize({ touchSteer: 'stick', aimAssist: false }).aimAssist).toBe(false);
    expect(sanitize({ touchSteer: 'banana', aimAssist: 'yes' }).touchSteer).toBe('drag');
    expect(sanitize({ touchSteer: 'banana', aimAssist: 'yes' }).aimAssist).toBe(true);
  });

  it('an old saved settings object without these fields gets the defaults', () => {
    const s = sanitize({ music: 0.3 });
    expect(s.touchSteer).toBe('drag');
    expect(s.aimAssist).toBe(true);
    expect(s.music).toBe(0.3);
  });
});
