import type { Dir, Rect } from '../core/types';

export type Element = 'none' | 'ember' | 'spark';
export type StatusId = 'burn' | 'shock' | 'stun';

/** Ticks remaining for each status, 0 when not affected. */
export type Status = Record<StatusId, number>;

export const noStatus = (): Status => ({ burn: 0, shock: 0, stun: 0 });

export interface Vec {
  x: number;
  y: number;
}

/** Something a hit landed on, for presentation: sounds, sparks, numbers. */
export type CombatEvent =
  | { type: 'hitEnemy'; x: number; y: number; damage: number; element: Element; crit: boolean; blocked: boolean }
  | { type: 'hitPlayer'; x: number; y: number; damage: number }
  | { type: 'parry'; x: number; y: number }
  | { type: 'dodge'; x: number; y: number }
  | { type: 'swing'; hero: string; step: number }
  | { type: 'shoot'; hero: string }
  | { type: 'special'; hero: string }
  | { type: 'combo'; name: string; x: number; y: number }
  | { type: 'kill'; enemy: string; x: number; y: number; boss: boolean }
  | { type: 'pickup'; item: string; n: number; x: number; y: number }
  | { type: 'heal'; amount: number }
  | { type: 'levelUp'; level: number }
  | { type: 'swap'; hero: string }
  | { type: 'heroDown'; hero: string }
  | { type: 'gameOver' }
  | { type: 'bossPhase'; boss: string; phase: number }
  | { type: 'bossDefeated'; boss: string }
  | { type: 'telegraph'; x: number; y: number }
  | { type: 'chip'; chip: string }
  | { type: 'secondSave' };

export interface HitSpec {
  rect: Rect;
  damage: number;
  /** Pixels of knockback applied to the target. */
  kb: number;
  /** Unit vector pointing away from the attacker. */
  dir: Vec;
  element: Element;
  hitstop: number;
  /** Ignores shields and guard. */
  breaksGuard?: boolean;
  stun?: number;
  /** Where the hit came from, for shield-facing checks. */
  from: Vec;
  tag: 'melee' | 'bolt' | 'special';
}

export const DIRS4: readonly Dir[] = ['up', 'down', 'left', 'right'];
