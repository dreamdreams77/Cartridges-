import { ITEMS, START_GEAR, type ChipSlot } from '../content/items';
import { HEROES, HERO_ORDER, type HeroDef } from './heroes';

export type HeroId = HeroDef['id'];

export const MAX_LEVEL = 5;
/** Total experience needed to reach each level. Index = level. */
export const XP_FOR_LEVEL = [0, 0, 12, 30, 58, 95];

export interface HeroState {
  hp: number;
  unlocked: boolean;
}

export interface PartySave {
  active: HeroId;
  level: number;
  xp: number;
  heroes: Record<HeroId, HeroState>;
  gear: Record<HeroId, { weapon: string; charm: string | null }>;
  chips: Record<ChipSlot, string | null>;
  inventory: Record<string, number>;
}

export interface Stats {
  maxHp: number;
  atk: number;
  def: number;
}

/**
 * The heroes you are travelling with: levels, gear, chips and what is in your
 * pockets. Pure data and rules, no timing, so it is easy to test and to save.
 */
export class Party {
  active: HeroId = 'rook';
  level = 1;
  xp = 0;
  heroes: Record<HeroId, HeroState>;
  gear: Record<HeroId, { weapon: string; charm: string | null }>;
  chips: Record<ChipSlot, string | null> = { world: null, combat: null, utility: null };
  inventory: Record<string, number> = {};

  constructor() {
    this.gear = { rook: { ...START_GEAR.rook }, morrow: { ...START_GEAR.morrow } };
    this.heroes = { rook: { hp: 0, unlocked: true }, morrow: { hp: 0, unlocked: false } };
    this.inventory = { rusty_blade: 1, spark_wand: 1 };
    this.healAll();
  }

  stats(id: HeroId): Stats {
    const h = HEROES[id];
    const g = this.gear[id];
    const w = ITEMS[g.weapon];
    const c = g.charm ? ITEMS[g.charm] : undefined;
    const lv = this.level - 1;
    return {
      maxHp: h.hp + lv * 10 + (w?.hp ?? 0) + (c?.hp ?? 0),
      atk: h.atk + lv * 1.5 + (w?.atk ?? 0) + (c?.atk ?? 0),
      def: h.def + Math.floor(lv / 2) + (w?.def ?? 0) + (c?.def ?? 0),
    };
  }

  get hero(): HeroState {
    return this.heroes[this.active];
  }

  hp(id: HeroId = this.active): number {
    return this.heroes[id].hp;
  }

  get available(): HeroId[] {
    return HERO_ORDER.filter((id) => this.heroes[id].unlocked);
  }

  get living(): HeroId[] {
    return this.available.filter((id) => this.heroes[id].hp > 0);
  }

  get allDown(): boolean {
    return this.living.length === 0;
  }

  /** The next living hero after the active one, in `step` direction, or null if no one else can fight. */
  nextLiving(step: 1 | -1): HeroId | null {
    const avail = this.available;
    const start = avail.indexOf(this.active);
    for (let i = 1; i < avail.length; i++) {
      const id = avail[(start + step * i + avail.length * 4) % avail.length] as HeroId;
      if (this.heroes[id].hp > 0) return id;
    }
    return null;
  }

  damage(amount: number, id: HeroId = this.active): void {
    const h = this.heroes[id];
    h.hp = Math.max(0, h.hp - amount);
  }

  heal(amount: number, id: HeroId = this.active): number {
    const h = this.heroes[id];
    const before = h.hp;
    h.hp = Math.min(this.stats(id).maxHp, h.hp + amount);
    return h.hp - before;
  }

  healAll(): void {
    for (const id of HERO_ORDER) this.heroes[id].hp = this.stats(id).maxHp;
  }

  /** Bring a downed hero back with a little health. */
  revive(id: HeroId, fraction = 0.3): void {
    const h = this.heroes[id];
    if (h.hp <= 0) h.hp = Math.max(1, Math.round(this.stats(id).maxHp * fraction));
  }

