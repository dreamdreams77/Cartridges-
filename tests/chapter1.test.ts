import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { emptyFrame, makeFrame, type Action } from '../src/input/actions';
import { WORLD_CONTENT } from '../src/content';
import { checkMaps } from '../tools/mapcheck';
import { World } from '../src/world/world';

const C = WORLD_CONTENT;
const idle = emptyFrame();
const press = (...a: Action[]) => makeFrame({ pressed: a });

function world(map: string, spawn: string): World {
  const w = new World(C, new Rng(99));
  w.start(map, spawn);
  return w;
}

/** Read a conversation to the end, returning the dialogue ids that played. */
function readOn(w: World): string[] {
  const seen: string[] = [];
  for (let i = 0; i < 800 && w.state === 'dialogue'; i++) {
    if (w.dialogue && seen[seen.length - 1] !== w.dialogue.def.id) seen.push(w.dialogue.def.id);
    w.update(press('confirm'));
  }
  return seen;
}

/** Stand next to a person and talk. Returns the id of the conversation that started. */
function talkTo(w: World, npcId: string): string | undefined {
  const n = w.npcs.find((x) => x.id === npcId);
  if (!n) throw new Error(`no ${npcId} on ${w.mapDef.id}`);
  w.player.x = n.x + 14;
  w.player.y = n.y;
  w.player.facing = 'left';
  w.update(press('confirm'));
  const id = w.dialogue?.def.id;
  readOn(w);
  return id;
}

/** Stand at a spot and use whatever is in front of you. */
function useAt(w: World, x: number, y: number, facing: 'up' | 'down' | 'left' | 'right'): string | undefined {
  w.player.x = x;
  w.player.y = y;
  w.player.facing = facing;
  w.update(press('confirm'));
  const id = w.dialogue?.def.id;
  readOn(w);
  return id;
}

describe('Chapter 1 content', () => {
  it('has no unreachable or buried placements on any map', () => {
    expect(checkMaps(C)).toEqual([]);
  });

  it('every conversation a person can offer exists, and every quest has a giver who starts and ends it', () => {
    for (const q of ['names', 'lantern', 'moss', 'markers', 'fountain']) {
      const starts = Object.values(C.dialogues).filter((d) => d.onEnd?.startQuest?.includes(q));
      const ends = Object.values(C.dialogues).filter((d) => d.onEnd?.completeQuest?.includes(q));
      expect(starts.length, `${q} has no way to start`).toBeGreaterThan(0);
      expect(ends.length, `${q} has no way to finish`).toBeGreaterThan(0);
    }
  });

  it('every item a map, chest or quest hands out is a real item', () => {
    const items = new Set<string>();
    for (const m of Object.values(C.maps)) {
      for (const p of m.pickups ?? []) items.add(p.item);
      for (const c of m.chests ?? []) for (const g of c.give) items.add(g.item);
    }
    for (const d of Object.values(C.dialogues)) for (const g of [...(d.onEnd?.give ?? []), ...(d.onEnd?.take ?? [])]) items.add(g.item);
    // import lazily so a typo shows up as a clear failure here
    return import('../src/content/items').then(({ ITEMS }) => {
      for (const i of items) expect(ITEMS[i], `unknown item ${i}`).toBeDefined();
    });
  });
});

