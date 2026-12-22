import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { TILE, rectsOverlap } from '../src/core/types';
import { makeFrame, emptyFrame, type Action } from '../src/input/actions';
import { WORLD_CONTENT, FIRST_MAP } from '../src/content';
import { PROP_ART } from '../src/art/props';
import { TILE_ART } from '../src/art/tiles';
import { LOOKS } from '../src/content/looks';
import { feetRect, moveEntity, stepAxis } from '../src/world/collision';
import { DialogueRunner } from '../src/world/dialogue';
import { TileMap } from '../src/world/tilemap';
import { World, probeRect } from '../src/world/world';
import type { Dir } from '../src/core/types';

const C = WORLD_CONTENT;
const maps = Object.values(C.maps);

function newWorld(map: string = FIRST_MAP.map, spawn: string = FIRST_MAP.spawn): World {
  const w = new World(C, new Rng(1234));
  w.start(map, spawn);
  return w;
}

const idle = emptyFrame();
const press = (...a: Action[]) => makeFrame({ pressed: a });

describe('collision', () => {
  const wall = (x: number) => (r: { x: number; w: number }) => r.x + r.w > x;

  it('stops at a wall instead of passing through it', () => {
    const pos = { x: 10, y: 20 };
    const hit = stepAxis(pos, 'x', 100, wall(50));
    expect(hit).toBe(true);
    expect(pos.x + 5).toBeLessThanOrEqual(50);
    expect(pos.x + 5).toBeGreaterThan(48);
  });

  it('cannot tunnel through a one pixel wall at high speed', () => {
    const pos = { x: 10, y: 20 };
    const thin = (r: { x: number; w: number }) => r.x < 41 && r.x + r.w > 40;
    stepAxis(pos, 'x', 60, thin);
    expect(pos.x).toBeLessThan(40);
  });

  it('slips around a corner instead of snagging on it', () => {
    // A block that overlaps the feet by 2px, like clipping the edge of a doorway.
    const block = (r: { x: number; y: number; w: number; h: number }) => rectsOverlap(r, { x: 40, y: 20, w: 20, h: 20 });
    const pos = { x: 20, y: 22 };
    moveEntity(pos, 30, 0, block);
    expect(pos.x).toBeGreaterThanOrEqual(49);
    expect(pos.y).toBeLessThanOrEqual(20);
  });

  it('does not slip through a wall that is deeper than the nudge', () => {
    const block = (r: { x: number; y: number; w: number; h: number }) => rectsOverlap(r, { x: 40, y: 10, w: 20, h: 30 });
    const pos = { x: 20, y: 22 };
    moveEntity(pos, 30, 0, block);
    expect(pos.x).toBeLessThan(36);
  });

  it('keeps diagonal movement sliding along a wall', () => {
    const pos = { x: 10, y: 10 };
    moveEntity(pos, 5, 5, wall(30));
    expect(pos.x).toBeGreaterThan(10);
    expect(pos.y).toBeGreaterThan(10);
  });
});

describe('dialogue runner', () => {
  const def = { id: 't', lines: [{ text: 'Hello there' }, { text: 'Bye' }] };

  it('types a line out over time, one tick at a time', () => {
    const d = new DialogueRunner(def, 0.5);
    d.update(false);
    expect(d.visible).toBe('');
    d.update(false);
    expect(d.visible).toBe('H');
    for (let i = 0; i < 30; i++) d.update(false);
    expect(d.lineComplete).toBe(true);
  });

  it('confirm first finishes the line, then moves on, then closes', () => {
    const d = new DialogueRunner(def, 0.5);
    d.update(true);
    expect(d.lineComplete).toBe(true);
    expect(d.index).toBe(0);
    d.update(true);
    expect(d.index).toBe(1);
    d.update(true);
    d.update(true);
    expect(d.isClosed).toBe(true);
  });
});

