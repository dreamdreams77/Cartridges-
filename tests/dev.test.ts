import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { ACTIONS, bitOf, type InputFrame } from '../src/input/actions';
import { WORLD_CONTENT } from '../src/content';
import { World } from '../src/world/world';
import { decode, encode, SAVE_VERSION } from '../src/save/store';
import { createDevApi, type DevHost } from '../src/dev/console';
import { fnv1a, packFrame, Recorder, simulate, stateHash, worldFromSave, type Recording } from '../src/dev/replay';

const C = WORLD_CONTENT;

/** A button-mashing player: holds a direction for a while, taps things now and then. */
function monkey(seed: number, steps: number): InputFrame[] {
  const r = new Rng(seed);
  const out: InputFrame[] = [];
  let held = 0;
  let prev = 0;
  let dir = 0;
  const dirs = [bitOf('up'), bitOf('down'), bitOf('left'), bitOf('right')];
  for (let i = 0; i < steps; i++) {
    if (i % 24 === 0) dir = dirs[r.int(4)] as number | 0;
    if (i % 24 === 0 && r.chance(0.3)) dir |= dirs[r.int(4)] as number;
    let h = dir;
    for (const a of ['attack', 'dodge', 'guard', 'special', 'chip', 'confirm', 'prev', 'next'] as const) if (r.chance(0.04)) h |= bitOf(a);
    held = h;
    const pressed = held & ~prev;
    const released = ~held & prev;
    prev = held;
    const x = ((held & dirs[3]!) !== 0 ? 1 : 0) - ((held & dirs[2]!) !== 0 ? 1 : 0);
    const y = ((held & dirs[1]!) !== 0 ? 1 : 0) - ((held & dirs[0]!) !== 0 ? 1 : 0);
    const k = x !== 0 && y !== 0 ? Math.SQRT1_2 : 1;
    out.push({ held, pressed, released, move: { x: x * k, y: y * k } });
  }
  return out;
}

function startSave(map: string, spawn: string): Recording['start'] {
  const w = new World(C, new Rng(7));
  w.start(map, spawn);
  return w.snapshot();
}

describe('determinism', () => {
  it('the same start and the same inputs always end in the same state', () => {
    const rec: Recording = { format: 'cz-replay-1', start: startSave('forest_deep', 'from_edge'), frames: monkey(11, 1800).map(packFrame) };
    const a = simulate(C, rec);
    const b = simulate(C, rec);
    expect(a.hash).toBe(b.hash);
    expect(a.world.tick).toBe(b.world.tick);
  });

  it('is sensitive: different inputs give a different state', () => {
    const start = startSave('forest_deep', 'from_edge');
    const one = simulate(C, { format: 'cz-replay-1', start, frames: monkey(1, 900).map(packFrame) });
    const two = simulate(C, { format: 'cz-replay-1', start, frames: monkey(2, 900).map(packFrame) });
    expect(one.hash).not.toBe(two.hash);
  });

  it('a different random seed in the save changes how the world plays out', () => {
    const start = startSave('forest_deep', 'from_edge');
    const frames = monkey(5, 900).map(packFrame);
    const a = simulate(C, { format: 'cz-replay-1', start, frames });
    const b = simulate(C, { format: 'cz-replay-1', start: { ...start, rng: start.rng + 1 }, frames });
    expect(a.hash).not.toBe(b.hash);
  });

  it('survives a trip through the save format', () => {
    const start = startSave('rootbound_library', 'entrance');
    const frames = monkey(3, 1200).map(packFrame);
    const direct = simulate(C, { format: 'cz-replay-1', start, frames });
    const text = encode({ version: SAVE_VERSION, savedAt: 0, playTicks: 0, world: start });
    const back = decode(text);
    if (!back.ok) throw new Error('decode failed');
    const viaSave = simulate(C, { format: 'cz-replay-1', start: back.data.world, frames });
    expect(viaSave.hash).toBe(direct.hash);
  });

  it('a recording survives JSON, as it would pasted from the console', () => {
    const rec: Recording = { format: 'cz-replay-1', start: startSave('continue_town', 'arrival'), frames: monkey(9, 600).map(packFrame) };
    const copy = JSON.parse(JSON.stringify(rec)) as Recording;
    expect(simulate(C, copy).hash).toBe(simulate(C, rec).hash);
  });

  it('the hash function is stable', () => {
    expect(fnv1a('cartridge zero')).toBe(fnv1a('cartridge zero'));
    expect(fnv1a('a')).not.toBe(fnv1a('b'));
    expect(fnv1a('')).toBe('811c9dc5');
  });
});

describe('soak: a button-masher on every map', () => {
  for (const [id, def] of Object.entries(C.maps)) {
    it(`${id}: nothing breaks, nobody ends up inside a wall`, () => {
      for (const sp of def.spawns) {
        const w = new World(C, new Rng(31));
        w.start(id, sp.id);
        const frames = monkey(100 + def.spawns.indexOf(sp), 1500);
        for (const f of frames) {
          w.update(f);
          const p = w.player;
          expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
          expect(p.x).toBeGreaterThanOrEqual(0);
          expect(p.y).toBeGreaterThanOrEqual(0);
          expect(p.x).toBeLessThanOrEqual(w.tiles.pxW);
          expect(p.y).toBeLessThanOrEqual(w.tiles.pxH);
          // Never inside a wall or a shut door. (Mid-fade the next map is loading, so skip those steps.)
          if (w.state === 'play' || w.state === 'dialogue') expect(w.walkableAt(p.x, p.y), `${id}/${sp.id} step ${w.tick} at ${p.x.toFixed(1)},${p.y.toFixed(1)}`).toBe(true);
          for (const e of w.combat.enemies) expect(Number.isFinite(e.x) && Number.isFinite(e.y) && Number.isFinite(e.hp)).toBe(true);
          expect(Number.isFinite(w.party.hp())).toBe(true);
        }
        // Whatever it did, the world must still be able to save itself and load that save.
        const text = encode({ version: SAVE_VERSION, savedAt: 0, playTicks: w.playTicks, world: w.snapshot() });
        const back = decode(text);
        expect(back.ok).toBe(true);
        if (back.ok) worldFromSave(C, back.data.world);
      }
    });
  }

  it('standing still in a fight is survivable: the world wakes you at a checkpoint, not in a crash', () => {
    const w = new World(C, new Rng(1));
    w.start('stag_hollow', 'arrival');
    const idle: InputFrame = { held: 0, pressed: 0, released: 0, move: { x: 0, y: 0 } };
    for (let i = 0; i < 3600; i++) w.update(idle);
    expect(Number.isFinite(w.party.hp())).toBe(true);
    expect(w.walkableAt(w.player.x, w.player.y)).toBe(true);
  });
});