  /** Returns the levels reached, in order, if any. Maxed out parties keep their experience. */
  addXp(n: number): number[] {
    this.xp += n;
    const gained: number[] = [];
    while (this.level < MAX_LEVEL && this.xp >= (XP_FOR_LEVEL[this.level + 1] as number)) {
      const before = Object.fromEntries(HERO_ORDER.map((id) => [id, this.stats(id).maxHp])) as Record<HeroId, number>;
      this.level++;
      gained.push(this.level);
      // A level up gives the extra health too, to everyone still standing.
      for (const id of HERO_ORDER) {
        if (this.heroes[id].hp > 0) this.heroes[id].hp += this.stats(id).maxHp - before[id];
      }
    }
    return gained;
  }

  // -------------------------------------------------------------- inventory

  count(item: string): number {
    return this.inventory[item] ?? 0;
  }

  has(item: string): boolean {
    return this.count(item) > 0;
  }

  give(item: string, n = 1): void {
    if (!ITEMS[item]) throw new Error(`Unknown item "${item}"`);
    this.inventory[item] = this.count(item) + n;
  }

  /** Remove up to n. Returns true if all n were there. */
  take(item: string, n = 1): boolean {
    if (this.count(item) < n) return false;
    this.inventory[item] = this.count(item) - n;
    if (this.inventory[item] === 0) delete this.inventory[item];
    return true;
  }

  /** Equip something you own. Returns false if you do not own it or it does not fit. */
  equip(hero: HeroId, item: string): boolean {
    const def = ITEMS[item];
    if (!def || !this.has(item)) return false;
    if (def.kind === 'weapon' && (def.hero === hero || !def.hero)) this.gear[hero].weapon = item;
    else if (def.kind === 'charm') this.gear[hero].charm = item;
    else return false;
    // Keep current health in range if max health changed.
    this.heroes[hero].hp = Math.min(this.heroes[hero].hp, this.stats(hero).maxHp);
    return true;
  }

  unequipCharm(hero: HeroId): void {
    this.gear[hero].charm = null;
    this.heroes[hero].hp = Math.min(this.heroes[hero].hp, this.stats(hero).maxHp);
  }

  equipChip(item: string | null, slot?: ChipSlot): boolean {
    if (item === null) {
      if (slot) this.chips[slot] = null;
      return true;
    }
    const def = ITEMS[item];
    if (!def || def.kind !== 'chip' || !def.slot || !this.has(item)) return false;
    this.chips[def.slot] = item;
    return true;
  }

  hasChip(id: string): boolean {
    return Object.values(this.chips).includes(id);
  }

  // ------------------------------------------------------------------- save

  toSave(): PartySave {
    return {
      active: this.active,
      level: this.level,
      xp: this.xp,
      heroes: JSON.parse(JSON.stringify(this.heroes)) as Record<HeroId, HeroState>,
      gear: JSON.parse(JSON.stringify(this.gear)) as PartySave['gear'],
      chips: { ...this.chips },
      inventory: { ...this.inventory },
    };
  }

  /** Restore from a save, tolerating anything missing or out of range. */
  static fromSave(s: Partial<PartySave> | undefined): Party {
    const p = new Party();
    if (!s) return p;
    if (s.level && s.level >= 1) p.level = Math.min(MAX_LEVEL, Math.floor(s.level));
    p.xp = Math.max(0, s.xp ?? 0);
    if (s.inventory) p.inventory = { ...p.inventory, ...Object.fromEntries(Object.entries(s.inventory).filter(([k, v]) => ITEMS[k] && v > 0)) };
    for (const id of HERO_ORDER) {
      const g = s.gear?.[id];
      if (g) {
        if (ITEMS[g.weapon]) p.gear[id].weapon = g.weapon;
        p.gear[id].charm = g.charm && ITEMS[g.charm] ? g.charm : null;
      }
      const h = s.heroes?.[id];
      if (h) {
        p.heroes[id].unlocked = h.unlocked !== false;
        p.heroes[id].hp = Math.max(0, Math.min(p.stats(id).maxHp, h.hp));
      } else p.heroes[id].hp = p.stats(id).maxHp;
    }
    for (const slot of ['world', 'combat', 'utility'] as const) {
      const c = s.chips?.[slot];
      p.chips[slot] = c && ITEMS[c]?.slot === slot ? c : null;
    }
    if (s.active && p.heroes[s.active]?.unlocked) p.active = s.active;
    if (p.heroes[p.active].hp <= 0) p.active = p.living[0] ?? p.active;
    return p;
  }
}
