import type { LookId } from '../content/looks';
import type { Element } from './types';

/**
 * One step of a melee combo, measured in simulation ticks (60 per second).
 * startup: wind-up before the hit exists. active: the hit is live (it lands
 * once per target). recovery: cannot act. chain: how many ticks before the end
 * of recovery the next press is accepted.
 */
export interface MeleeStep {
  startup: number;
  active: number;
  recovery: number;
  chain: number;
  /** Multiplier on the hero's attack stat. */
  dmg: number;
  /** Length of the hit box in front of the hero, pixels. */
  reach: number;
  /** Breadth of the hit box, pixels. */
  width: number;
  kb: number;
  lunge: number;
  element: Element;
  hitstop: number;
}

export interface HeroDef {
  id: 'rook' | 'morrow';
  name: string;
  look: LookId;
  element: Element;
  /** Base stats at level 1. */
  hp: number;
  atk: number;
  def: number;
  /** Walking speed multiplier. */
  speed: number;
  melee?: MeleeStep[];
  ranged?: {
    startup: number;
    recovery: number;
    /** Pixels per tick. */
    speed: number;
    dmg: number;
    life: number;
    element: Element;
  };
  special: { name: string; blurb: string };
  blurb: string;
}

export const HEROES: Record<HeroDef['id'], HeroDef> = {
  // Saves know this hero as "rook", so that id stays whatever the name on screen is.
  rook: {
    id: 'rook',
    name: 'Malachi',
    look: 'rook',
    element: 'ember',
    hp: 60,
    atk: 8,
    def: 1,
    speed: 1,
    melee: [
      { startup: 5, active: 4, recovery: 9, chain: 9, dmg: 1.0, reach: 22, width: 20, kb: 1.6, lunge: 0.9, element: 'none', hitstop: 2 },
      { startup: 4, active: 4, recovery: 10, chain: 10, dmg: 1.1, reach: 22, width: 22, kb: 1.8, lunge: 1.1, element: 'none', hitstop: 2 },
      { startup: 8, active: 6, recovery: 18, chain: 0, dmg: 1.9, reach: 26, width: 30, kb: 3.4, lunge: 1.5, element: 'ember', hitstop: 4 },
    ],
    special: { name: 'Ember Spin', blurb: 'A ring of fire that sets everything near you alight.' },
    blurb: 'Steady and brave. A blade, a red scarf, and a stubborn streak.',
  },
  morrow: {
    id: 'morrow',
    name: 'Morrow',
    look: 'morrow',
    element: 'spark',
    hp: 44,
    atk: 6,
    def: 0,
    speed: 1.08,
    ranged: { startup: 5, recovery: 9, speed: 3.7, dmg: 0.95, life: 44, element: 'spark' },
    special: { name: 'Starfall', blurb: 'Calls down a volley of sparks on whatever is closest.' },
    blurb: 'Quick and curious. Keeps a distance and keeps notes.',
  },
};

export const HERO_ORDER: ReadonlyArray<HeroDef['id']> = ['rook', 'morrow'];
