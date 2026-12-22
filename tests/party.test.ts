import { describe, expect, it } from 'vitest';
import { HEROES } from '../src/combat/heroes';
import { Party, MAX_LEVEL } from '../src/combat/party';
import { WORLD_CONTENT } from '../src/content';
import { ITEMS } from '../src/content/items';
import { QUESTS } from '../src/content/quests';
import { Rng } from '../src/core/rng';
import { Font } from '../src/render/font';
import { World } from '../src/world/world';

/** The party once Morrow has joined. */
function fullParty(): Party {
  const p = new Party();
  p.heroes.morrow.unlocked = true;
  p.healAll();
  return p;
}

describe('Party', () => {
  it('starts with Malachi alone, at full health with starter gear', () => {
    const p = new Party();
    expect(p.hp('rook')).toBe(p.stats('rook').maxHp);
    expect(p.gear.rook.weapon).toBe('rusty_blade');
    expect(p.living).toEqual(['rook']);
    expect(p.nextLiving(1)).toBeNull();
  });

  it('Morrow can join mid-game and arrives healthy', () => {
    const p = new Party();
    p.addXp(30);
    p.heroes.morrow.unlocked = true;
    p.healAll();
    expect(p.living).toEqual(['rook', 'morrow']);
    expect(p.hp('morrow')).toBe(p.stats('morrow').maxHp);
  });

  it('levels up from experience, grants the extra health, and stops at the cap', () => {
    const p = new Party();
    const hp0 = p.stats('rook').maxHp;
    expect(p.addXp(5)).toEqual([]);
    expect(p.addXp(10)).toEqual([2]);
    expect(p.stats('rook').maxHp).toBe(hp0 + 10);
    expect(p.hp('rook')).toBe(hp0 + 10);
    expect(p.addXp(1000)).toEqual([3, 4, 5]);
    expect(p.level).toBe(MAX_LEVEL);
    expect(p.addXp(50)).toEqual([]);
  });

  it('a downed hero does not get free levels', () => {
    const p = new Party();
    p.damage(999, 'morrow');
    p.addXp(12);
    expect(p.hp('morrow')).toBe(0);
  });

  it('damage floors at zero, healing caps at max', () => {
    const p = new Party();
    p.damage(9999);
    expect(p.hp()).toBe(0);
    expect(p.heal(5)).toBe(5);
    expect(p.heal(9999)).toBe(p.stats('rook').maxHp - 5);
  });

  it('finds the next living hero and skips downed ones', () => {
    const p = fullParty();
    expect(p.nextLiving(1)).toBe('morrow');
    expect(p.nextLiving(-1)).toBe('morrow');
    p.damage(999, 'morrow');
    expect(p.nextLiving(1)).toBeNull();
    p.damage(999, 'rook');
    expect(p.allDown).toBe(true);
  });

  it('inventory: give, take, and refuse unknown items', () => {
    const p = new Party();
    p.give('sunseed', 2);
    expect(p.count('sunseed')).toBe(2);
    expect(p.take('sunseed', 3)).toBe(false);
    expect(p.count('sunseed')).toBe(2);
    expect(p.take('sunseed', 2)).toBe(true);
    expect(p.has('sunseed')).toBe(false);
    expect(() => p.give('nonsense')).toThrow();
  });

  it('equips only things you own, and only what fits', () => {
    const p = new Party();
    expect(p.equip('rook', 'leafcutter')).toBe(false);
    p.give('leafcutter');
    p.give('reed_staff');
    expect(p.equip('rook', 'reed_staff')).toBe(false);
    const atk0 = p.stats('rook').atk;
    expect(p.equip('rook', 'leafcutter')).toBe(true);
    expect(p.stats('rook').atk).toBe(atk0 + 3);
  });

  it('chips go in the slot they belong to', () => {
    const p = new Party();
    expect(p.equipChip('overclock')).toBe(false);
    p.give('overclock');
    expect(p.equipChip('overclock')).toBe(true);
    expect(p.chips.combat).toBe('overclock');
    expect(p.hasChip('overclock')).toBe(true);
    p.equipChip(null, 'combat');
    expect(p.hasChip('overclock')).toBe(false);
  });

  it('removing a health charm keeps current health in range', () => {
    const p = new Party();
    p.give('moss_charm');
    p.equip('rook', 'moss_charm');
    p.heal(999);
    expect(p.hp('rook')).toBe(70);
    p.unequipCharm('rook');
    expect(p.hp('rook')).toBe(60);
  });

  it('round trips through a save', () => {
    const p = fullParty();
    p.give('leafcutter');
    p.equip('rook', 'leafcutter');
    p.give('overclock');
    p.equipChip('overclock');
    p.addXp(40);
    p.damage(7, 'rook');
    p.active = 'morrow';
    const q = Party.fromSave(JSON.parse(JSON.stringify(p.toSave())));
    expect(q.toSave()).toEqual(p.toSave());
  });

  it('survives a hostile or outdated save without crashing or cheating', () => {
    const q = Party.fromSave({ level: 99, xp: -5, inventory: { fake: 9, sunseed: 2 }, gear: { rook: { weapon: 'nope', charm: 'nope' } } as never, chips: { world: 'overclock' } as never });
    expect(q.level).toBe(MAX_LEVEL);
    expect(q.xp).toBe(0);
    expect(q.count('fake')).toBe(0);
    expect(q.count('sunseed')).toBe(2);
    expect(q.gear.rook.weapon).toBe('rusty_blade');
    expect(q.chips.world).toBeNull();
    expect(Party.fromSave(undefined).level).toBe(1);
  });
});

describe('the first hero is called Malachi', () => {
  it('everywhere a player can read it', () => {
    const w = new World(WORLD_CONTENT, new Rng(1));
    w.start('continue_town', 'arrival');
    w.give({ item: 'leafcutter' });
    expect(HEROES.rook.name).toBe('Malachi');
    expect(w.toasts.map((t) => t.text)).toContain('Malachi equips Leafcutter');
    expect(JSON.stringify(WORLD_CONTENT.dialogues)).toContain('Malachi hits things up close');
    expect(JSON.stringify([WORLD_CONTENT, QUESTS, ITEMS])).not.toMatch(/\bRook\b/);
  });

  it('and the name fits beside the level in the corner of the screen', () => {
    const font = new Font();
    for (const h of Object.values(HEROES)) expect(font.width(h.name) + 6 + font.width(`LV ${MAX_LEVEL}`), h.name).toBeLessThanOrEqual(79);
  });
});
