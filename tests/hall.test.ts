import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { makeFrame } from '../src/input/actions';
import { World } from '../src/world/world';
import { WORLD_CONTENT as C } from '../src/content';
import { chairLine, dedicationLines, tagLines } from '../src/content/gift';
import { TRACKS, parsePattern } from '../src/audio/music';
import type { Dir } from '../src/core/types';

const idle = makeFrame({});
const A = makeFrame({ pressed: ['confirm'] });
const up = makeFrame({ held: ['up'] });
const PEOPLE = ['pip', 'mabel', 'tobias', 'wren'] as const;
const MET = PEOPLE.map((p) => `met_${p}`);

function world(map: string, spawn: string, flags: string[] = []): World {
  const w = new World(C, new Rng(7));
  for (const f of flags) w.flags.add(f);
  w.start(map, spawn);
  run(w, 60);
  return w;
}
function run(w: World, n: number, frame = idle): void {
  for (let i = 0; i < n; i++) w.update(frame);
}
/** Read a conversation to the end and let whatever it causes happen. */
function finish(w: World): string[] {
  const said: string[] = [];
  for (let i = 0; i < 2000 && w.dialogue; i++) {
    const t = w.dialogue.def.lines[w.dialogue.index]?.text ?? '';
    if (said[said.length - 1] !== t) said.push(t);
    w.update(i % 4 === 0 ? A : idle);
  }
  run(w, 60);
  return said;
}
/** Stand somewhere sensible next to a thing, press A, and say which words came up. */
function use(w: World, id: string): string | undefined {
  const r = C.maps[w.mapDef.id]?.interacts?.find((i) => i.id === id)?.rect;
  if (!r) throw new Error(`nothing called ${id}`);
  const spots: Array<[number, number, Dir]> = [];
  for (let d = 0; d <= 14; d += 2) {
    for (let k = 0; k <= 8; k++) {
      spots.push([r.x + (r.w * k) / 8, r.y + r.h + d, 'up'], [r.x - d, r.y + (r.h * k) / 8, 'right'], [r.x + r.w + d, r.y + (r.h * k) / 8, 'left'], [r.x + (r.w * k) / 8, r.y - d, 'down']);
    }
  }
  for (const [x, y, facing] of spots) {
    if (!w.walkableAt(x, y)) continue;
    Object.assign(w.player, { x, y, facing });
    if (w.currentTarget()?.id !== id) continue;
    w.update(A);
    return w.dialogue?.def.id;
  }
  throw new Error(`${id} cannot be used from anywhere`);
}
function talk(w: World, id: string): string | undefined {
  const n = w.npcs.find((p) => p.id === id);
  if (!n) throw new Error(`${id} is not here`);
  for (const [dx, dy, facing] of [[0, 16, 'up'], [-16, 0, 'right'], [16, 0, 'left'], [0, -14, 'down']] as const) {
    if (!w.walkableAt(n.x + dx, n.y + dy)) continue;
    Object.assign(w.player, { x: n.x + dx, y: n.y + dy, facing });
    if (w.currentTarget()?.id !== id) continue;
    w.update(A);
    return w.dialogue?.def.id;
  }
  throw new Error(`${id} cannot be talked to`);
}
const here = (w: World): string[] => w.npcs.map((n) => n.id).sort();

describe('the Guild Hall door', () => {
  const atDoor = (flags: string[]): World => {
    const w = world('continue_town', 'from_guild', flags);
    w.npcs.length = 0;
    Object.assign(w.player, { x: 376, y: 108, facing: 'up' });
    return w;
  };

  it('is static until the Stag is remembered, and nothing lets you in', () => {
    const w = atDoor([]);
    run(w, 90, up);
    expect(w.mapDef.id).toBe('continue_town');
    expect(use(w, 'guild')).toBe('town_guild');
    finish(w);
    expect(w.mapDef.id).toBe('continue_town');
  });

  it('opens the first time you walk up to it, not only when you press A', () => {
    const w = atDoor(['dead.stag']);
    run(w, 30, up);
    expect(w.dialogue?.def.id).toBe('town_guild_restored');
    finish(w);
    expect(w.mapDef.id).toBe('guild_hall');
  });

  it('opens with A too, and after that it is just a door, both ways and by both means', () => {
    const w = atDoor(['dead.stag']);
    expect(use(w, 'guild')).toBe('town_guild_restored');
    finish(w);
    expect(w.mapDef.id).toBe('guild_hall');
    for (let i = 0; i < 200 && w.mapDef.id === 'guild_hall'; i++) w.update(makeFrame({ held: ['down'] }));
    expect(w.mapDef.id).toBe('continue_town');
    run(w, 60);
    expect(w.dialogue).toBeNull();
    run(w, 90, up);
    expect(w.mapDef.id).toBe('guild_hall');
    expect(w.dialogue).toBeNull();
    const again = atDoor(['dead.stag', 'hall.opened']);
    expect(use(again, 'guild')).toBeUndefined();
    run(again, 60);
    expect(again.mapDef.id).toBe('guild_hall');
  });
});