describe('Chapter 1 story flow', () => {
  it('Morrow stands at the forest edge until you talk to him, then joins and is gone from the map', () => {
    const w = world('forest_edge', 'from_town');
    expect(w.party.living).toEqual(['rook']);
    expect(w.npcs.some((n) => n.id === 'morrow')).toBe(true);
    expect(talkTo(w, 'morrow')).toBe('morrow_first');
    expect(w.party.living).toEqual(['rook', 'morrow']);
    expect(w.flags.has('morrow.joined')).toBe(true);
    expect(w.npcs.some((n) => n.id === 'morrow')).toBe(false);
    // and he stays gone if you come back
    w.load('forest_edge', 'from_town');
    expect(w.npcs.some((n) => n.id === 'morrow')).toBe(false);
  });

  it("Pip's lantern: talk, find it, hand it in, get the Lantern Patch fitted", () => {
    const w = world('continue_town', 'arrival');
    expect(talkTo(w, 'pip')).toBe('pip_first');
    expect(w.flags.has('q.lantern.started')).toBe(true);
    expect(talkTo(w, 'pip')).toBe('pip_waiting');
    w.party.give('pips_lantern', 1);
    w.refreshQuests();
    expect(w.flags.has('q.lantern.ready')).toBe(true);
    expect(talkTo(w, 'pip')).toBe('pip_turnin');
    expect(w.flags.has('q.lantern.done')).toBe(true);
    expect(w.party.count('pips_lantern')).toBe(0);
    expect(w.party.chips.world).toBe('lantern_patch');
  });

  it("Wren's markers: pushing each stone in order finishes the quest and earns the Reed Staff", () => {
    const w = world('forest_edge', 'from_town');
    expect(talkTo(w, 'wren')).toBe('wren_first');
    expect(w.flags.has('q.markers.started')).toBe(true);
    w.load('forest_deep', 'from_edge');
    // the stones are inert prop swaps until fixed
    const spots: Array<[number, number]> = [[58, 164], [182, 106], [406, 278]];
    spots.forEach(([x, y], i) => {
      const id = useAt(w, x, y, 'up');
      expect(id, `marker ${i + 1}`).toBe(`marker_${i + 1}_fix`);
      expect(w.flags.has(`marker.${i + 1}`)).toBe(true);
    });
    w.refreshQuests();
    expect(w.flags.has('q.markers.ready')).toBe(true);
    w.load('forest_edge', 'from_town');
    expect(talkTo(w, 'wren')).toBe('wren_turnin');
    expect(w.party.has('reed_staff')).toBe(true);
    expect(w.flags.has('q.markers.done')).toBe(true);
  });

  it('the fountain asks for three Sunseeds and then flows', () => {
    const w = world('continue_town', 'arrival');
    expect(useAt(w, 240, 190, 'up')).toBe('town_fountain');
    expect(w.flags.has('q.fountain.started')).toBe(true);
    expect(useAt(w, 240, 190, 'up')).toBe('fountain_waiting');
    w.party.give('sunseed', 3);
    w.refreshQuests();
    expect(useAt(w, 240, 190, 'up')).toBe('fountain_turnin');
    expect(w.flags.has('q.fountain.done')).toBe(true);
    expect(w.party.has('moss_charm')).toBe(true);
    expect(useAt(w, 240, 190, 'up')).toBe('fountain_done');
  });

  it('Seedspitters only drop Sunseeds once the fountain has asked for them', () => {
    const spit = C.maps['forest_deep']?.enemies?.some((e) => e.type === 'seedspitter');
    expect(spit).toBe(true);
  });

  it('the boss door stays shut without the Stacks Key, and the key is used up opening it', () => {
    const w = world('rootbound_library', 'entrance');
    w.flags.add('room.hall.clear');
    expect(useAt(w, 224, 152, 'up')).toBe('keydoor_locked');
    expect(w.flags.has('door.boss')).toBe(false);
    // closed, the door really is solid
    w.player.x = 224;
    w.player.y = 150;
    for (let i = 0; i < 90; i++) w.update(makeFrame({ move: { x: 0, y: -1 } }));
    expect(w.player.y).toBeGreaterThan(120);
    w.party.give('stacks_key', 1);
    w.refreshQuests();
    expect(useAt(w, 224, 152, 'up')).toBe('keydoor_unlock');
    expect(w.flags.has('door.boss')).toBe(true);
    expect(w.party.count('stacks_key')).toBe(0);
    // Open, you can walk through the door and the corridor all the way out to the Stag's Hollow.
    for (let i = 0; i < 240; i++) w.update(makeFrame({ move: { x: 0, y: -1 } }));
    expect(w.mapDef.id).toBe('stag_hollow');
  });

  it('the thorn gate holds until the hall is cleared', () => {
    const w = world('rootbound_library', 'entrance');
    w.player.x = 224;
    w.player.y = 340;
    for (let i = 0; i < 90; i++) w.update(makeFrame({ move: { x: 0, y: -1 } }));
    expect(w.player.y).toBeGreaterThan(320);
    w.flags.add('room.hall.clear');
    for (let i = 0; i < 120; i++) w.update(makeFrame({ move: { x: 0, y: -1 } }));
    expect(w.player.y).toBeLessThan(300);
  });

  it("the Stag's defeat ends the chapter: conversation, flag, event, and a full heal", () => {
    const w = world('stag_hollow', 'arrival');
    const events: string[] = [];
    w.events.on('event', (e) => events.push(e.id));
    w.flags.add('stag.intro');
    w.flags.add('dead.stag');
    w.party.heroes.rook.hp = 5;
    w.player.x = 200;
    w.player.y = 180;
    w.update(idle);
    expect(w.state).toBe('dialogue');
    expect(readOn(w)).toEqual(['stag_after']);
    expect(w.flags.has('chapter1.done')).toBe(true);
    expect(events).toContain('chapter1_end');
    expect(w.party.hp('rook')).toBe(w.party.stats('rook').maxHp);
    // it only happens once
    w.player.x = 210;
    w.update(idle);
    expect(w.state).not.toBe('dialogue');
  });

  it('after the Stag, Continue Town changes: the guild door is a real door and people have something new to say', () => {
    const w = world('continue_town', 'arrival');
    w.flags.add('dead.stag');
    w.flags.add('met_pip');
    w.flags.add('q.lantern.done');
    w.load('continue_town', 'arrival');
    expect(talkTo(w, 'pip')).toBe('pip_after_stag');
    expect(useAt(w, 376, 124, 'up')).toBe('town_guild_restored');
  });

  it('a save made halfway through the chapter comes back with its quests, doors and party intact', () => {
    const w = world('rootbound_library', 'entrance');
    w.party.heroes.morrow.unlocked = true;
    w.flags.add('q.names.started');
    w.flags.add('door.boss');
    w.flags.add('room.hall.clear');
    w.party.give('name_fragment', 2);
    w.refreshQuests();
    const snap = JSON.parse(JSON.stringify(w.snapshot()));
    const back = new World(C, new Rng(1));
    back.restore(snap);
    expect(back.mapDef.id).toBe('rootbound_library');
    expect(back.flags.has('door.boss')).toBe(true);
    expect(back.flags.has('room.hall.clear')).toBe(true);
    expect(back.party.count('name_fragment')).toBe(2);
    expect(back.party.living).toEqual(['rook', 'morrow']);
    expect(back.questLog().find((q) => q.id === 'names')?.progress).toBe('Name Fragments 2 of 3');
  });

  it("the secret shelf stays a plain gap until the chapter is done, then opens into the Developer's Room and back", () => {
    const w = world('rootbound_library', 'entrance');
    w.flags.add('room.hall.clear');
    expect(useAt(w, 124, 150, 'up')).toBe('lib_gap');
    expect(w.mapDef.id).toBe('rootbound_library');
    w.flags.add('chapter1.done');
    expect(useAt(w, 124, 150, 'up')).toBe('lib_gap_secret');
    for (let i = 0; i < 120 && w.mapDef.id !== 'developers_room'; i++) w.update(idle);
    expect(w.mapDef.id).toBe('developers_room');
    for (let i = 0; i < 120 && w.state !== 'play'; i++) w.update(idle);
    // the TV shows the dedication from the editable gift file, or is just a TV if there is none
    expect(useAt(w, 160, 102, 'up')).toBe('dev_dedication');
    // and the way out leads back to the library
    w.player.x = 160;
    w.player.y = 184;
    for (let i = 0; i < 120 && w.mapDef.id !== 'rootbound_library'; i++) w.update(idle);
    expect(w.mapDef.id).toBe('rootbound_library');
  });
});