describe('developer console', () => {
  function host(): { api: ReturnType<typeof createDevApi>; world: World } {
    const world = new World(C, new Rng(5));
    world.start('continue_town', 'arrival');
    const h: DevHost = { content: C, recorder: new Recorder(), world: () => world };
    return { api: createDevApi(h), world };
  }

  it('lists maps and items, and says what it does', () => {
    const { api } = host();
    expect(api.help()).toContain('cz.warp');
    expect(api.maps()).toContain('stag_hollow');
    expect(api.items()).toContain('pips_lantern');
  });

  it('warps, and explains itself when you mistype', () => {
    const { api, world } = host();
    expect(api.warp('forest_edge')).toContain('forest_edge');
    expect(world.mapDef.id).toBe('forest_edge');
    expect(() => api.warp('narnia')).toThrow(/Known:/);
    expect(() => api.warp('forest_edge', 'nowhere')).toThrow(/Spawns:/);
  });

  it('gives items, levels up, heals, unlocks and sets flags through the normal game rules', () => {
    const { api, world } = host();
    api.give('pips_lantern');
    expect(world.party.count('pips_lantern')).toBe(1);
    expect(() => api.give('not_an_item')).toThrow(/Known:/);
    api.levelUp(2);
    expect(world.party.level).toBe(3);
    api.levelUp(99);
    expect(world.party.level).toBe(5);
    world.party.damage(5);
    api.heal();
    expect(world.party.hp()).toBe(world.party.stats('rook').maxHp);
    api.unlock('morrow');
    expect(world.party.heroes.morrow.unlocked).toBe(true);
    api.flag('test.flag');
    expect(api.flags('test.')).toEqual(['test.flag']);
    api.flag('test.flag', false);
    expect(api.flags('test.')).toEqual([]);
    expect(api.quests().length).toBeGreaterThan(0);
  });

  it('god mode stops damage and is never saved', () => {
    const { api, world } = host();
    world.load('forest_edge', 'from_town');
    api.god(true);
    const before = world.party.hp();
    world.combat.hurtPlayer({ x: 0, y: 0 }, 50, 1);
    expect(world.party.hp()).toBe(before);
    api.god(false);
    world.combat.hurtPlayer({ x: 0, y: 0 }, 50, 1);
    expect(world.party.hp()).toBeLessThan(before);
    expect(JSON.stringify(world.snapshot())).not.toContain('god');
  });

  it('records, stops, verifies', () => {
    const rec = new Recorder();
    const world = new World(C, new Rng(5));
    world.start('forest_edge', world.content.maps['forest_edge']!.spawns[0]!.id);
    const api = createDevApi({ content: C, recorder: rec, world: () => world });
    api.record();
    for (const f of monkey(4, 300)) {
      rec.push(f);
      world.update(f);
    }
    const out = api.stop();
    expect(typeof out).toBe('object');
    const r = out as Recording;
    expect(r.frames).toHaveLength(300);
    expect(r.hash).toBe(stateHash(world));
    expect(api.verify(r)).toContain('Identical');
    expect(api.stop()).toBe('Not recording.');
  });

  it('says so on the title screen instead of throwing something cryptic', () => {
    const api = createDevApi({ content: C, recorder: new Recorder(), world: () => null });
    expect(() => api.where()).toThrow(/Start or continue/);
    expect(api.maps().length).toBeGreaterThan(5);
  });
});

describe('inputs', () => {
  it('every action has its own bit', () => {
    const bits = new Set(ACTIONS.map((a) => bitOf(a)));
    expect(bits.size).toBe(ACTIONS.length);
  });
});

describe('build info', () => {
  it('is injected at build time and says something true', async () => {
    const { buildInfo } = await import('../src/dev/build');
    const b = buildInfo();
    expect(b.commit.length).toBeGreaterThan(0);
    expect(b.sourceLines).toBeGreaterThan(5000);
    expect(b.sourceFiles).toBeGreaterThan(30);
    expect(b.testLines).toBeGreaterThan(1000);
    // The game really has no runtime dependencies: package.json lists none.
    expect(b.runtimeDependencies).toBe(0);
  });

  it('the desk in the Developer\'s Room shows it, in plain words', async () => {
    const { buildLines, buildInfo } = await import('../src/dev/build');
    const desk = C.dialogues['dev_desk']!;
    const text = desk.lines.map((l) => l.text).join('\n');
    expect(text).toContain(buildInfo().commit);
    expect(text).toContain('cz.help()');
    expect(buildLines({ ...buildInfo(), runtimeDependencies: 2 }).join(' ')).toContain('2 runtime dependencies');
  });
});