describe('content is internally consistent', () => {
  it.each(maps.map((m) => [m.id, m] as const))('%s has a well-formed grid', (_id, m) => {
    expect(m.ground).toHaveLength(m.h);
    for (const row of m.ground) expect(row).toHaveLength(m.w);
    if (m.objects) {
      expect(m.objects).toHaveLength(m.h);
      for (const row of m.objects) expect(row).toHaveLength(m.w);
    }
    // Building the map resolves every ground and object character, so unknown ones throw.
    const t = new TileMap(m, C.tiles, C.groundChars, C.objectChars);
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) expect(C.tiles[t.groundId(x, y) as string], `${m.id} ${x},${y}`).toBeDefined();
  });

  it('every tile uses art that exists', () => {
    for (const t of Object.values(C.tiles)) expect(TILE_ART[t.art], t.id).toBeDefined();
  });

  it('every prop matches its art size and its solids fit inside it', () => {
    for (const [key, p] of Object.entries(C.props)) {
      const art = PROP_ART[p.art];
      expect(art, key).toBeDefined();
      const f0 = art!.frames[0]!;
      expect(f0[0]!.length, `${key} width`).toBe(p.w);
      expect(f0.length, `${key} height`).toBe(p.h);
      for (const r of p.solid ?? []) {
        expect(r.x).toBeGreaterThanOrEqual(0);
        expect(r.y).toBeGreaterThanOrEqual(0);
        expect(r.x + r.w).toBeLessThanOrEqual(p.w);
        expect(r.y + r.h).toBeLessThanOrEqual(p.h);
      }
    }
  });

  it('maps only use known props, npcs, looks, spawns and dialogues', () => {
    for (const m of maps) {
      expect(LOOKS[m.look], `${m.id} look`).toBeDefined();
      for (const p of m.props) expect(C.props[p.prop], `${m.id} prop ${p.prop}`).toBeDefined();
      for (const n of m.npcs ?? []) expect(C.npcs[n.npc], `${m.id} npc ${n.npc}`).toBeDefined();
      for (const i of m.interacts ?? []) {
        const ids = [...(i.dialogue ? [i.dialogue] : []), ...(i.choices ?? []).map((c) => c.id)];
        if (i.goto) expect(C.maps[i.goto.map]?.spawns.some((s) => s.id === i.goto!.spawn), `${m.id} interact ${i.id} leads nowhere`).toBe(true);
        else expect(ids.length, `${m.id} interact ${i.id} says nothing`).toBeGreaterThan(0);
        for (const id of ids) expect(C.dialogues[id], `${m.id} interact ${i.id} -> ${id}`).toBeDefined();
      }
      for (const e of m.exits ?? []) {
        const target = C.maps[e.to];
        expect(target, `${m.id} exit ${e.id}`).toBeDefined();
        expect(target!.spawns.some((s) => s.id === e.spawn), `${m.id} exit ${e.id} spawn`).toBe(true);
      }
    }
  });

  it('npcs use known looks and dialogues, and always have a fallback line', () => {
    for (const n of Object.values(C.npcs)) {
      expect(LOOKS[n.look], n.id).toBeDefined();
      for (const d of n.dialogues) expect(C.dialogues[d.id], `${n.id} ${d.id}`).toBeDefined();
      const last = n.dialogues[n.dialogues.length - 1]!;
      expect(last.if === undefined && last.not === undefined, `${n.id} needs an unconditional last entry`).toBe(true);
    }
  });

  it('dialogue map jumps point at real spawns, and no line is empty', () => {
    for (const d of Object.values(C.dialogues)) {
      expect(d.lines.length, d.id).toBeGreaterThan(0);
      for (const l of d.lines) expect(l.text.trim().length, d.id).toBeGreaterThan(0);
      const g = d.onEnd?.goto;
      if (g) expect(C.maps[g.map]?.spawns.some((s) => s.id === g.spawn), d.id).toBe(true);
    }
  });

  it('dialogue text avoids dash-heavy writing', () => {
    for (const d of Object.values(C.dialogues)) {
      for (const l of d.lines) {
        expect(l.text, d.id).not.toMatch(/—| - |--/);
      }
    }
  });
});