describe('the switch', () => {
  it('turns a dark empty hall into a party', () => {
    const w = world('guild_hall', 'door', ['dead.stag', 'hall.opened', ...MET]);
    expect(here(w)).toEqual([]);
    expect(w.mood).toBeNull();
    expect(use(w, 'present')).toBe('hall_present_dark');
    finish(w);
    expect(w.party.count('cool_cat_charm')).toBe(0);
    expect(use(w, 'switch')).toBe('hall_light');
    for (let i = 0; i < 600 && !w.flags.has('hall.cheer'); i++) w.update(i % 4 === 0 ? A : idle);
    expect(w.flags.has('hall.cheer')).toBe(true);
    expect(here(w)).toEqual([...PEOPLE].sort());
    expect(TRACKS[w.mood?.music ?? '']).toBeDefined();
    expect(w.mood?.tint.alpha).toBeLessThan(w.mapDef.tint?.alpha ?? 0);
  });

  it('works from the tree as well as from the wall', () => {
    const w = world('guild_hall', 'door', ['dead.stag', 'hall.opened']);
    expect(use(w, 'tree')).toBe('hall_light');
  });

  it('a game closed at the very moment the lights come on opens with them on', () => {
    const w = world('guild_hall', 'door', ['dead.stag', 'hall.opened', ...MET]);
    use(w, 'switch');
    for (let i = 0; i < 600 && w.dialogue; i++) w.update(i % 4 === 0 ? A : idle);
    const back = new World(C, new Rng(1));
    back.restore(JSON.parse(JSON.stringify(w.snapshot())));
    expect(back.mapDef.id).toBe('guild_hall');
    expect(back.mood?.music).toBe('carol');
    expect(here(back)).toEqual([...PEOPLE].sort());
  });
});

describe('the people', () => {
  const lit = ['dead.stag', 'hall.opened', 'hall.lit', 'hall.cheer', 'heard.mabel.stag'];

  it('nobody is ever in two places, or nowhere, whoever you have met', () => {
    for (let mask = 0; mask < 16; mask++) {
      const met = MET.filter((_, i) => mask & (1 << i));
      for (const base of [['dead.stag'], lit]) {
        const seen = ['continue_town', 'forest_edge', 'guild_hall'].flatMap((m) => {
          const w = world(m, C.maps[m]?.spawns[0]?.id ?? '', [...base, ...met, 'morrow.joined']);
          return here(w);
        });
        expect(seen.sort(), `${met.join() || 'nobody'} met`).toEqual([...PEOPLE].sort());
      }
    }
  });

  it('each of them has something to say about it', () => {
    for (const p of PEOPLE) {
      const w = world('guild_hall', 'door', [...lit, ...MET]);
      expect(talk(w, p)).toBe(`${p}_hall`);
    }
  });

  it('a quest left unfinished can still be handed in here', () => {
    const cases = [
      { who: 'pip', quest: 'lantern', give: () => ['pips_lantern', 1] as const, reward: 'lantern_patch' },
      { who: 'mabel', quest: 'names', give: () => ['name_fragment', 3] as const, reward: 'quill_charm' },
      { who: 'tobias', quest: 'moss', give: () => null, reward: 'leafcutter' },
      { who: 'wren', quest: 'markers', give: () => null, reward: 'reed_staff' },
    ];
    for (const c of cases) {
      const w = world('guild_hall', 'door', [...lit, ...MET, `q.${c.quest}.started`, 'marker.1', 'marker.2', 'marker.3']);
      w.counters['kill.mossling'] = 5;
      const g = c.give();
      if (g) w.party.give(g[0], g[1]);
      w.refreshQuests();
      expect(talk(w, c.who), c.quest).toBe(`${c.who}_turnin`);
      finish(w);
      expect(w.flags.has(`q.${c.quest}.done`), c.quest).toBe(true);
      expect(w.party.count(c.reward), c.quest).toBe(1);
    }
  });

  it('someone you never met is where you would first find them, and joins the party next time', () => {
    const w = world('continue_town', 'arrival', [...lit, 'met_pip', 'met_mabel', 'met_wren']);
    expect(here(w)).toEqual(['tobias']);
    expect(talk(w, 'tobias')).toBe('tobias_first');
    finish(w);
    expect(here(w), 'does not vanish while you are looking').toEqual(['tobias']);
    w.load('guild_hall', 'door');
    expect(here(w)).toContain('tobias');
  });
});