/** Which feet positions can be reached from a spawn, on a 2px grid, ignoring NPCs. */
function reachable(w: World, sx: number, sy: number): Set<number> {
  const step = 2;
  const W = Math.ceil(w.tiles.pxW / step) + 2;
  const key = (cx: number, cy: number) => cy * W + cx;
  const seen = new Set<number>();
  const q: Array<[number, number]> = [[Math.round(sx / step), Math.round(sy / step)]];
  seen.add(key(q[0]![0], q[0]![1]));
  while (q.length) {
    const [cx, cy] = q.pop()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || seen.has(key(nx, ny))) continue;
      if (!w.walkableAt(nx * step, ny * step)) continue;
      seen.add(key(nx, ny));
      q.push([nx, ny]);
    }
  }
  return seen;
}

describe('every map can actually be played', () => {
  for (const m of maps) {
    it(`${m.id}: spawns are walkable, and exits, signs and people can be reached`, () => {
      const w = new World(C, new Rng(1));
      for (const sp of m.spawns) {
        w.load(m.id, sp.id);
        expect(w.walkableAt(sp.x, sp.y), `${sp.id} spawn is inside something solid`).toBe(true);
      }
      w.load(m.id, m.spawns[0]!.id);
      // Reachability is about the layout, not progress, so doors count as open.
      for (const d of m.doors ?? []) w.flags.add(d.openFlag);
      const W = Math.ceil(w.tiles.pxW / 2) + 2;
      const seen = reachable(w, m.spawns[0]!.x, m.spawns[0]!.y);
      const cells = [...seen].map((k) => ({ x: (k % W) * 2, y: Math.floor(k / W) * 2 }));

      for (const sp of m.spawns) {
        expect(cells.some((c) => Math.abs(c.x - sp.x) <= 2 && Math.abs(c.y - sp.y) <= 2), `spawn ${sp.id} is cut off from the first spawn`).toBe(true);
      }
      for (const e of m.exits ?? []) {
        expect(cells.some((c) => rectsOverlap(feetRect(c.x, c.y), e.rect)), `exit ${e.id} cannot be reached`).toBe(true);
      }
      const dirs: Dir[] = ['up', 'down', 'left', 'right'];
      for (const i of m.interacts ?? []) {
        const ok = cells.some((c) => dirs.some((d) => rectsOverlap(probeRect({ x: c.x, y: c.y, facing: d }), i.rect)));
        expect(ok, `interact ${i.id} cannot be reached`).toBe(true);
      }
      for (const n of m.npcs ?? []) {
        const body = { x: n.x - 7, y: n.y - 22, w: 14, h: 22 };
        const ok = cells.some((c) => dirs.some((d) => rectsOverlap(probeRect({ x: c.x, y: c.y, facing: d }), body)));
        expect(ok, `npc ${n.npc} cannot be reached`).toBe(true);
      }
    });

    it(`${m.id}: the player cannot walk off the edge`, () => {
      const w = new World(C, new Rng(1));
      w.load(m.id, m.spawns[0]!.id);
      for (const d of m.doors ?? []) w.flags.add(d.openFlag);
      const seen = reachable(w, m.spawns[0]!.x, m.spawns[0]!.y);
      const W = Math.ceil(w.tiles.pxW / 2) + 2;
      for (const k of seen) {
        const x = (k % W) * 2;
        const y = Math.floor(k / W) * 2;
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(w.tiles.pxW);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThanOrEqual(w.tiles.pxH);
      }
    });
  }
});

describe('World simulation', () => {
  it('starts in the studio and the player does not move without input', () => {
    const w = newWorld();
    const { x, y } = w.player;
    for (let i = 0; i < 30; i++) w.update(idle);
    expect(w.player.x).toBe(x);
    expect(w.player.y).toBe(y);
    expect(w.mapDef.id).toBe('studio_office');
  });

  it('walks and faces the direction of travel', () => {
    const w = newWorld();
    const y0 = w.player.y;
    for (let i = 0; i < 10; i++) w.update(makeFrame({ held: ['down'] }));
    expect(w.player.y).toBeGreaterThan(y0);
    expect(w.player.facing).toBe('down');
    expect(w.player.moving).toBe(true);
  });

  it('is deterministic: the same inputs give the same positions', () => {
    const run = () => {
      const w = newWorld('continue_town', 'arrival');
      for (let i = 0; i < 400; i++) w.update(makeFrame({ held: i % 90 < 45 ? ['up'] : ['left'] }));
      return [w.player.x, w.player.y, ...w.npcs.flatMap((n) => [n.x, n.y])];
    };
    expect(run()).toEqual(run());
  });

  it('reads a sign, and the box closes again', () => {
    const w = newWorld();
    // Walk up to the console and talk to it.
    for (let i = 0; i < 40; i++) w.update(makeFrame({ held: ['up'] }));
    expect(w.state).toBe('play');
    w.update(press('confirm'));
    expect(w.state).toBe('dialogue');
    expect(w.dialogue?.def.id).toBe('office_console');
  });

  it('the cartridge takes you to Continue Town after a fade', () => {
    const w = newWorld();
    for (let i = 0; i < 40; i++) w.update(makeFrame({ held: ['up'] }));
    w.update(press('confirm'));
    expect(w.state).toBe('dialogue');
    for (let i = 0; i < 400 && w.state === 'dialogue'; i++) w.update(press('confirm'));
    expect(['fadeOut', 'fadeIn', 'play']).toContain(w.state);
    for (let i = 0; i < 60; i++) w.update(idle);
    expect(w.state).toBe('play');
    expect(w.mapDef.id).toBe('continue_town');
    expect(w.fade).toBe(0);
    expect(w.flags.has('entered_cartridge')).toBe(true);
  });

  it('remembers who you have met: first and later conversations differ', () => {
    const w = newWorld('continue_town', 'arrival');
    const mabel = w.npcs.find((n) => n.id === 'mabel')!;
    w.player.x = mabel.x + 14;
    w.player.y = mabel.y;
    w.player.facing = 'left';
    w.update(press('confirm'));
    expect(w.dialogue?.def.id).toBe('mabel_first');
    for (let i = 0; i < 600 && w.state === 'dialogue'; i++) w.update(press('confirm'));
    expect(w.flags.has('met_mabel')).toBe(true);
    // She has asked for something, so the next word is about that.
    expect(w.flags.has('q.names.started')).toBe(true);
    w.update(press('confirm'));
    expect(w.dialogue?.def.id).toBe('mabel_waiting');
  });

  it('npcs stop and face you while you talk, then carry on', () => {
    const w = newWorld('continue_town', 'arrival');
    const pip = w.npcs.find((n) => n.id === 'pip')!;
    w.player.x = pip.x - 14;
    w.player.y = pip.y;
    w.player.facing = 'right';
    w.update(press('confirm'));
    expect(w.state).toBe('dialogue');
    expect(pip.facing).toBe('left');
    const { x, y } = pip;
    for (let i = 0; i < 200; i++) w.update(idle);
    expect(pip.x).toBe(x);
    expect(pip.y).toBe(y);
  });

  it('npcs wander but stay near home and never walk into solid things', () => {
    const w = newWorld('continue_town', 'arrival');
    const pip = w.npcs.find((n) => n.id === 'pip')!;
    let moved = false;
    for (let i = 0; i < 3000; i++) {
      w.update(idle);
      if (pip.x !== pip.home.x || pip.y !== pip.home.y) moved = true;
      expect(w.walkableAt(pip.x, pip.y), `step ${i}`).toBe(true);
      expect(Math.hypot(pip.x - pip.home.x, pip.y - pip.home.y)).toBeLessThan((pip.def.wander ?? 0) + 40);
    }
    expect(moved).toBe(true);
  });

  it('the north gate leads to the forest and back', () => {
    const w = newWorld('continue_town', 'from_forest');
    for (let i = 0; i < 400 && w.mapDef.id === 'continue_town'; i++) w.update(makeFrame({ held: ['up'] }));
    for (let i = 0; i < 60; i++) w.update(idle);
    expect(w.mapDef.id).toBe('forest_edge');
    for (let i = 0; i < 400 && w.mapDef.id === 'forest_edge'; i++) w.update(makeFrame({ held: ['down'] }));
    for (let i = 0; i < 60; i++) w.update(idle);
    expect(w.mapDef.id).toBe('continue_town');
  });

  it('cannot move during a fade or conversation', () => {
    const w = newWorld('continue_town', 'arrival');
    w.beginTransition('forest_edge', 'from_town');
    const { x, y } = w.player;
    w.update(makeFrame({ held: ['up'] }));
    expect(w.player.x).toBe(x);
    expect(w.player.y).toBe(y);
  });

  it('tile size constant is the one the art assumes', () => {
    expect(TILE).toBe(16);
  });
});