describe('the present', () => {
  const lit = ['dead.stag', 'hall.opened', 'hall.lit', 'hall.cheer', ...MET];

  it('carries the dedication, gives the charm once, and adds a chair', () => {
    const w = world('guild_hall', 'door', lit);
    expect(use(w, 'table')).toBe('hall_table');
    finish(w);
    expect(use(w, 'present')).toBe('hall_present');
    const said = finish(w);
    for (const l of dedicationLines().filter((x) => x !== '')) expect(said).toContain(l);
    expect(w.party.count('cool_cat_charm')).toBe(1);
    expect(use(w, 'table')).toBe('hall_table_seven');
    finish(w);
    expect(use(w, 'present')).toBe('hall_present_open');
    finish(w);
    expect(w.party.count('cool_cat_charm')).toBe(1);
  });

  it('the chair never appears on top of someone standing there', () => {
    const w = world('guild_hall', 'door', lit);
    // Anywhere the present can be opened from has to be clear of where the chair lands.
    use(w, 'present');
    finish(w);
    expect(w.walkableAt(w.player.x, w.player.y)).toBe(true);
  });

  it('still makes sense with the personal parts left empty', () => {
    expect(tagLines([])).toHaveLength(1);
    expect(chairLine('')).toContain('yours');
    expect(chairLine('Sam')).toContain('Sam');
  });
});

describe('everything in the hall', () => {
  it('answers when you press A, dark or lit', () => {
    for (const flags of [['dead.stag'], ['dead.stag', 'hall.lit', 'hall.cheer'], ['dead.stag', 'hall.lit', 'hall.cheer', 'hall.gift', ...MET]]) {
      for (const i of C.maps.guild_hall?.interacts ?? []) {
        const w = world('guild_hall', 'door', flags);
        expect(use(w, i.id), i.id).toMatch(/^hall_/);
      }
    }
  });

  it('and it answers from right in front of it, where a person would stand', () => {
    for (const i of C.maps.guild_hall?.interacts ?? []) {
      const w = world('guild_hall', 'door', ['dead.stag']);
      const x = i.rect.x + i.rect.w / 2;
      let y = i.rect.y + i.rect.h;
      while (!w.walkableAt(x, y) && y < i.rect.y + i.rect.h + 12) y++;
      Object.assign(w.player, { x, y, facing: 'up' });
      expect(w.currentTarget()?.id, `${i.id} from ${x},${y}`).toBe(i.id);
    }
  });

  it('nobody gets between you and anything, however long the party goes on', () => {
    const w = world('guild_hall', 'door', ['dead.stag', 'hall.lit', 'hall.cheer', ...MET]);
    run(w, 3000);
    expect(w.npcs).toHaveLength(4);
    for (const i of C.maps.guild_hall?.interacts ?? []) {
      for (const n of w.npcs) {
        const body = { x: n.x - 8, y: n.y - 24, w: 16, h: 24 };
        const over = body.x < i.rect.x + i.rect.w && body.x + body.w > i.rect.x && body.y < i.rect.y + i.rect.h && body.y + body.h > i.rect.y;
        expect(over, `${n.id} is in front of ${i.id}`).toBe(false);
      }
      const x = i.rect.x + i.rect.w / 2;
      let y = i.rect.y + i.rect.h;
      while (!w.walkableAt(x, y) && y < i.rect.y + i.rect.h + 12) y++;
      Object.assign(w.player, { x, y, facing: 'up' });
      expect(w.currentTarget()?.id, i.id).toBe(i.id);
    }
  });

  it('the carol keeps time: every voice is the same sixteen bars long', () => {
    for (const v of TRACKS.carol?.voices ?? []) expect(parsePattern(v.pattern).length).toBe(16 * 8);
  });
});