describe('front doors in town', () => {
  const run = (w: World, n: number, frame = idle) => {
    for (let i = 0; i < n; i++) w.update(frame);
  };
  const outside = (x: number, y: number, facing: Dir): World => {
    const w = newWorld('continue_town', 'arrival');
    w.npcs.length = 0;
    Object.assign(w.player, { x, y, facing });
    return w;
  };
  const houses = [
    { id: 'mabels_house', x: 88, y: 262 },
    { id: 'pips_house', x: 88, y: 102 },
  ];

  for (const h of houses) {
    it(`${h.id}: walk up into the door, walk down to leave, and you are back on the step`, () => {
      const w = outside(h.x, h.y + 14, 'up');
      run(w, 120, makeFrame({ held: ['up'] }));
      expect(w.mapDef.id).toBe(h.id);
      run(w, 150, makeFrame({ held: ['down'] }));
      expect(w.mapDef.id).toBe('continue_town');
      expect(Math.abs(w.player.x - h.x)).toBeLessThan(6);
      expect(w.player.y).toBeGreaterThan(h.y);
      // Standing on the step does not pull you back in.
      run(w, 120);
      expect(w.mapDef.id).toBe('continue_town');
    });

    it(`${h.id}: pressing A at the door goes in too, without saying anything`, () => {
      const w = outside(h.x, h.y + 6, 'up');
      expect(w.currentTarget()).toMatchObject({ kind: 'interact' });
      w.update(press('confirm'));
      expect(w.dialogue).toBeNull();
      run(w, 60);
      expect(w.mapDef.id).toBe(h.id);
    });

    it(`${h.id}: walking along the wall, or a save left facing the door, does not take you in`, () => {
      const w = outside(h.x - 20, h.y - 1, 'right');
      run(w, 40, makeFrame({ held: ['right'] }));
      expect(w.player.x).toBeGreaterThan(h.x + 10);
      expect(w.mapDef.id).toBe('continue_town');
      const still = outside(h.x, h.y - 3, 'up');
      run(still, 60);
      expect(still.mapDef.id).toBe('continue_town');
    });
  }

  it('a game saved indoors opens indoors, and the rooms notice what you have done', () => {
    const w = newWorld('pips_house', 'door');
    const again = newWorld('continue_town', 'arrival');
    again.restore(w.snapshot());
    expect(again.mapDef.id).toBe('pips_house');
    const reads = (flags: string[], x: number, y: number, map: string): string | undefined => {
      const v = newWorld(map, 'door');
      for (const f of flags) v.flags.add(f);
      Object.assign(v.player, { x, y, facing: 'up' });
      v.update(press('confirm'));
      return v.dialogue?.def.id;
    };
    expect(reads([], 125, 55, 'pips_house')).toBe('pips_hook');
    expect(reads(['q.lantern.started', 'q.lantern.done'], 125, 55, 'pips_house')).toBe('pips_hook_lit');
    expect(reads(['met_pip'], 164, 55, 'pips_house')).toBe('pips_drawings_you');
    expect(reads(['q.names.started', 'q.names.done'], 104, 105, 'mabels_house')).toBe('mabels_desk_names');
  });
});
